'use client';

import { useEffect, useRef, useState } from 'react';
import { payhereConfig, payhereUrls } from '@/lib/payhere';

/**
 * PTE Studio sends students through here on the way to PayHere, because PayHere only accepts
 * checkouts that come from an approved website address. The signed checkout fields arrive after the
 * "#", which browsers never send to a server. PayHere rejects them if anything was changed.
 */
export default function PayPage() {
  const [fields, setFields] = useState<Record<string, string> | null>(null);
  const [bad, setBad] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const data = Object.fromEntries(new URLSearchParams(window.location.hash.slice(1)));
    if (data.hash && data.order_id && data.merchant_id === payhereConfig.merchant_id) setFields(data);
    else setBad(true);
  }, []);
  useEffect(() => { if (fields) form.current?.submit(); }, [fields]);
  return (
    <main className="fixed inset-0 z-[10000] flex flex-col items-center justify-center gap-3 bg-white p-6 text-center text-[#19254d]">
      <form ref={form} method="post" action={payhereUrls.checkout} className="hidden">{fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</form>
      <h1 className="text-2xl font-bold">{bad ? 'This payment link does not work' : 'Opening the payment page…'}</h1>
      <p className="text-slate-600">{bad ? 'You were not charged. Please go back and choose your package again.' : 'You are going to PayHere. This takes a moment.'}</p>
      {bad && <a className="mt-2 font-bold underline" href="https://pte.smartlabs.lk/credits">Back to PTE Studio</a>}
    </main>
  );
}
