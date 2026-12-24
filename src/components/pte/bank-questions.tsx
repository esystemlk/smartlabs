'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { useUser } from '@/firebase';

/** Loads the live questions of one task type: the same bank PTE Studio and the mobile app use. */
export function BankQuestions<Q>({ type, children }: { type: string; children: (questions: Q[]) => ReactNode }) {
  const { user } = useUser();
  const [questions, setQuestions] = useState<Q[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    setFailed(false);
    (async () => {
      const res = await fetch(`/api/questions?type=${type}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      if (!res.ok) throw new Error('Could not load the questions.');
      const data = await res.json();
      if (alive) setQuestions(data.questions);
    })().catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, type, tries]);

  if (questions) return <>{children(questions)}</>;
  if (failed) {
    return (
      <div role="alert" className="flex h-64 flex-col items-center justify-center gap-3 text-center text-sm text-muted-foreground">
        <p>The questions could not be loaded. Please check your connection.</p>
        <button onClick={() => setTries(n => n + 1)} className="rounded-xl border-2 px-5 py-2.5 font-bold text-foreground">Try again</button>
      </div>
    );
  }
  return (
    <div role="status" className="flex h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-5 w-5 animate-spin" /> Loading questions…
    </div>
  );
}
