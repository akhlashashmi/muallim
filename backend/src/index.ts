/**
 * Cloudflare Worker for AI Speech Acts Pragmatics Research
 * Storage Engine: Cloudflare D1 (SQLite)
 */

export interface AnalyticsEngineDataPoint {
  indexes?: string[];
  blobs?: (string | null)[];
  doubles?: number[];
}

export interface AnalyticsEngineDataset {
  writeDataPoint(event?: AnalyticsEngineDataPoint): void;
}

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  ANALYTICS?: AnalyticsEngineDataset;
  ENVIRONMENT?: string;
}

export type TurnScenario = {
  id: string;
  speechAct: 'request' | 'refusal' | 'apology';
  level: 'beginner' | 'intermediate' | 'advanced';
  title: string;
  description: string;
  context: string;
  promptQuestion: string;
  attempted: boolean;
  score?: number;
};

export type TurnFeedback = {
  score: number;
  rating: string;
  summary: string;
  strengths: string[];
  improvements: string[];
  modelResponse: string;
  dimensions?: Array<{
    name: string;
    score: number;
    maxScore: number;
    comment: string;
  }>;
};

export type AssessmentTurn = {
  slotIndex: number;
  scenario: TurnScenario;
  response: string;
  feedback?: TurnFeedback;
  responseTimeMs?: number;
  timestamp: string;
};

export type AssessmentSessionPayload = {
  id: string;
  participantHash?: string;
  userEmail: string;
  studentName: string;
  sessionNumber?: number;
  difficultyLevel: 'beginner' | 'intermediate' | 'advanced';
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: string;
  completedAt?: string;
  totalScore?: number;
  averageScore?: number;
  requestAvgScore?: number;
  refusalAvgScore?: number;
  apologyAvgScore?: number;
  turns: AssessmentTurn[];
};

// ── Participant Hash & Privacy Helpers ──

export function computeParticipantHash(email: string): string {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return 'pid_anonymous';
  let h1 = 0xdeadbeef ^ 0;
  let h2 = 0x41c6ce57 ^ 0;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `pid_${part1}${part2}`;
}

async function syncParticipantMap(
  db: D1Database,
  hash: string,
  email: string,
  name: string
): Promise<void> {
  try {
    await db.prepare(`
      INSERT INTO participant_hash_map (participant_hash, user_email, student_name, updated_at)
      VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT (participant_hash) DO UPDATE SET
        user_email = excluded.user_email,
        student_name = excluded.student_name,
        updated_at = datetime('now')
    `).bind(hash, email.trim().toLowerCase(), name || 'Student').run();
  } catch (err) {
    console.error('Participant map sync error:', err);
  }
}

// ── CORS Helper ──
const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  'Access-Control-Max-Age': '86400',
};

function jsonResponse(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

function csvResponse(csvContent: string, filename: string): Response {
  return new Response(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      ...corsHeaders,
    },
  });
}

function textResponse(content: string, filename: string, contentType = 'text/markdown; charset=utf-8'): Response {
  return new Response(content, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      ...corsHeaders,
    },
  });
}

const escapeCsv = (str: string | number | undefined | null) =>
  `"${String(str ?? '').replace(/"/g, '""')}"`;

function safeParseJson(str: string): any {
  try {
    return JSON.parse(str);
  } catch {
    return str;
  }
}

// In-memory circular buffer for zero-D1-write production diagnostics
export interface DiagnosticLogEntry {
  id: string;
  level: 'ERROR' | 'WARN' | 'INFO';
  category: string;
  eventName: string;
  message: string;
  details?: any;
  participantHash?: string | null;
  userEmail?: string | null;
  sessionId?: string | null;
  speechAct?: string | null;
  mode?: string | null;
  clientTimestamp: string;
  userAgent?: string;
  createdAt: string;
}

const MAX_MEMORY_LOGS = 200;
const memoryLogs: DiagnosticLogEntry[] = [];
let totalTelemetryEventsReceived = 0;
let totalTelemetryErrorsReceived = 0;

function pushDiagnosticLog(entry: DiagnosticLogEntry) {
  totalTelemetryEventsReceived++;
  if (entry.level === 'ERROR') totalTelemetryErrorsReceived++;
  memoryLogs.unshift(entry);
  if (memoryLogs.length > MAX_MEMORY_LOGS) {
    memoryLogs.pop();
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Handle preflight CORS
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const path = url.pathname.replace(/\/+$/, ''); // strip trailing slash

    // ── Static Assets (Serve React UI directly from Worker) ──
    if (!path.startsWith('/api') && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    try {
      // ── Health Check ──
      if (path === '/api/health' && request.method === 'GET') {
        return jsonResponse({
          status: 'ok',
          service: 'serverless-teacher-cloudflare-worker',
          environment: env.ENVIRONMENT || 'production',
          timestamp: new Date().toISOString(),
        });
      }

      // ── 1. Assessment Sessions ──

      // GET /api/assessment/sessions?email=...
      if (path === '/api/assessment/sessions' && request.method === 'GET') {
        const email = url.searchParams.get('email')?.trim().toLowerCase();
        if (!email) {
          return jsonResponse({ error: 'Missing required "email" query parameter' }, 400);
        }

        const stmt = env.DB.prepare(
          `SELECT * FROM assessment_sessions 
           WHERE user_email = ? 
           ORDER BY session_number DESC, started_at DESC`
        );
        const { results } = await stmt.bind(email).all();

        const formatted = (results || []).map((row: any) => ({
          id: row.id,
          userEmail: row.user_email,
          studentName: row.student_name,
          sessionNumber: row.session_number,
          difficultyLevel: row.difficulty_level,
          status: row.status,
          startedAt: row.started_at,
          completedAt: row.completed_at,
          totalScore: row.total_score,
          averageScore: row.average_score,
          requestAvgScore: row.request_avg,
          refusalAvgScore: row.refusal_avg,
          apologyAvgScore: row.apology_avg,
          turns: JSON.parse(row.turns_json || '[]'),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));

        return jsonResponse({ sessions: formatted });
      }

      // GET /api/assessment/sessions/:id
      const sessionMatch = path.match(/^\/api\/assessment\/sessions\/([^/]+)$/);
      if (sessionMatch && request.method === 'GET') {
        const sessionId = sessionMatch[1];
        const stmt = env.DB.prepare('SELECT * FROM assessment_sessions WHERE id = ?');
        const row: any = await stmt.bind(sessionId).first();

        if (!row) {
          return jsonResponse({ error: 'Session not found' }, 404);
        }

        return jsonResponse({
          session: {
            id: row.id,
            userEmail: row.user_email,
            studentName: row.student_name,
            sessionNumber: row.session_number,
            difficultyLevel: row.difficulty_level,
            status: row.status,
            startedAt: row.started_at,
            completedAt: row.completed_at,
            totalScore: row.total_score,
            averageScore: row.average_score,
            requestAvgScore: row.request_avg,
            refusalAvgScore: row.refusal_avg,
            apologyAvgScore: row.apology_avg,
            turns: JSON.parse(row.turns_json || '[]'),
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          },
        });
      }

      // POST /api/assessment/sessions (Create or Checkpoint Upsert)
      if (path === '/api/assessment/sessions' && request.method === 'POST') {
        const body: AssessmentSessionPayload = await request.json();
        const userEmail = (body.userEmail || '').trim().toLowerCase();

        if (!userEmail) {
          return jsonResponse({ error: 'userEmail is required' }, 400);
        }
        if (!body.id) {
          return jsonResponse({ error: 'Session id is required' }, 400);
        }

        // Determine session number if not explicitly set
        let sessionNumber = body.sessionNumber;
        if (!sessionNumber || sessionNumber <= 0) {
          // Check if session already exists
          const existing: any = await env.DB.prepare(
            'SELECT session_number FROM assessment_sessions WHERE id = ?'
          ).bind(body.id).first();

          if (existing?.session_number) {
            sessionNumber = existing.session_number;
          } else {
            // Count completed/existing sessions for this student email
            const countRow: any = await env.DB.prepare(
              'SELECT COUNT(*) as count FROM assessment_sessions WHERE user_email = ?'
            ).bind(userEmail).first();
            sessionNumber = (countRow?.count || 0) + 1;
          }
        }

        const turnsJson = JSON.stringify(body.turns || []);
        const totalScore = body.totalScore ?? 0;
        const avgScore = body.averageScore ?? 0;
        const reqAvg = body.requestAvgScore ?? 0;
        const refAvg = body.refusalAvgScore ?? 0;
        const apoAvg = body.apologyAvgScore ?? 0;

        // Upsert into D1
        await env.DB.prepare(`
          INSERT INTO assessment_sessions (
            id, user_email, student_name, session_number, difficulty_level,
            status, started_at, completed_at, total_score, average_score,
            request_avg, refusal_avg, apology_avg, turns_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT (id) DO UPDATE SET
            status = excluded.status,
            completed_at = excluded.completed_at,
            total_score = excluded.total_score,
            average_score = excluded.average_score,
            request_avg = excluded.request_avg,
            refusal_avg = excluded.refusal_avg,
            apology_avg = excluded.apology_avg,
            turns_json = excluded.turns_json,
            updated_at = datetime('now')
        `).bind(
          body.id,
          userEmail,
          body.studentName || 'Student',
          sessionNumber,
          body.difficultyLevel || 'intermediate',
          body.status || 'in_progress',
          body.startedAt || new Date().toISOString(),
          body.completedAt || null,
          totalScore,
          avgScore,
          reqAvg,
          refAvg,
          apoAvg,
          turnsJson
        ).run();

        return jsonResponse({
          success: true,
          sessionId: body.id,
          sessionNumber,
          status: body.status,
          turnsRecorded: (body.turns || []).length,
        });
      }

      // DELETE /api/assessment/sessions?id=...&email=...
      if (path === '/api/assessment/sessions' && request.method === 'DELETE') {
        const id = url.searchParams.get('id');
        const email = url.searchParams.get('email')?.trim().toLowerCase();
        if (!id) {
          return jsonResponse({ error: 'Missing required "id" query parameter' }, 400);
        }

        if (email) {
          await env.DB.prepare(
            'DELETE FROM assessment_sessions WHERE id = ? AND user_email = ?'
          ).bind(id, email).run();
        } else {
          await env.DB.prepare(
            'DELETE FROM assessment_sessions WHERE id = ?'
          ).bind(id).run();
        }

        return jsonResponse({ success: true, deletedId: id });
      }

      // ── 2. Chat Conversations (Learning / General Mode) ──

      // GET /api/conversations?email=...
      if (path === '/api/conversations' && request.method === 'GET') {
        const email = url.searchParams.get('email')?.trim().toLowerCase();
        if (!email) {
          return jsonResponse({ error: 'Missing required "email" query parameter' }, 400);
        }

        const stmt = env.DB.prepare(
          `SELECT * FROM chat_conversations 
           WHERE user_email = ? 
           ORDER BY created_at DESC`
        );
        const { results } = await stmt.bind(email).all();

        const formatted = (results || []).map((row: any) => {
          let sessionNumber: number | undefined;
          if (row.scenario_title) {
            const m = row.scenario_title.match(/#(\d+)/);
            if (m) sessionNumber = parseInt(m[1], 10);
          }
          return {
            id: row.id,
            studentId: row.user_email,
            userEmail: row.user_email,
            studentName: row.student_name,
            mode: row.mode,
            speechAct: row.speech_act,
            scenarioTitle: row.scenario_title || 'Speech Act Practice',
            sessionNumber,
            assessmentSessionId: row.mode === 'assessment' ? row.id : undefined,
            messages: JSON.parse(row.messages_json || '[]'),
            score: row.score,
            maxScore: row.max_score,
            difficultyLevel: row.difficulty_level,
            date: new Date(row.created_at).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
            timestamp: new Date(row.created_at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          };
        });

        return jsonResponse({ conversations: formatted });
      }

      // POST /api/conversations (Save/Upsert Conversation)
      if (path === '/api/conversations' && request.method === 'POST') {
        const body: any = await request.json();
        const userEmail = (body.userEmail || body.studentId || '').trim().toLowerCase();

        if (!userEmail) {
          return jsonResponse({ error: 'userEmail is required' }, 400);
        }
        if (!body.id) {
          return jsonResponse({ error: 'id is required' }, 400);
        }

        const messagesJson = JSON.stringify(body.messages || []);

        await env.DB.prepare(`
          INSERT INTO chat_conversations (
            id, user_email, student_name, mode, speech_act, scenario_title,
            messages_json, score, max_score, difficulty_level, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT (id) DO UPDATE SET
            messages_json = excluded.messages_json,
            score = excluded.score,
            scenario_title = excluded.scenario_title,
            updated_at = datetime('now')
        `).bind(
          body.id,
          userEmail,
          body.studentName || 'Student',
          body.mode || 'learning',
          body.speechAct || 'request',
          body.scenarioTitle || 'Speech Act Practice',
          messagesJson,
          body.score !== undefined ? body.score : null,
          body.maxScore !== undefined ? body.maxScore : 10,
          body.difficultyLevel || 'intermediate'
        ).run();

        return jsonResponse({ success: true, id: body.id });
      }

      // DELETE /api/conversations?id=...&email=...
      if (path === '/api/conversations' && request.method === 'DELETE') {
        const id = url.searchParams.get('id');
        const email = url.searchParams.get('email')?.trim().toLowerCase();
        if (!id) {
          return jsonResponse({ error: 'Missing required "id" query parameter' }, 400);
        }

        if (email) {
          await env.DB.prepare(
            'DELETE FROM chat_conversations WHERE id = ? AND user_email = ?'
          ).bind(id, email).run();
        } else {
          await env.DB.prepare(
            'DELETE FROM chat_conversations WHERE id = ?'
          ).bind(id).run();
        }

        return jsonResponse({ success: true, deletedId: id });
      }

      // ── 3. Granular Research Interaction Log ──

      // POST /api/research/log
      if (path === '/api/research/log' && request.method === 'POST') {
        const body: any = await request.json();
        const userEmail = (body.userEmail || body.studentId || '').trim().toLowerCase();
        const logId = body.id || crypto.randomUUID();

        await env.DB.prepare(`
          INSERT INTO research_interaction_logs (
            id, user_email, session_id, attempt_number, speech_act, mode,
            difficulty_level, scenario_title, scenario_description,
            student_response, ai_feedback, score, max_score, rating,
            model_example, assessment_session_id, session_number,
            slot_index, scenario_id, response_time_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          logId,
          userEmail,
          body.sessionId || crypto.randomUUID(),
          body.attemptNumber || 1,
          body.speechAct || 'request',
          body.mode || 'assessment',
          body.difficultyLevel || 'intermediate',
          body.scenarioTitle || '',
          body.scenarioDescription || '',
          body.studentResponse || '',
          body.aiFeedback || '',
          body.score !== undefined ? body.score : null,
          body.maxScore !== undefined ? body.maxScore : 10,
          body.rating || null,
          body.modelExample || null,
          body.assessmentSessionId || null,
          body.sessionNumber !== undefined ? body.sessionNumber : null,
          body.slotIndex !== undefined ? body.slotIndex : null,
          body.scenarioId || null,
          body.responseTimeMs !== undefined ? body.responseTimeMs : null
        ).run();

        return jsonResponse({ success: true, logId });
      }

      // ── 4. Admin / Researcher Dataset & Portal Endpoints ──

      // GET /api/admin/all-data (Unified Research Portal Data)
      if (path === '/api/admin/all-data' && request.method === 'GET') {
        const [mapRes, sessionsRes, convsRes] = await Promise.all([
          env.DB.prepare('SELECT * FROM participant_hash_map ORDER BY updated_at DESC').all(),
          env.DB.prepare('SELECT * FROM assessment_sessions ORDER BY session_number DESC, started_at DESC').all(),
          env.DB.prepare('SELECT * FROM chat_conversations ORDER BY created_at DESC LIMIT 500').all(),
        ]);

        const participantMap = new Map<string, any>();
        (mapRes.results || []).forEach((p: any) => {
          participantMap.set(p.participant_hash, {
            participantHash: p.participant_hash,
            userEmail: p.user_email,
            studentName: p.student_name,
            createdAt: p.created_at,
            updatedAt: p.updated_at,
          });
        });

        // Ensure participants present in sessions or conversations are included
        (sessionsRes.results || []).forEach((s: any) => {
          const hash = s.participant_hash || computeParticipantHash(s.user_email);
          if (!participantMap.has(hash)) {
            participantMap.set(hash, {
              participantHash: hash,
              userEmail: s.user_email || 'unknown',
              studentName: s.student_name || 'Participant',
              createdAt: s.created_at || s.started_at,
              updatedAt: s.updated_at || s.started_at,
            });
            if (s.user_email) {
              syncParticipantMap(env.DB, hash, s.user_email, s.student_name || 'Participant').catch(() => { });
            }
          }
        });

        const participants = Array.from(participantMap.values());

        const sessions = (sessionsRes.results || []).map((row: any) => {
          const participantHash = row.participant_hash || computeParticipantHash(row.user_email);
          return {
            id: row.id,
            participantHash,
            userEmail: row.user_email,
            studentName: row.student_name,
            sessionNumber: row.session_number,
            difficultyLevel: row.difficulty_level,
            status: row.status,
            startedAt: row.started_at,
            completedAt: row.completed_at,
            totalScore: row.total_score,
            averageScore: row.average_score,
            requestAvgScore: row.request_avg,
            refusalAvgScore: row.refusal_avg,
            apologyAvgScore: row.apology_avg,
            turns: JSON.parse(row.turns_json || '[]'),
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          };
        });

        const conversations = (convsRes.results || []).map((row: any) => {
          const participantHash = row.participant_hash || computeParticipantHash(row.user_email);
          return {
            id: row.id,
            participantHash,
            userEmail: row.user_email,
            studentName: row.student_name,
            mode: row.mode,
            speechAct: row.speech_act,
            scenarioTitle: row.scenario_title || 'Speech Act Practice',
            messages: JSON.parse(row.messages_json || '[]'),
            score: row.score,
            maxScore: row.max_score,
            difficultyLevel: row.difficulty_level,
            createdAt: row.created_at,
          };
        });

        // Compute summary metrics
        const completedSessions = sessions.filter((s: any) => s.status === 'completed');
        const totalEvaluatedTurns = sessions.reduce((acc: number, s: any) => {
          return acc + (s.turns || []).filter((t: any) => t.feedback && t.response).length;
        }, 0);

        const avgScoreOverall = completedSessions.length > 0
          ? Number((completedSessions.reduce((acc: number, s: any) => acc + (s.averageScore || 0), 0) / completedSessions.length).toFixed(2))
          : 0;

        return jsonResponse({
          participants,
          sessions,
          conversations,
          metrics: {
            totalParticipants: participants.length,
            totalSessions: sessions.length,
            completedSessions: completedSessions.length,
            totalEvaluatedTurns,
            averageScoreOverall: avgScoreOverall,
          },
        });
      }

      // GET /api/admin/export?type=sessions|slots|transcripts|hashmap|corpus&format=csv|json
      if (path === '/api/admin/export' && request.method === 'GET') {
        const type = url.searchParams.get('type') || 'sessions';
        const format = url.searchParams.get('format') || 'csv';

        // 1. Participant Hash Map Key Export (De-identification Crosswalk)
        if (type === 'hashmap') {
          const [mapRes, sessRes] = await Promise.all([
            env.DB.prepare('SELECT * FROM participant_hash_map ORDER BY student_name ASC').all(),
            env.DB.prepare('SELECT DISTINCT user_email, student_name, participant_hash, created_at, updated_at FROM assessment_sessions').all(),
          ]);

          const unifiedMap = new Map<string, any>();
          (mapRes.results || []).forEach((r: any) => {
            unifiedMap.set(r.participant_hash, r);
          });
          (sessRes.results || []).forEach((r: any) => {
            const hash = r.participant_hash || computeParticipantHash(r.user_email);
            if (!unifiedMap.has(hash) && r.user_email) {
              unifiedMap.set(hash, {
                participant_hash: hash,
                student_name: r.student_name || 'Participant',
                user_email: r.user_email,
                created_at: r.created_at || new Date().toISOString(),
                updated_at: r.updated_at || new Date().toISOString(),
              });
            }
          });

          const allParticipants = Array.from(unifiedMap.values());

          if (format === 'json') {
            return jsonResponse({ participantHashMap: allParticipants });
          }

          const headers = ['Participant Hash (ID)', 'Student Name', 'Student Email', 'Registered At', 'Last Active'];
          const rows = allParticipants.map((r: any) => [
            escapeCsv(r.participant_hash),
            escapeCsv(r.student_name),
            escapeCsv(r.user_email),
            escapeCsv(r.created_at),
            escapeCsv(r.updated_at),
          ]);
          const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
          return csvResponse(csv, `SpeechActs_Participant_HashMap_${new Date().toISOString().slice(0, 10)}.csv`);
        }

        // 2. Full Qualitative Formatted Dialogue Transcripts
        if (type === 'transcripts') {
          const stmt = env.DB.prepare('SELECT * FROM assessment_sessions ORDER BY started_at DESC');
          const { results } = await stmt.all();

          let markdown = `# AI Speech Acts Pragmatics Study - Assessment Transcripts\n`;
          markdown += `Generated: ${new Date().toISOString()}\n`;
          markdown += `Total Sessions: ${(results || []).length}\n\n`;

          (results || []).forEach((row: any, sessionIdx: number) => {
            const pHash = row.participant_hash || computeParticipantHash(row.user_email);
            const turns: AssessmentTurn[] = JSON.parse(row.turns_json || '[]');
            markdown += `================================================================================\n`;
            markdown += `SESSION #${sessionIdx + 1} | ID: ${row.id}\n`;
            markdown += `PARTICIPANT HASH : ${pHash}\n`;
            markdown += `Student Name     : ${row.student_name} (${row.user_email})\n`;
            markdown += `Session Number   : ${row.session_number}\n`;
            markdown += `Difficulty Level : ${row.difficulty_level.toUpperCase()}\n`;
            markdown += `Status           : ${row.status.toUpperCase()}\n`;
            markdown += `Started At       : ${row.started_at}\n`;
            markdown += `Completed At     : ${row.completed_at || 'In-Progress / Checkpointed'}\n`;
            markdown += `Overall Score    : ${row.average_score ?? 0} / 10 (Total: ${row.total_score ?? 0})\n`;
            markdown += `Sub-Scores       : Request Avg: ${row.request_avg ?? 0} | Refusal Avg: ${row.refusal_avg ?? 0} | Apology Avg: ${row.apology_avg ?? 0}\n`;
            markdown += `================================================================================\n\n`;

            if (turns.length === 0) {
              markdown += `(No turns recorded for this session)\n\n`;
            } else {
              turns.forEach((t) => {
                const actName = (t.scenario.speechAct || 'UNKNOWN').toUpperCase();
                markdown += `--- [Turn ${t.slotIndex + 1}/15] SPEECH ACT: ${actName} | Scenario ID: ${t.scenario.id} ---\n`;
                markdown += `Title      : ${t.scenario.title}\n`;
                markdown += `Context    : ${t.scenario.context}\n`;
                markdown += `Description: ${t.scenario.description}\n`;
                markdown += `Prompt     : ${t.scenario.promptQuestion}\n\n`;
                markdown += `Student Response:\n"${t.response || '[No Response]'}"\n\n`;

                if (t.feedback) {
                  markdown += `AI Evaluation (Score: ${t.feedback.score}/10 - Rating: ${t.feedback.rating}):\n`;
                  markdown += `Summary    : ${t.feedback.summary}\n`;
                  if (t.feedback.strengths && t.feedback.strengths.length > 0) {
                    markdown += `Strengths  :\n`;
                    t.feedback.strengths.forEach((s) => { markdown += `  + ${s}\n`; });
                  }
                  if (t.feedback.improvements && t.feedback.improvements.length > 0) {
                    markdown += `Improvement:\n`;
                    t.feedback.improvements.forEach((imp) => { markdown += `  - ${imp}\n`; });
                  }
                  if (t.feedback.modelResponse) {
                    markdown += `Model Ans  : "${t.feedback.modelResponse}"\n`;
                  }
                } else {
                  markdown += `AI Evaluation: [Pending / Unevaluated]\n`;
                }
                markdown += `\n--------------------------------------------------------------------------------\n\n`;
              });
            }
            markdown += `\n\n`;
          });

          return textResponse(
            markdown,
            `SpeechActs_Transcripts_${new Date().toISOString().slice(0, 10)}.md`
          );
        }

        // 3. Assessment Sessions (Longitudinal progress summary)
        if (type === 'sessions') {
          const stmt = env.DB.prepare(
            `SELECT * FROM assessment_sessions ORDER BY user_email ASC, session_number ASC`
          );
          const { results } = await stmt.all();

          if (format === 'json') {
            const formatted = (results || []).map((r: any) => ({
              ...r,
              participantHash: r.participant_hash || computeParticipantHash(r.user_email),
              turns: JSON.parse(r.turns_json || '[]'),
            }));
            return jsonResponse({ assessmentSessions: formatted });
          }

          const headers = [
            'Participant Hash (ID)',
            'Student Email',
            'Student Name',
            'Session ID',
            'Session Number',
            'Difficulty Level',
            'Status',
            'Started At',
            'Completed At',
            'Completed Turns',
            'Total Score',
            'Average Score (/10)',
            'Request Avg (/10)',
            'Refusal Avg (/10)',
            'Apology Avg (/10)',
          ];

          const rows = (results || []).map((r: any) => {
            const pHash = r.participant_hash || computeParticipantHash(r.user_email);
            const turns: any[] = JSON.parse(r.turns_json || '[]');
            const completedCount = turns.filter((t) => t.feedback && t.response).length;
            return [
              escapeCsv(pHash),
              escapeCsv(r.user_email),
              escapeCsv(r.student_name),
              escapeCsv(r.id),
              escapeCsv(r.session_number),
              escapeCsv(r.difficulty_level),
              escapeCsv(r.status),
              escapeCsv(r.started_at),
              escapeCsv(r.completed_at),
              escapeCsv(completedCount),
              escapeCsv(r.total_score),
              escapeCsv(r.average_score),
              escapeCsv(r.request_avg),
              escapeCsv(r.refusal_avg),
              escapeCsv(r.apology_avg),
            ].join(',');
          });

          const csv = [headers.join(','), ...rows].join('\r\n');
          return csvResponse(
            csv,
            `SpeechActs_Admin_AssessmentSessions_${new Date().toISOString().slice(0, 10)}.csv`
          );
        }

        // 4. Granular Scenario Responses (15 rows per session)
        if (type === 'slots') {
          const stmt = env.DB.prepare(
            `SELECT * FROM assessment_sessions ORDER BY user_email ASC, session_number ASC`
          );
          const { results } = await stmt.all();

          const allSlots: any[] = [];
          (results || []).forEach((r: any) => {
            const pHash = r.participant_hash || computeParticipantHash(r.user_email);
            const turns: AssessmentTurn[] = JSON.parse(r.turns_json || '[]');
            turns.forEach((t) => {
              allSlots.push({
                participantHash: pHash,
                userEmail: r.user_email,
                studentName: r.student_name,
                sessionId: r.id,
                sessionNumber: r.session_number,
                difficultyLevel: r.difficulty_level,
                slotIndex: t.slotIndex + 1,
                speechAct: t.scenario.speechAct,
                scenarioId: t.scenario.id,
                scenarioTitle: t.scenario.title,
                scenarioContext: t.scenario.context,
                scenarioPrompt: t.scenario.promptQuestion,
                studentResponse: t.response,
                responseTimeMs: t.responseTimeMs,
                score: t.feedback?.score ?? t.scenario.score,
                rating: t.feedback?.rating,
                aiSummary: t.feedback?.summary,
                modelResponse: t.feedback?.modelResponse,
                timestamp: t.timestamp,
              });
            });
          });

          if (format === 'json') {
            return jsonResponse({ assessmentSlots: allSlots });
          }

          const headers = [
            'Participant Hash (ID)',
            'Student Email',
            'Student Name',
            'Session ID',
            'Session Number',
            'Difficulty Level',
            'Slot Number (1-15)',
            'Speech Act',
            'Scenario ID',
            'Scenario Title',
            'Scenario Context',
            'Scenario Prompt',
            'Student Response',
            'Response Time (ms)',
            'Score (/10)',
            'Rating',
            'AI Feedback Summary',
            'Model Response',
            'Timestamp',
          ];

          const rows = allSlots.map((s) =>
            [
              escapeCsv(s.participantHash),
              escapeCsv(s.userEmail),
              escapeCsv(s.studentName),
              escapeCsv(s.sessionId),
              escapeCsv(s.sessionNumber),
              escapeCsv(s.difficultyLevel),
              escapeCsv(s.slotIndex),
              escapeCsv(s.speechAct),
              escapeCsv(s.scenarioId),
              escapeCsv(s.scenarioTitle),
              escapeCsv(s.scenarioContext),
              escapeCsv(s.scenarioPrompt),
              escapeCsv(s.studentResponse),
              escapeCsv(s.responseTimeMs),
              escapeCsv(s.score),
              escapeCsv(s.rating),
              escapeCsv(s.aiSummary),
              escapeCsv(s.modelResponse),
              escapeCsv(s.timestamp),
            ].join(',')
          );

          const csv = [headers.join(','), ...rows].join('\r\n');
          return csvResponse(
            csv,
            `SpeechActs_Admin_AssessmentSlots_${new Date().toISOString().slice(0, 10)}.csv`
          );
        }

        // 5. Complete Corpus Dump (JSON)
        if (type === 'corpus') {
          const [mapRes, sessRes, convsRes] = await Promise.all([
            env.DB.prepare('SELECT * FROM participant_hash_map').all(),
            env.DB.prepare('SELECT * FROM assessment_sessions').all(),
            env.DB.prepare('SELECT * FROM chat_conversations').all(),
          ]);

          return jsonResponse({
            exportedAt: new Date().toISOString(),
            participants: mapRes.results || [],
            sessions: (sessRes.results || []).map((s: any) => ({
              ...s,
              participantHash: s.participant_hash || computeParticipantHash(s.user_email),
              turns: JSON.parse(s.turns_json || '[]'),
            })),
            conversations: (convsRes.results || []).map((c: any) => ({
              ...c,
              participantHash: c.participant_hash || computeParticipantHash(c.user_email),
              messages: JSON.parse(c.messages_json || '[]'),
            })),
          });
        }

        // 6. System Logs Export (CSV / JSON) — 0 D1 Reads / 0 D1 Writes
        if (type === 'logs') {
          const exportRows: DiagnosticLogEntry[] = [...memoryLogs];

          if (format === 'json') {
            return jsonResponse({
              exportedAt: new Date().toISOString(),
              total: exportRows.length,
              engine: env.ANALYTICS ? 'cloudflare_analytics_engine' : 'memory_stream',
              d1WritesConsumed: 0,
              logs: exportRows,
            });
          }

          const headers = [
            'ID',
            'Level',
            'Category',
            'Event Name',
            'Message',
            'Details (JSON)',
            'Participant Hash',
            'Speech Act',
            'Mode',
            'Client Timestamp',
            'Created At',
          ];

          const rows = exportRows.map((r) => [
            escapeCsv(r.id),
            escapeCsv(r.level),
            escapeCsv(r.category),
            escapeCsv(r.eventName),
            escapeCsv(r.message),
            escapeCsv(typeof r.details === 'object' ? JSON.stringify(r.details) : r.details),
            escapeCsv(r.participantHash),
            escapeCsv(r.speechAct),
            escapeCsv(r.mode),
            escapeCsv(r.clientTimestamp),
            escapeCsv(r.createdAt),
          ]);

          const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
          return csvResponse(csv, `SpeechActs_SystemLogs_${new Date().toISOString().slice(0, 10)}.csv`);
        }

        return jsonResponse(
          { error: 'Invalid export type. Supported: "sessions", "slots", "transcripts", "hashmap", "corpus", "logs"' },
          400
        );
      }

      // ── 5. Cloudflare Native Telemetry & Production Diagnostics (0 D1 Writes Guaranteed) ──

      // Helper function to process each log entry with Cloudflare Analytics Engine
      const processTelemetryEvent = async (item: any) => {
        const rawLevel = String(item.level || 'INFO').toUpperCase();
        const level: 'ERROR' | 'WARN' | 'INFO' = ['ERROR', 'WARN', 'INFO'].includes(rawLevel)
          ? (rawLevel as any)
          : 'INFO';
        const category = String(item.category || 'general').slice(0, 40);
        const eventName = String(item.eventName || item.event_name || 'log_event').slice(0, 60);
        const message = String(item.message || '').slice(0, 500);
        const detailsJson = item.details !== undefined
          ? (typeof item.details === 'string' ? item.details : JSON.stringify(item.details))
          : (item.details_json || null);
        const userEmail = (item.userEmail || item.user_email || '').trim().toLowerCase();
        const participantHash = item.participantHash || item.participant_hash || (userEmail ? computeParticipantHash(userEmail) : null);
        const sessionId = item.sessionId || item.session_id || null;
        const speechAct = item.speechAct || item.speech_act || null;
        const mode = item.mode || null;
        const clientTimestamp = item.clientTimestamp || item.client_timestamp || new Date().toISOString();
        const userAgent = (item.userAgent || item.user_agent || request.headers.get('user-agent') || '').slice(0, 200);
        const id = item.id || crypto.randomUUID();
        const nowIso = new Date().toISOString();

        // 1. Cloudflare Workers Analytics Engine (10M free data points / month, 0 D1 writes!)
        if (env.ANALYTICS) {
          try {
            env.ANALYTICS.writeDataPoint({
              indexes: [level],
              blobs: [
                category,
                eventName,
                message,
                participantHash || 'anonymous',
                speechAct || '',
                mode || '',
                sessionId || '',
                userAgent.slice(0, 80),
                detailsJson ? detailsJson.slice(0, 400) : '',
              ],
              doubles: [
                item.details?.latencyMs || 0,
                item.details?.score || 0,
                1,
              ],
            });
          } catch (aeErr) {
            console.warn('[Analytics Engine write failed]:', aeErr);
          }
        }

        // 2. In-Memory Diagnostic Buffer (Fast, 0 D1 writes, instant admin inspect)
        const logEntry: DiagnosticLogEntry = {
          id,
          level,
          category,
          eventName,
          message,
          details: item.details || (detailsJson ? safeParseJson(detailsJson) : undefined),
          participantHash,
          userEmail: userEmail || null,
          sessionId,
          speechAct,
          mode,
          clientTimestamp,
          userAgent,
          createdAt: nowIso,
        };
        pushDiagnosticLog(logEntry);

        // 3. Cloudflare Workers Logs (Live stream to Cloudflare Dashboard & wrangler tail, 0 D1 writes)
        if (level === 'ERROR') {
          console.error(`[TELEMETRY_ERROR] [${category}] ${eventName}: ${message}`, detailsJson ? detailsJson.slice(0, 300) : '');
        } else if (level === 'WARN') {
          console.warn(`[TELEMETRY_WARN] [${category}] ${eventName}: ${message}`);
        }

        // STRICT GUARANTEE: Zero D1 writes or reads! D1 quota is 100% reserved for research data.
        return id;
      };

      // POST /api/logs (Single Log — 0 D1 writes)
      if (path === '/api/logs' && request.method === 'POST') {
        const body: any = await request.json().catch(() => ({}));
        const logId = await processTelemetryEvent(body);
        return jsonResponse({
          success: true,
          logId,
          engine: env.ANALYTICS ? 'cloudflare_analytics_engine' : 'memory_stream',
          d1WritesConsumed: 0,
        });
      }

      // POST /api/logs/batch (Batch Ingestion)
      if (path === '/api/logs/batch' && request.method === 'POST') {
        const body: any = await request.json().catch(() => ({}));
        const logs: any[] = Array.isArray(body.logs) ? body.logs : [];
        if (logs.length === 0) {
          return jsonResponse({ success: true, count: 0 });
        }

        const safeBatch = logs.slice(0, 50);
        for (const item of safeBatch) {
          await processTelemetryEvent(item);
        }

        return jsonResponse({
          success: true,
          count: safeBatch.length,
          engine: env.ANALYTICS ? 'cloudflare_analytics_engine' : 'memory_stream',
        });
      }

      // GET /api/admin/logs (Query diagnostics with zero-D1 write cost)
      if (path === '/api/admin/logs' && request.method === 'GET') {
        const level = url.searchParams.get('level')?.toUpperCase() || '';
        const category = url.searchParams.get('category') || '';
        const search = url.searchParams.get('search')?.trim().toLowerCase() || '';
        const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '50', 10), 1), 100);
        const offset = Math.max(parseInt(url.searchParams.get('offset') || '0', 10), 0);

        let filtered = [...memoryLogs];
        if (level && ['ERROR', 'WARN', 'INFO'].includes(level)) {
          filtered = filtered.filter((l) => l.level === level);
        }
        if (category && category !== 'ALL') {
          filtered = filtered.filter((l) => l.category === category);
        }
        if (search) {
          filtered = filtered.filter((l) =>
            l.message.toLowerCase().includes(search) ||
            l.eventName.toLowerCase().includes(search) ||
            (l.participantHash && l.participantHash.toLowerCase().includes(search))
          );
        }

        const paginated = filtered.slice(offset, offset + limit);

        return jsonResponse({
          logs: paginated,
          total: filtered.length,
          limit,
          offset,
          engine: env.ANALYTICS ? 'cloudflare_analytics_engine' : 'memory_stream',
          d1WritesSaved: totalTelemetryEventsReceived,
        });
      }

      // GET /api/admin/analytics (Real-time system health summary - 0 D1 writes)
      if (path === '/api/admin/analytics' && request.method === 'GET') {
        let scenarioSuccess = 0;
        let scenarioFailed = 0;
        let scenarioFallback = 0;
        let evalSuccess = 0;
        let evalFailed = 0;
        let callStarted = 0;
        let callConnected = 0;
        let callFailed = 0;
        let runtimeErrors = 0;
        let errors24h = 0;
        let warnings24h = 0;

        const categoryCounts: Record<string, number> = {};
        const errorEvents: Record<string, { count: number; category: string; sample: string; lastSeen: string }> = {};

        const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;

        memoryLogs.forEach((l) => {
          const cat = l.category;
          categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
          const logTime = new Date(l.createdAt).getTime();

          if (l.level === 'ERROR') {
            if (logTime >= oneDayAgo) errors24h++;
            if (!errorEvents[l.eventName]) {
              errorEvents[l.eventName] = { count: 0, category: cat, sample: l.message, lastSeen: l.createdAt };
            }
            errorEvents[l.eventName].count++;
          } else if (l.level === 'WARN') {
            if (logTime >= oneDayAgo) warnings24h++;
          }

          if (cat === 'ai_scenario') {
            if (l.eventName.includes('success')) scenarioSuccess++;
            else if (l.eventName.includes('fail') || l.eventName.includes('error')) scenarioFailed++;
            else if (l.eventName.includes('fallback')) scenarioFallback++;
          } else if (cat === 'ai_evaluation') {
            if (l.eventName.includes('success')) evalSuccess++;
            else if (l.eventName.includes('fail') || l.eventName.includes('error')) evalFailed++;
          } else if (cat === 'audio_call') {
            if (l.eventName === 'call_started') callStarted++;
            else if (l.eventName === 'call_connected') callConnected++;
            else if (l.eventName.includes('fail') || l.eventName.includes('error')) callFailed++;
          } else if (cat === 'client_runtime') {
            runtimeErrors++;
          }
        });

        const topErrors = Object.entries(errorEvents).map(([eventName, data]) => ({
          event_name: eventName,
          category: data.category,
          count: data.count,
          last_seen: data.lastSeen,
          sample_msg: data.sample,
        })).sort((a, b) => b.count - a.count).slice(0, 10);

        let health: 'healthy' | 'warning' | 'degraded' = 'healthy';
        if (errors24h > 10 || runtimeErrors > 5) {
          health = 'degraded';
        } else if (errors24h > 0 || warnings24h > 15) {
          health = 'warning';
        }

        return jsonResponse({
          health,
          cloudflareAnalyticsEngine: {
            active: !!env.ANALYTICS,
            dataset: 'speech_acts_telemetry',
            freeMonthlyQuota: '10,000,000 data points',
            d1WritesConsumedByTelemetry: 0,
            d1QuotaProtected: true,
          },
          summary: {
            totalLogs: memoryLogs.length,
            errors24h,
            warnings24h,
            runtimeErrors,
          },
          aiMetrics: {
            scenario: {
              success: scenarioSuccess,
              failed: scenarioFailed,
              fallbackUsed: scenarioFallback,
              successRate: (scenarioSuccess + scenarioFailed) > 0
                ? Math.round((scenarioSuccess / (scenarioSuccess + scenarioFailed)) * 100)
                : 100,
            },
            evaluation: {
              success: evalSuccess,
              failed: evalFailed,
              successRate: (evalSuccess + evalFailed) > 0
                ? Math.round((evalSuccess / (evalSuccess + evalFailed)) * 100)
                : 100,
            },
          },
          audioMetrics: {
            started: callStarted,
            connected: callConnected,
            failed: callFailed,
          },
          topErrors,
          categoryBreakdown: Object.entries(categoryCounts).map(([category, count]) => ({
            category,
            count,
          })),
          timestamp: new Date().toISOString(),
        });
      }

      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }

      return jsonResponse({ error: 'Endpoint not found' }, 404);
    } catch (err: any) {
      console.error('Worker error:', err);
      return jsonResponse(
        { error: 'Internal Server Error', message: err.message || String(err) },
        500
      );
    }
  },
};
