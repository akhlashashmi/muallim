/**
 * Cloudflare Worker for AI Speech Acts Pragmatics Research
 * Storage Engine: Cloudflare D1 (SQLite)
 */

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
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

const escapeCsv = (str: string | number | undefined | null) =>
  `"${String(str ?? '').replace(/"/g, '""')}"`;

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

        const formatted = (results || []).map((row: any) => ({
          id: row.id,
          studentId: row.user_email,
          userEmail: row.user_email,
          studentName: row.student_name,
          mode: row.mode,
          speechAct: row.speech_act,
          scenarioTitle: row.scenario_title || 'Speech Act Practice',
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
        }));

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

      // ── 4. Admin / Researcher Dataset Export ──

      // GET /api/admin/export?type=sessions|slots|conversations&format=csv|json
      if (path === '/api/admin/export' && request.method === 'GET') {
        const type = url.searchParams.get('type') || 'sessions';
        const format = url.searchParams.get('format') || 'csv';

        if (type === 'sessions') {
          // Export 1 row per assessment session (Longitudinal progress summary)
          const stmt = env.DB.prepare(
            `SELECT * FROM assessment_sessions ORDER BY user_email ASC, session_number ASC`
          );
          const { results } = await stmt.all();

          if (format === 'json') {
            const formatted = (results || []).map((r: any) => ({
              ...r,
              turns: JSON.parse(r.turns_json || '[]'),
            }));
            return jsonResponse({ assessmentSessions: formatted });
          }

          // CSV format
          const headers = [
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
            const turns: any[] = JSON.parse(r.turns_json || '[]');
            const completedCount = turns.filter((t) => t.feedback && t.response).length;
            return [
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

        if (type === 'slots') {
          // Export 1 row per scenario response (15 rows per session)
          const stmt = env.DB.prepare(
            `SELECT * FROM assessment_sessions ORDER BY user_email ASC, session_number ASC`
          );
          const { results } = await stmt.all();

          const allSlots: any[] = [];
          (results || []).forEach((r: any) => {
            const turns: AssessmentTurn[] = JSON.parse(r.turns_json || '[]');
            turns.forEach((t) => {
              allSlots.push({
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

        return jsonResponse({ error: 'Invalid export type. Supported: "sessions", "slots"' }, 400);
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
