/**
 * Production Telemetry, Error Diagnostics, and Logging Service
 * Built specifically for Cloudflare Workers Analytics Engine (100% Free / Generous 10M monthly quota)
 *
 * Guarantees:
 * - ZERO D1 overconsumption: Routine logs (INFO, WARN, successes) stream exclusively to Cloudflare Analytics Engine & Worker Logs.
 * - Client-side deduplication & rate limiting (prevents duplicate logs from network spikes or render loops).
 * - Non-blocking, fire-and-forget execution (never interrupts UI, chat, audio, or evaluation flow).
 * - Global window error & unhandled promise rejection interception.
 * - Complete visibility into production errors for researcher/admin.
 */

import type {
  SystemLogEntry,
  SystemLogLevel,
  SystemLogCategory,
  SystemAnalyticsSummary,
} from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

interface TelemetryContext {
  userEmail?: string;
  participantHash?: string;
  sessionId?: string;
  speechAct?: string;
  mode?: string;
}

let activeContext: TelemetryContext = {};
let logQueue: any[] = [];
let flushTimeout: any = null;
let isFlushing = false;

// Client-side deduplication cache: stores hash/key of recent error -> timestamp
const recentErrorDedupeMap = new Map<string, number>();
const DEDUPE_WINDOW_MS = 25000; // 25 seconds deduplication window

export function setTelemetryContext(ctx: Partial<TelemetryContext>): void {
  activeContext = { ...activeContext, ...ctx };
}

export function getTelemetryContext(): TelemetryContext {
  return { ...activeContext };
}

/**
 * Enqueue a log entry and trigger non-blocking batch dispatch.
 */
function enqueueLog(
  level: SystemLogLevel,
  category: SystemLogCategory | string,
  eventName: string,
  message: string,
  details?: any
): void {
  try {
    // Deduplication check for errors to avoid spam loops
    if (level === 'ERROR') {
      const dedupeKey = `${category}_${eventName}_${String(message).slice(0, 60)}`;
      const now = Date.now();
      const lastSeen = recentErrorDedupeMap.get(dedupeKey);
      if (lastSeen && now - lastSeen < DEDUPE_WINDOW_MS) {
        return; // Suppress duplicate burst
      }
      recentErrorDedupeMap.set(dedupeKey, now);

      // Clean old dedupe entries
      if (recentErrorDedupeMap.size > 100) {
        recentErrorDedupeMap.clear();
      }
    }

    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      level,
      category,
      eventName,
      message: String(message || '').slice(0, 500),
      details: details ? sanitizeDetails(details) : undefined,
      userEmail: activeContext.userEmail || undefined,
      participantHash: activeContext.participantHash || undefined,
      sessionId: activeContext.sessionId || undefined,
      speechAct: activeContext.speechAct || undefined,
      mode: activeContext.mode || undefined,
      clientTimestamp: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 200) : '',
    };

    if (level === 'ERROR') {
      console.error(`[TELEMETRY ${level}] [${category}] ${eventName}:`, message, details);
    } else if (level === 'WARN') {
      console.warn(`[TELEMETRY ${level}] [${category}] ${eventName}:`, message);
    }

    logQueue.push(entry);

    if (logQueue.length > 50) {
      logQueue = logQueue.slice(-50);
    }

    // Flush immediately for ERROR or when queue reaches 5
    if (level === 'ERROR' || logQueue.length >= 5) {
      if (flushTimeout) {
        clearTimeout(flushTimeout);
        flushTimeout = null;
      }
      void flushLogQueue();
    } else if (!flushTimeout) {
      // Debounce non-error logs to preserve bandwidth
      flushTimeout = setTimeout(() => {
        flushTimeout = null;
        void flushLogQueue();
      }, 5000);
    }
  } catch {
    // Zero-throw guarantee
  }
}

function sanitizeDetails(details: any): any {
  if (details instanceof Error) {
    return {
      name: details.name,
      message: details.message,
      stack: details.stack ? details.stack.slice(0, 1500) : undefined,
    };
  }
  if (typeof details === 'object' && details !== null) {
    try {
      const clone: any = {};
      for (const [k, v] of Object.entries(details)) {
        if (k.toLowerCase().includes('key') || k.toLowerCase().includes('token') || k.toLowerCase().includes('secret')) {
          clone[k] = '[REDACTED]';
        } else if (typeof v === 'string') {
          clone[k] = v.slice(0, 1000);
        } else if (typeof v === 'object' && v !== null) {
          clone[k] = Array.isArray(v) ? v.slice(0, 10) : v;
        } else {
          clone[k] = v;
        }
      }
      return clone;
    } catch {
      return String(details).slice(0, 500);
    }
  }
  return details;
}

/**
 * Flushes buffered logs to Cloudflare Analytics Engine via the Worker API.
 */
export async function flushLogQueue(): Promise<void> {
  if (isFlushing || logQueue.length === 0) return;
  isFlushing = true;

  const batch = logQueue.splice(0, 25);

  try {
    const payload = JSON.stringify({ logs: batch });
    await fetch(`${API_BASE}/api/logs/batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    });
  } catch {
    // Silent recovery: never throw or disrupt user
  } finally {
    isFlushing = false;
  }
}

// ── Public Logger Interface ──

export const logger = {
  info(category: SystemLogCategory | string, eventName: string, message: string, details?: any): void {
    enqueueLog('INFO', category, eventName, message, details);
  },

  warn(category: SystemLogCategory | string, eventName: string, message: string, details?: any): void {
    enqueueLog('WARN', category, eventName, message, details);
  },

  error(category: SystemLogCategory | string, eventName: string, message: string, details?: any): void {
    enqueueLog('ERROR', category, eventName, message, details);
  },

  debug(category: SystemLogCategory | string, eventName: string, message: string, details?: any): void {
    enqueueLog('DEBUG', category, eventName, message, details);
  },

  // Specialized scenario generation telemetry
  trackScenarioGen(
    status: 'success' | 'failed' | 'fallback_used',
    data: {
      speechAct?: string;
      difficulty?: string;
      latencyMs?: number;
      model?: string;
      error?: any;
      scenarioTitle?: string;
      usedFallbackBank?: boolean;
    }
  ): void {
    if (status === 'success') {
      this.info('ai_scenario', 'scenario_generation_success', `Scenario generated: ${data.scenarioTitle || 'Untitled'}`, data);
    } else if (status === 'fallback_used') {
      this.warn('ai_scenario', 'scenario_fallback_used', `Fallback scenario used: ${data.scenarioTitle || 'Standard'}`, data);
    } else {
      this.error('ai_scenario', 'scenario_generation_failed', `Scenario generation failed: ${data.error?.message || String(data.error)}`, data);
    }
  },

  // Specialized AI evaluation telemetry
  trackEvaluation(
    status: 'success' | 'failed',
    data: {
      speechAct?: string;
      difficulty?: string;
      latencyMs?: number;
      model?: string;
      score?: number;
      error?: any;
      attempted?: boolean;
    }
  ): void {
    if (status === 'success') {
      this.info('ai_evaluation', 'evaluation_success', `Turn evaluated with score ${data.score ?? 'N/A'}/10`, data);
    } else {
      this.error('ai_evaluation', 'evaluation_failed', `AI evaluation failed: ${data.error?.message || String(data.error)}`, data);
    }
  },

  // Specialized audio calling telemetry
  trackAudioCall(
    event: 'call_started' | 'call_connected' | 'call_ended' | 'call_failed' | 'mic_denied' | 'worklet_failed',
    details?: any
  ): void {
    if (event === 'call_failed' || event === 'mic_denied' || event === 'worklet_failed') {
      this.error('audio_call', event, `Audio call issue: ${event}`, details);
    } else if (event === 'call_connected') {
      this.info('audio_call', event, 'Live voice call connected with Gemini Live', details);
    } else {
      this.info('audio_call', event, `Audio call status change: ${event}`, details);
    }
  },

  // Unhandled client runtime errors
  trackRuntimeError(error: any, info?: any): void {
    this.error('client_runtime', 'unhandled_runtime_error', error?.message || String(error), {
      error: error instanceof Error ? { name: error.name, message: error.message, stack: error.stack } : String(error),
      componentStack: info?.componentStack || undefined,
    });
  },
};

// ── Lifecycle Listeners (Capture unhandled browser errors) ──

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    logger.error('client_runtime', 'window_error', event.message || 'Unknown window error', {
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      stack: event.error?.stack,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    logger.error('client_runtime', 'unhandled_promise_rejection', reason?.message || String(reason), {
      reason: reason instanceof Error ? { name: reason.name, message: reason.message, stack: reason.stack } : String(reason),
    });
  });

  const onPageExit = () => {
    if (logQueue.length > 0 && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      try {
        const payload = JSON.stringify({ logs: logQueue.splice(0, 25) });
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon(`${API_BASE}/api/logs/batch`, blob);
      } catch {
        void flushLogQueue();
      }
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      onPageExit();
    }
  });

  window.addEventListener('pagehide', onPageExit);
}

// ── Admin Telemetry API Queries ──

export interface FetchAdminLogsOptions {
  level?: string;
  category?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function fetchAdminLogs(options: FetchAdminLogsOptions = {}): Promise<{
  logs: SystemLogEntry[];
  total: number;
  limit: number;
  offset: number;
}> {
  try {
    const params = new URLSearchParams();
    if (options.level && options.level !== 'ALL') params.set('level', options.level);
    if (options.category && options.category !== 'ALL') params.set('category', options.category);
    if (options.search) params.set('search', options.search.trim());
    if (options.limit) params.set('limit', String(options.limit));
    if (options.offset) params.set('offset', String(options.offset));

    const res = await fetch(`${API_BASE}/api/admin/logs?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return {
      logs: data.logs || [],
      total: data.total || 0,
      limit: data.limit || 50,
      offset: data.offset || 0,
    };
  } catch (err) {
    console.error('Failed to fetch admin logs:', err);
    return { logs: [], total: 0, limit: 50, offset: 0 };
  }
}

export async function fetchAdminAnalytics(): Promise<SystemAnalyticsSummary | null> {
  try {
    const res = await fetch(`${API_BASE}/api/admin/analytics`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Failed to fetch admin analytics:', err);
    return null;
  }
}
