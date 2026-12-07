const mongoose = require('mongoose');
const env = require('./config/env');
const app = require('./app');
const { sweepStale } = require('./controllers/uploads');

mongoose.connect(env.mongoUri).then(async () => {
  console.log('MongoDB connected');
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).init()));
  const server = app.listen(env.port, () => console.log(`API listening on http://localhost:${env.port} (${env.nodeEnv})`));
  server.requestTimeout = 0; // allow long uploads/downloads of large models
  setInterval(sweepStale, 60 * 60 * 1000).unref();
  const stop = () => server.close(() => mongoose.disconnect().then(() => process.exit(0)));
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}).catch((e) => { console.error('Failed to start:', e.message); process.exit(1); });
