import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, Pencil } from 'lucide-react';
import api, { errMsg } from '../api/client';
import FileManager from '../components/FileManager';
import { fmtDate } from '../utils/helpers';

const Row = ({ label, children }) => children ? <div className="grid gap-1 py-2.5 sm:grid-cols-[13rem_1fr]"><dt className="text-sm font-medium text-brown-500">{label}</dt><dd className="whitespace-pre-line text-sm">{children}</dd></div> : null;

export default function SiteDetail() {
  const { id } = useParams();
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [tab, setTab] = useState('overview');
  useEffect(() => { setD(null); api.get(`/sites/${id}`).then((r) => setD(r.data)).catch((e) => setErr(errMsg(e))); }, [id]);
  if (err) return <p className="rounded bg-red-50 p-3 text-red-800">{err}</p>;
  if (!d) return <p className="text-brown-500">Loading…</p>;
  const { site: s, counts, canEdit } = d;
  const tabs = [['overview', 'Overview'], ['images', `Photographs (${counts.images})`], ['bim', `BIM / 5D (${counts.bim})`], ['arvr', `AR / VR / Metaverse (${counts.arvr})`], ['documents', `Documents (${counts.documents})`]];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/sites" className="text-sm text-gold-600 hover:underline">All heritage sites</Link>
          <h1 className="mt-1 text-3xl">{s.name}</h1>
          <p className="font-mono text-xs text-brown-400">{s.heritageId}</p>
        </div>
        {canEdit && <Link to={`/sites/${s._id}/edit`} className="btn-outline"><Pencil size={15} /> Edit record</Link>}
      </div>
      <div className="flex gap-1 overflow-x-auto border-b border-beige-200" role="tablist">
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
          className={`whitespace-nowrap px-4 py-2 text-sm ${tab === k ? 'border-b-2 border-gold-500 font-medium text-brown-800' : 'text-brown-500 hover:text-brown-800'}`}>{l}</button>)}
      </div>

      {tab === 'overview' && (
        <div className="panel p-5">
          <dl className="divide-y divide-beige-100">
            <Row label="Address">{[s.address, s.city, s.state, s.country].filter(Boolean).join(', ')}</Row>
            <Row label="Coordinates">{s.latitude != null && s.longitude != null && <span>{s.latitude}, {s.longitude} <a className="ml-2 inline-flex items-center gap-1 text-gold-600 hover:underline" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${s.latitude}&mlon=${s.longitude}#map=17/${s.latitude}/${s.longitude}`}><MapPin size={13} /> Open map</a></span>}</Row>
            <Row label="Architectural style">{s.architecturalStyle}</Row>
            <Row label="Building type">{s.buildingType}</Row>
            <Row label="Construction period">{s.constructionPeriod}</Row>
            <Row label="Current condition">{s.condition}</Row>
            <Row label="Materials">{s.materials}</Row>
            <Row label="Architectural description">{s.description}</Row>
            <Row label="Historical background">{s.history}</Row>
            <Row label="Heritage significance">{s.significance}</Row>
            <Row label="Date of documentation">{s.documentedOn && fmtDate(s.documentedOn)}</Row>
            <Row label="Documented by">{s.researcher || s.createdBy?.name}</Row>
            <Row label="Record created">{fmtDate(s.createdAt)} by {s.createdBy?.name}</Row>
          </dl>
        </div>
      )}
      {tab === 'images' && <FileManager kind="images" title="Photographs" siteId={s._id} gallery />}
      {tab === 'bim' && <FileManager kind="bim" title="BIM and 5D BIM models" siteId={s._id} />}
      {tab === 'arvr' && <FileManager kind="arvr" title="AR / VR / Metaverse assets" siteId={s._id} platforms={['AR', 'VR', 'Metaverse']} />}
      {tab === 'documents' && <FileManager kind="documents" title="Documents and drawings" siteId={s._id} />}
    </div>
  );
}
