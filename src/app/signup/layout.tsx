import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Instrument_Serif } from 'next/font/google';
import '../login/login.css';

// Same look as the login page.
const bricolage = localFont({ src: '../../fonts/bricolage-grotesque-latin.woff2', weight: '700 800', variable: '--font-bricolage', display: 'swap' }); // self-hosted: Google fetch kept failing on Vercel
const instrument = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-instrument', display: 'swap' });

export const metadata: Metadata = {
  title: "Create a Free Account",
  description: "Create a free Smart Labs account to start PTE and IELTS practice with AI scoring.",
  alternates: { canonical: '/signup' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className={`${bricolage.variable} ${instrument.variable}`}>{children}</div>;
}
