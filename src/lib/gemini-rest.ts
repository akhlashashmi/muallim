import type { ChatMessage, TeacherGender, GradeLevel } from '../types/api';
import { buildSystemInstruction } from './instructions';

export const GEMINI_API_KEY_STORAGE = 'gemini_api_key_v1';
export const GEMINI_CHAT_MODEL_STORAGE = 'gemini_chat_model_v1';
export const DEFAULT_CHAT_MODEL = 'gemini-3.5-flash-lite';

export function resolveChatModel(): string {
  const envModel = import.meta.env.VITE_GEMINI_CHAT_MODEL?.toString().trim();
  if (envModel) return envModel;
  try {
    return localStorage.getItem(GEMINI_CHAT_MODEL_STORAGE)?.trim() || DEFAULT_CHAT_MODEL;
  } catch {
    return DEFAULT_CHAT_MODEL;
  }
}

export function saveChatModel(model: string): void {
  try {
    if (model.trim()) {
      localStorage.setItem(GEMINI_CHAT_MODEL_STORAGE, model.trim());
    } else {
      localStorage.removeItem(GEMINI_CHAT_MODEL_STORAGE);
    }
  } catch {
    // Ignore localStorage errors
  }
}

export function resolveApiKey(): string {
  const envKey = import.meta.env.VITE_GEMINI_API_KEY?.toString().trim();
  if (envKey) return envKey;
  try {
    return localStorage.getItem(GEMINI_API_KEY_STORAGE)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveApiKey(key: string): void {
  try {
    if (key.trim()) {
      localStorage.setItem(GEMINI_API_KEY_STORAGE, key.trim());
    } else {
      localStorage.removeItem(GEMINI_API_KEY_STORAGE);
    }
  } catch {
    // Ignore localStorage errors
  }
}

export async function validateApiKey(key: string): Promise<boolean> {
  const trimmed = key.trim();
  if (!trimmed) return false;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${trimmed}`;
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendChatMessageDirect(params: {
  apiKey: string;
  message: string;
  history: ChatMessage[];
  teacherGender: TeacherGender;
  gradeLevel: GradeLevel;
  chatModel?: string;
}): Promise<string> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    throw new Error('Gemini API key is not configured. Please add your key in Settings!');
  }

  const model = (params.chatModel?.trim() || resolveChatModel()).trim();
  const systemInstructionText = buildSystemInstruction(params.teacherGender, params.gradeLevel);

  // Take the last 10 messages for conversation context
  const validHistory = params.history
    .filter((m) => !m.pending && !m.failed && (m.role === 'user' || m.role === 'assistant'))
    .slice(-10)
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));

  const contents = [
    ...validHistory,
    {
      role: 'user',
      parts: [{ text: params.message }],
    },
  ];

  const payload = {
    system_instruction: {
      parts: [{ text: systemInstructionText }],
    },
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 800,
    },
  };

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let errorDetail = `Status code ${response.status}`;
    try {
      const errJson = await response.json();
      if (errJson?.error?.message) {
        errorDetail = errJson.error.message;
      }
    } catch {
      // Ignore json parse error
    }
    throw new Error(`Gemini API Error: ${errorDetail}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("No response generated from teacher. Let's try again! 🌟");
  }

  return text;
}
