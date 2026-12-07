const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const env = require('../config/env');

const dirs = {
  files: path.join(env.storageDir, 'files'),
  thumbs: path.join(env.storageDir, 'thumbs'),
  tmp: path.join(env.storageDir, 'tmp'),
  backups: path.join(env.storageDir, 'backups'),
};
Object.values(dirs).forEach((d) => fs.mkdirSync(d, { recursive: true }));

exports.dirs = dirs;
exports.filePath = (key) => path.join(dirs.files, path.basename(key));
exports.thumbPath = (fileId, size) => path.join(dirs.thumbs, `${path.basename(fileId)}_${size}.webp`);

exports.removeFile = async (p) => { try { await fs.promises.unlink(p); } catch { /* already gone */ } };

exports.removeFileAndThumbs = async (doc) => {
  await exports.removeFile(exports.filePath(doc.storageKey));
  await exports.removeFile(exports.thumbPath(doc.fileId, 's'));
  await exports.removeFile(exports.thumbPath(doc.fileId, 'l'));
};

// Creates a small (480px) and large (1600px) WebP preview. Never throws: not every format is supported.
exports.makeThumbs = async (src, ext, fileId) => {
  try {
    let input = src;
    if (ext === 'heic') {
      const convert = require('heic-convert');
      const buffer = await fs.promises.readFile(src);
      input = Buffer.from(await convert({ buffer, format: 'JPEG', quality: 0.85 }));
    }
    for (const [tag, px] of [['s', 480], ['l', 1600]]) {
      await sharp(input, { failOn: 'none', limitInputPixels: 400e6 }).rotate()
        .resize(px, px, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 75 })
        .toFile(exports.thumbPath(fileId, tag));
    }
    return true;
  } catch (e) {
    console.warn(`thumbnail skipped for .${ext}: ${e.message}`);
    return false;
  }
};
