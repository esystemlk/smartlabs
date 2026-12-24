'use client';

import { ReadingTrainer } from '@/components/pte/reading-trainer';
import { BankQuestions } from '@/components/pte/bank-questions';
import type { pteReadingFillInBlanksDropdownData } from '@/lib/pte-reading-fill-in-blanks-dropdown-data';
import { getTaskByType } from '@/lib/pte-catalog';

export default function ReadingFillInBlanksRWPage() {
  const task = getTaskByType('rw-fill-blanks');
  return (
    <div className="py-4 md:py-6">
      <BankQuestions<(typeof pteReadingFillInBlanksDropdownData)[number]> type="rw-fill-blanks">{questions => (
        <ReadingTrainer
          variant="dropdown"
          title="Fill in the Blanks (R&W)"
          subtitle="Choose the word that best fits each blank in the passage."
          color={task?.color ?? 'emerald'}
          weight={task?.weight ?? '25%'}
          instructions="Select the correct option for every gap"
          questions={questions}
        />
      )}</BankQuestions>
    </div>
  );
}
