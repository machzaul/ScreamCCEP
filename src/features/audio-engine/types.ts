import type { SimulationProfile } from '../../types/scream';

export interface AudioSample {
  /** Normalized gameplay score 0..100 */
  intensity: number;
  /** Instantaneous / session peak 0..100 */
  peak: number;
  /** Raw linear RMS amplitude (0..1) */
  rawRms?: number;
  /** Raw linear peak amplitude (0..1) */
  rawPeak?: number;
  /** Raw digital signal level in dBFS (-100..0), when available */
  rawDbfs?: number;
  /** Post-gate unsmoothed signal 0..100 */
  gatedIntensity?: number;
  /** Post-attack/release smoothed signal 0..100 */
  smoothedIntensity?: number;
  /** Noise gate state */
  gateOpen?: boolean;
  /** True if simulated/digital signal hits full-scale clipping */
  isClipping: boolean;
  /** Monotonic timestamp in ms */
  timestampMs: number;
}

export interface AudioProviderConfig {
  minDbfs?: number;
  maxDbfs?: number;
  curveExponent?: number;
  sensitivity: number;
  noiseThreshold: number;
  ambientBaseline?: number;
  attackResponse?: number;
  releaseResponse?: number;
  simulationIntensity: number;
  simulationProfile: SimulationProfile;
}

/**
 * Clean abstraction for audio input sources.
 * Supports SimulatedAudioSource and WebAudioProvider without rewriting UI or game state.
 */
export interface AudioInputProvider {
  readonly isSimulated: boolean;
  start(): Promise<void>;
  stop(): Promise<void>;
  reset(): void;
  configure(config: Partial<AudioProviderConfig>): void;
  getCurrentLevel(): number;
  getPeakLevel(): number;
  subscribe(callback: (sample: AudioSample) => void): () => void;
}
