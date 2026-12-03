// Self-check for the QR enquiry form. Run: npx tsx src/lib/stall-leads.test.ts
import assert from 'node:assert/strict';
import { readLead, leadsCsv, LEAD_COURSES, type Lead } from './stall-leads';

const ok = { name: ' Nimal  Perera ', phone: '077 123 4567', whatsapp: '', email: 'Nimal@Example.com', courseId: 'ielts-academic', target: '7.0' };
const r = readLead(ok);
assert.ok('lead' in r);
assert.deepEqual([r.lead.name, r.lead.phone, r.lead.email, r.lead.exam], ['Nimal Perera', '+94771234567', 'nimal@example.com', 'IELTS']);
assert.ok('lead' in readLead({ ...ok, target: '' }), 'target is optional');
const same = readLead({ ...ok, whatsapp: '+94771234567' });
assert.ok('lead' in same && same.lead.whatsapp === '', 'same number is not saved twice');

const bad = (p: object) => { const x = readLead({ ...ok, ...p }); return 'field' in x ? x.field : ''; };
assert.equal(bad({ name: '' }), 'name');
assert.equal(bad({ phone: '123' }), 'phone');
assert.equal(bad({ phone: { a: 1 } }), 'phone');
assert.equal(bad({ email: 'x@y' }), 'email');
assert.equal(bad({ courseId: 'free-course' }), 'courseId');
assert.equal(bad({ target: '79' }), 'target', 'a PTE score is not an IELTS band');
assert.equal(new Set(LEAD_COURSES.map(c => c.id)).size, LEAD_COURSES.length);

const lead: Lead = { ...r.lead, id: '1', status: 'new', createdAt: 0, name: '=HYPERLINK("http://x")' };
assert.ok(leadsCsv([lead]).includes(`"'=HYPERLINK(""http://x"")"`), 'no Excel formulas');
console.log('stall leads: all checks passed');
