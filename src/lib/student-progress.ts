import type { AdminResearchData } from '../types/api';

export interface ParticipantSessionPoint {
  id: string;
  sessionNumber: number;
  date: string;
  formattedDate: string;
  difficultyLevel: string;
  overallScore: number | null;
  requestScore: number | null;
  refusalScore: number | null;
  apologyScore: number | null;
  turnsCompleted: number;
  totalTurns: number;
  status: string;
  turns: any[];
}

export interface ParticipantProgressRecord {
  participantHash: string;
  userEmail: string;
  studentName: string;
  totalSessions: number;
  completedSessions: number;
  firstActiveDate: string;
  lastActiveDate: string;
  baselineScore: number | null;
  latestScore: number | null;
  peakScore: number | null;
  averageScore: number | null;
  scoreDelta: number | null;
  percentImprovement: number | null;
  requestAvg: number | null;
  refusalAvg: number | null;
  apologyAvg: number | null;
  sessions: ParticipantSessionPoint[];
}

/**
 * Groups and computes longitudinal student progress metrics across sessions over time.
 */
export function buildParticipantProgressList(
  data: AdminResearchData | null
): ParticipantProgressRecord[] {
  if (!data?.sessions) return [];

  // Group sessions by participantHash (or userEmail)
  const groupedMap = new Map<string, any[]>();
  const participantMeta = new Map<string, { userEmail: string; studentName: string }>();

  // Populate from participant list first if available
  (data.participants || []).forEach((p) => {
    participantMeta.set(p.participantHash, {
      userEmail: p.userEmail,
      studentName: p.studentName,
    });
  });

  // Collect and group sessions
  data.sessions.forEach((s) => {
    const key = s.participantHash || s.userEmail || 'unknown';
    if (!groupedMap.has(key)) {
      groupedMap.set(key, []);
    }
    groupedMap.get(key)!.push(s);

    if (!participantMeta.has(key)) {
      participantMeta.set(key, {
        userEmail: s.userEmail || '',
        studentName: s.studentName || 'Participant',
      });
    }
  });

  const records: ParticipantProgressRecord[] = [];

  groupedMap.forEach((rawSessions, participantHash) => {
    const meta = participantMeta.get(participantHash) || { userEmail: '', studentName: 'Participant' };

    // Sort chronologically: by sessionNumber ascending, then startedAt ascending
    const sorted = [...rawSessions].sort((a, b) => {
      if (a.sessionNumber !== b.sessionNumber) {
        return (a.sessionNumber || 0) - (b.sessionNumber || 0);
      }
      return new Date(a.startedAt || 0).getTime() - new Date(b.startedAt || 0).getTime();
    });

    const sessionPoints: ParticipantSessionPoint[] = sorted.map((s, idx) => {
      const turns = s.turns || [];
      const turnsCompleted = turns.filter(
        (t: any) => t.status === 'completed' || (t.response && t.feedback)
      ).length;

      const dateStr = s.completedAt || s.startedAt || s.createdAt || '';
      const formattedDate = dateStr
        ? new Date(dateStr).toLocaleDateString([], {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : `Session #${s.sessionNumber || idx + 1}`;

      const isSessionEvaluated = turnsCompleted > 0 || s.status === 'completed';

      const score = isSessionEvaluated && s.averageScore !== undefined && s.averageScore !== null && !isNaN(Number(s.averageScore)) && Number(s.averageScore) > 0
        ? Number(s.averageScore)
        : null;

      const reqScore = isSessionEvaluated && s.requestAvgScore !== undefined && s.requestAvgScore !== null && !isNaN(Number(s.requestAvgScore)) && Number(s.requestAvgScore) > 0
        ? Number(s.requestAvgScore)
        : null;

      const refScore = isSessionEvaluated && s.refusalAvgScore !== undefined && s.refusalAvgScore !== null && !isNaN(Number(s.refusalAvgScore)) && Number(s.refusalAvgScore) > 0
        ? Number(s.refusalAvgScore)
        : null;

      const apoScore = isSessionEvaluated && s.apologyAvgScore !== undefined && s.apologyAvgScore !== null && !isNaN(Number(s.apologyAvgScore)) && Number(s.apologyAvgScore) > 0
        ? Number(s.apologyAvgScore)
        : null;

      return {
        id: s.id,
        sessionNumber: s.sessionNumber || idx + 1,
        date: dateStr,
        formattedDate,
        difficultyLevel: s.difficultyLevel || 'intermediate',
        overallScore: score,
        requestScore: reqScore,
        refusalScore: refScore,
        apologyScore: apoScore,
        turnsCompleted,
        totalTurns: 15,
        status: s.status || 'in_progress',
        turns,
      };
    });

    // Valid scored sessions for computing baseline, latest, peak, and delta
    const scoredSessions = sessionPoints.filter((sp) => sp.overallScore !== null && sp.overallScore > 0);

    const baselineScore = scoredSessions.length > 0 ? scoredSessions[0].overallScore : null;
    const latestScore = scoredSessions.length > 0 ? scoredSessions[scoredSessions.length - 1].overallScore : null;
    const peakScore = scoredSessions.length > 0 ? Math.max(...scoredSessions.map((s) => s.overallScore!)) : null;

    let scoreDelta: number | null = null;
    let percentImprovement: number | null = null;
    if (baselineScore !== null && latestScore !== null) {
      scoreDelta = Number((latestScore - baselineScore).toFixed(1));
      if (baselineScore > 0) {
        percentImprovement = Number((((latestScore - baselineScore) / baselineScore) * 100).toFixed(1));
      }
    }

    const avgScore = scoredSessions.length > 0
      ? Number((scoredSessions.reduce((acc, s) => acc + (s.overallScore || 0), 0) / scoredSessions.length).toFixed(1))
      : null;

    // Speech act averages
    const validReq = sessionPoints.map((s) => s.requestScore).filter((v): v is number => v !== null && v > 0);
    const requestAvg = validReq.length > 0 ? Number((validReq.reduce((a, b) => a + b, 0) / validReq.length).toFixed(1)) : null;

    const validRef = sessionPoints.map((s) => s.refusalScore).filter((v): v is number => v !== null && v > 0);
    const refusalAvg = validRef.length > 0 ? Number((validRef.reduce((a, b) => a + b, 0) / validRef.length).toFixed(1)) : null;

    const validApo = sessionPoints.map((s) => s.apologyScore).filter((v): v is number => v !== null && v > 0);
    const apologyAvg = validApo.length > 0 ? Number((validApo.reduce((a, b) => a + b, 0) / validApo.length).toFixed(1)) : null;

    const completedSessions = sessionPoints.filter((s) => s.status === 'completed' || s.turnsCompleted === 15).length;

    const firstActiveDate = sessionPoints.length > 0 ? sessionPoints[0].formattedDate : '—';
    const lastActiveDate = sessionPoints.length > 0 ? sessionPoints[sessionPoints.length - 1].formattedDate : '—';

    records.push({
      participantHash,
      userEmail: meta.userEmail,
      studentName: meta.studentName,
      totalSessions: sessionPoints.length,
      completedSessions,
      firstActiveDate,
      lastActiveDate,
      baselineScore,
      latestScore,
      peakScore,
      averageScore: avgScore,
      scoreDelta,
      percentImprovement,
      requestAvg,
      refusalAvg,
      apologyAvg,
      sessions: sessionPoints,
    });
  });

  // Sort default: by last active / session count descending
  return records.sort((a, b) => {
    // Sort by latest score delta descending or sessions count
    if (b.totalSessions !== a.totalSessions) {
      return b.totalSessions - a.totalSessions;
    }
    return (b.averageScore || 0) - (a.averageScore || 0);
  });
}
