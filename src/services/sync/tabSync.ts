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

export interface TabSyncChannel {
  postMessage: (data: unknown) => void;
  addEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void;
  removeEventListener: (type: 'message', listener: (event: MessageEvent) => void) => void;
  close: () => void;
}

interface SyncEnvelope {
  __tabSync: true;
  senderId: string;
  msgId: string;
  data: unknown;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createTabSyncChannel(): TabSyncChannel | null {
  const hasBroadcast = typeof BroadcastChannel !== 'undefined';
  const hasSse = typeof window !== 'undefined' && typeof EventSource !== 'undefined';
  if (!hasBroadcast && !hasSse) return null;

  const senderId = makeId();
  const listeners = new Set<(event: MessageEvent) => void>();
  const seenIds: string[] = [];
  const seenSet = new Set<string>();

  const markSeen = (msgId: string): boolean => {
    if (seenSet.has(msgId)) return false;
    seenSet.add(msgId);
    seenIds.push(msgId);
    if (seenIds.length > 64) {
      const oldest = seenIds.shift();
      if (oldest) seenSet.delete(oldest);
    }
    return true;
  };

  const deliver = (raw: unknown) => {
    let payload = raw;
    if (raw && typeof raw === 'object' && (raw as SyncEnvelope).__tabSync === true) {
      const env = raw as SyncEnvelope;
      if (env.senderId === senderId) return;
      if (!markSeen(env.msgId)) return;
      payload = env.data;
    }
    const evt = { data: payload } as MessageEvent;
    for (const listener of listeners) {
      listener(evt);
    }
  };

  const bc = hasBroadcast ? new BroadcastChannel(TAB_SYNC_CHANNEL) : null;
  const onBcMessage = (event: MessageEvent) => {
    deliver(event.data);
  };
  bc?.addEventListener('message', onBcMessage);

  const es = hasSse ? new EventSource('/api/sync/events') : null;
  const onSseMessage = (event: MessageEvent<string>) => {
    try {
      deliver(JSON.parse(event.data));
    } catch {
      // Ignore malformed SSE payload
    }
  };
  es?.addEventListener('message', onSseMessage);

  let stateSyncInFlight = false;
  let closed = false;

  const sendLan = (env: SyncEnvelope) => {
    if (closed || !hasSse || typeof fetch === 'undefined') return;
    const isStateSync =
      env.data &&
      typeof env.data === 'object' &&
      (env.data as { type?: string }).type === 'STATE_SYNC';

    if (isStateSync && stateSyncInFlight) {
      return;
    }
    if (isStateSync) {
      stateSyncInFlight = true;
    }

    void fetch('/api/sync/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(env),
    })
      .catch(() => {
        // Ignore transient network errors on LAN
      })
      .finally(() => {
        if (isStateSync) {
          stateSyncInFlight = false;
        }
      });
  };

  return {
    postMessage(data: unknown) {
      if (closed) return;
      const env: SyncEnvelope = {
        __tabSync: true,
        senderId,
        msgId: makeId(),
        data,
      };
      bc?.postMessage(env);
      sendLan(env);
    },
    addEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
      listeners.add(listener);
    },
    removeEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
      listeners.delete(listener);
    },
    close() {
      closed = true;
      listeners.clear();
      if (bc) {
        bc.removeEventListener('message', onBcMessage);
        bc.close();
      }
      if (es) {
        es.removeEventListener('message', onSseMessage);
        es.close();
      }
    },
  };
}
