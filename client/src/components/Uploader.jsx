import { useRef, useState } from 'react';
import { UploadCloud, CheckCircle2, AlertCircle, X } from 'lucide-react';
import api, { errMsg } from '../api/client';
import FieldsForm from './FieldsForm';
import { ACCEPT } from '../utils/fields';
import { formatBytes } from '../utils/helpers';

const CHUNK = 5 * 1024 * 1024;

async function uploadOne(file, { kind, siteId, parentId, meta }, onProgress) {
  const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK));
  const key = `heritage-upload:${kind}:${siteId}:${file.name}:${file.size}:${file.lastModified}`;
  let uploadId = null, received = new Set();

  // Resume an interrupted upload of the same file if the server still has its chunks.
  const saved = localStorage.getItem(key);
  if (saved) {
    try { const { data } = await api.get(`/uploads/${saved}`); uploadId = saved; received = new Set(data.received); }
    catch { localStorage.removeItem(key); }
  }
  if (!uploadId) {
    const { data } = await api.post('/uploads/init', { kind, siteId, filename: file.name, size: file.size, totalChunks });
    uploadId = data.uploadId; localStorage.setItem(key, uploadId);
  }
  for (let n = 0; n < totalChunks; n++) {
    if (received.has(n)) { onProgress(((n + 1) / totalChunks) * 100); continue; }
    const blob = file.slice(n * CHUNK, Math.min(file.size, (n + 1) * CHUNK));
    for (let attempt = 1; ; attempt++) {
      try {
        await api.put(`/uploads/${uploadId}/chunks/${n}`, blob, { headers: { 'Content-Type': 'application/octet-stream' } });
        break;
      } catch (e) {
        if (attempt >= 3 || (e.response && e.response.status < 500 && e.response.status !== 401)) throw e;
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
    onProgress(((n + 1) / totalChunks) * 100);
  }
  const { data } = await api.post(`/uploads/${uploadId}/complete`, { siteId, parentId, meta });
  localStorage.removeItem(key);
  return data;
}

export default function Uploader({ kind, sites, siteId: fixedSite, fields, defaultMeta = {}, parent, onDone }) {
  const [siteId, setSiteId] = useState(fixedSite || parent?.site?._id || parent?.site || '');
  const [meta, setMeta] = useState(defaultMeta);
  const [rows, setRows] = useState([]); // {file, progress, status, error}
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const input = useRef(null);
  const accept = ACCEPT[kind].map((e) => '.' + e).join(',');

  const pick = (list) => {
    const arr = [...list].map((file) => ({ file, progress: 0, status: 'ready' }));
    setRows((r) => (parent ? arr.slice(0, 1) : [...r, ...arr]));
  };
  const patch = (i, p) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const start = async () => {
    setMsg('');
    if (!siteId) return setMsg('Choose a heritage site first.');
    if (!rows.length) return setMsg('Choose at least one file.');
    setBusy(true);
    let ok = 0;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].status === 'done') { ok++; continue; }
      patch(i, { status: 'uploading', progress: 0, error: '' });
      try {
        await uploadOne(rows[i].file, { kind, siteId, parentId: parent?._id, meta }, (p) => patch(i, { progress: p }));
        patch(i, { status: 'done', progress: 100 }); ok++;
      } catch (e) { patch(i, { status: 'error', error: errMsg(e) }); }
    }
    setBusy(false);
    if (ok === rows.length) onDone?.(); else setMsg(`${ok} of ${rows.length} uploaded. Fix the errors and press Upload again to retry the rest.`);
  };

  return (
    <div className="space-y-4">
      {!fixedSite && !parent && (
        <div>
          <label className="label" htmlFor="up-site">Heritage site *</label>
          <select id="up-site" className="input" value={siteId} onChange={(e) => setSiteId(e.target.value)}>
            <option value="">Select a site…</option>
            {sites.map((s) => <option key={s._id} value={s._id}>{s.heritageId} · {s.name}</option>)}
          </select>
        </div>
      )}
      {parent && <p className="rounded bg-beige-100 p-3 text-sm">Uploading a new version of <b>{parent.originalName}</b> (currently v{parent.version}). The previous version stays available.</p>}

      <div
        onClick={() => input.current.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}
        className="cursor-pointer rounded-lg border-2 border-dashed border-beige-300 bg-beige-50 p-6 text-center hover:border-gold-500"
      >
        <UploadCloud className="mx-auto mb-2 text-gold-600" />
        <p className="text-sm font-medium text-brown-700">Drop {parent ? 'the new file' : 'files'} here or click to browse</p>
        <p className="mt-1 text-xs text-brown-400">Allowed: {ACCEPT[kind].join(', ')}. Large files upload in resumable 5 MB chunks.</p>
        <input ref={input} type="file" hidden multiple={!parent} accept={accept} onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
      </div>

      {rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((r, i) => (
            <li key={i} className="rounded border border-beige-200 p-2.5 text-sm">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate">{r.file.name} <span className="text-brown-400">({formatBytes(r.file.size)})</span></span>
                {r.status === 'done' && <CheckCircle2 size={16} className="text-green-700" />}
                {r.status === 'error' && <AlertCircle size={16} className="text-red-700" />}
                {!busy && r.status !== 'done' && <button aria-label="Remove" onClick={() => setRows(rows.filter((_, j) => j !== i))}><X size={16} /></button>}
              </div>
              {(r.status === 'uploading' || r.status === 'done') && (
                <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-beige-200"><div className="h-full bg-gold-500 transition-all" style={{ width: `${r.progress}%` }} /></div>
              )}
              {r.error && <p className="mt-1 text-xs text-red-700">{r.error}</p>}
            </li>
          ))}
        </ul>
      )}

      {fields.length > 0 && (
        <details className="rounded border border-beige-200 p-3" open={kind !== 'bim'}>
          <summary className="cursor-pointer text-sm font-medium text-brown-700">Details {kind === 'bim' ? '(5D BIM data, optional)' : '(optional)'} — applied to every file in this upload</summary>
          <div className="mt-3"><FieldsForm fields={fields} values={meta} onChange={setMeta} /></div>
        </details>
      )}

      {msg && <p className="text-sm text-red-700" role="alert">{msg}</p>}
      <div className="flex justify-end">
        <button className="btn-primary" disabled={busy} onClick={start}>{busy ? 'Uploading…' : 'Upload'}</button>
      </div>
    </div>
  );
}
