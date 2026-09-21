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
        return {
          studentId: parsed.studentId || studentName,
          name: studentName,
          email:
            parsed.email ||
            `${studentName.toLowerCase().replace(/[^a-z0-9]/g, '.')}@student.edu`,
          difficultyLevel: (parsed.difficultyLevel as DifficultyLevel) || 'intermediate',
          isAuthenticated: isSessionAuth,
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
  username: string,
  _password?: string,
  displayName?: string
): StudentProfile {
  const cleanName = (displayName || username).trim() || 'Student';
  const cleanId = username.trim() || cleanName;
  const cleanEmail = `${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '.')}@student.edu`;

  const existing = getSavedStudentProfile();
  const profile: StudentProfile = {
    studentId: cleanId,
    name: cleanName,
    email: cleanEmail,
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
