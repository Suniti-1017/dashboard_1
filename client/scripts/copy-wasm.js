// Copies the IFC parser's WebAssembly file into public/ so the browser can load it.
import fs from 'fs';
import path from 'path';
const src = path.resolve('node_modules/web-ifc/web-ifc.wasm');
const dest = path.resolve('public/web-ifc.wasm');
try { fs.mkdirSync('public', { recursive: true }); fs.copyFileSync(src, dest); console.log('Copied web-ifc.wasm'); }
catch (e) { console.warn('Could not copy web-ifc.wasm (IFC preview will be unavailable):', e.message); }
