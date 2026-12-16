// Shared (client + server) rules for the PTE exam booking form at /exambooking.
import { normalizePhone } from '@/lib/coordinators';

export const GENDERS = ['Male', 'Female', 'Other'] as const;
export const LANGUAGES = ['Sinhala', 'English'] as const;
export const SITUATIONS = ['Working full-time', 'Working part-time', 'Student', 'Not working'];
export const PURPOSES = ['Student visa', 'Work visa', 'Migration', 'Professional registration'];
export const LEVELS = ['Diploma', "Bachelor's Degree", "Master's Degree", 'PhD', 'Not studying'];
export const COUNTRIES = ['Sri Lanka', 'Australia', 'New Zealand', 'United Kingdom', 'Canada', 'United States', 'Ireland', 'India', 'Maldives', 'United Arab Emirates', 'Qatar', 'Germany'];

export const BOOKING_STATUSES = ['new', 'passport-checked', 'account-created', 'student-verified', 'booked', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  new: 'New', 'passport-checked': 'Passport checked', 'account-created': 'Pearson account created',
  'student-verified': 'Student verified details', booked: 'Exam booked', cancelled: 'Cancelled',
};

/** Every text field of the form, in order. Dates are YYYY-MM-DD from the date picker. */
export const FIELDS = [
  'givenName', 'surname', 'gender', 'dob', 'placeOfBirth', 'countryOfBirth', 'citizenship', 'passportNumber', 'issuingCountry', 'passportExpiry',
  'phone', 'street', 'city', 'country', 'language',
  'destination', 'situation', 'purpose', 'educationLevel', 'fieldOfStudy',
] as const;
export type BookingField = (typeof FIELDS)[number];
export type BookingInput = Record<BookingField, string>;
export interface Booking extends BookingInput {
  id: string; status: BookingStatus; examDate: string; remarks: string; passportPath: string; createdAt: number;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const realDate = (s: string) => ISO.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().startsWith(s);
const today = () => new Date().toISOString().slice(0, 10);
const addMonths = (s: string, n: number) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };

/** "1998-03-12" → "12 March 1998", so day and month can never be confused. */
export const longDate = (s: string) => (realDate(s) ? new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');

/** Passport expires within 6 months of today: still allowed, but staff should check. */
export const expiresSoon = (expiry: string) => realDate(expiry) && expiry < addMonths(today(), 6);

/** Checks the public form. Returns clean fields, or which box is wrong and why. */
export function readBooking(body: Record<string, unknown>): { booking: BookingInput } | { field: string; error: string } {
  const b = {} as BookingInput;
  for (const k of FIELDS) b[k] = String(body[k] ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  b.passportNumber = b.passportNumber.replace(/\s/g, '').toUpperCase();
  b.phone = normalizePhone(b.phone);

  const need: [BookingField, string][] = [
    ['givenName', 'Please enter your given name exactly as in your passport.'], ['surname', 'Please enter your surname exactly as in your passport.'],
    ['gender', 'Please choose your gender.'], ['dob', 'Please choose your date of birth.'], ['placeOfBirth', 'Please enter your place of birth.'],
    ['countryOfBirth', 'Please enter your country of birth.'], ['citizenship', 'Please enter your citizenship.'], ['passportNumber', 'Please enter your passport number.'],
    ['issuingCountry', 'Please enter the country that issued your passport.'], ['passportExpiry', 'Please choose your passport expiry date.'],
    ['phone', 'Please enter your contact number.'], ['street', 'Please enter your street address.'], ['city', 'Please enter your city or town.'],
    ['country', 'Please enter your country of residence.'], ['language', 'Please choose your preferred language.'],
    ['destination', 'Please enter the country you plan to go to.'], ['situation', 'Please tell us your current situation.'],
    ['purpose', 'Please tell us why you are taking the exam.'], ['educationLevel', 'Please choose the education level.'], ['fieldOfStudy', 'Please enter your field of study.'],
  ];
  for (const [k, msg] of need) if (!b[k]) return { field: k, error: msg };

  if (!(GENDERS as readonly string[]).includes(b.gender)) return { field: 'gender', error: 'Please choose your gender.' };
  if (!(LANGUAGES as readonly string[]).includes(b.language)) return { field: 'language', error: 'Please choose your preferred language.' };
  if (!realDate(b.dob) || b.dob >= addMonths(today(), -12 * 10) || b.dob < '1920-01-01') return { field: 'dob', error: 'Please check your date of birth.' };
  if (!/^[A-Z0-9]{6,12}$/.test(b.passportNumber)) return { field: 'passportNumber', error: 'Passport numbers have 6 to 12 letters and numbers. Please check it.' };
  if (!realDate(b.passportExpiry)) return { field: 'passportExpiry', error: 'Please choose your passport expiry date.' };
  if (b.passportExpiry <= today()) return { field: 'passportExpiry', error: 'This passport has expired. Please renew it before booking the exam.' };
  if (!/^\+\d{9,15}$/.test(b.phone)) return { field: 'phone', error: 'Please enter a valid number with the country code, for example +94 77 123 4567.' };
  return { booking: b };
}

/** Anyone can type into the form, so a cell must never start as an Excel formula. */
const cell = (v: string) => {
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function bookingsCsv(rows: Booking[]): string {
  const head = ['Submitted', 'Given name', 'Surname', 'Gender', 'Date of birth', 'Place of birth', 'Country of birth', 'Citizenship', 'Passport number', 'Issuing country', 'Passport expiry',
    'Contact number', 'Street address', 'City / Town', 'Country', 'Preferred language', 'Destination', 'Current situation', 'Exam purpose', 'Education level', 'Field of study', 'Status', 'Exam date', 'Remarks'];
  const body = rows.map(r => [new Date(r.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Colombo' }), r.givenName, r.surname, r.gender, longDate(r.dob), r.placeOfBirth, r.countryOfBirth, r.citizenship,
    r.passportNumber, r.issuingCountry, longDate(r.passportExpiry), r.phone, r.street, r.city, r.country, r.language, r.destination, r.situation, r.purpose, r.educationLevel, r.fieldOfStudy,
    BOOKING_STATUS_LABEL[r.status] ?? r.status, r.examDate ? longDate(r.examDate) : '', r.remarks]);
  return '﻿' + [head, ...body].map(r => r.map(cell).join(',')).join('\r\n'); // BOM so Excel opens it as UTF-8
}
