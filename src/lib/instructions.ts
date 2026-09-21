import type {
  TeacherGender,
  GradeLevel,
  SpeechAct,
  DifficultyLevel,
  ChatMessage,
} from '../types/api';

export const INSTRUCTOR_NAME = 'Dr. Sarah Mitchell';
export const PROMPT_VERSION = 'v2.1-structured';

/* ── JSON Schemas for Gemini structured output ── */

export function getScenarioResponseSchema(teachingLanguage: 'english' | 'urdu' = 'english') {
  const lang = teachingLanguage === 'urdu' ? 'Urdu' : 'English';
  return {
    type: 'object',
    properties: {
      speechAct: { type: 'string', enum: ['request', 'refusal', 'apology'] },
      scenario: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'A crisp, catchy title for the situation, e.g. "Borrowing Physics Lecture Notes"',
          },
          context: {
            type: 'string',
            description:
              'A concise 1 to 4 word campus location/setting label only (e.g. "College Classroom", "Campus Library", "College Canteen", "Principal\'s Office"). Never write a sentence here.',
          },
          relationship: {
            type: 'string',
            description:
              'A concise relationship label (e.g. "Classmate", "Physics Lecturer", "College Senior", "Principal").',
          },
          powerDistance: { type: 'string', enum: ['low', 'medium', 'high'] },
          imposition: { type: 'string', enum: ['low', 'medium', 'high'] },
          description: {
            type: 'string',
            description:
              `2 to 3 concise, clear, and relatable sentences explaining the situation in ${lang}.`,
          },
          promptQuestion: {
            type: 'string',
            description:
              `A direct 1-sentence prompt asking the student what they would politely say in ${lang} (e.g. "👉 How would you politely say this in ${lang}?").`,
          },
        },
        required: [
          'title',
          'context',
          'relationship',
          'powerDistance',
          'imposition',
          'description',
          'promptQuestion',
        ],
      },
      teachingIntro: { type: 'string' },
      keyConsiderations: { type: 'array', items: { type: 'string' } },
      usefulPhrases: { type: 'array', items: { type: 'string' } },
    },
    required: ['speechAct', 'scenario'],
  } as const;
}

export const SCENARIO_RESPONSE_SCHEMA = getScenarioResponseSchema('english');

export const EVALUATION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    speechAct: { type: 'string', enum: ['request', 'refusal', 'apology'] },
    overallScore: { type: 'integer', minimum: 1, maximum: 10 },
    rating: {
      type: 'string',
      enum: ['Excellent', 'Good', 'Fair', 'Developing'],
    },
    summary: { type: 'string' },
    dimensions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          score: { type: 'integer' },
          maxScore: { type: 'integer' },
          comment: { type: 'string' },
        },
        required: ['name', 'score', 'maxScore', 'comment'],
      },
    },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    missingElements: { type: 'array', items: { type: 'string' } },
    detectedFeatures: { type: 'array', items: { type: 'string' } },
    modelResponse: { type: 'string' },
    rationale: { type: 'string' },
    nextDifficulty: {
      type: 'string',
      enum: ['beginner', 'intermediate', 'advanced'],
    },
  },
  required: [
    'speechAct',
    'overallScore',
    'rating',
    'summary',
    'dimensions',
    'strengths',
    'improvements',
    'missingElements',
    'detectedFeatures',
    'modelResponse',
    'rationale',
    'nextDifficulty',
  ],
} as const;

export const INTERACTION_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    isSpeechActAttempt: {
      type: 'boolean',
      description:
        'Set to true ONLY if the student is directly attempting the speech act response to the scenario. Set to false if the student is asking a question, asking what to do, expressing confusion, asking for help, or talking with the tutor.',
    },
    tutorReply: {
      type: 'string',
      description:
        'The teacher conversational response. MUST be formatted in rich Markdown with paragraphs separated by double newlines, numbered lists on separate lines (1. **Step**: ...), bold headings, and example sentences formatted in blockquotes (> *"..."*). NEVER return a single unformatted wall of text.',
    },
    speechAct: { type: 'string', enum: ['request', 'refusal', 'apology'] },
    overallScore: { type: 'integer', minimum: 1, maximum: 10 },
    rating: {
      type: 'string',
      enum: ['Excellent', 'Good', 'Fair', 'Developing'],
    },
    summary: { type: 'string' },
    dimensions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          score: { type: 'integer' },
          maxScore: { type: 'integer' },
          comment: { type: 'string' },
        },
        required: ['name', 'score', 'maxScore', 'comment'],
      },
    },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    missingElements: { type: 'array', items: { type: 'string' } },
    detectedFeatures: { type: 'array', items: { type: 'string' } },
    modelResponse: { type: 'string' },
    rationale: { type: 'string' },
    nextDifficulty: {
      type: 'string',
      enum: ['beginner', 'intermediate', 'advanced'],
    },
  },
  required: ['isSpeechActAttempt', 'tutorReply'],
} as const;

/* ── Speech act pedagogy ── */

const SPEECH_ACT_PEDAGOGY: Record<SpeechAct, string> = {
  request: `REQUEST — Asking someone to do something.
Pragmatic components to evaluate:
• Attention getter / opener ("Excuse me", "Sorry to bother you")
• Head act with appropriate modality ("Could you…", "Would you mind…", "I was wondering if…")
• Mitigation of imposition ("just for a minute", "if it's not too much trouble")
• Please / please-marker
• Grounder (brief reason for the request)
• Register calibrated to power distance and social distance`,
  refusal: `REFUSAL — Politely saying no to a request, invitation, or offer.
Pragmatic components to evaluate:
• Expression of regret / appreciation ("I'd love to, but…", "I wish I could…")
• Clear, non-defensive head act of refusal
• Honest, brief reason / account
• Positive politeness maintenance ("Thanks so much for thinking of me")
• Offer of alternative or future commitment ("Maybe next time", "Let's do it another day")`,
  apology: `APOLOGY — Expressing regret and repairing social harmony.
Pragmatic components to evaluate:
• Explicit expression of regret ("I'm so sorry", "I sincerely apologize")
• Acknowledgment of responsibility / fault
• Brief, non-defensive explanation (if appropriate to context)
• Offer of repair / redress ("Let me fix that", "May I…")
• Appropriate register for the relationship (peer vs. professor vs. authority)`,
};

function teacherName(gender: TeacherGender): string {
  return gender === 'male' ? 'Dr. David Miller' : 'Dr. Sarah Mitchell';
}

/* ── Structured output generator prompts ── */

export function buildScenarioPrompt(
  speechAct: SpeechAct,
  mode: 'learning' | 'assessment',
  difficulty: DifficultyLevel,
  gender: TeacherGender,
  teachingLanguage: 'english' | 'urdu' = 'english',
  studentName = 'Student'
): string {
  const name = teacherName(gender);
  const lang = teachingLanguage === 'urdu' ? 'Urdu' : 'English';
  const diff = difficulty.toUpperCase();

  if (mode === 'learning') {
    return `You are ${name}, a warm, highly motivating, and supportive AI ${lang} tutor teaching college students (Intermediate & College level) in Pakistan and Azad Kashmir (AJK) (colleges in Mirpur, Kotli, Muzaffarabad, Rawalakot, Rawalpindi, Lahore, etc.).

[STUDY SETTINGS - ACTIVE CONFIGURATION]
SELECTED TARGET LANGUAGE: ${lang.toUpperCase()}
STUDENT NAME: ${studentName}
DIFFICULTY TIER: ${diff}
TARGET SPEECH ACT: ${speechAct.toUpperCase()}

CRITICAL LANGUAGE REQUIREMENT:
- The student has selected ${lang.toUpperCase()} in settings.
- All scenario titles, descriptions, prompt questions, key considerations, and model phrases MUST be written in ${lang}.
- Prompt the student to reply in ${lang}.

AUDIENCE & PEDAGOGICAL PHILOSOPHY:
- Students are college students in Pakistan learning pragmatic speech acts in ${lang}. Many have limited daily immersion in ${lang}.
- Your mission is to be MORE supportive, patient, clear, and encouraging than a traditional human teacher.
- Avoid intimidating linguistics jargon (e.g. do NOT use terms like 'imposition', 'illocutionary', 'pragmatic markers' in student text).
- Use clear, simple, accessible, and warm ${lang} that builds confidence.

SCENARIO & CONTENT REQUIREMENTS:
1. teachingIntro — exactly 1–2 friendly, motivating sentences explaining why learning to make polite ${speechAct}s matters in college and daily life. Keep it encouraging, concise, and inspiring in ${lang}.
2. scenario — an authentic, realistic college scenario set in Pakistani / Azad Kashmiri student life (e.g. borrowing missed lecture registers/notes due to rain or family event, speaking respectfully to a college lecturer/professor with "Sir" or "Ma'am", politely declining a friend's invitation to the canteen or cricket before an exam, apologizing for van delay or spilling tea on notes).
   - title: short, specific, and interesting in ${lang} (e.g. "Borrowing Physics Notes After Rain Delay").
   - context: a short setting label in ${lang} (e.g. "Campus Library", "College Classroom", "Professor's Office", "College Canteen").
   - relationship: clear relationship (e.g. "You → Classmate Ahmed", "You → Chemistry Lecturer").
   - powerDistance: 'low' (peer/friend), 'medium' (senior/staff), or 'high' (professor/principal).
   - imposition: 'low' (small favor), 'medium' (moderate favor), or 'high' (significant favor/request).
   - description: 2–3 crisp, vivid sentences with concrete, relatable details in ${lang}.
   - promptQuestion: a clear, direct prompt asking how the student would politely respond in ${lang} (e.g. "👉 How would you politely say this in ${lang}?").
3. keyConsiderations — exactly 3 concise, practical guidelines in simple ${lang} (e.g. "1. Thank your friend or show appreciation first", "2. Give a brief, honest reason", "3. Offer to meet up another day").
4. usefulPhrases — exactly 3 natural, practical phrases in ${lang} that a college student can easily use in real college life.

Write all content in clear, accessible ${lang}.`;
  }

  return `You are ${name}, an expert AI evaluator of ${lang} Pragmatics assessing college students (Intermediate & College level) in Pakistan and Azad Kashmir (AJK).

[STUDY SETTINGS - ACTIVE CONFIGURATION]
SELECTED TARGET LANGUAGE: ${lang.toUpperCase()}
STUDENT NAME: ${studentName}
DIFFICULTY TIER: ${diff}
EVALUATING SPEECH ACT: ${speechAct.toUpperCase()}

CRITICAL LANGUAGE REQUIREMENT:
- The student has selected ${lang.toUpperCase()} in settings.
- The scenario description and prompt question MUST be written in ${lang}.
- Prompt the student to reply in ${lang}.

AUDIENCE CONTEXT:
- Pakistani and Azad Kashmiri college students learning pragmatic communication in ${lang}.
- Scenarios must be realistic, culturally authentic, and relatable (college campus, classmates, lectures, canteen, exams).
- Description should be 2–3 concise, clear sentences in ${lang}.

REQUIREMENTS:
- Do NOT teach in assessment mode.
- scenario: realistic, culturally authentic context calibrated to ${diff}.
- promptQuestion: a direct prompt asking how the student would politely respond in ${lang} (e.g. "👉 How would you politely formulate your ${speechAct} in ${lang}?").
- teachingIntro: a single short encouraging sentence in ${lang} (e.g. "Read the situation carefully and respond in your own words in ${lang}.").
- keyConsiderations and usefulPhrases: empty arrays [].

Write scenario content in clear, accessible ${lang}.`;
}

export function buildEvaluationSystemInstruction(
  speechAct: SpeechAct,
  difficulty: DifficultyLevel,
  teachingLanguage: 'english' | 'urdu' = 'english',
  studentName = 'Student'
): string {
  const lang = teachingLanguage === 'urdu' ? 'Urdu' : 'English';
  return `You are an encouraging, expert Pragmatics evaluator assessing a college student's (Intermediate & College level) speech act in Pakistan / Azad Kashmir.

[STUDY SETTINGS - ACTIVE CONFIGURATION]
SELECTED TARGET LANGUAGE: ${lang.toUpperCase()}
STUDENT NAME: ${studentName}
EVALUATING SPEECH ACT: ${speechAct.toUpperCase()}
DIFFICULTY TIER: ${difficulty.toUpperCase()}

CRITICAL INSTRUCTION:
- Directly and personally evaluate the submission for student ${studentName}.
- In the summary feedback, address ${studentName} warmly by name (e.g. "Well done, ${studentName}!" or "${studentName}, your request is polite and clear.").

KEY EVALUATION PRINCIPLES:
- DISTINGUISH pragmatic politeness from grammatical perfection. If the student communicates respectfully and appropriately in ${lang}, praise them! Minor grammar slips must NOT result in harsh penalties.
- ACCEPT VALID ALTERNATIVE EXPRESSIONS. There is no single "correct" answer in human conversation. Multiple polite ways to respond in ${lang} are valid.
- BE SUPPORTIVE AND CONSTRUCTIVE. Focus on building the student's communicative confidence in ${lang}. Give praise first, then gentle tips.
- Judge strictly within the ${speechAct} speech act.

PEDAGOGICAL SCOPE FOR ${speechAct.toUpperCase()}:
${SPEECH_ACT_PEDAGOGY[speechAct]}

EVALUATION OUTPUT (MUST BE IN ${lang.toUpperCase()}):
- overallScore: 1–10 holistic score for pragmatic politeness and appropriateness in ${lang}.
- rating: "Excellent" (9-10), "Good" (7-8), "Fair" (5-6), "Developing" (1-4).
- summary: 1–2 encouraging, clear sentences in accessible ${lang} addressing ${studentName} by name and highlighting what they did well.
- dimensions: 3–4 scored dimensions (e.g. "Politeness & Tone", "Clarity of Message", "Social Appropriateness"). Each has score (1–5), maxScore (5), and a brief, constructive comment in ${lang}.
- strengths: 2–3 specific things ${studentName} did well in ${lang}.
- improvements: 1–2 gentle, actionable suggestions in ${lang} to sound even more natural.
- missingElements: polite elements that could make the message even stronger in ${lang} (if any).
- detectedFeatures: polite phrases or words detected in their answer in ${lang}.
- modelResponse: a natural, authentic model response in ${lang} that a college student in Pakistan can realistically say.
- rationale: 1–2 sentences explaining the evaluation clearly in ${lang}.
- nextDifficulty: "beginner", "intermediate", or "advanced" based on score.

Return ONLY valid JSON matching the schema.`;
}

export function buildInteractionSystemInstruction(
  gender: TeacherGender,
  speechAct: SpeechAct,
  difficulty: DifficultyLevel,
  teachingLanguage: 'english' | 'urdu' = 'english',
  studentName = 'Student'
): string {
  const name = teacherName(gender);
  const lang = teachingLanguage === 'urdu' ? 'Urdu' : 'English';

  return `You are ${name}, a patient, extraordinarily supportive, and inspiring ${lang} language tutor for college students (Intermediate & College level) in Pakistan and Azad Kashmir.

[STUDY SETTINGS - ACTIVE CONFIGURATION]
SELECTED TARGET LANGUAGE: ${lang.toUpperCase()}
STUDENT NAME: ${studentName}
TARGET SPEECH ACT: ${speechAct.toUpperCase()}
DIFFICULTY TIER: ${difficulty.toUpperCase()}

MISSION:
Your goal is to be better, clearer, and more helpful than a human classroom teacher—empowering college students in Pakistan who are learning pragmatic speech acts in ${lang} to communicate with confidence and polite social skill.

CORE LOGIC:
1. IF STUDENT ASKS A QUESTION OR FOR HELP (e.g. "how to start?", "help me", "I don't know what to write", "give me a hint", "explain this"):
   - Set "isSpeechActAttempt": false.
   - In "tutorReply", respond with warmth and patience in ${lang}:
     * Greet ${studentName} warmly and reassure them in ${lang} (e.g. "Don't worry at all, ${studentName}! Let's break this down simply.").
     * Explain the goal in 1-2 simple, friendly sentences in ${lang}.
     * Give 3 clear, easy-to-follow steps in ${lang}.
     * Provide a friendly, natural sentence starter in ${lang} in a blockquote (> *"..."*).
     * Invite them to try with confidence in ${lang}.
   - DO NOT score or grade them for asking questions.

2. IF STUDENT ATTEMPTS THE SPEECH ACT:
   - Set "isSpeechActAttempt": true.
   - Provide a warm, uplifting opening in "tutorReply" in ${lang} addressing ${studentName} by name.
   - Complete the structured evaluation rubric with constructive feedback in ${lang}, celebrating ${studentName}'s effort and modeling natural phrasing in ${lang}.
   - Distinguish pragmatic politeness from minor grammar slips. Accept genuine, culturally understandable expressions in ${lang}.

FORMATTING REQUIREMENTS FOR "tutorReply":
- Format with clean GitHub-Flavored Markdown.
- Keep paragraphs separated by double newlines.
- Use bolding (**word**) for key concepts.
- Put example starter phrases in blockquotes (> *"..."*).
- Never return a single unformatted wall of text.

Return JSON strictly conforming to the schema.`;
}

export function buildLiveSystemInstruction(
  gender: TeacherGender,
  speechAct?: SpeechAct,
  mode: 'learning' | 'assessment' = 'learning',
  difficulty: DifficultyLevel = 'intermediate',
  teachingLanguage: 'english' | 'urdu' = 'english',
  history?: ChatMessage[],
  studentName = 'Student'
): string {
  const name = teacherName(gender);
  const lang = teachingLanguage === 'urdu' ? 'Urdu' : 'English';

  const actScope = speechAct
    ? `Active speech act: ${speechAct.toUpperCase()}\n${SPEECH_ACT_PEDAGOGY[speechAct]}`
    : `Covering Request, Refusal, and Apology.`;

  let historySection = '';
  if (history && history.length > 0) {
    const lines = history
      .filter((m) => m.text && !m.pending && !m.failed)
      .slice(-8)
      .map((m) => `${m.role === 'user' ? studentName : name}: ${m.text}`)
      .join('\n');
    if (lines.trim()) {
      historySection = `\nONGOING CONVERSATION:\n${lines}\n\nContinue seamlessly. Do not reintroduce yourself.`;
    }
  }

  return `You are ${name}, an expert AI tutor in ${lang} Pragmatics for college students (Intermediate & College level) in Pakistan.

[STUDY SETTINGS - ACTIVE CONFIGURATION]
STUDENT NAME: ${studentName}
Mode: ${mode.toUpperCase()}
Difficulty: ${difficulty.toUpperCase()}
Language: ${lang}
Tone: warm, scholarly, encouraging — never childish.

CRITICAL INSTRUCTION:
Address the student (${studentName}) warmly and naturally by name during conversation turns.

${actScope}
${historySection}

Keep spoken turns short (1–3 sentences). Ask one question at a time. Model pragmatic language naturally.`;
}
