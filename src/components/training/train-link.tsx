'use client';
// Only on smartlabs.lk: PTE Studio has this link in its practice runner.
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { partFor } from '@/lib/training';

/** From a practice question to the training part for that skill. Without a task it reads the address. */
export function TrainLink({ task }: { task?: string }) {
  const path = usePathname(), part = partFor(task ?? path.split('/').pop() ?? '');
  return part ? <Link href={`/dashboard/training#${part.id}`} className="mx-auto my-4 flex w-fit max-w-full items-center gap-3 rounded-2xl border bg-card px-4 py-2 text-sm text-foreground hover:bg-muted"><img src={`/studio/team/${part.who}-hello.webp`} alt="" className="h-14 w-14 object-contain" /><span><b className="block">Train this skill: {part.name}</b>Short games, free, no AI credits.</span><ArrowRight size={17} className="shrink-0" /></Link> : null;
}
