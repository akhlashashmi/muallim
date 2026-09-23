export type HealthResponse = {
  status: 'ok';
  app: string;
  environment: string;
  gemini_configured: boolean;
  timestamp: string;
};

export type TeacherGender = 'female' | 'male';
export type GradeLevel = 'college' | 'primary' | 'kindergarten';
export type TeachingLanguage = 'english' | 'urdu';
export type ActiveView = 'chat' | 'home' | 'learning' | 'assessment' | 'history' | 'settings';
export type SettingsSection = 'profile' | 'ai' | 'preferences' | 'research' | 'system';

export type SpeechAct = 'request' | 'refusal' | 'apology';
export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';
export type Rating = 'Excellent' | 'Good' | 'Fair' | 'Developing';

export type ChatRole = 'user' | 'assistant' | 'system';

export type InteractionEvaluationResult = {
  isSpeechActAttempt: boolean;
  tutorReply: string;
  evaluation?: EvaluationPayload;
};

/* ── Structured AI Output ── */

export type PowerDistance = 'low' | 'medium' | 'high';
export type Imposition = 'low' | 'medium' | 'high';

export type ScenarioStructured = {
  title: string;
  context: string;
  relationship: string;
  powerDistance: PowerDistance;
  imposition: Imposition;
  description: string;
  promptQuestion: string;
};

export type ScenarioInfo = {
  id: string;
  title: string;
  speechAct: SpeechAct;
  difficulty: DifficultyLevel;
  context: string;
  description: string;
  promptQuestion: string;
};

export type ScenarioPayload = {
  speechAct: SpeechAct;
  scenario: ScenarioStructured;
  teachingIntro?: string;
  keyConsiderations?: string[];
  usefulPhrases?: string[];
};

export type PragmaticDimension = {
  name: string;
  score: number;
  maxScore: number;
  comment: string;
};

export type EvaluationPayload = {
  speechAct: SpeechAct;
  overallScore: number;
  rating: Rating;
  summary: string;
  dimensions: PragmaticDimension[];
  strengths: string[];
  improvements: string[];
  missingElements: string[];
  detectedFeatures: string[];
  modelResponse: string;
  rationale: string;
  nextDifficulty: DifficultyLevel;
};

/* ── Chat Message ── */

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  pending?: boolean;
  failed?: boolean;
  timestamp?: string;
  /** Structured scenario + teaching content from AI */
  scenario?: ScenarioPayload;
  /** Structured evaluation feedback from AI */
  evaluation?: EvaluationPayload;
  /** The student's original response this evaluation refers to */
  evaluatedResponse?: string;
};

/* ── Structured Assessment Session (15 scenarios) ── */

export type AssessmentSlotStatus = 'pending' | 'active' | 'completed';
export type AssessmentSessionStatus = 'in_progress' | 'completed' | 'abandoned';

/** Standardized Turn Scenario structure */
export type AssessmentTurnScenario = {
  id: string;
  speechAct: SpeechAct;
  level: DifficultyLevel;
  title: string;
  description: string;
  context: string;
  promptQuestion: string;
  attempted: boolean;
  score?: number;
};

/** Standardized Turn Feedback structure */
export type AssessmentTurnFeedback = {
  score: number;
  rating: Rating;
  summary: string;
  strengths: string[];
  improvements: string[];
  modelResponse: string;
  dimensions?: PragmaticDimension[];
};

/** Standardized { scenario, response, feedback } turn representation */
export type AssessmentTurn = {
  slotIndex: number;
  scenario: AssessmentTurnScenario;
  response: string;
  feedback?: AssessmentTurnFeedback;
  responseTimeMs?: number;
  timestamp: string;
};

/** A single assessment scenario slot within a session */
export type AssessmentScenarioSlot = {
  slotIndex: number;
  speechAct: SpeechAct;
  scenarioId: string;
  scenarioTitle: string;
  scenarioDescription: string;
  scenarioContext: string;
  scenarioPromptQuestion: string;
  status: AssessmentSlotStatus;
  studentResponse?: string;
  evaluation?: EvaluationPayload;
  responseTimestamp?: string;
  responseTimeMs?: number;
};

/** The complete assessment session (15 scenarios) */
export type AssessmentSession = {
  id: string;
  studentId: string;
  participantHash?: string;
  userEmail?: string;
  studentName?: string;
  sessionNumber: number;
  difficultyLevel: DifficultyLevel;
  status: AssessmentSessionStatus;
  slots: AssessmentScenarioSlot[];
  currentSlotIndex: number;
  startedAt: string;
  completedAt?: string;
  totalScore?: number;
  maxPossibleScore: number;
  averageScore?: number;
  requestAvgScore?: number;
  refusalAvgScore?: number;
  apologyAvgScore?: number;
};

/* ── Research Data ── */

export type ResearchLogEntry = {
  id: string;
  studentId: string;
  participantHash?: string;
  userEmail?: string;
  sessionId: string;
  attemptNumber: number;
  speechAct: SpeechAct;
  mode: 'learning' | 'assessment';
  difficultyLevel: DifficultyLevel;
  scenarioTitle: string;
  scenarioDescription: string;
  studentResponse: string;
  aiFeedback: string;
  score?: number;
  maxScore: number;
  rating?: Rating;
  modelExample?: string;
  date: string;
  timestamp: string;
  promptVersion: string;
  evaluationModel: string;
  keyPoints?: string[];
  evaluationRaw?: any;
  /** Assessment session fields (only populated for assessment mode) */
  assessmentSessionId?: string;
  sessionNumber?: number;
  slotIndex?: number;
  scenarioId?: string;
  responseTimeMs?: number;
};

export type HistorySession = {
  id: string;
  speechAct: SpeechAct;
  mode: 'learning' | 'assessment';
  scenarioTitle: string;
  date: string;
  timestamp: string;
  score?: number;
  maxScore?: number;
  difficultyLevel?: DifficultyLevel;
  messages: ChatMessage[];
  studentId?: string;
  participantHash?: string;
  userEmail?: string;
  studentName?: string;
  sessionNumber?: number;
  assessmentSessionId?: string;
};

export type ParticipantInfo = {
  participantHash: string;
  userEmail: string;
  studentName: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminResearchData = {
  participants: ParticipantInfo[];
  sessions: Array<{
    id: string;
    participantHash: string;
    userEmail: string;
    studentName: string;
    sessionNumber: number;
    difficultyLevel: DifficultyLevel;
    status: AssessmentSessionStatus;
    startedAt: string;
    completedAt?: string;
    totalScore?: number;
    averageScore?: number;
    requestAvgScore?: number;
    refusalAvgScore?: number;
    apologyAvgScore?: number;
    turns: AssessmentTurn[];
    createdAt: string;
  }>;
  conversations: Array<{
    id: string;
    participantHash: string;
    userEmail: string;
    studentName: string;
    mode: 'learning' | 'assessment';
    speechAct: SpeechAct;
    scenarioTitle: string;
    messages: ChatMessage[];
    score?: number;
    maxScore?: number;
    difficultyLevel?: DifficultyLevel;
    createdAt: string;
  }>;
  metrics: {
    totalParticipants: number;
    totalSessions: number;
    completedSessions: number;
    totalEvaluatedTurns: number;
    averageScoreOverall: number;
  };
};

export type StudentProfile = {
  studentId: string;
  name: string;
  email: string;
  difficultyLevel: DifficultyLevel;
  isAuthenticated: boolean;
};

export type TranscriptEntry = {
  id: string;
  speaker: 'user' | 'assistant';
  text: string;
  timestamp: number;
};

export type CallStatus =
  | 'idle'
  | 'permission'
  | 'connecting'
  | 'live'
  | 'reconnecting'
  | 'ending'
  | 'ended'
  | 'error';

export type LiveStartOptions = {
  apiKey: string;
  voiceName?: string;
  teacherGender: TeacherGender;
  gradeLevel?: GradeLevel;
  liveModel?: string;
  speechAct?: SpeechAct;
  mode?: 'learning' | 'assessment';
  difficulty?: DifficultyLevel;
  teachingLanguage?: TeachingLanguage;
  scenario?: ScenarioPayload;
  history?: ChatMessage[];
  studentName?: string;
};

export type EvaluateOrCoachParams = {
  apiKey: string;
  teacherGender: TeacherGender;
  chatModel?: string;
  speechAct: SpeechAct;
  mode: 'learning' | 'assessment';
  difficulty?: DifficultyLevel;
  scenario?: ScenarioPayload;
  scenarioDescription?: string;
  studentResponse: string;
  teachingLanguage?: 'english' | 'urdu';
  studentName?: string;
  history?: ChatMessage[];
};
