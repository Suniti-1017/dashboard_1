import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../api/client';
import { fmtDateTime } from '../utils/helpers';

export default function Logs() {
  const [d, setD] = useState({ items: [], pages: 1, total: 0, actions: [] }); const [action, setAction] = useState(''); const [q, setQ] = useState(''); const [page, setPage] = useState(1); const [err, setErr] = useState('');
  const load = useCallback(() => api.get('/logs', { params: { action, q, page } }).then((r) => setD(r.data)).catch((e) => setErr(errMsg(e))), [action, q, page]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl">Activity Logs</h1><p className="text-sm text-brown-500">Logins, uploads, downloads, edits and deletions. {d.total} entries.</p></div>
      <div className="flex flex-wrap gap-3">
        <input className="input max-w-xs" placeholder="Search user or details" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search logs" />
        <select className="input w-auto" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="Filter by action"><option value="">All actions</option>{d.actions.map((a) => <option key={a}>{a}</option>)}</select>
        <button className="btn-outline" onClick={load}>Refresh</button>
      </div>
      {err && <p className="rounded bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      <div className="panel overflow-x-auto"><table className="w-full">
        <thead className="border-b border-beige-200 bg-beige-50"><tr><th className="th">When</th><th className="th">User</th><th className="th">Action</th><th className="th">Details</th><th className="th">IP</th></tr></thead>
        <tbody className="divide-y divide-beige-100">
          {d.items.map((l) => <tr key={l._id}><td className="td whitespace-nowrap text-xs">{fmtDateTime(l.createdAt)}</td><td className="td">{l.userName || '—'}</td>
            <td className="td"><span className={`badge ${/delete|failed|revoked/.test(l.action) ? 'bg-red-100 text-red-800' : 'bg-beige-200 text-brown-700'}`}>{l.action}</span></td>
            <td className="td max-w-md break-words text-xs">{l.targetType && <b>{l.targetType} </b>}{l.details}</td><td className="td font-mono text-xs">{l.ip}</td></tr>)}
          {!d.items.length && <tr><td colSpan={5} className="td py-8 text-center text-brown-500">No log entries match.</td></tr>}
        </tbody></table></div>
      {d.pages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {d.pages}</span><button className="btn-outline btn-sm" disabled={page >= d.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
    </div>
  );
}
