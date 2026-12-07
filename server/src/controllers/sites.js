const HeritageSite = require('../models/HeritageSite');
const User = require('../models/User');
const { kinds } = require('../config/fileKinds');
const { FileVersion, ArchitectRecord, Permission } = require('../models/Misc');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, pageParams } = require('../utils/misc');
const { accessibleSiteIds, canAccessSite } = require('../utils/siteAccess');
const fileService = require('../services/fileService');
const { log } = require('../middleware/audit');

async function nextHeritageId() {
  const year = new Date().getFullYear();
  const prefix = `HRT-${year}-`;
  const last = await HeritageSite.findOne({ heritageId: new RegExp(`^${prefix}`) }).sort({ heritageId: -1 }).select('heritageId');
  const n = last ? parseInt(last.heritageId.slice(prefix.length)) + 1 : 1;
  return prefix + String(n).padStart(4, '0');
}

// Sites having a file with the given type and/or upload date range.
async function siteIdsByFile({ ext, from, to }) {
  const q = {};
  if (ext) q.extension = String(ext).toLowerCase().replace('.', '');
  if (from || to) { q.createdAt = {}; if (from) q.createdAt.$gte = new Date(from); if (to) q.createdAt.$lte = new Date(new Date(to).getTime() + 864e5 - 1); }
  const lists = await Promise.all(Object.values(kinds).map((k) => k.Model.distinct('site', q)));
  return lists.flat();
}

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query, 12);
  const and = [];
  const ids = await accessibleSiteIds(req.user);
  if (ids) and.push({ _id: { $in: ids } });
  const { q, style, buildingType, condition, researcher, ext, from, to, city } = req.query;
  if (q) {
    const r = new RegExp(escapeRegex(q), 'i');
    and.push({ $or: [{ name: r }, { heritageId: r }, { address: r }, { city: r }, { architecturalStyle: r }, { buildingType: r }] });
  }
  if (city) and.push({ $or: [{ city: new RegExp(escapeRegex(city), 'i') }, { address: new RegExp(escapeRegex(city), 'i') }, { state: new RegExp(escapeRegex(city), 'i') }] });
  if (style) and.push({ architecturalStyle: new RegExp(escapeRegex(style), 'i') });
  if (buildingType) and.push({ buildingType: new RegExp(escapeRegex(buildingType), 'i') });
  if (condition) and.push({ condition });
  if (researcher) {
    const r = new RegExp(escapeRegex(researcher), 'i');
    const users = await User.find({ name: r }).select('_id');
    and.push({ $or: [{ researcher: r }, { createdBy: { $in: users.map((u) => u._id) } }] });
  }
  if (ext || from || to) and.push({ _id: { $in: await siteIdsByFile({ ext, from, to }) } });

  const sortable = ['name', 'heritageId', 'createdAt', 'updatedAt', 'architecturalStyle', 'documentedOn'];
  const sortBy = sortable.includes(req.query.sortBy) ? req.query.sortBy : 'createdAt';
  const order = req.query.order === 'asc' ? 1 : -1;
  const filter = and.length ? { $and: and } : {};
  const [items, total] = await Promise.all([
    HeritageSite.find(filter).sort({ [sortBy]: order }).skip(skip).limit(limit).populate('createdBy', 'name'),
    HeritageSite.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
});

exports.get = asyncHandler(async (req, res) => {
  if (!(await canAccessSite(req.user, req.params.id))) throw new ApiError(404, 'Heritage site not found');
  const site = await HeritageSite.findById(req.params.id).populate('createdBy', 'name email');
  if (!site) throw new ApiError(404, 'Heritage site not found');
  const counts = {};
  await Promise.all(Object.entries(kinds).map(async ([k, c]) => { counts[k] = await c.Model.countDocuments({ site: site._id }); }));
  const canEdit = await canAccessSite(req.user, site._id, 'edit');
  res.json({ site, counts, canEdit });
});

exports.create = asyncHandler(async (req, res) => {
  let site;
  for (let i = 0; i < 5 && !site; i++) {
    try { site = await HeritageSite.create({ ...req.body, heritageId: await nextHeritageId(), createdBy: req.user._id }); }
    catch (e) { if (e.code !== 11000 || i === 4) throw e; }
  }
  await ArchitectRecord.create({ architect: req.user._id, site: site._id });
  await log(req, 'site_created', { targetType: 'HeritageSite', targetId: site.id, details: `${site.heritageId} ${site.name}` });
  res.status(201).json(site);
});

exports.update = asyncHandler(async (req, res) => {
  if (!(await canAccessSite(req.user, req.params.id, 'edit'))) throw new ApiError(403, 'You cannot edit this site');
  const site = await HeritageSite.findById(req.params.id);
  if (!site) throw new ApiError(404, 'Heritage site not found');
  Object.entries(req.body).forEach(([k, v]) => site.set(k, v === '' ? undefined : v));
  await site.save();
  await log(req, 'site_updated', { targetType: 'HeritageSite', targetId: site.id, details: site.heritageId });
  res.json(site);
});

exports.remove = asyncHandler(async (req, res) => {
  const site = await HeritageSite.findById(req.params.id);
  if (!site) throw new ApiError(404, 'Heritage site not found');
  for (const c of Object.values(kinds)) {
    const docs = await c.Model.find({ site: site._id });
    for (const d of docs) {
      const versions = await FileVersion.find({ parent: d._id });
      for (const v of versions) await fileService.removeFile(fileService.filePath(v.storageKey));
      await fileService.removeFileAndThumbs(d);
      await FileVersion.deleteMany({ parent: d._id });
    }
    await c.Model.deleteMany({ site: site._id });
  }
  await Permission.deleteMany({ site: site._id });
  await ArchitectRecord.deleteMany({ site: site._id });
  await site.deleteOne();
  await log(req, 'site_deleted', { targetType: 'HeritageSite', targetId: site.id, details: `${site.heritageId} ${site.name}` });
  res.json({ message: 'Heritage site and all its files deleted' });
});
