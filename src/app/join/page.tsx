'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BookOpen, Check, CheckCircle2, GraduationCap, Laptop, Loader2, Mail, MessageCircle, Phone, Target, User, Users } from 'lucide-react';
import { LEAD_COURSES, TARGETS, readLead, type Exam } from '@/lib/stall-leads';

const EMPTY = { name: '', phone: '', whatsapp: '', email: '', courseId: '', target: '', website: '' };
type Field = keyof typeof EMPTY;
const box = (bad: boolean) => `w-full h-14 rounded-2xl border bg-white pl-12 pr-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 transition ${bad ? 'border-red-400 focus:ring-red-100' : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100'}`;

function Input({ id, label, icon: Icon, value, onChange, error, ...rest }: { id: Field; label: string; icon: typeof User; value: string; onChange: (v: string) => void; error?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'id'>) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-slate-700 mb-1.5">{label}</label>
      <div className="relative">
        <Icon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-500" />
        <input id={id} value={value} onChange={e => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className={box(!!error)} {...rest} />
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">{error}</p>}
    </div>
  );
}

const Step = ({ n, title, note, children }: { n: number; title: string; note?: string; children: React.ReactNode }) => (
  <section className="rounded-3xl bg-white border border-slate-100 shadow-[0_12px_40px_-18px_rgba(37,99,235,0.25)] p-5 sm:p-7">
    <h2 className="flex items-center gap-3 text-lg font-bold text-slate-900 mb-5">
      <span className="h-8 w-8 rounded-full bg-gradient-to-br from-[#2563eb] to-[#4f6bff] text-white text-sm grid place-items-center">{n}</span>
      {title} {note && <span className="text-sm font-normal text-slate-500">{note}</span>}
    </h2>
    {children}
  </section>
);

export default function JoinPage() {
  const [f, setF] = useState(EMPTY);
  const [exam, setExam] = useState<Exam>('IELTS');
  const [error, setError] = useState<{ field: string; error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const key = useRef('');
  const set = (k: Field) => (v: string) => { setF(p => ({ ...p, [k]: v })); if (error?.field === k) setError(null); };
  const err = (k: Field) => (error?.field === k ? error.error : undefined);
  const fail = (e: { field: string; error: string }) => { setError(e); setTimeout(() => { const el = document.getElementById(e.field); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.focus({ preventScroll: true }); }); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = readLead(f);
    if ('error' in check) return fail(check);
    setBusy(true); setError(null);
    key.current ||= crypto.randomUUID();
    try {
      const res = await fetch('/api/stall-leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, key: key.current }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return fail({ field: d.field || 'form', error: d.error || 'Something went wrong. Please try again.' });
      setDone(true); window.scrollTo({ top: 0 });
    } catch { fail({ field: 'form', error: 'No connection. Please check your internet and try again.' }); }
    finally { setBusy(false); }
  };
  const again = () => { key.current = ''; setF(EMPTY); setExam('IELTS'); setDone(false); };

  return (
    <main className="min-h-[100dvh] bg-[#EEF4FF] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative overflow-hidden bg-gradient-to-br from-[#1638b8] via-[#2563eb] to-[#4f6bff] text-white px-5 pt-6 pb-24 lg:p-12 lg:sticky lg:top-0 lg:h-[100dvh] lg:flex lg:flex-col">
        <span aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/10" />
        <span aria-hidden className="absolute -left-20 bottom-0 h-56 w-56 rounded-full bg-[#F9BD04]/20 blur-2xl" />
        <div className="relative mx-auto max-w-xl w-full lg:mx-0">
          <Link href="/" className="inline-block rounded-2xl bg-white px-4 shadow-lg"><Image src="/logo.png" alt="Smart Labs" width={670} height={372} priority className="w-32 lg:w-40 h-auto -my-2" /></Link>
          <h1 className="mt-6 lg:mt-12 text-4xl sm:text-5xl xl:text-6xl font-extrabold leading-[1.05] text-white">Reach your <span className="text-[#FFC93C]">target score</span></h1>
          <p className="mt-3 lg:mt-5 text-base lg:text-lg text-blue-50 max-w-md">Tell us about you in one minute. Our team will contact you about the right IELTS or PTE class.</p>
          <ul className="hidden lg:grid gap-3 mt-10 text-base">
            {([[Users, 'Individual attention and speaking practice'], [Laptop, 'Physical and online classes'], [BookOpen, 'Smart LMS and mock tests']] as const).map(([Icon, t]) => <li key={t} className="flex items-center gap-3"><span className="h-11 w-11 rounded-2xl bg-white/15 grid place-items-center"><Icon size={20} /></span>{t}</li>)}
          </ul>
        </div>
        <Image aria-hidden src="/home/card-courses.webp" alt="" width={560} height={560} className="hidden xl:block absolute -bottom-10 -right-6 w-64 rounded-full opacity-90 [mask-image:radial-gradient(circle,#000_45%,transparent_70%)]" />
        <p className="relative hidden lg:block mt-auto text-sm text-blue-100">Nugegoda · <a className="underline" href="tel:+94774533233">077 453 3233</a> · <a className="underline" href="tel:+94706914652">070 691 4652</a></p>
      </aside>

      <div className="relative -mt-16 lg:mt-0 px-4 sm:px-6 lg:px-12 pb-12 lg:py-12">
        <div className="mx-auto max-w-2xl">
          {done ? (
            <div role="status" className="rounded-3xl bg-white p-8 sm:p-12 text-center shadow-xl">
              <span className="mx-auto h-20 w-20 rounded-full bg-emerald-50 text-emerald-600 grid place-items-center"><CheckCircle2 size={44} /></span>
              <h2 className="mt-5 text-3xl font-extrabold text-slate-900">Thank you, {f.name.trim().split(' ')[0]}!</h2>
              <p className="mt-3 text-slate-600">We saved your details for <b>{LEAD_COURSES.find(c => c.id === f.courseId)?.name}</b>. Our team will contact you soon.</p>
              <div className="mt-8 grid sm:grid-cols-2 gap-3">
                <a href="https://wa.me/94706914652" className="h-14 rounded-2xl bg-emerald-600 text-white font-bold inline-flex items-center justify-center gap-2"><MessageCircle size={18} /> WhatsApp us</a>
                <Link href="/" className="h-14 rounded-2xl border border-slate-200 font-bold text-slate-800 inline-flex items-center justify-center gap-2">Visit our website <ArrowRight size={18} /></Link>
              </div>
              <details className="mt-3">
                <summary className="h-14 rounded-2xl bg-blue-600 text-white font-bold flex items-center justify-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden"><Phone size={18} /> Call us</summary>
                <div className="mt-3 grid sm:grid-cols-2 gap-3">
                  {['077 453 3233', '070 691 4652'].map(n => <a key={n} href={`tel:+94${n.replace(/\s/g, '').slice(1)}`} className="h-14 rounded-2xl border-2 border-blue-200 bg-blue-50 text-blue-700 font-bold inline-flex items-center justify-center gap-2"><Phone size={18} /> {n}</a>)}
                </div>
              </details>
              <button onClick={again} className="mt-5 min-h-11 text-sm font-semibold text-blue-700">Add another student</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              <Step n={1} title="Your details">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2"><Input id="name" label="Full name" icon={User} value={f.name} onChange={set('name')} error={err('name')} autoComplete="name" placeholder="Your name" maxLength={100} /></div>
                  <Input id="phone" label="Contact number" icon={Phone} type="tel" value={f.phone} onChange={set('phone')} error={err('phone')} autoComplete="tel" placeholder="077 123 4567" maxLength={30} />
                  <Input id="whatsapp" label="WhatsApp (if different)" icon={MessageCircle} type="tel" value={f.whatsapp} onChange={set('whatsapp')} error={err('whatsapp')} autoComplete="off" placeholder="Optional" maxLength={30} />
                  <div className="sm:col-span-2"><Input id="email" label="Email" icon={Mail} type="email" value={f.email} onChange={set('email')} error={err('email')} autoComplete="email" placeholder="you@example.com" maxLength={160} /></div>
                </div>
                <input name="website" value={f.website} onChange={e => set('website')(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0" />
              </Step>

              <Step n={2} title="Choose your course">
                <div role="group" aria-label="Exam" className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 mb-4">
                  {(['IELTS', 'PTE'] as Exam[]).map(x => (
                    <button key={x} type="button" aria-pressed={exam === x} onClick={() => { if (x !== exam) { setExam(x); setF(p => ({ ...p, courseId: '', target: '' })); } }} className={`h-12 rounded-xl font-bold inline-flex items-center justify-center gap-2 transition ${exam === x ? 'bg-white text-blue-700 shadow' : 'text-slate-600'}`}><GraduationCap size={18} /> {x}</button>
                  ))}
                </div>
                <div id="courseId" tabIndex={-1} role="radiogroup" aria-label={`${exam} courses`} className="grid sm:grid-cols-2 gap-3 outline-none">
                  {LEAD_COURSES.filter(c => c.exam === exam).map(c => {
                    const on = f.courseId === c.id;
                    return (
                      <label key={c.id} className={`relative cursor-pointer rounded-2xl border-2 p-4 pr-12 transition focus-within:ring-4 focus-within:ring-blue-100 ${on ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-blue-300'}`}>
                        <input type="radio" name="courseId" checked={on} onChange={() => set('courseId')(c.id)} className="sr-only" />
                        {c.popular && <span className="inline-block mb-1.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold px-2 py-0.5">Most popular</span>}
                        <span className="block font-bold text-slate-900">{c.name}</span>
                        <span className="block mt-1 text-sm text-slate-500">{c.detail}</span>
                        <span aria-hidden className={`absolute right-4 top-4 h-6 w-6 rounded-full grid place-items-center ${on ? 'bg-blue-600 text-white' : 'border-2 border-slate-300'}`}>{on && <Check size={15} />}</span>
                      </label>
                    );
                  })}
                </div>
                {err('courseId') && <p role="alert" className="mt-2 text-sm text-red-600">{err('courseId')}</p>}
              </Step>

              {f.courseId && (
                <Step n={3} title={exam === 'IELTS' ? 'Band score you need' : 'PTE score you need'} note="Optional">
                  <div id="target" role="group" aria-label="Target score" className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                    {TARGETS[exam].map(t => <button key={t} type="button" aria-pressed={f.target === t} onClick={() => set('target')(f.target === t ? '' : t)} className={`h-12 rounded-xl border-2 font-bold transition ${f.target === t ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 text-slate-700 hover:border-blue-300'}`}>{t}</button>)}
                  </div>
                  <p className="mt-3 flex items-center gap-2 text-sm text-slate-500"><Target size={16} /> Not sure? Leave it empty.</p>
                </Step>
              )}

              {error?.field === 'form' && <p id="form" tabIndex={-1} role="alert" className="rounded-2xl bg-red-50 text-red-700 px-4 py-3 text-sm">{error.error}</p>}
              <button disabled={busy} className="w-full h-16 rounded-2xl bg-gradient-to-r from-[#1d4ed8] to-[#4f6bff] text-white text-lg font-bold inline-flex items-center justify-center gap-2 shadow-xl shadow-blue-300/60 disabled:opacity-70">{busy ? <Loader2 className="animate-spin" /> : <>Send my details <ArrowRight size={20} /></>}</button>
              <p className="text-center text-xs text-slate-500 px-16 sm:px-4">We use your details only to contact you about our courses. <Link href="/policies#privacy" className="underline">Privacy policy</Link></p>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
