import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { verifyAuthed } from '@/lib/api-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The website trainers that read the question bank. The value says if a visitor who is not signed in may see `content`. */
const TASKS: Record<string, boolean> = {
  'write-essay': true, // the essay topic
  swt: true, // the passage to summarise
  'summarize-spoken-text': false, // what the recording says
  'describe-image': false, // what the image shows
};

/**
 * GET /api/practice-questions?type=swt: live questions for the website trainers.
 * Browsers cannot read `pte_questions` themselves: it holds answers and the paid mock questions.
 */
export async function GET(request: Request) {
  const type = new URL(request.url).searchParams.get('type') ?? '';
  if (!Object.hasOwn(TASKS, type)) return NextResponse.json({ error: 'Unknown question type.' }, { status: 400 });
  let signedIn = false;
  if (request.headers.has('Authorization')) {
    const auth = await verifyAuthed(request);
    if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
    signedIn = true;
  }
  if (!adminDb) return NextResponse.json({ error: 'Server not configured.' }, { status: 500 });
  try {
    const snap = await adminDb.collection('pte_questions').where('taskType', '==', type).get();
    const questions = snap.docs
      .filter(d => d.data().active !== false)
      .sort((a, b) => (b.data().createdAt?.toMillis?.() ?? 0) - (a.data().createdAt?.toMillis?.() ?? 0))
      .map(d => {
        const q = d.data();
        return {
          id: d.id, section: q.section, taskType: type, active: true, title: q.title || q.data?.title || '',
          content: signedIn || TASKS[type] ? q.data?.describe ?? q.content ?? '' : '',
          category: q.category ?? undefined, group: q.group ?? undefined, no: q.no ?? undefined, audioUrl: q.audioUrl ?? undefined, imageUrl: q.data?.imageUrl ?? q.imageUrl ?? undefined,
        };
      });
    return NextResponse.json({ questions });
  } catch (e) {
    console.error('[practice-questions]', e);
    return NextResponse.json({ error: 'Failed to load questions.' }, { status: 500 });
  }
}
