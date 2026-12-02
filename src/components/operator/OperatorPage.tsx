import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Radio } from 'lucide-react';
import { ENVIRONMENT_PRESETS } from '../../features/audio-engine/presets';
import { DEFAULT_OPERATOR_CONFIG, loadOperatorConfig, saveOperatorConfig } from '../../services/storage/settingsStorage';
import {
  createTabSyncChannel,
  type SyncedAudienceState,
  type SyncToAudienceMessage,
  type SyncToOperatorMessage,
  type TabSyncChannel,
} from '../../services/sync/tabSync';
import type { EnvironmentPresetId, OperatorConfig, TelemetrySnapshot } from '../../types/scream';
import { OperatorPanel } from './OperatorPanel';

const EMPTY_TELEMETRY: TelemetrySnapshot = {
  currentIntensity: 0,
  sessionPeak: 0,
  rawRms: 0,
  rawPeak: 0,
  rawDbfs: -100,
  gatedIntensity: 0,
  smoothedIntensity: 0,
  gateOpen: false,
  isClipping: false,
  isSilent: true,
  signalDetected: false,
  tier: 'LOW',
};

export function OperatorPage() {
  const [localConfig, setLocalConfig] = useState<OperatorConfig>(() => loadOperatorConfig());
  const [audienceState, setAudienceState] = useState<SyncedAudienceState | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<number>(0);
  const channelRef = useRef<TabSyncChannel | null>(null);
  const localEditUntilRef = useRef<number>(0);

  useEffect(() => {
    document.body.classList.add('op');
    document.body.classList.remove('hide-cursor');
    document.body.style.overflow = 'auto';
    return () => {
      document.body.classList.remove('op');
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    const ch = createTabSyncChannel();
    channelRef.current = ch;
    if (!ch) return;

    const onMessage = (event: MessageEvent<SyncToOperatorMessage>) => {
      if (event.data?.type === 'STATE_SYNC') {
        setAudienceState(event.data.payload);
        if (Date.now() > localEditUntilRef.current) {
          setLocalConfig(event.data.payload.config);
        }
        setLastSyncAt(Date.now());
      }
    };
    ch.addEventListener('message', onMessage);
    ch.postMessage({ type: 'REQUEST_SYNC' } satisfies SyncToAudienceMessage);

    const pingId = window.setInterval(() => {
      ch.postMessage({ type: 'REQUEST_SYNC' } satisfies SyncToAudienceMessage);
    }, 2000);

    return () => {
      window.clearInterval(pingId);
      ch.removeEventListener('message', onMessage);
      ch.close();
      channelRef.current = null;
    };
  }, []);

  const postToAudience = useCallback((msg: SyncToAudienceMessage) => {
    channelRef.current?.postMessage(msg);
  }, []);

  const handleUpdateConfig = useCallback(
    (patch: Partial<OperatorConfig>) => {
      localEditUntilRef.current = Date.now() + 800;
      setLocalConfig((prev) => {
        const next = { ...prev, ...patch };
        saveOperatorConfig(next);
        return next;
      });
      postToAudience({ type: 'CONFIG_UPDATE', patch });
    },
    [postToAudience],
  );

  const handleApplyPreset = useCallback(
    (presetId: Exclude<EnvironmentPresetId, 'CUSTOM'>) => {
      localEditUntilRef.current = Date.now() + 800;
      const preset = ENVIRONMENT_PRESETS[presetId];
      handleUpdateConfig({
        presetId,
        noiseThreshold: preset.noiseThreshold,
        sensitivity: preset.sensitivity,
        attackResponse: preset.attackResponse,
        releaseResponse: preset.releaseResponse,
      });
      postToAudience({ type: 'APPLY_PRESET', presetId });
    },
    [handleUpdateConfig, postToAudience],
  );

  const handleResetConfig = useCallback(() => {
    localEditUntilRef.current = Date.now() + 800;
    saveOperatorConfig(DEFAULT_OPERATOR_CONFIG);
    setLocalConfig(DEFAULT_OPERATOR_CONFIG);
    postToAudience({ type: 'RESET_CONFIG' });
  }, [postToAudience]);

  const isAudienceOnline = audienceState !== null && Date.now() - lastSyncAt < 5000;
  const activeConfig = localConfig;
  const telemetry = audienceState?.telemetry ?? EMPTY_TELEMETRY;
  const sessionState = audienceState?.sessionState ?? 'IDLE';

  return (
    <div className="min-h-dvh w-full bg-[#090103] text-[#f4eded]">
      {/* Dedicated Operator Tab Top Bar */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#3a1418] bg-[#140306]/95 px-6 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e4000f] font-black text-white">
            HP
          </div>
          <div>
            <h1 className="text-sm font-extrabold tracking-[0.12em] text-white uppercase">
              Hero Power Boost · Dedicated Operator Console
            </h1>
            <p className="text-xs text-[#b3a8a9]">
              Tab terpisah — mengatur mic, skala dBFS, &amp; sesi tanpa mengganggu layar proyektor
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-[#3a1418] bg-[#22080c] px-3 py-1.5 text-xs font-bold uppercase">
            <Radio
              className={`h-3.5 w-3.5 ${isAudienceOnline ? 'text-[#22d36b]' : 'text-[#ffc93c]'}`}
            />
            <span>
              {isAudienceOnline ? 'Audience Tab Connected' : 'Waiting for Audience Tab'}
            </span>
          </div>

          <div className="rounded-lg border border-[#3a1418] bg-[#22080c] px-3 py-1.5 font-mono text-xs font-bold text-[#ffc93c] uppercase tabular-nums">
            {sessionState} • {Math.round(telemetry.currentIntensity)}%
          </div>

          <button
            type="button"
            onClick={() => window.open('/', 'ccep-audience')}
            className="flex items-center gap-1.5 rounded-lg border border-[#5a1d24] bg-[#2a0b10] px-3 py-1.5 text-xs font-bold text-white uppercase hover:border-[#e4000f]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Audience Display</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        <OperatorPanel
          isOpen={true}
          variant="page"
          config={activeConfig}
          connectionStatus={audienceState?.connectionStatus ?? 'DISCONNECTED'}
          permissionStatus={audienceState?.permissionStatus ?? 'prompt'}
          devices={audienceState?.devices ?? []}
          audioError={audienceState?.audioError ?? null}
          isAudioReady={audienceState?.isAudioReady ?? activeConfig.inputMode === 'SIMULATED'}
          sessionState={sessionState}
          telemetry={telemetry}
          calibrationResult={audienceState?.calibrationResult ?? null}
          isCalibrating={audienceState?.isCalibrating ?? false}
          isTestToneActive={audienceState?.isTestToneActive ?? false}
          isFullscreen={audienceState?.isFullscreen ?? false}
          hardwareConfirmed={audienceState?.hardwareConfirmed ?? false}
          onClose={() => {}}
          onOpenHardwareTest={() => window.open('/', 'ccep-audience')}
          onOpenSystemHealth={() => window.open('/', 'ccep-audience')}
          onUpdateConfig={handleUpdateConfig}
          onApplyPreset={handleApplyPreset}
          onApplyCalibration={() => postToAudience({ type: 'APPLY_CALIBRATION' })}
          onResetConfig={handleResetConfig}
          onRefreshDevices={() => postToAudience({ type: 'REFRESH_DEVICES' })}
          onConnectLiveAudio={() => postToAudience({ type: 'CONNECT_LIVE_AUDIO' })}
          onDisconnectLiveAudio={() => postToAudience({ type: 'DISCONNECT_LIVE_AUDIO' })}
          onResumeAudioContext={() => postToAudience({ type: 'RESUME_AUDIO' })}
          onToggleTestTone={() => postToAudience({ type: 'TOGGLE_TEST_TONE' })}
          onRunCalibration={() => postToAudience({ type: 'RUN_CALIBRATION' })}
          onToggleFullscreen={() => postToAudience({ type: 'TOGGLE_FULLSCREEN' })}
          onPrepareSession={() => postToAudience({ type: 'PREPARE_SESSION' })}
          onStartSession={() => postToAudience({ type: 'START_SESSION' })}
          onCancelSession={() => postToAudience({ type: 'CANCEL_SESSION' })}
          onReplaySession={() => postToAudience({ type: 'REPLAY_SESSION' })}
          onResetSession={() => postToAudience({ type: 'RESET_SESSION' })}
        />
      </main>
    </div>
  );
}
