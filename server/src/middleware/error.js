const env = require('../config/env');
const ApiError = require('../utils/ApiError');

exports.notFound = (req, res, next) => next(new ApiError(404, 'Not found'));

// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  let status = err.status || 500, message = err.message, details = err.details;
  if (err.name === 'ValidationError') { status = 400; details = Object.values(err.errors).map((e) => e.message); message = details[0]; }
  else if (err.name === 'CastError') { status = 400; message = 'Invalid value'; }
  else if (err.code === 11000) { status = 409; message = 'A record with that value already exists'; }
  else if (err.type === 'entity.too.large') { status = 413; message = 'Request too large'; }
  else if (!(err instanceof ApiError) && status === 500) {
    console.error(err);
    if (env.isProd) message = 'Internal server error';
  }
  res.status(status).json({ message, details });
};
