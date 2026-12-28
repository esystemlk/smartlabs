// Self-check for PTE packages. Run: npx tsx src/lib/pte-plans.test.ts
import assert from 'node:assert/strict';
import { PTE_PLANS, planGrant } from './pte-plans';

const now = Date.UTC(2026, 11, 28), day = 86_400_000, none = { ai: 0, mock: 0 };
const plan = (id: string) => PTE_PLANS.find(p => p.id === id)!;
const daysLeft = (d: Date | null) => d && (d.getTime() - now) / day;

assert.deepEqual(PTE_PLANS.map(p => p.usd), [10, 20, 38, 30, 55]);
let g = planGrant(plan('practice_month'), now, none);
assert.deepEqual([daysLeft(g.aiUntil), g.mockUntil, g.mocks], [30, null, 2]);
g = planGrant(plan('all_2months'), now, none);
assert.deepEqual([daysLeft(g.aiUntil), daysLeft(g.mockUntil), g.mocks], [60, 60, 0]);
// Buying early adds to the time left; an old, finished plan does not count.
g = planGrant(plan('all_month'), now, { ai: now + 10 * day, mock: now - 5 * day });
assert.deepEqual([daysLeft(g.aiUntil), daysLeft(g.mockUntil)], [40, 30]);
// A second $15 payment gives 15/20 of the month.
g = planGrant(plan('practice_month'), now, none, 15 / 20);
assert.deepEqual([g.days, g.mocks], [22, 1]);
console.log('pte-plans ok');
