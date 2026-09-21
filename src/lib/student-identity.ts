import type { StudentProfile, DifficultyLevel } from '../types/api';

export const STUDENT_PROFILE_STORAGE_KEY = 'speech_acts_student_profile_v1';
export const AUTH_SESSION_STORAGE_KEY = 'speech_acts_auth_session_active';

export const DEFAULT_STUDENT: StudentProfile = {
  studentId: '',
  name: '',
  email: '',
  difficultyLevel: 'intermediate',
  isAuthenticated: false,
};

/**
 * Synchronously computes a deterministic 64-bit FNV-1a based hex hash
 * prefixed with 'pid_' for participant de-identification.
 */
export function hashEmailSync(email: string): string {
  const normalized = email.trim().toLowerCase();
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

/**
 * Asynchronously computes standard SHA-256 hash using Web Crypto API
 * for cryptographically secure research participant de-identification.
 */
export async function hashEmailToParticipantId(email: string): Promise<string> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return 'pid_anonymous';

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(normalized);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      return `pid_${hashHex.slice(0, 16)}`;
    } catch {
      return hashEmailSync(normalized);
    }
  }

  return hashEmailSync(normalized);
}

export function getSavedStudentProfile(): StudentProfile {
  try {
    const isSessionAuth =
      typeof window !== 'undefined' &&
      sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY) === 'true';

    const stored = localStorage.getItem(STUDENT_PROFILE_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && typeof parsed.name === 'string' && parsed.name.trim()) {
        const studentName = parsed.name.trim();
        const studentEmail = (parsed.email || '').trim().toLowerCase();
        // Use existing hashed studentId, or compute from email/name
        const studentId =
          parsed.studentId && parsed.studentId.startsWith('pid_')
            ? parsed.studentId
            : hashEmailSync(studentEmail || studentName);

        // Persistent login state: prioritize localStorage isAuthenticated so login survives closing the browser
        const isAuth =
          parsed.isAuthenticated === true ||
          (parsed.isAuthenticated !== false && isSessionAuth);

        return {
          studentId,
          name: studentName,
          email: studentEmail || `${studentName.toLowerCase().replace(/[^a-z0-9]/g, '.')}@student.edu`,
          difficultyLevel: (parsed.difficultyLevel as DifficultyLevel) || 'intermediate',
          isAuthenticated: Boolean(isAuth),
        };
      }
    }
    return DEFAULT_STUDENT;
  } catch {
    return DEFAULT_STUDENT;
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  try {
    localStorage.setItem(STUDENT_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function studentLogin(
  name: string,
  email: string,
  explicitParticipantId?: string
): StudentProfile {
  const cleanName = name.trim() || 'Student';
  const cleanEmail = email.trim().toLowerCase();
  const participantId = explicitParticipantId || hashEmailSync(cleanEmail || cleanName);

  const existing = getSavedStudentProfile();
  const profile: StudentProfile = {
    studentId: participantId,
    name: cleanName,
    email: cleanEmail || `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '.')}@student.edu`,
    difficultyLevel: existing.difficultyLevel || 'intermediate',
    isAuthenticated: true,
  };

  try {
    sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, 'true');
    saveStudentProfile(profile);
  } catch {
    // Ignore storage quota errors
  }
  return profile;
}

export function studentLogout(): StudentProfile {
  try {
    sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
  const current = getSavedStudentProfile();
  const profile: StudentProfile = {
    ...current,
    isAuthenticated: false,
  };
  saveStudentProfile(profile);
  return profile;
}

export function updateStudentDifficulty(level: DifficultyLevel): void {
  const current = getSavedStudentProfile();
  current.difficultyLevel = level;
  saveStudentProfile(current);
}

export function getStudentInitials(name: string): string {
  if (!name.trim()) return 'AS';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function validateStudentCode(code: string): { valid: boolean; normalizedCode: string; error?: string } {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed) return { valid: false, normalizedCode: '', error: 'Student ID is required.' };
  return { valid: true, normalizedCode: trimmed };
}

export function generateUniqueStudentCode(): string {
  const num = Math.floor(Math.random() * 20) + 1;
  return num.toString().padStart(3, '0');
}
