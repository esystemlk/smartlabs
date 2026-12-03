// Shared (client + server) rules for the QR enquiry form at /join.
import { normalizePhone } from '@/lib/coordinators';
import { PTE_PACKAGES } from '@/lib/pte-packages';

export type Exam = 'IELTS' | 'PTE';
export interface LeadCourse { id: string; exam: Exam; name: string; detail: string; popular?: boolean }

export const LEAD_COURSES: LeadCourse[] = [
  { id: 'ielts-academic', exam: 'IELTS', name: 'IELTS Academic', detail: 'For university study and professional registration' },
  ...PTE_PACKAGES.map(p => ({ id: `pte-${p.id}`, exam: 'PTE' as const, name: p.name, detail: [p.mode === 'physical' ? 'Physical class' : 'Online class', p.hoursLabel].join(' · '), popular: p.popular })),
];
export const TARGETS: Record<Exam, string[]> = {
  IELTS: ['5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'],
  PTE: ['50', '58', '65', '73', '79', '85', '90'],
};
export const LEAD_STATUSES = ['new', 'contacted', 'enrolled', 'not-interested'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const STATUS_LABEL: Record<LeadStatus, string> = { new: 'New', contacted: 'Contacted', enrolled: 'Enrolled', 'not-interested': 'Not interested' };

export interface Lead { id: string; name: string; phone: string; whatsapp: string; email: string; exam: Exam; courseId: string; courseName: string; target: string; status: LeadStatus; createdAt: number }
export type LeadInput = Omit<Lead, 'id' | 'status' | 'createdAt'>;

const validPhone = (p: string) => /^\+?\d{9,15}$/.test(p);

/** Checks the public form. Returns clean fields, or which box is wrong and why. */
export function readLead(body: Record<string, unknown>): { lead: LeadInput } | { field: string; error: string } {
  const text = (k: string, max: number) => String(body[k] ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const name = text('name', 100);
  const phone = normalizePhone(text('phone', 30));
  const whatsapp = normalizePhone(text('whatsapp', 30));
  const email = text('email', 160).toLowerCase();
  const course = LEAD_COURSES.find(c => c.id === body.courseId);
  const target = text('target', 5);
  if (name.length < 2) return { field: 'name', error: 'Please enter your name.' };
  if (!validPhone(phone)) return { field: 'phone', error: 'Please enter a valid contact number.' };
  if (whatsapp && !validPhone(whatsapp)) return { field: 'whatsapp', error: 'Please check the WhatsApp number.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { field: 'email', error: 'Please enter a valid email.' };
  if (!course) return { field: 'courseId', error: 'Please choose a course.' };
  if (target && !TARGETS[course.exam].includes(target)) return { field: 'target', error: 'Please choose a target from the list.' };
  return { lead: { name, phone, whatsapp: whatsapp === phone ? '' : whatsapp, email, exam: course.exam, courseId: course.id, courseName: course.name, target } };
}

/** Anyone can type into the form, so a cell must never start as an Excel formula. */
const cell = (v: string) => {
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function leadsCsv(leads: Lead[]): string {
  const rows = [['Date', 'Name', 'Contact number', 'WhatsApp', 'Email', 'Exam', 'Course', 'Target score', 'Status'],
    ...leads.map(l => [new Date(l.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Colombo' }), l.name, l.phone.replace('+', ''), l.whatsapp.replace('+', ''), l.email, l.exam, l.courseName, l.target, STATUS_LABEL[l.status]])];
  return '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n'); // BOM so Excel opens it as UTF-8
}
