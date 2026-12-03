import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { sendMail } from '@/lib/mail';
import { REPORT_EMAIL, monthOf, previousMonth, reportCsv, reportHtml, summarize, upcomingFor } from '@/lib/coordinators';
import { allEntriesMarked, getSettings } from '@/lib/server/coordinators';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * Month-end list of every coordinator's students, emailed with the CSV once the month has closed.
 * vercel.json runs it at 00:30 Sri Lanka time (days 28-31 UTC; only the real 1st does anything)
 * and again at 9:00 on the 1st, which sends only if the first run failed.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('Authorization') !== `Bearer ${secret}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!adminDb) return NextResponse.json({ error: 'Server not configured' }, { status: 500 });

  const now = Date.now();
  if (monthOf(now) === monthOf(now - 24 * 3600 * 1000)) return NextResponse.json({ ok: true, skipped: 'not the 1st' });
  const month = previousMonth(monthOf(now));
  const marker = adminDb.collection('system_config').doc('coordinators');
  if ((await marker.get()).data()?.lastReportMonth === month) return NextResponse.json({ ok: true, skipped: 'already sent' });

  const { managementEmails } = await getSettings();
  const all = await allEntriesMarked();
  const entries = all.filter(e => e.month === month);
  const upcoming = upcomingFor(month, all);
  await sendMail({
    to: [...new Set([REPORT_EMAIL, ...managementEmails])].join(','), subject: `Smart Labs coordinator report: ${month}`, html: reportHtml(month, entries, upcoming),
    attachments: [{ filename: `smartlabs-coordinators-${month}.csv`, content: reportCsv(month, entries, e => (e.slipPath ? 'yes' : ''), upcoming), contentType: 'text/csv' }],
  });
  await marker.set({ lastReportMonth: month }, { merge: true });
  return NextResponse.json({ ok: true, month, students: summarize(entries).reduce((n, r) => n + r.students, 0) });
}
