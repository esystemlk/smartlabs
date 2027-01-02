'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@/firebase';
import { FULL_TASKS, speakingTask, type FullAnswer, type FullMockNo } from '@/lib/full-mock';
import { closeTone, startTone, wakeTone } from '@/lib/start-tone';
import { AdminStart, ExamScreen, Grading, StaffFill, type Stage } from '@/components/mock/exam/exam';
import { Ask, Ic, Layer } from '@/components/mock/exam/parts';
import { StartScreens } from '@/components/mock/exam/start';
import { FullMockReport } from '@/components/mock/FullMockReport';

type Screen = 'welcome' | 'exam' | 'marking' | 'results';
export function FullMockExam({ mock }: { mock: FullMockNo }) {
  const {user,isUserLoading} = useUser();
  const [screen,setScreen] = useState<Screen>('welcome');
  const [meta,setMeta] = useState<any>(null);
  const [exam,setExam] = useState<any>(null);
  const [answer,setAnswer] = useState<FullAnswer>('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [now,setNow] = useState(Date.now());
  const [marked,setMarked] = useState(0);
  const [markingError,setMarkingError] = useState('');
  const [stage,setStage] = useState<Stage>('');
  const answerRef = useRef<FullAnswer>(''); const examRef = useRef<any>(null);
  const stream = useRef<MediaStream | null>(null); const recorder = useRef<MediaRecorder | null>(null);
  const blob = useRef<Blob | null>(null); const stopping = useRef<Promise<Blob> | null>(null);
  const lastIndex = useRef(-1); const moving = useRef(false); const queue = useRef<number[]>([]);
  const working = useRef(false); const skew = useRef(0); const audio = useRef<HTMLAudioElement | null>(null);
  const autoRecord = useRef(false); const playedHere = useRef(false);
  const toneState = useRef<'' | 'playing' | 'done'>('');

  const api = useCallback(async (body?: any, id?: string, form?: FormData) => {
    if (!user) throw new Error('Sign in to take the mock test.');
    const token = await user.getIdToken();
    const res = await fetch(`/api/full-mock?${id ? `attemptId=${encodeURIComponent(id)}` : `mock=${mock}`}`, {
      method: body || form ? 'POST' : 'GET', headers: { Authorization:`Bearer ${token}`, ...(!form ? {'Content-Type':'application/json'} : {}) },
      ...(body || form ? {body:form || JSON.stringify(body)} : {}),
    });
    const d = await res.json(); if (!res.ok) throw new Error(d.error || 'Please try again.'); return d;
  },[user,mock]);
  const change = (value: FullAnswer) => { answerRef.current=value; setAnswer(value); };
  const apply = useCallback((d: any) => {
    skew.current=d.serverNow-Date.now(); examRef.current=d; setExam(d);
    queue.current=d.pending || []; setMarked(d.scored || 0);
    if (lastIndex.current !== d.current) {
      lastIndex.current=d.current; answerRef.current=d.question?.answer ?? ''; setAnswer(answerRef.current);
      blob.current=null; stopping.current=null; autoRecord.current=false; playedHere.current=false; toneState.current=''; setStage(''); 
    }
    setScreen(d.status === 'scored' ? 'results' : d.status === 'submitted' ? 'marking' : 'exam');
  },[]);
  useEffect(()=> { if(user) api().then(setMeta).catch(e=>setError(e.message)); },[user,api]);
  useEffect(()=> { if(!user)return;const id=new URLSearchParams(window.location.search).get('attemptId');if(id)api(undefined,id).then(apply).catch(e=>setError(e.message)); },[user,api,apply]);
  useEffect(()=> { const t=setInterval(()=>setNow(Date.now()+skew.current),250); return ()=>clearInterval(t); },[]);
  useEffect(()=>()=> { stream.current?.getTracks().forEach(t=>t.stop()); closeTone(); },[]);
  useEffect(()=> { const fn=(e: BeforeUnloadEvent)=> { if(examRef.current?.status==='in_progress'){e.preventDefault();e.returnValue='';} }; window.addEventListener('beforeunload',fn); return ()=>window.removeEventListener('beforeunload',fn); },[]);

  const speakTone = async () => {
    const index=examRef.current?.current; toneState.current='playing'; await startTone();
    if(examRef.current?.current===index) toneState.current='done';
  };
  const connectMic = async () => {
    if (stream.current?.active) return stream.current;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('Use a browser with microphone recording support over HTTPS.');
    stream.current=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
    return stream.current;
  };
  const startRecording = async () => {
    try {
      const s=await connectMic(); const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(m=>MediaRecorder.isTypeSupported(m));
      const r=new MediaRecorder(s,mime ? {mimeType:mime} : undefined); recorder.current=r; const chunks: BlobPart[]=[];
      r.ondataavailable=e=> { if(e.data.size) chunks.push(e.data); };
      stopping.current=new Promise<Blob>(resolve=> { r.onstop=()=> { const b=new Blob(chunks,{type:r.mimeType || 'audio/webm'}); blob.current=b; resolve(b); }; });
      r.start(500);
    } catch(e) {setError(e instanceof Error ? e.message : 'Microphone access failed.'); setStage('mic'); }
  };
  const stopRecording = async () => {
    if(recorder.current?.state==='recording') recorder.current.stop();
    return stopping.current ? await stopping.current : blob.current;
  };
  // Staff see what students see: PTE Studio > Admin > Errors.
  useEffect(()=>{ if(!error||!user)return; const ex=examRef.current; void user.getIdToken().then(t=>fetch('/api/site-errors',{method:'POST',keepalive:true,headers:{Authorization:`Bearer ${t}`,'Content-Type':'application/json'},body:JSON.stringify({kind:'mock',site:'smartlabs.lk',message:error,where:window.location.pathname,brave:'brave' in navigator,detail:ex?.question?`question ${ex.current+1}, ${ex.question.type}`:screen})})).catch(()=>{}); },[error]);
  const [askRestart,setAskRestart] = useState(false);
  const latest = meta?.history?.find((h:any)=>h.id===meta.attemptId)?.status;
  const begin = async (resume = false, restart?: string) => {
    setBusy(true);setError('');
    wakeTone();
    try { await connectMic(); const d=resume && meta?.attemptId ? await api(undefined,meta.attemptId) : await api({action:'start',mock,restart}); apply(d); }
    catch(e){setError((e as Error).message);} finally {setBusy(false);}
  };
  const advance = useCallback(async () => {
    if(moving.current || !examRef.current?.question) return;
    moving.current=true;setBusy(true);setError('');
    try {
      const ex=examRef.current;
      if(speakingTask(ex.question.type)) {
        const b=await stopRecording();
        if(b?.size) { const form=new FormData();form.set('attemptId',ex.id);form.set('index',String(ex.current));form.set('audio',b,'response.webm'); await api(undefined,undefined,form); }
      }
      const d=await api({action:'save',attemptId:ex.id,index:ex.current,answer:answerRef.current,advance:true});
      apply(d);
    }catch(e){setError((e as Error).message);}finally{moving.current=false;setBusy(false);}
  },[api,apply]); // refs keep the recording and current answer available to timer callbacks
  const leave = async () => {
    setBusy(true);
    try {
      const ex=examRef.current, b=speakingTask(ex.question.type)?await stopRecording():null;
      if(b?.size){const form=new FormData();form.set('attemptId',ex.id);form.set('index',String(ex.current));form.set('audio',b,'response.webm');await api(undefined,undefined,form);
        await api({action:'save',attemptId:ex.id,index:ex.current,answer:'',advance:true});} // a recorded question is finished, so coming back cannot record over it
      else if(!speakingTask(ex.question.type))await api({action:'save',attemptId:ex.id,index:ex.current,answer:answerRef.current});
      examRef.current=null; window.location.href='/mock-tests';
    } catch(e){setError((e as Error).message);setBusy(false);}
  };
  // Staff test mode only (server rejects others): fill the correct answer and move on without waiting for audio or timers.
  // all: fill every empty answer and hand the test in. Before the test starts it also starts it.
  const staffSkip = useCallback(async (all = false) => {
    if(moving.current || !all && !examRef.current?.question) return;
    moving.current=true;setBusy(true);setError('');
    try {
      audio.current?.pause(); await stopRecording();
      const ex=examRef.current?.question?examRef.current:await api({action:'start',mock});
      apply(await api({action:'autofill',attemptId:ex.id,index:ex.current,all}));
    }catch(e){setError((e as Error).message);}finally{moving.current=false;setBusy(false);}
  },[api,apply,mock]); // eslint-disable-line react-hooks/exhaustive-deps

  // Durable, bounded background scoring: each request is awaited by the server before returning.
  // Only one AI worker runs per attempt; a server lease also protects across tabs.
  useEffect(()=> {
    if(!exam?.id || !['exam','marking'].includes(screen))return;
    let cancelled=false;
    const tick=async()=> {
      if(working.current || cancelled)return;
      working.current=true;
      try {
        const ex=examRef.current;
        const index=queue.current[0];
        if(index!==undefined) {
          await api({action:'score',attemptId:ex.id,index});
          const d=await api(undefined,ex.id);
          queue.current=d.pending;setMarked(d.scored);setMarkingError('');
          if(d.current!==examRef.current.current || d.status!==examRef.current.status) apply(d);
        } else if(ex.status==='submitted') { const d=await api({action:'finish',attemptId:ex.id});apply(d); }
      }catch(e){setMarkingError((e as Error).message);}finally{working.current=false;}
    };
    void tick();const t=setInterval(()=>void tick(),4000);return()=>{cancelled=true;clearInterval(t);};
  },[exam?.id,screen,api,apply]);

  useEffect(()=> {
    if(screen!=='exam' || !exam?.question)return;
    const t=setInterval(async()=> {
      if(moving.current || speakingTask(examRef.current.question.type))return;
      try {await api({action:'save',attemptId:examRef.current.id,index:examRef.current.current,answer:answerRef.current});}
      catch{/* the next save, or Next, tries again */}
    },3000);return()=>clearInterval(t);
  },[screen,exam?.current,api]);

  const referenceEnded = async () => {
    const ex=examRef.current;
    if(!speakingTask(ex.question.type))return;
    if(!FULL_TASKS.find(t=>t.type===ex.question.type)?.prepare) { await speakTone(); if(examRef.current.current!==ex.current)return; }
    try { const d=await api({action:'respond',attemptId:ex.id,index:ex.current});apply(d); }
    catch(e){setError((e as Error).message);}
  };
  const playReference = async () => {
    const ex=examRef.current;
    if(playedHere.current || ex.question.played)return;
    playedHere.current=true;setStage('listening');
    try {await api({action:'play',attemptId:ex.id,index:ex.current});await audio.current?.play();}
    catch(e){setError((e as Error)?.name==='NotAllowedError'?'Your browser stopped the sound from starting by itself. Click the play button below. Next time, use Chrome, Edge, Opera or Opera GX.':'Audio could not start. Click the play button below.');setStage('blocked');}
  };
  useEffect(()=> {
    if(screen!=='exam' || !exam?.question || exam.current!==examRef.current?.current)return; // the last check: an old render must not act on the next question
    const q=exam.question;
    if(q.audioUrl && !q.played && !playedHere.current) {
      if(now<exam.questionStartedAt+(FULL_TASKS.find(t=>t.type===q.type)?.look||0)*1000)setStage('look');
      else void playReference();
      return;
    }
    if(speakingTask(q.type)) {
      if(q.audioUrl && !q.responseStartsAt) {if(q.played && !playedHere.current)setStage('interrupted');return;}
      const spec=FULL_TASKS.find(t=>t.type===q.type)!;
      const starts=q.responseStartsAt || exam.questionStartedAt+spec.prepare*1000;
      // The beep fills the last half second of preparation, so it takes no answer time and is not recorded.
      if(now>=starts-500 && !toneState.current && !moving.current)void speakTone();
      if(now<starts){setStage('prepare');}
      else if(!autoRecord.current && toneState.current==='done' && !moving.current){autoRecord.current=true;setStage('record');void startRecording();}
    }
    if(now>=Math.min(exam.questionEndsAt,exam.partEndsAt) && !moving.current)void advance();
  },[screen,exam?.current,exam?.question?.responseStartsAt,now,advance]);

  const title=`PTE Academic Full Mock Test ${mock}`, home='/mock-tests', open=(id:string)=>void api(undefined,id).then(apply).catch(e=>setError(e.message));
  const problem=error && <div className="alert" role="alert"><Ic n="info"/>{error}</div>;
  if(!user && !isUserLoading) return <Layer><div className="center"><div className="card"><h2>Sign in to take your full mock</h2><p style={{margin:'12px 0 20px'}}>Your answers, recordings and report stay connected to your account.</p><Link className="xbtn fill" href={`/login?redirect=/mock/full-${mock}`}>Sign in</Link></div></div></Layer>;
  if(!meta) return <div className="min-h-screen">{user && error && <Layer><div className="center"><div className="card">{problem}<Link className="xbtn" href={home}>Back to mock tests</Link></div></div></Layer>}</div>;

  if(screen==='results' && exam) return <FullMockReport exam={exam} meta={meta} api={api} busy={busy} problem={problem} onRemark={async part=>{
    setBusy(true);setError('');try{apply(await api({action:'rescore',attemptId:exam.id,part}));}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }}/>;
  if(screen==='marking' && exam) return <Grading marked={marked} total={exam.total} note={markingError && `${markingError} Marking will try again by itself. No extra credit is used.`}><Link className="xbtn" href={home}>Back to mock tests</Link></Grading>;

  if(screen==='exam' && exam?.question) {
    const q=exam.question, spec=meta.tasks.find((t:any)=>t.type===q.type), replay=()=>{audio.current?.play().then(()=>{setStage('listening');setError('');}).catch(()=>setError('Check your audio device and try again.'));};
    return <>{q.audioUrl&&<audio key={exam.current} ref={audio} src={q.audioUrl} preload="auto" onEnded={()=>{setStage('');void referenceEnded();}} onError={()=>setError('The question audio could not load. Your answer is saved. Check your connection.')}/>}
      <ExamScreen key={`q${exam.current}`} {...{title,answer,stage,busy,problem}} tasks={meta.tasks} parts={meta.parts} current={exam.current} total={exam.total} q={{...q,played:q.played||playedHere.current}} onChange={change} audio={audio.current} stream={stream.current}
        left={{part:exam.partEndsAt-now,question:exam.questionEndsAt-now,look:exam.questionStartedAt+(spec.look||0)*1000-now,prepare:(q.responseStartsAt||exam.questionStartedAt+spec.prepare*1000)-now}}
        extra={meta.staff&&<StaffFill busy={busy} onNext={()=>void staffSkip()} onAll={meta.admin?()=>void staffSkip(true):undefined}/>}
        onNext={()=>void advance()} onExit={()=>void leave()} onPlay={replay} onContinue={()=>void referenceEnded()} onMic={()=>{setError('');autoRecord.current=false;}}/></>;
  }

  const last=latest==='in_progress'||latest==='submitted'?latest:null, free=meta.credits.unlimited, none=!free&&meta.credits.remaining<1, past=(meta.history||[]).filter((h:any)=>h.status==='scored').slice(0,3);
  const first=<><div className="tip" style={{marginTop:24}}><Ic n={last?'save':'info'}/><div>{last ? <><h3>{last==='submitted'?'Your last test is being marked':'You have a test in progress'}</h3>{last==='submitted'?'Your results open when they are ready.':'Your answers are saved. Continuing uses no extra credit. The timer kept running.'}<br/><button className="txtbtn" disabled={busy} onClick={()=>last==='submitted'?open(meta.attemptId):void begin(true)}>{busy?'Opening…':last==='submitted'?'See my marking':'Continue my test'}</button>{last==='in_progress'&&!none&&meta.aiReady!==false&&<> · <button className="txtbtn" disabled={busy} onClick={()=>setAskRestart(true)}>Start again{free?'':' (1 credit)'}</button></>}</>
    : meta.aiReady===false ? <><h3>AI marking is not available right now</h3>Please come back later. No credit is used.</> : none ? <><h3>You need 1 mock credit</h3>You can look at the steps, but you cannot start yet.<br/><Link className="txtbtn" href={home}>Get a mock credit</Link></> : <><h3>{free?'Your plan covers this test':`You have ${meta.credits.remaining} mock credit${meta.credits.remaining===1?'':'s'}`}</h3>{free?'AI marking is included.':'Starting uses 1 mock credit. AI marking is included.'}</>}</div></div>
    {meta.admin&&last!=='submitted'&&meta.aiReady!==false&&!none&&<AdminStart busy={busy} onAll={()=>void staffSkip(true)} onStart={()=>void begin(!!last)}/>}
    {past.length>0&&<div className="links" style={{marginTop:12}}>{past.map((h:any)=><button key={h.id} className="txtbtn" onClick={()=>open(h.id)}>Results of {new Date(h.createdAt).toLocaleDateString()}: {h.results?.overall}</button>)}</div>}</>;
  return <><StartScreens {...{title,first,busy,problem}} tasks={meta.tasks} parts={meta.parts} canStart={!!last||(meta.aiReady!==false&&!none)} credit={last?'This opens your unfinished test. No extra credit is used.':free?'Your plan covers this test.':'The test uses 1 mock credit when the timer starts.'} onExit={()=>{window.location.href=home;}} onStart={()=>void begin(!!last)}/>
    {askRestart&&last&&<Layer cls="only"><Ask icon="info" title="Start again from question 1?" no="Keep my test" yes="Yes, start again" onNo={()=>setAskRestart(false)} onYes={()=>{setAskRestart(false);void begin(false,meta.attemptId);}}>Your unfinished test will close and you cannot go back to it. {free?'':`This uses 1 of your ${meta.credits.remaining} mock credits. `}The timer starts now.</Ask></Layer>}</>;
}
