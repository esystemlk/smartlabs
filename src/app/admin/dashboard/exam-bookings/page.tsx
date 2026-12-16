'use client';

import { useCallback, useEffect, useState } from 'react';
import { useUser } from '@/firebase';
import { AlertTriangle, Download, FileText, Loader2, MessageCircle, RefreshCw, Search, Trash2, Users } from 'lucide-react';
import { BOOKING_STATUSES, BOOKING_STATUS_LABEL, bookingsCsv, expiresSoon, longDate, type Booking, type BookingStatus } from '@/lib/exam-booking';

const control = 'h-12 sm:h-11 rounded-xl border border-slate-200 bg-white px-3 text-base sm:text-sm text-slate-900';
const TONE: Record<BookingStatus, string> = {
  new: 'bg-blue-50 text-blue-700 border-blue-200', 'passport-checked': 'bg-sky-50 text-sky-700 border-sky-200', 'account-created': 'bg-violet-50 text-violet-700 border-violet-200',
  'student-verified': 'bg-amber-50 text-amber-800 border-amber-200', booked: 'bg-emerald-50 text-emerald-700 border-emerald-200', cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};
const when = (ms: number) => (ms ? new Date(ms).toLocaleString('en-GB', { timeZone: 'Asia/Colombo', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : '');
const dayOf = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });

/** Students who sent the /exambooking form: passport details for Pearson account + PTE booking. */
export default function ExamBookingsPage() {
  const { user } = useUser();
  const [rows, setRows] = useState<Booking[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');

  const api = useCallback(async (path = '', init?: RequestInit) => {
    const res = await fetch(`/api/admin/exam-bookings${path}`, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user!.getIdToken()}` } });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'Something went wrong.');
    return d;
  }, [user]);
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try { setRows((await api()).bookings); setError(''); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [user, api]);
  useEffect(() => { void load(); }, [load]);

  const save = async (id: string, patch: Partial<Pick<Booking, 'status' | 'examDate' | 'remarks'>>) => {
    setBusy(id);
    try { await api('', { method: 'PATCH', body: JSON.stringify({ id, ...patch }) }); setRows(p => p && p.map(x => (x.id === id ? { ...x, ...patch } : x))); setError(''); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(''); }
  };
  const remove = async (b: Booking) => {
    if (!confirm(`Delete ${b.givenName} ${b.surname} and their passport file? This cannot be undone.`)) return;
    setBusy(b.id);
    try { await api(`?id=${b.id}`, { method: 'DELETE' }); setRows(p => p && p.filter(x => x.id !== b.id)); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(''); }
  };
  const passport = async (id: string) => {
    const tab = window.open('', '_blank'); // opened before the await so pop-up blockers allow it
    try { const { url } = await api(`?passport=${id}`); if (tab) tab.location.href = url; else window.location.href = url; }
    catch (e) { tab?.close(); setError((e as Error).message); }
  };

  const all = rows || [];
  const needle = q.trim().toLowerCase();
  const shown = all.filter(b => (!status || b.status === status) && (!needle || `${b.givenName} ${b.surname} ${b.passportNumber} ${b.phone}`.toLowerCase().includes(needle)));
  const download = () => {
    const url = URL.createObjectURL(new Blob([bookingsCsv(shown)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `smartlabs-pte-bookings-${dayOf(Date.now())}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-5 text-slate-900">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px]"><h1 className="text-2xl font-bold">PTE exam bookings</h1><p className="text-sm text-slate-500 mt-1">Students who sent their passport details at <a href="/exambooking" target="_blank" className="underline">/exambooking</a>.</p></div>
        <button onClick={load} disabled={loading} className={`${control} inline-flex items-center gap-2 font-semibold`}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Refresh</button>
        <button onClick={download} disabled={!shown.length} className="h-12 sm:h-11 px-4 rounded-xl bg-blue-600 text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50"><Download size={16} /> Download Excel (CSV)</button>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm">{error}</p>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {([['All bookings', all.length], ['New', all.filter(b => b.status === 'new').length], ['Waiting for student', all.filter(b => b.status === 'account-created').length], ['Exam booked', all.filter(b => b.status === 'booked').length]] as const)
          .map(([label, n]) => <div key={label} className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4"><p className="text-xs text-slate-500">{label}</p><p className="text-3xl font-bold mt-1">{n}</p></div>)}
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-3 flex flex-col md:flex-row gap-2">
        <label className="relative flex-1 min-w-0"><span className="sr-only">Search bookings</span><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, passport number or phone" className={`${control} w-full !pl-10`} /></label>
        <select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)} className={`${control} md:w-56`}><option value="">All statuses</option>{BOOKING_STATUSES.map(s => <option key={s} value={s}>{BOOKING_STATUS_LABEL[s]}</option>)}</select>
      </div>

      {!rows && !error && <Loader2 className="mx-auto animate-spin text-slate-400" />}
      {rows && !shown.length && <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center text-slate-500"><Users size={36} className="mx-auto mb-2 text-slate-300" />{all.length ? 'No booking matches your search.' : 'No bookings yet. They appear here after a student sends the form.'}</div>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {shown.map(b => (
          <article key={b.id} className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 flex flex-col gap-3 min-w-0">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1"><h2 className="font-bold leading-tight break-words">{b.givenName} <span className="uppercase">{b.surname}</span></h2><p className="text-xs text-slate-500 mt-0.5">Sent {when(b.createdAt)}</p></div>
              <button onClick={() => passport(b.id)} className="min-h-11 px-3 rounded-lg bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5"><FileText size={14} /> View passport</button>
            </div>
            {expiresSoon(b.passportExpiry) && <p className="flex gap-2 rounded-lg bg-amber-50 text-amber-900 px-3 py-2 text-xs font-semibold"><AlertTriangle size={14} className="shrink-0" /> Passport expires {longDate(b.passportExpiry)}: check it is valid on the exam day.</p>}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              {([['Passport', `${b.passportNumber} · ${b.issuingCountry}`], ['Expires', longDate(b.passportExpiry)], ['Gender', b.gender], ['Date of birth', longDate(b.dob)], ['Born in', `${b.placeOfBirth}, ${b.countryOfBirth}`], ['Citizenship', b.citizenship],
                ['Phone', b.phone], ['Language', b.language], ['Address', `${b.street}, ${b.city}, ${b.country}`], ['Going to', b.destination], ['Situation', b.situation], ['Exam for', b.purpose], ['Level', b.educationLevel], ['Field', b.fieldOfStudy]] as const)
                .map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-slate-500">{k}</dt><dd className="font-medium break-words">{v}</dd></div>)}
            </dl>
            <div className="grid sm:grid-cols-2 gap-2">
              <select aria-label={`Status of ${b.givenName}`} disabled={busy === b.id} value={b.status} onChange={e => save(b.id, { status: e.target.value as BookingStatus })} className={`h-11 rounded-lg border px-3 text-sm font-semibold ${TONE[b.status] ?? ''}`}>{BOOKING_STATUSES.map(s => <option key={s} value={s}>{BOOKING_STATUS_LABEL[s]}</option>)}</select>
              <label className="flex items-center gap-2 text-xs text-slate-500">Exam date<input type="date" disabled={busy === b.id} defaultValue={b.examDate} onBlur={e => { if (e.target.value !== b.examDate) void save(b.id, { examDate: e.target.value }); }} className="flex-1 h-11 rounded-lg border border-slate-200 px-2 text-sm text-slate-900" /></label>
            </div>
            <textarea aria-label={`Remarks for ${b.givenName}`} defaultValue={b.remarks} onBlur={e => { if (e.target.value !== b.remarks) void save(b.id, { remarks: e.target.value }); }} rows={2} maxLength={1000} placeholder="Remarks (saved when you click outside)" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <div className="flex gap-2 mt-auto">
              <a href={`https://wa.me/${b.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="flex-1 min-h-11 rounded-lg bg-emerald-50 text-emerald-700 text-sm font-semibold inline-flex items-center justify-center gap-1.5"><MessageCircle size={15} /> WhatsApp</a>
              <button aria-label={`Delete ${b.givenName}`} disabled={busy === b.id} onClick={() => remove(b)} className="h-11 w-11 rounded-lg border border-red-100 text-red-600 grid place-items-center hover:bg-red-50"><Trash2 size={16} /></button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
