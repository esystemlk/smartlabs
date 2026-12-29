/**
 * One list of the errors students meet, shown in PTE Studio > Admin > Errors. The same error is one record with a
 * count and its latest cases, so a bad day cannot fill the database. Server only: browsers send theirs to /api/site-errors.
 */
export const ERROR_KINDS = ['ai', 'marking', 'mock', 'practice', 'page', 'server'] as const;
export interface ErrorCase { at: number; uid: string | null; browser: string; detail: string }
export interface SiteError { kind: (typeof ERROR_KINDS)[number]; site: 'smartlabs.lk' | 'PTE Studio'; message: string; where: string; case: ErrorCase }

const CASES = 10;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
/** Keys and sign-in tokens must never be kept, wherever they turn up in a message. */
const safe = (s: string) => s.replace(/AIza[\w-]+|eyJ[\w.-]{20,}|([?&](?:key|token|signature|X-Goog-[\w-]+)=)[^&\s"']+/gi, '$1…');

/** "Chrome 131 · Windows · Brave": enough to repeat a problem. */
export function browserName(ua: string, brave = false): string {
  const m = /(Edg|OPR|SamsungBrowser|Firefox|FxiOS|CriOS|Chrome)\/(\d+)/.exec(ua) ?? (/Version\/(\d+).*Safari/.test(ua) ? ['', 'Safari', /Version\/(\d+)/.exec(ua)![1]] : null);
  const name = m ? ({ Edg: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet', FxiOS: 'Firefox', CriOS: 'Chrome' } as Record<string, string>)[m[1]] ?? m[1] : 'Unknown browser';
  const os = /iPhone|iPad/.test(ua) ? 'iPhone or iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return [brave ? 'Brave' : name, m?.[2]].filter(Boolean).join(' ') + (os ? ` · ${os}` : '');
}

/** What a browser sent, made safe. Null when it is not an error report. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function cleanReport(b: any, uid: string, ua: string, now: number): SiteError | null {
  const message = safe(text(b?.message, 300));
  if (!message || !['mock', 'practice', 'page'].includes(b?.kind)) return null;
  return { kind: b.kind, site: b.site === 'PTE Studio' ? 'PTE Studio' : 'smartlabs.lk', message, where: text(b.where, 120).split(/[?#]/)[0], case: { at: now, uid, browser: browserName(ua, b.brave === true), detail: safe(text(b.detail, 300)) } };
}

/** The same problem with other numbers in it ("position 190", "position 155") is still the same problem. */
export const errorKey = (e: SiteError) => [e.kind, e.site, e.where, e.message.replace(/\d+/g, '#')].join('|');

/** Fire-and-forget: a problem with the list never becomes a problem for the student. */
export async function trackError(e: SiteError): Promise<void> {
  try {
    const [{ adminDb }, { createHash }] = await Promise.all([import('@/lib/firebase-admin'), import('crypto')]);
    if (!adminDb) return;
    const ref = adminDb.collection('site_errors').doc(createHash('sha256').update(errorKey(e)).digest('hex').slice(0, 40));
    await adminDb.runTransaction(async tx => {
      const d = (await tx.get(ref)).data();
      tx.set(ref, { kind: e.kind, site: e.site, where: e.where, message: e.message, count: (d?.count ?? 0) + 1, first: d?.first ?? e.case.at, last: e.case.at, fixedAt: null, cases: [e.case, ...(d?.cases ?? [])].slice(0, CASES) });
    });
  } catch (x) { console.warn('[site-errors] not saved:', (x as Error)?.message); }
}

/** For server code: turns a caught error into a record. */
export const serverError = (kind: 'ai' | 'marking' | 'server', where: string, error: unknown, uid: string | null = null, detail = '') =>
  trackError({ kind, site: 'smartlabs.lk', where, message: safe(text(error instanceof Error ? error.message : String(error), 300)) || 'Unknown error', case: { at: Date.now(), uid, browser: '', detail } });
