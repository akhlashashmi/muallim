export const STUDENT_ID_STORAGE_KEY = 'teacher_assistant_student_id_v1';

export type StudentValidationResult = {
  valid: boolean;
  error?: string;
  normalizedCode?: string;
};

/**
 * Validates a 4-character student identification code.
 * Rules:
 * - Exactly 4 alphanumeric characters (numbers 0-9 or letters A-Z)
 * - All 4 characters must be unique (no duplicates)
 */
export function validateStudentCode(rawCode: string): StudentValidationResult {
  const code = (rawCode || '').trim().toUpperCase();

  if (!code) {
    return { valid: false, error: 'Please enter your 4-digit/character code' };
  }

  if (code.length < 4) {
    return { valid: false, error: `Enter all 4 characters (${code.length}/4 entered)` };
  }

  if (code.length > 4) {
    return { valid: false, error: 'Code must be exactly 4 characters' };
  }

  if (!/^[A-Z0-9]{4}$/.test(code)) {
    return { valid: false, error: 'Code can only contain letters and numbers (A-Z, 0-9)' };
  }

  const chars = code.split('');
  const uniqueChars = new Set(chars);

  if (uniqueChars.size !== 4) {
    // Find duplicate characters for clear feedback
    const duplicates = chars.filter((char, index) => chars.indexOf(char) !== index);
    const uniqueDuplicates = Array.from(new Set(duplicates));
    return {
      valid: false,
      error: `All 4 characters must be unique! Repeated: ${uniqueDuplicates.join(', ')}`,
    };
  }

  return { valid: true, normalizedCode: code };
}

/**
 * Retrieves the saved student code from localStorage if available and valid.
 */
export function getSavedStudentId(): string | null {
  try {
    const stored = localStorage.getItem(STUDENT_ID_STORAGE_KEY);
    if (!stored) return null;

    const validation = validateStudentCode(stored);
    if (validation.valid && validation.normalizedCode) {
      return validation.normalizedCode;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Persists the student identification code to localStorage.
 */
export function saveStudentId(code: string): boolean {
  try {
    const validation = validateStudentCode(code);
    if (!validation.valid || !validation.normalizedCode) {
      return false;
    }
    localStorage.setItem(STUDENT_ID_STORAGE_KEY, validation.normalizedCode);
    return true;
  } catch {
    return false;
  }
}

/**
 * Clears the saved student identification code from localStorage.
 */
export function clearStudentId(): void {
  try {
    localStorage.removeItem(STUDENT_ID_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Generates a random 4-character code with 4 guaranteed unique alphanumeric characters.
 * Uses unambiguous characters (skipping easily confused 0/O, 1/I).
 */
export function generateUniqueStudentCode(): string {
  const charset = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const selected: string[] = [];

  while (selected.length < 4) {
    const randomIndex = Math.floor(Math.random() * charset.length);
    const char = charset[randomIndex];
    if (!selected.includes(char)) {
      selected.push(char);
    }
  }

  return selected.join('');
}
