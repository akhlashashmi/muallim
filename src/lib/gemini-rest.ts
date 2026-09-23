import type {
  ChatMessage,
  TeacherGender,
  GradeLevel,
  SpeechAct,
  DifficultyLevel,
  ScenarioPayload,
  EvaluateOrCoachParams,
} from '../types/api';
import {
  buildEvaluationSystemInstruction,
  buildInteractionSystemInstruction,
  buildScenarioPrompt,
  EVALUATION_RESPONSE_SCHEMA,
  INTERACTION_RESPONSE_SCHEMA,
  SCENARIO_RESPONSE_SCHEMA,
  getScenarioResponseSchema,
  PROMPT_VERSION,
} from './instructions';
import { parseScenarioResponse } from './evaluator';
import { logger } from './telemetry';

export const GEMINI_API_KEY_STORAGE = 'gemini_api_key_v1';
export const GEMINI_CHAT_MODEL_STORAGE = 'gemini_chat_model_v1';

export const EVALUATION_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
] as const;

export type EvaluationModel = (typeof EVALUATION_MODELS)[number];

export const DEFAULT_CHAT_MODEL: EvaluationModel = 'gemini-flash-lite-latest';

export function resolveChatModel(): string {
  const envModel = import.meta.env.VITE_GEMINI_CHAT_MODEL?.toString().trim();
  if (envModel && (EVALUATION_MODELS as readonly string[]).includes(envModel)) return envModel;
  try {
    const saved = localStorage.getItem(GEMINI_CHAT_MODEL_STORAGE)?.trim();
    if (saved && (EVALUATION_MODELS as readonly string[]).includes(saved)) {
      return saved;
    }
    return DEFAULT_CHAT_MODEL;
  } catch {
    return DEFAULT_CHAT_MODEL;
  }
}

export function saveChatModel(model: string): void {
  try {
    if (model.trim()) localStorage.setItem(GEMINI_CHAT_MODEL_STORAGE, model.trim());
    else localStorage.removeItem(GEMINI_CHAT_MODEL_STORAGE);
  } catch {
    /* ignore */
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
    if (key.trim()) localStorage.setItem(GEMINI_API_KEY_STORAGE, key.trim());
    else localStorage.removeItem(GEMINI_API_KEY_STORAGE);
  } catch {
    /* ignore */
  }
}

export async function validateApiKey(key: string): Promise<boolean> {
  const trimmed = key.trim();
  if (!trimmed) return false;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${trimmed}`
    );
    return res.ok;
  } catch {
    return false;
  }
}

/* ── Retry helper with exponential backoff ── */

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  maxAttempts = 3
): Promise<Response> {
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const res = await fetch(url, init);
      // Retry only on transient 5xx / 429
      if (res.status >= 500 || res.status === 429) {
        if (attempt < maxAttempts - 1) {
          await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 500 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Network error');
}

/* ── Structured generation calls ── */

type GenerateStructuredParams = {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  responseSchema: unknown;
  temperature?: number;
};

async function generateStructured({
  apiKey,
  model,
  systemInstruction,
  userPrompt,
  responseSchema,
  temperature = 0.7,
}: GenerateStructuredParams): Promise<string> {
  const payload = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
      responseSchema,
      maxOutputTokens: 1400,
    },
  };

  const startTime = Date.now();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  let res: Response;
  try {
    res = await fetchWithRetry(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err: any) {
    const latencyMs = Date.now() - startTime;
    logger.error('network', 'gemini_network_failure', err?.message || 'Network error fetching Gemini API', {
      model,
      latencyMs,
    });
    throw err;
  }

  const latencyMs = Date.now() - startTime;

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      /* ignore */
    }
    logger.error('network', 'gemini_http_error', `Gemini API returned ${res.status}: ${detail}`, {
      model,
      status: res.status,
      latencyMs,
    });
    throw new Error(`Gemini API error: ${detail}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    logger.error('ai_scenario', 'gemini_empty_response', 'The AI returned an empty response body.', {
      model,
      latencyMs,
    });
    throw new Error('The AI returned an empty response. Please try again.');
  }
  return text;
}

/* ── Public API ── */

export interface GenerateScenarioParams {
  apiKey: string;
  teacherGender: TeacherGender;
  gradeLevel?: GradeLevel;
  chatModel?: string;
  speechAct: SpeechAct;
  mode: 'learning' | 'assessment';
  difficulty?: DifficultyLevel;
  teachingLanguage?: 'english' | 'urdu';
  studentName?: string;
  domainHint?: string;
}

export async function generateScenario(params: GenerateScenarioParams): Promise<string> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) throw new Error('API key not configured.');

  const model = (params.chatModel?.trim() || resolveChatModel()).trim();
  const difficulty = params.difficulty || 'intermediate';

  const lang = params.teachingLanguage || 'english';
  const systemInstruction = `You are an expert AI educational content generator for college-level ${lang.toUpperCase()} Pragmatics. Return only valid JSON strictly matching the schema.`;

  const userPrompt = buildScenarioPrompt(
    params.speechAct,
    params.mode,
    difficulty,
    params.teacherGender,
    lang,
    params.studentName || 'Student',
    params.domainHint
  );

  return generateStructured({
    apiKey,
    model,
    systemInstruction,
    userPrompt,
    responseSchema: getScenarioResponseSchema(lang),
    temperature: 0.9,
  });
}

/**
 * Production-grade scenario generator with automatic retry, exponential backoff,
 * and JSON schema validation. Guarantees fresh AI generation for the selected tier.
 */
export async function generateScenarioWithRetry(
  params: GenerateScenarioParams,
  maxAttempts = 3
): Promise<ScenarioPayload> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) {
    throw new Error('Please add your Gemini API Key in Settings to generate scenarios.');
  }

  const difficulty = params.difficulty || 'intermediate';
  let lastError: unknown = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const raw = await generateScenario(params);
      const parsed = parseScenarioResponse(raw, params.speechAct, difficulty);

      // Validate required scenario fields
      if (
        parsed &&
        parsed.scenario &&
        parsed.scenario.title &&
        parsed.scenario.title.trim() !== 'Practice scenario' &&
        parsed.scenario.description &&
        parsed.scenario.description.trim() !== 'A scenario is being prepared.' &&
        parsed.scenario.promptQuestion?.trim()
      ) {
        logger.trackScenarioGen('success', {
          speechAct: params.speechAct,
          difficulty,
          scenarioTitle: parsed.scenario.title,
        });
        return parsed;
      }
      throw new Error('AI scenario incomplete: missing essential title or description.');
    } catch (err) {
      lastError = err;
      console.warn(`[generateScenarioWithRetry] Attempt ${attempt + 1}/${maxAttempts} failed:`, err);
      if (attempt < maxAttempts - 1) {
        const delay = Math.min(3000, 800 * Math.pow(2, attempt)) + Math.random() * 250;
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }

  logger.trackScenarioGen('failed', {
    speechAct: params.speechAct,
    difficulty,
    error: lastError,
  });

  throw lastError instanceof Error
    ? lastError
    : new Error('Failed to generate scenario from AI after retries.');
}

export async function evaluateResponse(params: {
  apiKey: string;
  teacherGender: TeacherGender;
  chatModel?: string;
  speechAct: SpeechAct;
  difficulty?: DifficultyLevel;
  scenarioDescription: string;
  studentResponse: string;
  teachingLanguage?: 'english' | 'urdu';
  studentName?: string;
}): Promise<string> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) throw new Error('API key not configured.');

  const model = (params.chatModel?.trim() || resolveChatModel()).trim();
  const difficulty = params.difficulty || 'intermediate';

  const systemInstruction = buildEvaluationSystemInstruction(
    params.speechAct,
    difficulty,
    params.teachingLanguage || 'english',
    params.studentName || 'Student'
  );

  const userPrompt = `SCENARIO GIVEN TO STUDENT:
"${params.scenarioDescription}"

STUDENT'S RESPONSE:
"${params.studentResponse}"

Evaluate this response as structured JSON.`;

  return generateStructured({
    apiKey,
    model,
    systemInstruction,
    userPrompt,
    responseSchema: EVALUATION_RESPONSE_SCHEMA,
    temperature: 0.2,
  });
}

export async function evaluateOrCoachResponse(params: EvaluateOrCoachParams): Promise<string> {
  const apiKey = params.apiKey.trim();
  if (!apiKey) throw new Error('API key not configured.');

  const model = (params.chatModel?.trim() || resolveChatModel()).trim();
  const difficulty = params.difficulty || 'intermediate';
  const mode = params.mode || 'learning';

  const systemInstruction = buildInteractionSystemInstruction(
    params.teacherGender,
    params.speechAct,
    difficulty,
    params.teachingLanguage || 'english',
    params.studentName || 'Student',
    mode,
    params.scenario,
    params.history
  );

  const scenarioDesc =
    params.scenario?.scenario?.description ||
    params.scenarioDescription ||
    'Scenario not available';

  const scenarioTitle = params.scenario?.scenario?.title || 'Active Scenario';

  const userPrompt =
    mode === 'assessment'
      ? `[ACTIVE ASSESSMENT SCENARIO]
TARGET SPEECH ACT: ${params.speechAct.toUpperCase()}
SCENARIO TITLE: ${scenarioTitle}
SCENARIO SITUATION: "${scenarioDesc}"
PROMPT QUESTION: "${params.scenario?.scenario?.promptQuestion || 'Respond appropriately in English.'}"

[STUDENT SUBMISSION FOR THIS SCENARIO]:
"${params.studentResponse}"

ASSESSMENT EVALUATION INSTRUCTIONS:
1. Grade the student's submission strictly against this scenario's pragmatic requirements.
2. Even if the submission is incorrect, off-target, inappropriate, or uses the wrong speech act (e.g. asking to swap seats when asked to apologize for an overdue book), you MUST evaluate it as an assessment attempt:
   - Assign a low score (1-3/10) with rating "needs_refinement".
   - In "summary" and "improvements", explain clearly what pragmatic elements were missing for this specific scenario.
   - In "modelResponse", provide an authentic, polite model response for this scenario.
3. If the submission is appropriate, score fairly on politeness, directness, and formality (4-10/10).
4. Set "isSpeechActAttempt": true and return a complete evaluation JSON object conforming to the schema.`
      : `[ACTIVE TASK CONTEXT]
MODE: ${mode.toUpperCase()}
SCENARIO TITLE: ${scenarioTitle}
SCENARIO SITUATION: "${scenarioDesc}"

[LATEST MESSAGE FROM STUDENT]:
"${params.studentResponse}"

TASK INSTRUCTIONS:
1. Review the conversation history in the system instruction and the student's latest message.
2. Determine if this message is asking a question / asking what to do / seeking guidance or clarification (isSpeechActAttempt: false) OR an actual attempt to perform/revise the ${params.speechAct} speech act (isSpeechActAttempt: true).
3. If isSpeechActAttempt is false:
   - Provide a warm, clear, structured tutor response in "tutorReply" in ${params.teachingLanguage === 'urdu' ? 'Urdu' : 'English'}.
4. If isSpeechActAttempt is true:
   - Provide "tutorReply" celebrating their effort and modeling natural expression.
   - Complete the structured evaluation fields (overallScore 1-10, rating, summary, dimensions, strengths, improvements, modelResponse, rationale, nextDifficulty).
5. Output valid JSON strictly conforming to the schema.`;

  try {
    const raw = await generateStructured({
      apiKey,
      model,
      systemInstruction,
      userPrompt,
      responseSchema: INTERACTION_RESPONSE_SCHEMA,
      temperature: 0.3,
    });
    logger.trackEvaluation('success', {
      speechAct: params.speechAct,
      difficulty,
      model,
    });
    return raw;
  } catch (err) {
    logger.trackEvaluation('failed', {
      speechAct: params.speechAct,
      difficulty,
      model,
      error: err,
    });
    throw err;
  }
}

export function getPromptVersion(): string {
  return PROMPT_VERSION;
}

/* ── Legacy compat for other modules ── */

export async function sendChatMessageDirect(params: {
  apiKey: string;
  message: string;
  history: ChatMessage[];
  teacherGender: TeacherGender;
  chatModel?: string;
}): Promise<string> {
  // Minimal fallback kept for any old call sites.
  const model = (params.chatModel?.trim() || resolveChatModel()).trim();
  const contents = params.history
    .filter((m) => !m.pending && !m.failed)
    .slice(-8)
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));
  contents.push({ role: 'user', parts: [{ text: params.message }] });

  const res = await fetchWithRetry(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${params.apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
    }
  );
  if (!res.ok) throw new Error(`Gemini API error: HTTP ${res.status}`);
  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

export async function generateInitialScenarioMessage(params: {
  apiKey: string;
  teacherGender: TeacherGender;
  gradeLevel?: GradeLevel;
  chatModel?: string;
  speechAct: SpeechAct;
  mode: 'learning' | 'assessment';
  difficulty?: DifficultyLevel;
  teachingLanguage?: 'english' | 'urdu';
  studentName?: string;
}): Promise<string> {
  return generateScenario(params);
}
