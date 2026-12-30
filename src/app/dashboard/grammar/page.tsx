'use client';
import { useEffect, useState } from 'react';
import { Grammar } from '@/components/grammar/grammar';
import { useUser } from '@/firebase';
import { getTaskBySlug } from '@/lib/pte-catalog';

// shortcut: stars stay in this browser, save them to the account when students ask for them on a second device
export default function GrammarPage() {
  const { user } = useUser(), key = user && `grammar-${user.uid}`, [best, setBest] = useState<Record<string, number>>({});
  useEffect(() => { if (!key) return; try { setBest(JSON.parse(localStorage.getItem(key) ?? '{}')); } catch { setBest({}); } }, [key]);
  const done = (id: string, score: number) => { const next = { ...best, [id]: Math.max(best[id] ?? 0, score) }; setBest(next); try { if (key) localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage is off or full: the stars stay until the page closes */ } };
  return <div className="px-3 py-4 md:px-6 md:py-6"><Grammar uid={user?.uid ?? ''} best={best} onDone={done} practiceHref={task => getTaskBySlug(task)?.builtHref ?? '/dashboard/pte'} /></div>;
}
