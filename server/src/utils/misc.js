const ApiError = require('./ApiError');
exports.escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
exports.isObjectId = (s) => /^[a-f\d]{24}$/i.test(String(s));
exports.validIdParam = (req, res, next, id) =>
  exports.isObjectId(id) ? next() : next(new ApiError(400, 'Invalid id'));
exports.pageParams = (q, def = 15, max = 200) => {
  const page = Math.max(1, parseInt(q.page) || 1);
  const limit = Math.min(max, Math.max(1, parseInt(q.limit) || def));
  return { page, limit, skip: (page - 1) * limit };
};
