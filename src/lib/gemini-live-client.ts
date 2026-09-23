import type { TeacherGender, GradeLevel, SpeechAct, DifficultyLevel, ChatMessage, ScenarioPayload } from '../types/api';
import { buildLiveSystemInstruction, buildLiveKickoffPrompt } from './instructions';
import { stripThinkingPreamble } from './markdown-utils';

export const GEMINI_LIVE_MODEL_STORAGE = 'gemini_live_model_v1';
export const DEFAULT_LIVE_MODEL = 'gemini-2.5-flash-native-audio-latest';

export function resolveLiveModel(): string {
  const envModel = import.meta.env.VITE_GEMINI_LIVE_MODEL?.toString().trim();
  if (envModel) {
    if (envModel === 'gemini-3.8-live' || envModel === 'models/gemini-3.8-live') {
      return DEFAULT_LIVE_MODEL;
    }
    return envModel;
  }
  try {
    const saved = localStorage.getItem(GEMINI_LIVE_MODEL_STORAGE)?.trim();
    if (saved) {
      if (saved === 'gemini-3.8-live' || saved === 'models/gemini-3.8-live') {
        return DEFAULT_LIVE_MODEL;
      }
      return saved;
    }
    return DEFAULT_LIVE_MODEL;
  } catch {
    return DEFAULT_LIVE_MODEL;
  }
}

export function saveLiveModel(model: string): void {
  try {
    if (model.trim()) {
      localStorage.setItem(GEMINI_LIVE_MODEL_STORAGE, model.trim());
    } else {
      localStorage.removeItem(GEMINI_LIVE_MODEL_STORAGE);
    }
  } catch {
    // Ignore localStorage errors
  }
}

export interface GeminiLiveCallbacks {
  onReady: () => void;
  onAudioData: (buffer: ArrayBuffer) => void;
  onTranscript: (speaker: 'user' | 'assistant', text: string) => void;
  onInterrupted: () => void;
  onTurnComplete: () => void;
  onError: (err: Error) => void;
  onClose: (code: number, reason: string) => void;
}

export interface LiveConnectOptions {
  apiKey: string;
  teacherGender: TeacherGender;
  gradeLevel?: GradeLevel;
  voiceName?: string;
  liveModel?: string;
  speechAct?: SpeechAct;
  mode?: 'learning' | 'assessment';
  difficulty?: DifficultyLevel;
  teachingLanguage?: 'english' | 'urdu';
  studentName?: string;
  scenario?: ScenarioPayload;
  history?: ChatMessage[];
  callbacks: GeminiLiveCallbacks;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private isClosed = false;
  private isReady = false;

  constructor(private options: LiveConnectOptions) {}

  public connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const apiKey = this.options.apiKey.trim();
      if (!apiKey) {
        reject(new Error('Missing Gemini API Key. Please add your key in Settings!'));
        return;
      }

      const host = 'generativelanguage.googleapis.com';
      const path = '/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent';
      const url = `wss://${host}${path}?key=${apiKey}`;

      try {
        this.ws = new WebSocket(url);
        this.ws.binaryType = 'arraybuffer';
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to create WebSocket.'));
        return;
      }

      let settled = false;
      const settleResolve = () => {
        if (!settled) {
          settled = true;
          this.isReady = true;
          resolve();
          this.options.callbacks.onReady();

          // Send context kickoff prompt so the tutor acknowledges ongoing context
          try {
            const kickoff = buildLiveKickoffPrompt(
              this.options.studentName || 'Student',
              this.options.mode || 'learning',
              this.options.speechAct,
              this.options.scenario,
              this.options.history
            );
            this.sendTextPrompt(kickoff);
          } catch (e) {
            console.warn('Failed to send live kickoff prompt:', e);
          }
        }
      };
      const settleReject = (err: Error) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };

      this.ws.onopen = () => {
        const defaultVoice = this.options.teacherGender === 'male' ? 'Puck' : 'Aoede';
        const selectedVoice = this.options.voiceName || defaultVoice;
        const systemPrompt = buildLiveSystemInstruction(
          this.options.teacherGender,
          this.options.speechAct,
          this.options.mode || 'learning',
          this.options.difficulty || 'intermediate',
          this.options.teachingLanguage || 'english',
          this.options.history,
          this.options.studentName || 'Student',
          this.options.scenario
        );

        const rawModel = (this.options.liveModel?.trim() || resolveLiveModel()).trim();
        const effectiveModel =
          rawModel === 'gemini-3.8-live' || rawModel === 'models/gemini-3.8-live'
            ? 'gemini-2.5-flash-native-audio-latest'
            : rawModel;
        const modelIdentifier = effectiveModel.startsWith('models/') ? effectiveModel : `models/${effectiveModel}`;

        // Send Setup Frame with transcription enabled
        const setupMessage = {
          setup: {
            model: modelIdentifier,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: selectedVoice,
                  },
                },
              },
            },
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        };

        this.sendJson(setupMessage);
      };

      this.ws.onmessage = async (event: MessageEvent) => {
        let rawText = '';
        try {
          if (typeof event.data === 'string') {
            rawText = event.data;
          } else if (event.data instanceof ArrayBuffer) {
            rawText = new TextDecoder('utf-8').decode(event.data);
          } else if (typeof Blob !== 'undefined' && event.data instanceof Blob) {
            rawText = await event.data.text();
          } else {
            return;
          }

          if (!rawText.trim()) {
            return;
          }

          const msg = JSON.parse(rawText);

          // 1. Check for setup completion
          if (msg.setupComplete || msg.setup_complete) {
            settleResolve();
            return;
          }

          // 2. Process Server Content
          const serverContent = msg.serverContent || msg.server_content;
          if (serverContent) {
            // Interruption
            if (serverContent.interrupted) {
              this.options.callbacks.onInterrupted();
            }

            // Teacher speech transcription (outputTranscription)
            const outTranscription =
              serverContent.outputTranscription || serverContent.output_transcription;
            let assistantText = '';
            if (typeof outTranscription?.text === 'string') {
              assistantText = outTranscription.text;
            } else if (Array.isArray(outTranscription?.parts)) {
              assistantText = outTranscription.parts
                .filter((p: any) => !p?.thought)
                .map((p: any) => p?.text || '')
                .join('');
            }
            if (assistantText) {
              const cleanText = stripThinkingPreamble(assistantText);
              if (cleanText) {
                this.options.callbacks.onTranscript('assistant', cleanText);
              }
            }

            // Audio parts from model turn
            const modelTurn = serverContent.modelTurn || serverContent.model_turn;
            if (modelTurn?.parts) {
              for (const part of modelTurn.parts) {
                // Audio PCM data
                const inlineData = part.inlineData || part.inline_data;
                if (inlineData?.data) {
                  const pcmBuffer = base64ToArrayBuffer(inlineData.data);
                  this.options.callbacks.onAudioData(pcmBuffer);
                }
                // NOTE: We deliberately do NOT dispatch part.text to onTranscript!
                // During live audio calls (responseModalities: ['AUDIO']), the model
                // speaks via PCM audio, and spoken words are transcribed exclusively
                // by outputTranscription. Any part.text in modelTurn.parts represents
                // the model's internal thinking/reasoning, which must never be shown on screen.
              }
            }

            // Student user input transcription (inputTranscription)
            const inTranscription =
              serverContent.inputTranscription || serverContent.input_transcription;
            const userText =
              (typeof inTranscription?.text === 'string' && inTranscription.text) ||
              (Array.isArray(inTranscription?.parts)
                ? inTranscription.parts.map((p: any) => p?.text || '').join('')
                : '');
            if (userText) {
              this.options.callbacks.onTranscript('user', userText);
            }

            // Turn complete
            if (serverContent.turnComplete || serverContent.turn_complete) {
              this.options.callbacks.onTurnComplete();
            }
          }
        } catch (err) {
          console.warn('Failed to parse Gemini Live message:', err);
        }
      };

      this.ws.onerror = (evt) => {
        console.error('Gemini Live WebSocket error event:', evt);
        const error = new Error('Gemini Live WebSocket connection failed. Verify your API key and network.');
        settleReject(error);
        this.options.callbacks.onError(error);
      };

      this.ws.onclose = (event: CloseEvent) => {
        if (!settled) {
          let reasonMsg = event.reason?.trim() || '';
          if (event.code === 1008) {
            reasonMsg = 'API key invalid, model not accessible, or quota exceeded (Code 1008).';
          } else if (event.code === 1006) {
            reasonMsg = 'Connection closed abruptly (Code 1006). Please verify your network and API key.';
          } else if (!reasonMsg) {
            reasonMsg = `Gemini Live connection closed with code ${event.code}.`;
          }
          settleReject(new Error(reasonMsg));
        }
        if (!this.isClosed) {
          this.options.callbacks.onClose(event.code, event.reason);
        }
      };
    });
  }

  public sendAudioChunk(pcmChunk: ArrayBuffer): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isReady) {
      return;
    }
    const base64Data = arrayBufferToBase64(pcmChunk);
    const audioMessage = {
      realtimeInput: {
        mediaChunks: [
          {
            mimeType: 'audio/pcm;rate=16000',
            data: base64Data,
          },
        ],
      },
    };
    this.sendJson(audioMessage);
  }

  public sendAudioStreamEnd(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isReady) {
      return;
    }
    this.sendJson({ realtimeInput: { audioStreamEnd: true } });
  }

  public sendTextPrompt(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isReady) {
      return;
    }
    const textMessage = {
      clientContent: {
        turns: [
          {
            role: 'user',
            parts: [{ text }],
          },
        ],
        turnComplete: true,
      },
    };
    this.sendJson(textMessage);
  }

  private sendJson(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public close(): void {
    this.isClosed = true;
    this.isReady = false;
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
          this.ws.close(1000, 'Client disconnected');
        }
      } catch {
        // Ignore closing errors
      }
      this.ws = null;
    }
  }
}
