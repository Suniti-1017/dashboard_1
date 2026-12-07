const rateLimit = require('express-rate-limit');
const mk = (windowMs, limit, message) => rateLimit({
  windowMs, limit, standardHeaders: true, legacyHeaders: false,
  message: { message },
});
exports.apiLimiter = mk(15 * 60 * 1000, 1000, 'Too many requests, please slow down.');
exports.loginLimiter = mk(15 * 60 * 1000, 10, 'Too many attempts. Try again in 15 minutes.');
exports.sensitiveLimiter = mk(60 * 60 * 1000, 10, 'Too many requests. Try again later.');
exports.uploadLimiter = mk(15 * 60 * 1000, 5000, 'Upload rate limit reached. Try again shortly.');
