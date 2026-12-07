import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Trash2, Pencil } from 'lucide-react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { fmtDate } from '../utils/helpers';

const COND = { Excellent: 'bg-green-100 text-green-800', Good: 'bg-lime-100 text-lime-800', Fair: 'bg-amber-100 text-amber-800', Poor: 'bg-orange-100 text-orange-800', Ruinous: 'bg-red-100 text-red-800' };
const EMPTY = { q: '', city: '', style: '', buildingType: '', condition: '', researcher: '', ext: '', from: '', to: '', sortBy: 'createdAt', order: 'desc' };

export default function Sites() {
  const { user } = useAuth();
  const [f, setF] = useState(EMPTY); const [applied, setApplied] = useState(EMPTY);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 }); const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true); const [err, setErr] = useState(''); const [adv, setAdv] = useState(false);
  const canWrite = user.role !== 'viewer';

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try { setData((await api.get('/sites', { params: { ...applied, page } })).data); } catch (e) { setErr(errMsg(e)); } finally { setLoading(false); }
  }, [applied, page]);
  useEffect(() => { load(); }, [load]);

  const remove = async (s) => {
    if (!window.confirm(`Delete "${s.name}" and ALL of its files? This cannot be undone.`)) return;
    try { await api.delete(`/sites/${s._id}`); load(); } catch (e) { alert(errMsg(e)); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl">Heritage Sites</h1><p className="text-sm text-brown-500">{data.total} record{data.total === 1 ? '' : 's'}</p></div>
        {canWrite && <Link to="/sites/new" className="btn-primary"><Plus size={16} /> Add heritage site</Link>}
      </div>

      <form className="panel space-y-3 p-3" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(f); }}>
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-[16rem] flex-1"><Search size={15} className="absolute left-2.5 top-2.5 text-brown-400" />
            <input className="input pl-8" placeholder="Search name, Heritage ID, address, style or building type" value={f.q} onChange={set('q')} aria-label="Search" /></div>
          <select className="input w-auto" value={`${f.sortBy}:${f.order}`} aria-label="Sort" onChange={(e) => { const [sortBy, order] = e.target.value.split(':'); setF({ ...f, sortBy, order }); }}>
            <option value="createdAt:desc">Newest first</option><option value="createdAt:asc">Oldest first</option>
            <option value="name:asc">Name A–Z</option><option value="name:desc">Name Z–A</option>
            <option value="heritageId:asc">Heritage ID</option><option value="documentedOn:desc">Documentation date</option>
          </select>
          <button type="button" className="btn-outline" onClick={() => setAdv(!adv)}>{adv ? 'Fewer filters' : 'More filters'}</button>
          <button className="btn-primary">Search</button>
        </div>
        {adv && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input className="input" placeholder="Location / city" value={f.city} onChange={set('city')} aria-label="Location" />
          <input className="input" placeholder="Architectural style" value={f.style} onChange={set('style')} aria-label="Architectural style" />
          <input className="input" placeholder="Building category" value={f.buildingType} onChange={set('buildingType')} aria-label="Building category" />
          <select className="input" value={f.condition} onChange={set('condition')} aria-label="Condition"><option value="">Any condition</option>{Object.keys(COND).map((c) => <option key={c}>{c}</option>)}</select>
          <input className="input" placeholder="Architect / researcher name" value={f.researcher} onChange={set('researcher')} aria-label="Architect or researcher" />
          <input className="input" placeholder="Has file type (e.g. ifc, glb)" value={f.ext} onChange={set('ext')} aria-label="File type" />
          <div><label className="label text-xs" htmlFor="uf">Uploaded from</label><input id="uf" type="date" className="input" value={f.from} onChange={set('from')} /></div>
          <div><label className="label text-xs" htmlFor="ut">Uploaded until</label><input id="ut" type="date" className="input" value={f.to} onChange={set('to')} /></div>
          <button type="button" className="btn-outline" onClick={() => { setF(EMPTY); setApplied(EMPTY); setPage(1); }}>Clear all</button>
        </div>}
      </form>

      {err && <p className="rounded bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
      <div className="panel overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-beige-200 bg-beige-50"><tr><th className="th">Heritage ID</th><th className="th">Name</th><th className="th">Location</th><th className="th">Style / type</th><th className="th">Condition</th><th className="th">Documented by</th><th className="th">Added</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-beige-100">
            {loading ? <tr><td colSpan={8} className="td text-center text-brown-500">Loading…</td></tr>
              : data.items.length === 0 ? <tr><td colSpan={8} className="td py-8 text-center text-brown-500">No heritage sites match. {canWrite && 'Add the first record with the button above.'}</td></tr>
              : data.items.map((s) => (
                <tr key={s._id} className="hover:bg-beige-50">
                  <td className="td whitespace-nowrap font-mono text-xs">{s.heritageId}</td>
                  <td className="td"><Link to={`/sites/${s._id}`} className="font-medium text-brown-800 hover:text-gold-600 hover:underline">{s.name}</Link></td>
                  <td className="td">{[s.city, s.state].filter(Boolean).join(', ') || s.address}</td>
                  <td className="td">{[s.architecturalStyle, s.buildingType].filter(Boolean).join(' · ') || '—'}</td>
                  <td className="td">{s.condition ? <span className={`badge ${COND[s.condition]}`}>{s.condition}</span> : '—'}</td>
                  <td className="td">{s.researcher || s.createdBy?.name}</td>
                  <td className="td whitespace-nowrap">{fmtDate(s.createdAt)}</td>
                  <td className="td whitespace-nowrap">
                    {canWrite && (user.role === 'superadmin' || s.createdBy?._id === user.id) && <Link className="btn-outline btn-sm mr-1" to={`/sites/${s._id}/edit`}><Pencil size={13} /></Link>}
                    {user.role === 'superadmin' && <button className="btn-outline btn-sm text-red-700" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}><Trash2 size={13} /></button>}
                  </td>
                </tr>))}
          </tbody>
        </table>
      </div>
      {data.pages > 1 && <div className="flex items-center justify-center gap-3 text-sm">
        <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {data.pages}</span>
        <button className="btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div>
  );
}
