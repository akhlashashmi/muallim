import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Dices, ArrowRight, X, AlertCircle, CheckCircle2, UserCheck } from 'lucide-react';
import { TeacherMascot } from './TeacherMascot';
import {
  validateStudentCode,
  generateUniqueStudentCode,
} from '../lib/student-identity';

type StudentIdModalProps = {
  isOpen: boolean;
  currentStudentId: string | null;
  teacherName: string;
  onSave: (code: string) => void;
  onClose?: () => void;
};

export const StudentIdModal: React.FC<StudentIdModalProps> = ({
  isOpen,
  currentStudentId,
  teacherName,
  onSave,
  onClose,
}) => {
  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // When modal opens or current ID changes, initialize state
  useEffect(() => {
    if (isOpen) {
      setError(null);
      setIsSuccess(false);

      if (currentStudentId && currentStudentId.length === 4) {
        setDigits(currentStudentId.split(''));
      } else {
        setDigits(['', '', '', '']);
      }

      // Auto-focus first input box
      setTimeout(() => {
        inputRefs.current[0]?.focus();
        inputRefs.current[0]?.select();
      }, 100);
    }
  }, [isOpen, currentStudentId]);

  if (!isOpen) return null;

  const currentCode = digits.join('');
  const canClose = Boolean(currentStudentId && onClose);

  const handleInputChange = (index: number, value: string) => {
    setError(null);
    const cleaned = value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

    if (!cleaned) {
      const nextDigits = [...digits];
      nextDigits[index] = '';
      setDigits(nextDigits);
      return;
    }

    // Handle single character typed
    const char = cleaned.slice(-1);
    const nextDigits = [...digits];
    nextDigits[index] = char;
    setDigits(nextDigits);

    // Live uniqueness check if this character was already used in another box
    const otherInstances = digits.filter((d, i) => i !== index && d === char);
    if (otherInstances.length > 0) {
      setError(`Character '${char}' is already used! All 4 characters must be unique.`);
    }

    // Move to next input box if available
    if (index < 3) {
      inputRefs.current[index + 1]?.focus();
      inputRefs.current[index + 1]?.select();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[index] && index > 0) {
        // Current box is empty, jump to previous box and clear it
        e.preventDefault();
        const nextDigits = [...digits];
        nextDigits[index - 1] = '';
        setDigits(nextDigits);
        inputRefs.current[index - 1]?.focus();
      } else {
        // Clear current
        const nextDigits = [...digits];
        nextDigits[index] = '';
        setDigits(nextDigits);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 3) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirm();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData
      .getData('text')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase();

    if (!pasteData) return;

    const newDigits = ['', '', '', ''];
    for (let i = 0; i < 4 && i < pasteData.length; i++) {
      newDigits[i] = pasteData[i];
    }
    setDigits(newDigits);

    // Focus on the last filled box or submit button
    const targetIndex = Math.min(pasteData.length, 3);
    inputRefs.current[targetIndex]?.focus();

    // Validate immediately if 4 chars pasted
    if (pasteData.length >= 4) {
      const validation = validateStudentCode(pasteData.slice(0, 4));
      if (!validation.valid) {
        setError(validation.error || 'Invalid code');
      } else {
        setError(null);
      }
    }
  };

  const handleGenerateCode = () => {
    const randomCode = generateUniqueStudentCode();
    setDigits(randomCode.split(''));
    setError(null);
    // Focus the last input
    setTimeout(() => {
      inputRefs.current[3]?.focus();
    }, 50);
  };

  const handleConfirm = () => {
    const code = digits.join('');
    const validation = validateStudentCode(code);

    if (!validation.valid || !validation.normalizedCode) {
      setError(validation.error || 'Please enter 4 unique numbers or characters.');
      return;
    }

    setIsSuccess(true);
    setTimeout(() => {
      onSave(validation.normalizedCode!);
    }, 450);
  };

  return (
    <div className="student-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="student-modal-title">
      <div className={`student-modal-card ${isSuccess ? 'student-modal-card--success' : ''}`}>
        {/* Optional Close button if student already has a code */}
        {canClose && (
          <button
            type="button"
            className="student-modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>
        )}

        {/* Mascot & Welcome Header */}
        <div className="student-modal-header">
          <div className="student-modal-mascot-pod">
            <TeacherMascot size={72} mood={isSuccess ? 'waving' : 'happy'} />
            <div className="student-modal-backpack-badge">🎒</div>
          </div>

          <div className="student-modal-text">
            <span className="student-modal-pill">
              <Sparkles size={14} /> Student Identification
            </span>
            <h2 id="student-modal-title" className="student-modal-title">
              {currentStudentId ? 'Switch Student Profile' : `Welcome! Let's Identify You`}
            </h2>
            <p className="student-modal-subtitle">
              {currentStudentId ? (
                <>Currently active: <strong>#{currentStudentId}</strong>. Enter a new 4-digit code to switch.</>
              ) : (
                `Enter your 4-digit student code to start learning with ${teacherName}!`
              )}
            </p>
          </div>
        </div>

        {/* 4-Box OTP Input Grid */}
        <div className="otp-container">
          <label className="otp-label" htmlFor="otp-box-0">
            Student Code (4 unique letters/numbers):
          </label>
          <div className={`otp-boxes-row ${error ? 'otp-boxes-row--error' : ''}`}>
            {digits.map((digit, idx) => (
              <input
                key={idx}
                id={`otp-box-${idx}`}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="text"
                maxLength={1}
                value={digit}
                className={`otp-box ${digit ? 'otp-box--filled' : ''} ${error ? 'otp-box--error' : ''}`}
                onChange={(e) => handleInputChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                onPaste={handlePaste}
                autoComplete="off"
                spellCheck="false"
                aria-label={`Digit ${idx + 1}`}
              />
            ))}
          </div>

          {/* Error feedback banner */}
          {error && (
            <div className="otp-error-badge">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* Success state banner */}
          {isSuccess && (
            <div className="otp-success-badge">
              <CheckCircle2 size={16} />
              <span>Student identified! Entering classroom... 🌟</span>
            </div>
          )}
        </div>

        {/* Helper Actions Row: Generate Code */}
        <div className="student-modal-helpers">
          <button
            type="button"
            className="student-modal-generate-btn"
            onClick={handleGenerateCode}
            title="Generate 4 unique random characters"
          >
            <Dices size={18} />
            <span>Need a code? <strong>Generate One</strong></span>
          </button>
        </div>

        {/* Actions Button */}
        <div className="student-modal-actions">
          <button
            type="button"
            className="student-modal-submit-btn"
            onClick={handleConfirm}
            disabled={currentCode.length < 4 || isSuccess}
          >
            {isSuccess ? (
              <>
                <UserCheck size={20} />
                <span>Verified!</span>
              </>
            ) : (
              <>
                <span>Enter Classroom</span>
                <ArrowRight size={20} />
              </>
            )}
          </button>
        </div>

        {/* Footer Note */}
        <p className="student-modal-footer-note">
          🔒 Your student code is saved locally in this browser so {teacherName} will remember you when you come back!
        </p>
      </div>
    </div>
  );
};
