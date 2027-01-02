'use client';

import { useState } from 'react';
import { Ask, Ic, Layer } from '@/components/mock/exam/parts';
import { Results } from '@/components/mock/exam/results';
import './full-mock-report.css';

/** The results of a finished mock. Lecturers open the same page from the shared link and add their notes. */
export function FullMockReport({ exam, meta, api, busy, problem, onRemark }: { exam: any; meta: any; api: (body?: any, id?: string) => Promise<any>; busy: boolean; problem: React.ReactNode; onRemark: (part: 'essay' | 'all') => void }) {
  const [ask, setAsk] = useState<'' | 'essay' | 'all'>(''), [copied, setCopied] = useState(false);
  const copyLink = async () => { const url = `${window.location.origin}/mock/full-${exam.mock || '1'}?attemptId=${exam.id}`; try { await navigator.clipboard.writeText(url); setCopied(true); } catch { window.prompt('Copy this link for your lecturer:', url); } };
  return <><Results title={`PTE Academic Full Mock Test ${exam.mock || '1'}`} when={meta.history?.find((h: any) => h.id === exam.id)?.createdAt} scores={exam.results} rows={exam.review || []} tasks={meta.tasks} parts={meta.parts} home="/mock-tests" practise={() => '/dashboard/pte'} problem={problem}
    actions={<><button className="txtbtn" onClick={() => window.print()}>Print</button><button className="txtbtn" onClick={() => void copyLink()}>{copied ? 'Link copied' : 'Copy link for my lecturer'}</button><button className="txtbtn" disabled={busy} onClick={() => setAsk('essay')}>Mark the essay again</button><button className="txtbtn" disabled={busy} onClick={() => setAsk('all')}>Mark the whole test again</button></>}
    feedback={r => exam.canAnnotate ? <LecturerNote key={r.index} id={exam.id} index={r.index} initial={r.lecturerNote} api={api} onSaved={n => { r.lecturerNote = n; }} /> : r.lecturerNote && <div className="tip"><Ic n="edit" /><div><h3>Your lecturer’s notes</h3><p className="pre">{r.lecturerNote}</p></div></div>} />
    {ask && <Layer cls="only"><Ask icon="info" title="Mark again?" no="Cancel" yes="Mark again" onNo={() => setAsk('')} onYes={() => { setAsk(''); onRemark(ask); }}>{ask === 'essay' ? 'The essay' : 'The whole test'} will be marked again with the latest rules. It is free and takes a few minutes.</Ask></Layer>}</>;
}

function LecturerNote({ id, index, initial, api, onSaved }: { id: string; index: number; initial: string; api: (b: any) => Promise<any>; onSaved: (note: string) => void }) {
  const [note, setNote] = useState(initial || '');
  const [status, setStatus] = useState('');
  return <div className="sl-lecturer-editor"><label>Lecturer review<textarea value={note} onChange={e => setNote(e.target.value)} maxLength={5000} placeholder="Record a specific correction and a practice goal…" /></label><div><button className="xbtn" onClick={async () => { try { setStatus('Saving…'); await api({ action: 'note', attemptId: id, index, note }); onSaved(note); setStatus('Saved'); } catch (e) { setStatus((e as Error).message); } }}>Save lecturer note</button><span role="status">{status}</span></div></div>;
}
