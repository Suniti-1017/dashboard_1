const ApiError = require('../utils/ApiError');
exports.validate = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.body);
  if (!r.success) {
    const details = r.error.issues.map((i) => `${i.path.join('.') || 'value'}: ${i.message}`);
    return next(new ApiError(400, details[0], details));
  }
  req.body = r.data;
  next();
};
