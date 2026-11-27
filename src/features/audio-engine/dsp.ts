import type { CalibrationQuality, CalibrationResult } from '../../types/scream';

const MIN_RMS = 1e-5; // -100 dBFS floor
const MIN_DBFS_SCALE = -60; // -60 dBFS maps to 0% base intensity
const MAX_DBFS_SCALE = 0; // 0 dBFS maps to 100% base intensity
const GATE_HYSTERESIS = 2.5; // Prevents rapid open/close chatter near threshold
const GATE_HOLD_MS = 120; // Keeps gate open briefly on short dips

/**
 * Computes Root Mean Square amplitude from normalized [-1, 1] audio samples.
 */
export function calculateRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] ?? 0;
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Computes maximum absolute sample amplitude and digital clipping state.
 */
export function calculatePeak(samples: Float32Array): { peak: number; isClipping: boolean } {
  let peak = 0;
  let clipCount = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i] ?? 0);
    if (abs > peak) peak = abs;
    if (abs >= 0.99) clipCount++;
  }
  return {
    peak: Math.min(1, peak),
    isClipping: clipCount >= 2,
  };
}

/**
 * Converts linear RMS amplitude to digital decibels relative to full scale (dBFS).
 * Clamped to [-100, 0]. Note: dBFS is NOT calibrated acoustic dB SPL.
 */
export function rmsToDbfs(rms: number): number {
  const safeRms = Math.max(rms, MIN_RMS);
  const db = 20 * Math.log10(safeRms);
  return Math.max(-100, Math.min(0, Number(db.toFixed(1))));
}

/**
 * Maps dBFS [minDbfs..maxDbfs] to normalized relative intensity [0..100].
 */
export function dbfsToNormalized(
  dbfs: number,
  minDbfs: number = MIN_DBFS_SCALE,
  maxDbfs: number = MAX_DBFS_SCALE,
  curveExponent: number = 1.0,
): number {
  const safeMax = Math.max(maxDbfs, minDbfs + 5);
  if (dbfs <= minDbfs) return 0;
  if (dbfs >= safeMax) return 100;
  const ratio = (dbfs - minDbfs) / (safeMax - minDbfs);
  const curved = curveExponent > 1.0 ? Math.pow(ratio, curveExponent) : ratio;
  return Math.max(0, Math.min(100, curved * 100));
}

export interface GateAndSmoothState {
  smoothed: number;
  gateOpen: boolean;
  lastOpenMs: number;
}

export interface DspFrameParams {
  rawDbfs: number;
  minDbfs?: number;
  maxDbfs?: number;
  curveExponent?: number;
  sensitivity: number;
  noiseThreshold: number;
  ambientBaseline: number;
  attackResponse: number;
  releaseResponse: number;
  nowMs: number;
  state: GateAndSmoothState;
}

export interface DspFrameResult {
  gatedIntensity: number;
  smoothedIntensity: number;
  gameplayScore: number;
  gateOpen: boolean;
  nextState: GateAndSmoothState;
}

/**
 * Full separated DSP stage:
 * 1. Maps raw dBFS to [0..100] base level.
 * 2. Applies hysteresis noise gate with 120ms hold time.
 * 3. Subtracts calibrated ambient baseline cleanly so quiet baseline maps near 0.
 * 4. Applies sensitivity scaling and separate attack/release smoothing.
 * Never mutates raw RMS, raw Peak, or raw dBFS.
 */
export function processDspFrame(params: DspFrameParams): DspFrameResult {
  const {
    rawDbfs,
    minDbfs = MIN_DBFS_SCALE,
    maxDbfs = MAX_DBFS_SCALE,
    curveExponent = 1.0,
    sensitivity,
    noiseThreshold,
    ambientBaseline,
    attackResponse,
    releaseResponse,
    nowMs,
    state,
  } = params;

  const baseNormalized = dbfsToNormalized(rawDbfs, minDbfs, maxDbfs, curveExponent);
  const openThreshold = Math.max(0, noiseThreshold);
  const closeThreshold = Math.max(0, openThreshold - GATE_HYSTERESIS);

  let gateOpen = state.gateOpen;
  let lastOpenMs = state.lastOpenMs;

  if (baseNormalized >= openThreshold) {
    gateOpen = true;
    lastOpenMs = nowMs;
  } else if (gateOpen) {
    if (baseNormalized < closeThreshold && nowMs - lastOpenMs >= GATE_HOLD_MS) {
      gateOpen = false;
    }
  }

  let gatedIntensity = 0;
  if (gateOpen) {
    // Subtract calibrated baseline only after gate opens, then apply sensitivity
    const effective = Math.max(0, baseNormalized - ambientBaseline * 0.5);
    gatedIntensity = Math.max(0, Math.min(100, effective * sensitivity));
  }

  const attackAlpha = Math.max(0.1, Math.min(0.95, attackResponse));
  const releaseAlpha = Math.max(0.03, Math.min(0.5, releaseResponse));
  const alpha = gatedIntensity > state.smoothed ? attackAlpha : releaseAlpha;

  const smoothed = state.smoothed + alpha * (gatedIntensity - state.smoothed);
  const clampedSmoothed = Number(Math.max(0, Math.min(100, smoothed)).toFixed(1));
  const gameplayScore = clampedSmoothed < 0.3 ? 0 : clampedSmoothed;

  return {
    gatedIntensity: Number(gatedIntensity.toFixed(1)),
    smoothedIntensity: clampedSmoothed,
    gameplayScore,
    gateOpen,
    nextState: {
      smoothed: clampedSmoothed,
      gateOpen,
      lastOpenMs,
    },
  };
}

/**
 * Robust ambient calibration using average RMS, median RMS, and standard deviation
 * to resist isolated transient spikes (coughs, mic bumps) during quiet measurement.
 */
export function calculateCalibrationBaseline(
  rmsSamples: number[],
  normalizedSamples?: number[]
): CalibrationResult {
  if (rmsSamples.length === 0) {
    return {
      averageRms: 0,
      medianRms: 0,
      ambientAvg: 0,
      ambientMedian: 0,
      ambientMax: 0,
      noiseVariation: 0,
      ambientBaselineDbfs: -100,
      suggestedThreshold: 6,
      quality: 'GOOD',
      sampleCount: 0,
    };
  }

  const sortedRms = [...rmsSamples].sort((a, b) => a - b);
  const avgRms = rmsSamples.reduce((acc, v) => acc + v, 0) / rmsSamples.length;
  const mid = Math.floor(sortedRms.length / 2);
  const medianRms =
    sortedRms.length % 2 === 0
      ? ((sortedRms[mid - 1] ?? 0) + (sortedRms[mid] ?? 0)) / 2
      : (sortedRms[mid] ?? 0);

  const norm =
    normalizedSamples && normalizedSamples.length === rmsSamples.length
      ? normalizedSamples
      : rmsSamples.map((r) => dbfsToNormalized(rmsToDbfs(r)));

  const sortedNorm = [...norm].sort((a, b) => a - b);
  const ambientAvg = norm.reduce((acc, v) => acc + v, 0) / norm.length;
  const ambientMedian =
    sortedNorm.length % 2 === 0
      ? ((sortedNorm[mid - 1] ?? 0) + (sortedNorm[mid] ?? 0)) / 2
      : (sortedNorm[mid] ?? 0);
  const ambientMax = sortedNorm[sortedNorm.length - 1] ?? 0;

  const variance =
    norm.reduce((acc, v) => acc + Math.pow(v - ambientAvg, 2), 0) / norm.length;
  const noiseVariation = Math.sqrt(variance);

  let quality: CalibrationQuality = 'GOOD';
  if (noiseVariation > 4.5) {
    quality = 'UNSTABLE';
  } else if (noiseVariation > 2.2) {
    quality = 'FAIR';
  }

  const suggestedThreshold = Math.max(
    2,
    Math.min(30, Math.ceil(ambientMedian + Math.max(3, noiseVariation * 1.5)))
  );

  return {
    averageRms: Number(avgRms.toFixed(5)),
    medianRms: Number(medianRms.toFixed(5)),
    ambientAvg: Number(ambientAvg.toFixed(1)),
    ambientMedian: Number(ambientMedian.toFixed(1)),
    ambientMax: Number(ambientMax.toFixed(1)),
    noiseVariation: Number(noiseVariation.toFixed(2)),
    ambientBaselineDbfs: rmsToDbfs(medianRms),
    suggestedThreshold,
    quality,
    sampleCount: rmsSamples.length,
  };
}
