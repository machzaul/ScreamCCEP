import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  RefreshCw,
  ShieldCheck,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type { CircularBuffer } from '../../features/visualization/CircularBuffer';
import type {
  AudioConnectionStatus,
  AudioDeviceInfo,
  HardwareCheckStep,
  InputMode,
  PermissionStatus,
  TelemetrySnapshot,
  ValidationStepStatus,
} from '../../types/scream';
import { LiveGraph } from '../audience/LiveGraph';

interface HardwareTestPanelProps {
  isOpen: boolean;
  inputMode: InputMode;
  selectedDeviceId: string;
  devices: AudioDeviceInfo[];
  connectionStatus: AudioConnectionStatus;
  permissionStatus: PermissionStatus;
  telemetry: TelemetrySnapshot;
  bufferRef: React.RefObject<CircularBuffer>;
  noiseThreshold: number;
  steps: HardwareCheckStep[];
  hardwareConfirmed: boolean;
  onClose: () => void;
  onSelectDevice: (deviceId: string) => void;
  onRefreshDevices: () => void;
  onConnect: () => void;
  onDisconnect: () => void;
  onSetStepStatus: (id: string, status: ValidationStepStatus) => void;
  onResetSteps: () => void;
  onConfirmHardware: () => void;
}

export function HardwareTestPanel({
  isOpen,
  inputMode,
  selectedDeviceId,
  devices,
  connectionStatus,
  permissionStatus,
  telemetry,
  bufferRef,
  noiseThreshold,
  steps,
  hardwareConfirmed,
  onClose,
  onSelectDevice,
  onRefreshDevices,
  onConnect,
  onDisconnect,
  onSetStepStatus,
  onResetSteps,
  onConfirmHardware,
}: HardwareTestPanelProps) {
  if (!isOpen) return null;

  const allPassed = steps.every((s) => s.status === 'PASS');
  const isConnected = connectionStatus === 'CONNECTED';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Hardware Test Mode"
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-[var(--accent-cyan)]" />
            <div>
              <h2 className="text-lg font-extrabold tracking-wider text-[var(--text-primary)] uppercase">
                Hardware Test & Channel Isolation Mode
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Mode: {inputMode} • Status: {connectionStatus} • Permission: {permissionStatus}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hardware test mode"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-2">
          {/* Left: Device, Live Diagnostics & Graph */}
          <div className="flex flex-col gap-4">
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-4">
              <label
                htmlFor="hw-device-select"
                className="block text-xs font-bold tracking-wider text-[var(--text-secondary)] uppercase"
              >
                Audio Input Device
              </label>
              <div className="flex gap-2">
                <select
                  id="hw-device-select"
                  value={selectedDeviceId}
                  onChange={(e) => onSelectDevice(e.target.value)}
                  className="min-h-[42px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 text-sm text-[var(--text-primary)]"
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
                  aria-label="Refresh hardware devices"
                  className="flex min-h-[42px] w-11 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>

              <div className="flex gap-2">
                {isConnected ? (
                  <button
                    type="button"
                    onClick={onDisconnect}
                    className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--accent-crimson)]/60 bg-[var(--accent-crimson-dim)] text-xs font-bold text-[var(--accent-crimson)] uppercase"
                  >
                    <MicOff className="h-4 w-4" />
                    <span>Stop Monitoring</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onConnect}
                    className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--accent-green)] text-xs font-extrabold text-[#050811] uppercase"
                  >
                    <Mic className="h-4 w-4" />
                    <span>Start Monitoring</span>
                  </button>
                )}
              </div>
            </div>

            {/* Raw Diagnostics Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-3">
                <span className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Raw RMS
                </span>
                <p className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
                  {telemetry.rawRms.toFixed(4)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-3">
                <span className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Raw Peak
                </span>
                <p className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
                  {telemetry.rawPeak.toFixed(4)}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-3">
                <span className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Rel. dBFS
                </span>
                <p className="mt-1 font-mono text-xl font-bold text-[var(--accent-cyan)] tabular-nums">
                  {telemetry.rawDbfs.toFixed(1)}
                </p>
              </div>
            </div>

            {/* Signal Status Indicators */}
            <div className="flex flex-wrap gap-2">
              <span
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase ${
                  telemetry.signalDetected
                    ? 'border-[var(--accent-green)]/50 bg-[var(--accent-green-dim)] text-[var(--accent-green)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-stage)] text-[var(--text-muted)]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {telemetry.signalDetected ? 'Signal Detected' : 'No Active Signal'}
              </span>

              {telemetry.isSilent && isConnected && (
                <span className="flex items-center gap-1.5 rounded-full border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-dim)] px-3 py-1 text-xs font-bold text-[var(--accent-amber)] uppercase">
                  <VolumeX className="h-3.5 w-3.5" />
                  Input Silence Warning
                </span>
              )}

              {telemetry.isClipping && (
                <span className="flex items-center gap-1.5 rounded-full border border-[var(--accent-crimson)] bg-[var(--accent-crimson-dim)] px-3 py-1 text-xs font-bold text-[var(--accent-crimson)] uppercase">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Clipping Detected
                </span>
              )}
            </div>

            {/* Live Signal Graph */}
            <div className="h-52">
              <LiveGraph
                bufferRef={bufferRef}
                sessionPeak={telemetry.sessionPeak}
                noiseThreshold={noiseThreshold}
                isRecording={isConnected}
              />
            </div>
          </div>

          {/* Right: Channel Isolation Checklist */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-[0.14em] text-[var(--text-secondary)] uppercase">
                  Channel Isolation & Signal Checklist
                </h3>
                <button
                  type="button"
                  onClick={onResetSteps}
                  className="text-xs font-semibold text-[var(--text-muted)] underline hover:text-[var(--text-primary)]"
                >
                  Reset Checks
                </button>
              </div>

              <div className="space-y-2.5">
                {steps.map((step, index) => (
                  <div
                    key={step.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {index + 1}. {step.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{step.expected}</p>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSetStepStatus(step.id, 'PASS')}
                          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold uppercase ${
                            step.status === 'PASS'
                              ? 'border-[var(--accent-green)] bg-[var(--accent-green)] text-[#050811]'
                              : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pass
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetStepStatus(step.id, 'FAIL')}
                          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold uppercase ${
                            step.status === 'FAIL'
                              ? 'border-[var(--accent-crimson)] bg-[var(--accent-crimson)] text-white'
                              : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Fail
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
              {hardwareConfirmed ? (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-[var(--accent-green)] bg-[var(--accent-green-dim)] py-3 text-sm font-extrabold text-[var(--accent-green)] uppercase">
                  <ShieldCheck className="h-5 w-5" />
                  <span>Hardware Validated for Production</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onConfirmHardware}
                  disabled={!allPassed || !isConnected}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-cyan)] px-4 py-3 text-sm font-black tracking-wider text-[#050811] uppercase disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ShieldCheck className="h-5 w-5" />
                  <span>Confirm Hardware Ready</span>
                </button>
              )}
              <p className="text-center text-[11px] text-[var(--text-muted)]">
                Requires active Live Audio monitoring and all 5 isolation checks marked PASS.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
