// Metadata fields per file kind. Names must match server/src/models/files.js
const t = (name, label, extra = {}) => ({ name, label, type: 'text', ...extra });
const ta = (name, label, extra = {}) => ({ name, label, type: 'textarea', rows: 2, ...extra });
const n = (name, label, extra = {}) => ({ name, label, type: 'number', ...extra });
const d = (name, label, extra = {}) => ({ name, label, type: 'date', ...extra });
const sel = (name, label, options, extra = {}) => ({ name, label, type: 'select', options, ...extra });

export const FIELDS = {
  images: [
    sel('category', 'Category', ['', 'Exterior', 'Interior', 'Facade', 'Architectural detail', 'Condition / damage', 'Site context', 'Historic photo', 'Other']),
    t('caption', 'Caption'),
    ta('description', 'Description'),
  ],
  bim: [
    ta('description', 'Description'),
    { group: 'Building information' },
    ta('buildingDimensions', 'Building dimensions'),
    ta('architecturalComponents', 'Architectural components'),
    ta('structuralInfo', 'Structural information'),
    ta('constructionMaterials', 'Construction materials'),
    ta('quantityInfo', 'Quantity information'),
    ta('maintenanceInfo', 'Maintenance information'),
    { group: '5D BIM: 3D geometry' },
    ta('geometryNotes', '3D building geometry notes (LOD, source, accuracy)'),
    { group: '5D BIM: time' },
    d('scheduleStart', 'Restoration start'), d('scheduleEnd', 'Restoration end'),
    ta('scheduleNotes', 'Schedule / phasing notes'),
    { group: '5D BIM: cost' },
    t('currency', 'Currency (e.g. INR, USD)'),
    n('costEstimate', 'Cost estimate'), n('budget', 'Budget'),
    n('restorationCost', 'Restoration cost'), n('maintenanceCost', 'Annual maintenance cost'),
    ta('materialQuantities', 'Material quantities'),
  ],
  arvr: [
    sel('platform', 'Platform', ['AR', 'VR', 'Metaverse']),
    ta('description', 'Description'),
    ta('metadata', 'Technical metadata (polycount, texture size, units, tool used)'),
  ],
  documents: [
    sel('docType', 'Document type', ['', 'Architectural drawing', 'Survey report', 'Historical record', 'Condition report', 'Legal / ownership', 'Research paper', 'Other']),
    ta('description', 'Description'),
  ],
};

export const ACCEPT = {
  images: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'tiff', 'tif', 'svg', 'heic', 'avif'],
  bim: ['ifc', 'rvt', 'rfa', 'obj', 'fbx', 'stl', 'dae', 'glb', 'gltf', 'nwd', 'nwc'],
  arvr: ['glb', 'gltf', 'usdz', 'fbx', 'obj', 'stl', 'zip', 'mtl', 'bin', 'ktx2', 'png', 'jpg', 'jpeg'],
  documents: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt', 'csv', 'md', 'dwg', 'dxf', 'zip', 'png', 'jpg', 'jpeg'],
};
