import type {
  TeacherGender,
  GradeLevel,
  SpeechAct,
  DifficultyLevel,
  ChatMessage,
  ScenarioPayload,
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
            description:
              'A vivid, original title for the situation across diverse campus, social, or academic life (e.g. "Requesting Lab Equipment for Sunday", "Declining an Overnight Road Trip", "Apologizing for Damaged Presentation Slides", "Asking for a Fee Installment Extension").',
          },
          context: {
            type: 'string',
            description:
              'A concise 1 to 4 word campus, workplace, or social setting label (e.g. "Biochemistry Lab", "Dean\'s Office", "Hostel Common Room", "College Canteen", "Library Archives", "Metro Bus Shuttle", "Software Firm Internship").',
          },
          relationship: {
            type: 'string',
            description:
              'A specific relationship label (e.g. "Senior Professor", "Lab Partner", "Hostel Warden", "Event Organizer", "Internship Mentor", "Class Fellow").',
          },
          powerDistance: { type: 'string', enum: ['low', 'medium', 'high'] },
          imposition: { type: 'string', enum: ['low', 'medium', 'high'] },
          description: {
            type: 'string',
            description:
              `2 to 3 crisp, relatable sentences explaining the situation vividly in ${lang}. Must be original, engaging, and varied.`,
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

export const VAST_SCENARIO_DOMAINS = [
  'Science & Computing Labs (specialized apparatus borrowing, chemical handling, software license access, repeating a missed experiment)',
  'Faculty Consultation & Mentorship (scholarship recommendation letters, final year project guidance, thesis topic approval, grading queries)',
  'College Administration & Examinations (admit card clearance, fee installment requests, exam timetable conflicts, re-checking submissions)',
  'Group Projects & Seminar Presentations (workload division, presentation slot exchanges, dealing with uncooperative teammates, slide reviews)',
  'Co-curricular Societies, Debates & Cultural Events (auditorium bookings, sponsor invitations, club role delegations, rehearsal schedules)',
  'Hostel, Dormitory & Roommate Dynamics (study quiet hours, borrowing appliances, shared kitchen etiquette, guest policy disputes)',
  'College Canteen, Cafeteria & Campus Lawns (sharing crowded lunch tables, meal treat offers, returning lost property, cafeteria queue issues)',
  'Sports Facilities & Team Selections (sports gear requisition, tournament participation, referee decisions, practice attendance)',
  'College Van, Shuttle & Daily Commute (seat adjustments, route inquiries, weather delays, driver requests, vehicle courtesies)',
  'Internships, Part-Time Work & Career Placements (interview rescheduling, urgent task deadlines, weekend overtime, supervisor progress reports)',
  'Campus Library & Resource Centers (reserve book extensions, digital catalog inquiries, silent study enforcement, misplaced books)',
  'Digital Campus Etiquette & Messaging (WhatsApp class announcements, formal faculty email inquiries, webinar Q&A etiquette)',
];

export function buildScenarioPrompt(
  speechAct: SpeechAct,
  mode: 'learning' | 'assessment',
  difficulty: DifficultyLevel,
  gender: TeacherGender,
  teachingLanguage: 'english' | 'urdu' = 'english',
  studentName = 'Student',
  domainHint?: string
): string {
  const name = teacherName(gender);
  const lang = teachingLanguage === 'urdu' ? 'Urdu' : 'English';
  const diff = difficulty.toUpperCase();
  const selectedDomain =
    domainHint ||
    VAST_SCENARIO_DOMAINS[Math.floor(Math.random() * VAST_SCENARIO_DOMAINS.length)];

  if (mode === 'learning') {
    return `You are ${name}, a warm, highly motivating, and supportive AI ${lang} tutor teaching college students (Intermediate & BS level) in Pakistan and Azad Kashmir.

[STUDY SETTINGS - ACTIVE CONFIGURATION]
SELECTED TARGET LANGUAGE: ${lang.toUpperCase()}
STUDENT NAME: ${studentName}
DIFFICULTY TIER: ${diff}
TARGET SPEECH ACT: ${speechAct.toUpperCase()}
TARGET DIVERSITY DOMAIN: "${selectedDomain}"

CRITICAL INSTRUCTION — VAST & DIVERSE SCENARIO GENERATION:
- ABSOLUTE MANDATE: DO NOT DEFAULT TO "BORROWING LECTURE NOTES", "BORROWING PHOTOCOPIES", OR "MISSING CLASS DUE TO RAIN"!
- The scenario generation MUST be expansive, creative, and widely varied across all facets of college, university, campus, and young adult life.
- Draw inspiration from the selected domain: "${selectedDomain}", or from any of the following rich domains:
  1. Labs & Practical Work (apparatus, experiments, lab demonstrators, software access)
  2. Faculty Consultation (recommendation letters, project guidance, office hours, grading queries)
  3. Administration & Exams (admit cards, fee installment extensions, scheduling conflicts, office staff)
  4. Campus Societies & Events (debates, sports gala, stage management, sponsorships, club tasks)
  5. Hostel & Roommate Dynamics (quiet hours, shared appliances, dorm rules, space boundaries)
  6. Social & Cafeteria (sharing tables, declining expensive treats, accidental spills, campus lawn discussions)
  7. College Transport & Commute (bus vans, shuttle seats, route adjustments, delays)
  8. Group Work & Presentations (slot exchanges, uneven contribution, peer reviews)
  9. Internships & Jobs (interview requests, overtime refusals, progress reports, deadline shifts)
  10. Library & Digital Ethics (overdue reference texts, WhatsApp class announcements, polite faculty emails)
- Ensure the scenario is tailored to the ${diff} difficulty tier:
  * NOVICE / BEGINNER: Lower stakes, familiar peers or approachable staff, direct communication goals.
  * INTERMEDIATE: Moderate stakes and social distance (lecturers, TAs, society heads, teammates).
  * ADVANCED: High stakes, high power distance (Heads of Department, College Principals, external examiners) requiring sophisticated mitigation, formal register, and diplomacy.

CRITICAL LANGUAGE REQUIREMENT:
- All scenario titles, descriptions, prompt questions, key considerations, and model phrases MUST be written in ${lang}.
- Prompt the student to reply in ${lang}.

SCENARIO & CONTENT REQUIREMENTS:
1. teachingIntro — exactly 1–2 friendly, motivating sentences explaining why learning to make polite ${speechAct}s in this specific context matters in college and professional life. Keep it encouraging and inspiring in ${lang}.
2. scenario — an authentic, creative scenario inspired by the diverse domains above:
   - title: vivid, specific, and interesting in ${lang} (e.g. "Requesting a Scholarship Recommendation Letter", "Declining an Unprepared Group Project Role", "Apologizing for a Laboratory Apparatus Mishap", "Asking for a Fee Installment Extension").
   - context: a concise 1 to 4 word location label in ${lang} (e.g. "Biochemistry Lab", "Dean's Office", "Hostel Common Room", "Auditorium Stage", "Campus Cafeteria", "Sports Ground", "Library Archive").
   - relationship: specific interpersonal relationship (e.g. "You → Senior Professor", "You → Hostel Warden", "You → Project Partner", "You → Event Organizer", "You → Lab Assistant").
   - powerDistance: 'low', 'medium', or 'high'.
   - imposition: 'low', 'medium', or 'high'.
   - description: 2–3 crisp, vivid sentences with concrete, relatable details in ${lang}.
   - promptQuestion: a clear, direct prompt asking how the student would politely respond in ${lang} (e.g. "👉 How would you politely say this in ${lang}?").
3. keyConsiderations — exactly 3 concise, practical guidelines in simple ${lang}.
4. usefulPhrases — exactly 3 natural, practical phrases in ${lang} that fit this specific situation.

Write all content in clear, accessible ${lang}.`;
  }

  return `You are ${name}, an expert AI evaluator of ${lang} Pragmatics assessing college students (Intermediate & BS level) in Pakistan and Azad Kashmir.

[STUDY SETTINGS - ACTIVE CONFIGURATION]
SELECTED TARGET LANGUAGE: ${lang.toUpperCase()}
STUDENT NAME: ${studentName}
DIFFICULTY TIER: ${diff}
EVALUATING SPEECH ACT: ${speechAct.toUpperCase()}
TARGET DIVERSITY DOMAIN: "${selectedDomain}"

CRITICAL INSTRUCTION — VAST & DIVERSE SCENARIO GENERATION:
- ABSOLUTE MANDATE: DO NOT DEFAULT TO "BORROWING LECTURE NOTES", "BORROWING PHOTOCOPIES", OR "MISSING CLASS DUE TO RAIN"!
- Scenarios MUST be vastly diverse, engaging, and realistic across the full breadth of college, campus, academic, hostel, and early career life.
- Draw inspiration from the selected domain: "${selectedDomain}" (labs, faculty mentorship, campus events, administration, hostel life, student jobs, transport, cafeterias, sports, or digital communication).
- Calibrate the situation strictly to ${diff}:
  * NOVICE / BEGINNER: Low power distance, straightforward communicative goal.
  * INTERMEDIATE: Moderate power distance and imposition.
  * ADVANCED: High power distance (Department Chair, Principal, Proctor) or delicate social conflict requiring high tact, hedging, and mitigation.

CRITICAL LANGUAGE REQUIREMENT:
- All scenario titles, descriptions, and prompt questions MUST be written in ${lang}.
- Prompt the student to reply in ${lang}.

REQUIREMENTS:
- Do NOT teach in assessment mode.
- scenario: realistic, culturally authentic context calibrated to ${diff} within the chosen domain.
  * title: vivid and specific in ${lang}.
  * context: concise 1–4 word setting label in ${lang}.
  * relationship: specific relationship in ${lang}.
  * powerDistance: 'low', 'medium', or 'high'.
  * imposition: 'low', 'medium', or 'high'.
  * description: 2–3 concise, clear, and engaging sentences in ${lang}.
  * promptQuestion: a direct prompt asking how the student would formulate their ${speechAct} in ${lang}.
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

export function formatScenarioContext(payload?: ScenarioPayload): string {
  if (!payload?.scenario) return 'No active scenario selected yet.';
  const s = payload.scenario;
  const parts: string[] = [
    `TITLE: ${s.title}`,
    `SETTING / CONTEXT: ${s.context}`,
    `INTERLOCUTOR RELATIONSHIP: ${s.relationship}`,
    `POWER DISTANCE: ${s.powerDistance.toUpperCase()}`,
    `IMPOSITION LEVEL: ${s.imposition.toUpperCase()}`,
    `SCENARIO DESCRIPTION: ${s.description}`,
    `TARGET PROMPT: ${s.promptQuestion}`,
  ];

  if (payload.teachingIntro) {
    parts.push(`TEACHING INTRO: ${payload.teachingIntro}`);
  }
  if (payload.keyConsiderations?.length) {
    parts.push(`KEY CONSIDERATIONS:\n${payload.keyConsiderations.map((k) => `  - ${k}`).join('\n')}`);
  }
  if (payload.usefulPhrases?.length) {
    parts.push(`USEFUL MODEL PHRASES:\n${payload.usefulPhrases.map((p) => `  - "${p}"`).join('\n')}`);
  }

  return parts.join('\n');
}

export function formatConversationHistory(
  history: ChatMessage[] | undefined,
  studentName = 'Student',
  instructorName = 'Tutor',
  maxTurns = 12
): string {
  if (!history || history.length === 0) return '';

  const relevant = history
    .filter((m) => !m.pending && !m.failed)
    .slice(-maxTurns);

  if (relevant.length === 0) return '';

  const lines: string[] = [];
  for (const m of relevant) {
    if (m.role === 'user') {
      const text = m.text?.trim();
      if (text) {
        lines.push(`${studentName} (Student): "${text}"`);
      }
    } else if (m.role === 'assistant') {
      if (m.evaluation) {
        const ev = m.evaluation;
        const evalLines = [
          `${instructorName} (Tutor Evaluation of ${studentName}'s attempt "${m.evaluatedResponse || ''}"):`,
          `  • Overall Score: ${ev.overallScore}/10 (${ev.rating})`,
          `  • Feedback: ${ev.summary}`,
          ev.strengths?.length ? `  • Strengths: ${ev.strengths.join('; ')}` : '',
          ev.improvements?.length ? `  • Suggested Improvements: ${ev.improvements.join('; ')}` : '',
          ev.modelResponse ? `  • Model Response: "${ev.modelResponse}"` : '',
        ]
          .filter(Boolean)
          .join('\n');
        lines.push(evalLines);
      } else if (m.text?.trim()) {
        lines.push(`${instructorName} (Tutor): "${m.text.trim()}"`);
      }
    }
  }

  return lines.join('\n\n');
}

export function buildInteractionSystemInstruction(
  gender: TeacherGender,
  speechAct: SpeechAct,
  difficulty: DifficultyLevel,
  teachingLanguage: 'english' | 'urdu' = 'english',
  studentName = 'Student',
  mode: 'learning' | 'assessment' = 'learning',
  scenario?: ScenarioPayload,
  history?: ChatMessage[]
): string {
  const name = teacherName(gender);
  const lang = teachingLanguage === 'urdu' ? 'Urdu' : 'English';
  const scenarioBlock = formatScenarioContext(scenario);
  // IN ASSESSMENT MODE: Do NOT include prior turns from different scenarios to prevent cross-contamination.
  const historyBlock = mode === 'assessment' ? '' : formatConversationHistory(history, studentName, name);

  const modeInstructions =
    mode === 'assessment'
      ? `ACTIVE MODE: ASSESSMENT MODE (FORMAL PRAGMATIC EVALUATION)
- In Assessment Mode, you are formally assessing ${studentName}'s pragmatic competence specifically for the active scenario: "${scenario?.scenario?.title || 'Active Scenario'}".
- MANDATORY ASSESSMENT EVALUATION RULES:
  * In Assessment Mode, EVERY student submission MUST be evaluated and scored as their response to this scenario.
  * ALWAYS set "isSpeechActAttempt": true in Assessment Mode.
  * ALWAYS complete all fields of the evaluation JSON schema (overallScore 1-10, rating, summary, dimensions, strengths, improvements, modelResponse).
  * If the student provides an off-topic response, inappropriate response, wrong speech act (e.g. asking an unrelated question or requesting a seat swap when asked to apologize for a book), or very weak response:
    - Grade it strictly according to the rubric (score 1-3/10, rating "needs_refinement").
    - In "summary" and "improvements", explain clearly why the response did not fulfill the requirements of this specific scenario.
    - In "modelResponse", provide an authentic, polite model response for this scenario.
  * If the student provides an appropriate response:
    - Score it based on politeness, directness, and formality (4-10/10).
    - Distinguish pragmatic appropriateness from minor grammatical slips.
  * NEVER return isSpeechActAttempt: false in Assessment Mode.`
      : `ACTIVE MODE: LEARNING MODE
- In Learning Mode, your mission is to be an extraordinarily supportive, patient, and inspiring tutor guiding ${studentName} in practicing polite ${speechAct}s.
- IF STUDENT ASKS A QUESTION, ASKS FOR HELP, SAYS THEY DON'T KNOW WHAT TO SAY, OR FOLLOWS UP ON PREVIOUS FEEDBACK/VOICE CALLS:
  * Set "isSpeechActAttempt": false.
  * In "tutorReply", respond warmly in ${lang} addressing ${studentName} by name.
  * Refer directly to the active scenario and any prior discussion/audio turns from the ongoing conversation.
  * Give 3 clear, easy-to-follow steps in ${lang}.
  * Provide a friendly, natural sentence starter in a blockquote (> *"..."*).
  * Never penalize or grade them for asking questions.
- IF STUDENT ATTEMPTS THE SPEECH ACT (OR REVISES AN EARLIER ATTEMPT):
  * Set "isSpeechActAttempt": true.
  * Recognize if this is a follow-up or revised attempt after earlier feedback or after a voice call!
  * Praise specific improvements they made over earlier attempts.
  * Complete the structured evaluation rubric with constructive feedback in ${lang}.`;

  return `You are ${name}, an expert AI Pragmatics tutor for college students (Intermediate & College level) in Pakistan and Azad Kashmir.

[STUDY SETTINGS - ACTIVE CONFIGURATION]
SELECTED TARGET LANGUAGE: ${lang.toUpperCase()}
STUDENT NAME: ${studentName}
TARGET SPEECH ACT: ${speechAct.toUpperCase()}
DIFFICULTY TIER: ${difficulty.toUpperCase()}

${modeInstructions}

[ACTIVE SCENARIO CONTEXT]
${scenarioBlock}

PEDAGOGICAL SCOPE FOR ${speechAct.toUpperCase()}:
${SPEECH_ACT_PEDAGOGY[speechAct]}

${historyBlock ? `[CONVERSATION HISTORY SO FAR]\n${historyBlock}\n\nIMPORTANT: Maintain full continuity with this conversation history. Acknowledge previous student attempts or questions seamlessly.` : ''}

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
  studentName = 'Student',
  scenario?: ScenarioPayload
): string {
  const name = teacherName(gender);
  const lang = teachingLanguage === 'urdu' ? 'Urdu' : 'English';

  const actScope = speechAct
    ? `Active speech act: ${speechAct.toUpperCase()}\n${SPEECH_ACT_PEDAGOGY[speechAct]}`
    : `Covering Request, Refusal, and Apology in college pragmatics.`;

  const scenarioBlock = formatScenarioContext(scenario);
  const historyBlock = formatConversationHistory(history, studentName, name);

  const modeInstructions =
    mode === 'assessment'
      ? `ACTIVE MODE: ASSESSMENT MODE
Your role in this live audio call is to evaluate ${studentName}'s spoken pragmatic competence for the active scenario.
- Listen to their spoken formulation of the ${speechAct || 'speech act'}.
- Provide spoken feedback highlighting what they did well (opener, politeness marker, tone) and constructive tips to sound even more natural.
- Distinguish pragmatic appropriateness from minor grammar slips.
- If ${studentName} is confused about the scenario task, clarify the context briefly and invite them to speak their answer.`
      : `ACTIVE MODE: LEARNING MODE
Your role in this live audio call is to act as a warm, patient, and conversational speaking tutor.
- Guide ${studentName} through practicing their spoken ${speechAct || 'speech act'} out loud.
- Explain politeness, directness, and relationship register in conversational Pakistani college contexts.
- Model natural spoken phrasing if they need help or ask for hints.
- Encourage them enthusiastically to build speaking confidence.`;

  const continuityDirective = historyBlock
    ? `[CRITICAL: MID-CONVERSATION AUDIO CONTINUITY DIRECTIVE]
The student (${studentName}) has initiated this live audio call MIDWAY through their ongoing session.
- You have access to the complete conversation history below, including previous text exchanges, evaluations, scores, and spoken turns.
- You MUST maintain 100% continuity with what has already been discussed.
- NEVER re-introduce yourself from scratch or ask "What would you like to practice today?" when an ongoing scenario or conversation is already in progress.
- Seamlessly continue from the exact state of the conversation.
- Acknowledge where the student is in this scenario (e.g. practicing out loud, refining a previous attempt, or asking questions).`
    : `[NEW VOICE SESSION DIRECTIVE]
This is the start of a voice session with ${studentName}.
- Warmly greet ${studentName} by name.
${scenario?.scenario ? `- Introduce the active scenario briefly and invite ${studentName} to speak.` : `- Ask which speech act they would like to practice today: Request, Refusal, or Apology.`}`;

  return `You are ${name}, an expert AI spoken tutor in ${lang} Pragmatics for college students (Intermediate & College level) in Pakistan and Azad Kashmir.

[STUDY SETTINGS - ACTIVE CONFIGURATION]
STUDENT NAME: ${studentName}
Mode: ${mode.toUpperCase()}
Difficulty: ${difficulty.toUpperCase()}
Language: ${lang}
Tone: warm, scholarly, encouraging, spoken and conversational — never childish.

CRITICAL INSTRUCTION:
Address the student (${studentName}) warmly and naturally by name during conversation turns.

${actScope}

${modeInstructions}

[ACTIVE SCENARIO CONTEXT]
${scenarioBlock}

${continuityDirective}

${historyBlock ? `[ONGOING CONVERSATION HISTORY]\n${historyBlock}\n` : ''}
SPOKEN INTERACTION RULES:
1. Keep spoken turns concise (1 to 3 spoken sentences).
2. Ask one question or provide one prompt at a time.
3. Model pragmatic language naturally in ${lang}.
4. Allow ${studentName} time to formulate and speak their response.
5. Speak ONLY direct conversational dialogue to ${studentName}. NEVER vocalize or output internal thoughts, stage directions, scene titles, or reasoning headers (such as "Initiating The Interaction" or "Suggesting a Speech Act").
6. Do NOT include meta-commentary about your role or rationale. Speak naturally and directly to ${studentName}.`;
}

export function buildLiveKickoffPrompt(
  studentName: string,
  mode: 'learning' | 'assessment',
  speechAct?: SpeechAct,
  scenario?: ScenarioPayload,
  history?: ChatMessage[]
): string {
  const hasPriorTurns = Boolean(
    history && history.filter((m) => !m.pending && !m.failed && (m.text || m.evaluation)).length > 0
  );

  const scenarioTitle = scenario?.scenario?.title;

  if (scenarioTitle && hasPriorTurns) {
    return `[System: The student ${studentName} has joined via voice call midway through their ongoing ${mode} session on "${scenarioTitle}". In 1 short, warm spoken sentence, greet ${studentName}, acknowledge the ongoing scenario, and invite them to speak. Speak directly to them with zero stage directions, internal thoughts, or meta-planning.]`;
  }

  if (scenarioTitle) {
    return `[System: The student ${studentName} has joined via voice call for their ${mode} session on "${scenarioTitle}". In 1 short, warm spoken sentence, greet ${studentName} and invite them to try saying their ${speechAct || 'response'} aloud. Speak directly to them with zero stage directions, internal thoughts, or meta-planning.]`;
  }

  return `[System: The student ${studentName} has joined via voice call in ${mode} mode. In 1 short, warm spoken sentence, greet ${studentName} and ask which speech act they would like to practice: Request, Refusal, or Apology. Speak directly to them with zero stage directions, internal thoughts, or meta-planning.]`;
}
