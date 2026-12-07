const mongoose = require('mongoose');
const { Schema } = mongoose;
const s = () => ({ type: String, trim: true, maxlength: 5000 });

// Fields that differ per file kind. Also used to whitelist what clients may set.
const extras = {
  images: { category: s(), caption: s(), description: s() },
  bim: {
    description: s(), buildingDimensions: s(), architecturalComponents: s(), structuralInfo: s(),
    constructionMaterials: s(), quantityInfo: s(), maintenanceInfo: s(),
    // 5D BIM: 3D geometry + time + cost
    geometryNotes: s(), scheduleStart: Date, scheduleEnd: Date, scheduleNotes: s(),
    costEstimate: Number, budget: Number, materialQuantities: s(),
    restorationCost: Number, maintenanceCost: Number, currency: s(),
  },
  arvr: {
    platform: { type: String, enum: ['AR', 'VR', 'Metaverse'], default: 'AR' },
    description: s(), metadata: s(),
  },
  documents: { docType: s(), description: s() },
};

const base = {
  fileId: { type: String, required: true, unique: true },
  originalName: { type: String, required: true },
  extension: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  storageKey: { type: String, required: true },
  checksum: { type: String, required: true },
  site: { type: Schema.Types.ObjectId, ref: 'HeritageSite', required: true, index: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  version: { type: Number, default: 1 },
  access: { type: String, enum: ['site', 'restricted'], default: 'site' }, // restricted = uploader + admins only
  hasThumb: { type: Boolean, default: false },
};

const make = (name, collection, fields) =>
  mongoose.model(name, new Schema({ ...base, ...fields }, { timestamps: true, collection }));

module.exports = {
  extras,
  Image: make('Image', 'images', extras.images),
  BIMFile: make('BIMFile', 'bimfiles', extras.bim),
  ARVRFile: make('ARVRFile', 'arvrfiles', extras.arvr),
  DocumentFile: make('DocumentFile', 'documents', extras.documents),
};
