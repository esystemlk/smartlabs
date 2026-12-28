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
  // Clear speech must not hide a missing description.
  const cap = CONTENT_LED.has(taskType) && typeof s.content === 'number' ? s.content + 15 : 90;
  return Math.max(10, Math.min(90, cap, Math.round(mean)));
}

/** Tasks where an answer with little content cannot earn a good overall. */
const CONTENT_LED = new Set(['describe-image']);

/** Limits Content by how much was said, then works out the overall. A full 40-second answer is about 60-90 words. */
export function finalSpeaking<T extends { transcript: string; content?: number; fluency: number; pronunciation: number; contentFeedback?: string }>(taskType: string, s: T): T & { overall: number } {
  const words = countWords(s.transcript);
  const max = words < 15 ? 20 : words < 25 ? 35 : words < 40 ? 60 : 90;
  if (!CONTENT_LED.has(taskType) || max === 90) return { ...s, overall: speakingOverall(taskType, s) };
  const out = { ...s, content: Math.min(s.content ?? 0, max),
    contentFeedback: `Your answer was too short (about ${words} words), so the score is limited. Aim for 60 to 80 words. ${s.contentFeedback ?? ''}`.trim() };
  return { ...out, overall: speakingOverall(taskType, out) };
}
