-- Migration: Add participant_hash and participant_hash_map for research de-identification
ALTER TABLE assessment_sessions ADD COLUMN participant_hash TEXT;
ALTER TABLE chat_conversations ADD COLUMN participant_hash TEXT;
ALTER TABLE research_interaction_logs ADD COLUMN participant_hash TEXT;

CREATE TABLE IF NOT EXISTS participant_hash_map (
  participant_hash TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  student_name TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_assessment_participant_hash ON assessment_sessions(participant_hash);
CREATE INDEX IF NOT EXISTS idx_conversations_participant_hash ON chat_conversations(participant_hash);
CREATE INDEX IF NOT EXISTS idx_research_participant_hash ON research_interaction_logs(participant_hash);
CREATE INDEX IF NOT EXISTS idx_hash_map_email ON participant_hash_map(user_email);
