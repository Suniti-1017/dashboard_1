import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import FieldsForm from '../components/FieldsForm';

const t = (name, label, extra = {}) => ({ name, label, type: 'text', ...extra });
const ta = (name, label, rows = 3) => ({ name, label, type: 'textarea', rows });
const FIELDS = [
  { group: 'Identity and location' },
  t('name', 'Heritage site name', { required: true }),
  t('researcher', 'Architect / researcher responsible'),
  t('address', 'Address', { required: true, full: true }),
  t('city', 'City / town'), t('state', 'State / region'), t('country', 'Country'),
  { name: 'latitude', label: 'Latitude (−90 to 90)', type: 'number' }, { name: 'longitude', label: 'Longitude (−180 to 180)', type: 'number' },
  { group: 'Architecture' },
  t('architecturalStyle', 'Architectural style'), t('buildingType', 'Building type'),
  t('constructionPeriod', 'Construction period or estimated age'),
  { name: 'condition', label: 'Current condition', type: 'select', options: ['', 'Excellent', 'Good', 'Fair', 'Poor', 'Ruinous'] },
  t('materials', 'Material details', { full: true }),
  ta('description', 'Architectural description'),
  { group: 'History and significance' },
  ta('history', 'Historical background', 4), ta('significance', 'Heritage significance'),
  { name: 'documentedOn', label: 'Date of documentation', type: 'date' },
];

export default function SiteForm() {
  const { id } = useParams(); const nav = useNavigate();
  const [v, setV] = useState({ documentedOn: new Date().toISOString().slice(0, 10) });
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [loading, setLoading] = useState(!!id);

  useEffect(() => {
    if (!id) return;
    api.get(`/sites/${id}`).then(({ data }) => {
      if (!data.canEdit) return setErr('You do not have permission to edit this site.');
      const s = data.site; setV({ ...s, documentedOn: s.documentedOn ? s.documentedOn.slice(0, 10) : '', condition: s.condition || '' });
    }).catch((e) => setErr(errMsg(e))).finally(() => setLoading(false));
  }, [id]);

  const submit = async (e) => {
    e.preventDefault(); setErr('');
    const lat = v.latitude, lng = v.longitude;
    if ((lat !== '' && lat != null) !== (lng !== '' && lng != null)) return setErr('Enter both latitude and longitude, or neither.');
    setBusy(true);
    const body = Object.fromEntries(FIELDS.filter((f) => f.name).map((f) => [f.name, v[f.name] ?? '']));
    try {
      const { data } = id ? await api.patch(`/sites/${id}`, body) : await api.post('/sites', body);
      nav(`/sites/${data._id}`);
    } catch (e2) { setErr(errMsg(e2)); setBusy(false); }
  };
  if (loading) return <p className="text-brown-500">Loading…</p>;

  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl">{id ? 'Edit heritage site' : 'Add new heritage site'}</h1>
      <div className="panel p-5"><FieldsForm fields={FIELDS} values={v} onChange={setV} /></div>
      {err && <p className="rounded bg-red-50 p-3 text-sm text-red-800" role="alert">{err}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={() => nav(-1)}>Cancel</button>
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Create site'}</button>
      </div>
      {!id && <p className="text-xs text-brown-400">A unique Heritage ID is generated automatically. You can add photographs, BIM models and AR/VR assets on the next screen.</p>}
    </form>
  );
}
