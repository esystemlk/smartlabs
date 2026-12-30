'use client';

import { Headphones } from 'lucide-react';
import { SpeakingTrainer } from '@/components/pte/speaking-trainer';
import { BankQuestions } from '@/components/pte/bank-questions';
import type { pteSummarizeGroupDiscussionData } from '@/lib/pte-speaking-summarize-group-discussion-data';
import { getTaskByType } from '@/lib/pte-catalog';

export default function SummarizeGroupDiscussionPage() {
  const task = getTaskByType('summarize-group-discussion');
  return (
    <div className="py-4 md:py-6">
      <BankQuestions<(typeof pteSummarizeGroupDiscussionData)[number]> type="summarize-group-discussion">{questions => (
        <SpeakingTrainer
          taskType="summarize-group-discussion"
          title="Summarize Group Discussion"
          subtitle="Listen to the discussion, then summarize the speakers' main points and how they relate."
          color={task?.color ?? 'amber'}
          weight={task?.weight ?? '19%'}
          questions={questions}
          getPromptText={(q) => q.transcript}
          speakPrompt={(q) => q.transcript}
          renderPrompt={(q) => (
            <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
              <Headphones className="h-8 w-8 text-muted-foreground" />
              <p className="font-semibold">{q.title}</p>
              <p className="text-sm text-muted-foreground">The discussion starts by itself. Then press <b>Start</b>: you get 10 seconds to prepare and 2 minutes to speak.</p>
            </div>
          )}
          searchText={(q) => q.title}
          prepSeconds={10}
          recordSeconds={120}
          instructions="Listen to the discussion, then summarize"
        />
      )}</BankQuestions>
    </div>
  );
}
