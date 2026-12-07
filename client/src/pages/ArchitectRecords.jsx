import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { fmtDate } from '../utils/helpers';

const STATUS = { draft: 'bg-beige-200 text-brown-700', submitted: 'bg-blue-100 text-blue-800', approved: 'bg-green-100 text-green-800', needs_revision: 'bg-amber-100 text-amber-800' };
const LABEL = { draft: 'Draft', submitted: 'Submitted', approved: 'Approved', needs_revision: 'Needs revision' };

export default function ArchitectRecords() {
  const { user } = useAuth(); const admin = user.role === 'superadmin';
  const [items, setItems] = useState([]); const [status, setStatus] = useState(''); const [err, setErr] = useState('');
  const [edit, setEdit] = useState(null); const [saving, setSaving] = useState(false);
  const load = useCallback(() => api.get('/architect-records', { params: { status } }).then((r) => setItems(r.data)).catch((e) => setErr(errMsg(e))), [status]);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await api.patch(`/architect-records/${edit._id}`, { status: edit.status, notes: edit.notes || '', ...(admin ? { reviewNotes: edit.reviewNotes || '' } : {}) }); setEdit(null); load(); }
    catch (e2) { alert(errMsg(e2)); } finally { setSaving(false); }
  };
  const opts = admin ? Object.keys(LABEL) : ['draft', 'submitted'];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl">Architect Records</h1>
          <p className="max-w-2xl text-sm text-brown-500">{admin ? 'Every documentation record submitted by architects and researchers. Review, approve or return them for revision.' : 'Your documentation records. Mark a record as submitted when it is ready for review.'}</p></div>
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status"><option value="">All statuses</option>{Object.entries(LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      {err && <p className="rounded bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      <div className="panel overflow-x-auto"><table className="w-full">
        <thead className="border-b border-beige-200 bg-beige-50"><tr><th className="th">Heritage site</th>{admin && <th className="th">Architect / researcher</th>}<th className="th">Status</th><th className="th">Notes</th><th className="th">Updated</th><th className="th" /></tr></thead>
        <tbody className="divide-y divide-beige-100">
          {items.map((r) => <tr key={r._id}>
            <td className="td"><Link className="font-medium text-brown-800 hover:underline" to={`/sites/${r.site?._id}`}>{r.site?.name}</Link><div className="font-mono text-xs text-brown-400">{r.site?.heritageId}</div></td>
            {admin && <td className="td">{r.architect?.name}<div className="text-xs text-brown-400">{r.architect?.email}</div></td>}
            <td className="td"><span className={`badge ${STATUS[r.status]}`}>{LABEL[r.status]}</span></td>
            <td className="td max-w-xs text-xs">{r.notes}{r.reviewNotes && <div className="mt-1 rounded bg-beige-100 p-1.5"><b>Review:</b> {r.reviewNotes}</div>}</td>
            <td className="td whitespace-nowrap">{fmtDate(r.updatedAt)}</td>
            <td className="td"><button className="btn-outline btn-sm" onClick={() => setEdit({ ...r })}>{admin ? 'Review' : 'Update'}</button></td>
          </tr>)}
          {!items.length && <tr><td colSpan={6} className="td py-8 text-center text-brown-500">No records yet. A record is created automatically when a heritage site is added.</td></tr>}
        </tbody></table></div>
      {edit && <Modal title={`Record: ${edit.site?.name}`} onClose={() => setEdit(null)}>
        <form onSubmit={save} className="space-y-3">
          <div><label className="label" htmlFor="rs">Status</label><select id="rs" className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{opts.map((o) => <option key={o} value={o}>{LABEL[o]}</option>)}</select></div>
          <div><label className="label" htmlFor="rn">Notes from the architect</label><textarea id="rn" rows={4} className="input" value={edit.notes || ''} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></div>
          {admin && <div><label className="label" htmlFor="rr">Review notes</label><textarea id="rr" rows={3} className="input" value={edit.reviewNotes || ''} onChange={(e) => setEdit({ ...edit, reviewNotes: e.target.value })} /></div>}
          <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={() => setEdit(null)}>Cancel</button><button className="btn-primary" disabled={saving}>Save</button></div>
        </form></Modal>}
    </div>
  );
}
