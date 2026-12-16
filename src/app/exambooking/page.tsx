'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, FileUp, Loader2, Lock, MessageCircle, ShieldCheck, X } from 'lucide-react';
import { COUNTRIES, FIELDS, GENDERS, LANGUAGES, LEVELS, PURPOSES, SITUATIONS, expiresSoon, longDate, readBooking, type BookingField, type BookingInput } from '@/lib/exam-booking';

const EMPTY = { ...Object.fromEntries(FIELDS.map(k => [k, ''])), countryOfBirth: 'Sri Lanka', citizenship: 'Sri Lanka', issuingCountry: 'Sri Lanka', country: 'Sri Lanka', website: '' } as BookingInput & { website: string };
const MAX_PICK = 10 * 1024 * 1024; // what the student may choose
const MAX_SEND = 4 * 1024 * 1024; // what we upload: Vercel refuses requests over 4.5 MB
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const ctl = (bad: boolean) => `w-full h-12 rounded-xl border bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 transition ${bad ? 'border-red-400 focus:ring-red-100' : 'border-slate-200 focus:border-red-500 focus:ring-red-100'}`;

/** Phone photos are often 5–12 MB: shrink to a sharp 2400 px JPEG so the upload fits. */
async function shrink(file: File): Promise<Blob> {
  if (file.type === 'application/pdf' || file.size <= 3 * 1024 * 1024) return file;
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('shrink'))), 'image/jpeg', 0.85));
}

/** `group`: the control is a radio group or file box with its own label, so the title must not be a <label>. */
function Field({ id, label, hint, error, group, children }: { id: string; label: string; hint?: React.ReactNode; error?: string; group?: boolean; children: React.ReactNode }) {
  const Title = group ? 'p' : 'label';
  return (
    <div>
      <Title {...(group ? {} : { htmlFor: id })} className="block text-sm font-semibold text-slate-800 mb-1.5">{label} <span className="text-red-600" aria-hidden>*</span></Title>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">{error}</p>}
    </div>
  );
}

const Section = ({ n, title, children }: { n: string; title: string; children: React.ReactNode }) => (
  <section className="rounded-3xl bg-white border border-red-100 shadow-[0_14px_40px_-20px_rgba(212,17,42,0.35)] p-5 sm:p-7">
    <h2 className="flex items-center gap-3 text-lg font-extrabold text-slate-900 mb-5">
      <span className="h-9 px-3 rounded-full bg-gradient-to-br from-[#ff3b4e] to-[#c00d24] text-white text-sm grid place-items-center">{n}</span>{title}
    </h2>
    <div className="grid sm:grid-cols-2 gap-4">{children}</div>
  </section>
);

export default function ExamBookingPage() {
  const [f, setF] = useState(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [other, setOther] = useState<Partial<Record<BookingField, boolean>>>({});
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<{ field: string; error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const key = useRef('');

  const set = (k: keyof typeof EMPTY) => (v: string) => { setF(p => ({ ...p, [k]: v })); if (error?.field === k) setError(null); };
  const err = (k: string) => (error?.field === k ? error.error : undefined);
  const aria = (k: string) => ({ id: k, 'aria-invalid': !!err(k), 'aria-describedby': err(k) ? `${k}-error` : undefined });
  const fail = (e: { field: string; error: string }) => { setError(e); setTimeout(() => { const el = document.getElementById(e.field); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.focus({ preventScroll: true }); }); };

  const text = (k: BookingField, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: React.ReactNode) => (
    <Field id={k} label={label} hint={hint} error={err(k)}><input {...aria(k)} value={f[k]} onChange={e => set(k)(e.target.value)} maxLength={120} className={ctl(!!err(k))} {...extra} /></Field>
  );
  const country = (k: BookingField, label: string) => text(k, label, { list: 'countries', autoComplete: 'off' });
  const date = (k: BookingField, label: string, hint: string) => text(k, label, { type: 'date' }, f[k] ? <b className="text-slate-700">{longDate(f[k])}</b> : hint);
  const choice = (k: BookingField, label: string, options: string[]) => (
    <Field id={k} label={label} error={err(k)}>
      <select {...aria(k)} value={other[k] ? '__other' : f[k]} onChange={e => { const v = e.target.value; setOther(p => ({ ...p, [k]: v === '__other' })); set(k)(v === '__other' ? '' : v); }} className={ctl(!!err(k))}>
        <option value="">Choose…</option>{options.map(o => <option key={o}>{o}</option>)}<option value="__other">Other (type below)</option>
      </select>
      {other[k] && <input aria-label={`${label} (other)`} value={f[k]} onChange={e => set(k)(e.target.value)} maxLength={120} placeholder="Please type your answer" className={`${ctl(!!err(k))} mt-2`} />}
    </Field>
  );
  const radios = (k: BookingField, label: string, options: readonly string[]) => (
    <Field id={k} label={label} error={err(k)} group>
      <div id={k} tabIndex={-1} role="radiogroup" aria-label={label} className="flex gap-2 outline-none">
        {options.map(o => (
          <label key={o} className={`flex-1 h-12 rounded-xl border-2 font-semibold grid place-items-center cursor-pointer transition focus-within:ring-4 focus-within:ring-red-100 ${f[k] === o ? 'border-red-600 bg-red-50 text-red-700' : 'border-slate-200 text-slate-700 hover:border-red-300'}`}>
            <input type="radio" name={k} aria-label={o} checked={f[k] === o} onChange={() => set(k)(o)} className="sr-only" />{o}
          </label>
        ))}
      </div>
    </Field>
  );

  const pick = (picked: File | undefined) => {
    if (error?.field === 'passport') setError(null);
    if (!picked) return;
    if (!TYPES.includes(picked.type)) return fail({ field: 'passport', error: 'Please choose a JPG, PNG, WebP or PDF file.' });
    if (picked.size > MAX_PICK) return fail({ field: 'passport', error: 'This file is over 10 MB. Please choose a smaller photo.' });
    setFile(picked);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return fail({ field: 'passport', error: 'Please add a clear photo of your passport bio-data page.' });
    const check = readBooking(f);
    if ('error' in check) return fail(check);
    if (!agree) return fail({ field: 'agree', error: 'Please tick the box to confirm your details.' });
    setBusy(true); setError(null);
    try {
      const blob = await shrink(file).catch(() => file);
      if (blob.size > MAX_SEND) return fail({ field: 'passport', error: 'This file is too large to send (over 4 MB). Please send a photo instead of a PDF, or a smaller PDF.' });
      key.current ||= crypto.randomUUID();
      const body = new FormData();
      body.append('data', JSON.stringify({ ...f, key: key.current }));
      body.append('passport', blob, blob === file ? file.name : 'passport.jpg');
      const res = await fetch('/api/exam-booking', { method: 'POST', body });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return fail({ field: d.field || 'form', error: d.error || 'Something went wrong. Please try again.' });
      setDone(true); window.scrollTo({ top: 0 });
    } catch { fail({ field: 'form', error: 'No connection. Please check your internet and try again.' }); }
    finally { setBusy(false); }
  };

  const summary: [string, string][] = [
    ['Name', `${f.givenName} ${f.surname}`], ['Gender', f.gender], ['Date of birth', longDate(f.dob)], ['Place of birth', `${f.placeOfBirth}, ${f.countryOfBirth}`],
    ['Citizenship', f.citizenship], ['Passport number', f.passportNumber.replace(/\s/g, '').toUpperCase()], ['Issued by', f.issuingCountry], ['Passport expiry', longDate(f.passportExpiry)],
    ['Contact number', f.phone], ['Address', `${f.street}, ${f.city}, ${f.country}`], ['Preferred language', f.language], ['Going to', f.destination],
    ['Current situation', f.situation], ['Reason for the exam', f.purpose], ['Education level', f.educationLevel], ['Field of study', f.fieldOfStudy],
  ];

  return (
    <main className="min-h-[100dvh] bg-gradient-to-b from-white via-[#fff5f6] to-[#fff8e1]">
      <header className="relative overflow-hidden">
        <span aria-hidden className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gradient-to-br from-[#ffe36b] to-[#ffb800] opacity-80" />
        <span aria-hidden className="absolute -left-24 top-40 h-64 w-64 rounded-full bg-[#ff3b4e]/10 blur-2xl" />
        <div className="relative mx-auto max-w-3xl px-4 sm:px-6 pt-6 pb-8">
          <Link href="/" className="inline-block"><Image src="/logo.png" alt="Smart Labs" width={670} height={372} priority className="w-32 sm:w-36 h-auto -my-2" /></Link>
          <p className="mt-10 inline-flex rounded-full bg-[#d4112a] text-white text-xs font-bold tracking-[0.2em] px-4 py-1.5">PTE ACADEMIC</p>
          <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold leading-tight text-slate-900">Exam booking <span className="text-[#d4112a]">details</span></h1>
          {!done && (
            <div className="mt-4 space-y-2 text-slate-700 text-base sm:text-lg max-w-2xl">
              <p>Hi Dear Student,</p>
              <p>If you would like us to create your Pearson PTE account and book your PTE Academic examination, please provide the following details.</p>
              <p className="font-semibold text-slate-900">Please make sure all information is accurate and matches your passport.</p>
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 sm:px-6 pb-14">
        {done ? (
          <div role="status" className="rounded-3xl bg-white p-6 sm:p-10 shadow-xl border border-red-100">
            <span className="mx-auto h-20 w-20 rounded-full bg-emerald-50 text-emerald-600 grid place-items-center"><CheckCircle2 size={44} /></span>
            <h2 className="mt-5 text-3xl font-extrabold text-slate-900 text-center">Thank you, {f.givenName.split(' ')[0]}!</h2>
            <p className="mt-3 text-slate-600 text-center">We received your details. We will message you on WhatsApp to verify your examination details and get your approval <b>before</b> we confirm the booking.</p>
            <dl className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-3 rounded-2xl bg-slate-50 p-5 text-sm">
              {summary.map(([k, v]) => <div key={k}><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-slate-900 break-words">{v}</dd></div>)}
            </dl>
            <p className="mt-4 text-sm text-slate-600">Something wrong? Tell us on WhatsApp straight away so we can fix it before booking.</p>
            <a href="https://wa.me/94706914652" className="mt-5 h-14 rounded-2xl bg-emerald-600 text-white font-bold flex items-center justify-center gap-2"><MessageCircle size={18} /> WhatsApp 070 691 4652</a>
            <p className="mt-6 text-sm text-slate-600 text-center">Thank you!<br /><b>SmartLabs (Pvt) Ltd</b></p>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5">
            <datalist id="countries">{COUNTRIES.map(c => <option key={c} value={c} />)}</datalist>
            <input name="website" value={f.website} onChange={e => set('website')(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0" />

            <Section n="01" title="Passport details">
              <div className="sm:col-span-2">
                <Field id="passport" label="Clear photo of the first page of your passport (bio-data page)" error={err('passport')} group>
                  {file ? (
                    <div className="flex items-center gap-3 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-3">
                      <FileUp className="text-emerald-600 shrink-0" />
                      <span className="flex-1 min-w-0 truncate font-semibold text-slate-800">{file.name}</span>
                      <button type="button" onClick={() => setFile(null)} aria-label="Remove passport file" className="h-10 w-10 rounded-lg grid place-items-center text-slate-600 hover:bg-white"><X size={18} /></button>
                    </div>
                  ) : (
                    <label id="passport" tabIndex={-1} className={`flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer outline-none transition focus-within:ring-4 focus-within:ring-red-100 ${err('passport') ? 'border-red-400 bg-red-50' : 'border-red-200 bg-[#fff8f8] hover:border-red-400'}`}>
                      <FileUp className="text-[#d4112a]" size={30} />
                      <span className="font-bold text-slate-900">Tap to add your passport photo</span>
                      <span className="text-xs text-slate-500">JPG, PNG, WebP or PDF · up to 10 MB · the whole page, not cropped</span>
                      <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} className="sr-only" />
                    </label>
                  )}
                </Field>
              </div>
              {text('givenName', 'Full name – Given name', { autoComplete: 'given-name' }, 'Exactly as in your passport')}
              {text('surname', 'Full name – Surname', { autoComplete: 'family-name' }, 'Exactly as in your passport')}
              {radios('gender', 'Gender', GENDERS)}
              {date('dob', 'Date of birth', 'As shown in your passport')}
              {text('placeOfBirth', 'Place of birth', {}, 'City or town shown in your passport')}
              {country('countryOfBirth', 'Country of birth')}
              {country('citizenship', 'Country of citizenship / nationality')}
              {text('passportNumber', 'Passport number', { autoComplete: 'off', autoCapitalize: 'characters', spellCheck: false }, 'Letters and numbers exactly as printed, including any zeros')}
              {country('issuingCountry', 'Passport issuing country')}
              {date('passportExpiry', 'Passport validity / expiry date', 'As shown in your passport')}
              {expiresSoon(f.passportExpiry) && f.passportExpiry > new Date().toISOString().slice(0, 10) && (
                <p className="sm:col-span-2 flex gap-2 rounded-xl bg-amber-50 text-amber-900 p-3 text-sm"><AlertTriangle size={18} className="shrink-0" /> Your passport expires within 6 months. You can still send the form, but please check with us that it is valid on your exam day.</p>
              )}
            </Section>

            <Section n="02" title="Personal information">
              {text('phone', 'Contact number', { type: 'tel', autoComplete: 'tel', placeholder: '+94 77 123 4567' }, 'A WhatsApp number is best: we send booking updates there')}
              {radios('language', 'Preferred language', LANGUAGES)}
              <div className="sm:col-span-2">{text('street', 'Current residential address – Street address', { autoComplete: 'street-address', placeholder: 'House / building number and street' })}</div>
              {text('city', 'City / Town', { autoComplete: 'address-level2' })}
              {country('country', 'Country')}
            </Section>

            <Section n="03" title="Study & visa information">
              {country('destination', 'Which country are you planning to go to?')}
              {choice('situation', 'What is your current situation?', SITUATIONS)}
              {choice('purpose', 'Why are you taking the PTE Academic examination?', PURPOSES)}
              {choice('educationLevel', 'Which education level are you applying for?', LEVELS)}
              <div className="sm:col-span-2">{text('fieldOfStudy', 'Which field are you planning to study?', { placeholder: 'For example Nursing, Business Management, IT, Engineering' })}</div>
            </Section>

            <section className="rounded-3xl bg-[#2a0509] text-white p-5 sm:p-7">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#ffd23f]"><ShieldCheck size={22} /> Important notice</h2>
              <ul className="mt-3 space-y-1.5 text-sm text-red-50 list-disc pl-5">
                <li>Please double-check all the information before sending it.</li>
                <li>Your passport details must be accurate and valid.</li>
                <li>Please send a clear passport photo so we can enter your details correctly.</li>
                <li>We will use the information provided to create your Pearson account and proceed with the examination booking.</li>
                <li>Before confirming the booking, we will ask you to verify the examination details and give your approval.</li>
              </ul>
              <p className="mt-3 text-sm text-red-100"><b>Please note:</b> The student is responsible for providing accurate personal information. SmartLabs will proceed with the booking based on the details and confirmation provided by the student.</p>
              <label id="agree" tabIndex={-1} className={`mt-5 flex gap-3 rounded-2xl bg-white text-slate-800 p-4 cursor-pointer outline-none ${err('agree') ? 'ring-4 ring-red-400' : ''}`}>
                <input type="checkbox" checked={agree} onChange={e => { setAgree(e.target.checked); if (error?.field === 'agree') setError(null); }} className="mt-1 h-5 w-5 shrink-0 accent-[#d4112a]" />
                <span className="text-sm">I confirm that all the details provided above are accurate, complete, and match my passport, and I authorize SmartLabs (Pvt) Ltd to use this information to create my Pearson PTE account and proceed with booking. <span className="text-red-600">*</span></span>
              </label>
              {err('agree') && <p role="alert" className="mt-2 text-sm text-[#ffd23f]">{err('agree')}</p>}
            </section>

            {error?.field === 'form' && <p id="form" tabIndex={-1} role="alert" className="rounded-2xl bg-red-50 text-red-700 px-4 py-3 text-sm">{error.error}</p>}
            <button disabled={busy} className="w-full h-16 rounded-2xl bg-gradient-to-r from-[#c00d24] to-[#ff3b4e] text-white text-lg font-bold inline-flex items-center justify-center gap-2 shadow-xl shadow-red-200 disabled:opacity-70">{busy ? <><Loader2 className="animate-spin" /> Sending securely…</> : <>Send my booking details <ArrowRight size={20} /></>}</button>
            <p className="flex items-start gap-2 text-xs text-slate-600"><Lock size={14} className="shrink-0 mt-0.5" /> Your passport photo is stored privately and only SmartLabs staff can see it. Send these details only through this page or directly to us on WhatsApp. <b>Do not share your passport details in a public group.</b></p>
          </form>
        )}
      </div>
    </main>
  );
}
