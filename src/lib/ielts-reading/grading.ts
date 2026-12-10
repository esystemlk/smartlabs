/**
 * Lenient on form, strict on content: case, spacing, "1,000" vs "1000", "1000 kg" vs "1000kg",
 * a hyphen vs a space, a currency sign, "per cent" vs "percent", curly vs straight quotes and a
 * trailing full stop do not change the answer. Spelling, plurals and the word limit still count.
 */
export function normalizeReadingAnswer(value: string) {
  return value.trim().toLowerCase()
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/[£$€]/g, '')
    .replace(/\bper cent\b/g, 'percent')
    .replace(/(?<=\w)[-‐–](?=\w)/g, ' ')            // car-sharing → car sharing
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')          // 1,000 → 1000
    .replace(/(\d)\s+(?=[a-z%°£$€])/g, '$1')          // 1000 kg → 1000kg (both sides, so still equal)
    .replace(/[.,;:!?]+$/, '')
    .replace(/\s+/g, ' ');
}

export function gradeReadingAnswer(value: string, accepted: string[], wordLimit: number) {
  const normalized = normalizeReadingAnswer(value);
  // The word limit counts what the student wrote, as an examiner would.
  return normalized.length > 0 && value.trim().split(/\s+/).length <= wordLimit &&
    accepted.some(answer => normalizeReadingAnswer(answer) === normalized);
}
