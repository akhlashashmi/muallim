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

function mergeStreamingText(existing: string, incoming: string): string {
  const trimmedIncoming = incoming.trim();
  if (!existing) return trimmedIncoming;
  if (!trimmedIncoming) return existing;
  if (existing.endsWith(trimmedIncoming)) return existing;
  const endsWithAlnum = /[a-zA-Z0-9]$/.test(existing);
  const startsWithAlnum = /^[a-zA-Z0-9]/.test(trimmedIncoming);
  if (endsWithAlnum && (startsWithAlnum || incoming.startsWith(' '))) {
    return `${existing} ${trimmedIncoming}`;
  }
  return existing + incoming;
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
        aLvl > 0.05 ? 'assistant' : uLvl > 0.08 ? 'user' : 'idle';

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
          history: options.history,
          callbacks: {
            onReady: () => {
              stopRingingTone();
              playCallStartTone();
              stopDurationTimer();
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
              const cleaned = text.trim();
              if (!cleaned) return;

              // Filter out stray 1-3 character echo artifacts while assistant was speaking
              const now = Date.now();
              const isAssistantSpeaking = now - lastAssistantAudioTimeRef.current < 450;
              if (speaker === 'user' && isAssistantSpeaking && cleaned.length <= 3) {
                return;
              }

              setState((current) => {
                const list = [...current.transcripts];
                const last = list[list.length - 1];
                if (last && last.speaker === speaker) {
                  list[list.length - 1] = {
                    ...last,
                    text: mergeStreamingText(last.text, text),
                    timestamp: Date.now(),
                  };
                  return { ...current, transcripts: list, activeSpeaker: speaker };
                }
                return {
                  ...current,
                  activeSpeaker: speaker,
                  transcripts: [
                    ...list.slice(-49),
                    { id: crypto.randomUUID(), speaker, text: cleaned, timestamp: Date.now() },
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
              setState((c) => ({ ...c, activeSpeaker: 'idle' }));
            },
            onError: () => {
              stopDurationTimer();
              stopRingingTone();
              playCallErrorTone();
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

        // Route mic node to Gemini Live client with echo gating
        graph.micNode.port.onmessage = (event: MessageEvent) => {
          const data = event.data as { type?: string; buffer?: ArrayBuffer; level?: number };
          const micLevel = typeof data.level === 'number' ? data.level : 0;
          if (typeof data.level === 'number') {
            updateAudioLevels(data.level, undefined);
          }
          if (data.type === 'audio' && data.buffer && !mutedRef.current) {
            const now = Date.now();
            const isAssistantSpeaking = now - lastAssistantAudioTimeRef.current < 450;
            // Suppress acoustic speaker bleed while assistant is outputting speech
            if (isAssistantSpeaking && micLevel < 0.22) {
              return;
            }
            client.sendAudioChunk(data.buffer);
          }
        };

        await client.connect();
      } catch {
        stopDurationTimer();
        stopRingingTone();
        playCallErrorTone();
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
