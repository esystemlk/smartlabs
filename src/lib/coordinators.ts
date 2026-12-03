// Shared (client + server) rules for the coordinator enrolment tracker.

/** Private, unlinked page for coordinators and developers. */
export const COORD_PATH = '/team-desk-7q4x';
export const DEFAULT_COORDINATORS = ['oshadi@smartlabs.lk', 'zainab@smartlabs.lk'];
/** The month-end list always goes here, plus any management emails saved in settings. */
export const REPORT_EMAIL = 'contact@smartlabs.lk';
export const PAYMENT_METHODS = ['Bank transfer', 'Cash', 'Card', 'PayHere', 'Other'] as const;

/** Sri Lankan numbers in one form (+947XXXXXXXX) so the same student matches however it was typed. */
export function normalizePhone(raw: string): string {
  const d = String(raw || '').replace(/[^\d+]/g, '');
  let digits = d.replace(/\+/g, '');
  if (digits.startsWith('0094')) digits = digits.slice(2);
  if (digits.startsWith('94') && digits.length === 11) return '+' + digits;
  if (digits.startsWith('0') && digits.length === 10) return '+94' + digits.slice(1);
  if (digits.length === 9 && digits.startsWith('7')) return '+94' + digits;
  return d.startsWith('+') ? '+' + digits : digits; // foreign or unusual numbers: keep the digits as typed
}

/** 'YYYY-MM' in Sri Lanka time. */
export function monthOf(ms: number): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit' }).formatToParts(new Date(ms));
  return `${p.find(x => x.type === 'year')!.value}-${p.find(x => x.type === 'month')!.value}`;
}

export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** The current month and the next three: the batch months a coordinator may put a student in. */
export function openMonths(current: string): string[] {
  const [y, m] = current.split('-').map(Number);
  return [0, 1, 2, 3].map(i => new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 7));
}

/** 'December 2026' */
export const monthLabel = (month: string) => new Date(month + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The batch month to save, or null if it isn't allowed. Missing = keep the old month (or the current one for a new student). */
export function pickMonth(requested: unknown, current: string, existing: string | null, isDev: boolean): string | null {
  if (requested === undefined || requested === '') return existing ?? current;
  const m = String(requested);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return null;
  return isDev || m === existing || openMonths(current).includes(m) ? m : null;
}

export interface CoordEntry {
  id: string;
  coordinatorUid: string;
  coordinatorEmail: string;
  coordinatorName: string;
  name: string;
  phone: string;
  email: string;
  courseId: string;
  courseName: string;
  batchId: string;
  batchName: string;
  fee: number;
  paid: number;
  method: string;
  paidOn: string;
  note: string;
  slipPath: string;
  /** Batch month ('YYYY-MM'). It counts, and locks, by this month. */
  month: string;
  /** Where the student was before the last month/course change. */
  movedFrom?: string;
  createdAt: number;
  unlocked?: boolean;
  dupDecision?: 'credit' | 'no-credit' | null;
  // Developer view only:
  duplicate?: boolean;
  counts?: boolean;
}

/**
 * Marks entries whose phone number was also entered by a different coordinator. Such entries count
 * toward a coordinator only after the developer picks them ("credit"); everything else counts.
 */
export function markDuplicates<T extends Pick<CoordEntry, 'phone' | 'coordinatorUid' | 'dupDecision'>>(entries: T[], allEntries: T[] = entries): (T & { duplicate: boolean; counts: boolean })[] {
  const owners = new Map<string, Set<string>>();
  for (const e of allEntries) {
    if (!e.phone) continue;
    if (!owners.has(e.phone)) owners.set(e.phone, new Set());
    owners.get(e.phone)!.add(e.coordinatorUid);
  }
  return entries.map(e => {
    const duplicate = !!e.phone && (owners.get(e.phone)?.size ?? 0) > 1;
    return { ...e, duplicate, counts: !duplicate || e.dupDecision === 'credit' };
  });
}

export interface CoordSummaryRow { coordinator: string; email: string; students: number; flagged: number; fees: number; paid: number; balance: number }

export function summarize(entries: (CoordEntry & { counts: boolean; duplicate: boolean })[]): CoordSummaryRow[] {
  const by = new Map<string, CoordSummaryRow>();
  for (const e of entries) {
    const r = by.get(e.coordinatorUid) ?? { coordinator: e.coordinatorName || e.coordinatorEmail, email: e.coordinatorEmail, students: 0, flagged: 0, fees: 0, paid: 0, balance: 0 };
    if (e.duplicate && !e.dupDecision) r.flagged++;
    if (e.counts) { r.students++; r.fees += e.fee; r.paid += e.paid; r.balance += Math.max(0, e.fee - e.paid); }
    by.set(e.coordinatorUid, r);
  }
  return [...by.values()].sort((a, b) => b.students - a.students);
}

const csvCell = (v: unknown) => {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

type Marked = CoordEntry & { counts: boolean; duplicate: boolean };

/** Students added by the end of `month` for a later batch: listed in the report, counted in their own month. */
export const upcomingFor = <T extends CoordEntry>(month: string, all: T[]) => all.filter(e => e.month > month && monthOf(e.createdAt) <= month);

const byCoordinator = (a: CoordEntry, b: CoordEntry) => a.coordinatorName.localeCompare(b.coordinatorName) || a.month.localeCompare(b.month) || a.createdAt - b.createdAt;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** Month-end email: totals, the full student list, then students already enrolled for later batches. */
export function reportHtml(month: string, entries: Marked[], upcoming: Marked[] = []): string {
  const lkr = (n: number) => 'LKR ' + n.toLocaleString('en-LK');
  const rows = summarize(entries);
  const flagged = rows.reduce((n, r) => n + r.flagged, 0);
  const table = (heads: string[], body: string[][], empty: string) => `<table cellpadding="8" style="border-collapse:collapse;font-size:13px;width:100%">
    <tr style="background:#f1f5f9;text-align:left">${heads.map(h => `<th>${h}</th>`).join('')}</tr>
    ${body.length ? body.map(r => `<tr style="border-top:1px solid #e2e8f0">${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${heads.length}">${empty}</td></tr>`}
  </table>`;
  const list = (es: Marked[], empty: string) => table(['Coordinator', 'Student', 'Contact', 'Course / batch', 'Batch month', 'Paid', 'Balance', 'Counted'],
    [...es].sort(byCoordinator).map(e => [e.coordinatorName || e.coordinatorEmail, e.name, `${e.phone} ${e.email}`, `${e.courseName} / ${e.batchName}`, monthLabel(e.month), lkr(e.paid), lkr(Math.max(0, e.fee - e.paid)), e.counts ? 'Yes' : 'No (duplicate)']), empty);
  return `<div style="font-family:Arial,sans-serif;color:#0f172a">
    <h2 style="margin:0 0 4px">Coordinator report: ${monthLabel(month)}</h2>
    <p style="margin:0 0 16px;color:#475569">The attached file (opens in Excel) has the full details.</p>
    ${table(['Coordinator', 'Students', 'Total paid', 'Balance due'], rows.map(r => [r.coordinator, String(r.students), lkr(r.paid), lkr(r.balance)]), 'No students were entered this month.')}
    ${flagged ? `<p style="color:#b45309">${flagged} student(s) were entered by more than one coordinator and are not counted until the developer decides who gets the credit.</p>` : ''}
    <h3 style="margin:24px 0 8px">${monthLabel(month)} students</h3>
    ${list(entries, 'No students.')}
    ${upcoming.length ? `<h3 style="margin:24px 0 8px">Already enrolled for later batches (counted in their own month)</h3>${list(upcoming, '')}` : ''}
  </div>`;
}

/** Excel-friendly CSV: a summary block, then every student row. */
export function reportCsv(month: string, entries: Marked[], slipLink: (e: CoordEntry) => string = () => '', upcoming: Marked[] = []): string {
  const rows: unknown[][] = [[`Smart Labs coordinator report`, month], [], ['Coordinator', 'Email', 'Students counted', 'Duplicates waiting for a decision', 'Total fees (LKR)', 'Total paid (LKR)', 'Balance due (LKR)']];
  for (const r of summarize(entries)) rows.push([r.coordinator, r.email, r.students, r.flagged, r.fees, r.paid, r.balance]);
  const heads = ['Coordinator', 'Student name', 'Contact number', 'Email', 'Course', 'Batch', 'Fee (LKR)', 'Paid (LKR)', 'Balance (LKR)', 'Payment method', 'Paid on', 'Counted', 'Duplicate', 'Note', 'Slip', 'Batch month', 'Moved from'];
  const row = (e: Marked) => [e.coordinatorName || e.coordinatorEmail, e.name, e.phone, e.email, e.courseName, e.batchName, e.fee, e.paid, Math.max(0, e.fee - e.paid), e.method, e.paidOn, e.counts ? 'Yes' : 'No', e.duplicate ? (e.dupDecision === 'credit' ? 'Yes (credited)' : e.dupDecision === 'no-credit' ? 'Yes (not credited)' : 'Yes (needs decision)') : '', e.note, slipLink(e), monthLabel(e.month), e.movedFrom || ''];
  rows.push([], heads, ...[...entries].sort(byCoordinator).map(row));
  if (upcoming.length) rows.push([], ['Already enrolled for later batches (counted in their own month)'], heads, ...[...upcoming].sort(byCoordinator).map(row));
  // BOM so Excel opens it as UTF-8.
  return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}
