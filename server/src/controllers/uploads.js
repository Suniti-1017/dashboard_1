const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { kinds, pickMeta } = require('../config/fileKinds');
const { FileVersion } = require('../models/Misc');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { canAccessSite } = require('../utils/siteAccess');
const fileService = require('../services/fileService');
const { verify, MIME } = require('../services/fileVerify');
const { log } = require('./../middleware/audit');

const CHUNK = 5 * 1024 * 1024;
const UUID = /^[0-9a-f-]{36}$/;
const extOf = (n) => path.extname(n).slice(1).toLowerCase();
const sessionDir = (id) => path.join(fileService.dirs.tmp, id);

async function loadSession(req) {
  const { id } = req.params;
  if (!UUID.test(id)) throw new ApiError(400, 'Invalid upload id');
  let meta;
  try { meta = JSON.parse(await fs.promises.readFile(path.join(sessionDir(id), 'meta.json'), 'utf8')); }
  catch { throw new ApiError(404, 'Upload session not found or expired'); }
  if (meta.userId !== req.user.id) throw new ApiError(403, 'Not your upload');
  return meta;
}

const cleanup = (id) => fs.promises.rm(sessionDir(id), { recursive: true, force: true }).catch(() => {});

exports.CHUNK = CHUNK;

exports.init = asyncHandler(async (req, res) => {
  const { kind, siteId, filename, size, totalChunks } = req.body;
  const cfg = kinds[kind];
  const ext = extOf(filename);
  if (!cfg.exts.includes(ext)) throw new ApiError(400, `.${ext || '?'} files are not allowed here. Allowed: ${cfg.exts.join(', ')}`);
  if (size > cfg.maxSize) throw new ApiError(413, `File too large. Maximum is ${Math.round(cfg.maxSize / 1048576)} MB`);
  if (totalChunks !== Math.ceil(size / CHUNK)) throw new ApiError(400, 'Chunk count does not match file size');
  if (!(await canAccessSite(req.user, siteId, 'edit'))) throw new ApiError(403, 'You cannot upload to this site');
  const id = crypto.randomUUID();
  await fs.promises.mkdir(sessionDir(id), { recursive: true });
  await fs.promises.writeFile(path.join(sessionDir(id), 'meta.json'),
    JSON.stringify({ userId: req.user.id, kind, siteId, filename, size, totalChunks, createdAt: Date.now() }));
  res.status(201).json({ uploadId: id, chunkSize: CHUNK });
});

exports.status = asyncHandler(async (req, res) => {
  const meta = await loadSession(req);
  const files = await fs.promises.readdir(sessionDir(req.params.id));
  const received = files.filter((f) => f.endsWith('.part')).map((f) => parseInt(f)).filter((n) => n < meta.totalChunks);
  res.json({ received, totalChunks: meta.totalChunks });
});

exports.chunk = asyncHandler(async (req, res) => {
  const meta = await loadSession(req);
  const n = Number(req.params.n);
  if (!Number.isInteger(n) || n < 0 || n >= meta.totalChunks) throw new ApiError(400, 'Invalid chunk number');
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new ApiError(400, 'Empty chunk');
  const expected = n === meta.totalChunks - 1 ? meta.size - CHUNK * n : CHUNK;
  if (req.body.length !== expected) throw new ApiError(400, 'Unexpected chunk size');
  await fs.promises.writeFile(path.join(sessionDir(req.params.id), `${n}.part`), req.body);
  res.json({ ok: true });
});

exports.complete = asyncHandler(async (req, res) => {
  const meta = await loadSession(req);
  const { siteId, parentId, meta: userMeta } = req.body;
  if (siteId !== meta.siteId) throw new ApiError(400, 'Site does not match the upload session');
  const cfg = kinds[meta.kind];
  const ext = extOf(meta.filename);
  const dir = sessionDir(req.params.id);

  // Re-check permission at completion time.
  if (!(await canAccessSite(req.user, siteId, 'edit'))) throw new ApiError(403, 'You cannot upload to this site');
  let parent = null;
  if (parentId) {
    parent = await cfg.Model.findById(parentId);
    if (!parent || String(parent.site) !== siteId) throw new ApiError(404, 'Original file not found');
    if (req.user.role !== 'superadmin' && !parent.uploadedBy.equals(req.user._id)) throw new ApiError(403, 'Only the uploader or an administrator can add versions');
  }

  // Assemble chunks and hash the result.
  const out = path.join(dir, 'assembled');
  const hash = crypto.createHash('sha256');
  const ws = fs.createWriteStream(out);
  let written = 0;
  try {
    for (let i = 0; i < meta.totalChunks; i++) {
      const part = path.join(dir, `${i}.part`);
      if (!fs.existsSync(part)) throw new ApiError(400, `Chunk ${i} is missing`);
      await new Promise((resolve, reject) => {
        const rs = fs.createReadStream(part);
        rs.on('data', (d) => { hash.update(d); written += d.length; });
        rs.on('error', reject); rs.on('end', resolve);
        rs.pipe(ws, { end: false });
      });
    }
    await new Promise((r) => ws.end(r));
    if (written !== meta.size) throw new ApiError(400, 'Uploaded size does not match the declared size');
    await verify(ext, out, written);
  } catch (e) { ws.destroy(); await cleanup(req.params.id); throw e; }

  const fileId = parent ? parent.fileId : crypto.randomUUID();
  const version = parent ? parent.version + 1 : 1;
  const storageKey = `${fileId}.v${version}`;
  await fs.promises.rename(out, fileService.filePath(storageKey));
  const checksum = hash.digest('hex');

  const fields = {
    originalName: path.basename(meta.filename).replace(/[\x00-\x1f]/g, ''), extension: ext,
    mimeType: MIME[ext] || 'application/octet-stream', size: written, storageKey, checksum, version,
  };
  if (meta.kind === 'images') fields.hasThumb = await fileService.makeThumbs(fileService.filePath(storageKey), ext, fileId);

  let doc;
  if (parent) {
    parent.set(fields);
    if (userMeta) parent.set(pickMeta(cfg, userMeta));
    doc = await parent.save();
  } else {
    doc = await cfg.Model.create({ ...pickMeta(cfg, userMeta), ...fields, fileId, site: siteId, uploadedBy: req.user._id });
  }
  await FileVersion.create({
    parentKind: meta.kind, parent: doc._id, site: doc.site, versionNo: version, originalName: fields.originalName,
    size: written, storageKey, checksum, uploadedBy: req.user._id,
  });
  await cleanup(req.params.id);
  await log(req, parent ? 'file_version_uploaded' : 'file_uploaded', {
    targetType: cfg.label, targetId: doc.id, details: `${fields.originalName} (${meta.kind}, v${version}, ${written} bytes)`,
  });
  res.status(201).json(doc);
});

// Remove abandoned sessions older than 24h.
exports.sweepStale = async () => {
  try {
    for (const d of await fs.promises.readdir(fileService.dirs.tmp)) {
      const st = await fs.promises.stat(path.join(fileService.dirs.tmp, d));
      if (Date.now() - st.mtimeMs > 864e5) await cleanup(d);
    }
  } catch { /* ignore */ }
};
