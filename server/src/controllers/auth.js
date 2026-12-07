const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { log } = require('../middleware/audit');
const { sendMail } = require('../services/mailer');

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', 12);
const REFRESH_DAYS = 7;

const signAccess = (u) => jwt.sign({ sub: u.id, tv: u.tokenVersion }, env.accessSecret, { expiresIn: '15m', algorithm: 'HS256' });

async function issueSession(res, user) {
  const raw = crypto.randomBytes(48).toString('hex');
  const now = new Date();
  user.refreshTokens = user.refreshTokens.filter((t) => t.expiresAt > now).slice(-4);
  user.refreshTokens.push({ hash: sha(raw), expiresAt: new Date(Date.now() + REFRESH_DAYS * 864e5) });
  await user.save();
  res.cookie('rt', raw, {
    httpOnly: true, secure: env.isProd, sameSite: 'strict', path: '/api/auth', maxAge: REFRESH_DAYS * 864e5,
  });
  return { accessToken: signAccess(user), user };
}

exports.requestAccess = asyncHandler(async (req, res) => {
  const { name, email, password, organization, message } = req.body;
  const exists = await User.findOne({ email });
  if (!exists) {
    const u = await User.create({
      name, email, organization, requestMessage: message, role: 'viewer', status: 'pending',
      passwordHash: await bcrypt.hash(password, 12),
    });
    await log(req, 'access_requested', { user: u, targetType: 'User', targetId: u.id });
  }
  // Same response either way so emails cannot be enumerated.
  res.status(201).json({ message: 'Request received. An administrator must approve it before you can sign in.' });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) { await bcrypt.compare(password, DUMMY_HASH); throw new ApiError(401, 'Invalid email or password'); }
  if (user.lockUntil && user.lockUntil > new Date())
    throw new ApiError(423, 'Account temporarily locked after repeated failures. Try again in a few minutes.');
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    user.failedAttempts += 1;
    if (user.failedAttempts >= 5) { user.lockUntil = new Date(Date.now() + 15 * 60000); user.failedAttempts = 0; }
    await user.save();
    await log(req, 'login_failed', { user, targetType: 'User', targetId: user.id });
    throw new ApiError(401, 'Invalid email or password');
  }
  if (user.status === 'pending') throw new ApiError(403, 'Your access request is still waiting for administrator approval.');
  if (user.status !== 'active') throw new ApiError(403, 'Your access has been revoked or declined. Contact an administrator.');
  user.failedAttempts = 0; user.lockUntil = undefined; user.lastLogin = new Date();
  const session = await issueSession(res, user);
  await log(req, 'login', { user, targetType: 'User', targetId: user.id });
  res.json(session);
});

exports.refresh = asyncHandler(async (req, res) => {
  const raw = req.cookies?.rt;
  if (!raw) throw new ApiError(401, 'No session');
  const h = sha(raw);
  const user = await User.findOne({ 'refreshTokens.hash': h });
  const entry = user?.refreshTokens.find((t) => t.hash === h);
  if (!user || !entry || entry.expiresAt < new Date() || user.status !== 'active') {
    res.clearCookie('rt', { path: '/api/auth' });
    throw new ApiError(401, 'Session expired');
  }
  user.refreshTokens = user.refreshTokens.filter((t) => t.hash !== h); // rotate
  res.json(await issueSession(res, user));
});

exports.logout = asyncHandler(async (req, res) => {
  const raw = req.cookies?.rt;
  if (raw) {
    const h = sha(raw);
    const user = await User.findOne({ 'refreshTokens.hash': h });
    if (user) {
      user.refreshTokens = user.refreshTokens.filter((t) => t.hash !== h);
      await user.save();
      await log(req, 'logout', { user, targetType: 'User', targetId: user.id });
    }
  }
  res.clearCookie('rt', { path: '/api/auth' });
  res.json({ message: 'Signed out' });
});

exports.me = (req, res) => res.json({ user: req.user });

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) throw new ApiError(400, 'Current password is incorrect');
  user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  user.tokenVersion += 1; user.refreshTokens = [];
  const session = await issueSession(res, user);
  await log(req, 'password_changed', { targetType: 'User', targetId: user.id });
  res.json(session);
});

exports.forgot = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email, status: 'active' });
  if (user) {
    const raw = crypto.randomBytes(32).toString('hex');
    user.resetTokenHash = sha(raw); user.resetExpires = new Date(Date.now() + 30 * 60000);
    await user.save();
    await sendMail({
      to: user.email, subject: 'Reset your Heritage Dashboard password',
      text: `Use this link within 30 minutes to set a new password:\n${env.clientUrl}/reset-password?token=${raw}\n\nIf you did not request this, ignore this email.`,
    });
    await log(req, 'password_reset_requested', { user, targetType: 'User', targetId: user.id });
  }
  res.json({ message: 'If that email belongs to an active account, a reset link has been sent.' });
});

exports.reset = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetTokenHash: sha(req.body.token), resetExpires: { $gt: new Date() } });
  if (!user) throw new ApiError(400, 'Reset link is invalid or has expired');
  user.passwordHash = await bcrypt.hash(req.body.password, 12);
  user.resetTokenHash = undefined; user.resetExpires = undefined;
  user.tokenVersion += 1; user.refreshTokens = []; user.failedAttempts = 0; user.lockUntil = undefined;
  await user.save();
  await log(req, 'password_reset', { user, targetType: 'User', targetId: user.id });
  res.json({ message: 'Password updated. You can sign in now.' });
});
