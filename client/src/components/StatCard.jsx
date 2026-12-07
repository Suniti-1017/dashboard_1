export default function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="panel flex items-start gap-3 p-4">
      <div className="rounded bg-beige-100 p-2 text-gold-600"><Icon size={20} /></div>
      <div>
        <div className="font-serif text-2xl text-brown-800">{value ?? '—'}</div>
        <div className="text-sm text-brown-500">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-brown-400">{hint}</div>}
      </div>
    </div>
  );
}
