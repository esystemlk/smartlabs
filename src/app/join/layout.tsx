import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Join Smart Labs',
  description: 'Tell us which IELTS or PTE course you want and our team will contact you.',
  alternates: { canonical: '/join' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
