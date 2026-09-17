export type HealthResponse = {
  status: 'ok';
  app: string;
  environment: string;
  gemini_configured: boolean;
  timestamp: string;
};

export type TeacherGender = 'female' | 'male';
export type GradeLevel = 'kindergarten' | 'primary';
export type ActiveView = 'chat' | 'call' | 'settings';

export type ChatRole = 'user' | 'assistant' | 'system';

export type ChatMessage = {
  id: string;
  role: ChatRole;
  text: string;
  pending?: boolean;
  failed?: boolean;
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
  gradeLevel: GradeLevel;
};
