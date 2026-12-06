// Score rules done in code, not by the AI, so marks can't drift upward.

export const countWords = (text: string) => (text.trim().match(/\S+/g) ?? []).length;

/** Official PTE Write Essay Form: word count only (paragraph count does not matter). */
export function pteEssayForm(words: number): 0 | 1 | 2 {
  if (words >= 200 && words <= 300) return 2;
  if (words >= 120 && words <= 380) return 1;
  return 0;
}

/** Fixed maxima per criterion: never trust the max the AI sends back. */
export const ESSAY_MAX: Record<string, number> = {
  Content: 6, Form: 2, 'Development, Structure & Coherence': 6,
  'General Linguistic Range': 6, Vocabulary: 2, Grammar: 2, Spelling: 2,
};

/** Overall speaking 10–90 from the sub-scores; the AI's own overall is ignored. */
export function speakingOverall(taskType: string, s: { content?: number; fluency: number; pronunciation: number }): number {
  const parts = taskType === 'read-aloud' ? [s.fluency, s.pronunciation]
    : taskType === 'answer-short-question' && typeof s.content === 'number' ? [s.content]
    : [s.content, s.fluency, s.pronunciation].filter((n): n is number => typeof n === 'number');
  const mean = parts.reduce((a, b) => a + b, 0) / parts.length;
  return Math.max(10, Math.min(90, Math.round(mean)));
}
