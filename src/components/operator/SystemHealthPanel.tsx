import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import type { WebAudioError } from '../../features/audio-engine/WebAudioProvider';
import type { OfflineState } from '../../services/offline/serviceWorkerManager';
import type {
  AudioConnectionStatus,
  AudioDeviceInfo,
  CalibrationResult,
  InputMode,
  SessionState,
} from '../../types/scream';

export type HealthLevel = 'READY' | 'WARNING' | 'ERROR' | 'RECOVERING';

interface SystemHealthPanelProps {
  isOpen: boolean;
  inputMode: InputMode;
  selectedDeviceId: string;
  devices: AudioDeviceInfo[];
  connectionStatus: AudioConnectionStatus;
  sessionState: SessionState;
  offlineState: OfflineState;
  audioDiagnostics: {
    processingMode: 'WORKLET' | 'ANALYSER' | 'NONE';
    contextState: AudioContextState | 'uninitialized';
  };
  audioError: WebAudioError | null;
  hardwareConfirmed: boolean;
  calibrationResult: CalibrationResult | null;
  isFullscreen: boolean;
  warningOverride: boolean;
  onClose: () => void;
  onReconnect: () => void;
  onResumeAudio: () => void;
  onToggleOverride: (val: boolean) => void;
}

export function SystemHealthPanel({
  isOpen,
  inputMode,
  selectedDeviceId,
  devices,
  connectionStatus,
  sessionState,
  offlineState,
  audioDiagnostics,
  audioError,
  hardwareConfirmed,
  calibrationResult,
  isFullscreen,
  warningOverride,
  onClose,
  onReconnect,
  onResumeAudio,
  onToggleOverride,
}: SystemHealthPanelProps) {
  if (!isOpen) return null;

  const selectedDeviceLabel =
    devices.find((d) => d.deviceId === selectedDeviceId)?.label ||
    (selectedDeviceId ? selectedDeviceId : 'System Default Input');

  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1920;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 1080;
  const resolutionValid = viewportWidth >= 1280 && viewportHeight >= 720;
  const fullscreenAvailable =
    typeof document !== 'undefined' ? Boolean(document.fullscreenEnabled) : false;

  const criticalAudioOk = inputMode === 'SIMULATED' || connectionStatus === 'CONNECTED';
  const criticalHardwareOk = inputMode === 'SIMULATED' || hardwareConfirmed;
  const criticalAppOk = offlineState.cacheStatus !== 'ERROR';

  const hasCriticalFailure = !criticalAudioOk || !criticalHardwareOk || !criticalAppOk;

  const hasNonCriticalWarning =
    offlineState.cacheStatus !== 'READY' ||
    calibrationResult === null ||
    !resolutionValid ||
    !isFullscreen;

  let overallHealth: HealthLevel = 'READY';
  if (connectionStatus === 'CONNECTING') {
    overallHealth = 'RECOVERING';
  } else if (hasCriticalFailure || audioError !== null) {
    overallHealth = 'ERROR';
  } else if (hasNonCriticalWarning) {
    overallHealth = 'WARNING';
  }

  const healthBadgeClass =
    overallHealth === 'READY'
      ? 'border-[var(--accent-green)] bg-[var(--accent-green-dim)] text-[var(--accent-green)]'
      : overallHealth === 'WARNING'
        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-dim)] text-[var(--accent-amber)]'
        : overallHealth === 'RECOVERING'
          ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-dim)] text-[var(--accent-cyan)]'
          : 'border-[var(--accent-crimson)] bg-[var(--accent-crimson-dim)] text-[var(--accent-crimson)]';

  const checks = [
    { label: 'Application Loaded', ok: true, critical: true, detail: 'UI & State Machine Active' },
    {
      label: 'Offline Assets Ready',
      ok: offlineState.cacheStatus === 'READY',
      critical: false,
      detail: `SW: ${offlineState.cacheStatus} • Net: ${offlineState.isOnline ? 'Online' : 'Offline'}`,
    },
    {
      label: 'Audio Source Connected',
      ok: criticalAudioOk,
      critical: true,
      detail: inputMode === 'SIMULATED' ? 'Simulation Mode Active' : `Live Status: ${connectionStatus}`,
    },
    {
      label: 'Hardware Isolation Test',
      ok: criticalHardwareOk,
      critical: true,
      detail: inputMode === 'SIMULATED' ? 'N/A in Simulation' : hardwareConfirmed ? 'Confirmed' : 'Pending Verification',
    },
    {
      label: 'Ambient Calibration',
      ok: calibrationResult !== null,
      critical: false,
      detail: calibrationResult ? `Quality: ${calibrationResult.quality}` : 'Using Preset Defaults',
    },
    {
      label: 'Display Resolution (>= 1280×720)',
      ok: resolutionValid,
      critical: false,
      detail: `${viewportWidth} × ${viewportHeight}`,
    },
    {
      label: 'Fullscreen Available',
      ok: fullscreenAvailable && isFullscreen,
      critical: false,
      detail: isFullscreen ? 'Fullscreen Active' : fullscreenAvailable ? 'Available (Press F)' : 'Blocked',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="System Health & Production Readiness"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-3">
            <Cpu className="h-6 w-6 text-[var(--accent-cyan)]" />
            <div>
              <h2 className="text-lg font-extrabold tracking-wider text-[var(--text-primary)] uppercase">
                System Health & Production Readiness
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Offline, Audio Pipeline & Event Safety Diagnostics
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-extrabold tracking-wider uppercase ${healthBadgeClass}`}
            >
              {overallHealth}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close system health panel"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-2">
          {/* Left: System Telemetry */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
              Runtime & Audio Diagnostics
            </h3>
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-4 text-xs">
              <Row label="Application Status" value="RUNNING" />
              <Row
                label="Offline Cache (SW)"
                value={`${offlineState.cacheStatus} (${offlineState.isOnline ? 'Online' : 'Offline'})`}
              />
              <Row label="Provider Mode" value={inputMode} />
              <Row label="Audio Input Status" value={connectionStatus} />
              <Row label="Selected Device" value={selectedDeviceLabel} />
              <Row label="Audio Processing" value={audioDiagnostics.processingMode} />
              <Row label="AudioContext State" value={audioDiagnostics.contextState} />
              <Row label="Game Session State" value={sessionState} />
              <Row label="Fullscreen Status" value={isFullscreen ? 'ACTIVE' : 'WINDOWED'} />
            </div>

            {/* Last Error & Recovery */}
            {(audioError || offlineState.errorMessage) && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-[var(--accent-crimson)]/60 bg-[var(--accent-crimson-dim)] p-4 text-xs"
              >
                <div className="flex items-center gap-2 font-bold text-[var(--accent-crimson)]">
                  <ShieldAlert className="h-4 w-4" />
                  <span>{audioError ? audioError.code : 'SERVICE_WORKER_ERROR'}</span>
                </div>
                <p className="text-[var(--text-secondary)]">
                  {audioError?.message ?? offlineState.errorMessage}
                </p>
                <div className="flex gap-2 pt-1">
                  {connectionStatus === 'SUSPENDED' ? (
                    <button
                      type="button"
                      onClick={onResumeAudio}
                      className="rounded-lg bg-[var(--accent-amber)] px-3 py-1.5 font-bold text-[#050811] uppercase"
                    >
                      Resume AudioContext
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onReconnect}
                      className="flex items-center gap-1.5 rounded-lg bg-[var(--accent-cyan)] px-3 py-1.5 font-bold text-[#050811] uppercase"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Reconnect Audio</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {!offlineState.isOnline && (
              <div className="flex items-center gap-2 rounded-xl border border-[var(--accent-cyan)]/40 bg-[var(--accent-cyan-dim)] p-3 text-xs font-semibold text-[var(--accent-cyan)]">
                <WifiOff className="h-4 w-4" />
                <span>Offline Mode Active — Running 100% locally.</span>
              </div>
            )}
          </div>

          {/* Right: Production Readiness Checklist */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
                  Event Readiness Checklist
                </h3>
                <HardDrive className="h-4 w-4 text-[var(--accent-cyan)]" />
              </div>

              {checks.map((c) => (
                <div
                  key={c.label}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-[var(--text-primary)]">{c.label}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{c.detail}</p>
                  </div>
                  {c.ok ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--accent-green)]" />
                  ) : c.critical ? (
                    <XCircle className="h-5 w-5 shrink-0 text-[var(--accent-crimson)]" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--accent-amber)]" />
                  )}
                </div>
              ))}
            </div>

            {/* Safety Gate & Non-Critical Override */}
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
              {hasCriticalFailure ? (
                <p className="font-semibold text-[var(--accent-crimson)]">
                  Critical check failed: resolve audio connection/hardware verification before starting.
                </p>
              ) : hasNonCriticalWarning ? (
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-dim)] p-2.5 text-[var(--accent-amber)]">
                  <span className="font-bold">Override Non-Critical Warnings</span>
                  <input
                    type="checkbox"
                    checked={warningOverride}
                    onChange={(e) => onToggleOverride(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-amber)]"
                  />
                </label>
              ) : (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-[var(--accent-green)] bg-[var(--accent-green-dim)] py-2 font-bold text-[var(--accent-green)] uppercase">
                  <ShieldCheck className="h-4 w-4" />
                  <span>All Systems Ready for Event</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)]/50 pb-1.5 last:border-b-0 last:pb-0">
      <span className="text-[var(--text-muted)]">{label}</span>
      <span className="max-w-[60%] truncate font-mono font-bold text-[var(--text-primary)]">
        {value}
      </span>
    </div>
  );
}
