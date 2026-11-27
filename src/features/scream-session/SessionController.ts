import { getIntensityTier, type SessionResult, type SessionState } from '../../types/scream';

export interface SessionSnapshot {
  state: SessionState;
  countdownLabel: string;
  remainingSec: number;
  elapsedSec: number;
  sessionPeak: number;
  result: SessionResult | null;
}

const FINISHING_DURATION_SEC = 0.55;

/**
 * Deterministic 6-state machine for Scream Meter sessions:
 * IDLE -> READY -> COUNTDOWN -> RUNNING -> FINISHING -> RESULT
 * Prevents invalid transitions and race conditions using monotonic timestamps.
 */
export class SessionController {
  private state: SessionState = 'IDLE';
  private phaseStartMs = 0;
  private countdownDurationSec = 3;
  private sessionDurationSec = 10;
  private sessionPeak = 0;
  private intensitySum = 0;
  private sampleCount = 0;
  private result: SessionResult | null = null;

  configure(countdownDurationSec: number, sessionDurationSec: number): void {
    this.countdownDurationSec = countdownDurationSec;
    this.sessionDurationSec = sessionDurationSec;
  }

  /** IDLE -> READY */
  prepare(): boolean {
    if (this.state !== 'IDLE') return false;
    this.state = 'READY';
    return true;
  }

  /** IDLE | READY | RESULT -> COUNTDOWN */
  start(nowMs: number): boolean {
    if (this.state !== 'IDLE' && this.state !== 'READY' && this.state !== 'RESULT') {
      return false;
    }
    this.sessionPeak = 0;
    this.intensitySum = 0;
    this.sampleCount = 0;
    this.result = null;
    this.state = 'COUNTDOWN';
    this.phaseStartMs = nowMs;
    return true;
  }

  /** COUNTDOWN -> READY */
  cancelCountdown(): boolean {
    if (this.state !== 'COUNTDOWN') return false;
    this.state = 'READY';
    this.phaseStartMs = 0;
    return true;
  }

  /** RUNNING -> READY (aborts current attempt without showing result) */
  stopRunning(): boolean {
    if (this.state !== 'RUNNING') return false;
    this.state = 'READY';
    this.phaseStartMs = 0;
    this.sessionPeak = 0;
    this.intensitySum = 0;
    this.sampleCount = 0;
    return true;
  }

  /** RESULT -> COUNTDOWN */
  replay(nowMs: number): boolean {
    if (this.state !== 'RESULT') return false;
    return this.start(nowMs);
  }

  /** Any state -> IDLE */
  reset(): void {
    this.state = 'IDLE';
    this.phaseStartMs = 0;
    this.sessionPeak = 0;
    this.intensitySum = 0;
    this.sampleCount = 0;
    this.result = null;
  }

  /**
   * Safe recovery when audio hardware disconnects mid-session:
   * preserves achieved peak into RESULT if a recording was underway with signal;
   * otherwise returns safely to IDLE.
   */
  freezeOnDisconnect(): void {
    if (this.state === 'RUNNING' && this.sessionPeak > 0) {
      this.enterResult();
      return;
    }
    this.reset();
  }

  /** READY | RESULT -> IDLE */
  returnToIdle(): boolean {
    if (this.state !== 'READY' && this.state !== 'RESULT') return false;
    this.reset();
    return true;
  }

  /**
   * Advances timers and returns true when a discrete state transition occurred.
   */
  tick(nowMs: number): boolean {
    if (this.state === 'COUNTDOWN') {
      const elapsedSec = (nowMs - this.phaseStartMs) / 1000;
      if (elapsedSec >= this.countdownDurationSec) {
        this.state = 'RUNNING';
        this.phaseStartMs = nowMs;
        return true;
      }
      return false;
    }

    if (this.state === 'RUNNING') {
      const elapsedSec = (nowMs - this.phaseStartMs) / 1000;
      if (elapsedSec >= this.sessionDurationSec) {
        this.enterFinishing(nowMs);
        return true;
      }
      return false;
    }

    if (this.state === 'FINISHING') {
      const elapsedSec = (nowMs - this.phaseStartMs) / 1000;
      if (elapsedSec >= FINISHING_DURATION_SEC) {
        this.enterResult();
        return true;
      }
      return false;
    }

    return false;
  }

  /**
   * Ingests an audio intensity sample. Ignored outside RUNNING to prevent race conditions.
   */
  ingestSample(intensity: number): void {
    if (this.state !== 'RUNNING') return;
    if (intensity > this.sessionPeak) {
      this.sessionPeak = intensity;
    }
    this.intensitySum += intensity;
    this.sampleCount += 1;
  }

  private enterFinishing(nowMs: number): void {
    this.state = 'FINISHING';
    this.phaseStartMs = nowMs;
  }

  private enterResult(): void {
    this.state = 'RESULT';
    const avg = this.sampleCount > 0 ? Number((this.intensitySum / this.sampleCount).toFixed(1)) : 0;
    const finalPeak = Number(this.sessionPeak.toFixed(1));
    this.result = {
      finalPeak,
      averageIntensity: avg,
      durationSec: this.sessionDurationSec,
      tier: getIntensityTier(finalPeak),
      achievedAtIso: new Date().toISOString(),
    };
  }

  getSnapshot(nowMs: number): SessionSnapshot {
    let countdownLabel = '';
    let remainingSec = this.sessionDurationSec;
    let elapsedSec = 0;

    if (this.state === 'COUNTDOWN') {
      const elapsed = (nowMs - this.phaseStartMs) / 1000;
      const rem = Math.max(0, this.countdownDurationSec - elapsed);
      countdownLabel = rem <= 0.45 ? 'GO!' : String(Math.ceil(rem));
    } else if (this.state === 'RUNNING') {
      elapsedSec = Math.max(0, (nowMs - this.phaseStartMs) / 1000);
      remainingSec = Math.max(0, this.sessionDurationSec - elapsedSec);
    } else if (this.state === 'FINISHING' || this.state === 'RESULT') {
      elapsedSec = this.sessionDurationSec;
      remainingSec = 0;
    }

    return {
      state: this.state,
      countdownLabel,
      remainingSec,
      elapsedSec,
      sessionPeak: Number(this.sessionPeak.toFixed(1)),
      result: this.result,
    };
  }
}
