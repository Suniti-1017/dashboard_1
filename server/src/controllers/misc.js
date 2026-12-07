const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const env = require('../config/env');
const { kinds } = require('../config/fileKinds');
const HeritageSite = require('../models/HeritageSite');
const User = require('../models/User');
const { FileVersion, ActivityLog, ArchitectRecord } = require('../models/Misc');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { pageParams } = require('../utils/misc');
const { accessibleSiteIds } = require('../utils/siteAccess');
const fileService = require('../services/fileService');
const { log } = require('../middleware/audit');

// ---------- Dashboard stats ----------
exports.stats = asyncHandler(async (req, res) => {
  const ids = await accessibleSiteIds(req.user);
  const admin = ids === null;
  const bySite = ids ? { site: { $in: ids } } : {};
  const siteMatch = ids ? { _id: { $in: ids } } : {};
  const isAdminU = req.user.role === 'superadmin';
  const restrict = isAdminU ? {} : { $or: [{ access: 'site' }, { uploadedBy: req.user._id }] };
  const fileMatch = { ...bySite, ...restrict };

  const counts = {}, recentFiles = [], monthly = {};
  const since = new Date(); since.setMonth(since.getMonth() - 5); since.setDate(1); since.setHours(0, 0, 0, 0);
  await Promise.all(Object.entries(kinds).map(async ([k, c]) => {
    counts[k] = await c.Model.countDocuments(fileMatch);
    const recent = await c.Model.find(fileMatch).sort({ createdAt: -1 }).limit(6).populate('site', 'name').populate('uploadedBy', 'name');
    recent.forEach((r) => recentFiles.push({ kind: k, _id: r._id, originalName: r.originalName, extension: r.extension, size: r.size, createdAt: r.createdAt, site: r.site, uploadedBy: r.uploadedBy }));
    const m = await c.Model.aggregate([{ $match: { ...fileMatch, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, n: { $sum: 1 } } }]);
    m.forEach((x) => { monthly[x._id] = (monthly[x._id] || 0) + x.n; });
  }));
  recentFiles.sort((a, b) => b.createdAt - a.createdAt);

  const storage = {};
  (await FileVersion.aggregate([{ $match: bySite }, { $group: { _id: '$parentKind', bytes: { $sum: '$size' } } }]))
    .forEach((s) => { storage[s._id] = s.bytes; });

  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    months.push({ month: key, uploads: monthly[key] || 0 });
  }

  const [sites, recentSites, byCondition] = await Promise.all([
    HeritageSite.countDocuments(siteMatch),
    HeritageSite.find(siteMatch).sort({ createdAt: -1 }).limit(5).select('name heritageId city createdAt condition'),
    HeritageSite.aggregate([{ $match: siteMatch }, { $group: { _id: { $ifNull: ['$condition', ''] }, n: { $sum: 1 } } }]),
  ]);
  const out = {
    totals: { sites, images: counts.images, bim: counts.bim, arvr: counts.arvr, documents: counts.documents },
    storage, months, recentSites, recentFiles: recentFiles.slice(0, 8),
    byCondition: byCondition.map((c) => ({ name: c._id || 'Unrated', value: c.n })),
  };
  if (admin) {
    out.totals.users = await User.countDocuments();
    out.pendingUsers = await User.countDocuments({ status: 'pending' });
  }
  res.json(out);
});

// ---------- Activity logs ----------
exports.logs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query, 25, 100);
  const q = {};
  if (req.query.action) q.action = req.query.action;
  if (req.query.q) q.$or = [{ userName: new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { details: new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
  const [items, total, actions] = await Promise.all([
    ActivityLog.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ActivityLog.countDocuments(q), ActivityLog.distinct('action'),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1, actions: actions.sort() });
});

// ---------- Architect records ----------
exports.listRecords = asyncHandler(async (req, res) => {
  const q = req.user.role === 'superadmin' ? {} : { architect: req.user._id };
  if (req.query.status) q.status = req.query.status;
  res.json(await ArchitectRecord.find(q).sort({ updatedAt: -1 }).limit(500)
    .populate('architect', 'name email').populate('site', 'name heritageId city'));
});

exports.updateRecord = asyncHandler(async (req, res) => {
  const r = await ArchitectRecord.findById(req.params.id);
  if (!r) throw new ApiError(404, 'Record not found');
  const admin = req.user.role === 'superadmin';
  if (!admin && !r.architect.equals(req.user._id)) throw new ApiError(403, 'Not your record');
  const { status, notes, reviewNotes } = req.body;
  if (notes !== undefined) r.notes = notes;
  if (status) {
    if (!admin && !['draft', 'submitted'].includes(status)) throw new ApiError(403, 'Only an administrator can approve or return a record');
    r.status = status;
  }
  if (admin && reviewNotes !== undefined) r.reviewNotes = reviewNotes;
  await r.save();
  await log(req, 'record_updated', { targetType: 'ArchitectRecord', targetId: r.id, details: `status ${r.status}` });
  res.json(r);
});

// ---------- Backups (admin) ----------
const run = (cmd, args) => new Promise((resolve, reject) =>
  execFile(cmd, args, { maxBuffer: 10 * 1024 * 1024 }, (err, so, se) => {
    if (err) reject(new ApiError(500, err.code === 'ENOENT' ? `\`${cmd}\` is not installed on the server. See the README (Backups) for the alternative.` : `${cmd} failed: ${se || err.message}`));
    else resolve(so);
  }));

exports.createBackup = asyncHandler(async (req, res) => {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dbFile = path.join(fileService.dirs.backups, `db-${stamp}.archive.gz`);
  const filesFile = path.join(fileService.dirs.backups, `files-${stamp}.tar.gz`);
  await run('mongodump', [`--uri=${env.mongoUri}`, `--archive=${dbFile}`, '--gzip']);
  await run('tar', ['-czf', filesFile, '-C', env.storageDir, 'files']);
  await log(req, 'backup_created', { details: stamp });
  res.status(201).json({ message: 'Backup created', files: [path.basename(dbFile), path.basename(filesFile)] });
});

exports.listBackups = asyncHandler(async (req, res) => {
  const names = (await fs.promises.readdir(fileService.dirs.backups)).filter((n) => /^(db|files)-.*\.(gz)$/.test(n));
  const items = await Promise.all(names.map(async (n) => {
    const st = await fs.promises.stat(path.join(fileService.dirs.backups, n));
    return { name: n, size: st.size, createdAt: st.mtime };
  }));
  res.json(items.sort((a, b) => b.createdAt - a.createdAt));
});

exports.downloadBackup = asyncHandler(async (req, res) => {
  const name = path.basename(req.params.name);
  if (!/^(db|files)-[\w.-]+\.gz$/.test(name)) throw new ApiError(400, 'Invalid backup name');
  const p = path.join(fileService.dirs.backups, name);
  if (!fs.existsSync(p)) throw new ApiError(404, 'Backup not found');
  await log(req, 'backup_downloaded', { details: name });
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  fs.createReadStream(p).pipe(res);
});
