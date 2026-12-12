import { apiGet, apiPost } from './client';

/** Writing mock tests: the website's /api/mock/* routes (mock_tests, mock_attempts). */
export type MockTaskType = 'swt' | 'write-essay' | 'summarize-spoken-text' | 'write-from-dictation';

export interface MockSummary { id: string; title: string; description: string; totalQuestions: number; totalSeconds: number }
export interface MockList {
  mocks: MockSummary[];
  inProgress: { attemptId: string; mockId: string }[];
  needsScoring: { attemptId: string; mockId: string }[];
  lastResults: Record<string, { attemptId: string; band: number; scoredAt: number }>;
  credits: { unlimited: boolean; remaining: number };
}
export interface MockTaskScore { questionId: string; taskType: MockTaskType; raw: number; max: number; percent: number; scoreFailed?: boolean; detail?: { skipped?: boolean } }
export interface MockOverall { band: number; label: string; partial: boolean; scoredTasks: number; totalTasks: number }
export interface MockCurrent {
  index: number; total: number; taskType: MockTaskType; label: string; instructions: string;
  deadlineAt: number; answer: string; title: string; content: string; audioUrl: string; playsUsed: number;
}
export interface MockAttemptView {
  attempt: { id: string; mockTitle?: string; status: 'in_progress' | 'submitted' | 'scored' | 'abandoned'; currentIndex: number; totalQuestions: number; taskScores: MockTaskScore[] | null; overall: MockOverall | null };
  current: MockCurrent | null;
  serverNow: number;
}

export const TASK_LABEL: Record<MockTaskType, string> = {
  swt: 'Summarize Written Text',
  'write-essay': 'Write Essay',
  'summarize-spoken-text': 'Summarize Spoken Text',
  'write-from-dictation': 'Write From Dictation',
};

export const listMocks = () => apiGet<MockList>('/api/mock/list');
export const startMock = (mockId: string) => apiPost<{ attemptId: string; resumed: boolean }>('/api/mock/start', { mockId });
export const getAttempt = (id: string) => apiGet<MockAttemptView>(`/api/mock/attempt/${encodeURIComponent(id)}`);
export const saveAnswer = (attemptId: string, index: number, answer: string, advance = false) =>
  apiPost<{ saved: boolean; currentIndex: number; finished: boolean }>('/api/mock/save', { attemptId, index, answer, advance });
export const playAudio = (attemptId: string, index: number) => apiPost<{ playsUsed: number }>('/api/mock/play', { attemptId, index });
export const submitMock = (attemptId: string) => apiPost<{ attempt: unknown }>('/api/mock/submit', { attemptId });
