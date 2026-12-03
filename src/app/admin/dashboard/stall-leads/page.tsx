'use client';

import { useCallback, useEffect, useState } from 'react';
import { useUser } from '@/firebase';
import { Download, Loader2, Mail, MessageCircle, Phone, RefreshCw, Search, Trash2, Users } from 'lucide-react';
import { LEAD_STATUSES, STATUS_LABEL, leadsCsv, type Lead, type LeadStatus } from '@/lib/stall-leads';

const control = 'h-12 sm:h-11 rounded-xl border border-slate-200 bg-white px-3 text-base sm:text-sm text-slate-900';
const TONE: Record<LeadStatus, string> = { new: 'bg-blue-50 text-blue-700 border-blue-200', contacted: 'bg-amber-50 text-amber-800 border-amber-200', enrolled: 'bg-emerald-50 text-emerald-700 border-emerald-200', 'not-interested': 'bg-slate-100 text-slate-600 border-slate-200' };
const when = (ms: number) => (ms ? new Date(ms).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : '');
const dayOf = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });

/** Students who filled the QR form at /join. */
export default function StallLeadsPage() {
  const { user } = useUser();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [q, setQ] = useState('');
  const [course, setCourse] = useState('');
  const [status, setStatus] = useState('');

  const api = useCallback(async (path = '', init?: RequestInit) => {
    const res = await fetch(`/api/admin/stall-leads${path}`, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` } });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'Something went wrong.');
    return d;
  }, [user]);
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try { setLeads((await api()).leads); setError(''); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [user, api]);
  useEffect(() => {
    void load();
    const t = setInterval(() => { if (!document.hidden) void load(); }, 60_000); // new students appear on their own
    return () => clearInterval(t);
  }, [load]);

  const act = async (id: string, fn: () => Promise<unknown>, change: (l: Lead[]) => Lead[]) => {
    setBusy(id);
    try { await fn(); setLeads(p => p && change(p)); setError(''); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(''); }
  };
  const all = leads || [];
  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '').replace(/^0/, '');
  const shown = all.filter(l => (!course || l.exam === course || l.courseName === course) && (!status || l.status === status)
    && (!needle || `${l.name} ${l.email}`.toLowerCase().includes(needle) || (digits.length > 2 && `${l.phone} ${l.whatsapp}`.includes(digits))));
  const repeats = new Map<string, number>();
  all.forEach(l => repeats.set(l.phone, (repeats.get(l.phone) || 0) + 1));
  const download = () => {
    const url = URL.createObjectURL(new Blob([leadsCsv(shown)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `smartlabs-qr-students-${dayOf(Date.now())}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-5 text-slate-900">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px]"><h1 className="text-2xl font-bold">QR form students</h1><p className="text-sm text-slate-500 mt-1">Everyone who scanned the banner and filled the form. Updates every minute.</p></div>
        <button onClick={load} disabled={loading} className={`${control} inline-flex items-center gap-2 font-semibold`}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh</button>
        <button onClick={download} disabled={!shown.length} className="h-12 sm:h-11 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"><Download size={16} /> Download Excel (CSV)</button>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm">{error}</p>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {([['All students', all.length], ['Today', all.filter(l => dayOf(l.createdAt) === dayOf(Date.now())).length], ['Not contacted yet', all.filter(l => l.status === 'new').length], ['Enrolled', all.filter(l => l.status === 'enrolled').length]] as const).map(([label, n]) => <div key={label} className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4"><p className="text-xs text-slate-500">{label}</p><p className="text-3xl font-bold mt-1">{n}</p></div>)}
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 flex flex-col md:flex-row gap-2">
        <label className="relative flex-1 min-w-0"><span className="sr-only">Search students</span><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, number or email" className={`${control} w-full !pl-10`} /></label>
        <div className="grid grid-cols-2 md:flex gap-2">
          <select aria-label="Course" value={course} onChange={e => setCourse(e.target.value)} className={`${control} min-w-0 md:w-48`}><option value="">All courses</option><option value="IELTS">All IELTS</option><option value="PTE">All PTE</option>{[...new Set(all.map(l => l.courseName))].sort().map(c => <option key={c}>{c}</option>)}</select>
          <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)} className={`${control} min-w-0 md:w-40`}><option value="">All statuses</option>{LEAD_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
        </div>
      </div>

      {!leads && !error && <Loader2 className="mx-auto animate-spin text-slate-400" />}
      {leads && !shown.length && <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center text-slate-500"><Users size={36} className="mx-auto mb-2 text-slate-300" />{all.length ? 'No student matches your search.' : 'No students yet. They appear here after filling the form.'}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {shown.map(l => (
          <article key={l.id} className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 flex flex-col gap-3 min-w-0">
            <div className="flex items-start gap-3">
              <span aria-hidden className="h-11 w-11 shrink-0 rounded-full bg-blue-100 text-blue-700 grid place-items-center font-bold">{l.name[0]?.toUpperCase()}</span>
              <div className="min-w-0 flex-1"><h2 className="font-bold leading-tight break-words">{l.name}</h2><p className="text-xs text-slate-500 mt-0.5">{when(l.createdAt)}</p></div>
              {(repeats.get(l.phone) || 0) > 1 && <span className="rounded-full bg-violet-50 text-violet-700 text-xs font-semibold px-2 py-1">Sent {repeats.get(l.phone)} times</span>}
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs font-semibold"><span className="rounded-full bg-blue-50 text-blue-700 px-2.5 py-1">{l.courseName}</span>{l.target && <span className="rounded-full bg-amber-50 text-amber-800 px-2.5 py-1">Target {l.target}</span>}</div>
            <div className="text-sm text-slate-600"><p>{l.phone}{l.whatsapp && <> · WhatsApp {l.whatsapp}</>}</p><p className="break-all">{l.email}</p></div>
            <div className="grid grid-cols-3 gap-2 mt-auto text-xs font-semibold">
              <a href={`tel:${l.phone}`} className="min-h-11 rounded-lg bg-slate-100 inline-flex items-center justify-center gap-1.5"><Phone size={14} /> Call</a>
              <a href={`https://wa.me/${(l.whatsapp || l.phone).replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="min-h-11 rounded-lg bg-emerald-50 text-emerald-700 inline-flex items-center justify-center gap-1.5"><MessageCircle size={14} /> WhatsApp</a>
              <a href={`mailto:${encodeURIComponent(l.email)}`} className="min-h-11 rounded-lg bg-blue-50 text-blue-700 inline-flex items-center justify-center gap-1.5"><Mail size={14} /> Email</a>
            </div>
            <div className="flex gap-2">
              <select aria-label={`Status of ${l.name}`} disabled={busy === l.id} value={l.status} onChange={e => { const s = e.target.value as LeadStatus; void act(l.id, () => api('', { method: 'PATCH', body: JSON.stringify({ id: l.id, status: s }) }), p => p.map(x => (x.id === l.id ? { ...x, status: s } : x))); }} className={`flex-1 h-11 rounded-lg border px-3 text-sm font-semibold ${TONE[l.status]}`}>{LEAD_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
              <button aria-label={`Delete ${l.name}`} disabled={busy === l.id} onClick={() => { if (confirm(`Delete ${l.name}? This cannot be undone.`)) void act(l.id, () => api(`?id=${l.id}`, { method: 'DELETE' }), p => p.filter(x => x.id !== l.id)); }} className="h-11 w-11 rounded-lg border border-red-100 text-red-600 grid place-items-center hover:bg-red-50"><Trash2 size={16} /></button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
