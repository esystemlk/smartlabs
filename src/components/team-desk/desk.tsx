'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRightLeft, BookOpen, CalendarDays, Check, Copy, Download, LayoutGrid, Loader2, Lock, LogOut, Mail, MessageCircle, Paperclip, Pencil, Phone, Plus, Search, Settings, Trash2, Unlock, Users, Wallet, X } from 'lucide-react';
import { PAYMENT_METHODS, REPORT_EMAIL, monthLabel, openMonths, type CoordEntry, type CoordSummaryRow } from '@/lib/coordinators';

type Course = { id: string; name: string; batches: { id: string; name: string; fee: number }[] };
type Entry = CoordEntry & { duplicate?: boolean; counts?: boolean };
export interface Data {
  me: { name: string; email: string; isDev: boolean; currentMonth: string };
  month: string;
  courses: Course[];
  entries: Entry[];
  monthCounts: Record<string, number>;
  related?: Entry[];
  summary?: CoordSummaryRow[];
  settings?: { coordinatorEmails: string[]; managementEmails: string[] };
}
type ApiFn = (path: string, init?: RequestInit) => Promise<any>;
interface DeskProps { data: Data; api: ApiFn; reload: () => Promise<void>; month: string; setMonth: (m: string) => void; error: string; setError: (s: string) => void; loading: boolean; onSignOut: () => void }
type ViewProps = Pick<DeskProps, 'data' | 'api' | 'reload' | 'setError'> & { goTo: (month: string, message: string) => Promise<void> };

const lkr = (n: number) => 'LKR ' + Math.round(n).toLocaleString('en-LK');
const shortMonth = (m: string) => monthLabel(m).replace(/^(\w{3})\w*/, '$1');
const pastMonths = (from: string, n = 11) => {
  const [y, m] = from.split('-').map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 2 - i, 1)).toISOString().slice(0, 7));
};
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });

// 16px text on phones stops iOS zooming into the box.
export const field = 'w-full h-12 sm:h-11 rounded-xl border border-slate-200 bg-white px-3.5 text-base sm:text-sm font-normal focus:outline-none focus:ring-2 focus:ring-blue-300 disabled:bg-slate-50 disabled:text-slate-400';
const primary = 'h-12 sm:h-11 px-5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-60';
const secondary = 'h-12 sm:h-11 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-semibold inline-flex items-center justify-center gap-2 transition disabled:opacity-60';
const small = 'min-h-11 sm:min-h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition';
const card = 'rounded-2xl bg-white border border-slate-200 shadow-sm';
const COLORS = ['bg-blue-100 text-blue-700', 'bg-violet-100 text-violet-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-700'];
const colorOf = (s: string) => COLORS[[...s].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];

export function Desk({ data, api, reload, month, setMonth, error, setError, loading, onSignOut }: DeskProps) {
  const [notice, setNotice] = useState('');
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 5000); return () => clearTimeout(t); }, [notice]);
  // After a save, show the month the student now belongs to.
  const goTo = async (m: string, message: string) => { setNotice(message); if (m && m !== month) setMonth(m); else await reload(); };
  const view = { data, api, reload, setError, goTo };
  return (
    <div className="min-h-screen bg-[#F3F5FC] text-slate-900 pb-28 sm:pb-12">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
          <span className="h-10 w-10 shrink-0 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#4f6bff] text-white grid place-items-center font-bold">SL</span>
          <div className="min-w-0">
            <h1 className="font-bold leading-tight">Team desk</h1>
            <p className="text-xs text-slate-500 truncate">{data.me.name} · {data.me.isDev ? 'Developer' : 'Coordinator'}</p>
          </div>
          {loading && <Loader2 size={18} className="animate-spin text-slate-400 ml-auto" aria-label="Loading" />}
          <button onClick={onSignOut} aria-label="Sign out" className={`${loading ? '' : 'ml-auto'} h-11 w-11 grid place-items-center rounded-xl hover:bg-slate-100 text-slate-500`}><LogOut size={18} /></button>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-5 sm:py-6 space-y-5">
        <MonthCards data={data} month={month} setMonth={setMonth} />
        {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-100 text-red-700 px-4 py-3 text-sm flex items-start gap-2"><span className="flex-1">{error}</span><button onClick={() => setError('')} aria-label="Dismiss" className="p-1 -m-1"><X size={16} /></button></p>}
        {data.me.isDev ? <DevView {...view} /> : <CoordView {...view} />}
      </main>
      <div aria-live="polite" className="fixed z-[60] inset-x-4 bottom-24 sm:bottom-6 flex justify-center pointer-events-none">
        {notice && <p className="rounded-xl bg-slate-900 text-white text-sm font-semibold px-4 py-3 shadow-xl flex items-center gap-2"><Check size={16} className="text-emerald-400" /> {notice}</p>}
      </div>
    </div>
  );
}

function MonthCards({ data, month, setMonth }: { data: Data; month: string; setMonth: (m: string) => void }) {
  const open = openMonths(data.me.currentMonth);
  return (
    <section aria-label="Batch month">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 className="font-bold flex items-center gap-2"><CalendarDays size={18} className="text-[#2563eb]" /> Batch month</h2>
        <select aria-label="Past months" value={open.includes(month) ? '' : month} onChange={e => e.target.value && setMonth(e.target.value)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-base sm:text-sm font-semibold">
          <option value="">Past months</option>
          {pastMonths(data.me.currentMonth).map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {open.map((m, i) => {
          const on = m === month;
          const n = data.monthCounts[m] ?? 0;
          return (
            <button key={m} onClick={() => setMonth(m)} aria-pressed={on} className={`rounded-2xl border p-4 text-left transition ${on ? 'bg-gradient-to-br from-[#2563eb] to-[#4f6bff] border-transparent text-white shadow-lg shadow-blue-200' : 'bg-white border-slate-200 hover:border-blue-300 shadow-sm'}`}>
              <span className={`text-xs font-semibold ${on ? 'text-white' : i ? 'text-slate-500' : 'text-emerald-700'}`}>{i === 0 ? 'This month' : i === 1 ? 'Next month' : 'Upcoming'}</span>
              <span className="block font-bold mt-0.5">{shortMonth(m)}</span>
              <span className={`block text-sm mt-1 ${on ? 'text-white' : 'text-slate-500'}`}><b className={on ? 'text-white' : 'text-slate-900'}>{n}</b> student{n === 1 ? '' : 's'}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Stat({ icon: Icon, label, value, tone = 'bg-blue-50 text-[#2563eb]' }: { icon: typeof Users; label: string; value: string | number; tone?: string }) {
  return (
    <div className={`${card} p-4 flex items-center gap-3 min-w-0`}>
      <span className={`h-11 w-11 shrink-0 rounded-xl grid place-items-center ${tone}`}><Icon size={20} /></span>
      <div className="min-w-0"><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-bold truncate">{value}</p></div>
    </div>
  );
}

function CoordView({ data, api, reload, setError, goTo }: ViewProps) {
  const [editing, setEditing] = useState<Entry | 'new' | null>(null);
  const [moving, setMoving] = useState<Entry | null>(null);
  const [showCourses, setShowCourses] = useState(false);
  const open = data.month >= data.me.currentMonth;
  const paid = data.entries.reduce((n, e) => n + e.paid, 0);
  const balance = data.entries.reduce((n, e) => n + Math.max(0, e.fee - e.paid), 0);
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat icon={Users} label={`Students · ${monthLabel(data.month)}`} value={data.entries.length} />
        <Stat icon={Wallet} label="Paid so far" value={lkr(paid)} tone="bg-emerald-50 text-emerald-700" />
        <Stat icon={AlertTriangle} label="Balance due" value={lkr(balance)} tone="bg-amber-50 text-amber-700" />
      </div>
      <div className="flex flex-wrap gap-2">
        {open && <button onClick={() => setEditing('new')} className={`${primary} !hidden sm:!inline-flex`}><Plus size={18} /> Add student</button>}
        <button onClick={() => setShowCourses(true)} className={`${secondary} w-full sm:w-auto`}><BookOpen size={18} /> Courses &amp; batches</button>
      </div>
      {!open && <p className={`${card} p-4 text-sm text-slate-600 flex items-center gap-2`}><Lock size={16} className="shrink-0" /> {monthLabel(data.month)} is closed. Only students the developer unlocked can be changed.</p>}
      <Students entries={data.entries} api={api} reload={reload} setError={setError} onEdit={setEditing} onMove={setMoving} canChange={e => open || !!e.unlocked} />
      {open && <button onClick={() => setEditing('new')} className="sm:hidden fixed z-30 bottom-4 left-4 right-24 h-14 rounded-2xl bg-[#2563eb] text-white font-bold inline-flex items-center justify-center gap-2 shadow-xl shadow-blue-300 mb-[env(safe-area-inset-bottom)]"><Plus size={20} /> Add student</button>}
      {editing && <EntryForm data={data} entry={editing === 'new' ? null : editing} api={api} onClose={() => setEditing(null)} onSaved={async m => { setEditing(null); await goTo(m, `Saved in ${monthLabel(m)}`); }} onAddCourse={() => setShowCourses(true)} />}
      {moving && <MoveDialog data={data} entry={moving} api={api} onClose={() => setMoving(null)} onSaved={async m => { setMoving(null); await goTo(m, `Saved in ${monthLabel(m)}`); }} />}
      {showCourses && <CoursesDialog courses={data.courses} api={api} isDev={false} onClose={() => setShowCourses(false)} reload={reload} />}
    </>
  );
}

type StudentsProps = Pick<ViewProps, 'api' | 'reload' | 'setError'> & { entries: Entry[]; onEdit: (e: Entry) => void; onMove: (e: Entry) => void; canChange: (e: Entry) => boolean; dev?: boolean; children?: React.ReactNode };

function Students({ entries, children, ...rest }: StudentsProps) {
  const [q, setQ] = useState('');
  const [course, setCourse] = useState('');
  const [pay, setPay] = useState('');
  const courses = [...new Set(entries.map(e => e.courseName))].sort();
  const picked = courses.includes(course) ? course : ''; // that course may have nobody in the new month
  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '').replace(/^0/, ''); // 077… finds +9477…
  const shown = entries.filter(e =>
    (!picked || e.courseName === picked) &&
    (!pay || (pay === 'due') === e.paid < e.fee) &&
    (!needle || `${e.name} ${e.email} ${e.batchName}`.toLowerCase().includes(needle) || (digits.length > 2 && e.phone.includes(digits))));
  return (
    <section className="space-y-3" aria-label="Students">
      <div className={`${card} p-3 flex flex-col md:flex-row gap-2`}>
        <label className="relative flex-1 min-w-0"><span className="sr-only">Search students</span><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input className={`${field} !pl-10`} placeholder="Search name, number or email" value={q} onChange={e => setQ(e.target.value)} /></label>
        <div className="grid grid-cols-2 md:flex gap-2">
          <select aria-label="Course" className={`${field} md:!w-40`} value={picked} onChange={e => setCourse(e.target.value)}><option value="">All courses</option>{courses.map(c => <option key={c}>{c}</option>)}</select>
          <select aria-label="Payment" className={`${field} md:!w-40`} value={pay} onChange={e => setPay(e.target.value)}><option value="">All payments</option><option value="due">Balance due</option><option value="paid">Fully paid</option></select>
        </div>
        {children}
      </div>
      {shown.length
        ? <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">{shown.map(e => <StudentCard key={e.id} e={e} {...rest} />)}</div>
        : <div className={`${card} p-10 text-center text-slate-500`}><Users className="mx-auto mb-2 text-slate-300" size={32} />{entries.length ? 'No student matches your search.' : 'No students here yet.'}</div>}
    </section>
  );
}

function StudentCard({ e, api, reload, setError, onEdit, onMove, canChange, dev }: Omit<StudentsProps, 'entries' | 'children'> & { e: Entry }) {
  const [busy, setBusy] = useState(false);
  const fail = (err: unknown) => { setError((err as Error).message); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); await reload(); } catch (err) { fail(err); } finally { setBusy(false); } };
  const patch = (body: object) => act(() => api('/api/coord/entries', { method: 'PATCH', body: JSON.stringify({ id: e.id, ...body }) }));
  const viewSlip = async () => {
    const tab = window.open('', '_blank'); // opened on the tap itself, or phones block it as a pop-up
    try { const d = await api(`/api/coord/slip?id=${e.id}`); if (tab) { tab.opener = null; tab.location.href = d.url; } else window.location.href = d.url; }
    catch (err) { tab?.close(); fail(err); }
  };
  const upload = () => {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp,application/pdf';
    input.onchange = () => { const f = input.files?.[0]; if (!f) return; const fd = new FormData(); fd.append('id', e.id); fd.append('file', f); void act(() => api('/api/coord/slip', { method: 'POST', body: fd })); };
    input.click();
  };
  const balance = Math.max(0, e.fee - e.paid);
  const percent = e.fee ? Math.min(100, Math.round((e.paid / e.fee) * 100)) : 0;
  const change = canChange(e);
  return (
    <article className={`${card} p-4 flex flex-col gap-3 min-w-0 ${e.duplicate && !e.dupDecision ? '!border-amber-300 !bg-amber-50' : ''}`}>
      <div className="flex items-start gap-3">
        <span aria-hidden className={`h-11 w-11 shrink-0 rounded-full grid place-items-center font-bold ${colorOf(e.name)}`}>{(e.name[0] || '?').toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold leading-tight break-words">{e.name}</h3>
          <p className="text-sm text-slate-500">{e.phone}</p>
          <p className="text-xs text-slate-500 break-all">{e.email}</p>
        </div>
        {busy && <Loader2 size={18} className="animate-spin text-slate-400" />}
      </div>
      <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
        <span className="rounded-full bg-blue-50 text-blue-700 px-2.5 py-1 inline-flex items-center gap-1"><CalendarDays size={12} /> {monthLabel(e.month)}</span>
        {dev && <span className="rounded-full bg-slate-900 text-white px-2.5 py-1">{e.coordinatorName}</span>}
        {!dev && e.unlocked && <span className="rounded-full bg-emerald-50 text-emerald-700 px-2.5 py-1">Unlocked</span>}
      </div>
      <p className="text-sm"><b>{e.courseName}</b><span className="text-slate-500"> · {e.batchName}</span></p>
      {e.movedFrom && <p className="text-xs text-violet-700 flex gap-1"><ArrowRightLeft size={12} className="shrink-0 mt-0.5" /> Moved from {e.movedFrom}</p>}
      {e.duplicate && <p className="text-xs font-semibold text-amber-800 flex gap-1"><AlertTriangle size={12} className="shrink-0 mt-0.5" /> Same number as another coordinator{e.dupDecision === 'credit' ? ' · credited' : e.dupDecision === 'no-credit' ? ' · not credited' : ''}</p>}
      <div>
        <div className="flex flex-wrap justify-between gap-x-2 text-sm"><span className="font-semibold">{lkr(e.paid)} <span className="font-normal text-slate-500">of {lkr(e.fee)}</span></span><span className={`font-semibold ${balance ? 'text-amber-700' : 'text-emerald-700'}`}>{balance ? `${lkr(balance)} due` : 'Fully paid'}</span></div>
        <div className="mt-1.5 h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full ${balance ? 'bg-amber-400' : 'bg-emerald-500'}`} style={{ width: `${percent}%` }} /></div>
        <p className="mt-1 text-xs text-slate-500">{e.method} · {e.paidOn}</p>
      </div>
      {e.note && <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-2.5 py-2 break-words">{e.note}</p>}
      <div className="grid grid-cols-3 gap-2 mt-auto">
        <a href={`tel:${e.phone}`} className={`${small} bg-slate-100 hover:bg-slate-200`}><Phone size={14} /> Call</a>
        <a href={`https://wa.me/${e.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className={`${small} !px-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100`}><MessageCircle size={14} /> WhatsApp</a>
        {e.slipPath ? <button onClick={viewSlip} className={`${small} bg-blue-50 text-blue-700 hover:bg-blue-100`}><Paperclip size={14} /> Slip</button>
          : change ? <button disabled={busy} onClick={upload} className={`${small} bg-slate-100 hover:bg-slate-200`}><Paperclip size={14} /> Add slip</button> : <span className={`${small} text-slate-500`}>No slip</span>}
      </div>
      {change && (
        <>
          <button disabled={busy} onClick={() => onMove(e)} className={`${small} w-full border border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100 !text-sm`}><ArrowRightLeft size={15} /> Change month or course</button>
          <div className="flex gap-2">
            <button disabled={busy} onClick={() => onEdit(e)} className={`${small} flex-1 border border-slate-200 bg-white hover:bg-slate-50`}><Pencil size={14} /> Edit</button>
            {e.slipPath && <button disabled={busy} onClick={upload} className={`${small} flex-1 border border-slate-200 bg-white hover:bg-slate-50`}><Paperclip size={14} /> New slip</button>}
            <button disabled={busy} aria-label={`Delete ${e.name}`} onClick={() => { if (confirm(`Delete ${e.name}? This cannot be undone.`)) void act(() => api(`/api/coord/entries?id=${e.id}`, { method: 'DELETE' })); }} className={`${small} border border-red-100 text-red-600 bg-white hover:bg-red-50`}><Trash2 size={14} /></button>
          </div>
        </>
      )}
      {dev && (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {e.duplicate && <>
            <button disabled={busy} onClick={() => patch({ dupDecision: 'credit' })} className={`${small} flex-1 ${e.dupDecision === 'credit' ? 'bg-emerald-600 text-white' : 'bg-emerald-50 text-emerald-700'}`}><Check size={14} /> Credit</button>
            <button disabled={busy} onClick={() => patch({ dupDecision: 'no-credit' })} className={`${small} flex-1 whitespace-nowrap ${e.dupDecision === 'no-credit' ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700'}`}><X size={14} /> No credit</button>
          </>}
          <button disabled={busy} onClick={() => patch({ unlocked: !e.unlocked })} className={`${small} flex-1 whitespace-nowrap bg-slate-100 hover:bg-slate-200`}>{e.unlocked ? <><Lock size={14} /> Lock again</> : <><Unlock size={14} /> Keep unlocked</>}</button>
        </div>
      )}
    </article>
  );
}

/** Bottom sheet on phones, centred window on computers. */
function Sheet({ title, onClose, busy, children }: { title: string; onClose: () => void; busy?: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    return () => { document.body.style.overflow = scroll; before?.focus?.(); };
  }, []);
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4" onKeyDown={e => { if (e.key === 'Escape' && !busy) onClose(); }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="w-full sm:max-w-xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl outline-none">
        <div className="flex items-center justify-between px-5 sm:px-6 pt-5 pb-3">
          <h2 className="text-xl font-bold">{title}</h2>
          <button type="button" disabled={busy} onClick={onClose} aria-label="Close" className="h-11 w-11 grid place-items-center rounded-xl hover:bg-slate-100"><X size={20} /></button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 sm:px-6 pb-28 sm:pb-6">{children}</div>
      </div>
    </div>
  );
}

const Part = ({ icon: Icon, title, children }: { icon: typeof Users; title: string; children: React.ReactNode }) => (
  <section aria-label={title} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 min-w-0">
    <p className="font-bold text-sm mb-3 flex items-center gap-2"><Icon size={16} className="text-[#2563eb]" /> {title}</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{children}</div>
  </section>
);

const Actions = ({ busy, onClose, label }: { busy: boolean; onClose: () => void; label: string }) => (
  <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2">
    <button type="button" disabled={busy} onClick={onClose} className={secondary}>Cancel</button>
    <button disabled={busy} className={primary}>{busy && <Loader2 size={16} className="animate-spin" />} {label}</button>
  </div>
);

function MonthPicker({ current, own, value, onChange }: { current: string; own?: string; value: string; onChange: (m: string) => void }) {
  const open = openMonths(current);
  // A student in an already closed month can also stay there.
  const choices = own && !open.includes(own) ? [own, ...open] : open;
  return (
    <div role="group" aria-label="Batch month" className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
      {choices.map(m => <button key={m} type="button" aria-pressed={value === m} onClick={() => onChange(m)} className={`h-12 rounded-xl border text-sm font-semibold ${value === m ? 'bg-[#2563eb] border-[#2563eb] text-white' : 'bg-white border-slate-200 hover:border-blue-300'}`}>{shortMonth(m)}</button>)}
    </div>
  );
}

function CourseBatch({ courses, courseId, batchId, onCourse, onBatch }: { courses: Course[]; courseId: string; batchId: string; onCourse: (id: string) => void; onBatch: (id: string) => void }) {
  const course = courses.find(c => c.id === courseId);
  return (
    <>
      <label className="text-sm font-semibold">Course
        <select className={`${field} mt-1`} value={course ? courseId : ''} onChange={e => onCourse(e.target.value)} required>
          <option value="">Choose…</option>
          {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="text-sm font-semibold">Batch
        <select className={`${field} mt-1`} value={course?.batches.some(b => b.id === batchId) ? batchId : ''} onChange={e => onBatch(e.target.value)} required disabled={!course}>
          <option value="">{course ? 'Choose…' : 'Pick a course first'}</option>
          {course?.batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
    </>
  );
}

function EntryForm({ data, entry, api, onClose, onSaved, onAddCourse }: { data: Data; entry: Entry | null; api: ApiFn; onClose: () => void; onSaved: (month: string) => Promise<void>; onAddCourse: () => void }) {
  const [f, setF] = useState({
    name: entry?.name || '', phone: entry?.phone || '', email: entry?.email || '',
    courseId: entry?.courseId || '', batchId: entry?.batchId || '', month: entry?.month || data.month,
    fee: entry ? String(entry.fee) : '', paid: entry ? String(entry.paid) : '',
    method: entry?.method || 'Bank transfer', paidOn: entry?.paidOn || today(), note: entry?.note || '',
  });
  const [slip, setSlip] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const savedId = useRef(entry?.id || ''); // if only the slip upload fails, trying again must not add the student twice
  const set = (k: keyof typeof f, v: string) => setF(p => ({ ...p, [k]: v }));
  const pickBatch = (id: string) => { const b = data.courses.find(c => c.id === f.courseId)?.batches.find(x => x.id === id); setF(p => ({ ...p, batchId: id, fee: b && !p.fee ? String(b.fee || '') : p.fee })); };
  const balance = Math.max(0, (Number(f.fee) || 0) - (Number(f.paid) || 0));
  const close = () => (savedId.current && !entry ? void onSaved(f.month) : onClose());

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try {
      const body = JSON.stringify({ ...f, fee: Number(f.fee), paid: Number(f.paid), ...(savedId.current ? { id: savedId.current } : {}) });
      const r = await api('/api/coord/entries', { method: savedId.current ? 'PATCH' : 'POST', body });
      savedId.current ||= r.id;
      if (slip) {
        const fd = new FormData(); fd.append('id', savedId.current); fd.append('file', slip);
        try { await api('/api/coord/slip', { method: 'POST', body: fd }); }
        catch (err) { throw new Error(`The student was saved, but the slip was not: ${(err as Error).message}`); }
      }
      await onSaved(f.month);
    } catch (err) { setMsg((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Sheet title={entry ? 'Edit student' : 'Add student'} busy={busy} onClose={close}>
      <form onSubmit={save} className="space-y-4">
        <Part icon={Users} title="1. Student">
          <label className="sm:col-span-2 text-sm font-semibold">Student name<input className={`${field} mt-1`} value={f.name} onChange={e => set('name', e.target.value)} required /></label>
          <label className="text-sm font-semibold">Contact number<input className={`${field} mt-1`} type="tel" placeholder="077 123 4567" value={f.phone} onChange={e => set('phone', e.target.value)} required /></label>
          <label className="text-sm font-semibold">Email<input className={`${field} mt-1`} type="email" value={f.email} onChange={e => set('email', e.target.value)} required /></label>
        </Part>
        <Part icon={CalendarDays} title="2. Batch month">
          <MonthPicker current={data.me.currentMonth} own={entry?.month} value={f.month} onChange={m => set('month', m)} />
          <p className="sm:col-span-2 text-xs text-slate-500">Choose the month the student&apos;s batch starts. The student is counted in that month.</p>
        </Part>
        <Part icon={BookOpen} title="3. Course and batch">
          <CourseBatch courses={data.courses} courseId={f.courseId} batchId={f.batchId} onCourse={id => setF(p => ({ ...p, courseId: id, batchId: '' }))} onBatch={pickBatch} />
          <button type="button" onClick={onAddCourse} className="sm:col-span-2 min-h-11 sm:min-h-0 text-left text-sm font-semibold text-[#2563eb]">Course or batch missing? Add it</button>
        </Part>
        <Part icon={Wallet} title="4. Payment">
          <label className="text-sm font-semibold">Course fee (LKR)<input className={`${field} mt-1`} type="number" inputMode="numeric" min={1} value={f.fee} onChange={e => set('fee', e.target.value)} required /></label>
          <label className="text-sm font-semibold">Amount paid (LKR)<input className={`${field} mt-1`} type="number" inputMode="numeric" min={0} value={f.paid} onChange={e => set('paid', e.target.value)} required /></label>
          {f.fee && <p className={`sm:col-span-2 rounded-xl px-3 py-2 text-sm font-semibold ${balance ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>{balance ? `Balance due: ${lkr(balance)}` : 'Fully paid'}</p>}
          <label className="text-sm font-semibold">Payment method
            <select className={`${field} mt-1`} value={f.method} onChange={e => set('method', e.target.value)}>{PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}</select>
          </label>
          <label className="text-sm font-semibold">Date paid<input className={`${field} mt-1`} type="date" value={f.paidOn} onChange={e => set('paidOn', e.target.value)} required /></label>
          <label className="sm:col-span-2 text-sm font-semibold min-w-0">Payment slip (photo or PDF, optional)
            <input className="mt-1 block w-full text-sm font-normal" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setSlip(e.target.files?.[0] || null)} />
          </label>
          <label className="sm:col-span-2 text-sm font-semibold">Note (optional)<input className={`${field} mt-1`} value={f.note} onChange={e => set('note', e.target.value)} /></label>
        </Part>
        {msg && <p role="alert" className="rounded-xl bg-red-50 text-red-700 px-3 py-2 text-sm">{msg}</p>}
        <Actions busy={busy} onClose={close} label="Save student" />
      </form>
    </Sheet>
  );
}

function MoveDialog({ data, entry, api, onClose, onSaved }: { data: Data; entry: Entry; api: ApiFn; onClose: () => void; onSaved: (month: string) => Promise<void> }) {
  const [f, setF] = useState({ month: entry.month, courseId: entry.courseId, batchId: entry.batchId, fee: String(entry.fee) });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const batchFee = data.courses.find(c => c.id === f.courseId)?.batches.find(b => b.id === f.batchId)?.fee;
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    // The server treats a dupDecision/unlocked key as a developer action, so those are left out.
    const { id, name, phone, email, paid, method, paidOn, note } = entry;
    try { await api('/api/coord/entries', { method: 'PATCH', body: JSON.stringify({ id, name, phone, email, paid, method, paidOn, note, ...f, fee: Number(f.fee) }) }); await onSaved(f.month); }
    catch (err) { setMsg((err as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Sheet title="Change month or course" busy={busy} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <p className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm"><b>{entry.name}</b><br /><span className="text-slate-500">Now: {monthLabel(entry.month)} · {entry.courseName} · {entry.batchName}</span></p>
        <Part icon={CalendarDays} title="Batch month"><MonthPicker current={data.me.currentMonth} own={entry.month} value={f.month} onChange={m => setF(p => ({ ...p, month: m }))} /></Part>
        <Part icon={BookOpen} title="Course and batch">
          <CourseBatch courses={data.courses} courseId={f.courseId} batchId={f.batchId} onCourse={id => setF(p => ({ ...p, courseId: id, batchId: '' }))} onBatch={id => setF(p => ({ ...p, batchId: id }))} />
          <label className="sm:col-span-2 text-sm font-semibold">Course fee (LKR)<input className={`${field} mt-1`} type="number" inputMode="numeric" min={1} value={f.fee} onChange={e => setF(p => ({ ...p, fee: e.target.value }))} required /></label>
          {!!batchFee && batchFee !== Number(f.fee) && <button type="button" onClick={() => setF(p => ({ ...p, fee: String(batchFee) }))} className="sm:col-span-2 min-h-11 text-left text-sm font-semibold text-[#2563eb]">Use this batch&apos;s fee: {lkr(batchFee)}</button>}
        </Part>
        {msg && <p role="alert" className="rounded-xl bg-red-50 text-red-700 px-3 py-2 text-sm">{msg}</p>}
        <Actions busy={busy} onClose={onClose} label="Save change" />
      </form>
    </Sheet>
  );
}

function CoursesDialog({ courses, api, isDev, onClose, reload }: { courses: Course[]; api: ApiFn; isDev: boolean; onClose: () => void; reload: () => Promise<void> }) {
  const [name, setName] = useState('');
  const [batch, setBatch] = useState<Record<string, { name: string; fee: string }>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setMsg(''); try { await fn(); await reload(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); } };
  return (
    <Sheet title="Courses & batches" busy={busy} onClose={onClose}>
      <div className="space-y-4">
        <form onSubmit={e => { e.preventDefault(); void run(async () => { await api('/api/coord/courses', { method: 'POST', body: JSON.stringify({ name }) }); setName(''); }); }} className="flex flex-col sm:flex-row gap-2">
          <input aria-label="New course name" className={field} placeholder="New course, e.g. PTE Boostify" value={name} onChange={e => setName(e.target.value)} required />
          <button disabled={busy} className={`${primary} whitespace-nowrap shrink-0`}><Plus size={16} /> Add course</button>
        </form>
        {msg && <p role="alert" className="rounded-xl bg-red-50 text-red-700 px-3 py-2 text-sm">{msg}</p>}
        {courses.map(c => {
          const b = batch[c.id] || { name: '', fee: '' };
          return (
            <div key={c.id} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold">{c.name}</h3>
                {isDev && <button disabled={busy} onClick={() => { if (confirm(`Delete course ${c.name}? Saved students keep its name.`)) void run(() => api(`/api/coord/courses?id=${c.id}`, { method: 'DELETE' })); }} className={`${small} text-red-600 hover:bg-red-50`}><Trash2 size={14} /> Delete</button>}
              </div>
              <div className="flex flex-wrap gap-2">
                {c.batches.length ? c.batches.map(x => (
                  <span key={x.id} className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3 py-1 text-sm">{x.name}{x.fee ? <span className="text-slate-500">{lkr(x.fee)}</span> : null}
                    {isDev && <button disabled={busy} aria-label={`Delete batch ${x.name}`} onClick={() => { if (confirm(`Delete batch ${x.name}? Saved students keep its name.`)) void run(() => api(`/api/coord/courses?id=${c.id}&batch=${x.id}`, { method: 'DELETE' })); }} className="p-1.5 -mr-2 text-slate-400 hover:text-red-500"><X size={14} /></button>}
                  </span>
                )) : <span className="text-sm text-slate-500">No batches yet</span>}
              </div>
              <form onSubmit={e => { e.preventDefault(); void run(async () => { await api('/api/coord/courses', { method: 'POST', body: JSON.stringify({ courseId: c.id, batchName: b.name, fee: Number(b.fee) || 0 }) }); setBatch(p => ({ ...p, [c.id]: { name: '', fee: '' } })); }); }} className="grid grid-cols-2 sm:flex gap-2">
                <input aria-label={`New batch for ${c.name}`} className={`${field} col-span-2`} placeholder="New batch, e.g. Weekend" value={b.name} onChange={e => setBatch(p => ({ ...p, [c.id]: { ...b, name: e.target.value } }))} required />
                <input aria-label="Batch fee" className={`${field} sm:max-w-[130px]`} type="number" inputMode="numeric" min={0} placeholder="Fee (LKR)" value={b.fee} onChange={e => setBatch(p => ({ ...p, [c.id]: { ...b, fee: e.target.value } }))} />
                <button disabled={busy} className={`${secondary} whitespace-nowrap shrink-0 text-sm`}>Add batch</button>
              </form>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

function DevView({ data, api, reload, setError, goTo }: ViewProps) {
  const [tab, setTab] = useState<'overview' | 'students' | 'duplicates' | 'settings'>('overview');
  const [who, setWho] = useState('');
  const [editing, setEditing] = useState<Entry | null>(null);
  const [moving, setMoving] = useState<Entry | null>(null);
  const [showCourses, setShowCourses] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const coordinators = useMemo(() => [...new Map(data.entries.map(e => [e.coordinatorUid, e.coordinatorName])).entries()], [data.entries]);
  const person = coordinators.some(([uid]) => uid === who) ? who : ''; // that coordinator may have nobody in the new month
  const entries = data.entries.filter(e => !person || e.coordinatorUid === person);
  const dups = [...data.entries.filter(e => e.duplicate), ...(data.related || [])].sort((a, b) => a.phone.localeCompare(b.phone) || a.createdAt - b.createdAt);
  const waiting = data.entries.filter(e => e.duplicate && !e.dupDecision).length;
  const summary = data.summary || [];
  const download = async () => {
    setDownloading(true);
    try {
      const res: Response = await api(`/api/coord/report?month=${data.month}`);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a'); a.href = url; a.download = `smartlabs-coordinators-${data.month}.csv`; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setError((e as Error).message); }
    finally { setDownloading(false); }
  };
  const listProps = { api, reload, setError, onEdit: setEditing, onMove: setMoving, canChange: () => true, dev: true };

  return (
    <>
      <div className={`${card} p-1 grid grid-cols-2 sm:grid-cols-4 gap-1`}>
        {([['overview', 'Overview', LayoutGrid], ['students', `Students (${data.entries.length})`, Users], ['duplicates', `Duplicates${waiting ? ` (${waiting})` : ''}`, Copy], ['settings', 'Settings', Settings]] as const).map(([k, label, Icon]) => (
          <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`h-11 px-2 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 ${tab === k ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}><Icon size={16} /> {label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Stat icon={Users} label={`Students counted · ${monthLabel(data.month)}`} value={summary.reduce((n, r) => n + r.students, 0)} />
            <Stat icon={Wallet} label="Total paid" value={lkr(summary.reduce((n, r) => n + r.paid, 0))} tone="bg-emerald-50 text-emerald-700" />
            <Stat icon={AlertTriangle} label="Duplicates waiting" value={waiting} tone="bg-amber-50 text-amber-700" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {summary.map(r => (
              <article key={r.email || r.coordinator} className={`${card} p-5 min-w-0`}>
                <div className="flex items-center gap-3">
                  <span aria-hidden className={`h-12 w-12 shrink-0 rounded-full grid place-items-center text-lg font-bold ${colorOf(r.coordinator)}`}>{(r.coordinator[0] || '?').toUpperCase()}</span>
                  <div className="min-w-0 flex-1"><h3 className="font-bold truncate">{r.coordinator}</h3><p className="text-xs text-slate-500 truncate">{r.email}</p></div>
                  <p className="text-right"><span className="block text-3xl font-bold leading-none">{r.students}</span><span className="text-xs text-slate-500">student{r.students === 1 ? '' : 's'}</span></p>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                  {([['Fees', r.fees, ''], ['Paid', r.paid, 'text-emerald-700'], ['Due', r.balance, r.balance ? 'text-amber-700' : '']] as const).map(([l, v, c]) => <div key={l} className="rounded-xl bg-slate-50 p-2.5 min-w-0"><dt className="text-xs text-slate-500">{l}</dt><dd className={`font-bold break-words ${c}`}>{lkr(v)}</dd></div>)}
                </dl>
                {!!r.flagged && <p className="mt-3 text-xs font-semibold text-amber-800 flex items-center gap-1"><AlertTriangle size={13} /> {r.flagged} duplicate{r.flagged === 1 ? '' : 's'} waiting for your decision</p>}
              </article>
            ))}
            {!summary.length && <p className={`${card} p-10 text-center text-slate-500 md:col-span-2`}>No students in {monthLabel(data.month)} yet.</p>}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button disabled={downloading} onClick={download} className={primary}>{downloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />} Download Excel (CSV)</button>
            <button onClick={() => setShowCourses(true)} className={secondary}><BookOpen size={18} /> Courses &amp; batches</button>
          </div>
          <p className={`${card} p-4 text-sm text-slate-600 flex gap-3`}><Mail size={18} className="shrink-0 text-[#2563eb]" /><span>When a month ends, the full list of every coordinator&apos;s students is emailed to <b className="break-all">{REPORT_EMAIL}</b> soon after midnight.</span></p>
        </>
      )}

      {tab === 'students' && (
        <Students entries={entries} {...listProps}>
          <select aria-label="Coordinator" value={person} onChange={e => setWho(e.target.value)} className={`${field} md:!w-44`}>
            <option value="">All coordinators</option>
            {coordinators.map(([uid, name]) => <option key={uid} value={uid}>{name}</option>)}
          </select>
        </Students>
      )}

      {tab === 'duplicates' && (
        <>
          <p className={`${card} p-4 text-sm text-slate-600`}>These contact numbers were entered by more than one coordinator. They count for nobody until you tap <b>Credit</b> on the coordinator who should get them. Coordinators never see this.</p>
          <Students entries={dups} {...listProps} />
        </>
      )}

      {tab === 'settings' && data.settings && <SettingsForm settings={data.settings} api={api} reload={reload} />}

      {editing && <EntryForm data={data} entry={editing} api={api} onClose={() => setEditing(null)} onSaved={async m => { setEditing(null); await goTo(m, `Saved in ${monthLabel(m)}`); }} onAddCourse={() => setShowCourses(true)} />}
      {moving && <MoveDialog data={data} entry={moving} api={api} onClose={() => setMoving(null)} onSaved={async m => { setMoving(null); await goTo(m, `Saved in ${monthLabel(m)}`); }} />}
      {showCourses && <CoursesDialog courses={data.courses} api={api} isDev onClose={() => setShowCourses(false)} reload={reload} />}
    </>
  );
}

function SettingsForm({ settings, api, reload }: { settings: NonNullable<Data['settings']>; api: ApiFn; reload: () => Promise<void> }) {
  const [coords, setCoords] = useState(settings.coordinatorEmails.join('\n'));
  const [mgmt, setMgmt] = useState(settings.managementEmails.join('\n'));
  const [msg, setMsg] = useState('');
  const split = (s: string) => s.split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg('');
    try { await api('/api/coord', { method: 'POST', body: JSON.stringify({ coordinatorEmails: split(coords), managementEmails: split(mgmt) }) }); setMsg('Saved.'); await reload(); }
    catch (err) { setMsg((err as Error).message); }
  };
  return (
    <form onSubmit={save} className={`${card} p-5 sm:p-6 space-y-5 max-w-xl`}>
      <div className="flex items-center gap-2 font-bold"><Settings size={18} /> Settings</div>
      <label className="block text-sm font-semibold">Coordinator emails (one per line)
        <textarea className="mt-1 w-full min-h-[90px] rounded-xl border border-slate-200 p-3 text-base sm:text-sm font-normal" value={coords} onChange={e => setCoords(e.target.value)} />
        <span className="text-xs font-normal text-slate-500">These people can sign in at this link. Each needs a Smart Labs account with that email.</span>
      </label>
      <label className="block text-sm font-semibold">Extra emails for the month-end report (one per line)
        <textarea className="mt-1 w-full min-h-[70px] rounded-xl border border-slate-200 p-3 text-base sm:text-sm font-normal" value={mgmt} onChange={e => setMgmt(e.target.value)} />
        <span className="text-xs font-normal text-slate-500">The report always goes to {REPORT_EMAIL}. Add more people here if needed.</span>
      </label>
      {msg && <p className="text-sm text-slate-600">{msg}</p>}
      <button className={primary}>Save settings</button>
    </form>
  );
}
