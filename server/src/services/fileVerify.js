const fs = require('fs');
const FileType = require('file-type');
const ApiError = require('../utils/ApiError');

async function head(p, n = 4096) {
  const fh = await fs.promises.open(p, 'r');
  try { const b = Buffer.alloc(n); const { bytesRead } = await fh.read(b, 0, n, 0); return b.subarray(0, bytesRead); }
  finally { await fh.close(); }
}
const starts = (b, s) => b.subarray(0, s.length).toString('latin1') === s;
const isText = (b) => !b.includes(0);
const isPE = (b) => {
  if (b.length < 64 || b[0] !== 0x4d || b[1] !== 0x5a) return false;
  const off = b.readUInt32LE(0x3c);
  return off + 4 <= b.length ? b.toString('latin1', off, off + 4) === 'PE\0\0' : true;
};
const isExecutable = (b) =>
  isPE(b) || starts(b, '\x7fELF') || starts(b, '#!') ||
  ['cffaedfe', 'cefaedfe', 'feedface', 'feedfacf', 'cafebabe'].includes(b.subarray(0, 4).toString('hex'));
const OLE = Buffer.from('d0cf11e0a1b11ae1', 'hex');

const IMG_MIME = {
  jpg: ['image/jpeg'], jpeg: ['image/jpeg'], png: ['image/png'], gif: ['image/gif'], webp: ['image/webp'],
  tif: ['image/tiff'], tiff: ['image/tiff'], bmp: ['image/bmp'],
  heic: ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence'], avif: ['image/avif'],
};

exports.MIME = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp',
  tif: 'image/tiff', tiff: 'image/tiff', svg: 'image/svg+xml', heic: 'image/heic', avif: 'image/avif',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', usdz: 'model/vnd.usdz+zip', obj: 'model/obj', stl: 'model/stl',
  fbx: 'application/octet-stream', dae: 'model/vnd.collada+xml', ifc: 'application/x-step',
  pdf: 'application/pdf', zip: 'application/zip', txt: 'text/plain', csv: 'text/csv', md: 'text/markdown',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

const bad = (ext) => new ApiError(400, `The file content does not match a valid .${ext} file`);

// Throws ApiError if the file's real content does not match its extension.
exports.verify = async (ext, filePath, size) => {
  const b = await head(filePath);
  if (b.length === 0) throw new ApiError(400, 'File is empty');
  if (isExecutable(b)) throw new ApiError(400, 'Executable content is not allowed');

  if (IMG_MIME[ext]) {
    const t = await FileType.fromFile(filePath);
    if (!t || !IMG_MIME[ext].includes(t.mime)) throw bad(ext);
    return;
  }
  switch (ext) {
    case 'svg': {
      if (size > 5 * 1024 * 1024) throw new ApiError(400, 'SVG files larger than 5 MB are not accepted');
      const txt = await fs.promises.readFile(filePath, 'utf8');
      if (!/<svg[\s>]/i.test(txt)) throw bad(ext);
      if (/<script|<foreignObject|<iframe|<embed|<object|\son\w+\s*=|javascript:/i.test(txt))
        throw new ApiError(400, 'SVG contains active content (scripts or event handlers) and was rejected');
      return;
    }
    case 'glb': if (!starts(b, 'glTF')) throw bad(ext); return;
    case 'gltf': {
      if (!isText(b) || !/^\s*\{/.test(b.toString('utf8'))) throw bad(ext);
      if (size < 50 * 1024 * 1024) {
        try { const j = JSON.parse(await fs.promises.readFile(filePath, 'utf8')); if (!j.asset) throw 0; } catch { throw bad(ext); }
      }
      return;
    }
    case 'usdz': case 'zip': case 'docx': case 'xlsx':
      if (!(b[0] === 0x50 && b[1] === 0x4b)) throw bad(ext); return;
    case 'pdf': if (!starts(b, '%PDF')) throw bad(ext); return;
    case 'ifc': if (!b.toString('latin1', 0, 200).includes('ISO-10303-21')) throw bad(ext); return;
    case 'fbx':
      if (!starts(b, 'Kaydara FBX Binary') && !(isText(b) && b.toString('utf8').includes('FBX'))) throw bad(ext); return;
    case 'dae': if (!b.toString('utf8').includes('COLLADA')) throw bad(ext); return;
    case 'obj': case 'mtl': case 'txt': case 'csv': case 'md': case 'dxf':
      if (!isText(b)) throw bad(ext); return;
    case 'stl': {
      if (starts(b, 'solid') && isText(b)) return;
      if (b.length >= 84 && size === 84 + 50 * b.readUInt32LE(80)) return;
      throw bad(ext);
    }
    case 'rvt': case 'rfa': case 'doc': case 'xls':
      if (!b.subarray(0, 8).equals(OLE)) throw bad(ext); return;
    default: return; // nwd, nwc, dwg, bin, ktx2...: only the executable check applies
  }
};
