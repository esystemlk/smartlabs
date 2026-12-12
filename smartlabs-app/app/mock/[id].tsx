import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getAttempt, playAudio, saveAnswer, submitMock, TASK_LABEL, type MockAttemptView } from '@/api/mock';
import { PromptPlayer } from '@/audio/player';
import { CircularScore, PrimaryButton, PromptPanel, Textarea } from '@/ui/web';
import { C, SHADOW } from '@/theme';

type Phase = 'loading' | 'question' | 'marking' | 'result' | 'error';
const AUDIO = new Set(['summarize-spoken-text', 'write-from-dictation']);

/** One writing mock attempt: questions under the server's clock, then marking, then the result. */
export default function MockRunner() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('loading');
  const [view, setView] = useState<MockAttemptView | null>(null);
  const [error, setError] = useState('');
  const [answer, setAnswer] = useState('');
  const [left, setLeft] = useState(0);
  const [plays, setPlays] = useState(0);
  const [audioState, setAudioState] = useState<'idle' | 'loading' | 'error'>('idle');
  const offset = useRef(0); // server clock minus device clock
  const moving = useRef(false);
  const player = useRef(new PromptPlayer());
  const cur = view?.current ?? null;

  const mark = useCallback(async () => {
    setPhase('marking');
    try {
      await submitMock(id);
      setView(await getAttempt(id));
      setPhase('result');
    } catch (e) {
      setError((e as Error).message);
      setPhase('error');
    }
  }, [id]);

  const load = useCallback(async () => {
    try {
      const v = await getAttempt(id);
      offset.current = v.serverNow - Date.now();
      setView(v);
      if (v.attempt.status === 'scored') return setPhase('result');
      if (v.attempt.status !== 'in_progress' || !v.current) return void mark();
      setAnswer(v.current.answer);
      setPlays(v.current.playsUsed);
      setAudioState('idle');
      setPhase('question');
    } catch (e) {
      setError((e as Error).message);
      setPhase('error');
    } finally {
      moving.current = false;
    }
  }, [id, mark]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const p = player.current; return () => { p.unload(); }; }, []);

  const next = useCallback(async () => {
    if (!cur || moving.current) return;
    moving.current = true;
    player.current.unload();
    try {
      const r = await saveAnswer(id, cur.index, answer, true);
      if (r.finished) { moving.current = false; return void mark(); }
    } catch {
      // The server clock still moves on; reloading picks up wherever it is now.
    }
    load();
  }, [cur, id, answer, load, mark]);

  // Countdown from the server deadline; time up moves on like the website.
  useEffect(() => {
    if (phase !== 'question' || !cur?.deadlineAt) return;
    const tick = () => {
      const ms = cur.deadlineAt - (Date.now() + offset.current);
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0) next();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase, cur, next]);

  // Quiet autosave, so a dropped connection or closed app loses at most a few seconds.
  useEffect(() => {
    if (phase !== 'question' || !cur || answer === cur.answer) return;
    const t = setTimeout(() => { saveAnswer(id, cur.index, answer).catch(() => {}); }, 4000);
    return () => clearTimeout(t);
  }, [answer, phase, cur, id]);

  const onPlay = async () => {
    if (!cur || plays >= 1) return;
    setAudioState('loading');
    try {
      await playAudio(id, cur.index);
      setPlays(1);
      await player.current.prepare({ audioUrl: cur.audioUrl });
      await player.current.play();
      setAudioState('idle');
    } catch (e) {
      setError((e as Error).message);
      setAudioState('error');
    }
  };

  if (phase === 'loading' || phase === 'marking') {
    return (
      <SafeAreaView style={[s.safe, s.center]}>
        <ActivityIndicator size="large" color={C.ink} />
        <Text style={s.centerTitle}>{phase === 'marking' ? 'Marking your answers' : 'Loading your test'}</Text>
        {phase === 'marking' ? <Text style={s.centerSub}>This can take up to 3 minutes. Keep the app open.</Text> : null}
      </SafeAreaView>
    );
  }

  if (phase === 'error') {
    return (
      <SafeAreaView style={[s.safe, s.center]}>
        <Ionicons name="cloud-offline-outline" size={40} color={C.redText} />
        <Text style={s.centerTitle}>Something went wrong</Text>
        <Text style={s.centerSub}>{error} Your answers are saved.</Text>
        <View style={{ width: '100%', gap: 10, marginTop: 8 }}>
          <PrimaryButton label="Try again" accent={C.ink} icon="refresh" onPress={() => { setPhase('loading'); load(); }} />
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={s.ghost}><Text style={s.ghostText}>Back to tests</Text></Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'result' && view) {
    const o = view.attempt.overall;
    return (
      <SafeAreaView style={s.safe}>
        <ScrollView contentContainerStyle={s.content}>
          <Text style={s.eyebrow}>{view.attempt.mockTitle ?? 'Mock test'}</Text>
          <View style={s.resultCard}>
            <CircularScore value={o?.band ?? '–'} max={90} label="Writing" accent={C.blue} />
            <Text style={s.bandLabel}>{o?.label ?? 'Not scored'}</Text>
            {o?.partial ? <Text style={s.partial}>{o.totalTasks - o.scoredTasks} answer(s) couldn't be marked, so they were left out of this score.</Text> : null}
          </View>
          <Text style={s.h2}>Your answers</Text>
          {(view.attempt.taskScores ?? []).map((t, i) => {
            const pct = Math.round(t.percent);
            const color = t.scoreFailed ? C.faint : pct >= 70 ? C.green : pct >= 45 ? C.yellow : C.red;
            return (
              <View key={i} style={s.taskRow}>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={s.taskTop}>
                    <Text style={s.taskLabel}>{i + 1}. {TASK_LABEL[t.taskType]}</Text>
                    <Text style={s.taskPct}>{t.scoreFailed ? 'Not marked' : t.detail?.skipped ? 'Skipped' : `${pct}%`}</Text>
                  </View>
                  <View style={s.track}><View style={[s.fill, { width: `${t.scoreFailed ? 0 : pct}%`, backgroundColor: color }]} /></View>
                </View>
              </View>
            );
          })}
          <PrimaryButton label="Done" accent={C.ink} icon="checkmark" onPress={() => router.replace('/(tabs)/tests')} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!cur) return null;
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;
  const urgent = left <= 30;
  const audio = AUDIO.has(cur.taskType);

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.bar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Leave test, the clock keeps running" onPress={() => router.back()} style={s.round}>
            <Ionicons name="close" size={20} color={C.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={s.barTitle}>Question {cur.index + 1} of {cur.total}</Text>
            <View style={s.track}><View style={[s.fill, { width: `${((cur.index + 1) / cur.total) * 100}%`, backgroundColor: C.blueFill }]} /></View>
          </View>
          <View style={[s.timer, { backgroundColor: urgent ? C.redTint : left <= 120 ? C.yellowTint : C.white }]}>
            <Ionicons name="time-outline" size={16} color={urgent ? C.redText : C.ink} />
            <Text style={[s.timerText, { color: urgent ? C.redText : C.ink }]}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View>
            <Text style={s.eyebrow}>{cur.label}</Text>
            <Text style={s.instructions}>{cur.instructions}</Text>
          </View>

          {audio ? (
            <View style={s.audioCard}>
              <Pressable
                accessibilityRole="button"
                onPress={onPlay}
                disabled={plays >= 1 || audioState === 'loading' || !cur.audioUrl}
                style={[s.play, { backgroundColor: plays >= 1 || !cur.audioUrl ? C.track : C.red }]}
              >
                {audioState === 'loading' ? <ActivityIndicator color={C.white} /> : <Ionicons name={plays >= 1 ? 'checkmark' : 'play'} size={24} color={plays >= 1 ? C.slate : C.white} />}
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={s.audioTitle}>{!cur.audioUrl ? 'Audio unavailable' : plays >= 1 ? 'Audio played' : 'Play the audio'}</Text>
                <Text style={s.audioSub}>{audioState === 'error' ? error : 'It plays once, as in the real exam.'}</Text>
              </View>
            </View>
          ) : (
            <PromptPanel label={cur.title || 'Prompt'} text={cur.content} accent={C.blue} />
          )}

          <Textarea
            accessibilityLabel="Your answer"
            value={answer}
            onChangeText={setAnswer}
            placeholder={cur.taskType === 'write-from-dictation' ? 'Type the sentence you hear' : 'Type your answer'}
            minHeight={cur.taskType === 'write-essay' ? 260 : cur.taskType === 'write-from-dictation' ? 90 : 160}
            autoCorrect={false}
            spellCheck={false}
            autoCapitalize="sentences"
          />
          <Text style={s.words}>{words} words</Text>
          <PrimaryButton label={cur.index + 1 === cur.total ? 'Finish and mark' : 'Next question'} accent={C.ink} onPress={next} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  centerTitle: { fontSize: 19, fontWeight: '800', color: C.ink, textAlign: 'center', marginTop: 6 },
  centerSub: { fontSize: 14, color: C.slate, textAlign: 'center', lineHeight: 20 },
  ghost: { height: 50, alignItems: 'center', justifyContent: 'center' },
  ghostText: { color: C.ink, fontWeight: '800', fontSize: 15 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', ...SHADOW },
  barTitle: { fontSize: 13, fontWeight: '800', color: C.ink, marginBottom: 6 },
  track: { height: 8, borderRadius: 4, backgroundColor: C.track, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 42, paddingHorizontal: 12, borderRadius: 21, ...SHADOW, shadowOpacity: 0.05 },
  timerText: { fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  content: { padding: 20, paddingBottom: 40, gap: 14, width: '100%', maxWidth: 720, alignSelf: 'center' },
  eyebrow: { fontSize: 13, fontWeight: '800', color: C.blue, textTransform: 'uppercase', letterSpacing: 0.6 },
  instructions: { fontSize: 14, color: C.slate, lineHeight: 20, marginTop: 4 },
  audioCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24, backgroundColor: C.white, ...SHADOW, shadowOpacity: 0.06 },
  play: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  audioTitle: { fontSize: 15, fontWeight: '800', color: C.ink },
  audioSub: { fontSize: 12, fontWeight: '600', color: C.slate, marginTop: 2 },
  words: { alignSelf: 'flex-end', fontSize: 12, fontWeight: '700', color: C.slate, marginTop: -6 },
  resultCard: { alignItems: 'center', gap: 8, padding: 24, borderRadius: 28, backgroundColor: C.white, ...SHADOW },
  bandLabel: { fontSize: 18, fontWeight: '800', color: C.ink },
  partial: { fontSize: 13, color: C.yellowText, textAlign: 'center', backgroundColor: C.yellowTint, padding: 10, borderRadius: 14 },
  h2: { fontSize: 17, fontWeight: '800', color: C.ink, marginTop: 4 },
  taskRow: { padding: 14, borderRadius: 20, backgroundColor: C.white, ...SHADOW, shadowOpacity: 0.05 },
  taskTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  taskLabel: { flex: 1, fontSize: 14, fontWeight: '700', color: C.ink },
  taskPct: { fontSize: 14, fontWeight: '800', color: C.ink },
});
