import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Square,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { ENVIRONMENT_PRESETS, SENSITIVITY_PRESETS } from '../../features/audio-engine/presets';
import type { WebAudioError } from '../../features/audio-engine/WebAudioProvider';
import type {
  AudioConnectionStatus,
  AudioDeviceInfo,
  CalibrationResult,
  EnvironmentPresetId,
  InputMode,
  OperatorConfig,
  PermissionStatus,
  SessionState,
  SimulationProfile,
  TelemetrySnapshot,
} from '../../types/scream';

interface OperatorPanelProps {
  isOpen: boolean;
  variant?: 'drawer' | 'page';
  config: OperatorConfig;
  connectionStatus: AudioConnectionStatus;
  permissionStatus: PermissionStatus;
  devices: AudioDeviceInfo[];
  audioError: WebAudioError | null;
  isAudioReady: boolean;
  sessionState: SessionState;
  telemetry: TelemetrySnapshot;
  calibrationResult: CalibrationResult | null;
  isCalibrating: boolean;
  isTestToneActive: boolean;
  isFullscreen: boolean;
  hardwareConfirmed: boolean;
  onClose: () => void;
  onOpenHardwareTest: () => void;
  onOpenSystemHealth: () => void;
  onUpdateConfig: (patch: Partial<OperatorConfig>) => void;
  onApplyPreset: (presetId: Exclude<EnvironmentPresetId, 'CUSTOM'>) => void;
  onApplyCalibration: () => void;
  onResetConfig: () => void;
  onRefreshDevices: () => void;
  onConnectLiveAudio: () => void;
  onDisconnectLiveAudio: () => void;
  onResumeAudioContext: () => void;
  onToggleTestTone: () => void;
  onRunCalibration: () => void;
  onToggleFullscreen: () => void;
  onPrepareSession: () => void;
  onStartSession: () => void;
  onCancelSession: () => void;
  onReplaySession: () => void;
  onResetSession: () => void;
}

const SIM_PROFILES: { value: SimulationProfile; label: string }[] = [
  { value: 'REALISTIC_SCREAM', label: 'Realistic Scream Envelope' },
  { value: 'AMBIENT_ONLY', label: 'Ambient Room Floor Only' },
  { value: 'CLIPPING_TEST', label: 'Clipping / Overdrive Test' },
  { value: 'MANUAL_BURST', label: 'Manual Burst Button Only' },
];

export function OperatorPanel({
  isOpen,
  variant = 'drawer',
  config,
  connectionStatus,
  permissionStatus,
  devices,
  audioError,
  isAudioReady,
  sessionState,
  telemetry,
  calibrationResult,
  isCalibrating,
  isTestToneActive,
  isFullscreen,
  hardwareConfirmed,
  onClose,
  onOpenHardwareTest,
  onOpenSystemHealth,
  onUpdateConfig,
  onApplyPreset,
  onApplyCalibration,
  onResetConfig,
  onRefreshDevices,
  onConnectLiveAudio,
  onDisconnectLiveAudio,
  onResumeAudioContext,
  onToggleTestTone,
  onRunCalibration,
  onToggleFullscreen,
  onPrepareSession,
  onStartSession,
  onCancelSession,
  onReplaySession,
  onResetSession,
}: OperatorPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [lanIps, setLanIps] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState<'audience' | 'operator' | null>(null);

  useEffect(() => {
    if (!isOpen || typeof fetch === 'undefined') return;
    let active = true;
    const refreshLanIps = () => {
      fetch('/api/sync/info', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { ips?: string[] } | null) => {
          if (active && Array.isArray(data?.ips)) {
            setLanIps(data.ips);
          }
        })
        .catch(() => {
          // Ignore if running offline or in test environment
        });
    };
    refreshLanIps();
    const id = window.setInterval(refreshLanIps, 5000);
    window.addEventListener('online', refreshLanIps);
    return () => {
      active = false;
      window.clearInterval(id);
      window.removeEventListener('online', refreshLanIps);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!copiedKey) return;
    const id = window.setTimeout(() => setCopiedKey(null), 2000);
    return () => window.clearTimeout(id);
  }, [copiedKey]);

  const baseOrigin = (() => {
    if (typeof window === 'undefined') return '';
    const portSuffix = window.location.port ? `:${window.location.port}` : '';
    const primaryIp = lanIps[0];
    if (primaryIp) {
      return `${window.location.protocol}//${primaryIp}${portSuffix}`;
    }
    return window.location.origin;
  })();

  const audienceLanUrl = `${baseOrigin}/`;
  const operatorLanUrl = `${baseOrigin}/?view=operator`;

  const handleCopyUrl = (key: 'audience' | 'operator', url: string) => {
    navigator.clipboard?.writeText(url).then(() => setCopiedKey(key)).catch(() => {});
  };

  useEffect(() => {
    if (!confirmReset) return;
    const id = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(id);
  }, [confirmReset]);

  if (!isOpen) return null;

  const canStart = isAudioReady && (sessionState === 'IDLE' || sessionState === 'READY');
  const canCancel = sessionState === 'COUNTDOWN' || sessionState === 'RUNNING';
  const needsResetGuard = sessionState === 'RUNNING' || sessionState === 'RESULT';

  const handleReset = () => {
    if (needsResetGuard && !confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    onResetSession();
  };

  const handleModeSwitch = (mode: InputMode) => {
    if (mode === config.inputMode) return;
    onUpdateConfig({ inputMode: mode });
  };

  const isPage = variant === 'page';

  const content = (
    <aside
      role={isPage ? undefined : 'dialog'}
      aria-modal={isPage ? undefined : 'true'}
      aria-label="Operator Control Panel"
      className={
        isPage
          ? 'flex w-full flex-col rounded-2xl border border-[#3a1418] bg-[#140306] text-[#f4eded] shadow-2xl'
          : 'flex h-full w-full max-w-[420px] flex-col border-l border-[#3a1418] bg-[#140306] text-[#f4eded] shadow-2xl'
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#3a1418] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <Sliders className="h-4 w-4 text-[#ffc93c]" />
          <div>
            <h2 className="text-sm font-extrabold tracking-[0.08em] text-[#f4eded] uppercase">
              Hero Power Boost · Operator
            </h2>
            <p className="text-xs text-[#b3a8a9]">
              {config.inputMode === 'SIMULATED' ? 'SIMULATION MODE' : 'LIVE AUDIO'} •{' '}
              {connectionStatus}
            </p>
          </div>
        </div>
        {!isPage && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                window.open('/?view=operator', 'ccep-operator');
                onClose();
              }}
              title="Open Operator in Separate Tab"
              className="flex h-9 items-center gap-1.5 rounded-md border border-[#5a1d24] bg-[#2a0b10] px-2.5 text-xs font-bold text-[#ffc93c] uppercase hover:border-[#e4000f]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Tab</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close operator controls"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-[#5a1d24] bg-[#2a0b10] text-[#f4eded] hover:border-[#e4000f]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* LAN Links Bar */}
      <div className="space-y-1.5 border-b border-[#3a1418] bg-[#0d0204] px-5 py-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Wifi className="h-3.5 w-3.5 shrink-0 text-[#22d36b]" />
            <span className="shrink-0 font-bold text-[#b3a8a9] uppercase">Audience (LED):</span>
            <code className="truncate font-mono text-[#7dd3fc] select-all">{audienceLanUrl}</code>
          </div>
          <button
            type="button"
            onClick={() => handleCopyUrl('audience', audienceLanUrl)}
            className="flex shrink-0 items-center gap-1 rounded border border-[#5a1d24] bg-[#22080c] px-2 py-0.5 text-[11px] font-bold text-[#f4eded] uppercase hover:border-[#e4000f]"
          >
            {copiedKey === 'audience' ? <Check className="h-3 w-3 text-[#22d36b]" /> : <Copy className="h-3 w-3" />}
            <span>{copiedKey === 'audience' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Wifi className="h-3.5 w-3.5 shrink-0 text-[#ffc93c]" />
            <span className="shrink-0 font-bold text-[#b3a8a9] uppercase">Operator (LAN):</span>
            <code className="truncate font-mono text-[#ffc93c] select-all">{operatorLanUrl}</code>
            {lanIps.length === 0 && (
              <span className="shrink-0 text-[10px] text-[#ff6b6b]">(IP LAN belum terbaca)</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleCopyUrl('operator', operatorLanUrl)}
            className="flex shrink-0 items-center gap-1 rounded border border-[#5a1d24] bg-[#22080c] px-2 py-0.5 text-[11px] font-bold text-[#f4eded] uppercase hover:border-[#e4000f]"
          >
            {copiedKey === 'operator' ? <Check className="h-3 w-3 text-[#22d36b]" /> : <Copy className="h-3 w-3" />}
            <span>{copiedKey === 'operator' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div
        className={
          isPage
            ? 'grid grid-cols-1 gap-6 p-6 lg:grid-cols-2'
            : 'flex-1 space-y-5 overflow-y-auto p-5'
        }
      >
          {/* Input Source Mode Switcher */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
              Audio Input Source
            </h3>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-1">
              <button
                type="button"
                onClick={() => handleModeSwitch('LIVE_MIC')}
                className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-bold uppercase transition ${
                  config.inputMode === 'LIVE_MIC'
                    ? 'bg-[var(--accent-green)] text-[#050811]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Live Audio (Mic)
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('SIMULATED')}
                className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-bold uppercase transition ${
                  config.inputMode === 'SIMULATED'
                    ? 'bg-[var(--accent-amber)] text-[#050811]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Simulation Mode
              </button>
            </div>
          </section>

          {/* Live Web Audio Device & Connection Controls */}
          {config.inputMode === 'LIVE_MIC' ? (
            <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-bold tracking-wider text-[var(--text-secondary)] uppercase">
                  <Mic className="h-4 w-4 text-[var(--accent-green)]" />
                  <span>Hardware Input</span>
                </span>
                <span className="font-mono text-[11px] font-bold text-[var(--text-muted)] uppercase">
                  Perm: {permissionStatus}
                </span>
              </div>

              <div className="flex gap-2">
                <select
                  id="device-select"
                  aria-label="Audio input device"
                  value={config.selectedDeviceId}
                  onChange={(e) => onUpdateConfig({ selectedDeviceId: e.target.value })}
                  className="min-h-[44px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
                >
                  <option value="">System Default Input</option>
                  {devices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onRefreshDevices}
                  aria-label="Refresh audio devices"
                  title="Scan Audio Devices"
                  className="flex min-h-[44px] w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {connectionStatus === 'CONNECTED' ? (
                  <button
                    type="button"
                    onClick={onDisconnectLiveAudio}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--accent-crimson)]/60 bg-[var(--accent-crimson-dim)] px-3 text-xs font-bold text-[var(--accent-crimson)] uppercase"
                  >
                    <MicOff className="h-4 w-4" />
                    <span>Disconnect</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onConnectLiveAudio}
                    disabled={connectionStatus === 'CONNECTING'}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--accent-green)] px-3 text-xs font-extrabold text-[#050811] uppercase disabled:opacity-50"
                  >
                    <Mic className="h-4 w-4" />
                    <span>
                      {connectionStatus === 'CONNECTING' ? 'Connecting...' : 'Start Monitoring'}
                    </span>
                  </button>
                )}

                {connectionStatus === 'SUSPENDED' ? (
                  <button
                    type="button"
                    onClick={onResumeAudioContext}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--accent-amber)] bg-[var(--accent-amber-dim)] px-3 text-xs font-bold text-[var(--accent-amber)] uppercase"
                  >
                    <span>Resume Audio</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onConnectLiveAudio}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 text-xs font-bold text-[var(--text-secondary)] uppercase hover:border-[var(--border-strong)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Reconnect</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onOpenHardwareTest}
                className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border px-3 text-xs font-bold uppercase ${
                  hardwareConfirmed
                    ? 'border-[var(--accent-green)]/60 bg-[var(--accent-green-dim)] text-[var(--accent-green)]'
                    : 'border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {hardwareConfirmed ? 'Hardware Validated (Open Test)' : 'Open Hardware Test Mode'}
                </span>
              </button>

              {audioError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[var(--accent-crimson)]/60 bg-[var(--accent-crimson-dim)] p-3 text-xs text-[var(--text-primary)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-crimson)]" />
                  <div>
                    <p className="font-bold text-[var(--accent-crimson)]">{audioError.code}</p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{audioError.message}</p>
                  </div>
                </div>
              )}
            </section>
          ) : (
            <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-[0.12em] text-[var(--text-secondary)] uppercase">
                  Simulation Behavior
                </span>
                <span className="rounded bg-[var(--accent-amber-dim)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent-amber)] uppercase">
                  Sim Mode
                </span>
              </div>
              <select
                id="sim-profile"
                aria-label="Simulation behavior profile"
                value={config.simulationProfile}
                onChange={(e) =>
                  onUpdateConfig({ simulationProfile: e.target.value as SimulationProfile })
                }
                className="min-h-[44px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
              >
                {SIM_PROFILES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>

              <div className="pt-1">
                <div className="mb-1.5 flex justify-between text-xs">
                  <label
                    htmlFor="sim-intensity-range"
                    className="font-semibold text-[var(--text-secondary)]"
                  >
                    Simulation Intensity
                  </label>
                  <span className="font-mono font-bold text-[var(--accent-amber)] tabular-nums">
                    {config.simulationIntensity.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="sim-intensity-range"
                  type="range"
                  min="0.3"
                  max="1.5"
                  step="0.05"
                  value={config.simulationIntensity}
                  onChange={(e) =>
                    onUpdateConfig({ simulationIntensity: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--accent-amber)]"
                />
              </div>
            </section>
          )}

          {/* Live Signal Preview */}
          <section className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-3.5">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="font-bold text-[var(--text-secondary)]">
                LIVE PREVIEW • GATE: {telemetry.gateOpen ? 'OPEN' : 'CLOSED'}
              </span>
              <span className="text-[var(--accent-cyan)]">
                {telemetry.rawDbfs.toFixed(1)} dBFS → {telemetry.currentIntensity.toFixed(1)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface-elevated)]">
              <div
                className="h-full bg-[var(--accent-cyan)] transition-[width] duration-75"
                style={{ width: `${telemetry.currentIntensity}%` }}
              />
            </div>
          </section>

          {/* Environment Presets */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                Environment Presets
              </h3>
              <span className="font-mono text-[11px] font-bold text-[var(--accent-cyan)] uppercase">
                {config.presetId}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['QUIET', 'NORMAL', 'NOISY'] as const).map((id) => {
                const preset = ENVIRONMENT_PRESETS[id];
                const active = config.presetId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onApplyPreset(id)}
                    title={preset.description}
                    className={`min-h-[40px] rounded-lg border px-2 py-1.5 text-xs font-bold uppercase transition ${
                      active
                        ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {id}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Signal & Gameplay Tuning */}
          <section className="space-y-4">
            <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
              Noise Gate, Sensitivity & Response
            </h3>

            {/* dBFS Scale Calibration (0% Floor & 100% Ceiling) */}
            <div className="space-y-3 rounded-lg border border-[#3a1418] bg-[#0c0204] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold tracking-wider text-[#ffc93c] uppercase">
                  Scale Calibration (dBFS)
                </span>
                <span className="font-mono text-[11px] text-[#d9cfcf] tabular-nums">
                  {telemetry.rawDbfs.toFixed(1)} dBFS → {Math.round(telemetry.currentIntensity)}%
                </span>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="min-dbfs-range" className="font-medium text-[var(--text-secondary)]">
                    Noise Floor (0% / Ignore below)
                  </label>
                  <span className="font-mono font-bold text-[#ffc93c] tabular-nums">
                    {config.minDbfs} dBFS
                  </span>
                </div>
                <input
                  id="min-dbfs-range"
                  type="range"
                  min="-80"
                  max="-20"
                  step="1"
                  value={config.minDbfs}
                  onChange={(e) => {
                    const nextMin = Number(e.target.value);
                    const nextMax = Math.max(config.maxDbfs, nextMin + 5);
                    onUpdateConfig({ minDbfs: nextMin, maxDbfs: Math.min(20, nextMax) });
                  }}
                  className="w-full accent-[#e4000f]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="max-dbfs-range" className="font-medium text-[var(--text-secondary)]">
                    Full Bottle (100% Peak at)
                  </label>
                  <span className="font-mono font-bold text-[#ffc93c] tabular-nums">
                    {config.maxDbfs > 0 ? `+${config.maxDbfs}` : config.maxDbfs} dBFS
                  </span>
                </div>
                <input
                  id="max-dbfs-range"
                  type="range"
                  min="-40"
                  max="20"
                  step="1"
                  value={config.maxDbfs}
                  onChange={(e) => {
                    const nextMax = Number(e.target.value);
                    const nextMin = Math.min(config.minDbfs, nextMax - 5);
                    onUpdateConfig({ minDbfs: Math.max(-80, nextMin), maxDbfs: nextMax });
                  }}
                  className="w-full accent-[#e4000f]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="curve-exp-range" className="font-medium text-[var(--text-secondary)]">
                    Difficulty Curve (Scream Headroom)
                  </label>
                  <span className="font-mono font-bold text-[#ffc93c] tabular-nums">
                    {config.curveExponent.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="curve-exp-range"
                  type="range"
                  min="1.0"
                  max="3.0"
                  step="0.1"
                  value={config.curveExponent}
                  onChange={(e) => onUpdateConfig({ curveExponent: Number(e.target.value) })}
                  className="w-full accent-[#e4000f]"
                />
              </div>

              <p className="text-[11px] text-[#b3a8a9]">
                Geser Full Bottle ke kanan (&gt; 0 dBFS) atau naikkan Difficulty Curve (&gt; 1.0x) jika teriakan terlalu mudah mencapai 100%.
              </p>
            </div>

            {/* Sensitivity + Quick Presets */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="sensitivity-range" className="font-medium text-[var(--text-secondary)]">
                  Sensitivity
                </label>
                <div className="flex items-center gap-1.5">
                  {SENSITIVITY_PRESETS.map((sp) => (
                    <button
                      key={sp.label}
                      type="button"
                      onClick={() => onUpdateConfig({ sensitivity: sp.value })}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        Math.abs(config.sensitivity - sp.value) < 0.01
                          ? 'bg-[var(--accent-cyan)] text-[#050811]'
                          : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                  <span className="ml-1 font-mono font-bold text-[var(--accent-cyan)] tabular-nums">
                    {config.sensitivity.toFixed(2)}x
                  </span>
                </div>
              </div>
              <input
                id="sensitivity-range"
                type="range"
                min="0.2"
                max="2.5"
                step="0.05"
                value={config.sensitivity}
                onChange={(e) => onUpdateConfig({ sensitivity: Number(e.target.value) })}
                className="w-full accent-[var(--accent-cyan)]"
              />
              <p className="text-[11px] text-[var(--text-muted)]">
                Scales gameplay score without altering raw dBFS measurements.
              </p>
            </div>

            {/* Noise Gate */}
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <label htmlFor="noise-gate-range" className="font-medium text-[var(--text-secondary)]">
                  Noise Gate Threshold
                </label>
                <span className="font-mono font-bold text-[var(--accent-cyan)] tabular-nums">
                  {config.noiseThreshold}
                </span>
              </div>
              <input
                id="noise-gate-range"
                type="range"
                min="0"
                max="30"
                step="1"
                value={config.noiseThreshold}
                onChange={(e) => onUpdateConfig({ noiseThreshold: Number(e.target.value) })}
                className="w-full accent-[var(--accent-cyan)]"
              />
              <p className="text-[11px] text-[var(--text-muted)]">
                Signals below threshold stay closed (2.5-unit hysteresis + 120ms hold).
              </p>
            </div>

            {/* Attack & Release */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="attack-range" className="font-medium text-[var(--text-secondary)]">
                    Attack
                  </label>
                  <span className="font-mono font-bold text-[var(--accent-cyan)]">
                    {config.attackResponse.toFixed(2)}
                  </span>
                </div>
                <input
                  id="attack-range"
                  type="range"
                  min="0.15"
                  max="0.9"
                  step="0.05"
                  value={config.attackResponse}
                  onChange={(e) => onUpdateConfig({ attackResponse: Number(e.target.value) })}
                  className="w-full accent-[var(--accent-cyan)]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <label htmlFor="release-range" className="font-medium text-[var(--text-secondary)]">
                    Release
                  </label>
                  <span className="font-mono font-bold text-[var(--accent-cyan)]">
                    {config.releaseResponse.toFixed(2)}
                  </span>
                </div>
                <input
                  id="release-range"
                  type="range"
                  min="0.04"
                  max="0.4"
                  step="0.02"
                  value={config.releaseResponse}
                  onChange={(e) => onUpdateConfig({ releaseResponse: Number(e.target.value) })}
                  className="w-full accent-[var(--accent-cyan)]"
                />
              </div>
            </div>

            {/* Peak Hold */}
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <label htmlFor="peak-hold-range" className="font-medium text-[var(--text-secondary)]">
                  Peak Hold Window
                </label>
                <span className="font-mono font-bold text-[var(--accent-cyan)] tabular-nums">
                  {config.peakHoldMs} ms
                </span>
              </div>
              <input
                id="peak-hold-range"
                type="range"
                min="0"
                max="3000"
                step="250"
                value={config.peakHoldMs}
                onChange={(e) => onUpdateConfig({ peakHoldMs: Number(e.target.value) })}
                className="w-full accent-[var(--accent-cyan)]"
              />
            </div>
          </section>

          {/* Guided Ambient Calibration */}
          <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                Guided Ambient Calibration
              </h3>
              <select
                aria-label="Calibration duration"
                value={config.calibrationDurationSec}
                onChange={(e) =>
                  onUpdateConfig({ calibrationDurationSec: Number(e.target.value) })
                }
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2 py-0.5 text-xs text-[var(--text-primary)]"
              >
                <option value={2}>2s</option>
                <option value={3}>3s</option>
                <option value={5}>5s</option>
              </select>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Keep mic in position while room is quiet to measure baseline noise.
            </p>

            <div className="flex gap-2.5">
              {config.inputMode === 'SIMULATED' && (
                <button
                  type="button"
                  onClick={onToggleTestTone}
                  className={`flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold uppercase transition ${
                    isTestToneActive
                      ? 'border-[var(--accent-green)] bg-[var(--accent-green-dim)] text-[var(--accent-green)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{isTestToneActive ? 'Stop Test' : 'Sim Test'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onRunCalibration}
                disabled={isCalibrating || (config.inputMode === 'LIVE_MIC' && connectionStatus !== 'CONNECTED')}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs font-bold text-[var(--text-secondary)] uppercase hover:border-[var(--border-strong)] disabled:opacity-40"
              >
                <Activity className="h-4 w-4 text-[var(--accent-cyan)]" />
                <span>
                  {isCalibrating
                    ? `Sampling (${config.calibrationDurationSec}s)...`
                    : calibrationResult
                      ? 'Recalibrate'
                      : 'Start Calibration'}
                </span>
              </button>
            </div>

            {calibrationResult && (
              <div
                className={`space-y-2 rounded-lg border p-3 text-xs ${
                  calibrationResult.quality === 'UNSTABLE'
                    ? 'border-[var(--accent-amber)]/60 bg-[var(--accent-amber-dim)] text-[var(--accent-amber)]'
                    : 'border-[var(--accent-green)]/40 bg-[var(--accent-green-dim)] text-[var(--accent-green)]'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5">
                    {calibrationResult.quality === 'UNSTABLE' ? (
                      <AlertTriangle className="h-4 w-4" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Quality: {calibrationResult.quality}
                  </span>
                  <span>Med: {calibrationResult.ambientMedian}</span>
                </div>
                <div className="flex justify-between font-mono text-[11px] opacity-90">
                  <span>Avg: {calibrationResult.ambientAvg}</span>
                  <span>Var: {calibrationResult.noiseVariation}</span>
                  <span>{calibrationResult.ambientBaselineDbfs} dBFS</span>
                </div>
                {calibrationResult.quality === 'UNSTABLE' && (
                  <p className="text-[11px]">
                    Warning: ambient noise is unstable; consider a higher Noise Gate.
                  </p>
                )}
                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold">
                    Recommended Gate: {calibrationResult.suggestedThreshold}
                  </span>
                  <button
                    type="button"
                    onClick={onApplyCalibration}
                    className="rounded bg-white/15 px-2.5 py-1 font-bold underline"
                  >
                    Save Calibration
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Logo Horizontal Squeeze (Mepet X) */}
          <section className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                Kompresi Logo (Mepet X)
              </h3>
              <span className="font-mono text-xs font-bold text-[var(--accent-cyan)] tabular-nums">
                {config.stageSqueezeX === 0
                  ? 'Asli (1:1)'
                  : `-${config.stageSqueezeX}% (X: ${(1 - config.stageSqueezeX / 100).toFixed(2)})`}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[
                { value: 0, label: 'Asli' },
                { value: 10, label: '-10%' },
                { value: 15, label: '-15%' },
                { value: 20, label: '-20%' },
              ].map((opt) => {
                const active = config.stageSqueezeX === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateConfig({ stageSqueezeX: opt.value })}
                    className={`min-h-[36px] rounded-lg border px-2 text-xs font-bold uppercase transition ${
                      active
                        ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <label htmlFor="stage-squeeze-x-range" className="text-[var(--text-secondary)]">
                  Atur halus lebar logo (hanya logo kiri &amp; kanan)
                </label>
                <span className="font-mono text-[var(--text-muted)] tabular-nums">
                  {config.stageSqueezeX}%
                </span>
              </div>
              <input
                id="stage-squeeze-x-range"
                type="range"
                min={0}
                max={35}
                step={1}
                value={config.stageSqueezeX}
                onChange={(e) => onUpdateConfig({ stageSqueezeX: Number(e.target.value) })}
                className="w-full accent-[var(--accent-cyan)]"
              />
            </div>
          </section>

          {/* Session Control & Timing */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                Session Control & Timing
              </h3>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)] uppercase hover:border-[var(--border-strong)]"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
                <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {sessionState === 'RESULT' ? (
                <button
                  type="button"
                  onClick={onReplaySession}
                  disabled={!isAudioReady}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--accent-cyan)] px-4 text-sm font-extrabold tracking-wider text-[#050811] uppercase disabled:opacity-40"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Replay</span>
                </button>
              ) : canCancel ? (
                <button
                  type="button"
                  onClick={onCancelSession}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[var(--accent-crimson)] bg-[var(--accent-crimson-dim)] px-4 text-sm font-extrabold tracking-wider text-[var(--accent-crimson)] uppercase"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>{sessionState === 'COUNTDOWN' ? 'Cancel' : 'Stop'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartSession}
                  disabled={!canStart}
                  className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--accent-cyan)] px-4 text-sm font-extrabold tracking-wider text-[#050811] uppercase disabled:opacity-40"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleReset}
                disabled={sessionState === 'IDLE'}
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-bold tracking-wider uppercase disabled:opacity-40 ${
                  confirmReset
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-dim)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                <span>{confirmReset ? 'Confirm?' : 'Reset'}</span>
              </button>
            </div>

            {sessionState === 'IDLE' && isAudioReady && (
              <button
                type="button"
                onClick={onPrepareSession}
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] px-3 text-xs font-bold tracking-wider text-[var(--accent-cyan)] uppercase hover:border-[var(--border-strong)]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Arm Stage (Set Ready)</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label
                  htmlFor="countdown-select"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Countdown
                </label>
                <select
                  id="countdown-select"
                  value={config.countdownDurationSec}
                  onChange={(e) =>
                    onUpdateConfig({ countdownDurationSec: Number(e.target.value) })
                  }
                  className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value={3}>3 seconds</option>
                  <option value={5}>5 seconds</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="duration-select"
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Scream Duration
                </label>
                <select
                  id="duration-select"
                  value={config.sessionDurationSec}
                  onChange={(e) =>
                    onUpdateConfig({ sessionDurationSec: Number(e.target.value) })
                  }
                  className="min-h-[42px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 text-sm text-[var(--text-primary)]"
                >
                  <option value={5}>5 seconds</option>
                  <option value={10}>10 seconds</option>
                  <option value={15}>15 seconds</option>
                  <option value={20}>20 seconds</option>
                </select>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="space-y-2 border-t border-[var(--border-subtle)] px-6 py-4">
          <button
            type="button"
            onClick={onOpenSystemHealth}
            className="min-h-[42px] w-full rounded-xl border border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan-dim)] text-xs font-bold tracking-wider text-[var(--accent-cyan)] uppercase hover:brightness-110"
          >
            System Health & Readiness
          </button>
          <button
            type="button"
            onClick={onResetConfig}
            className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-xs font-bold tracking-wider text-[var(--text-secondary)] uppercase hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            Reset to Recommended Settings
          </button>
        </div>
      </aside>
  );

  if (isPage) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      {content}
    </div>
  );
}
