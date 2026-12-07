import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams, Link } from 'react-router-dom';
import api, { errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';

function Shell({ children, title, sub }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between bg-brown-800 p-12 text-beige-100 lg:flex">
        <div className="font-serif text-2xl">Heritage Atlas</div>
        <div>
          <h1 className="max-w-md font-serif text-4xl leading-tight text-beige-50">Documenting the buildings that official lists forgot.</h1>
          <p className="mt-4 max-w-md text-beige-300">A private repository for photographs, drawings, 5D BIM models and AR/VR/metaverse assets of unlisted and local cultural heritage structures.</p>
        </div>
        <p className="text-xs text-brown-400">Access is by administrator approval only.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl">{title}</h2>
          <p className="mb-5 mt-1 text-sm text-brown-500">{sub}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
const Err = ({ m }) => m ? <p role="alert" className="rounded bg-red-50 p-2.5 text-sm text-red-800">{m}</p> : null;
const Ok = ({ m }) => m ? <p role="status" className="rounded bg-green-50 p-2.5 text-sm text-green-800">{m}</p> : null;

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState('login'); // login | request | forgot
  const [f, setF] = useState({ name: '', email: '', password: '', organization: '', message: '' });
  const [err, setErr] = useState(''); const [ok, setOk] = useState(''); const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true);
    try {
      if (mode === 'login') { await login(f.email, f.password); nav('/'); }
      else if (mode === 'request') { const r = await api.post('/auth/request-access', f); setOk(r.data.message); }
      else { const r = await api.post('/auth/forgot-password', { email: f.email }); setOk(r.data.message); }
    } catch (e2) { setErr(errMsg(e2)); } finally { setBusy(false); }
  };
  const titles = { login: ['Sign in', 'Use the account an administrator approved for you.'], request: ['Request access', 'An administrator reviews every request.'], forgot: ['Reset your password', 'We will email you a link that works for 30 minutes.'] };

  return (
    <Shell title={titles[mode][0]} sub={titles[mode][1]}>
      <form onSubmit={submit} className="space-y-3">
        {mode === 'request' && <>
          <div><label className="label" htmlFor="n">Full name</label><input id="n" className="input" required value={f.name} onChange={set('name')} /></div>
          <div><label className="label" htmlFor="o">Organisation</label><input id="o" className="input" value={f.organization} onChange={set('organization')} /></div>
        </>}
        <div><label className="label" htmlFor="e">Email</label><input id="e" type="email" autoComplete="email" className="input" required value={f.email} onChange={set('email')} /></div>
        {mode !== 'forgot' && <div><label className="label" htmlFor="p">Password</label>
          <input id="p" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className="input" required value={f.password} onChange={set('password')} />
          {mode === 'request' && <p className="mt-1 text-xs text-brown-400">At least 10 characters with upper case, lower case and a digit.</p>}</div>}
        {mode === 'request' && <div><label className="label" htmlFor="m">Why do you need access?</label><textarea id="m" rows={3} className="input" value={f.message} onChange={set('message')} /></div>}
        <Err m={err} /><Ok m={ok} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : { login: 'Sign in', request: 'Send request', forgot: 'Send reset link' }[mode]}</button>
      </form>
      <div className="mt-4 flex justify-between text-sm text-gold-600">
        {mode === 'login' ? <>
          <button onClick={() => { setMode('request'); setErr(''); setOk(''); }} className="hover:underline">Request access</button>
          <button onClick={() => { setMode('forgot'); setErr(''); setOk(''); }} className="hover:underline">Forgot password?</button>
        </> : <button onClick={() => { setMode('login'); setErr(''); setOk(''); }} className="hover:underline">Back to sign in</button>}
      </div>
    </Shell>
  );
}

export function ResetPassword() {
  const [sp] = useSearchParams();
  const [password, setPassword] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { const r = await api.post('/auth/reset-password', { token: sp.get('token') || '', password }); setOk(r.data.message); }
    catch (e2) { setErr(errMsg(e2)); }
  };
  return (
    <Shell title="Choose a new password" sub="At least 10 characters with upper case, lower case and a digit.">
      <form onSubmit={submit} className="space-y-3">
        <div><label className="label" htmlFor="np">New password</label><input id="np" type="password" autoComplete="new-password" className="input" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        <Err m={err} /><Ok m={ok} />
        <button className="btn-primary w-full">Save password</button>
      </form>
      <Link to="/login" className="mt-4 inline-block text-sm text-gold-600 hover:underline">Go to sign in</Link>
    </Shell>
  );
}
