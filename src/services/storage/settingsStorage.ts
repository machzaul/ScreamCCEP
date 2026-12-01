import type { OperatorConfig } from '../../types/scream';

const STORAGE_KEY = 'scream-meter.operator-config.v1';

export const DEFAULT_OPERATOR_CONFIG: OperatorConfig = {
  inputMode: 'SIMULATED',
  selectedDeviceId: '',
  presetId: 'NORMAL',
  sensitivity: 1.0,
  minDbfs: -60,
  maxDbfs: 0,
  curveExponent: 1.0,
  noiseThreshold: 8,
  ambientBaseline: 0,
  attackResponse: 0.55,
  releaseResponse: 0.14,
  peakHoldMs: 1500,
  calibrationDurationSec: 3,
  simulationIntensity: 1.0,
  countdownDurationSec: 3,
  sessionDurationSec: 10,
  graphHistorySec: 6,
  simulationProfile: 'REALISTIC_SCREAM',
  stageSqueezeX: 0,
};

export function loadOperatorConfig(): OperatorConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_OPERATOR_CONFIG;
    const parsed = JSON.parse(raw) as Partial<OperatorConfig>;
    return {
      ...DEFAULT_OPERATOR_CONFIG,
      ...parsed,
      inputMode: parsed.inputMode === 'LIVE_MIC' ? 'LIVE_MIC' : 'SIMULATED',
      selectedDeviceId: typeof parsed.selectedDeviceId === 'string' ? parsed.selectedDeviceId : '',
      presetId:
        parsed.presetId === 'QUIET' ||
        parsed.presetId === 'NORMAL' ||
        parsed.presetId === 'NOISY' ||
        parsed.presetId === 'CUSTOM'
          ? parsed.presetId
          : DEFAULT_OPERATOR_CONFIG.presetId,
      sensitivity: clampNumber(parsed.sensitivity, 0.2, 2.5, DEFAULT_OPERATOR_CONFIG.sensitivity),
      minDbfs: clampNumber(parsed.minDbfs, -80, -20, DEFAULT_OPERATOR_CONFIG.minDbfs),
      maxDbfs: clampNumber(parsed.maxDbfs, -40, 20, DEFAULT_OPERATOR_CONFIG.maxDbfs),
      curveExponent: clampNumber(parsed.curveExponent, 1.0, 3.0, DEFAULT_OPERATOR_CONFIG.curveExponent),
      noiseThreshold: clampNumber(parsed.noiseThreshold, 0, 30, DEFAULT_OPERATOR_CONFIG.noiseThreshold),
      ambientBaseline: clampNumber(parsed.ambientBaseline, 0, 30, DEFAULT_OPERATOR_CONFIG.ambientBaseline),
      attackResponse: clampNumber(parsed.attackResponse, 0.15, 0.9, DEFAULT_OPERATOR_CONFIG.attackResponse),
      releaseResponse: clampNumber(parsed.releaseResponse, 0.04, 0.4, DEFAULT_OPERATOR_CONFIG.releaseResponse),
      peakHoldMs: clampNumber(parsed.peakHoldMs, 0, 3000, DEFAULT_OPERATOR_CONFIG.peakHoldMs),
      calibrationDurationSec: [2, 3, 5].includes(Number(parsed.calibrationDurationSec))
        ? Number(parsed.calibrationDurationSec)
        : DEFAULT_OPERATOR_CONFIG.calibrationDurationSec,
      simulationIntensity: clampNumber(
        parsed.simulationIntensity,
        0.3,
        1.5,
        DEFAULT_OPERATOR_CONFIG.simulationIntensity
      ),
      countdownDurationSec:
        parsed.countdownDurationSec === 5 ? 5 : DEFAULT_OPERATOR_CONFIG.countdownDurationSec,
      sessionDurationSec: [5, 10, 15, 20].includes(Number(parsed.sessionDurationSec))
        ? Number(parsed.sessionDurationSec)
        : DEFAULT_OPERATOR_CONFIG.sessionDurationSec,
      graphHistorySec: [4, 6, 10].includes(Number(parsed.graphHistorySec))
        ? Number(parsed.graphHistorySec)
        : DEFAULT_OPERATOR_CONFIG.graphHistorySec,
      stageSqueezeX: clampNumber(
        parsed.stageSqueezeX,
        0,
        35,
        DEFAULT_OPERATOR_CONFIG.stageSqueezeX
      ),
    };
  } catch {
    return DEFAULT_OPERATOR_CONFIG;
  }
}

export function saveOperatorConfig(config: OperatorConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / private browsing errors gracefully
  }
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}
