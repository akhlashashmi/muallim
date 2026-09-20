import type { ScenarioInfo, SpeechAct, DifficultyLevel } from '../types/api';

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
    ],
  },
};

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
