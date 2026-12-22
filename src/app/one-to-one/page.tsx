'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Video, MapPin, Clock, CalendarCheck, ShieldCheck, Landmark, CreditCard, AlertTriangle, Upload } from 'lucide-react';
import { useUser } from '@/firebase';
import { payhereUrls } from '@/lib/payhere';
import { otoApi, fmtDate, CancellationPolicy, receiptDataUrl } from '@/components/one-to-one/shared';
import { fmtTime, lkr, priceFor, HOUR_OPTIONS, BANK_HOLD_MIN, BAN_DAYS, STRIKES_PER_DAY, type OtoLecturer, type OtoMode } from '@/lib/one-to-one';

type Day = { date: string; starts: number[] };
type Hold = { bookingId: string; endsAt: number; bankDetails: string; price: number; reference: string };

export default function OneToOnePage() {
  const { user } = useUser();
  const router = useRouter();
  const [lecturers, setLecturers] = useState<OtoLecturer[] | null>(null);
  const [cfg, setCfg] = useState({ cooldownMin: 15, holdMin: 15, bank: false });
  const [method, setMethod] = useState<'bank' | 'card'>('bank');
  const [hold, setHold] = useState<Hold | null>(null);
  const [left, setLeft] = useState(0); // seconds left on the bank hold
  const [receipt, setReceipt] = useState('');
  const [sending, setSending] = useState(false);
  const [rev, setRev] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [pick, setPick] = useState<{ lecturer: OtoLecturer; mode: OtoMode; hours: number } | null>(null);
  const [days, setDays] = useState<Day[] | null>(null);
  const [date, setDate] = useState('');
  const [start, setStart] = useState<number | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState(''); // booking errors; kept while the times reload
  const [slotError, setSlotError] = useState('');
  const [payment, setPayment] = useState<Record<string, string> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    otoApi<{ lecturers: OtoLecturer[]; settings: { cooldownMin: number; holdMin: number; bank: boolean } }>(null, 'lecturers')
      .then(d => {
        setLecturers(d.lecturers); setCfg(d.settings);
        // Share link /one-to-one?lecturer=<id> opens that lecturer's booking straight away.
        const want = new URLSearchParams(window.location.search).get('lecturer');
        const l = want && d.lecturers.find(x => x.id === want);
        if (l) choose(l);
      })
      .catch(e => setLoadError(e.message));
  }, []);
  useEffect(() => { if (payment && formRef.current) formRef.current.submit(); }, [payment]);

  // Bank hold countdown; when it reaches 0 the slot is released for others.
  useEffect(() => {
    if (!hold) return;
    const tick = () => {
      const s = Math.max(0, Math.round((hold.endsAt - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) { setHold(null); setReceipt(''); setStart(null); setRev(r => r + 1); setError('Your 5 minutes ran out, so the slot was released. Please choose a slot again.'); }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [hold]);

  // Reload open times whenever lecturer / length changes.
  useEffect(() => {
    if (!pick) return;
    let live = true; // ignore a slow reply for an earlier choice
    setDays(null); setStart(null); setSlotError('');
    otoApi<{ days: Day[] }>(null, `slots?lecturer=${pick.lecturer.id}&hours=${pick.hours}`)
      .then(d => { if (!live) return; setDays(d.days); setDate(cur => d.days.some(x => x.date === cur) ? cur : d.days[0]?.date ?? ''); })
      .catch(e => { if (live) setSlotError(e.message); });
    return () => { live = false; };
  }, [pick?.lecturer.id, pick?.hours, rev]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (l: OtoLecturer) => {
    if (hold) return; // finish or cancel the bank hold first
    setError('');
    setPick({ lecturer: l, mode: l.modes[0], hours: 1 });
    window.history.replaceState(null, '', `/one-to-one?lecturer=${encodeURIComponent(l.id)}`);
    setTimeout(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const book = async () => {
    if (!pick || start === null) return;
    if (!user) { router.push(`/login?redirect=${encodeURIComponent(`/one-to-one?lecturer=${pick.lecturer.id}`)}`); return; }
    setPaying(true); setError('');
    try {
      const bank = cfg.bank && method === 'bank';
      const r = await otoApi<{ params: Record<string, string> } & Hold & { holdUntil: number; now: number }>(user, 'book', { lecturerId: pick.lecturer.id, mode: pick.mode, hours: pick.hours, date, startMin: start, agreed, method: bank ? 'bank' : 'card' });
      if (bank) {
        setHold({ bookingId: r.bookingId, endsAt: Date.now() + (r.holdUntil - r.now), bankDetails: r.bankDetails, price: r.price, reference: r.reference });
        setPaying(false);
      } else setPayment(r.params);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
      setPaying(false);
      setRev(r => r + 1); // the slot may have just been taken
    }
  };

  const sendReceipt = async () => {
    if (!hold || !receipt) return;
    setSending(true); setError('');
    try {
      await otoApi(user, 'my', { action: 'receipt', bookingId: hold.bookingId, file: receipt });
      router.push('/one-to-one/my-bookings?receipt=sent');
    } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.'); setSending(false); }
  };
  const giveUp = async () => {
    if (!hold) return;
    await otoApi(user, 'my', { action: 'release', bookingId: hold.bookingId }).catch(() => {});
    setHold(null); setReceipt(''); setStart(null); setRev(r => r + 1);
  };

  const rate = pick ? priceFor(pick.lecturer, pick.mode) : 0;
  const bankOn = cfg.bank && method === 'bank';
  const dayStarts = days?.find(d => d.date === date)?.starts ?? [];

  return (
    <main className="min-h-screen bg-slate-50 px-4 pb-20 pt-28 text-slate-900">
      <form ref={formRef} method="post" action={payhereUrls.checkout} className="hidden">
        {Object.entries(payment ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      </form>

      <div className="mx-auto max-w-6xl space-y-10">
        <section className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">SmartLabs private coaching</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight md:text-5xl">One-to-One Sessions</h1>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">Book a private 1, 2 or 3 hour session with a SmartLabs lecturer — online on Zoom or in person. Pick your lecturer, choose an open time and pay securely.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/one-to-one/my-bookings" className="inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2 text-sm font-bold"><CalendarCheck size={16} />My bookings</Link>
          </div>
        </section>

        <section aria-labelledby="oto-lecturers">
          <h2 id="oto-lecturers" className="mb-4 text-xl font-black">Our lecturers</h2>
          {loadError && <p className="text-rose-700">{loadError}</p>}
          {!lecturers && !loadError && <Loader2 className="mx-auto h-6 w-6 animate-spin" />}
          {lecturers?.length === 0 && <p className="rounded-2xl border bg-white p-6 text-center text-slate-600">Lecturers will be listed here soon.</p>}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {lecturers?.map(l => (
              <article key={l.id} className={`flex flex-col overflow-hidden rounded-2xl border bg-white ${pick?.lecturer.id === l.id ? 'ring-2 ring-primary' : ''}`}>
                {l.photoUrl ? <img src={l.photoUrl} alt={`Photo of ${l.name}`} className="aspect-[4/3] w-full object-cover" /> : <div className="aspect-[4/3] w-full bg-slate-200" />}
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-black">{l.name}</h3>
                  {l.title && <p className="text-sm font-semibold text-primary">{l.title}</p>}
                  {l.subjects.length > 0 && <p className="mt-2 flex flex-wrap gap-1">{l.subjects.map(s => <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{s}</span>)}</p>}
                  {l.bio && <p className="mt-3 line-clamp-4 text-sm text-slate-600">{l.bio}</p>}
                  <dl className="mt-4 space-y-1 text-sm">
                    {l.modes.includes('online') && <div className="flex justify-between"><dt><Video size={14} className="mr-1 inline" />Online (Zoom)</dt><dd className="font-bold">{lkr(l.priceOnline ?? 0)} / hour</dd></div>}
                    {l.modes.includes('physical') && <div className="flex justify-between"><dt><MapPin size={14} className="mr-1 inline" />Physical class</dt><dd className="font-bold">{lkr(l.pricePhysical ?? 0)} / hour</dd></div>}
                  </dl>
                  <button className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90" onClick={() => choose(l)}>
                    Book with {l.name.split(' ')[0]}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {pick && (
          <section ref={panelRef} aria-labelledby="oto-book" className="scroll-mt-28 rounded-3xl border bg-white p-5 md:p-8">
            <h2 id="oto-book" className="text-2xl font-black">Book with {pick.lecturer.name}</h2>
            <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
              <div className={`space-y-6 ${hold ? 'pointer-events-none opacity-60' : ''}`} aria-disabled={!!hold}>
                {pick.lecturer.modes.length > 1 && (
                  <fieldset><legend className="mb-2 text-sm font-bold">1. Session type</legend>
                    <div className="flex flex-wrap gap-2">
                      {pick.lecturer.modes.map(m => (
                        <button key={m} aria-pressed={pick.mode === m} onClick={() => setPick({ ...pick, mode: m })}
                          className={`rounded-xl border px-4 py-2 text-sm font-semibold ${pick.mode === m ? 'border-primary bg-primary text-primary-foreground' : 'bg-white'}`}>
                          {m === 'online' ? 'Online (Zoom)' : 'Physical class'} · {lkr(priceFor(pick.lecturer, m))}/h
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
                <fieldset><legend className="mb-2 text-sm font-bold">{pick.lecturer.modes.length > 1 ? '2' : '1'}. How many hours?</legend>
                  <div className="flex gap-2">
                    {HOUR_OPTIONS.map(h => (
                      <button key={h} aria-pressed={pick.hours === h} onClick={() => { setError(''); setPick({ ...pick, hours: h }); }}
                        className={`rounded-xl border px-5 py-2 text-sm font-semibold ${pick.hours === h ? 'border-primary bg-primary text-primary-foreground' : 'bg-white'}`}>
                        {h} hour{h > 1 ? 's' : ''}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <fieldset><legend className="mb-2 text-sm font-bold">Choose a date</legend>
                  {slotError ? <p role="alert" className="text-sm text-rose-700">{slotError} <button className="font-bold underline" onClick={() => setRev(r => r + 1)}>Try again</button></p>
                    : !days ? <Loader2 className="h-5 w-5 animate-spin" /> : days.length === 0
                    ? <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600">No open {pick.hours}-hour times right now. Try a shorter session or check back soon.</p>
                    : <div className="flex gap-2 overflow-x-auto pb-2">
                        {days.map(d => (
                          <button key={d.date} aria-pressed={date === d.date} onClick={() => { setDate(d.date); setStart(null); }}
                            className={`shrink-0 rounded-xl border px-4 py-2 text-center text-sm ${date === d.date ? 'border-primary bg-primary text-primary-foreground' : 'bg-white'}`}>
                            <span className="block font-bold">{fmtDate(d.date, { weekday: 'short' })}</span>{fmtDate(d.date, { day: 'numeric', month: 'short' })}
                          </button>
                        ))}
                      </div>}
                </fieldset>
                {days && days.length > 0 && (
                  <fieldset><legend className="mb-1 text-sm font-bold">Choose a start time <span className="font-normal text-slate-500">(Sri Lanka time)</span></legend>
                    <p className="mb-2 text-xs text-slate-500">A {cfg.cooldownMin}-minute break is kept between sessions, so times right after another booking are not shown.</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {dayStarts.map(s => (
                        <button key={s} aria-pressed={start === s} onClick={() => { setError(''); setStart(s); }}
                          className={`rounded-xl border px-2 py-2 text-sm font-semibold ${start === s ? 'border-primary bg-primary text-primary-foreground' : 'bg-white hover:border-primary'}`}>
                          {fmtTime(s)}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>

              <aside className="space-y-4 rounded-2xl bg-slate-50 p-5">
                <h3 className="font-black">Your booking</h3>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between"><dt>Lecturer</dt><dd className="font-semibold">{pick.lecturer.name}</dd></div>
                  <div className="flex justify-between"><dt>Type</dt><dd className="font-semibold">{pick.mode === 'online' ? 'Online (Zoom)' : 'Physical class'}</dd></div>
                  <div className="flex justify-between"><dt>When</dt><dd className="text-right font-semibold">{start !== null ? <>{fmtDate(date)}<br />{fmtTime(start)} – {fmtTime(start + pick.hours * 60)}</> : '—'}</dd></div>
                  <div className="flex justify-between"><dt>Rate</dt><dd>{lkr(rate)} × {pick.hours} h</dd></div>
                  <div className="flex justify-between border-t pt-2 text-base"><dt className="font-bold">Total</dt><dd className="font-black">{lkr(rate * pick.hours)}</dd></div>
                </dl>
                <p className="flex gap-2 text-xs text-slate-600"><Clock size={14} className="shrink-0" />{pick.mode === 'online' ? 'Your Zoom link appears in My bookings 30 minutes before the session.' : 'The class address appears in My bookings 30 minutes before the session.'}</p>
                {cfg.bank && !hold && (
                  <fieldset><legend className="mb-2 text-sm font-bold">Payment method</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {([['bank', 'Bank transfer', Landmark], ['card', 'Card (PayHere)', CreditCard]] as const).map(([m, label, Icon]) => (
                        <button key={m} type="button" aria-pressed={method === m} onClick={() => setMethod(m)}
                          className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold ${method === m ? 'border-primary bg-primary text-primary-foreground' : 'bg-white'}`}>
                          <Icon size={14} />{label}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
                {bankOn && start !== null && !hold && (
                  <p role="alert" className="flex gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-700">
                    <AlertTriangle size={18} className="shrink-0" />
                    <span>After you reserve, you have only {BANK_HOLD_MIN} minutes to transfer the money and upload your receipt. If the time runs out, the slot is released. If this happens {STRIKES_PER_DAY} times in one day, you cannot book for {BAN_DAYS} days.</span>
                  </p>
                )}
                {hold && (
                  <div className="space-y-3 rounded-xl border-2 border-rose-300 bg-white p-4">
                    <p className={`text-center text-3xl font-black tabular-nums ${left <= 60 ? 'text-rose-600' : 'text-slate-900'}`} aria-live="polite">
                      {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
                    </p>
                    <p className="text-center text-xs font-semibold text-rose-700">Transfer {lkr(hold.price)} and upload the receipt before the timer ends.</p>
                    <div className="rounded-lg bg-slate-50 p-3 text-sm">
                      <p className="mb-1 font-bold">Bank details</p>
                      <p className="whitespace-pre-wrap">{hold.bankDetails}</p>
                      <p className="mt-2">Amount: <strong>{lkr(hold.price)}</strong></p>
                      <p>Reference: <strong>write your name</strong> in the transfer note <span className="text-xs text-slate-500">(booking code {hold.reference})</span></p>
                    </div>
                    <label className="block text-sm font-semibold">Upload receipt (photo, screenshot or PDF)
                      <input type="file" accept="image/*,application/pdf" className="mt-1 block w-full text-sm"
                        onChange={async e => { const f = e.target.files?.[0]; if (!f) return; setError(''); try { setReceipt(await receiptDataUrl(f)); } catch (x) { setReceipt(''); setError(x instanceof Error ? x.message : 'Could not read the file.'); } }} />
                    </label>
                    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
                    <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
                      disabled={!receipt || sending} onClick={() => void sendReceipt()}>
                      {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload size={16} />}Send receipt for checking
                    </button>
                    <button className="w-full text-xs font-semibold text-slate-500 underline" disabled={sending} onClick={() => void giveUp()}>Cancel this hold (counts as a missed hold)</button>
                  </div>
                )}
                {!hold && <>
                <CancellationPolicy compact />
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
                  <span>I have read and agree to the cancellation &amp; refund policy.</span>
                </label>
                {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
                <button className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
                  disabled={start === null || !agreed || paying || rate <= 0} onClick={() => void book()}>
                  {paying ? (bankOn ? 'Reserving…' : 'Opening secure checkout…') : !user ? 'Sign in to book' : bankOn ? `Reserve and pay ${lkr(rate * pick.hours)} by bank` : `Pay ${lkr(rate * pick.hours)}`}
                </button>
                <p className="flex items-center justify-center gap-1 text-xs text-slate-500"><ShieldCheck size={14} />{bankOn ? `Your slot is held for ${BANK_HOLD_MIN} minutes while you transfer and upload the receipt. SmartLabs checks it and emails you.` : `Secure payment through PayHere. Your slot is held for ${cfg.holdMin} minutes while you pay.`}</p>
                </>}
              </aside>
            </div>
          </section>
        )}

        <CancellationPolicy />
      </div>
    </main>
  );
}
