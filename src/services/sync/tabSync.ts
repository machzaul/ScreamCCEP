import type { WebAudioError } from '../../features/audio-engine/WebAudioProvider';
import type {
  AudioConnectionStatus,
  AudioDeviceInfo,
  CalibrationResult,
  EnvironmentPresetId,
  OperatorConfig,
  PermissionStatus,
  SessionState,
  TelemetrySnapshot,
} from '../../types/scream';

export const TAB_SYNC_CHANNEL = 'ccep-scream-sync';

export interface SyncedAudienceState {
  config: OperatorConfig;
  connectionStatus: AudioConnectionStatus;
  permissionStatus: PermissionStatus;
  devices: AudioDeviceInfo[];
  audioError: WebAudioError | null;
  isAudioReady: boolean;
  sessionState: SessionState;
  remainingSec: number;
  sessionPeak: number;
  telemetry: TelemetrySnapshot;
  calibrationResult: CalibrationResult | null;
  isCalibrating: boolean;
  isTestToneActive: boolean;
  isFullscreen: boolean;
  hardwareConfirmed: boolean;
}

export type SyncToOperatorMessage = {
  type: 'STATE_SYNC';
  payload: SyncedAudienceState;
  timestampMs: number;
};

export type SyncToAudienceMessage =
  | { type: 'REQUEST_SYNC' }
  | { type: 'CONFIG_UPDATE'; patch: Partial<OperatorConfig> }
  | { type: 'APPLY_PRESET'; presetId: Exclude<EnvironmentPresetId, 'CUSTOM'> }
  | { type: 'APPLY_CALIBRATION' }
  | { type: 'RESET_CONFIG' }
  | { type: 'REFRESH_DEVICES' }
  | { type: 'CONNECT_LIVE_AUDIO' }
  | { type: 'DISCONNECT_LIVE_AUDIO' }
  | { type: 'RESUME_AUDIO' }
  | { type: 'TOGGLE_TEST_TONE' }
  | { type: 'RUN_CALIBRATION' }
  | { type: 'TOGGLE_FULLSCREEN' }
  | { type: 'PREPARE_SESSION' }
  | { type: 'START_SESSION' }
  | { type: 'CANCEL_SESSION' }
  | { type: 'REPLAY_SESSION' }
  | { type: 'RESET_SESSION' };

export function createTabSyncChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  return new BroadcastChannel(TAB_SYNC_CHANNEL);
}
