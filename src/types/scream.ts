export type SessionState =
  | 'IDLE'
  | 'READY'
  | 'COUNTDOWN'
  | 'RUNNING'
  | 'FINISHING'
  | 'RESULT';

export type IntensityTier = 'LOW' | 'MEDIUM' | 'HIGH' | 'PEAK';

export type InputMode = 'SIMULATED' | 'LIVE_MIC';

export type EnvironmentPresetId = 'QUIET' | 'NORMAL' | 'NOISY' | 'CUSTOM';

export type CalibrationQuality = 'GOOD' | 'FAIR' | 'UNSTABLE';

export type SimulationProfile =
  | 'REALISTIC_SCREAM'
  | 'AMBIENT_ONLY'
  | 'CLIPPING_TEST'
  | 'MANUAL_BURST';

export type AudioConnectionStatus =
  | 'SIMULATED'
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'CONNECTED'
  | 'SUSPENDED'
  | 'CALIBRATING'
  | 'ERROR';

export type PermissionStatus = 'prompt' | 'granted' | 'denied' | 'unsupported';

export type AudioErrorCode =
  | 'PERMISSION_DENIED'
  | 'NO_DEVICE'
  | 'DEVICE_DISCONNECTED'
  | 'DEVICE_UNAVAILABLE'
  | 'CONTEXT_SUSPENDED'
  | 'UNSUPPORTED_BROWSER'
  | 'PROCESSING_ERROR';

export interface AudioDeviceInfo {
  deviceId: string;
  label: string;
  groupId: string;
}

export interface CalibrationResult {
  averageRms: number;
  medianRms: number;
  ambientAvg: number;
  ambientMedian: number;
  ambientMax: number;
  noiseVariation: number;
  ambientBaselineDbfs: number;
  suggestedThreshold: number;
  quality: CalibrationQuality;
  sampleCount: number;
}

export interface OperatorConfig {
  inputMode: InputMode;
  selectedDeviceId: string;
  presetId: EnvironmentPresetId;
  /** Multiplier 0.5 to 2.0 */
  sensitivity: number;
  /** dBFS level mapped to 0% (below this is ignored) */
  minDbfs: number;
  /** dBFS level mapped to 100% (full bottle) */
  maxDbfs: number;
  /** Response curve exponent (1.0 = linear, >1.0 = harder to reach 100%) */
  curveExponent: number;
  /** Gate open threshold in normalized 0..30 units */
  noiseThreshold: number;
  /** Calibrated ambient baseline in normalized 0..30 units */
  ambientBaseline: number;
  /** Attack responsiveness 0.15 (slow) to 0.90 (fast) */
  attackResponse: number;
  /** Release decay rate 0.04 (slow) to 0.40 (fast) */
  releaseResponse: number;
  /** Instantaneous peak hold duration in ms (0..3000) */
  peakHoldMs: number;
  /** Calibration sampling duration in seconds (2, 3, 5) */
  calibrationDurationSec: number;
  /** Simulation energy multiplier 0.3 to 1.5 */
  simulationIntensity: number;
  /** Seconds: 3 or 5 */
  countdownDurationSec: number;
  /** Seconds: 5, 10, 15, or 20 */
  sessionDurationSec: number;
  /** Graph history window in seconds */
  graphHistorySec: number;
  /** Active simulation profile */
  simulationProfile: SimulationProfile;
  /** Horizontal stage/logo squeeze percentage (0 = original 1:1, 10/15/20 = narrower X) */
  stageSqueezeX: number;
}

export interface SessionResult {
  finalPeak: number;
  averageIntensity: number;
  durationSec: number;
  tier: IntensityTier;
  achievedAtIso: string;
}

export interface TelemetrySnapshot {
  /** Normalized gameplay score 0..100 */
  currentIntensity: number;
  /** Session maximum peak score 0..100 */
  sessionPeak: number;
  /** Raw linear RMS amplitude 0..1 */
  rawRms: number;
  /** Raw linear peak amplitude 0..1 */
  rawPeak: number;
  /** Raw digital dBFS (-100..0) */
  rawDbfs: number;
  /** Post-gate unsmoothed signal 0..100 */
  gatedIntensity: number;
  /** Post-attack/release smoothed signal 0..100 */
  smoothedIntensity: number;
  /** Noise gate open/closed state */
  gateOpen: boolean;
  isClipping: boolean;
  isSilent: boolean;
  signalDetected: boolean;
  tier: IntensityTier;
}

export type ValidationStepStatus = 'PENDING' | 'PASS' | 'FAIL';

export interface HardwareCheckStep {
  id: string;
  title: string;
  expected: string;
  status: ValidationStepStatus;
}

export function getIntensityTier(value: number): IntensityTier {
  if (value >= 88) return 'PEAK';
  if (value >= 65) return 'HIGH';
  if (value >= 30) return 'MEDIUM';
  return 'LOW';
}
