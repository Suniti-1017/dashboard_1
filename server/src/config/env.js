require('dotenv').config();
const path = require('path');

const need = (k) => {
  if (!process.env[k]) { console.error(`Missing required environment variable: ${k}`); process.exit(1); }
  return process.env[k];
};
const accessSecret = need('JWT_ACCESS_SECRET');
if (accessSecret.length < 32) { console.error('JWT_ACCESS_SECRET must be at least 32 characters'); process.exit(1); }

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  mongoUri: need('MONGO_URI'),
  accessSecret,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  storageDir: path.resolve(process.env.STORAGE_DIR || path.join(__dirname, '../../storage')),
  trustProxy: Number(process.env.TRUST_PROXY || 0),
  serveClient: process.env.SERVE_CLIENT === 'true',
  clientDist: path.resolve(process.env.CLIENT_DIST || path.join(__dirname, '../../../client/dist')),
  smtp: {
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER, pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || 'Heritage Dashboard <no-reply@localhost>',
  },
};
