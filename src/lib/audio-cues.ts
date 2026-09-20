/**
 * Subtle, mature audio synthesis cues using Web Audio API.
 * Provides realistic telephone ringback feedback, connected chime,
 * disconnect tone, and error alerts.
 * Zero external audio assets required.
 */

let ringingContext: AudioContext | null = null;
let ringingInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Starts a subtle, realistic telephone ringback loop while waiting for connection.
 * Uses the classic standard dual-tone (440Hz + 480Hz) with gentle envelope.
 */
export function startRingingTone(): void {
  stopRingingTone();

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    ringingContext = ctx;

    const playOneRing = () => {
      if (!ringingContext || ringingContext.state === 'closed') return;
      try {
        const now = ringingContext.currentTime;

        const osc1 = ringingContext.createOscillator();
        const osc2 = ringingContext.createOscillator();
        const gain = ringingContext.createGain();

        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(440, now);
        osc2.frequency.setValueAtTime(480, now);

        // Gentle envelope: 1.2s tone with soft attack & decay, comfortable low volume
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.032, now + 0.06);
        gain.gain.setValueAtTime(0.032, now + 1.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ringingContext.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.26);
        osc2.stop(now + 1.26);
      } catch {
        // Ignore audio gesture or lifecycle errors
      }
    };

    // Play first ring immediately
    playOneRing();
    // Standard ring cadence: repeat every 3 seconds (1.2s tone + 1.8s silence)
    ringingInterval = setInterval(playOneRing, 3000);
  } catch {
    // Graceful fallback
  }
}

/**
 * Stops the ringing tone loop immediately.
 */
export function stopRingingTone(): void {
  if (ringingInterval !== null) {
    clearInterval(ringingInterval);
    ringingInterval = null;
  }
  if (ringingContext) {
    try {
      ringingContext.close();
    } catch {
      // Ignore teardown error
    }
    ringingContext = null;
  }
}

/**
 * Crisp, uplifting two-tone chime when call is officially connected and live.
 */
export function playCallStartTone(): void {
  stopRingingTone();

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Ascending chime (440Hz -> 587.33Hz [D5])
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';

    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(587.33, now + 0.12);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.32);

    setTimeout(() => {
      try {
        ctx.close();
      } catch {
        // ignore
      }
    }, 400);
  } catch {
    // Graceful fallback
  }
}

/**
 * Gentle descending soft tone when call ends.
 */
export function playCallEndTone(): void {
  stopRingingTone();

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Descending soft tone (523.25Hz [C5] -> 392Hz [G4])
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';

    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(392, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.28);

    setTimeout(() => {
      try {
        ctx.close();
      } catch {
        // ignore
      }
    }, 350);
  } catch {
    // Graceful fallback
  }
}

/**
 * Subtle low tone for call errors or failed connection attempts.
 */
export function playCallErrorTone(): void {
  stopRingingTone();

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';

    osc.frequency.setValueAtTime(329.63, now);
    osc.frequency.setValueAtTime(261.63, now + 0.12);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.02);
    gain.gain.setValueAtTime(0.05, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.28);

    setTimeout(() => {
      try {
        ctx.close();
      } catch {
        // ignore
      }
    }, 320);
  } catch {
    // Graceful fallback
  }
}
