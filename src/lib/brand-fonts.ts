import localFont from 'next/font/local';
import { Instrument_Serif } from 'next/font/google';

// Heading fonts of the new design (homepage, login, PTE trainers). Load only where a layout uses them.
const bricolage = localFont({ src: '../fonts/bricolage-grotesque-latin.woff2', weight: '700 800', variable: '--font-bricolage', display: 'swap' }); // self-hosted: Google fetch kept failing on Vercel
const instrument = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-instrument', display: 'swap' });

export const brandFontClass = `${bricolage.variable} ${instrument.variable}`;
