import type { ImageSourcePropType } from 'react-native';
import { C } from '@/theme';
import type { SkillKey } from '@/lib/attempts';

/** One colour per skill: Speaking blue, Reading green, Writing yellow, Listening red. */
export const SKILLS: Record<SkillKey, { label: string; art: ImageSourcePropType; fg: string; bg: string; fill: string; blurb: string }> = {
  speaking: { label: 'Speaking', art: require('../../assets/3d/speaking.webp'), fg: C.speaking, bg: C.speakingBg, fill: C.blueFill, blurb: 'Record and get Content, Fluency and Pronunciation' },
  writing: { label: 'Writing', art: require('../../assets/3d/practice.webp'), fg: C.writing, bg: C.writingBg, fill: C.yellow, blurb: 'Instant AI score with grammar and vocabulary feedback' },
  reading: { label: 'Reading', art: require('../../assets/3d/skimming.webp'), fg: C.reading, bg: C.readingBg, fill: C.green, blurb: 'Answers checked instantly' },
  listening: { label: 'Listening', art: require('../../assets/3d/listening.webp'), fg: C.listening, bg: C.listeningBg, fill: C.red, blurb: 'Real exam audio and replay rules' },
};

export const SKILL_KEYS: SkillKey[] = ['speaking', 'writing', 'reading', 'listening'];

export const ART = {
  mock: require('../../assets/3d/mock-tests.webp'),
  results: require('../../assets/3d/results.webp'),
  credits: require('../../assets/3d/credits.webp'),
  level: require('../../assets/3d/level-results.webp'),
  ielts: require('../../assets/3d/ielts.webp'),
  progress: require('../../assets/3d/progress.webp'),
  support: require('../../assets/3d/support.webp'),
  settings: require('../../assets/3d/settings.webp'),
  purchases: require('../../assets/3d/purchases.webp'),
  notifications: require('../../assets/3d/notifications.webp'),
} as const;
