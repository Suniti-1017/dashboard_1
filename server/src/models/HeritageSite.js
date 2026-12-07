const mongoose = require('mongoose');
const s = (n = 5000) => ({ type: String, trim: true, maxlength: n });

const siteSchema = new mongoose.Schema({
  heritageId: { type: String, unique: true, required: true },
  name: { ...s(200), required: true },
  address: { ...s(500), required: true },
  city: s(120), state: s(120), country: s(120),
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
  history: s(), architecturalStyle: s(200), constructionPeriod: s(200), buildingType: s(200),
  condition: { type: String, enum: ['', 'Excellent', 'Good', 'Fair', 'Poor', 'Ruinous'], default: '' },
  description: s(), materials: s(), significance: s(),
  documentedOn: Date,
  researcher: s(200),
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

siteSchema.index({ name: 1 });
siteSchema.index({ createdBy: 1 });
module.exports = mongoose.model('HeritageSite', siteSchema);
