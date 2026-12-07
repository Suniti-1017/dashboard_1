const express = require('express');
const { authenticate, authorize, WRITERS } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { uploadLimiter } = require('../middleware/rateLimit');
const V = require('../utils/validators');
const up = require('../controllers/uploads');

const r = express.Router();
r.use(uploadLimiter, authenticate, authorize(...WRITERS));
r.post('/init', express.json({ limit: '10kb' }), validate(V.uploadInit), up.init);
r.get('/:id', up.status);
r.put('/:id/chunks/:n', express.raw({ type: '*/*', limit: up.CHUNK + 1024 }), up.chunk);
r.post('/:id/complete', express.json({ limit: '50kb' }), validate(V.uploadComplete), up.complete);
module.exports = r;
