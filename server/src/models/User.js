const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['superadmin', 'architect', 'viewer'], default: 'viewer' },
  status: { type: String, enum: ['pending', 'active', 'revoked', 'rejected'], default: 'pending' },
  organization: { type: String, trim: true, maxlength: 200 },
  requestMessage: { type: String, trim: true, maxlength: 1000 },
  tokenVersion: { type: Number, default: 0 },
  failedAttempts: { type: Number, default: 0 },
  lockUntil: Date,
  lastLogin: Date,
  refreshTokens: [{ hash: String, expiresAt: Date, _id: false }],
  resetTokenHash: String,
  resetExpires: Date,
}, { timestamps: true });

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id;
    delete ret._id; delete ret.__v; delete ret.passwordHash; delete ret.refreshTokens;
    delete ret.resetTokenHash; delete ret.resetExpires; delete ret.failedAttempts; delete ret.lockUntil;
    delete ret.tokenVersion;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
