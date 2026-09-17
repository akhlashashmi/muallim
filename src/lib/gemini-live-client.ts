import type { TeacherGender, GradeLevel } from '../types/api';
import { buildSystemInstruction } from './instructions';

export const GEMINI_LIVE_MODEL_STORAGE = 'gemini_live_model_v1';
export const DEFAULT_LIVE_MODEL = 'gemini-3.8-live';

export function resolveLiveModel(): string {
  const envModel = import.meta.env.VITE_GEMINI_LIVE_MODEL?.toString().trim();
  if (envModel) return envModel;
  try {
    return localStorage.getItem(GEMINI_LIVE_MODEL_STORAGE)?.trim() || DEFAULT_LIVE_MODEL;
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
  gradeLevel: GradeLevel;
  voiceName?: string;
  liveModel?: string;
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
        const systemPrompt = buildSystemInstruction(this.options.teacherGender, this.options.gradeLevel);

        const rawModel = (this.options.liveModel?.trim() || resolveLiveModel()).trim();
        const modelIdentifier = rawModel.startsWith('models/') ? rawModel : `models/${rawModel}`;

        // Send Setup Frame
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
          },
        };

        this.sendJson(setupMessage);
      };

      this.ws.onmessage = (event: MessageEvent) => {
        if (typeof event.data !== 'string') {
          return;
        }

        try {
          const msg = JSON.parse(event.data);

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

            // Audio parts from model turn
            const modelTurn = serverContent.modelTurn || serverContent.model_turn;
            if (modelTurn?.parts) {
              for (const part of modelTurn.parts) {
                // Text transcript from model
                if (part.text) {
                  this.options.callbacks.onTranscript('assistant', part.text);
                }

                // Audio PCM data
                const inlineData = part.inlineData || part.inline_data;
                if (inlineData?.data) {
                  const pcmBuffer = base64ToArrayBuffer(inlineData.data);
                  this.options.callbacks.onAudioData(pcmBuffer);
                }
              }
            }

            // User input transcription (if provided)
            const inTranscription =
              serverContent.inputTranscription || serverContent.input_transcription;
            if (inTranscription?.text) {
              this.options.callbacks.onTranscript('user', inTranscription.text);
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

      this.ws.onerror = () => {
        const error = new Error('Gemini Live WebSocket connection failed. Verify your API key and network.');
        settleReject(error);
        this.options.callbacks.onError(error);
      };

      this.ws.onclose = (event: CloseEvent) => {
        if (!settled) {
          settleReject(
            new Error(
              event.reason || `Gemini Live connection closed with code ${event.code}. Please check your API key.`
            )
          );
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

  public sendTextPrompt(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.isReady) {
      return;
    }
    const textMessage = {
      realtimeInput: {
        mediaChunks: [],
        parts: [{ text }],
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
