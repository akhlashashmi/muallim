-- ═══════════════════════════════════════════════════════════════════
-- Cloudflare D1 Database Schema for AI Speech Acts Pragmatics Research
-- ═══════════════════════════════════════════════════════════════════

-- 1. Participant Hash Mapping (Privacy-Preserving Key)
CREATE TABLE IF NOT EXISTS participant_hash_map (
  participant_hash TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  student_name TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_hash_map_email ON participant_hash_map(user_email);

-- 2. Assessment Sessions (15-turn structured evaluations per student)
CREATE TABLE IF NOT EXISTS assessment_sessions (
  id TEXT PRIMARY KEY,
  participant_hash TEXT,
  user_email TEXT NOT NULL,
  student_name TEXT NOT NULL,
  session_number INTEGER NOT NULL,
  difficulty_level TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  total_score REAL DEFAULT 0,
  average_score REAL DEFAULT 0,
  request_avg REAL DEFAULT 0,
  refusal_avg REAL DEFAULT 0,
  apology_avg REAL DEFAULT 0,
  turns_json TEXT NOT NULL, -- JSON array of [{ scenario, response, feedback }]
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_assessment_user_email ON assessment_sessions(user_email);
CREATE INDEX IF NOT EXISTS idx_assessment_participant_hash ON assessment_sessions(participant_hash);
CREATE INDEX IF NOT EXISTS idx_assessment_status ON assessment_sessions(status);
CREATE INDEX IF NOT EXISTS idx_assessment_created_at ON assessment_sessions(created_at);

-- 3. General Conversation History (both Learning & Assessment modes)
CREATE TABLE IF NOT EXISTS chat_conversations (
  id TEXT PRIMARY KEY,
  participant_hash TEXT,
  user_email TEXT NOT NULL,
  student_name TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('learning', 'assessment')),
  speech_act TEXT NOT NULL CHECK (speech_act IN ('request', 'refusal', 'apology')),
  scenario_title TEXT,
  messages_json TEXT NOT NULL, -- JSON serialized ChatMessage[]
  score REAL,
  max_score REAL DEFAULT 10,
  difficulty_level TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_conversations_user_email ON chat_conversations(user_email);
CREATE INDEX IF NOT EXISTS idx_conversations_participant_hash ON chat_conversations(participant_hash);
CREATE INDEX IF NOT EXISTS idx_conversations_mode ON chat_conversations(mode);

-- 4. Granular Interaction / Research Logs (for statistical analysis: SPSS, R, Excel)
CREATE TABLE IF NOT EXISTS research_interaction_logs (
  id TEXT PRIMARY KEY,
  participant_hash TEXT,
  user_email TEXT NOT NULL,
  session_id TEXT NOT NULL,
  attempt_number INTEGER DEFAULT 1,
  speech_act TEXT NOT NULL,
  mode TEXT NOT NULL,
  difficulty_level TEXT NOT NULL,
  scenario_title TEXT,
  scenario_description TEXT,
  student_response TEXT NOT NULL,
  ai_feedback TEXT NOT NULL,
  score REAL,
  max_score REAL DEFAULT 10,
  rating TEXT,
  model_example TEXT,
  assessment_session_id TEXT,
  session_number INTEGER,
  slot_index INTEGER,
  scenario_id TEXT,
  response_time_ms INTEGER,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_research_user_email ON research_interaction_logs(user_email);
CREATE INDEX IF NOT EXISTS idx_research_participant_hash ON research_interaction_logs(participant_hash);
CREATE INDEX IF NOT EXISTS idx_research_assessment_session ON research_interaction_logs(assessment_session_id);
