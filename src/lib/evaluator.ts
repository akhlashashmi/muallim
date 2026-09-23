import type {
  EvaluationPayload,
  ScenarioPayload,
  SpeechAct,
  DifficultyLevel,
  Rating,
} from '../types/api';
import { formatMarkdownResponse } from './markdown-utils';

/**
 * Robustly extracts the first JSON object from a raw AI string,
 * handling code fences and common LLM formatting noise.
 */
function extractJson(raw: string): unknown {
  if (!raw) return null;
  let text = raw.trim();

  // Strip markdown code fences
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) text = fenceMatch[1].trim();

  // Find first { and matching last }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;
  const candidate = text.slice(firstBrace, lastBrace + 1);

  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

function isRating(value: unknown): value is Rating {
  return value === 'Excellent' || value === 'Good' || value === 'Fair' || value === 'Developing';
}

function isDifficulty(value: unknown): value is DifficultyLevel {
  return value === 'beginner' || value === 'intermediate' || value === 'advanced';
}

function clampScore(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function asStringArray(value: unknown, max = 8): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter((v) => v.length > 0 && v.length < 400)
    .slice(0, max);
}

function asString(value: unknown, max = 1200): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/* ── Scenario parsing ── */

export function parseScenarioResponse(
  raw: string,
  fallbackAct: SpeechAct,
  difficulty: DifficultyLevel
): ScenarioPayload {
  const parsed = extractJson(raw);
  if (!parsed || typeof parsed !== 'object') {
    return buildFallbackScenario(fallbackAct, difficulty);
  }
  const obj = parsed as Record<string, unknown>;
  const scenarioRaw = (obj.scenario ?? {}) as Record<string, unknown>;

  const pd = scenarioRaw.powerDistance;
  const imp = scenarioRaw.imposition;

  const payload: ScenarioPayload = {
    speechAct: (typeof obj.speechAct === 'string' && ['request', 'refusal', 'apology'].includes(obj.speechAct)
      ? (obj.speechAct as SpeechAct)
      : fallbackAct),
    scenario: {
      title: asString(scenarioRaw.title, 120) || 'Practice scenario',
      context: asString(scenarioRaw.context, 120) || 'Academic',
      relationship: asString(scenarioRaw.relationship, 80) || 'You → Other',
      powerDistance: pd === 'low' || pd === 'medium' || pd === 'high' ? pd : 'medium',
      imposition: imp === 'low' || imp === 'medium' || imp === 'high' ? imp : 'medium',
      description: asString(scenarioRaw.description, 800) || 'A scenario is being prepared.',
      promptQuestion: asString(scenarioRaw.promptQuestion, 300) || 'How would you formulate your polite response?',
    },
    teachingIntro: asString(obj.teachingIntro, 1200) || undefined,
    keyConsiderations: asStringArray(obj.keyConsiderations, 6),
    usefulPhrases: asStringArray(obj.usefulPhrases, 6),
  };
  return payload;
}

/* ── Evaluation parsing ── */

export function parseEvaluationResponse(
  raw: string,
  fallbackAct: SpeechAct,
  currentDifficulty: DifficultyLevel
): EvaluationPayload {
  const parsed = extractJson(raw);
  if (!parsed || typeof parsed !== 'object') {
    return buildFallbackEvaluation(fallbackAct, currentDifficulty);
  }
  const obj = parsed as Record<string, unknown>;

  const score = clampScore(obj.overallScore, 1, 10, 6);
  const rating: Rating = isRating(obj.rating) ? obj.rating : deriveRating(score);
  const nextDifficulty: DifficultyLevel = isDifficulty(obj.nextDifficulty)
    ? obj.nextDifficulty
    : deriveNextDifficulty(currentDifficulty, score);

  const dimsRaw = Array.isArray(obj.dimensions) ? obj.dimensions : [];
  const dimensions = dimsRaw
    .map((d) => {
      const dd = (d ?? {}) as Record<string, unknown>;
      const max = clampScore(dd.maxScore, 1, 10, 5);
      return {
        name: asString(dd.name, 60) || 'Dimension',
        score: clampScore(dd.score, 0, max, Math.round(max * 0.7)),
        maxScore: max,
        comment: asString(dd.comment, 300),
      };
    })
    .filter((d) => d.name.length > 0)
    .slice(0, 6);

  return {
    speechAct: (typeof obj.speechAct === 'string' && ['request', 'refusal', 'apology'].includes(obj.speechAct)
      ? (obj.speechAct as SpeechAct)
      : fallbackAct),
    overallScore: score,
    rating,
    summary: asString(obj.summary, 500) || 'Feedback received.',
    dimensions:
      dimensions.length > 0
        ? dimensions
        : buildFallbackEvaluation(fallbackAct, currentDifficulty).dimensions,
    strengths: asStringArray(obj.strengths, 6),
    improvements: asStringArray(obj.improvements, 6),
    missingElements: asStringArray(obj.missingElements, 6),
    detectedFeatures: asStringArray(obj.detectedFeatures, 8),
    modelResponse: asString(obj.modelResponse, 500) || '—',
    rationale: asString(obj.rationale, 400),
    nextDifficulty,
  };
}

export function isQuestionOrHelpQuery(text: string): boolean {
  const clean = text.toLowerCase().trim().replace(/[?!.,;]/g, '');
  const helpPatterns = [
    'what to do',
    'what should i do',
    'what can i do',
    'what do i do',
    'how to do this',
    'how do i do this',
    'how should i respond',
    'how to respond',
    'how to answer',
    'what should i say',
    'what to say',
    'help',
    'help me',
    'can you help me',
    'can you help',
    'give me a hint',
    'give hint',
    'hint',
    'i do not understand',
    'i dont understand',
    'explain',
    'example',
    'who is this',
  ];
  return helpPatterns.some((p) => clean === p || clean.startsWith(p));
}

export function buildHelpGuidance(act: SpeechAct): string {
  switch (act) {
    case 'apology':
      return `In this scenario, your goal is to formulate a sincere and polite **APOLOGY**.

### Key Steps for a Polite Apology:
1. **Acknowledge and express regret**: Offer a direct, sincere apology.
2. **State what happened briefly**: Give a respectful, honest explanation without excessive excuses.
3. **Offer redress or repair**: Ask how you can make things right or fix the situation.

### Suggested Starter:
> *"I sincerely apologize for the misunderstanding. Please let me know how I can make this right."*

Why don't you give it a try? Write your response in the chat below!`;
    case 'request':
      return `In this scenario, your goal is to make a polite and clear **REQUEST**.

### Key Steps for a Polite Request:
1. **Polite attention-getter**: Open politely calibrated to the relationship (e.g., *"Excuse me professor..."*).
2. **Head act with mitigation**: Use a modal frame (e.g., *"Could you please..."* or *"Would you mind..."*).
3. **Grounder & appreciation**: Briefly give a reason and express gratitude in advance.

### Suggested Starter:
> *"Excuse me, would you mind helping me with these notes if you have a moment?"*

Why don't you give it a try? Write your response in the chat below!`;
    case 'refusal':
      return `In this scenario, your goal is to politely decline or make a **REFUSAL** while maintaining a positive relationship.

### Key Steps for a Polite Refusal:
1. **Appreciation or regret**: Acknowledge the offer or invitation warmly (e.g., *"Thanks so much for thinking of me, but..."*).
2. **Brief, honest reason**: Explain why you cannot accept without being defensive.
3. **Supportive alternative**: Offer another time or alternative way to collaborate if possible.

### Suggested Starter:
> *"Thank you so much for asking, Zain, but I am really overwhelmed with my papers right now. Could we review notes next week instead?"*

Why don't you give it a try? Write your response in the chat below!`;
  }
}

export function parseInteractionResponse(
  raw: string,
  fallbackAct: SpeechAct,
  currentDifficulty: DifficultyLevel,
  studentText = '',
  mode: 'learning' | 'assessment' = 'learning'
): {
  isSpeechActAttempt: boolean;
  tutorReply: string;
  evaluation?: EvaluationPayload;
} {
  // In Assessment Mode, EVERY submission is formally evaluated on the rubric.
  // There are NO un-evaluated chat queries in assessment mode.
  if (mode === 'assessment') {
    const parsed = extractJson(raw);
    const obj = (parsed && typeof parsed === 'object') ? (parsed as Record<string, unknown>) : null;
    const rawTutorReply = obj ? asString(obj.tutorReply, 1500) : '';
    const evalPayload = parseEvaluationResponse(raw, fallbackAct, currentDifficulty);

    return {
      isSpeechActAttempt: true,
      tutorReply: formatMarkdownResponse(rawTutorReply),
      evaluation: evalPayload,
    };
  }

  // In Learning Mode: distinguish help queries / conversational questions from practice attempts
  const isHelpQuery = isQuestionOrHelpQuery(studentText);
  const parsed = extractJson(raw);

  if (!parsed || typeof parsed !== 'object') {
    if (isHelpQuery) {
      return {
        isSpeechActAttempt: false,
        tutorReply: formatMarkdownResponse(buildHelpGuidance(fallbackAct)),
      };
    }
    return {
      isSpeechActAttempt: true,
      tutorReply: '',
      evaluation: buildFallbackEvaluation(fallbackAct, currentDifficulty),
    };
  }

  const obj = parsed as Record<string, unknown>;
  const isAttempt = Boolean(obj.isSpeechActAttempt) && !isHelpQuery;
  const rawTutorReply = asString(obj.tutorReply, 1500);

  if (!isAttempt) {
    const replyText = rawTutorReply || buildHelpGuidance(fallbackAct);
    return {
      isSpeechActAttempt: false,
      tutorReply: formatMarkdownResponse(replyText),
    };
  }

  const evalPayload = parseEvaluationResponse(raw, fallbackAct, currentDifficulty);
  return {
    isSpeechActAttempt: true,
    tutorReply: formatMarkdownResponse(rawTutorReply),
    evaluation: evalPayload,
  };
}

/* ── Fallbacks ── */

function deriveRating(score: number): Rating {
  if (score >= 9) return 'Excellent';
  if (score >= 7) return 'Good';
  if (score >= 5) return 'Fair';
  return 'Developing';
}

export function deriveNextDifficulty(current: DifficultyLevel, score: number): DifficultyLevel {
  if (score >= 8) {
    if (current === 'beginner') return 'intermediate';
    if (current === 'intermediate') return 'advanced';
    return 'advanced';
  }
  if (score <= 5) {
    if (current === 'advanced') return 'intermediate';
    if (current === 'intermediate') return 'beginner';
    return 'beginner';
  }
  return current;
}

function buildFallbackScenario(act: SpeechAct, difficulty: DifficultyLevel): ScenarioPayload {
  const scenarios: Record<SpeechAct, { title: string; desc: string }> = {
    request: {
      title: 'Asking a lecturer for clarification',
      desc: 'After your lecture, you still do not fully understand the difference between direct and indirect speech acts. You approach your lecturer at their desk.',
    },
    refusal: {
      title: 'Declining a weekend invitation',
      desc: 'A close friend invites you to a movie this Saturday, but you have promised your family to help with a gathering at home.',
    },
    apology: {
      title: 'Arriving late to class',
      desc: 'You arrive 15 minutes late to your morning lecture because the public bus was stuck in heavy traffic. The professor is mid-sentence.',
    },
  };
  const s = scenarios[act];
  return {
    speechAct: act,
    scenario: {
      title: s.title,
      context: 'Academic',
      relationship: 'You → Other',
      powerDistance: 'medium',
      imposition: 'medium',
      description: s.desc,
      promptQuestion: 'How would you formulate your polite response?',
    },
    keyConsiderations: [],
    usefulPhrases: [],
  };
}

function buildFallbackEvaluation(act: SpeechAct, difficulty: DifficultyLevel): EvaluationPayload {
  return {
    speechAct: act,
    overallScore: 6,
    rating: 'Fair',
    summary: 'The AI evaluation could not be parsed. Your response has been saved.',
    dimensions: [
      { name: 'Politeness', score: 3, maxScore: 5, comment: 'Consider softening devices.' },
      { name: 'Clarity', score: 3, maxScore: 5, comment: 'Intent could be clearer.' },
      { name: 'Register', score: 3, maxScore: 5, comment: 'Calibrate formality to the relationship.' },
    ],
    strengths: ['Response submitted'],
    improvements: ['Add mitigation and politeness markers'],
    missingElements: [],
    detectedFeatures: [],
    modelResponse: '—',
    rationale: 'Fallback evaluation — the AI response was not in the expected format.',
    nextDifficulty: difficulty,
  };
}

/* ── Legacy compat (kept for any older imports) ── */
export function calculateNextDifficulty(current: DifficultyLevel, score: number): DifficultyLevel {
  return deriveNextDifficulty(current, score);
}
