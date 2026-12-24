'use client';

import { ListeningTrainer } from '@/components/pte/listening-trainer';
import { BankQuestions } from '@/components/pte/bank-questions';
import type { pteListeningHighlightCorrectSummaryData } from '@/lib/pte-listening-highlight-correct-summary-data';
import { getTaskByType } from '@/lib/pte-catalog';

export default function HighlightCorrectSummaryPage() {
  const task = getTaskByType('highlight-correct-summary');
  return (
    <BankQuestions<(typeof pteListeningHighlightCorrectSummaryData)[number]> type="highlight-correct-summary">{questions => (
      <ListeningTrainer
        variant="summary"
        title="Highlight Correct Summary"
        subtitle="Listen to the recording, then choose the summary that best matches it."
        color={task?.color ?? 'cyan'}
        weight={task?.weight ?? '2%'}
        instructions="Play the audio, then pick the summary that best captures it."
        questions={questions}
      />
    )}</BankQuestions>
  );
}
