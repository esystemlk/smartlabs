/**
 * PTE packages and credit prices, in US dollars. The only place they are set: the credits page,
 * PTE Studio (through GET /api/pte-plans) and the checkout routes all read them from here.
 * No server imports, so client components can use it.
 */
export interface PtePlan { id: string; group: 'practice' | 'all'; name: string; length: string; days: number; usd: number; firstUsd?: number; mocks: number | 'unlimited' }

export const PTE_PLANS: PtePlan[] = [
  { id: 'practice_week', group: 'practice', name: 'Practice Unlimited, 1 week', length: '1 week', days: 7, usd: 10, mocks: 1 },
  { id: 'practice_month', group: 'practice', name: 'Practice Unlimited, 1 month', length: '1 month', days: 30, usd: 20, firstUsd: 15, mocks: 2 },
  { id: 'practice_2months', group: 'practice', name: 'Practice Unlimited, 2 months', length: '2 months', days: 60, usd: 38, mocks: 5 },
  { id: 'all_month', group: 'all', name: 'All Unlimited, 1 month', length: '1 month', days: 30, usd: 30, mocks: 'unlimited' },
  { id: 'all_2months', group: 'all', name: 'All Unlimited, 2 months', length: '2 months', days: 60, usd: 55, mocks: 'unlimited' },
];

/** `price` is the old rupee price, still charged to older versions of the mobile app. */
export const AI_CREDIT_PACKAGES = [
  { id: 'universal_10', scoring: 10, price: 1500, priceUSD: 5, label: '10 AI credits' },
  { id: 'universal_40', scoring: 40, price: 3500, priceUSD: 12, label: '40 AI credits' },
  { id: 'universal_100', scoring: 100, price: 6000, priceUSD: 20, label: '100 AI credits' },
] as const;

/** Where PayHere sends the student back: PTE Studio when the purchase started there. */
export const payReturn = (site: unknown, appUrl: string, path = '/credits') => (site === 'pte-studio' ? 'https://pte.smartlabs.lk/credits' : appUrl + path);

const DAY = 86_400_000;

/**
 * What a paid order gives. Time is added after any plan the student already has, so buying early loses nothing.
 * `share` is below 1 only when a second discounted order is paid: it then gives what that money buys at the full price.
 */
export function planGrant(plan: PtePlan, now: number, current: { ai: number; mock: number }, share = 1) {
  const days = Math.floor(plan.days * share), all = plan.mocks === 'unlimited';
  const until = (ms: number) => new Date(Math.max(now, ms) + days * DAY);
  return { days, aiUntil: until(current.ai), mockUntil: all ? until(current.mock) : null, mocks: all ? 0 : Math.floor((plan.mocks as number) * share) };
}
