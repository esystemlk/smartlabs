'use client';

import { MessageCircleQuestion } from 'lucide-react';
import { SpeakingTrainer } from '@/components/pte/speaking-trainer';
import { BankQuestions } from '@/components/pte/bank-questions';
import type { pteAnswerShortQuestionData } from '@/lib/pte-speaking-answer-short-question-data';
import { getTaskByType } from '@/lib/pte-catalog';

export default function AnswerShortQuestionPage() {
  const task = getTaskByType('answer-short-question');
  return (
    <div className="py-4 md:py-6">
      <BankQuestions<(typeof pteAnswerShortQuestionData)[number]> type="answer-short-question">{questions => (
        <SpeakingTrainer
          taskType="answer-short-question"
          title="Answer Short Question"
          subtitle="Listen to the question and answer with a single word or short phrase."
          color={task?.color ?? 'rose'}
          weight={task?.weight ?? '2%'}
          questions={questions}
          getPromptText={(q) => `Question: ${q.question}\nExpected answer: ${q.answer}`}
          speakPrompt={(q) => q.question}
          renderPrompt={() => (
            <div className="flex flex-col items-center justify-center gap-2 py-6 text-center text-muted-foreground">
              <MessageCircleQuestion className="h-8 w-8" />
              <p className="text-sm">The question starts by itself. Then press <b>Start</b> and answer in a few words after the beep.</p>
            </div>
          )}
          searchText={(q) => q.question}
          prepSeconds={0}
          recordSeconds={10}
          instructions="Listen and answer briefly"
        />
      )}</BankQuestions>
    </div>
  );
}
