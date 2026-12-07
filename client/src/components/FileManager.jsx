import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, History, Pencil, Trash2, Upload, FilePlus2, Search, FileBox } from 'lucide-react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Modal from './Modal';
import Uploader from './Uploader';
import FieldsForm from './FieldsForm';
import AuthImage from './AuthImage';
import ModelViewer, { isModelExt } from './ModelViewer';
import { FIELDS } from '../utils/fields';
import { formatBytes, fmtDate, fmtDateTime, downloadFile, money } from '../utils/helpers';

const PREVIEW_IMG = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'avif'];

function PdfPreview({ path }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let u; api.get(path, { responseType: 'blob', params: { inline: 1 } }).then((r) => { u = URL.createObjectURL(r.data); setUrl(u); });
    return () => u && URL.revokeObjectURL(u);
  }, [path]);
  return url ? <iframe title="PDF preview" src={url} className="h-[70vh] w-full rounded border border-beige-200" /> : <p className="text-sm">Loading…</p>;
}

function Preview({ kind, item }) {
  const base = `/files/${kind}/${item._id}`;
  if (kind === 'images' || (['png', 'jpg', 'jpeg'].includes(item.extension) && kind !== 'bim'))
    return item.hasThumb
      ? <AuthImage path={`${base}/thumb?size=l`} alt={item.caption || item.originalName} className="mx-auto max-h-[70vh] rounded" />
      : PREVIEW_IMG.includes(item.extension)
        ? <AuthImage path={`${base}/download?inline=1`} alt={item.originalName} className="mx-auto max-h-[70vh] rounded" />
        : <Fallback item={item} kind={kind} note="This image format cannot be shown in every browser. Download the original to view it." />;
  if (isModelExt(item.extension)) return <ModelViewer path={`${base}/download?inline=1`} ext={item.extension} size={item.size} />;
  if (item.extension === 'pdf') return <PdfPreview path={`${base}/download`} />;
  const notes = {
    usdz: 'USDZ files are for Apple AR Quick Look. Download the file and open it on an iPhone or iPad (or in Preview on a Mac).',
    rvt: 'Revit files are proprietary. Open the download in Autodesk Revit, or export to IFC/GLB from Revit to preview it here.',
    rfa: 'Revit family files are proprietary. Open the download in Autodesk Revit, or export to IFC/GLB to preview it here.',
    nwd: 'Navisworks files are proprietary. Open the download in Navisworks, or export to IFC/GLB to preview it here.',
    nwc: 'Navisworks files are proprietary. Open the download in Navisworks, or export to IFC/GLB to preview it here.',
  };
  return <Fallback item={item} kind={kind} note={notes[item.extension] || 'No in-browser preview exists for this format. Use the secure download.'} />;
}
function Fallback({ item, kind, note }) {
  return (
    <div className="grid place-items-center gap-3 rounded bg-beige-50 p-10 text-center">
      <FileBox size={36} className="text-gold-600" />
      <p className="max-w-md text-sm">{note}</p>
      <button className="btn-primary" onClick={() => downloadFile(`/files/${kind}/${item._id}/download`, item.originalName)}><Download size={16} /> Download .{item.extension}</button>
    </div>
  );
}
const canPreview = (kind, it) => kind === 'images' || isModelExt(it.extension) || it.extension === 'pdf' || ['usdz', 'rvt', 'rfa', 'nwd', 'nwc'].includes(it.extension);

export default function FileManager({ kind, title, siteId, platforms, gallery = false, subtitle }) {
  const { user } = useAuth();
  const canWrite = ['superadmin', 'architect'].includes(user.role);
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [filters, setFilters] = useState({ q: '', site: siteId || '', ext: '', category: '', platform: '' });
  const [applied, setApplied] = useState(filters);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // {type, item}
  const [editVals, setEditVals] = useState({});
  const [versions, setVersions] = useState([]);
  const [saving, setSaving] = useState(false);

  const platformsKey = platforms ? platforms.join(',') : '';
  const fields = useMemo(() => (FIELDS[kind] || []).map((f) => (f.name === 'platform' && platforms ? { ...f, options: platforms } : f)), [kind, platformsKey]);
  const limit = gallery ? 24 : 12;

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data } = await api.get(`/files/${kind}`, { params: { ...applied, platforms: platformsKey || undefined, page, limit } });
      setItems(data.items); setTotal(data.total); setPages(data.pages);
    } catch (e) { setError(errMsg(e)); } finally { setLoading(false); }
  }, [kind, applied, page, platformsKey, limit]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (siteId) return;
    api.get('/sites', { params: { limit: 200, sortBy: 'name', order: 'asc' } }).then((r) => setSites(r.data.items)).catch(() => {});
  }, [siteId]);

  const openEdit = (item) => { setEditVals({ ...Object.fromEntries(fields.filter((f) => f.name).map((f) => [f.name, f.type === 'date' && item[f.name] ? item[f.name].slice(0, 10) : item[f.name] ?? ''])), access: item.access }); setModal({ type: 'edit', item }); };
  const saveEdit = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await api.patch(`/files/${kind}/${modal.item._id}`, editVals); setModal(null); load(); }
    catch (er) { alert(errMsg(er)); } finally { setSaving(false); }
  };
  const remove = async (it) => {
    if (!window.confirm(`Delete "${it.originalName}" and all of its versions? This cannot be undone.`)) return;
    try { await api.delete(`/files/${kind}/${it._id}`); load(); } catch (e) { alert(errMsg(e)); }
  };
  const openVersions = async (it) => {
    setModal({ type: 'versions', item: it }); setVersions([]);
    try { setVersions((await api.get(`/files/${kind}/${it._id}/versions`)).data); } catch (e) { alert(errMsg(e)); }
  };
  const mayModify = (it) => user.role === 'superadmin' || (user.role === 'architect' && (it.uploadedBy?._id === user.id));
  const apply = (e) => { e.preventDefault(); setPage(1); setApplied(filters); };
  const done = () => { setModal(null); load(); };
  const defaultMeta = kind === 'arvr' && platforms ? { platform: platforms[0] } : {};

  const actions = (it) => (
    <div className="flex flex-wrap gap-1.5">
      {canPreview(kind, it) && <button className="btn-outline btn-sm" onClick={() => setModal({ type: 'preview', item: it })}><Eye size={14} /> View</button>}
      <button className="btn-outline btn-sm" onClick={() => downloadFile(`/files/${kind}/${it._id}/download`, it.originalName)}><Download size={14} /></button>
      <button className="btn-outline btn-sm" title="Version history" onClick={() => openVersions(it)}><History size={14} /></button>
      {canWrite && mayModify(it) && <>
        <button className="btn-outline btn-sm" title="Edit details" onClick={() => openEdit(it)}><Pencil size={14} /></button>
        <button className="btn-outline btn-sm" title="Upload new version" onClick={() => setModal({ type: 'version', item: it })}><FilePlus2 size={14} /></button>
        <button className="btn-outline btn-sm text-red-700" title="Delete" onClick={() => remove(it)}><Trash2 size={14} /></button>
      </>}
    </div>
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">{title}</h1>
          {subtitle && <p className="mt-1 max-w-2xl text-sm text-brown-500">{subtitle}</p>}
        </div>
        {canWrite && <button className="btn-primary" onClick={() => setModal({ type: 'upload' })}><Upload size={16} /> Upload</button>}
      </div>

      <form onSubmit={apply} className="panel grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search size={15} className="absolute left-2.5 top-2.5 text-brown-400" />
          <input className="input pl-8" placeholder="Search file name, caption, description" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} aria-label="Search" />
        </div>
        {!siteId && (
          <select className="input" value={filters.site} onChange={(e) => setFilters({ ...filters, site: e.target.value })} aria-label="Filter by heritage site">
            <option value="">All heritage sites</option>
            {sites.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
        )}
        <input className="input" placeholder="File type (e.g. ifc)" value={filters.ext} onChange={(e) => setFilters({ ...filters, ext: e.target.value })} aria-label="File type" />
        {kind === 'images' && (
          <select className="input" value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })} aria-label="Category">
            {FIELDS.images[0].options.map((o) => <option key={o} value={o}>{o || 'All categories'}</option>)}
          </select>
        )}
        {kind === 'arvr' && platforms && platforms.length > 1 && (
          <select className="input" value={filters.platform} onChange={(e) => setFilters({ ...filters, platform: e.target.value })} aria-label="Platform">
            <option value="">All platforms</option>{platforms.map((p) => <option key={p}>{p}</option>)}
          </select>
        )}
        <button className="btn-primary">Apply filters</button>
      </form>

      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      {loading ? <p className="p-6 text-center text-sm text-brown-500">Loading…</p> : items.length === 0 ? (
        <div className="panel p-10 text-center text-sm text-brown-500">
          Nothing here yet. {canWrite ? 'Use Upload to add the first file.' : 'Files you have access to will appear here.'}
        </div>
      ) : gallery ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((it) => (
            <figure key={it._id} className="panel overflow-hidden">
              <button className="block w-full" onClick={() => setModal({ type: 'preview', item: it })} aria-label={`View ${it.originalName}`}>
                {it.hasThumb || PREVIEW_IMG.includes(it.extension)
                  ? <AuthImage path={it.hasThumb ? `/files/images/${it._id}/thumb` : `/files/images/${it._id}/download?inline=1`} alt={it.caption || it.originalName} className="aspect-square w-full object-cover" />
                  : <div className="grid aspect-square place-items-center bg-beige-100 text-xs text-brown-500">.{it.extension}<br />no preview</div>}
              </button>
              <figcaption className="space-y-0.5 p-2 text-xs">
                <div className="truncate font-medium text-brown-700">{it.caption || it.originalName}</div>
                <div className="truncate text-brown-400">{it.site?.name}</div>
                <div className="text-brown-400">{it.category || 'Uncategorised'} · {fmtDate(it.createdAt)}</div>
                <div className="pt-1">{actions(it)}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-beige-200 bg-beige-50"><tr>
              <th className="th">File</th>{!siteId && <th className="th">Site</th>}<th className="th">Ver.</th><th className="th">Size</th>
              {kind === 'bim' && <th className="th">5D cost / timeline</th>}
              {kind === 'arvr' && <th className="th">Platform</th>}
              {kind === 'documents' && <th className="th">Type</th>}
              <th className="th">Uploaded</th><th className="th">Actions</th></tr></thead>
            <tbody className="divide-y divide-beige-100">
              {items.map((it) => (
                <tr key={it._id}>
                  <td className="td"><div className="max-w-[16rem] break-words font-medium text-brown-800">{it.originalName}</div>
                    {(it.description || it.caption) && <div className="max-w-[16rem] truncate text-xs text-brown-400">{it.description || it.caption}</div>}
                    {it.access === 'restricted' && <span className="badge bg-amber-100 text-amber-800">Restricted</span>}</td>
                  {!siteId && <td className="td"><Link className="text-gold-600 hover:underline" to={`/sites/${it.site?._id}`}>{it.site?.name}</Link><div className="text-xs text-brown-400">{it.site?.heritageId}</div></td>}
                  <td className="td">v{it.version}</td>
                  <td className="td whitespace-nowrap">{formatBytes(it.size)}</td>
                  {kind === 'bim' && <td className="td text-xs">Est: {money(it.costEstimate, it.currency)}<br />Restoration: {money(it.restorationCost, it.currency)}<br />{it.scheduleStart ? `${fmtDate(it.scheduleStart)} → ${fmtDate(it.scheduleEnd)}` : 'No schedule'}</td>}
                  {kind === 'arvr' && <td className="td"><span className="badge bg-beige-200 text-brown-700">{it.platform}</span></td>}
                  {kind === 'documents' && <td className="td">{it.docType || '—'}</td>}
                  <td className="td whitespace-nowrap text-xs">{it.uploadedBy?.name}<br />{fmtDate(it.createdAt)}</td>
                  <td className="td">{actions(it)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages} · {total} items</span>
          <button className="btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}

      {modal?.type === 'upload' && <Modal title={`Upload ${title.toLowerCase()}`} onClose={() => setModal(null)}>
        <Uploader kind={kind} sites={sites} siteId={siteId} fields={fields} defaultMeta={defaultMeta} onDone={done} /></Modal>}
      {modal?.type === 'version' && <Modal title="Upload new version" onClose={() => setModal(null)}>
        <Uploader kind={kind} sites={sites} parent={modal.item} fields={[]} onDone={done} /></Modal>}
      {modal?.type === 'preview' && <Modal wide title={modal.item.caption || modal.item.originalName} onClose={() => setModal(null)}>
        <Preview kind={kind} item={modal.item} />
        <p className="mt-3 text-xs text-brown-400">{modal.item.originalName} · v{modal.item.version} · {formatBytes(modal.item.size)} · SHA-256 {modal.item.checksum?.slice(0, 12)}…</p></Modal>}
      {modal?.type === 'edit' && <Modal wide title={`Edit details: ${modal.item.originalName}`} onClose={() => setModal(null)}>
        <form onSubmit={saveEdit} className="space-y-4">
          <FieldsForm fields={fields} values={editVals} onChange={setEditVals} />
          <div><label className="label" htmlFor="acc">Who can see this file</label>
            <select id="acc" className="input" value={editVals.access} onChange={(e) => setEditVals({ ...editVals, access: e.target.value })}>
              <option value="site">Everyone with access to the heritage site</option><option value="restricted">Only me and administrators</option></select></div>
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setModal(null)}>Cancel</button><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
        </form></Modal>}
      {modal?.type === 'versions' && <Modal title={`Versions: ${modal.item.originalName}`} onClose={() => setModal(null)}>
        <ul className="divide-y divide-beige-100">
          {versions.map((v) => (
            <li key={v._id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <div><b>v{v.versionNo}</b> {v.versionNo === modal.item.version && <span className="badge bg-green-100 text-green-800">current</span>}
                <div className="text-xs text-brown-400">{v.originalName} · {formatBytes(v.size)} · {v.uploadedBy?.name} · {fmtDateTime(v.createdAt)}</div></div>
              <button className="btn-outline btn-sm" onClick={() => downloadFile(`/files/${kind}/${modal.item._id}/download`, v.originalName, { version: v.versionNo })}><Download size={14} /> Download</button>
            </li>
          ))}
          {!versions.length && <li className="py-3 text-sm text-brown-500">Loading…</li>}
        </ul></Modal>}
    </section>
  );
}
