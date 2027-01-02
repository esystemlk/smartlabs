// Runs the real route against a pretend database. Run: npx tsx src/app/api/full-mock/restart.test.ts
import assert from 'node:assert/strict';
import Module from 'node:module';

const store = new Map<string, any>(); let made = 0, role = 'student';
const snap = (path: string) => ({ exists: store.has(path), id: path.split('/').pop(), ref: doc(path), data: () => store.has(path) ? { ...store.get(path) } : undefined });
const doc = (path: string): any => ({ path, id: path.split('/').pop(), get: async () => snap(path), collection: (n: string) => col(`${path}/${n}`) });
const col = (path: string): any => ({
  doc: (id = `new${++made}`) => doc(`${path}/${id}`),
  get: async () => ({ docs: [...store.keys()].filter(p => p.startsWith(`${path}/`) && p.split('/').length === path.split('/').length + 1).map(snap) }),
  where: (k: string, _: string, v: any) => ({ get: async () => ({ docs: [...store.keys()].filter(p => p.startsWith(`${path}/`) && p.split('/').length === path.split('/').length + 1 && store.get(p)[k] === v).map(snap) }) }),
});
const tx = { get: async (r: any) => snap(r.path), set: (r: any, v: any) => store.set(r.path, v), update: (r: any, v: any) => store.set(r.path, { ...store.get(r.path), ...v }) };
const db = {
  collection: col, runTransaction: async (f: any) => f(tx),
  getAll: async (...refs: any[]) => refs.map(r => ({ exists: true, id: r.id, data: () => ({ taskType: types.get(r.id), audioUrl: 'a', imageUrl: 'b', data: { text: 'x', paragraphs: ['p'], correctWords: [], extraWords: [], blanks: [], transcript: [], incorrectWords: [], correctAnswers: ['a'], correctAnswer: 'a' } }) })),
};
const types = new Map<string, string>();
const load = (Module as any)._load;
(Module as any)._load = function (name: string, ...rest: any[]) {
  if (name.endsWith('firebase-admin')) return name.startsWith('firebase') ? { default: { storage: () => ({ bucket: () => ({ file: () => ({ exists: async () => [true] }) }) }) }, __esModule: true } : { adminDb: db };
  if (name.endsWith('/api-auth')) return { verifyAuthed: async () => ({ ok: true, uid: 'u', role }) };
  if (name.endsWith('/mock-ai-context')) return { hasMockAiKey: () => true };
  if (name.endsWith('/full-mock-scoring')) return { scoreFullQuestion: async () => ({ raw: 1, max: 1, percent: 100 }) };
  if (name.endsWith('/mock-credits')) return { getMockCredits: async () => ({}) };
  return load.call(this, name, ...rest);
};

(async () => {
  const { FULL_BANKS } = require('../../../lib/full-mock-bank');
  Object.values(FULL_BANKS).flat().forEach((q: any) => types.set(q.id, q.type));
  const { POST, GET } = require('./route');
  const start = async (restart?: string) => { const r = await POST(new Request('http://x/api/full-mock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'start', mock: '1', restart }) })); return { code: r.status, ...(await r.json()) }; };
  const credits = () => store.get('users/u').mockPaidCredits, attempt = (id: string) => `pte_full_mock_attempts/${id}`;
  store.set('users/u', { mockPaidCredits: 3, mockFreeUsed: 99 });

  const a = await start(); assert.equal(a.code, 200); assert.equal(credits(), 2);
  store.get(attempt(a.id)).current = 5;
  const again = await start(); assert.equal(again.id, a.id); assert.equal(again.current, 5); assert.equal(credits(), 2, 'continuing is free');
  const b = await start(a.id); assert.notEqual(b.id, a.id); assert.equal(b.current, 0); assert.equal(credits(), 1, 'starting again takes one credit');
  const twice = await start(a.id); assert.equal(twice.id, b.id); assert.equal(credits(), 1, 'a double tap takes no second credit');
  assert.ok(store.get(attempt(a.id)).replacedAt, 'the old attempt is kept');
  const list = await (await GET(new Request('http://x/api/full-mock?mock=1'))).json(); assert.deepEqual(list.history.map((h: any) => h.id), [b.id]);
  store.get(attempt(b.id)).status = 'submitted';
  assert.equal((await start(b.id)).id, b.id, 'a test being marked is not thrown away'); assert.equal(credits(), 1);
  store.get(attempt(b.id)).status = 'in_progress'; store.get('users/u').mockPaidCredits = 0;
  assert.equal((await start(b.id)).code, 402, 'no credit, no new test'); assert.equal(store.get('pte_full_mock_sessions/u').attemptId, b.id); assert.ok(!store.get(attempt(b.id)).replacedAt);
  store.get(attempt(b.id)).status = 'scored'; store.get('users/u').mockPaidCredits = 2;
  const c = await start(b.id); assert.notEqual(c.id, b.id); assert.equal(credits(), 1); assert.ok(!store.get(attempt(b.id)).replacedAt, 'a finished report stays in the list');
  assert.equal((await start(b.id)).id, c.id); assert.equal(credits(), 1);

  // Test fill: admins only. It keeps the admin's own answers, fills the rest and hands the test in.
  const fill = (all: boolean) => POST(new Request('http://x/api/full-mock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'autofill', attemptId: c.id, index: 0, all }) }));
  for (const [who, all] of [['student', true], ['student', false], ['teacher', true]] as const) { role = who; assert.equal((await fill(all)).status, 403); assert.equal(store.get(attempt(c.id)).current, 0); }
  role = 'admin'; store.get(`${attempt(c.id)}/responses/0`).audioPath = 'mine'; const bank = FULL_BANKS['1'], row = (i: number) => store.get(`${attempt(c.id)}/responses/${i}`);
  store.get(attempt(c.id)).partEndsAt = 1; // the timers do not matter
  const done = await (await fill(true)).json(); assert.equal(done.status, 'submitted'); assert.equal(row(0).audioPath, 'mine'); assert.equal(row(1).audioPath, `full-mock-fill/${bank[1].id}.mp3`);
  const essay = bank.findIndex((q: any) => q.type === 'write-essay'); assert.ok(row(essay).answer.split(/\s+/).length >= 200); assert.ok(done.pending.includes(essay) && done.pending.includes(0));
  assert.ok(!done.pending.includes(bank.findIndex((q: any) => q.type === 'write-from-dictation')), 'answers without AI are marked at once');
  console.log('restart ok');
})().catch(e => { console.error(e); process.exit(1); });
