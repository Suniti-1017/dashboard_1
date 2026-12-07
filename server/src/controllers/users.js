const bcrypt = require('bcrypt');
const User = require('../models/User');
const HeritageSite = require('../models/HeritageSite');
const { Permission } = require('../models/Misc');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, pageParams } = require('../utils/misc');
const { log } = require('../middleware/audit');

exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = pageParams(req.query, 20);
  const q = {};
  if (['pending', 'active', 'revoked', 'rejected'].includes(req.query.status)) q.status = req.query.status;
  if (req.query.q) { const r = new RegExp(escapeRegex(req.query.q), 'i'); q.$or = [{ name: r }, { email: r }, { organization: r }]; }
  const [items, total, pending] = await Promise.all([
    User.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(q), User.countDocuments({ status: 'pending' }),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1, pending });
});

exports.create = asyncHandler(async (req, res) => {
  const { name, email, password, role, organization } = req.body;
  if (await User.findOne({ email })) throw new ApiError(409, 'A user with that email already exists');
  const u = await User.create({ name, email, role, organization, status: 'active', passwordHash: await bcrypt.hash(password, 12) });
  await log(req, 'user_created', { targetType: 'User', targetId: u.id, details: `${email} as ${role}` });
  res.status(201).json(u);
});

exports.update = asyncHandler(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) throw new ApiError(404, 'User not found');
  const isSelf = u.id === req.user.id;
  if (isSelf && (req.body.role && req.body.role !== u.role || req.body.status && req.body.status !== u.status))
    throw new ApiError(400, 'You cannot change your own role or status');
  const changes = [];
  for (const k of ['name', 'role', 'status', 'organization']) {
    if (req.body[k] !== undefined && req.body[k] !== u[k]) { changes.push(`${k}: ${u[k]} -> ${req.body[k]}`); u[k] = req.body[k]; }
  }
  if (changes.some((c) => c.startsWith('role') || c.startsWith('status'))) { u.tokenVersion += 1; u.refreshTokens = []; } // force re-login
  await u.save();
  await log(req, 'user_updated', { targetType: 'User', targetId: u.id, details: changes.join('; ') });
  res.json(u);
});

exports.remove = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) throw new ApiError(400, 'You cannot delete your own account');
  const u = await User.findByIdAndDelete(req.params.id);
  if (!u) throw new ApiError(404, 'User not found');
  await Permission.deleteMany({ user: u._id });
  await log(req, 'user_deleted', { targetType: 'User', targetId: u.id, details: u.email });
  res.json({ message: 'User deleted' });
});

// ---- Site permissions ----
exports.listPerms = asyncHandler(async (req, res) => {
  const q = {};
  if (req.query.user) q.user = req.query.user;
  if (req.query.site) q.site = req.query.site;
  res.json(await Permission.find(q).populate('site', 'name heritageId').populate('user', 'name email').sort({ createdAt: -1 }));
});

exports.grant = asyncHandler(async (req, res) => {
  const { user, site, level, expiresAt } = req.body;
  if (!(await User.exists({ _id: user })) || !(await HeritageSite.exists({ _id: site }))) throw new ApiError(404, 'User or site not found');
  const p = await Permission.findOneAndUpdate({ user, site }, { level, expiresAt: expiresAt || null, grantedBy: req.user._id }, { upsert: true, new: true });
  await log(req, 'permission_granted', { targetType: 'Permission', targetId: p.id, details: `user ${user} -> site ${site} (${level})` });
  res.status(201).json(p);
});

exports.revoke = asyncHandler(async (req, res) => {
  const p = await Permission.findByIdAndDelete(req.params.id);
  if (!p) throw new ApiError(404, 'Permission not found');
  await log(req, 'permission_revoked', { targetType: 'Permission', targetId: p.id });
  res.json({ message: 'Access revoked' });
});
