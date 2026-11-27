import type { SimulationProfile } from '../../types/scream';
import type { AudioInputProvider, AudioProviderConfig, AudioSample } from './types';

export interface SimulatedSample {
  /** Normalized intensity 0..100 */
  intensity: number;
  /** True if simulated signal hits digital full-scale */
  isClipping: boolean;
}

/**
 * Independent simulation service implementing AudioInputProvider.
 * Produces realistic multi-phase scream dynamics with quiet ambient periods
 * and dramatic vocal peaks without pretending to be real microphone hardware.
 */
export class SimulatedAudioSource implements AudioInputProvider {
  public readonly isSimulated = true;

  private smoothed = 0;
  private currentLevel = 0;
  private peakLevel = 0;
  private manualBurstActive = false;
  private testToneActive = false;
  private running = false;
  private rafId = 0;
  private listeners = new Set<(sample: AudioSample) => void>();

  private config: AudioProviderConfig = {
    sensitivity: 1.0,
    noiseThreshold: 6,
    simulationIntensity: 1.0,
    simulationProfile: 'REALISTIC_SCREAM',
  };

  private sessionContext = {
    isRecording: false,
    elapsedSessionSec: 0,
    sessionDurationSec: 10,
  };

  configure(patch: Partial<AudioProviderConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  setSessionContext(ctx: {
    isRecording: boolean;
    elapsedSessionSec: number;
    sessionDurationSec: number;
  }): void {
    this.sessionContext = ctx;
  }

  setManualBurst(active: boolean): void {
    this.manualBurstActive = active;
  }

  setTestTone(active: boolean): void {
    this.testToneActive = active;
  }

  getCurrentLevel(): number {
    return this.currentLevel;
  }

  getPeakLevel(): number {
    return this.peakLevel;
  }

  subscribe(callback: (sample: AudioSample) => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;

    const tick = (nowMs: number) => {
      if (!this.running) return;
      const result = this.sample({
        elapsedSessionSec: this.sessionContext.elapsedSessionSec,
        sessionDurationSec: this.sessionContext.sessionDurationSec,
        isRecording: this.sessionContext.isRecording,
        profile: this.config.simulationProfile,
        sensitivity: this.config.sensitivity,
        noiseThreshold: this.config.noiseThreshold,
        simulationIntensity: this.config.simulationIntensity,
        nowMs,
      });

      this.currentLevel = result.intensity;
      if (result.intensity > this.peakLevel) {
        this.peakLevel = result.intensity;
      }

      const rawLinear = Number((result.intensity / 100).toFixed(4));
      const audioSample: AudioSample = {
        intensity: result.intensity,
        peak: this.peakLevel,
        rawRms: rawLinear,
        rawPeak: rawLinear,
        rawDbfs: Number((-60 + (result.intensity / 100) * 60).toFixed(1)),
        gatedIntensity: result.intensity,
        smoothedIntensity: result.intensity,
        gateOpen: result.intensity > 0,
        isClipping: result.isClipping,
        timestampMs: nowMs,
      };

      for (const listener of this.listeners) {
        listener(audioSample);
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  reset(): void {
    this.smoothed = 0;
    this.currentLevel = 0;
    this.peakLevel = 0;
    this.manualBurstActive = false;
    this.testToneActive = false;
  }

  resetPeak(): void {
    this.peakLevel = 0;
  }

  sample(params: {
    elapsedSessionSec: number;
    sessionDurationSec: number;
    isRecording: boolean;
    profile: SimulationProfile;
    sensitivity: number;
    noiseThreshold: number;
    simulationIntensity?: number;
    nowMs: number;
  }): SimulatedSample {
    const {
      elapsedSessionSec,
      sessionDurationSec,
      isRecording,
      profile,
      sensitivity,
      noiseThreshold,
      simulationIntensity = 1.0,
      nowMs,
    } = params;

    const t = nowMs / 1000;
    const ambient = 4.5 + Math.sin(t * 1.7) * 1.4 + Math.cos(t * 3.1) * 0.9;
    let raw = ambient;

    if (this.testToneActive) {
      raw = (68 + Math.sin(t * 6) * 8) * simulationIntensity;
    } else if (this.manualBurstActive || (isRecording && profile === 'REALISTIC_SCREAM')) {
      if (this.manualBurstActive) {
        raw = (86 + Math.sin(t * 11) * 6 + Math.sin(t * 23) * 3) * simulationIntensity;
      } else {
        raw = this.computeScreamEnvelope(elapsedSessionSec, sessionDurationSec, t) * simulationIntensity;
      }
    } else if (isRecording && profile === 'CLIPPING_TEST') {
      raw = 99.5 + Math.sin(t * 17) * 0.5;
    } else if (isRecording && profile === 'AMBIENT_ONLY') {
      raw = ambient + Math.sin(t * 2.3) * 1.5;
    }

    let scaled = raw * sensitivity;
    if (scaled < noiseThreshold) {
      scaled = 0;
    }

    const clamped = Math.max(0, Math.min(100, scaled));
    const alpha = clamped > this.smoothed ? 0.38 : 0.14;
    this.smoothed = this.smoothed + alpha * (clamped - this.smoothed);

    return {
      intensity: Number(this.smoothed.toFixed(1)),
      isClipping: clamped >= 98.5,
    };
  }

  private computeScreamEnvelope(elapsed: number, duration: number, t: number): number {
    const progress = Math.max(0, Math.min(1, elapsed / Math.max(duration, 1)));
    let envelope = 0;
    if (progress < 0.15) {
      const p = progress / 0.15;
      envelope = 18 + 64 * (1 - Math.pow(1 - p, 3));
    } else if (progress < 0.78) {
      const mid = (progress - 0.15) / 0.63;
      const surge = Math.sin(mid * Math.PI) * 15;
      envelope = 76 + surge;
    } else {
      const tail = (progress - 0.78) / 0.22;
      envelope = 76 * (1 - tail * 0.72);
    }

    const vibrato = Math.sin(t * 14) * 3.8 + Math.cos(t * 21) * 2.1;
    return Math.max(6, envelope + vibrato);
  }
}
