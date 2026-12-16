import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'PTE Exam Booking Details',
  description: 'Send your passport and contact details so SmartLabs can create your Pearson account and book your PTE Academic exam.',
  alternates: { canonical: '/exambooking' },
  robots: { index: false, follow: false }, // a private form for our students, not a search landing page
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
