import { useCallback, useEffect, useState } from 'react';
import { UserPlus, Trash2, KeyRound } from 'lucide-react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import { fmtDate, fmtDateTime } from '../utils/helpers';

const ST = { pending: 'bg-amber-100 text-amber-800', active: 'bg-green-100 text-green-800', revoked: 'bg-red-100 text-red-800', rejected: 'bg-red-100 text-red-800' };
const ROLES = { superadmin: 'Super Administrator', architect: 'Architect / Researcher', viewer: 'Viewer' };

function AccessModal({ u, onClose }) {
  const [perms, setPerms] = useState([]); const [sites, setSites] = useState([]);
  const [g, setG] = useState({ site: '', level: 'view', expiresAt: '' }); const [err, setErr] = useState('');
  const load = useCallback(() => api.get('/permissions', { params: { user: u.id } }).then((r) => setPerms(r.data)), [u.id]);
  useEffect(() => { load(); api.get('/sites', { params: { limit: 200, sortBy: 'name', order: 'asc' } }).then((r) => setSites(r.data.items)); }, [load]);
  const grant = async (e) => {
    e.preventDefault(); setErr('');
    try { await api.post('/permissions', { user: u.id, ...g }); setG({ site: '', level: 'view', expiresAt: '' }); load(); } catch (e2) { setErr(errMsg(e2)); }
  };
  return (
    <Modal title={`Site access: ${u.name}`} onClose={onClose}>
      {u.role === 'superadmin' ? <p className="text-sm">Super administrators can access every site.</p> : <>
        <p className="mb-3 text-sm text-brown-500">{u.role === 'architect' ? 'Architects always see the sites they created. Grant access to others here.' : 'Viewers see only the sites listed here.'}</p>
        <ul className="mb-4 divide-y divide-beige-100">
          {perms.map((p) => <li key={p._id} className="flex items-center justify-between py-2 text-sm"><div><b>{p.site?.name}</b> <span className="badge bg-beige-200 text-brown-700">{p.level}</span>
            <div className="text-xs text-brown-400">{p.expiresAt ? `Expires ${fmtDate(p.expiresAt)}` : 'No expiry'}</div></div>
            <button className="btn-outline btn-sm text-red-700" onClick={async () => { await api.delete(`/permissions/${p._id}`); load(); }}>Revoke</button></li>)}
          {!perms.length && <li className="py-2 text-sm text-brown-400">No sites granted yet.</li>}
        </ul>
        <form onSubmit={grant} className="grid gap-2 sm:grid-cols-[1fr_7rem_9rem_auto]">
          <select className="input" required value={g.site} onChange={(e) => setG({ ...g, site: e.target.value })} aria-label="Site"><option value="">Choose site…</option>{sites.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select>
          <select className="input" value={g.level} onChange={(e) => setG({ ...g, level: e.target.value })} aria-label="Level"><option value="view">View</option><option value="edit">Edit</option></select>
          <input type="date" className="input" value={g.expiresAt} onChange={(e) => setG({ ...g, expiresAt: e.target.value })} aria-label="Expiry date (optional)" />
          <button className="btn-primary">Grant</button>
        </form>
        {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
      </>}
    </Modal>
  );
}

export default function Users() {
  const { user: me } = useAuth();
  const [data, setData] = useState({ items: [], pages: 1, pending: 0 }); const [status, setStatus] = useState(''); const [q, setQ] = useState(''); const [page, setPage] = useState(1);
  const [err, setErr] = useState(''); const [create, setCreate] = useState(false); const [access, setAccess] = useState(null);
  const [nu, setNu] = useState({ name: '', email: '', password: '', role: 'architect', organization: '' }); const [cerr, setCerr] = useState('');
  const load = useCallback(() => api.get('/users', { params: { status, q, page } }).then((r) => setData(r.data)).catch((e) => setErr(errMsg(e))), [status, q, page]);
  useEffect(() => { load(); }, [load]);

  const patch = async (u, body) => { try { await api.patch(`/users/${u.id}`, body); load(); } catch (e) { alert(errMsg(e)); } };
  const del = async (u) => { if (window.confirm(`Delete ${u.name}? Their uploads remain.`)) try { await api.delete(`/users/${u.id}`); load(); } catch (e) { alert(errMsg(e)); } };
  const submit = async (e) => {
    e.preventDefault(); setCerr('');
    try { await api.post('/users', nu); setCreate(false); setNu({ name: '', email: '', password: '', role: 'architect', organization: '' }); load(); } catch (e2) { setCerr(errMsg(e2)); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl">User Management</h1><p className="text-sm text-brown-500">Approve requests, assign roles and control which sites each person can see.</p></div>
        <button className="btn-primary" onClick={() => setCreate(true)}><UserPlus size={16} /> Create user</button>
      </div>
      <div className="flex flex-wrap gap-3">
        <input className="input max-w-xs" placeholder="Search name, email, organisation" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search users" />
        <select className="input w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
          <option value="">All statuses</option><option value="pending">Pending ({data.pending})</option><option value="active">Active</option><option value="revoked">Revoked</option><option value="rejected">Rejected</option></select>
      </div>
      {err && <p className="rounded bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      <div className="panel overflow-x-auto"><table className="w-full">
        <thead className="border-b border-beige-200 bg-beige-50"><tr><th className="th">User</th><th className="th">Role</th><th className="th">Status</th><th className="th">Last sign-in</th><th className="th">Actions</th></tr></thead>
        <tbody className="divide-y divide-beige-100">
          {data.items.map((u) => { const self = u.id === me.id; return (
            <tr key={u.id}>
              <td className="td"><div className="font-medium text-brown-800">{u.name}</div><div className="text-xs text-brown-400">{u.email}{u.organization && ` · ${u.organization}`}</div>
                {u.status === 'pending' && u.requestMessage && <div className="mt-1 max-w-xs rounded bg-beige-100 p-1.5 text-xs">“{u.requestMessage}”</div>}</td>
              <td className="td"><select className="input w-auto py-1 text-xs" disabled={self} value={u.role} onChange={(e) => patch(u, { role: e.target.value })} aria-label={`Role for ${u.name}`}>{Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></td>
              <td className="td"><span className={`badge ${ST[u.status]}`}>{u.status}</span></td>
              <td className="td whitespace-nowrap text-xs">{fmtDateTime(u.lastLogin)}</td>
              <td className="td"><div className="flex flex-wrap gap-1.5">
                {u.status === 'pending' && <><button className="btn-gold btn-sm" onClick={() => patch(u, { status: 'active' })}>Approve</button><button className="btn-outline btn-sm" onClick={() => patch(u, { status: 'rejected' })}>Reject</button></>}
                {u.status === 'active' && !self && <button className="btn-outline btn-sm" onClick={() => patch(u, { status: 'revoked' })}>Revoke access</button>}
                {['revoked', 'rejected'].includes(u.status) && <button className="btn-outline btn-sm" onClick={() => patch(u, { status: 'active' })}>Restore access</button>}
                <button className="btn-outline btn-sm" onClick={() => setAccess(u)}><KeyRound size={13} /> Sites</button>
                {!self && <button className="btn-outline btn-sm text-red-700" onClick={() => del(u)} aria-label={`Delete ${u.name}`}><Trash2 size={13} /></button>}
              </div></td>
            </tr>); })}
          {!data.items.length && <tr><td colSpan={5} className="td py-8 text-center text-brown-500">No users match.</td></tr>}
        </tbody></table></div>
      {data.pages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {data.pages}</span><button className="btn-outline btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button></div>}

      {access && <AccessModal u={access} onClose={() => setAccess(null)} />}
      {create && <Modal title="Create user" onClose={() => setCreate(false)}>
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="cn">Full name</label><input id="cn" className="input" required value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} /></div>
          <div><label className="label" htmlFor="ce">Email</label><input id="ce" type="email" className="input" required value={nu.email} onChange={(e) => setNu({ ...nu, email: e.target.value })} /></div>
          <div><label className="label" htmlFor="cp">Temporary password</label><input id="cp" type="password" autoComplete="new-password" className="input" required value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} /></div>
          <div><label className="label" htmlFor="cr">Role</label><select id="cr" className="input" value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })}>{Object.entries(ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="co">Organisation</label><input id="co" className="input" value={nu.organization} onChange={(e) => setNu({ ...nu, organization: e.target.value })} /></div>
          {cerr && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{cerr}</p>}
          <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-outline" onClick={() => setCreate(false)}>Cancel</button><button className="btn-primary">Create account</button></div>
          <p className="text-xs text-brown-400 sm:col-span-2">At least 10 characters with upper case, lower case and a digit. Share the password through a secure channel and ask the person to change it under Settings.</p>
        </form></Modal>}
    </div>
  );
}
