import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CallStatus,
  TranscriptEntry,
  TeacherGender,
  GradeLevel,
  LiveStartOptions,
} from '../types/api';
import { GeminiLiveClient } from '../lib/gemini-live-client';
import {
  startRingingTone,
  stopRingingTone,
  playCallStartTone,
  playCallEndTone,
  playCallErrorTone,
} from '../lib/audio-cues';
import { stripThinkingPreamble, formatSpokenWordSpacing } from '../lib/markdown-utils';
import { logger } from '../lib/telemetry';

export type StartLiveCallOptions = LiveStartOptions;

type AudioGraph = {
  context: AudioContext;
  stream: MediaStream;
  micNode: AudioWorkletNode;
  playbackNode: AudioWorkletNode;
  source: MediaStreamAudioSourceNode;
  silentGain: GainNode;
};

type LiveAudioState = {
  status: CallStatus;
  muted: boolean;
  error: string | null;
  notice: string | null;
  transcripts: TranscriptEntry[];
  level: number;
  assistantLevel: number;
  activeSpeaker: 'user' | 'assistant' | 'idle';
  duration: number;
};

const initialState: LiveAudioState = {
  status: 'idle',
  muted: false,
  error: null,
  notice: null,
  transcripts: [],
  level: 0,
  assistantLevel: 0,
  activeSpeaker: 'idle',
  duration: 0,
};

function assertAudioSupport(): void {
  const isLocalhost = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  if (!window.isSecureContext && !isLocalhost) {
    throw new Error('Microphone access requires HTTPS.');
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('This browser does not support microphone capture.');
  }
  if (!window.AudioContext || !('audioWorklet' in AudioContext.prototype)) {
    throw new Error('This browser does not support AudioWorklet streaming.');
  }
}

export function mergeStreamingText(existing: string, incoming: string): string {
  if (!existing) return incoming.trimStart();
  if (!incoming) return existing;

  const trimmedExisting = existing.trimEnd();
  const trimmedIncoming = incoming.trim();
  if (!trimmedIncoming) return existing;

  // 1. Exact or contained duplicate checks
  if (trimmedExisting === trimmedIncoming) return existing;
  if (trimmedExisting.endsWith(trimmedIncoming)) return existing;

  // 2. Cumulative replacement check: incoming is a full superset of existing
  const lowerExisting = trimmedExisting.toLowerCase();
  const lowerIncoming = trimmedIncoming.toLowerCase();
  if (lowerIncoming.startsWith(lowerExisting)) {
    return incoming.trimStart();
  }

  // 3. Word-level overlap detection:
  // e.g. existing ends with ["by", "a", "friend"] and incoming starts with ["by", "a", "friend", "to", "take"]
  const existingWords = trimmedExisting.split(/\s+/);
  const incomingWords = trimmedIncoming.split(/\s+/);

  const maxWordOverlap = Math.min(existingWords.length, incomingWords.length);
  for (let len = maxWordOverlap; len >= 1; len--) {
    const existingSlice = existingWords.slice(-len).join(' ').toLowerCase();
    const incomingSlice = incomingWords.slice(0, len).join(' ').toLowerCase();
    if (existingSlice === incomingSlice) {
      const remainingIncomingWords = incomingWords.slice(len);
      if (remainingIncomingWords.length === 0) {
        return existing;
      }
      const incomingEndsWithSpace = /\s$/.test(incoming);
      const trailing = incomingEndsWithSpace ? ' ' : '';
      return `${trimmedExisting} ${remainingIncomingWords.join(' ')}${trailing}`;
    }
  }

  // 4. Character-level token-fragment overlap detection:
  // ONLY applicable if existing does NOT end with whitespace (i.e. has an incomplete token at the end)
  // e.g. existing ends with "exp" (no trailing space) and incoming starts with "expected"
  if (!/\s$/.test(existing)) {
    const lastWord = existing.split(/\s+/).pop() || '';
    if (lastWord.length >= 2) {
      const lowerLastWord = lastWord.toLowerCase();
      if (lowerIncoming.startsWith(lowerLastWord) && lowerIncoming !== lowerLastWord) {
        const remainingIncoming = trimmedIncoming.slice(lastWord.length);
        const incomingEndsWithSpace = /\s$/.test(incoming);
        const trailing = incomingEndsWithSpace ? ' ' : '';
        return existing + remainingIncoming + trailing;
      }
    }
  }

  // 5. Punctuation handling
  // If incoming starts with attached punctuation like .,!?:;)]}', attach directly without space
  const isAttachedPunctuation = /^[.,!?:;)\]}'’”]/.test(trimmedIncoming);
  if (isAttachedPunctuation) {
    const incomingEndsWithSpace = /\s$/.test(incoming);
    const trailing = incomingEndsWithSpace ? ' ' : '';
    return `${trimmedExisting}${trimmedIncoming}${trailing}`;
  }

  // If incoming is a contraction like 's, 're, 've, 'd, 'll, n't
  const isContraction = /^('(?:s|re|ve|d|ll|m)|n't)\b/i.test(trimmedIncoming);
  if (isContraction) {
    const incomingEndsWithSpace = /\s$/.test(incoming);
    const trailing = incomingEndsWithSpace ? ' ' : '';
    return `${trimmedExisting}${trimmedIncoming}${trailing}`;
  }

  // If existing ends with open punctuation like ( [ { " “
  const endsWithOpenPunct = /[\(\[\{"“]$/.test(trimmedExisting);
  if (endsWithOpenPunct) {
    const incomingEndsWithSpace = /\s$/.test(incoming);
    const trailing = incomingEndsWithSpace ? ' ' : '';
    return `${trimmedExisting}${trimmedIncoming}${trailing}`;
  }

  // 6. Default: distinct words ALWAYS get a space between them
  const incomingEndsWithSpace = /\s$/.test(incoming);
  const trailing = incomingEndsWithSpace ? ' ' : '';
  return `${trimmedExisting} ${trimmedIncoming}${trailing}`;
}

export function useLiveAudioCall() {
  const [state, setState] = useState<LiveAudioState>(initialState);

  const clientRef = useRef<GeminiLiveClient | null>(null);
  const graphRef = useRef<AudioGraph | null>(null);
  const mutedRef = useRef(false);
  const stoppingRef = useRef(false);
  const lastLevelUpdateRef = useRef(0);
  const currentLevelsRef = useRef<{ user: number; assistant: number }>({ user: 0, assistant: 0 });
  const lastAssistantAudioTimeRef = useRef(0);
  const liveStartTimeRef = useRef<number>(0);
  const durationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopDurationTimer = useCallback(() => {
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
  }, []);

  const clearPlaybackQueue = useCallback(() => {
    graphRef.current?.playbackNode.port.postMessage({ type: 'clear' });
  }, []);

  const stopAudioGraph = useCallback(async () => {
    const graph = graphRef.current;
    graphRef.current = null;
    if (!graph) return;

    graph.micNode.port.onmessage = null;
    graph.playbackNode.port.onmessage = null;
    try {
      graph.micNode.disconnect();
      graph.playbackNode.disconnect();
      graph.source.disconnect();
      graph.silentGain.disconnect();
    } catch {
      // Ignore teardown disconnect errors
    }
    graph.stream.getTracks().forEach((track) => track.stop());
    await graph.context.close().catch(() => undefined);
  }, []);

  const cleanup = useCallback(async () => {
    stopDurationTimer();
    if (clientRef.current) {
      clientRef.current.close();
      clientRef.current = null;
    }
    await stopAudioGraph();
    currentLevelsRef.current = { user: 0, assistant: 0 };
  }, [stopAudioGraph, stopDurationTimer]);

  const updateAudioLevels = useCallback((userDelta?: number, assistantDelta?: number) => {
    if (userDelta !== undefined) currentLevelsRef.current.user = userDelta;
    if (assistantDelta !== undefined) currentLevelsRef.current.assistant = assistantDelta;

    const now = performance.now();
    if (now - lastLevelUpdateRef.current < 100) return;
    lastLevelUpdateRef.current = now;

    const uLvl = currentLevelsRef.current.user;
    const aLvl = currentLevelsRef.current.assistant;

    setState((curr) => {
      if (
        uLvl < 0.01 &&
        aLvl < 0.01 &&
        curr.level === 0 &&
        curr.assistantLevel === 0 &&
        curr.activeSpeaker === 'idle'
      ) {
        return curr;
      }
      const activeSpeaker: 'user' | 'assistant' | 'idle' =
        aLvl > 0.04 ? 'assistant' : uLvl > 0.04 ? 'user' : 'idle';

      return {
        ...curr,
        level: uLvl < 0.01 ? 0 : uLvl,
        assistantLevel: aLvl < 0.01 ? 0 : aLvl,
        activeSpeaker,
      };
    });
  }, []);

  const prepareAudioGraph = useCallback(async (): Promise<AudioGraph> => {
    assertAudioSupport();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });

    const context = new AudioContext({ latencyHint: 'interactive' });
    if (context.state === 'suspended') {
      await context.resume();
    }

    await Promise.all([
      context.audioWorklet.addModule('/worklets/mic-processor.js'),
      context.audioWorklet.addModule('/worklets/pcm-playback-processor.js'),
    ]);

    const source = context.createMediaStreamSource(stream);
    const micNode = new AudioWorkletNode(context, 'mic-capture-processor', {
      processorOptions: { targetSampleRate: 16000, chunkSamples: 1600 },
    });
    const playbackNode = new AudioWorkletNode(context, 'pcm-playback-processor', {
      processorOptions: { sourceSampleRate: 24000 },
    });

    playbackNode.port.onmessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; level?: number; isPlaying?: boolean };
      if (data?.type === 'playbackLevel' && typeof data.level === 'number') {
        updateAudioLevels(undefined, data.level);
        if (data.level > 0.01 || data.isPlaying) {
          lastAssistantAudioTimeRef.current = Date.now();
        }
      }
    };

    const silentGain = context.createGain();
    silentGain.gain.value = 0;

    source.connect(micNode);
    micNode.connect(silentGain);
    silentGain.connect(context.destination);
    playbackNode.connect(context.destination);

    const graph: AudioGraph = { context, stream, micNode, playbackNode, source, silentGain };
    graphRef.current = graph;
    return graph;
  }, [updateAudioLevels]);

  const startCall = useCallback(
    async (options: StartLiveCallOptions) => {
      if (!options.apiKey.trim()) {
        setState((c) => ({
          ...c,
          status: 'error',
          error: 'Please add your Gemini API Key in Settings to start a live call!',
        }));
        return;
      }

      await cleanup();
      stoppingRef.current = false;
      mutedRef.current = false;
      liveStartTimeRef.current = 0;

      // Start realistic calling ring tone
      startRingingTone();
      logger.trackAudioCall('call_started', { speechAct: options.speechAct, mode: options.mode, voiceName: options.voiceName });

      setState({
        ...initialState,
        status: 'connecting',
        notice: null,
        duration: 0,
      });

      try {
        const graph = await prepareAudioGraph();

        setState((c) => ({
          ...c,
          status: 'connecting',
          notice: null,
        }));

        const client = new GeminiLiveClient({
          apiKey: options.apiKey,
          teacherGender: options.teacherGender,
          gradeLevel: options.gradeLevel || 'college',
          voiceName: options.voiceName,
          liveModel: options.liveModel,
          speechAct: options.speechAct,
          mode: options.mode,
          difficulty: options.difficulty,
          teachingLanguage: options.teachingLanguage,
          studentName: options.studentName,
          scenario: options.scenario,
          history: options.history,
          callbacks: {
            onReady: () => {
              stopRingingTone();
              playCallStartTone();
              stopDurationTimer();
              logger.trackAudioCall('call_connected', { speechAct: options.speechAct, mode: options.mode });
              liveStartTimeRef.current = Date.now();
              durationIntervalRef.current = setInterval(() => {
                const elapsed = Math.max(0, Math.floor((Date.now() - liveStartTimeRef.current) / 1000));
                setState((c) => (c.duration === elapsed ? c : { ...c, duration: elapsed }));
              }, 1000);
              setState((c) => ({ ...c, status: 'live', error: null, notice: null, duration: 0 }));
            },
            onAudioData: (buffer) => {
              lastAssistantAudioTimeRef.current = Date.now();
              graph.playbackNode.port.postMessage({ type: 'audio', buffer }, [buffer]);
            },
            onTranscript: (speaker, text) => {
              if (!text) return;

              setState((current) => {
                const list = [...current.transcripts];
                const last = list[list.length - 1];
                if (last && last.speaker === speaker) {
                  let updatedText = mergeStreamingText(last.text, text);
                  if (speaker === 'assistant') {
                    updatedText = formatSpokenWordSpacing(stripThinkingPreamble(updatedText));
                  }
                  if (updatedText === last.text) {
                    return current;
                  }
                  list[list.length - 1] = {
                    ...last,
                    text: updatedText,
                    timestamp: Date.now(),
                  };
                  return { ...current, transcripts: list, activeSpeaker: speaker };
                }

                // Speaker changed: finalize and trim previous speaker's message
                if (last && last.speaker !== speaker) {
                  const rawPrev = last.speaker === 'assistant'
                    ? formatSpokenWordSpacing(stripThinkingPreamble(last.text))
                    : last.text;
                  const trimmedPrev = rawPrev.trim();
                  if (trimmedPrev !== last.text) {
                    list[list.length - 1] = { ...last, text: trimmedPrev };
                  }
                }

                let initialText = text.trimStart();
                if (speaker === 'assistant') {
                  initialText = formatSpokenWordSpacing(stripThinkingPreamble(initialText));
                }
                if (!initialText.trim()) return current;

                return {
                  ...current,
                  activeSpeaker: speaker,
                  transcripts: [
                    ...list.slice(-49),
                    { id: crypto.randomUUID(), speaker, text: initialText, timestamp: Date.now() },
                  ],
                };
              });
            },
            onInterrupted: () => {
              clearPlaybackQueue();
              setState((c) => ({
                ...c,
                assistantLevel: 0,
                notice: 'Teacher audio paused',
              }));
            },
            onTurnComplete: () => {
              setState((c) => {
                const list = [...c.transcripts];
                if (list.length > 0) {
                  const last = list[list.length - 1];
                  const trimmed = last.text.trim();
                  if (trimmed !== last.text) {
                    list[list.length - 1] = { ...last, text: trimmed };
                    return { ...c, transcripts: list, activeSpeaker: 'idle' };
                  }
                }
                return { ...c, activeSpeaker: 'idle' };
              });
            },
            onError: () => {
              stopDurationTimer();
              stopRingingTone();
              playCallErrorTone();
              logger.trackAudioCall('call_failed', { speechAct: options.speechAct, mode: options.mode });
              setState((c) => ({ ...c, status: 'ended', error: null }));
            },
            onClose: () => {
              stopDurationTimer();
              stopRingingTone();
              if (!stoppingRef.current) {
                playCallEndTone();
                setState((c) => ({
                  ...c,
                  status: 'ended',
                  notice: null,
                  level: 0,
                  assistantLevel: 0,
                  activeSpeaker: 'idle',
                }));
              }
            },
          },
        });

        clientRef.current = client;

        // Route mic node to Gemini Live client with continuous streaming
        graph.micNode.port.onmessage = (event: MessageEvent) => {
          const data = event.data as { type?: string; buffer?: ArrayBuffer; level?: number };
          if (typeof data.level === 'number') {
            updateAudioLevels(data.level, undefined);
          }
          if (data.type === 'audio' && data.buffer && !mutedRef.current) {
            client.sendAudioChunk(data.buffer);
          }
        };

        await client.connect();
      } catch (err: any) {
        stopDurationTimer();
        stopRingingTone();
        playCallErrorTone();
        logger.trackAudioCall(err?.message?.includes('Microphone') ? 'mic_denied' : 'call_failed', { error: err?.message });
        stoppingRef.current = true;
        await cleanup();
        setState((c) => ({
          ...c,
          status: 'ended',
          error: null,
        }));
      }
    },
    [cleanup, clearPlaybackQueue, prepareAudioGraph, stopDurationTimer, updateAudioLevels]
  );

  const endCall = useCallback(async () => {
    stoppingRef.current = true;
    stopDurationTimer();
    stopRingingTone();
    playCallEndTone();
    logger.trackAudioCall('call_ended');
    setState((c) => ({ ...c, status: 'ending', notice: null }));
    await cleanup();
    setState((c) => ({
      ...c,
      status: 'ended',
      muted: false,
      level: 0,
      assistantLevel: 0,
      activeSpeaker: 'idle',
      notice: null,
    }));
  }, [cleanup, stopDurationTimer]);

  const resetCall = useCallback(async () => {
    stoppingRef.current = true;
    stopDurationTimer();
    stopRingingTone();
    await cleanup();
    setState({ ...initialState, status: 'idle', duration: 0 });
  }, [cleanup, stopDurationTimer]);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setState((c) => ({ ...c, muted: mutedRef.current }));
    if (mutedRef.current && clientRef.current) {
      clientRef.current.sendAudioStreamEnd();
    }
  }, []);

  const finishTurn = useCallback(() => {
    if (clientRef.current) {
      clientRef.current.sendAudioStreamEnd();
      setState((c) => ({ ...c, notice: 'Turn sent to teacher' }));
    }
  }, []);

  useEffect(() => {
    return () => {
      stoppingRef.current = true;
      stopDurationTimer();
      void cleanup();
    };
  }, [cleanup, stopDurationTimer]);

  return {
    state,
    startCall,
    endCall,
    resetCall,
    toggleMute,
    finishTurn,
  };
}
