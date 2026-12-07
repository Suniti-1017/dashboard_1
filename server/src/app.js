const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const env = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();
app.set('trust proxy', env.trustProxy);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'wasm-unsafe-eval'"], // wasm: IFC viewer
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      workerSrc: ["'self'", 'blob:'],
      frameSrc: ["'self'", 'blob:'],
      objectSrc: ["'none'"],
      frameAncestors: ["'self'"],
    },
  },
}));
app.use(cors({ origin: env.clientUrl, credentials: true }));
if (env.nodeEnv !== 'test') app.use(morgan(env.isProd ? 'combined' : 'dev'));
app.use(cookieParser());

// Upload routes carry raw binary bodies, so they are mounted before the JSON/sanitize middleware
// (they use their own parsers and zod validation).
app.use('/api/uploads', require('./routes/uploads'));

app.use(express.json({ limit: '1mb' }));
app.use(mongoSanitize());
app.use('/api', apiLimiter);
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', require('./routes'));
app.use('/api', notFound);

if (env.serveClient && fs.existsSync(env.clientDist)) {
  app.use(express.static(env.clientDist, { index: false, maxAge: '1h' }));
  app.get('*', (req, res) => res.sendFile(path.join(env.clientDist, 'index.html')));
}

app.use(errorHandler);
module.exports = app;
