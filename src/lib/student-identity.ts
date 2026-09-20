import type { StudentProfile, DifficultyLevel } from '../types/api';

export const STUDENT_PROFILE_STORAGE_KEY = 'speech_acts_student_profile_v1';

export const DEFAULT_STUDENT: StudentProfile = {
  studentId: '001',
  name: 'Ayesha Student',
  email: 'ayesha@student.edu',
  difficultyLevel: 'intermediate',
  isAuthenticated: true,
};

export function getSavedStudentProfile(): StudentProfile {
  try {
    const stored = localStorage.getItem(STUDENT_PROFILE_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && typeof parsed.studentId === 'string') {
        return {
          studentId: parsed.studentId || '001',
          name: parsed.name || (parsed.studentId === '001' ? 'Ayesha Student' : `Student ${parsed.studentId}`),
          email: parsed.email || `${parsed.studentId}@student.edu`,
          difficultyLevel: (parsed.difficultyLevel as DifficultyLevel) || 'intermediate',
          isAuthenticated: parsed.isAuthenticated !== false,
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

export function studentLogin(studentId: string, _password?: string, name?: string): StudentProfile {
  const cleanId = studentId.trim() || '001';
  const cleanName = name?.trim() || (cleanId === '001' ? 'Ayesha Student' : `Student ${cleanId}`);
  const cleanEmail = `${cleanId.toLowerCase()}@student.edu`;

  const existing = getSavedStudentProfile();
  const profile: StudentProfile = {
    studentId: cleanId,
    name: cleanName,
    email: cleanEmail,
    difficultyLevel: existing.studentId === cleanId ? existing.difficultyLevel : 'intermediate',
    isAuthenticated: true,
  };

  saveStudentProfile(profile);
  return profile;
}

export function studentLogout(): StudentProfile {
  const profile: StudentProfile = {
    ...getSavedStudentProfile(),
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
