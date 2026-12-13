'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/firebase';
import { AlertTriangle, Bell, CheckCircle2, Loader2, Send, Smartphone } from 'lucide-react';

interface Config {
  latestVersion?: string; minVersion?: string; updateMessage?: string;
  recent?: { id: string; title: string; body: string; at: number }[];
  phones: number; hasPhone: boolean;
}
type UpdateMode = 'off' | 'optional' | 'required';

const OPENS = [
  ['/(tabs)', 'Home'], ['/(tabs)/practice', 'Practice'], ['/(tabs)/tests', 'Mock tests'],
  ['/(tabs)/progress', 'Progress'], ['store', 'Google Play (to update the app)'],
];
const MODES: [UpdateMode, string, string][] = [
  ['off', 'No popup', 'Nobody sees an update message.'],
  ['optional', 'Optional update', 'Shows “Update now” and “Later”. Use for small bug fixes.'],
  ['required', 'Required update', 'Older versions cannot be used until they update. Use for major updates.'],
];

const input = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20';
const label = 'mb-1.5 block text-sm font-bold text-slate-700';
const primary = 'inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-2.5 text-sm font-black text-white hover:bg-blue-700 disabled:opacity-50';

export default function MobileAppPage() {
  const { user, isUserLoading } = useUser();
  const router = useRouter();
  const [config, setConfig] = useState<Config | null>(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState<{ ok: boolean; text: string; at: 'load' | 'notify' | 'update' } | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [path, setPath] = useState(OPENS[0][0]);
  const [mode, setMode] = useState<UpdateMode>('off');
  const [version, setVersion] = useState('');
  const [updateMessage, setUpdateMessage] = useState('');

  const call = useCallback(async (payload?: object) => {
    const res = await fetch('/api/admin/mobile-app', {
      method: payload ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` },
      body: payload && JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }, [user]);

  const load = useCallback(async () => {
    const c = (await call()) as Config;
    setConfig(c);
    return c;
  }, [call]);

  useEffect(() => {
    if (isUserLoading) return;
    if (!user) { router.replace('/login'); return; }
    load().then((c) => {
      setMode(c.minVersion ? 'required' : c.latestVersion ? 'optional' : 'off');
      setVersion(c.minVersion || c.latestVersion || '');
      setUpdateMessage(c.updateMessage ?? '');
    }).catch((e) => setNote({ ok: false, text: e.message, at: 'load' }));
  }, [user, isUserLoading, load, router]);

  const run = async (key: string, at: 'notify' | 'update', payload: object, done: string) => {
    setBusy(key); setNote(null);
    try {
      await call(payload);
      setNote({ ok: true, text: done, at });
      if (key === 'send') { setTitle(''); setBody(''); }
      await load().catch(() => {});
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : 'Network error.', at });
    } finally { setBusy(''); }
  };

  const send = (test: boolean) => {
    if (!test && !window.confirm(`Send “${title}” to every app user? This cannot be undone.`)) return;
    run(test ? 'test' : 'send', 'notify', { action: 'notify', title, body, path, test }, test ? 'Test sent to your phone.' : 'Sent to all app users.');
  };
  const saveUpdate = () => {
    if (mode === 'required' && !window.confirm(`Everyone on a version older than ${version} will be locked out of the app until they update. Is ${version} already available to everyone on Google Play?`)) return;
    run('update', 'update', {
      action: 'update', updateMessage,
      latestVersion: mode === 'off' ? '' : version,
      minVersion: mode === 'required' ? version : '',
    }, 'Saved. Open apps show this straight away.');
  };

  const Note = ({ at }: { at: string }) => note?.at === at ? (
    <p role="status" className={`mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${note.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
      {note.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />} {note.text}
    </p>
  ) : null;

  if (!config) {
    return <div className="mx-auto max-w-3xl px-4 py-16">{note ? <Note at="load" /> : <Loader2 className="mx-auto h-8 w-8 animate-spin text-blue-600" />}</div>;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-2xl font-black"><Smartphone size={22} className="text-blue-600" /> Mobile App</h1>
      <p className="mt-2 text-sm text-slate-600">{config.phones} {config.phones === 1 ? 'student has' : 'students have'} notifications turned on. Works on app version 1.2.0 and newer.</p>

      <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6">
        <h2 className="flex items-center gap-2 text-lg font-black"><Bell size={18} className="text-blue-600" /> Send a notification</h2>
        <div className="mt-4 space-y-4">
          <label className="block"><span className={label}>Title</span>
            <input value={title} maxLength={65} onChange={(e) => setTitle(e.target.value)} placeholder="New mock test is ready" className={input} /></label>
          <label className="block"><span className={label}>Message</span>
            <textarea value={body} maxLength={240} rows={3} onChange={(e) => setBody(e.target.value)} placeholder="Try it today and see your score." className={input} /></label>
          <label className="block"><span className={label}>When tapped, open</span>
            <select value={path} onChange={(e) => setPath(e.target.value)} className={input}>
              {OPENS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select></label>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => send(true)} disabled={!!busy || !title.trim() || !body.trim()} className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-5 py-2.5 text-sm font-black text-slate-700 hover:bg-slate-50 disabled:opacity-50">
              {busy === 'test' ? <Loader2 size={16} className="animate-spin" /> : <Smartphone size={16} />} Test on my phone
            </button>
            <button onClick={() => send(false)} disabled={!!busy || !title.trim() || !body.trim()} className={primary}>
              {busy === 'send' ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Send to all app users
            </button>
          </div>
        </div>
        <Note at="notify" />
        {!!config.recent?.length && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-bold text-slate-700">Recently sent</h3>
            <ul className="mt-2 divide-y divide-slate-100">
              {config.recent.map((n) => (
                <li key={n.id} className="py-2.5 text-sm">
                  <div className="flex justify-between gap-3"><b>{n.title}</b><span className="shrink-0 text-slate-500">{new Date(n.at).toLocaleString()}</span></div>
                  <p className="text-slate-600">{n.body}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-black">App update popup</h2>
        <p className="mt-1 text-sm text-slate-600">Turn this on only after the new version is live on Google Play.</p>
        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Popup type</legend>
          {MODES.map(([value, name, hint]) => (
            <label key={value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 ${mode === value ? 'border-blue-500 bg-blue-50' : 'border-slate-200'}`}>
              <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} className="mt-1" />
              <span><b className="block text-sm">{name}</b><span className="text-sm text-slate-600">{hint}</span></span>
            </label>
          ))}
        </fieldset>
        {mode !== 'off' && (
          <div className="mt-4 space-y-4">
            <label className="block"><span className={label}>New version on Google Play</span>
              <input value={version} onChange={(e) => setVersion(e.target.value.trim())} placeholder="1.3.0" inputMode="decimal" className={input} /></label>
            <label className="block"><span className={label}>Message (optional)</span>
              <textarea value={updateMessage} maxLength={300} rows={2} onChange={(e) => setUpdateMessage(e.target.value)} placeholder="What is new in this version" className={input} /></label>
          </div>
        )}
        <button onClick={saveUpdate} disabled={!!busy || (mode !== 'off' && !version)} className={`${primary} mt-4`}>
          {busy === 'update' && <Loader2 size={16} className="animate-spin" />} Save popup
        </button>
        <Note at="update" />
      </section>
    </div>
  );
}
