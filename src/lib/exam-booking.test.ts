// Self-check for the /exambooking form. Run: npx tsx src/lib/exam-booking.test.ts
import assert from 'node:assert/strict';
import { readBooking, bookingsCsv, longDate, expiresSoon, type Booking } from './exam-booking';

const future = (y: number) => `${new Date().getUTCFullYear() + y}-06-30`;
const good = {
  givenName: ' Nimal  Perera ', surname: 'SILVA', gender: 'Male', dob: '1998-03-12', placeOfBirth: 'Colombo', countryOfBirth: 'Sri Lanka', citizenship: 'Sri Lanka',
  passportNumber: 'n 0123456', issuingCountry: 'Sri Lanka', passportExpiry: future(5), phone: '077 123 4567', street: '12 Main St', city: 'Nugegoda', country: 'Sri Lanka',
  language: 'Sinhala', destination: 'Australia', situation: 'Student', purpose: 'Student visa', educationLevel: "Master's Degree", fieldOfStudy: 'Nursing',
};

const ok = readBooking(good);
assert.ok('booking' in ok);
assert.equal(ok.booking.givenName, 'Nimal Perera');
assert.equal(ok.booking.passportNumber, 'N0123456'); // leading zero kept, spaces gone
assert.equal(ok.booking.phone, '+94771234567');

const bad = (patch: Record<string, string>, field: string) => { const r = readBooking({ ...good, ...patch }); assert.ok('error' in r, JSON.stringify(patch)); assert.equal(r.field, field); };
bad({ surname: '' }, 'surname');
bad({ gender: 'X' }, 'gender');
bad({ dob: '1998-02-30' }, 'dob');
bad({ passportExpiry: '2020-01-01' }, 'passportExpiry');
bad({ passportNumber: 'AB' }, 'passportNumber');
bad({ phone: '123' }, 'phone');
bad({ language: 'Tamil' }, 'language');

assert.equal(longDate('1998-03-12'), '12 March 1998');
assert.equal(expiresSoon(future(5)), false);
assert.equal(expiresSoon(new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)), true);

const csv = bookingsCsv([{ ...ok.booking, givenName: '=HYPERLINK("x")', id: 'a', status: 'new', examDate: '', remarks: '', passportPath: '', createdAt: 0 } as Booking]);
assert.ok(csv.includes(`"'=HYPERLINK(""x"")"`)); // formula neutralised
console.log('exam-booking: all checks passed');
