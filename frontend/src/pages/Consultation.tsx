import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  AudioLines,
  Check,
  CircleAlert,
  Globe,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { PageHeader, Badge, Button, Panel, PanelHeader } from '@/components/shared/ui';
import { toast } from '@/components/shared/Toast';
import { useAppStore } from '@/stores/useAppStore';
import {
  DEMO_UTTERANCES,
  detectLanguage,
  extractFacts,
  getSpeechRecognition,
  nextQuestion,
  type ExtractedCandidate,
  type SpeechRecognitionLike,
} from '@/services/voice/extraction';
import { evaluateRegulatory, formatCrore, formatState, PATHWAY_LABEL } from '@/services/regulatory/engine';
import type { BusinessProfile, ChatMessage } from '@/types';
import { cn, fmtDate } from '@/utils';

type VoiceState =
  | 'idle'
  | 'permission'
  | 'listening'
  | 'recording'
  | 'processing'
  | 'transcribing'
  | 'extracting'
  | 'awaiting_confirmation'
  | 'generating'
  | 'error';

const STATE_COPY: Record<VoiceState, { label: string; hint: string }> = {
  idle: { label: 'Idle', hint: 'Start a voice consultation or use the text fallback.' },
  permission: { label: 'Microphone permission', hint: 'Waiting for browser permission to use the microphone.' },
  listening: { label: 'Listening', hint: 'Microphone armed. Press record to begin.' },
  recording: { label: 'Recording', hint: 'Capturing audio. Press stop when you finish speaking.' },
  processing: { label: 'Processing', hint: 'Preparing the recording for transcription.' },
  transcribing: { label: 'Transcribing', hint: 'Turning speech into text.' },
  extracting: { label: 'Extracting facts', hint: 'Detecting business facts and values that need confirmation.' },
  awaiting_confirmation: { label: 'Awaiting owner confirmation', hint: 'Confirm or reject extracted facts. Values are not saved until you confirm.' },
  generating: { label: 'Generating response', hint: 'Updating the business twin and preparing the next question.' },
  error: { label: 'Error / retry', hint: 'Something needs your attention.' },
};

function Waveform({ active, analyser, tone }: { active: boolean; analyser: AnalyserNode | null; tone: 'accent' | 'gold' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, rect.width * dpr);
      canvas.height = Math.max(1, rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const bars = 56;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    const draw = (t: number) => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);
      const gap = 3;
      const bw = Math.max(2, (w - gap * (bars - 1)) / bars);
      const color = tone === 'gold' ? '233,184,95' : '200,240,101';
      if (analyser && data) analyser.getByteFrequencyData(data);
      for (let i = 0; i < bars; i += 1) {
        let level: number;
        if (active) {
          if (data && analyser) {
            const idx = Math.floor((i / bars) * data.length * 0.65);
            level = 0.12 + (data[idx] / 255) * 0.88;
          } else {
            const center = 1 - Math.abs(i - bars / 2) / (bars / 2);
            level = 0.15 + Math.abs(Math.sin(t / 420 + i * 0.55)) * 0.55 * center + Math.abs(Math.sin(t / 190 + i * 1.3)) * 0.2 * center;
          }
        } else {
          level = 0.08 + Math.abs(Math.sin(i * 0.7)) * 0.05;
        }
        const bh = Math.max(3, level * h);
        const x = i * (bw + gap);
        const y = (h - bh) / 2;
        ctx.fillStyle = `rgba(${color},${active ? 0.35 + level * 0.55 : 0.22})`;
        ctx.beginPath();
        ctx.roundRect(x, y, bw, bh, Math.min(bw / 2, 3));
        ctx.fill();
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, [active, analyser, tone]);

  return <canvas ref={canvasRef} className="h-20 w-full" aria-hidden />;
}

function SpeakerAvatar({ role }: { role: ChatMessage['role'] }) {
  if (role === 'owner') {
    return (
      <span         className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-gold/25 bg-gold/10 text-[10px] font-semibold text-gold">
        LA
      </span>
    );
  }
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-accent/25 bg-accent/10 text-accent">
      <Sparkles size={13} />
    </span>
  );
}

export function Consultation() {
  const profile = useAppStore((s) => s.profile);
  const documents = useAppStore((s) => s.documents);
  const caseId = useAppStore((s) => s.caseId);
  const messages = useAppStore((s) => s.messages);
  const addMessage = useAppStore((s) => s.addMessage);
  const confirmCandidate = useAppStore((s) => s.confirmCandidate);
  const confirmCandidates = useAppStore((s) => s.confirmCandidates);
  const logAudit = useAppStore((s) => s.logAudit);
  const logActivity = useAppStore((s) => s.logActivity);
  const autoPlay = useAppStore((s) => s.settings.autoPlay);

  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [liveTranscript, setLiveTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [language, setLanguage] = useState('Not detected');
  const [demoActive, setDemoActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [textInput, setTextInput] = useState('');
  const [textError, setTextError] = useState('');
  const [demoChoice, setDemoChoice] = useState(0);
  const [activeMsgId, setActiveMsgId] = useState<string | null>(null);
  const [extractingCandidates, setExtractingCandidates] = useState<ExtractedCandidate[]>([]);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [analyserTick, setAnalyserTick] = useState(0);

  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef('');
  const demoTimersRef = useRef<number[]>([]);
  const elapsedTimerRef = useRef<number | null>(null);
  const flowTimersRef = useRef<number[]>([]);
  const recordingStartRef = useRef(0);
  const liveTranscriptRef = useRef('');
  const transcriptScrollRef = useRef<HTMLDivElement>(null);

  const recognitionAvailable = useMemo(() => !!getSpeechRecognition(), []);
  const micAvailable = useMemo(() => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia, []);

  liveTranscriptRef.current = liveTranscript;

  const clearTimers = useCallback(() => {
    demoTimersRef.current.forEach((t) => window.clearTimeout(t));
    demoTimersRef.current = [];
    flowTimersRef.current.forEach((t) => window.clearTimeout(t));
    flowTimersRef.current = [];
    if (elapsedTimerRef.current) window.clearInterval(elapsedTimerRef.current);
    elapsedTimerRef.current = null;
  }, []);

  const releaseMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        /* noop */
      }
      recognitionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    setAnalyserTick((t) => t + 1);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      releaseMic();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [clearTimers, releaseMic]);

  useEffect(() => {
    const el = transcriptScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, voiceState]);

  const speak = (msg: ChatMessage) => {
    if (!('speechSynthesis' in window)) {
      toast('info', 'Playback unavailable', 'This browser does not support speech synthesis.');
      return;
    }
    if (playingId === msg.id) {
      window.speechSynthesis.cancel();
      setPlayingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(msg.text.replace(/[“”]/g, '"'));
    u.lang = 'en-IN';
    u.rate = 0.98;
    u.onend = () => setPlayingId(null);
    u.onerror = () => setPlayingId(null);
    setPlayingId(msg.id);
    window.speechSynthesis.speak(u);
  };

  const startElapsed = () => {
    recordingStartRef.current = Date.now();
    setElapsed(0);
    elapsedTimerRef.current = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - recordingStartRef.current) / 1000));
    }, 250);
  };

  const runExtraction = (transcript: string, isDemo: boolean) => {
    const lang = detectLanguage(transcript);
    setLanguage(lang);
    setVoiceState('transcribing');
    const t1 = window.setTimeout(() => {
      setVoiceState('extracting');
      const found = extractFacts(transcript);
      setExtractingCandidates(found);
      const ownerMsgId = addMessage({
        role: 'owner',
        text: transcript,
        language: lang,
        demo: isDemo,
        factCandidates: found.map((c) => ({ label: c.label, value: c.value, field: c.field, status: 'pending' as const })),
      });
      setActiveMsgId(ownerMsgId);
      logAudit('VOICE_TRANSCRIBED', `${isDemo ? 'Demo transcription' : 'Browser speech input'} · ${lang} · ${found.length} fact candidate(s)`, 'Voice consultation');
      const moneyCandidate = found.find((c) => c.field === 'turnoverCrore');
      if (moneyCandidate) {
        addMessage({
          role: 'niyamsetu',
          text: `I heard ${formatCrore(Number(moneyCandidate.value))} annual turnover. Is that correct? I will not use the number as a confirmed fact until you confirm it.`,
          language: 'en-IN',
        });
      }
      const t2 = window.setTimeout(() => {
        if (found.length > 0) {
          setVoiceState('awaiting_confirmation');
        } else {
          setVoiceState('idle');
          addMessage({
            role: 'niyamsetu',
            text: 'I could not find a business fact to extract from that statement. You can tell me your turnover, whether the premises is rented, how many people work there, or your state and district — or type it in the fallback box.',
            language: lang,
          });
        }
      }, 620);
      flowTimersRef.current.push(t2);
    }, 720);
    flowTimersRef.current.push(t1);
  };

  const stopRecording = (explicitTranscript?: string) => {
    if (elapsedTimerRef.current) {
      window.clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
    demoTimersRef.current.forEach((t) => window.clearTimeout(t));
    demoTimersRef.current = [];
    let transcript = (explicitTranscript ?? finalTranscriptRef.current ?? liveTranscriptRef.current).trim();
    const usedDemo = demoActive || !transcript;
    if (!transcript) {
      if (demoActive) {
        transcript = DEMO_UTTERANCES[demoChoice].text;
      } else {
        // no speech captured: clearly label fallback to demo utterance
        transcript = DEMO_UTTERANCES[demoChoice].text;
        setDemoActive(true);
        toast('info', 'Demo transcription used', 'No live speech was captured. The selected demo statement is used and labelled as demo.');
      }
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        /* noop */
      }
    }
    setLiveTranscript(transcript);
    setInterim('');
    finalTranscriptRef.current = '';
    setVoiceState('processing');
    const t = window.setTimeout(() => runExtraction(transcript, usedDemo), 560);
    flowTimersRef.current.push(t);
  };

  const playDemoUtterance = (index: number) => {
    if (voiceState === 'processing' || voiceState === 'transcribing' || voiceState === 'extracting' || voiceState === 'generating' || voiceState === 'permission') return;
    clearTimers();
    setDemoChoice(index);
    setDemoActive(true);
    setErrorMsg('');
    setActiveMsgId(null);
    setExtractingCandidates([]);
    finalTranscriptRef.current = '';
    setLiveTranscript('');
    setInterim('');
    setVoiceState('recording');
    startElapsed();
    const utterance = DEMO_UTTERANCES[index].text;
    setLanguage(detectLanguage(utterance));
    const words = utterance.split(' ');
    let shown = 0;
    const tick = () => {
      shown += 1;
      const partial = words.slice(0, shown).join(' ');
      setLiveTranscript(partial);
      if (shown < words.length) {
        const t = window.setTimeout(tick, 165 + (shown % 3) * 35);
        demoTimersRef.current.push(t);
      } else {
        const t = window.setTimeout(() => stopRecording(utterance), 380);
        demoTimersRef.current.push(t);
      }
    };
    const t0 = window.setTimeout(tick, 240);
    demoTimersRef.current.push(t0);
  };

  const beginListening = async () => {
    setErrorMsg('');
    setActiveMsgId(null);
    setVoiceState('permission');
    if (!micAvailable) {
      setVoiceState('listening');
      setDemoActive(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      try {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          audioCtxRef.current = ctx;
          if (ctx.state === 'suspended') await ctx.resume();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.72;
          source.connect(analyser);
          analyserRef.current = analyser;
          setAnalyserTick((t) => t + 1);
        }
      } catch {
        analyserRef.current = null;
      }
      setDemoActive(!recognitionAvailable);
      setVoiceState('listening');
    } catch {
      releaseMic();
      setVoiceState('error');
      setErrorMsg('Microphone permission was denied or no microphone is available. Use a demo statement below or the text fallback.');
    }
  };

  const startRecording = () => {
    if (voiceState !== 'listening') return;
    setActiveMsgId(null);
    setExtractingCandidates([]);
    setLiveTranscript('');
    setInterim('');
    finalTranscriptRef.current = '';
    setVoiceState('recording');
    startElapsed();

    if (recognitionAvailable) {
      const Ctor = getSpeechRecognition();
      if (Ctor) {
        try {
          const rec = new Ctor();
          rec.lang = 'en-IN';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (ev) => {
            let finalText = '';
            let interimText = '';
            for (let i = 0; i < ev.results.length; i += 1) {
              const res = ev.results[i];
              const txt = res[0]?.transcript ?? '';
              if (res.isFinal) finalText += txt;
              else interimText += txt;
            }
            finalTranscriptRef.current = finalText;
            setLiveTranscript(finalText + interimText);
            setInterim(interimText);
            setLanguage(detectLanguage(finalText + interimText));
          };
          rec.onerror = () => {
            finalTranscriptRef.current = '';
          };
          rec.onend = () => {
            /* handled on stop */
          };
          rec.start();
          recognitionRef.current = rec;
          setDemoActive(false);
          return;
        } catch {
          /* fall through to demo capture */
        }
      }
    }
    // no browser speech engine: demonstrate the labelled demo transcription workflow
    setDemoActive(true);
    const utterance = DEMO_UTTERANCES[demoChoice].text;
    setLanguage(detectLanguage(utterance));
    const words = utterance.split(' ');
    let shown = 0;
    const tick = () => {
      shown += 1;
      setLiveTranscript(words.slice(0, shown).join(' '));
      if (shown < words.length) {
        const t = window.setTimeout(tick, 165);
        demoTimersRef.current.push(t);
      } else {
        const t = window.setTimeout(() => stopRecording(utterance), 380);
        demoTimersRef.current.push(t);
      }
    };
    const t0 = window.setTimeout(tick, 220);
    demoTimersRef.current.push(t0);
  };

  const primaryMicAction = () => {
    if (voiceState === 'idle' || voiceState === 'error') {
      void beginListening();
    } else if (voiceState === 'listening') {
      startRecording();
    } else if (voiceState === 'recording') {
      stopRecording();
    }
  };

  const cancelSession = () => {
    clearTimers();
    releaseMic();
    setVoiceState('idle');
    setLiveTranscript('');
    setInterim('');
    setElapsed(0);
    setErrorMsg('');
    setActiveMsgId(null);
    setExtractingCandidates([]);
    setDemoActive(false);
  };

  const submitText = () => {
    const text = textInput.trim();
    if (text.length < 8) {
      setTextError('Type a statement with at least 8 characters.');
      return;
    }
    if (['processing', 'transcribing', 'extracting', 'generating', 'permission'].includes(voiceState)) return;
    clearTimers();
    releaseMic();
    setTextError('');
    setTextInput('');
    setVoiceState('processing');
    setLiveTranscript(text);
    setInterim('');
    setLanguage(detectLanguage(text));
    setDemoActive(true);
    setActiveMsgId(null);
    setExtractingCandidates([]);
    const t = window.setTimeout(() => runExtraction(text, true), 500);
    flowTimersRef.current.push(t);
  };

  const pendingMessage = activeMsgId ? messages.find((m) => m.id === activeMsgId) : null;
  const pendingCandidates = pendingMessage?.factCandidates ?? [];
  const pendingCount = pendingCandidates.filter((c) => c.status === 'pending').length;

  const finishConfirmation = (acceptAllRemaining: boolean) => {
    if (!activeMsgId || !pendingMessage) return;
    setVoiceState('generating');
    const accept = pendingCandidates.map((c) => (c.status === 'pending' ? acceptAllRemaining : false));
    const patch = confirmCandidates(activeMsgId, accept);
    const latestProfile = useAppStore.getState().profile;
    const mergedProfile: BusinessProfile = { ...latestProfile, ...patch };
    const nextDecision = evaluateRegulatory(mergedProfile, useAppStore.getState().documents, caseId);
    const confirmedLabels = pendingCandidates
      .filter((c, i) => c.status === 'confirmed' || (c.status === 'pending' && acceptAllRemaining))
      .map((c) => c.label);
    const followUp = nextQuestion(mergedProfile);
    const reply =
      `Thank you — I saved the confirmed facts${confirmedLabels.length ? `: ${confirmedLabels.join(', ')}` : ''}. ` +
      `I re-ran the deterministic ruleset against the business twin: the candidate pathway is ${PATHWAY_LABEL[nextDecision.pathway]} (${nextDecision.form}) with status “${nextDecision.businessStatus}” at ${formatCrore(mergedProfile.turnoverCrore)} turnover. ` +
      (nextDecision.status === 'determined'
        ? nextDecision.readiness === 'NEEDS_DOCUMENT_VERIFICATION'
          ? 'Next, review the document checklist and upload any missing supporting record. '
          : 'Next, prepare the mock intimation or download the readiness decision pack. '
        : nextDecision.unresolved.length
          ? `One condition is still open: ${nextDecision.unresolved[0]} `
          : '') +
      `Next question: ${followUp}`;
    const t = window.setTimeout(() => {
      const replyId = addMessage({ role: 'niyamsetu', text: reply, language: 'en-IN' });
      setVoiceState('idle');
      logActivity('voice', 'Voice consultation updated the business twin', `${confirmedLabels.join(', ') || 'No new facts'} · re-evaluated to ${PATHWAY_LABEL[nextDecision.pathway]}`);
      if (autoPlay && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(reply);
        u.lang = 'en-IN';
        window.speechSynthesis.speak(u);
      }
      toast('success', 'Facts saved to the business twin', `Candidate pathway: ${PATHWAY_LABEL[nextDecision.pathway]} (${nextDecision.form}).`);
      void replyId;
      setExtractingCandidates([]);
    }, 900);
    flowTimersRef.current.push(t);
  };

  const rejectAll = () => {
    if (!activeMsgId) return;
    const accept = pendingCandidates.map(() => false);
    confirmCandidates(activeMsgId, accept);
    setVoiceState('idle');
    addMessage({ role: 'niyamsetu', text: 'Understood — I did not save those values. You can rephrase the statement or type the correct facts in the fallback box.', language: 'en-IN' });
  };

  const busy = ['permission', 'processing', 'transcribing', 'extracting', 'generating'].includes(voiceState);
  const isRecording = voiceState === 'recording';
  const isListening = voiceState === 'listening';

  const suggestedQuestion = useMemo(() => {
    const latest = evaluateRegulatory(profile, documents, caseId);
    if (profile.isManufacturingWorkshop === null && profile.state) return 'Is this a standalone tailoring shop, or a manufacturing workshop?';
    if (latest.pendingQuestions.length) return latest.pendingQuestions[0];
    if (latest.missingDocs.length) return `Do you have the ${latest.missingDocs[0]} available to upload?`;
    if (latest.unmet.length) return 'Can you supply an alternative proof of lawful possession of the premises?';
    return 'Do you have any other supporting record for the establishment? Review the checklist in Readiness.';
  }, [profile, documents, caseId]);

  return (
    <>
      <PageHeader
        index="03"
        eyebrow="Voice Consultation"
        title={<>Say it your way. <em>We structure it.</em></>}
        subtitle="Speak or type in Telugu, Hindi, English, or a mix. NiyamSetu extracts facts, asks you to confirm numbers, updates the business twin and re-runs the deterministic rules."
        meta={
          <>
            <Badge tone={demoActive ? 'warn' : 'neutral'} dot>{demoActive ? 'Demo transcription' : recognitionAvailable && micAvailable ? 'Browser voice input' : 'Demo workflow'}</Badge>
            <Badge tone="neutral">{profile.legalName}</Badge>
          </>
        }
        actions={
          <>
            <Link to="/app/business-twin">
              <Button variant="secondary">Open business twin <ArrowRight size={13} /></Button>
            </Link>
            <Button variant="ghost" onClick={cancelSession} disabled={voiceState === 'idle' && !liveTranscript}>
              <RotateCcw size={14} /> Reset session
            </Button>
          </>
        }
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-line bg-ink/[0.02] px-4 py-3">
        <CircleAlert size={15} className="mt-0.5 shrink-0 text-warn" />
        <p className="text-xs leading-relaxed text-ink2">
          <span className="font-medium text-ink">Speech provider not connected.</span> Live speech recognition uses only the browser engine when available. Otherwise recordings use the clearly labelled demo transcription workflow. Whisper is the first candidate speech-to-text provider behind the provider abstraction; credentials are not configured in this demo, and Whisper is not claimed to handle Indian-language code-mixing perfectly. Manual typing is always available.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Main workspace */}
        <div className="space-y-4 lg:col-span-8">
          {/* Mic workspace */}
          <Panel className={cn('transition-colors', isRecording && 'border-gold/35', (isListening || busy) && 'border-accent/30')}>
            <div className="relative flex flex-col items-center gap-5 overflow-hidden px-4 py-7 sm:px-6">
              <div className="pointer-events-none absolute inset-0 grid-paper opacity-50 [mask-image:radial-gradient(55%_60%_at_50%_45%,black,transparent)]" aria-hidden />
              <div className="flex w-full flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em]',
                      isRecording ? 'border-gold/35 bg-gold/10 text-gold' : voiceState === 'error' ? 'border-danger/35 bg-danger/10 text-danger' : voiceState === 'awaiting_confirmation' ? 'border-warn/30 bg-warn/10 text-warn' : 'border-accent/25 bg-accent/10 text-accent',
                    )}
                  >
                    {(isRecording || busy) && <span className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-current" />}
                    {STATE_COPY[voiceState].label}
                  </span>
                  {isRecording && (
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-gold num">
                      <span className="h-2 w-2 animate-pulseSoft rounded-full bg-gold" /> 00:{String(elapsed).padStart(2, '0')}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-ink/[0.03] px-2 py-1 text-[10px] text-ink2">
                    <Globe size={11} /> {language}
                  </span>
                  {demoActive && <Badge tone="warn">Demo source</Badge>}
                </div>
              </div>

              <div className="relative grid place-items-center py-4">
                <span className="pointer-events-none absolute h-[148px] w-[148px] rounded-full border border-line" aria-hidden />
                <span className="pointer-events-none absolute h-[196px] w-[196px] rounded-full border border-dashed border-line" aria-hidden />
                <button
                  type="button"
                  onClick={primaryMicAction}
                  disabled={busy || voiceState === 'awaiting_confirmation'}
                  aria-label={
                    voiceState === 'idle' || voiceState === 'error'
                      ? 'Start voice consultation'
                      : voiceState === 'listening'
                        ? 'Start recording'
                        : voiceState === 'recording'
                          ? 'Stop recording'
                          : 'Please wait'
                  }
                  className={cn(
                    'relative z-10 grid h-[104px] w-[104px] place-items-center rounded-full border transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60',
                    isRecording
                      ? 'border-gold/60 bg-gold/15 text-gold shadow-[0_0_0_14px_rgba(231,180,90,0.08)]'
                      : isListening
                        ? 'border-accent/60 bg-accent/[0.12] text-accent shadow-[0_0_0_14px_rgba(200,240,101,0.07)]'
                        : 'border-lineStrong bg-elevated text-ink hover:border-accent/60 hover:text-accent',
                  )}
                >
                  {busy ? (
                    <Loader2 size={30} className="animate-spin" />
                  ) : isRecording ? (
                    <Square size={26} fill="currentColor" />
                  ) : isListening ? (
                    <Mic size={32} />
                  ) : (
                    <Mic size={32} />
                  )}
                </button>
                {isRecording && <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-gold/10" aria-hidden />}
              </div>

              <div className="text-center">
                <p className="text-[13px] font-medium text-ink">
                  {voiceState === 'idle' && 'Press the microphone to begin'}
                  {voiceState === 'permission' && 'Allow microphone access in your browser'}
                  {voiceState === 'listening' && 'Ready — press the microphone again to record'}
                  {voiceState === 'recording' && (demoActive ? 'Demo recording in progress — press stop to use it' : 'Recording — speak naturally, then press stop')}
                  {voiceState === 'processing' && 'Processing the recording…'}
                  {voiceState === 'transcribing' && 'Transcribing speech…'}
                  {voiceState === 'extracting' && 'Extracting business facts…'}
                  {voiceState === 'awaiting_confirmation' && 'Confirm the extracted facts to save them'}
                  {voiceState === 'generating' && 'Updating the business twin and re-evaluating…'}
                  {voiceState === 'error' && 'Voice input needs attention'}
                </p>
                <p className="mt-1 text-[11px] text-muted">{STATE_COPY[voiceState].hint}</p>
              </div>

              <div className="relative w-full rounded-xl border border-line bg-black/30 px-3 py-2 sm:px-4">
                <Waveform active={isRecording || (isListening && micAvailable)} analyser={analyserRef.current} tone={demoActive || isRecording ? 'gold' : 'accent'} key={analyserTick} />
              </div>

              {errorMsg && (
                <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-danger/[0.06] px-3 py-2.5" role="alert">
                  <p className="text-xs leading-relaxed text-danger">{errorMsg}</p>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => void beginListening()}><RotateCcw size={12} /> Retry</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setVoiceState('idle'); setErrorMsg(''); }}>Dismiss</Button>
                  </div>
                </div>
              )}

              <div className="flex w-full flex-wrap items-center justify-center gap-1.5 border-t border-line pt-3.5">
                <span className="mr-1 text-[11px] text-muted">Try a demo statement:</span>
                {DEMO_UTTERANCES.map((u, i) => (
                  <button
                    key={u.label}
                    type="button"
                    onClick={() => playDemoUtterance(i)}
                    disabled={busy || voiceState === 'awaiting_confirmation'}
                    className={cn(
                      'rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-45',
                      demoChoice === i ? 'border-accent/35 bg-accent/[0.07] text-accent' : 'border-line bg-ink/[0.03] text-ink2 hover:border-accent/30 hover:text-accent',
                    )}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>
          </Panel>

          {/* Conversation */}
          <Panel>
            <PanelHeader
              title="Consultation history"
              subtitle={`${messages.filter((m) => m.role !== 'system').length} messages · speaker identities and timestamps`}
              icon={<AudioLines size={15} />}
            />
            <div ref={transcriptScrollRef} className="scroll-thin max-h-[440px] space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
              {messages.map((m) => {
                if (m.role === 'system') {
                  return (
                    <div key={m.id} className="flex items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-[11px] text-muted">
                      <CircleAlert size={12} className="shrink-0" /> {m.text}
                    </div>
                  );
                }
                const isOwner = m.role === 'owner';
                return (
                  <div key={m.id} className={cn('flex items-start gap-3', isOwner && 'flex-row-reverse')}>
                    <SpeakerAvatar role={m.role} />
                    <div className={cn('min-w-0 max-w-[86%]', isOwner && 'text-right')}>
                      <div className={cn('flex flex-wrap items-center gap-2 text-[10px] text-muted', isOwner && 'justify-end')}>
                        <span className="font-medium text-ink2">{isOwner ? 'Owner' : 'NiyamSetu X'}</span>
                        <span>{fmtDate(m.at, true)}</span>
                        {m.language && <span className="rounded bg-ink/[0.04] px-1.5 py-0.5">{m.language}</span>}
                        {m.demo && <Badge tone="warn" className="!text-[9px]">Demo transcription</Badge>}
                      </div>
                      <div
                        className={cn(
                          'mt-1.5 inline-block rounded-xl border px-3.5 py-2.5 text-left text-[13px] leading-relaxed',
                          isOwner ? 'border-gold/20 bg-gold/[0.05] text-ink' : 'border-line bg-ink/[0.03] text-ink',
                        )}
                      >
                        {m.text}
                      </div>
                      {m.factCandidates && m.factCandidates.length > 0 && (
                        <div className={cn('mt-2 flex flex-wrap gap-1.5', isOwner && 'justify-end')}>
                          {m.factCandidates.map((c, i) => (
                            <span
                              key={i}
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-medium',
                                c.status === 'confirmed'
                                  ? 'border-ok/25 bg-ok/10 text-ok'
                                  : c.status === 'rejected'
                                    ? 'border-danger/25 bg-danger/10 text-danger'
                                    : 'border-warn/25 bg-warn/10 text-warn',
                              )}
                            >
                              {c.status === 'confirmed' ? <Check size={10} /> : c.status === 'rejected' ? <X size={10} /> : null}
                              {c.label}: {c.value}
                            </span>
                          ))}
                        </div>
                      )}
                      {!isOwner && (
                        <div className={cn('mt-1.5 flex items-center gap-2', isOwner && 'justify-end')}>
                          <button
                            type="button"
                            onClick={() => speak(m)}
                            className="inline-flex items-center gap-1 text-[10px] text-muted transition-colors hover:text-accent"
                            aria-label={playingId === m.id ? 'Stop playback' : 'Play message aloud'}
                          >
                            {playingId === m.id ? <Volume2 size={11} /> : <Play size={11} />} {playingId === m.id ? 'Stop' : 'Play'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Text fallback */}
            <div className="border-t border-line p-3.5 sm:px-5">
              <label htmlFor="voice-text-fallback" className="label">Text fallback — type what you would say</label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="voice-text-fallback"
                  className="input flex-1"
                  value={textInput}
                  onChange={(e) => { setTextInput(e.target.value); setTextError(''); }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      submitText();
                    }
                  }}
                  placeholder="e.g. We manufacture snacks in Telangana. Annual turnover is 2 crore."
                  disabled={['permission', 'processing', 'transcribing', 'extracting', 'generating'].includes(voiceState)}
                />
                <Button variant="primary" onClick={submitText} disabled={['permission', 'processing', 'transcribing', 'extracting', 'generating'].includes(voiceState) || voiceState === 'recording'}>
                  <Send size={14} /> Send
                </Button>
              </div>
              {textError && <p className="mt-1.5 text-xs text-danger">{textError}</p>}
              <p className="mt-1.5 text-[10px] leading-relaxed text-muted">
                Text fallback always uses the deterministic demo extractor. Type in English, Hindi, Telugu or a mix; numbers are always sent to confirmation first.
              </p>
            </div>
          </Panel>
        </div>

        {/* Right context panel */}
        <div className="space-y-4 lg:col-span-4">
          {/* Live transcription */}
          <Panel>
            <PanelHeader title="Live transcription" subtitle="Current session" icon={<Mic size={15} />} actions={<Badge tone={demoActive ? 'warn' : 'neutral'}>{demoActive ? 'Demo' : 'Browser'}</Badge>} />
            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow">Detected language</p>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink2"><Globe size={12} /> {language}</span>
              </div>
              <div className="mt-2.5 min-h-[80px] rounded-lg border border-line bg-bg/50 p-3">
                {liveTranscript || interim ? (
                  <p className="text-[13px] leading-relaxed text-ink">
                    {liveTranscript}
                    {interim && <span className="text-muted">{interim}</span>}
                  </p>
                ) : (
                  <p className="text-xs leading-relaxed text-muted">
                    {isRecording ? 'Listening for speech…' : 'The transcript appears here while you speak or while a demo statement plays.'}
                  </p>
                )}
              </div>
              {isRecording && (
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] text-muted">00:{String(elapsed).padStart(2, '0')} · {demoActive ? 'demo capture' : 'microphone capture'}</span>
                  <Button size="sm" variant="danger" onClick={() => stopRecording()}>
                    <Square size={11} fill="currentColor" /> Stop
                  </Button>
                </div>
              )}
            </div>
          </Panel>

          {/* Extracted business facts + confirmation */}
          <Panel className={cn(pendingCount > 0 && 'border-warn/30')}>
            <PanelHeader
              title="Extracted business facts"
              subtitle={pendingCount > 0 ? `${pendingCount} awaiting your confirmation` : 'Confirmed facts update the twin'}
              icon={<Sparkles size={15} />}
              actions={pendingCount > 0 ? <Badge tone="warn" dot>Confirmation required</Badge> : undefined}
            />
            <div className="space-y-2.5 p-4 sm:p-5">
              {pendingCandidates.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs leading-relaxed text-muted">
                  No extracted facts yet. Start a recording, play a demo statement, or use the text fallback.
                </p>
              ) : (
                pendingCandidates.map((c, i) => {
                  const meta = extractingCandidates.find((x) => x.field === c.field);
                  return (
                    <div
                      key={`${c.field}-${i}`}
                      className={cn(
                        'rounded-lg border px-3 py-2.5 transition-colors',
                        c.status === 'confirmed'
                          ? 'border-ok/25 bg-ok/[0.05]'
                          : c.status === 'rejected'
                            ? 'border-danger/25 bg-danger/[0.05] opacity-75'
                            : 'border-warn/30 bg-warn/[0.04]',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-muted">{c.label}</p>
                          <p className="mt-0.5 break-words text-[13px] font-medium text-ink">
                            {c.field === 'turnoverCrore' ? formatCrore(Number(c.value)) : c.value}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-muted">{c.field}</p>
                        </div>
                        {c.status === 'pending' ? (
                          <div className="flex shrink-0 gap-1">
                            <button
                              type="button"
                              onClick={() => confirmCandidate(activeMsgId!, i, true)}
                              aria-label={`Confirm ${c.label}`}
                              className="grid h-7 w-7 place-items-center rounded-md border border-ok/30 bg-ok/10 text-ok transition-colors hover:bg-ok/20"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => confirmCandidate(activeMsgId!, i, false)}
                              aria-label={`Reject ${c.label}`}
                              className="grid h-7 w-7 place-items-center rounded-md border border-danger/30 bg-danger/10 text-danger transition-colors hover:bg-danger/20"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <Badge tone={c.status === 'confirmed' ? 'ok' : 'danger'}>{c.status === 'confirmed' ? 'Confirmed' : 'Rejected'}</Badge>
                        )}
                      </div>
                      {meta?.needsConfirmation && c.status === 'pending' && (
                        <p className="mt-1.5 text-[10px] leading-relaxed text-warn">Numerical or uncertain value — confirm before saving.</p>
                      )}
                    </div>
                  );
                })
              )}

              {voiceState === 'awaiting_confirmation' && pendingCandidates.length > 0 && (
                <div className="space-y-2 rounded-lg border border-warn/25 bg-warn/[0.04] p-3">
                  <p className="text-[11px] leading-relaxed text-ink2">
                    Confirmation request: save {pendingCount > 0 ? `${pendingCount} pending fact${pendingCount > 1 ? 's' : ''}` : 'the accepted facts'} to the business twin and re-run the rules? Nothing is saved until you confirm.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="primary" onClick={() => finishConfirmation(true)}>
                      <Check size={13} /> Confirm all & continue
                    </Button>
                    <Button size="sm" variant="ghost" onClick={rejectAll}>
                      Reject all
                    </Button>
                  </div>
                  {pendingCount === 0 && (
                    <button type="button" onClick={() => finishConfirmation(false)} className="text-[11px] text-accent hover:underline">
                      Continue with individually accepted facts →
                    </button>
                  )}
                </div>
              )}
              {voiceState === 'generating' && (
                <div className="flex items-center gap-2 rounded-lg border border-accent/25 bg-accent/[0.05] px-3 py-2.5 text-xs text-accent">
                  <Loader2 size={13} className="animate-spin" /> Updating twin and re-running rules…
                </div>
              )}
            </div>
          </Panel>

          {/* Suggested next question + current twin context */}
          <Panel>
            <PanelHeader title="Suggested next question" subtitle="Based on open gaps in the current decision" icon={<Sparkles size={15} />} />
            <div className="p-4 sm:p-5">
              <p className="rounded-lg border border-line bg-ink/[0.02] px-3 py-2.5 text-[12px] leading-relaxed text-ink2">“{suggestedQuestion}”</p>
              <Button size="sm" variant="secondary" className="mt-2.5" onClick={() => { setTextInput(suggestedQuestion); setTextError(''); }}>
                Put in text fallback
              </Button>
              <div className="mt-4 border-t border-line pt-3.5">
                <p className="eyebrow mb-2">Current twin context</p>
                <dl className="space-y-1.5 text-[11px]">
                  <div className="flex justify-between gap-2"><dt className="text-muted">Turnover</dt><dd className="font-medium text-ink num">{formatCrore(profile.turnoverCrore)}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted">State</dt><dd className="font-medium text-ink">{formatState(profile)}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted">Activity</dt><dd className="max-w-[62%] text-right font-medium text-ink">{profile.activity}</dd></div>
                  <div className="flex justify-between gap-2"><dt className="text-muted">Employee count</dt><dd className="max-w-[62%] text-right font-medium text-ink">{profile.reportedWorkers ?? '—'} reported · {profile.employeeCountStatus === 'CONFIRMED' ? `${profile.verifiedLegalEmployeeCount} verified` : 'not clarified'}</dd></div>
                </dl>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
