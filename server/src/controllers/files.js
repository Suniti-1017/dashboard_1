const fs = require('fs');
const { kinds, pickMeta } = require('../config/fileKinds');
const { FileVersion } = require('../models/Misc');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, pageParams } = require('../utils/misc');
const { accessibleSiteIds, canAccessSite } = require('../utils/siteAccess');
const fileService = require('../services/fileService');
const { log } = require('../middleware/audit');

exports.resolveKind = (req, res, next) => {
  const cfg = kinds[req.params.kind];
  if (!cfg) return next(new ApiError(404, 'Unknown file type'));
  req.kind = req.params.kind; req.cfg = cfg;
  next();
};

const isAdmin = (u) => u.role === 'superadmin';
const isOwner = (u, d) => d.uploadedBy && String(d.uploadedBy._id || d.uploadedBy) === u.id;

// Every read goes through here: site permission + per-file restriction.
async function loadViewable(req) {
  const doc = await req.cfg.Model.findById(req.params.id);
  if (!doc || !(await canAccessSite(req.user, doc.site, 'view'))) throw new ApiError(404, 'File not found');
  if (doc.access === 'restricted' && !isAdmin(req.user) && !isOwner(req.user, doc)) throw new ApiError(404, 'File not found');
  return doc;
}
function assertCanModify(req, doc) {
  if (!isAdmin(req.user) && !isOwner(req.user, doc)) throw new ApiError(403, 'Only the uploader or an administrator can do this');
}

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query, 15, 100);
  const and = [];
  const ids = await accessibleSiteIds(req.user);
  if (ids) and.push({ site: { $in: ids } });
  if (req.query.site) and.push({ site: req.query.site });
  if (!isAdmin(req.user)) and.push({ $or: [{ access: 'site' }, { uploadedBy: req.user._id }] });
  const { q, ext, platform, platforms, category, from, to } = req.query;
  if (q) { const r = new RegExp(escapeRegex(q), 'i'); and.push({ $or: [{ originalName: r }, { caption: r }, { description: r }] }); }
  if (ext) and.push({ extension: String(ext).toLowerCase().replace('.', '') });
  if (platform) and.push({ platform });
  if (platforms) and.push({ platform: { $in: String(platforms).split(',') } });
  if (category) and.push({ category });
  if (from || to) {
    const c = {}; if (from) c.$gte = new Date(from); if (to) c.$lte = new Date(new Date(to).getTime() + 864e5 - 1);
    and.push({ createdAt: c });
  }
  const sortable = ['createdAt', 'originalName', 'size', 'extension'];
  const sortBy = sortable.includes(req.query.sortBy) ? req.query.sortBy : 'createdAt';
  const filter = and.length ? { $and: and } : {};
  const [items, total] = await Promise.all([
    req.cfg.Model.find(filter).sort({ [sortBy]: req.query.order === 'asc' ? 1 : -1 }).skip(skip).limit(limit)
      .populate('site', 'name heritageId').populate('uploadedBy', 'name'),
    req.cfg.Model.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
});

exports.update = asyncHandler(async (req, res) => {
  const doc = await loadViewable(req);
  assertCanModify(req, doc);
  doc.set(pickMeta(req.cfg, req.body));
  await doc.save();
  await log(req, 'file_edited', { targetType: req.cfg.label, targetId: doc.id, details: doc.originalName });
  res.json(doc);
});

exports.remove = asyncHandler(async (req, res) => {
  const doc = await loadViewable(req);
  assertCanModify(req, doc);
  const versions = await FileVersion.find({ parent: doc._id });
  for (const v of versions) await fileService.removeFile(fileService.filePath(v.storageKey));
  await fileService.removeFileAndThumbs(doc);
  await FileVersion.deleteMany({ parent: doc._id });
  await doc.deleteOne();
  await log(req, 'file_deleted', { targetType: req.cfg.label, targetId: doc.id, details: doc.originalName });
  res.json({ message: 'File deleted' });
});

exports.versions = asyncHandler(async (req, res) => {
  const doc = await loadViewable(req);
  res.json(await FileVersion.find({ parent: doc._id }).sort({ versionNo: -1 }).populate('uploadedBy', 'name'));
});

exports.download = asyncHandler(async (req, res) => {
  const doc = await loadViewable(req);
  let key = doc.storageKey, name = doc.originalName, size = doc.size;
  if (req.query.version && Number(req.query.version) !== doc.version) {
    const v = await FileVersion.findOne({ parent: doc._id, versionNo: Number(req.query.version) });
    if (!v) throw new ApiError(404, 'Version not found');
    key = v.storageKey; name = v.originalName; size = v.size;
  }
  const p = fileService.filePath(key);
  if (!fs.existsSync(p)) throw new ApiError(404, 'File is missing from storage');
  const inline = req.query.inline === '1';
  res.setHeader('Content-Type', doc.mimeType);
  res.setHeader('Content-Length', size);
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name)}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.setHeader('Cache-Control', 'private, no-store');
  if (!inline) await log(req, 'file_downloaded', { targetType: req.cfg.label, targetId: doc.id, details: name });
  fs.createReadStream(p).on('error', () => res.destroy()).pipe(res);
});

exports.thumb = asyncHandler(async (req, res) => {
  const doc = await loadViewable(req);
  const p = fileService.thumbPath(doc.fileId, req.query.size === 'l' ? 'l' : 's');
  if (!doc.hasThumb || !fs.existsSync(p)) throw new ApiError(404, 'No preview available');
  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=300');
  fs.createReadStream(p).pipe(res);
});
