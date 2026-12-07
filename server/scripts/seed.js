require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const User = require('../src/models/User');

(async () => {
  const { MONGO_URI, SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
  if (!MONGO_URI || !SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) { console.error('Set MONGO_URI, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD in .env'); process.exit(1); }
  if (SEED_ADMIN_PASSWORD.length < 10) { console.error('SEED_ADMIN_PASSWORD must be at least 10 characters'); process.exit(1); }
  await mongoose.connect(MONGO_URI);
  const email = SEED_ADMIN_EMAIL.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) { console.log(`User ${email} already exists. Nothing to do.`); }
  else {
    await User.create({ name: SEED_ADMIN_NAME || 'Super Admin', email, role: 'superadmin', status: 'active', passwordHash: await bcrypt.hash(SEED_ADMIN_PASSWORD, 12) });
    console.log(`Super administrator created: ${email}\nSign in, then change the password under Settings.`);
  }
  await mongoose.disconnect();
})();
