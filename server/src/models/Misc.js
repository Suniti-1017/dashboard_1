const mongoose = require('mongoose');
const { Schema } = mongoose;
const ref = (m, extra = {}) => ({ type: Schema.Types.ObjectId, ref: m, ...extra });

const FileVersion = mongoose.model('FileVersion', new Schema({
  parentKind: { type: String, required: true },
  parent: { type: Schema.Types.ObjectId, required: true, index: true },
  site: ref('HeritageSite', { index: true }),
  versionNo: Number,
  originalName: String,
  size: Number,
  storageKey: String,
  checksum: String,
  uploadedBy: ref('User'),
}, { timestamps: { createdAt: true, updatedAt: false } }));

const ActivityLog = mongoose.model('ActivityLog', new Schema({
  user: ref('User'),
  userName: String,
  action: { type: String, index: true },
  targetType: String,
  targetId: String,
  details: String,
  ip: String,
  userAgent: String,
}, { timestamps: { createdAt: true, updatedAt: false } }));

const permSchema = new Schema({
  user: ref('User', { required: true }),
  site: ref('HeritageSite', { required: true }),
  level: { type: String, enum: ['view', 'edit'], default: 'view' },
  grantedBy: ref('User'),
  expiresAt: Date,
}, { timestamps: true });
permSchema.index({ user: 1, site: 1 }, { unique: true });
const Permission = mongoose.model('Permission', permSchema);

const ArchitectRecord = mongoose.model('ArchitectRecord', new Schema({
  architect: ref('User', { required: true }),
  site: ref('HeritageSite', { required: true, unique: true }),
  status: { type: String, enum: ['draft', 'submitted', 'approved', 'needs_revision'], default: 'draft' },
  notes: { type: String, trim: true, maxlength: 5000 },
  reviewNotes: { type: String, trim: true, maxlength: 5000 },
}, { timestamps: true }));

module.exports = { FileVersion, ActivityLog, Permission, ArchitectRecord };
