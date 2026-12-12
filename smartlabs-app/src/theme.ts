/**
 * Matches the main website's colour theme (smartlabs.lk).
 *
 * The site's design tokens (src/app/globals.css) define a light theme with a
 * blue primary and a rose / emerald / violet / amber accent set:
 *   --background 240 10% 99%   --foreground 240 10% 3.9%
 *   --primary    217 91% 60%   (blue #3B82F6)
 *   --muted      210 40% 96.1% --muted-foreground 240 3.8% 46.1%
 *   --border     214 32% 91%   --destructive 0 84% 60%
 *   --accent-1 rose  --accent-2 emerald  --accent-3 violet  --accent-4 amber
 *   --radius 1rem
 * The hex values below are those HSL tokens converted to RGB.
 */
export const theme = {
  colors: {
    bg: '#F5F8FC',
    surface: '#FFFFFF',
    surfaceAlt: '#F1F4F8',
    border: '#E1E7EF',
    text: '#0F1115',
    textMuted: '#5B6472',
    textFaint: '#8A93A3',
    accent: '#1D6FD1', // text-safe light-blue partner
    accentDeep: '#155BB0',
    accentSoft: '#EAF4FE',
    coral: '#F2555A',
    amber: '#FFC93C',
    success: '#12805C',
    danger: '#D92D20',
    onAccent: '#FFFFFF',
  },
  radius: { sm: 12, md: 16, lg: 20, xl: 24, pill: 999 },
  spacing: (n: number) => n * 4,
  font: { h1: 28, h2: 20, h3: 18, body: 15, small: 13, tiny: 11 },
} as const;

export const TASK_HUES: Record<string, string> = {
  orange: '#EA580C',
  violet: '#7C3AED',
  blue: '#2563EB',
  emerald: '#059669',
  rose: '#E11D48',
  amber: '#D97706',
  cyan: '#0891B2',
  indigo: '#4F46E5',
  teal: '#0D9488',
  fuchsia: '#C026D3',
  sky: '#0284C7',
  lime: '#65A30D',
};

export function hueFor(color?: string): string {
  return (color && TASK_HUES[color]) || theme.colors.accent;
}

/**
 * App palette (2026 rebuild): white ground, light blue accent, black for primary
 * actions, plus green / yellow / red so each skill and status has its own colour.
 * Fill colours (`blueFill`, `green`, `yellow`, `red`) are for shapes; the `*Text`
 * and skill colours are dark enough for text on white and on their own tint.
 */
export const C = {
  // Core
  ink: '#0F1115',
  white: '#FFFFFF',
  bg: '#F5F8FC',
  card: '#FFFFFF',

  // Light blue (main accent)
  blueFill: '#3B9CF0',
  blueSoft: '#CFE6FD',
  blue: '#1D6FD1',
  blueDeep: '#155BB0',
  blueDark: '#103E78',
  sky: '#3B9CF0',
  cyan: '#3B9CF0',
  tintBlue: '#EAF4FE',
  tintBlueSoft: '#F2F8FF',

  // Extra colours
  green: '#2BB673',
  greenText: '#12805C',
  greenTint: '#DDF5E9',
  yellow: '#FFC93C',
  yellowText: '#8A6100',
  yellowTint: '#FFF4D6',
  red: '#F2555A',
  redText: '#C2282E',
  redTint: '#FFE3E4',

  // Lines
  track: '#E6ECF3',
  border: '#EDF1F6',
  borderStrong: '#E1E7EF',

  // Text
  navy: '#0F1115',
  slate: '#5B6472',
  slateLight: '#667085',
  faint: '#8A93A3',

  // Skills: Speaking blue · Reading green · Writing yellow · Listening red
  speaking: '#1D6FD1',
  speakingBg: '#EAF4FE',
  reading: '#12805C',
  readingBg: '#DDF5E9',
  writing: '#8A6100',
  writingBg: '#FFF4D6',
  listening: '#C2282E',
  listeningBg: '#FFE3E4',

  // Status
  success: '#12805C',
  successBg: '#DDF5E9',
  amber: '#FFC93C',
  danger: '#D92D20',
  dangerBg: '#FFE3E4',
} as const;

/** Soft card shadow used on every white card. */
export const SHADOW = {
  shadowColor: '#0F172A',
  shadowOpacity: 0.07,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3,
} as const;

/** Gradient stop sets (kept for older screens; the new look is mostly flat). */
export const GRADIENTS = {
  brand: ['#0F1115', '#1B2433', '#0F1115'] as const,
  splash: ['#0F1115', '#16202E', '#0F1115'] as const,
  button: ['#0F1115', '#0F1115'] as const,
  sky: ['#F5F8FC', '#FFFFFF'] as const,
};
