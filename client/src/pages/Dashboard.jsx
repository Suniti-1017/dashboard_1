import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, Image as ImageIcon, Boxes, Glasses, Users2, FileText, HardDrive } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, CartesianGrid, Legend } from 'recharts';
import api, { errMsg } from '../api/client';
import StatCard from '../components/StatCard';
import { formatBytes, fmtDate, KIND_LABEL, KIND_PATH } from '../utils/helpers';

const COLORS = ['#6e4f3a', '#c4a24f', '#8a6a52', '#d9c6a3', '#4a4744'];
const NAMES = { images: 'Images', bim: 'BIM', arvr: 'AR/VR/Metaverse', documents: 'Documents' };

export default function Dashboard() {
  const [d, setD] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { api.get('/stats').then((r) => setD(r.data)).catch((e) => setErr(errMsg(e))); }, []);
  if (err) return <p className="rounded bg-red-50 p-3 text-red-800">{err}</p>;
  if (!d) return <p className="text-brown-500">Loading dashboard…</p>;
  const t = d.totals;
  const totalBytes = Object.values(d.storage).reduce((a, b) => a + b, 0);
  const storageData = Object.entries(d.storage).map(([k, v]) => ({ name: NAMES[k] || k, value: v }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Dashboard</h1>
        <p className="text-sm text-brown-500">An overview of the heritage records you can access.</p>
        {d.pendingUsers > 0 && <Link to="/users" className="mt-2 inline-block rounded bg-gold-300/40 px-3 py-1.5 text-sm text-brown-800">{d.pendingUsers} access request{d.pendingUsers > 1 ? 's' : ''} waiting for review</Link>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Landmark} label="Heritage sites" value={t.sites} />
        <StatCard icon={ImageIcon} label="Images" value={t.images} />
        <StatCard icon={Boxes} label="BIM records" value={t.bim} hint="Includes 3D models stored as BIM" />
        <StatCard icon={Glasses} label="AR / VR / Metaverse files" value={t.arvr} />
        <StatCard icon={FileText} label="Documents" value={t.documents} />
        {t.users != null && <StatCard icon={Users2} label="Registered users" value={t.users} />}
        <StatCard icon={HardDrive} label="Storage used (all versions)" value={formatBytes(totalBytes)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="panel p-4 lg:col-span-2">
          <h2 className="mb-3 text-base">Uploads per month</h2>
          <div className="h-60"><ResponsiveContainer>
            <BarChart data={d.months}><CartesianGrid strokeDasharray="3 3" stroke="#e9dcc4" /><XAxis dataKey="month" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip />
              <Bar dataKey="uploads" fill="#8f7330" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </div>
        <div className="panel p-4">
          <h2 className="mb-3 text-base">Storage by type</h2>
          <div className="h-60">{storageData.length ? <ResponsiveContainer>
            <PieChart><Pie data={storageData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80}>{storageData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie>
              <Tooltip formatter={(v) => formatBytes(v)} /><Legend /></PieChart></ResponsiveContainer> : <p className="pt-16 text-center text-sm text-brown-400">No files yet</p>}</div>
        </div>
        <div className="panel p-4">
          <h2 className="mb-3 text-base">Sites by condition</h2>
          <div className="h-52"><ResponsiveContainer>
            <BarChart data={d.byCondition} layout="vertical"><CartesianGrid strokeDasharray="3 3" stroke="#e9dcc4" /><XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis type="category" dataKey="name" fontSize={12} width={70} /><Tooltip />
              <Bar dataKey="value" fill="#6e4f3a" radius={[0, 3, 3, 0]} /></BarChart></ResponsiveContainer></div>
        </div>
        <div className="panel p-4">
          <h2 className="mb-3 text-base">Recently added heritage sites</h2>
          <ul className="divide-y divide-beige-100 text-sm">
            {d.recentSites.map((s) => <li key={s._id} className="py-2"><Link to={`/sites/${s._id}`} className="font-medium text-brown-700 hover:underline">{s.name}</Link><div className="text-xs text-brown-400">{s.heritageId} · {fmtDate(s.createdAt)}</div></li>)}
            {!d.recentSites.length && <li className="py-3 text-brown-400">No sites yet.</li>}
          </ul>
        </div>
        <div className="panel p-4">
          <h2 className="mb-3 text-base">Recently uploaded documents and files</h2>
          <ul className="divide-y divide-beige-100 text-sm">
            {d.recentFiles.map((f) => <li key={f.kind + f._id} className="py-2"><div className="truncate font-medium text-brown-700">{f.originalName}</div>
              <div className="text-xs text-brown-400"><Link className="hover:underline" to={KIND_PATH[f.kind]}>{KIND_LABEL[f.kind]}</Link> · {f.site?.name} · {fmtDate(f.createdAt)}</div></li>)}
            {!d.recentFiles.length && <li className="py-3 text-brown-400">No uploads yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
