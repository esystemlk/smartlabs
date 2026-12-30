'use client';

import { Headphones } from 'lucide-react';
import { SpeakingTrainer } from '@/components/pte/speaking-trainer';
import { BankQuestions } from '@/components/pte/bank-questions';
import type { pteRetellLectureData } from '@/lib/pte-speaking-retell-lecture-data';
import { getTaskByType } from '@/lib/pte-catalog';

export default function RetellLecturePage() {
  const task = getTaskByType('retell-lecture');
  return (
    <div className="py-4 md:py-6">
      <BankQuestions<(typeof pteRetellLectureData)[number]> type="retell-lecture">{questions => (
        <SpeakingTrainer
          taskType="retell-lecture"
          title="Retell Lecture"
          subtitle="Listen to the lecture, then retell it in your own words with the main points."
          color={task?.color ?? 'emerald'}
          weight={task?.weight ?? '6%'}
          questions={questions}
          getPromptText={(q) => q.transcript}
          speakPrompt={(q) => q.transcript}
          renderPrompt={(q) => (
            <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
              <Headphones className="h-8 w-8 text-muted-foreground" />
              <p className="font-semibold">{q.title}</p>
              <p className="text-sm text-muted-foreground">The lecture starts by itself. Then press <b>Start</b>: you get 10 seconds to prepare and 40 seconds to speak.</p>
            </div>
          )}
          searchText={(q) => q.title}
          prepSeconds={10}
          recordSeconds={40}
          instructions="Listen to the lecture, then retell"
        />
      )}</BankQuestions>
    </div>
  );
}
