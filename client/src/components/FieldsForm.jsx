export default function FieldsForm({ fields, values, onChange }) {
  const set = (name, v) => onChange({ ...values, [name]: v });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map((f, i) => {
        if (f.group) return <h3 key={i} className="sm:col-span-2 mt-2 border-b border-beige-200 pb-1 text-base">{f.group}</h3>;
        const full = f.type === 'textarea' || f.full;
        const common = { id: `f-${f.name}`, className: 'input', value: values[f.name] ?? '', onChange: (e) => set(f.name, e.target.value) };
        return (
          <div key={f.name} className={full ? 'sm:col-span-2' : ''}>
            <label htmlFor={common.id} className="label">{f.label}{f.required && ' *'}</label>
            {f.type === 'textarea' ? <textarea rows={f.rows || 3} {...common} />
              : f.type === 'select' ? (
                <select {...common}>{f.options.map((o) => <option key={o} value={o}>{o || '— none —'}</option>)}</select>
              ) : <input type={f.type} step={f.type === 'number' ? 'any' : undefined} required={f.required} {...common} />}
          </div>
        );
      })}
    </div>
  );
}
