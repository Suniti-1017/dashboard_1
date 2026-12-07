const HeritageSite = require('../models/HeritageSite');
const { Permission } = require('../models/Misc');

const activePerm = (extra) => ({
  ...extra,
  $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: new Date() } }],
});

// null => unrestricted (super admin). Otherwise an array of site ObjectIds.
exports.accessibleSiteIds = async (user) => {
  if (user.role === 'superadmin') return null;
  const perms = await Permission.find(activePerm({ user: user._id })).select('site');
  const ids = perms.map((p) => p.site);
  if (user.role === 'architect') {
    const own = await HeritageSite.find({ createdBy: user._id }).select('_id');
    ids.push(...own.map((o) => o._id));
  }
  return ids;
};

exports.canAccessSite = async (user, siteId, level = 'view') => {
  if (user.role === 'superadmin') return true;
  const site = await HeritageSite.findById(siteId).select('createdBy');
  if (!site) return false;
  if (user.role === 'architect' && site.createdBy.equals(user._id)) return true;
  if (user.role === 'viewer' && level === 'edit') return false;
  const p = await Permission.findOne(activePerm({ user: user._id, site: siteId }));
  if (!p) return false;
  return level === 'view' || p.level === 'edit';
};
