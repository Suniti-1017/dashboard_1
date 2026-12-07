const { Image, BIMFile, ARVRFile, DocumentFile, extras } = require('../models/files');
const MB = 1024 * 1024;

const kinds = {
  images: {
    Model: Image, label: 'Image', extras: extras.images, maxSize: 100 * MB,
    exts: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'tiff', 'tif', 'svg', 'heic', 'avif'],
  },
  bim: {
    Model: BIMFile, label: 'BIM file', extras: extras.bim, maxSize: 2048 * MB,
    exts: ['ifc', 'rvt', 'rfa', 'obj', 'fbx', 'stl', 'dae', 'glb', 'gltf', 'nwd', 'nwc'],
  },
  arvr: {
    Model: ARVRFile, label: 'AR/VR asset', extras: extras.arvr, maxSize: 2048 * MB,
    exts: ['glb', 'gltf', 'usdz', 'fbx', 'obj', 'stl', 'zip', 'mtl', 'bin', 'ktx2', 'png', 'jpg', 'jpeg'],
  },
  documents: {
    Model: DocumentFile, label: 'Document', extras: extras.documents, maxSize: 500 * MB,
    exts: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt', 'csv', 'md', 'dwg', 'dxf', 'zip', 'png', 'jpg', 'jpeg'],
  },
};

// Keep only whitelisted metadata keys, coerced to the schema's types. Empty string => unset.
function pickMeta(cfg, input = {}) {
  const out = {};
  for (const [k, def] of Object.entries(cfg.extras)) {
    if (!(k in input)) continue;
    let v = input[k];
    const t = def.type || def;
    if (v === '' || v === null || v === undefined) { out[k] = undefined; continue; }
    if (t === Number) { v = Number(v); if (!Number.isFinite(v)) continue; }
    else if (t === Date) { v = new Date(v); if (isNaN(v)) continue; }
    else v = String(v).slice(0, 5000);
    out[k] = v;
  }
  if (['site', 'restricted'].includes(input.access)) out.access = input.access;
  return out;
}

module.exports = { kinds, pickMeta };
