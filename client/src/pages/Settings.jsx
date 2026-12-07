import { useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatBytes, fmtDateTime, downloadFile } from '../utils/helpers';

export default function Settings() {
  const { user, applySession } = useAuth();
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' }); const [msg, setMsg] = useState({ t: '', ok: false });
  const [backups, setBackups] = useState([]); const [bmsg, setBmsg] = useState(''); const [busy, setBusy] = useState(false);
  const admin = user.role === 'superadmin';
  const loadB = () => api.get('/backups').then((r) => setBackups(r.data)).catch(() => {});
  useEffect(() => { if (admin) loadB(); }, [admin]);

  const change = async (e) => {
    e.preventDefault(); setMsg({ t: '' });
    try { const { data } = await api.post('/auth/change-password', pw); applySession(data); setPw({ currentPassword: '', newPassword: '' }); setMsg({ t: 'Password changed. Other devices have been signed out.', ok: true }); }
    catch (e2) { setMsg({ t: errMsg(e2) }); }
  };
  const backup = async () => {
    setBusy(true); setBmsg('');
    try { const r = await api.post('/backups'); setBmsg(r.data.message); loadB(); } catch (e) { setBmsg(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl">Settings</h1>
      <section className="panel p-5"><h2 className="mb-3 text-lg">Your account</h2>
        <dl className="grid gap-1 text-sm sm:grid-cols-[8rem_1fr]"><dt className="text-brown-500">Name</dt><dd>{user.name}</dd><dt className="text-brown-500">Email</dt><dd>{user.email}</dd><dt className="text-brown-500">Role</dt><dd>{user.role}</dd></dl></section>
      <section className="panel p-5"><h2 className="mb-3 text-lg">Change password</h2>
        <form onSubmit={change} className="grid gap-3 sm:grid-cols-2">
          <div><label className="label" htmlFor="cp">Current password</label><input id="cp" type="password" autoComplete="current-password" required className="input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></div>
          <div><label className="label" htmlFor="np">New password</label><input id="np" type="password" autoComplete="new-password" required className="input" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></div>
          {msg.t && <p role="alert" className={`text-sm sm:col-span-2 ${msg.ok ? 'text-green-800' : 'text-red-700'}`}>{msg.t}</p>}
          <div className="sm:col-span-2"><button className="btn-primary">Update password</button><p className="mt-2 text-xs text-brown-400">At least 10 characters with upper case, lower case and a digit.</p></div>
        </form></section>
      {admin && <section className="panel p-5"><h2 className="mb-1 text-lg">Backup and recovery</h2>
        <p className="mb-3 text-sm text-brown-500">Creates a database dump and an archive of all stored files on the server. Needs <code>mongodump</code> installed (see README). Restoring is done from the terminal with <code>scripts/restore.sh</code>.</p>
        <button className="btn-primary" disabled={busy} onClick={backup}>{busy ? 'Creating backup…' : 'Create backup now'}</button>
        {bmsg && <p className="mt-2 text-sm">{bmsg}</p>}
        <ul className="mt-4 divide-y divide-beige-100 text-sm">{backups.map((b) => <li key={b.name} className="flex items-center justify-between py-2"><div>{b.name}<div className="text-xs text-brown-400">{formatBytes(b.size)} · {fmtDateTime(b.createdAt)}</div></div>
          <button className="btn-outline btn-sm" onClick={() => downloadFile(`/backups/${b.name}`, b.name)}>Download</button></li>)}
          {!backups.length && <li className="py-2 text-brown-400">No backups yet.</li>}</ul></section>}
    </div>
  );
}
