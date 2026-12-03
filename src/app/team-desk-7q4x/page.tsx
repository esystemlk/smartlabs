'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { useAuth, useUser } from '@/firebase';
import { Loader2, Lock } from 'lucide-react';
import { Desk, field, type Data } from '@/components/team-desk/desk';

export default function TeamDeskPage() {
  const auth = useAuth();
  const { user, isUserLoading } = useUser();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [month, setMonth] = useState('');
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const token = await user!.getIdToken();
    const res = await fetch(path, { ...init, headers: { ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), Authorization: `Bearer ${token}`, ...(init?.headers || {}) } });
    if (res.headers.get('content-type')?.includes('text/csv')) return res;
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(body.error || 'Something went wrong'), { status: res.status });
    return body;
  }, [user]);

  const load = useCallback(async () => {
    if (!user) { latest.current++; setData(null); setMonth(''); setError(''); return; } // signed out: clear this account's students
    const run = ++latest.current; // a slow reply for another month must not replace the newer one
    setLoading(true);
    try { const d = await api(`/api/coord${month ? `?month=${month}` : ''}`); if (run !== latest.current) return; setData(d); setError(''); if (!month) setMonth(d.month); }
    catch (e) { if (run === latest.current) setError((e as Error).message); }
    finally { if (run === latest.current) setLoading(false); }
  }, [user, api, month]);
  useEffect(() => { void load(); }, [load]);

  if (isUserLoading) return <Screen><Loader2 className="animate-spin text-slate-400" /></Screen>;
  if (!user) return <Screen><SignIn auth={auth} /></Screen>;
  if (error && !data) {
    return (
      <Screen>
        <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl border border-slate-100">
          <Lock className="mx-auto text-slate-400" />
          <p className="mt-3 font-semibold text-slate-900">{error}</p>
          <p className="mt-1 text-sm text-slate-500">Signed in as {user.email}</p>
          <button onClick={() => signOut(auth!)} className="mt-5 h-10 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold">Use another account</button>
        </div>
      </Screen>
    );
  }
  if (!data) return <Screen><Loader2 className="animate-spin text-slate-400" /></Screen>;

  return <Desk data={data} api={api} reload={load} month={month} setMonth={setMonth} error={error} setError={setError} loading={loading} onSignOut={() => void signOut(auth!)} />;
}

function Screen({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen grid place-items-center bg-gradient-to-br from-[#EEF2FF] via-white to-[#FFF7E6] px-4">{children}</div>;
}

function SignIn({ auth }: { auth: ReturnType<typeof useAuth> }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try { await signInWithEmailAndPassword(auth!, email.trim(), password); }
    catch { setMsg('Email or password is not correct.'); }
    finally { setBusy(false); }
  };
  const reset = async () => {
    if (!email.trim()) { setMsg('Type your email first, then tap "Forgot password".'); return; }
    try { await sendPasswordResetEmail(auth!, email.trim()); setMsg('A password reset link was sent to your email.'); } catch { setMsg('Could not send the reset email.'); }
  };
  return (
    <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white p-8 shadow-xl border border-slate-100 space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Team desk</h1>
        <p className="text-sm text-slate-500 mt-1">Smart Labs coordinators only.</p>
      </div>
      <input className={field} type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required />
      <input className={field} type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
      {msg && <p className="text-sm text-slate-600">{msg}</p>}
      <button disabled={busy} className="w-full h-11 rounded-xl bg-[#2563eb] text-white font-semibold disabled:opacity-60 inline-flex items-center justify-center gap-2">{busy && <Loader2 size={16} className="animate-spin" />} Sign in</button>
      <button type="button" onClick={reset} className="w-full text-sm text-slate-500 hover:text-slate-800">Forgot password</button>
    </form>
  );
}
