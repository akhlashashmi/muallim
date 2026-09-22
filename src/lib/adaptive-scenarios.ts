import type { ScenarioInfo, SpeechAct, DifficultyLevel, AssessmentScenarioSlot } from '../types/api';

/* ── Complete Scenario Bank ──
   At least 5 scenarios per speech act per difficulty level.
   Designed for Pakistani college (Intermediate / College) students.
   Used by both Learning Mode (random pick) and Assessment Mode (structured sessions).
── */

export const SCENARIOS_DATABASE: Record<SpeechAct, Record<DifficultyLevel, ScenarioInfo[]>> = {
  request: {
    beginner: [
      {
        id: 'req-b-1',
        title: 'Borrowing class notes scenario',
        speechAct: 'request',
        difficulty: 'beginner',
        context: 'Informal / Peer (Low social distance, equal status)',
        description: 'You missed Tuesday\'s Chemistry lecture because of a doctor\'s appointment. You want to ask a classmate sitting next to you if you can borrow their notebook for 15 minutes to copy the formulas.',
        promptQuestion: 'How would you ask your classmate in polite English?',
      },
      {
        id: 'req-b-2',
        title: 'Asking for directions on campus',
        speechAct: 'request',
        difficulty: 'beginner',
        context: 'Informal / Peer',
        description: 'You are a new Intermediate student looking for the Computer Science lab on the 2nd floor. You see another student in the corridor and want to ask them for directions.',
        promptQuestion: 'How would you ask the student politely?',
      },
      {
        id: 'req-b-3',
        title: 'Asking to share a textbook',
        speechAct: 'request',
        difficulty: 'beginner',
        context: 'Informal / Peer (Equal status)',
        description: 'You forgot to bring your English Literature textbook to class. The student beside you has their copy open. You want to ask if you can share it during the lecture.',
        promptQuestion: 'How would you politely ask to share their textbook?',
      },
      {
        id: 'req-b-4',
        title: 'Requesting a seat in the canteen',
        speechAct: 'request',
        difficulty: 'beginner',
        context: 'Informal / Stranger',
        description: 'The college canteen is crowded during lunch break. You see an empty chair at a table where two students you don\'t know are sitting. You want to ask if you can sit there.',
        promptQuestion: 'How would you politely request to join their table?',
      },
      {
        id: 'req-b-5',
        title: 'Asking a friend to wait',
        speechAct: 'request',
        difficulty: 'beginner',
        context: 'Informal / Close Friend',
        description: 'Your friend is about to leave college for the day. You need to quickly collect a printout from the admin office and want them to wait five minutes for you so you can walk to the bus stop together.',
        promptQuestion: 'How would you ask your friend to wait for you?',
      },
    ],
    intermediate: [
      {
        id: 'req-i-1',
        title: 'At the library scenario',
        speechAct: 'request',
        difficulty: 'intermediate',
        context: 'Institutional / Service Encounter (Medium social distance)',
        description: 'You are at your college library and need an English literature reference book that is on the top shelf. You want to ask the librarian to help you get it down.',
        promptQuestion: 'How would you say this in English to the librarian?',
      },
      {
        id: 'req-i-2',
        title: 'Asking lecturer to clarify a concept',
        speechAct: 'request',
        difficulty: 'intermediate',
        context: 'Academic (Higher power differential)',
        description: 'After an English lecture, you didn\'t understand the difference between direct and indirect speech acts. You approach your lecturer at their desk to ask if they could explain it with an example.',
        promptQuestion: 'How would you phrase your request to your lecturer?',
      },
      {
        id: 'req-i-3',
        title: 'Requesting extra lab time',
        speechAct: 'request',
        difficulty: 'intermediate',
        context: 'Academic / Lab Setting (Medium power distance)',
        description: 'Your Physics experiment is incomplete because the apparatus was shared among too many groups. You need to ask the lab instructor if you can come back during the free period to finish your readings.',
        promptQuestion: 'How would you request extra lab time from your instructor?',
      },
      {
        id: 'req-i-4',
        title: 'Asking for a study room booking',
        speechAct: 'request',
        difficulty: 'intermediate',
        context: 'Institutional / Admin Staff',
        description: 'Your study group needs a quiet room in the library for a group revision session before midterms. You go to the admin counter to request a booking for Saturday morning.',
        promptQuestion: 'How would you politely request the room booking?',
      },
      {
        id: 'req-i-5',
        title: 'Requesting feedback on an essay draft',
        speechAct: 'request',
        difficulty: 'intermediate',
        context: 'Academic / Mentor (Higher power distance)',
        description: 'You have written a rough draft of your English Composition essay and want your teacher to review it before the final submission next week. You approach them after class.',
        promptQuestion: 'How would you ask your teacher to review your draft?',
      },
    ],
    advanced: [
      {
        id: 'req-a-1',
        title: 'Assignment extension scenario',
        speechAct: 'request',
        difficulty: 'advanced',
        context: 'Formal Academic (High social distance, high power, high imposition)',
        description: 'You have been sick with a high fever for three days and have an important term essay due tomorrow morning. You need to write or speak to Professor Mitchell to formally request a 48-hour deadline extension.',
        promptQuestion: 'How would you formulate this formal request in English?',
      },
      {
        id: 'req-a-2',
        title: 'Recommendation letter request',
        speechAct: 'request',
        difficulty: 'advanced',
        context: 'Formal Academic',
        description: 'You are applying for a competitive inter-college scholarship. You need to request a recommendation letter from your college principal who has a very busy schedule.',
        promptQuestion: 'How would you request the recommendation politely and respectfully?',
      },
      {
        id: 'req-a-3',
        title: 'Requesting fee installment plan',
        speechAct: 'request',
        difficulty: 'advanced',
        context: 'Formal / Administrative (High imposition)',
        description: 'Your family is facing temporary financial difficulties. You need to formally request the college accounts office to allow you to pay this semester\'s fees in three installments instead of a lump sum.',
        promptQuestion: 'How would you formally request a fee installment plan?',
      },
      {
        id: 'req-a-4',
        title: 'Requesting change of exam date',
        speechAct: 'request',
        difficulty: 'advanced',
        context: 'Formal Academic / Examination Board',
        description: 'Two of your final exams are scheduled on the same date. You need to write a formal request to the Controller of Examinations asking for one exam to be rescheduled.',
        promptQuestion: 'How would you write this formal request to the examination office?',
      },
      {
        id: 'req-a-5',
        title: 'Requesting internship opportunity',
        speechAct: 'request',
        difficulty: 'advanced',
        context: 'Professional / Career (High social distance)',
        description: 'You want to do a summer internship at a well-known research organization in Islamabad. You need to write to the HR Director introducing yourself and requesting an internship position in their communications department.',
        promptQuestion: 'How would you formally request this internship opportunity?',
      },
    ],
  },
  refusal: {
    beginner: [
      {
        id: 'ref-b-1',
        title: 'Weekend hangout invitation',
        speechAct: 'refusal',
        difficulty: 'beginner',
        context: 'Informal / Friends (Low social distance)',
        description: 'A close college friend invites you to go to a movie and cafe this Saturday, but you promised your family you would stay home for a family gathering. Politely decline without hurting their feelings.',
        promptQuestion: 'How would you say no politely to your friend?',
      },
      {
        id: 'ref-b-2',
        title: 'Sharing lunch at cafeteria',
        speechAct: 'refusal',
        difficulty: 'beginner',
        context: 'Informal / Friends',
        description: 'A classmate offers you some spicy snacks at the canteen, but your stomach is upset today. You need to politely refuse their offer with gratitude.',
        promptQuestion: 'How would you decline the food offer politely?',
      },
      {
        id: 'ref-b-3',
        title: 'Declining to lend your phone',
        speechAct: 'refusal',
        difficulty: 'beginner',
        context: 'Informal / Acquaintance',
        description: 'A classmate you don\'t know very well asks to borrow your phone to make a call. Your battery is low and you are expecting an important call from home. You need to decline politely.',
        promptQuestion: 'How would you politely say no to lending your phone?',
      },
      {
        id: 'ref-b-4',
        title: 'Declining to swap seats in class',
        speechAct: 'refusal',
        difficulty: 'beginner',
        context: 'Informal / Peer',
        description: 'A classmate asks you to swap your front-row seat with their back-row seat because they want to sit near a friend. You prefer the front row because of your eyesight. You want to decline kindly.',
        promptQuestion: 'How would you refuse the seat swap request politely?',
      },
      {
        id: 'ref-b-5',
        title: 'Saying no to copying homework',
        speechAct: 'refusal',
        difficulty: 'beginner',
        context: 'Informal / Peer (Ethical boundary)',
        description: 'A friend asks if they can quickly copy your Urdu homework before the teacher arrives. You don\'t feel comfortable letting someone copy your work. You want to refuse without sounding harsh.',
        promptQuestion: 'How would you decline this request tactfully?',
      },
    ],
    intermediate: [
      {
        id: 'ref-i-1',
        title: 'Party invitation scenario',
        speechAct: 'refusal',
        difficulty: 'intermediate',
        context: 'Social / Peer group (Need to preserve social face)',
        description: 'Your friend invites you to a birthday party on a day you already have a study commitment for your upcoming Intermediate board exams. You want to refuse the invitation politely.',
        promptQuestion: 'Please formulate your polite refusal in English.',
      },
      {
        id: 'ref-i-2',
        title: 'Borrowing notes refusal scenario',
        speechAct: 'refusal',
        difficulty: 'intermediate',
        context: 'Peer boundary setting',
        description: 'A classmate who frequently skips lectures asks to take your only handwritten revision notebook home overnight right before midterms. You need to politely refuse while offering a friendly alternative.',
        promptQuestion: 'How would you decline their request tactfully?',
      },
      {
        id: 'ref-i-3',
        title: 'Declining group project role',
        speechAct: 'refusal',
        difficulty: 'intermediate',
        context: 'Academic / Group Work',
        description: 'Your project group wants you to be the presenter for the final seminar because you are good at public speaking. However, you are already handling data analysis and report writing and feel overwhelmed. You need to decline the presenting role.',
        promptQuestion: 'How would you refuse this additional responsibility politely?',
      },
      {
        id: 'ref-i-4',
        title: 'Refusing to share exam answers',
        speechAct: 'refusal',
        difficulty: 'intermediate',
        context: 'Peer / Ethical (Academic integrity)',
        description: 'During a class test, a student sitting next to you whispers asking you to show your answer sheet. You don\'t want to cheat and risk getting caught. You need to refuse discreetly and without making a scene.',
        promptQuestion: 'How would you decline this request in a polite but firm way?',
      },
      {
        id: 'ref-i-5',
        title: 'Declining a tutoring request',
        speechAct: 'refusal',
        difficulty: 'intermediate',
        context: 'Peer / Social obligation',
        description: 'A junior student asks you to tutor them in Mathematics every evening after college. While you want to help, you have your own studies and cannot commit to daily sessions. You need to decline while being supportive.',
        promptQuestion: 'How would you politely refuse the daily tutoring commitment?',
      },
    ],
    advanced: [
      {
        id: 'ref-a-1',
        title: 'Declining student society role',
        speechAct: 'refusal',
        difficulty: 'advanced',
        context: 'Formal / Institutional Leadership',
        description: 'The college student society president asks you to take over as Event Coordinator for the annual gala. Because of your heavy academic workload in pre-medical/pre-engineering, you must decline politely and professionally.',
        promptQuestion: 'How would you phrase your refusal to the society president?',
      },
      {
        id: 'ref-a-2',
        title: 'Declining an internship offer politely',
        speechAct: 'refusal',
        difficulty: 'advanced',
        context: 'Professional / Career',
        description: 'A local educational organization has offered you an unpaid weekend research internship, but you have accepted another opportunity. Formulate a polite refusal expressing gratitude and maintaining a good relationship.',
        promptQuestion: 'How would you write this polite refusal?',
      },
      {
        id: 'ref-a-3',
        title: 'Declining a teacher\'s special assignment',
        speechAct: 'refusal',
        difficulty: 'advanced',
        context: 'Formal Academic (High power distance)',
        description: 'Your English teacher asks you to lead the college debate team for an inter-college competition next month. You are already committed to the drama society production during the same period and genuinely cannot do both. You need to respectfully decline your teacher\'s request.',
        promptQuestion: 'How would you respectfully decline your teacher\'s request?',
      },
      {
        id: 'ref-a-4',
        title: 'Refusing a sponsorship proposal',
        speechAct: 'refusal',
        difficulty: 'advanced',
        context: 'Professional / External Organization',
        description: 'As secretary of the college literary society, a local business offers to sponsor your annual event but requires you to exclusively promote their brand on all materials. Your society\'s policy prohibits exclusive sponsorship. You need to decline formally while leaving the door open for a different arrangement.',
        promptQuestion: 'How would you formally decline this sponsorship proposal?',
      },
      {
        id: 'ref-a-5',
        title: 'Declining a request from a senior colleague',
        speechAct: 'refusal',
        difficulty: 'advanced',
        context: 'Formal / Institutional (Senior-Junior dynamic)',
        description: 'A senior faculty member asks you to assist with organizing the annual convocation ceremony during the same week as your final exams. You respect them greatly but simply cannot take on extra responsibilities at this critical time.',
        promptQuestion: 'How would you decline this request from a senior faculty member?',
      },
    ],
  },
  apology: {
    beginner: [
      {
        id: 'apo-b-1',
        title: 'Accidental bump in the hallway',
        speechAct: 'apology',
        difficulty: 'beginner',
        context: 'Informal Everyday Encounter',
        description: 'While walking quickly between classes, you accidentally bumped into a fellow student, causing their notebook to drop. You need to apologize immediately and offer to pick it up.',
        promptQuestion: 'What would you say in English?',
      },
      {
        id: 'apo-b-2',
        title: 'Misplacing lab partner pen',
        speechAct: 'apology',
        difficulty: 'beginner',
        context: 'Informal Peer',
        description: 'You borrowed your biology lab partner\'s pen and accidentally left it in the classroom. Apologize sincerely and promise to replace it.',
        promptQuestion: 'How would you apologize to your partner?',
      },
      {
        id: 'apo-b-3',
        title: 'Forgetting to return a borrowed book',
        speechAct: 'apology',
        difficulty: 'beginner',
        context: 'Informal / Peer',
        description: 'You borrowed a novel from your friend last week and promised to return it on Monday. It is now Thursday and you kept forgetting to bring it. You see your friend in the hallway.',
        promptQuestion: 'How would you apologize for not returning the book on time?',
      },
      {
        id: 'apo-b-4',
        title: 'Accidentally stepping on someone\'s foot',
        speechAct: 'apology',
        difficulty: 'beginner',
        context: 'Informal / Public',
        description: 'In a crowded college corridor between classes, you accidentally step on another student\'s foot. They look at you in pain.',
        promptQuestion: 'How would you apologize to the student?',
      },
      {
        id: 'apo-b-5',
        title: 'Spilling tea on a friend\'s notes',
        speechAct: 'apology',
        difficulty: 'beginner',
        context: 'Informal / Close Friend',
        description: 'In the canteen, you accidentally knocked over your cup of tea and some of it spilled onto your friend\'s class notes. The notes are still readable but slightly stained.',
        promptQuestion: 'How would you apologize to your friend?',
      },
    ],
    intermediate: [
      {
        id: 'apo-i-1',
        title: 'Late to class scenario',
        speechAct: 'apology',
        difficulty: 'intermediate',
        context: 'Academic Authority (Medium-high power differential)',
        description: 'You arrive 15 minutes late to your Intermediate morning lecture because the public bus was stuck in severe traffic on Shahrah-e-Faisal. Apologize respectfully to your professor and ask permission to enter.',
        promptQuestion: 'How would you apologize to your professor as you enter?',
      },
      {
        id: 'apo-i-2',
        title: 'Making a mistake scenario',
        speechAct: 'apology',
        difficulty: 'intermediate',
        context: 'Collaborative Teamwork',
        description: 'While editing a shared presentation deck for your group project, you accidentally overwrote a classmate\'s slide. You want to apologize sincerely and let them know you are restoring it.',
        promptQuestion: 'How would you apologize in English to your teammate?',
      },
      {
        id: 'apo-i-3',
        title: 'Forgetting group meeting',
        speechAct: 'apology',
        difficulty: 'intermediate',
        context: 'Peer / Group Commitment',
        description: 'Your study group had planned a revision meeting at the library at 3 PM. You completely forgot and went home instead. Your group members are upset because they waited for you. You text them to apologize.',
        promptQuestion: 'How would you apologize to your study group?',
      },
      {
        id: 'apo-i-4',
        title: 'Submitting assignment late',
        speechAct: 'apology',
        difficulty: 'intermediate',
        context: 'Academic / Teacher (Power differential)',
        description: 'You submitted your Computer Science assignment one day late because you had a family emergency. You meet your teacher the next day and need to apologize and explain briefly.',
        promptQuestion: 'How would you apologize to your teacher for the late submission?',
      },
      {
        id: 'apo-i-5',
        title: 'Incorrect information to classmate',
        speechAct: 'apology',
        difficulty: 'intermediate',
        context: 'Peer / Trust',
        description: 'You told a classmate the wrong exam date, and they almost missed their preparation schedule. Fortunately another friend corrected them in time, but they are still annoyed with you.',
        promptQuestion: 'How would you apologize for giving the wrong information?',
      },
    ],
    advanced: [
      {
        id: 'apo-a-1',
        title: 'Missing scheduled faculty meeting',
        speechAct: 'apology',
        difficulty: 'advanced',
        context: 'Formal Institutional (High power differential, serious imposition)',
        description: 'You completely missed an individual academic counseling appointment with the College Vice Principal because you mixed up the dates. Write a formal, sincere apology explaining the oversight and asking to reschedule at their convenience.',
        promptQuestion: 'How would you write your formal apology?',
      },
      {
        id: 'apo-a-2',
        title: 'Damaged library archive volume',
        speechAct: 'apology',
        difficulty: 'advanced',
        context: 'Formal Institutional',
        description: 'Water spilled in your backpack and damaged a rare college reference library book. You need to apologize formally to the Chief Librarian, take full responsibility, and offer to pay for replacement.',
        promptQuestion: 'How would you apologize to the Chief Librarian?',
      },
      {
        id: 'apo-a-3',
        title: 'Disrupting a guest lecture',
        speechAct: 'apology',
        difficulty: 'advanced',
        context: 'Formal / Public Setting (High imposition)',
        description: 'During a guest lecture by a visiting professor from abroad, your phone rang loudly because you forgot to silence it. The entire auditorium turned to look at you, and the guest speaker was visibly interrupted.',
        promptQuestion: 'How would you formally apologize to the guest speaker after the lecture?',
      },
      {
        id: 'apo-a-4',
        title: 'Accidental plagiarism in research paper',
        speechAct: 'apology',
        difficulty: 'advanced',
        context: 'Formal Academic (Very high power distance)',
        description: 'Your research supervisor discovered that a paragraph in your term paper closely resembled a source you forgot to cite. It was an honest mistake in your notes. You need to apologize formally, take responsibility, and explain how you will correct it.',
        promptQuestion: 'How would you apologize to your research supervisor?',
      },
      {
        id: 'apo-a-5',
        title: 'Missing volunteer commitment',
        speechAct: 'apology',
        difficulty: 'advanced',
        context: 'Formal / Community Service',
        description: 'You had committed to volunteer at a college community service event organized by the Dean\'s office. On the day, you overslept and didn\'t show up. The organizer had to scramble to find a replacement. You need to write a formal apology to the Dean of Student Affairs.',
        promptQuestion: 'How would you write a formal apology to the Dean?',
      },
    ],
  },
};

/* ── Utility functions ── */

export function getScenariosForAct(
  speechAct: SpeechAct,
  difficulty: DifficultyLevel = 'intermediate'
): ScenarioInfo[] {
  return SCENARIOS_DATABASE[speechAct]?.[difficulty] || SCENARIOS_DATABASE.request.intermediate;
}

export function getAdaptiveScenario(
  speechAct: SpeechAct,
  difficulty: DifficultyLevel,
  excludeId?: string
): ScenarioInfo {
  const pool = SCENARIOS_DATABASE[speechAct]?.[difficulty] || SCENARIOS_DATABASE.request.intermediate;
  const filtered = pool.filter((s) => s.id !== excludeId);
  const candidates = filtered.length > 0 ? filtered : pool;
  const randomIndex = Math.floor(Math.random() * candidates.length);
  return candidates[randomIndex];
}

export function calculateNextDifficulty(
  current: DifficultyLevel,
  score: number
): DifficultyLevel {
  if (score >= 8) {
    if (current === 'beginner') return 'intermediate';
    if (current === 'intermediate') return 'advanced';
    return 'advanced';
  } else if (score <= 5) {
    if (current === 'advanced') return 'intermediate';
    if (current === 'intermediate') return 'beginner';
    return 'beginner';
  }
  return current;
}

/* ── Assessment Session Scenario Selection ──
   Returns exactly 15 AssessmentScenarioSlots:
   Slots  0-4  → Request (5 scenarios)
   Slots  5-9  → Refusal (5 scenarios)
   Slots 10-14 → Apology (5 scenarios)
   All at the specified difficulty level.
── */

const ASSESSMENT_ACT_ORDER: SpeechAct[] = ['request', 'refusal', 'apology'];
const SCENARIOS_PER_ACT = 5;

/**
 * Returns the pool of 5 scenarios for a given speech act at a given difficulty.
 * If fewer than 5 exist at that difficulty, backfills from adjacent difficulties.
 */
export function getAssessmentScenarioPool(
  speechAct: SpeechAct,
  difficulty: DifficultyLevel
): ScenarioInfo[] {
  const primary = SCENARIOS_DATABASE[speechAct]?.[difficulty] || [];

  if (primary.length >= SCENARIOS_PER_ACT) {
    return primary.slice(0, SCENARIOS_PER_ACT);
  }

  // Backfill from other difficulties if needed
  const fallbackOrder: DifficultyLevel[] =
    difficulty === 'beginner'
      ? ['intermediate', 'advanced']
      : difficulty === 'advanced'
        ? ['intermediate', 'beginner']
        : ['beginner', 'advanced'];

  const combined = [...primary];
  for (const fb of fallbackOrder) {
    if (combined.length >= SCENARIOS_PER_ACT) break;
    const extras = SCENARIOS_DATABASE[speechAct]?.[fb] || [];
    for (const s of extras) {
      if (combined.length >= SCENARIOS_PER_ACT) break;
      if (!combined.some((c) => c.id === s.id)) {
        combined.push(s);
      }
    }
  }

  return combined.slice(0, SCENARIOS_PER_ACT);
}

/**
 * Builds the full 15-slot assessment scenario list for a session.
 * Order: 5 Request → 5 Refusal → 5 Apology.
 * All at the specified difficulty level.
 */
export function buildSessionScenarioSlots(
  difficulty: DifficultyLevel
): AssessmentScenarioSlot[] {
  const slots: AssessmentScenarioSlot[] = [];
  let slotIndex = 0;

  for (const act of ASSESSMENT_ACT_ORDER) {
    const pool = getAssessmentScenarioPool(act, difficulty);
    for (const scenario of pool) {
      slots.push({
        slotIndex,
        speechAct: act,
        scenarioId: scenario.id,
        scenarioTitle: scenario.title,
        scenarioDescription: scenario.description,
        scenarioContext: scenario.context,
        scenarioPromptQuestion: scenario.promptQuestion,
        status: slotIndex === 0 ? 'active' : 'pending',
      });
      slotIndex++;
    }
  }

  return slots;
}

/** Total number of scenarios in one assessment session */
export const TOTAL_SESSION_SCENARIOS = ASSESSMENT_ACT_ORDER.length * SCENARIOS_PER_ACT; // 15
