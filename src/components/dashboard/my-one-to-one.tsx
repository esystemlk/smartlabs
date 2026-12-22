'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CalendarCheck, Video, MapPin } from 'lucide-react';
import { useUser } from '@/firebase';
import { otoApi, fmtDate, STATUS_LABEL, STATUS_TONE } from '@/components/one-to-one/shared';
import { fmtTime } from '@/lib/one-to-one';

type Booking = { id: string; lecturerName: string; lecturerPhoto: string; mode: string; date: string; startMin: number; endMin: number; endAt: number; status: string };

/** Dashboard panel: the student's next one-to-one sessions. */
export function MyOneToOne() {
  const { user } = useUser();
  const [list, setList] = useState<Booking[] | null>(null);
  const [now, setNow] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!user) return;
    otoApi<{ bookings: Booking[]; now: number }>(user, 'my')
      .then(d => { setList(d.bookings); setNow(d.now); })
      .catch(() => setError(true));
  }, [user]);

  const upcoming = (list ?? []).filter(b => ['confirmed', 'held', 'review'].includes(b.status) && b.endAt >= now)
    .sort((a, b) => a.endAt - b.endAt).slice(0, 3);

  return (
    <section className="student-panel" aria-labelledby="dash-oto">
      <div className="student-section-heading">
        <h2 id="dash-oto"><CalendarCheck size={21} /> My one-to-one sessions</h2>
        <Link href="/one-to-one/my-bookings">View all <ArrowRight size={15} /></Link>
      </div>
      {error ? <p className="student-muted">Could not load your sessions. <Link className="student-text-link" href="/one-to-one/my-bookings">Open My bookings</Link></p>
        : !list ? <p className="student-muted">Loading…</p>
        : upcoming.length === 0 ? (
          <p className="student-muted">No upcoming sessions. Book a private session with one of our lecturers.{' '}
            <Link className="student-text-link" href="/one-to-one">Book a lecturer <ArrowRight size={16} /></Link></p>
        ) : (
          <ul className="space-y-3">
            {upcoming.map(b => (
              <li key={b.id} className="flex items-center gap-3 rounded-xl border p-3">
                {b.lecturerPhoto ? <img src={b.lecturerPhoto} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <div className="h-12 w-12 rounded-xl bg-slate-200" />}
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-bold">{fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtTime(b.startMin)} – {fmtTime(b.endMin)}</p>
                  <p className="text-slate-600">{b.lecturerName} · {b.mode === 'online' ? <><Video size={13} className="inline" /> Zoom</> : <><MapPin size={13} className="inline" /> In person</>}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_TONE[b.status]}`}>{STATUS_LABEL[b.status]}</span>
              </li>
            ))}
          </ul>
        )}
      {list && upcoming.length > 0 && <p className="mt-3 text-xs text-slate-500">Your Zoom link or class address appears in My bookings 30 minutes before the session.</p>}
    </section>
  );
}
