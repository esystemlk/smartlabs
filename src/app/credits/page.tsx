'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { payhereUrls } from '@/lib/payhere';
import { studentCreditBalances, type CreditBalance } from '@/lib/student-credits';
import { AI_CREDIT_PACKAGES, PTE_PLANS, type PtePlan } from '@/lib/pte-plans';
import { MOCK_PACKAGES } from '@/lib/mock-packages';
import { AlertCircle, Check, ChevronLeft, Loader2, Minus, ShieldCheck } from 'lucide-react';

const GROUPS = [
  { id: 'practice', title: 'Practice Unlimited', text: 'Practise every PTE part as much as you like, with AI scoring.' },
  { id: 'all', title: 'All Unlimited', text: 'Everything in Practice Unlimited, plus as many mock tests as you want.' },
] as const;
const mockLine = (p: PtePlan) => p.mocks === 'unlimited' ? 'Unlimited mock tests' : p.mocks ? `${p.mocks} full mock test${p.mocks === 1 ? '' : 's'} of your choice` : 'Mock tests not included';
const dateOf = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

function PlanCard({ plan, offer, busy, onBuy }: { plan: PtePlan; offer: boolean; busy: string | null; onBuy: () => void }) {
  const dark = plan.group === 'all', first = offer && !!plan.firstUsd;
  return (
    <article id={plan.id} className={`flex scroll-mt-24 flex-col rounded-3xl p-6 ${dark ? 'bg-[#14213d] text-white' : first ? 'bg-orange-50 ring-2 ring-orange-500' : 'bg-white ring-1 ring-slate-200'}`}>
      <h3 className="text-xl font-bold">{plan.length}</h3>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="text-5xl font-extrabold tracking-tight">${first ? plan.firstUsd : plan.usd}</span>
        {first && <span className={`text-xl font-semibold line-through ${dark ? 'text-slate-300' : 'text-slate-500'}`}><span className="sr-only">Normal price </span>${plan.usd}</span>}
      </p>
      {first && <p className="mt-2 text-sm font-semibold text-orange-800">First purchase price, one time for new accounts.</p>}
      <ul className={`mb-6 mt-5 space-y-3 text-[15px] ${dark ? 'text-slate-100' : 'text-slate-700'}`}>
        {['Unlimited practice in all PTE parts', 'Unlimited AI scores and feedback', mockLine(plan)].map((line, i) => {
          const off = i === 2 && plan.mocks === 0;
          return <li key={line} className={`flex gap-2.5 ${off ? 'text-slate-500' : ''}`}>{off ? <Minus size={20} className="shrink-0" aria-hidden /> : <Check size={20} className={`shrink-0 ${dark ? 'text-orange-300' : 'text-orange-600'}`} aria-hidden />}{line}</li>;
        })}
      </ul>
      <button onClick={onBuy} disabled={!!busy} aria-label={`Buy ${plan.name}`}
        className={`mt-auto flex min-h-12 w-full items-center justify-center rounded-xl px-4 text-base font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 disabled:opacity-60 ${dark ? 'bg-white text-[#14213d] hover:bg-orange-100' : first ? 'bg-orange-700 text-white hover:bg-orange-800' : 'bg-[#14213d] text-white hover:bg-[#22345c]'}`}>
        {busy === plan.id ? <Loader2 size={20} className="animate-spin" aria-label="Opening payment" /> : `Get ${plan.length}`}
      </button>
    </article>
  );
}

function CreditsInner() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const router = useRouter();
  const payment = useSearchParams().get('payment'); // 'success' | 'cancelled' | null

  const [balances, setBalances] = useState<CreditBalance[]>([]);
  const [offer, setOffer] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [payhereParams, setPayhereParams] = useState<Record<string, string> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => { if (payhereParams) formRef.current?.submit(); }, [payhereParams]);

  const load = useCallback(async () => {
    if (!user || !firestore) return;
    try {
      const { main, additional } = studentCreditBalances((await getDoc(doc(firestore, 'users', user.uid))).data() ?? {});
      setBalances([...main.filter(b => b.id !== 'ielts-mock' || b.paid > 0 || b.unlimited), ...additional]);
      const res = await fetch('/api/pte-plans', { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      if (res.ok) setOffer((await res.json()).firstOffer);
    } catch { /* the page still works; the server decides the real price */ }
  }, [user, firestore]);
  useEffect(() => { void load(); }, [load]);
  // PayHere confirms a few seconds after sending the student back.
  useEffect(() => { if (payment !== 'success') return; const t = setTimeout(load, 6000); return () => clearTimeout(t); }, [payment, load]);

  const buy = async (id: string, path: string, body: object) => {
    if (!user) { router.push('/login?redirect=/credits'); return; }
    setBusy(id); setErr('');
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data.params) { setErr(data.error || 'Could not open the payment page. Please try again.'); return; }
      setPayhereParams(data.params);
    } catch { setErr('No connection. Check your internet and try again.'); }
    finally { setBusy(null); }
  };

  const small = [
    { title: 'AI credits', text: 'One credit scores one answer.', rows: AI_CREDIT_PACKAGES.map(p => ({ id: p.id, label: p.label, usd: p.priceUSD, buy: () => buy(p.id, '/api/universal-credits/create-payment', { packageId: p.id, currency: 'USD' }) })) },
    { title: 'Mock test credits', text: 'One credit starts one mock test.', rows: MOCK_PACKAGES.map(p => ({ id: p.id, label: p.label, usd: p.price, buy: () => buy(p.id, '/api/mock-credits/create-payment', { packageId: p.id }) })) },
  ];

  return (
    <div className="min-h-screen bg-white text-[#14213d]">
      <form ref={formRef} method="post" action={payhereUrls.checkout} className="hidden">
        {payhereParams && Object.entries(payhereParams).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      </form>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-slate-600 hover:text-slate-900"><ChevronLeft size={18} /> Dashboard</Link>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">PTE packages</h1>
        <p className="mt-2 max-w-xl text-slate-600">Use your package on smartlabs.lk, PTE Studio and the mobile app. All prices are in US dollars.</p>

        <div aria-live="polite">
          {payment === 'success' && <p className="mt-5 flex items-start gap-2.5 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-900"><Check size={20} className="shrink-0" /> Thank you. Your package appears below as soon as PayHere confirms the payment, usually within a minute.</p>}
          {payment === 'cancelled' && <p className="mt-5 flex items-start gap-2.5 rounded-2xl bg-amber-50 p-4 font-semibold text-amber-900"><AlertCircle size={20} className="shrink-0" /> The payment was cancelled. You were not charged.</p>}
          {err && <p role="alert" className="mt-5 flex items-start gap-2.5 rounded-2xl bg-red-50 p-4 font-semibold text-red-800"><AlertCircle size={20} className="shrink-0" /> {err}</p>}
        </div>

        {user && balances.length > 0 && (
          <section className="mt-6 rounded-2xl bg-slate-100 p-5" aria-label="Your balance">
            <h2 className="font-bold">Your balance</h2>
            <dl className="mt-2 grid gap-x-8 gap-y-1 sm:grid-cols-2">
              {balances.map(b => <div key={b.id} className="flex flex-wrap justify-between gap-x-4 py-1"><dt className="text-slate-600">{b.label}</dt><dd className="font-bold tabular-nums">{b.unlimited ? `Unlimited${b.expires ? ` until ${dateOf(b.expires)}` : ''}` : b.paid + b.free}</dd></div>)}
            </dl>
          </section>
        )}

        {GROUPS.map(g => (
          <section key={g.id} className="mt-12" aria-labelledby={`group-${g.id}`}>
            <h2 id={`group-${g.id}`} className="text-2xl font-bold tracking-tight">{g.title}</h2>
            <p className="mt-1 text-slate-600">{g.text}</p>
            <div className={`mt-5 grid gap-5 ${g.id === 'all' ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
              {PTE_PLANS.filter(p => p.group === g.id).map(p => <PlanCard key={p.id} plan={p} offer={offer} busy={busy} onBuy={() => buy(p.id, '/api/pte-plans', { planId: p.id })} />)}
            </div>
          </section>
        ))}
        <p className="mt-5 text-sm text-slate-600">Bought early? The new time is added after your current package ends. Packages do not renew by themselves.</p>

        <section className="mt-14 border-t border-slate-200 pt-8" aria-labelledby="try">
          <h2 id="try" className="text-lg font-bold">Only want to test the platform?</h2>
          <p className="mt-1 text-sm text-slate-600">Buy a few credits. They do not expire.</p>
          <div className="mt-4 grid gap-x-10 gap-y-6 md:grid-cols-2">
            {small.map(s => (
              <div key={s.title}>
                <h3 className="font-semibold">{s.title}</h3><p className="text-sm text-slate-600">{s.text}</p>
                <ul className="mt-2 divide-y divide-slate-200">
                  {s.rows.map(r => <li key={r.id} className="flex items-center justify-between gap-3 py-1.5 text-[15px]"><span>{r.label}</span>
                    <button onClick={r.buy} disabled={!!busy} aria-label={`Buy ${r.label} for $${r.usd}`} className="flex min-h-11 min-w-24 items-center justify-center rounded-lg px-3 font-bold text-orange-800 hover:bg-orange-50 disabled:opacity-60">{busy === r.id ? <Loader2 size={18} className="animate-spin" /> : `Buy $${r.usd}`}</button></li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <p className="mt-10 flex items-center gap-2 text-sm text-slate-600"><ShieldCheck size={18} className="text-emerald-700" /> You pay on PayHere&apos;s secure page.</p>
        {!isUserLoading && !user && <p className="mt-2 text-sm text-slate-600"><Link href="/login?redirect=/credits" className="font-bold text-orange-800 underline">Sign in</Link> to buy a package.</p>}
      </div>
    </div>
  );
}

export default function CreditsPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-orange-600" /></div>}>
      <CreditsInner />
    </Suspense>
  );
}
