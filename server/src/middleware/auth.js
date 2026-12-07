const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Verifies the access token AND re-checks the user in the database on every request,
// so revoking a user or bumping tokenVersion takes effect immediately.
exports.authenticate = asyncHandler(async (req, res, next) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) throw new ApiError(401, 'Authentication required');
  let payload;
  try { payload = jwt.verify(h.slice(7), env.accessSecret, { algorithms: ['HS256'] }); }
  catch { throw new ApiError(401, 'Invalid or expired token'); }
  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'active' || user.tokenVersion !== payload.tv)
    throw new ApiError(401, 'Session is no longer valid');
  req.user = user;
  next();
});

exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(new ApiError(403, 'You do not have permission to perform this action'));

exports.ADMIN = 'superadmin';
exports.WRITERS = ['superadmin', 'architect'];
