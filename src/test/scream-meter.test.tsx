import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CircularBuffer } from '../features/visualization/CircularBuffer';
import { SessionController } from '../features/scream-session/SessionController';
import { SimulatedAudioSource } from '../features/audio-engine/SimulatedAudioSource';
import { loadOperatorConfig, saveOperatorConfig } from '../services/storage/settingsStorage';
import { HardwareTestPanel } from '../components/operator/HardwareTestPanel';
import { App } from '../App';

describe('CircularBuffer', () => {
  it('maintains bounded capacity and chronological order', () => {
    const buf = new CircularBuffer(4);
    [10, 20, 30, 40, 50, 60].forEach((v) => buf.push(v));
    expect(buf.length).toBe(4);
    const out = new Float32Array(4);
    const copied = buf.copyTo(out);
    expect(copied).toBe(4);
    expect(Array.from(out)).toEqual([30, 40, 50, 60]);
  });
});

describe('SessionController (6-State Machine)', () => {
  it('follows deterministic IDLE -> READY -> COUNTDOWN -> RUNNING -> FINISHING -> RESULT transitions', () => {
    const ctrl = new SessionController();
    ctrl.configure(3, 10);
    expect(ctrl.getSnapshot(0).state).toBe('IDLE');

    // Invalid actions in IDLE
    expect(ctrl.cancelCountdown()).toBe(false);
    expect(ctrl.stopRunning()).toBe(false);
    expect(ctrl.replay(100)).toBe(false);

    // IDLE -> READY
    expect(ctrl.prepare()).toBe(true);
    expect(ctrl.getSnapshot(100).state).toBe('READY');

    // READY -> COUNTDOWN
    expect(ctrl.start(1000)).toBe(true);
    expect(ctrl.getSnapshot(1000).state).toBe('COUNTDOWN');
    expect(ctrl.getSnapshot(1500).countdownLabel).toBe('3');
    expect(ctrl.getSnapshot(3700).countdownLabel).toBe('GO!');

    // COUNTDOWN -> RUNNING
    expect(ctrl.tick(4000)).toBe(true);
    expect(ctrl.getSnapshot(4000).state).toBe('RUNNING');

    // Ingest peak sample and quiet sample; peak must be preserved
    ctrl.ingestSample(92.4);
    ctrl.ingestSample(14.0);
    expect(ctrl.getSnapshot(6000).sessionPeak).toBe(92.4);

    // RUNNING -> FINISHING
    expect(ctrl.tick(14000)).toBe(true);
    expect(ctrl.getSnapshot(14000).state).toBe('FINISHING');

    // Samples during FINISHING must be ignored
    ctrl.ingestSample(99.9);
    expect(ctrl.getSnapshot(14200).sessionPeak).toBe(92.4);

    // FINISHING -> RESULT
    expect(ctrl.tick(14600)).toBe(true);
    const resultSnap = ctrl.getSnapshot(14600);
    expect(resultSnap.state).toBe('RESULT');
    expect(resultSnap.result?.finalPeak).toBe(92.4);

    // RESULT -> COUNTDOWN via replay
    expect(ctrl.replay(15000)).toBe(true);
    expect(ctrl.getSnapshot(15000).state).toBe('COUNTDOWN');
    expect(ctrl.getSnapshot(15000).sessionPeak).toBe(0);

    // Reset returns to IDLE
    ctrl.reset();
    expect(ctrl.getSnapshot(16000).state).toBe('IDLE');
  });

  it('supports cancelCountdown and stopRunning returning to READY', () => {
    const ctrl = new SessionController();
    ctrl.configure(3, 5);
    ctrl.start(0);
    expect(ctrl.cancelCountdown()).toBe(true);
    expect(ctrl.getSnapshot(500).state).toBe('READY');

    ctrl.start(1000);
    ctrl.tick(4000);
    expect(ctrl.getSnapshot(4000).state).toBe('RUNNING');
    ctrl.ingestSample(80);
    expect(ctrl.stopRunning()).toBe(true);
    expect(ctrl.getSnapshot(4500).state).toBe('READY');
    expect(ctrl.getSnapshot(4500).sessionPeak).toBe(0);
  });
});

describe('SimulatedAudioSource (AudioInputProvider)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('respects noise threshold, sensitivity, simulationIntensity, and clipping', () => {
    const sim = new SimulatedAudioSource();
    expect(sim.isSimulated).toBe(true);

    const gated = sim.sample({
      elapsedSessionSec: 0,
      sessionDurationSec: 10,
      isRecording: false,
      profile: 'AMBIENT_ONLY',
      sensitivity: 1.0,
      noiseThreshold: 20,
      simulationIntensity: 1.0,
      nowMs: 1000,
    });
    expect(gated.intensity).toBe(0);

    const loud = sim.sample({
      elapsedSessionSec: 3,
      sessionDurationSec: 10,
      isRecording: true,
      profile: 'REALISTIC_SCREAM',
      sensitivity: 1.0,
      noiseThreshold: 5,
      simulationIntensity: 1.2,
      nowMs: 4000,
    });
    expect(loud.intensity).toBeGreaterThan(20);

    const clipped = sim.sample({
      elapsedSessionSec: 2,
      sessionDurationSec: 10,
      isRecording: true,
      profile: 'CLIPPING_TEST',
      sensitivity: 1.5,
      noiseThreshold: 0,
      simulationIntensity: 1.0,
      nowMs: 5000,
    });
    expect(clipped.isClipping).toBe(true);
  });
});

describe('Operator Settings Storage', () => {
  it('persists and clamps operator configuration safely', () => {
    window.localStorage.clear();
    const initial = loadOperatorConfig();
    expect(initial.sessionDurationSec).toBe(10);

    saveOperatorConfig({ ...initial, sensitivity: 1.5, sessionDurationSec: 15 });
    const reloaded = loadOperatorConfig();
    expect(reloaded.sensitivity).toBe(1.5);
    expect(reloaded.sessionDurationSec).toBe(15);
  });
});

describe('App UI (Audience & Operator)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      }
    );
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  });

  it('renders audience display and updates operator settings including horizontal squeeze', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /hero power/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /open operator controls/i }));
    expect(screen.getByRole('dialog', { name: /operator control panel/i })).toBeInTheDocument();

    const simSlider = screen.getByLabelText(/simulation intensity/i) as HTMLInputElement;
    fireEvent.change(simSlider, { target: { value: '1.3' } });
    expect(simSlider.value).toBe('1.3');

    fireEvent.click(screen.getByRole('button', { name: '-15%' }));
    const squeezeSlider = screen.getByLabelText(/atur halus lebar logo/i) as HTMLInputElement;
    expect(squeezeSlider.value).toBe('15');
  });

  it('renders HardwareTestPanel with diagnostics and disables confirmation until all checks pass', () => {
    const bufferRef = { current: new CircularBuffer(120) };
    render(
      <HardwareTestPanel
        isOpen={true}
        inputMode="LIVE_MIC"
        selectedDeviceId=""
        devices={[{ deviceId: 'usb-1', label: 'USB Audio CODEC', groupId: 'g1' }]}
        connectionStatus="CONNECTED"
        permissionStatus="granted"
        telemetry={{
          currentIntensity: 0,
          sessionPeak: 0,
          rawRms: 0.0001,
          rawPeak: 0.0002,
          rawDbfs: -80,
          gatedIntensity: 0,
          smoothedIntensity: 0,
          gateOpen: false,
          isClipping: false,
          isSilent: true,
          signalDetected: false,
          tier: 'LOW',
        }}
        bufferRef={bufferRef}
        noiseThreshold={6}
        steps={[
          { id: 's1', title: 'Engagement Mic Active', expected: 'Responds', status: 'PASS' },
          { id: 's2', title: 'MC Mic Isolated', expected: 'No bleed', status: 'PENDING' },
        ]}
        hardwareConfirmed={false}
        onClose={() => {}}
        onSelectDevice={() => {}}
        onRefreshDevices={() => {}}
        onConnect={() => {}}
        onDisconnect={() => {}}
        onSetStepStatus={() => {}}
        onResetSteps={() => {}}
        onConfirmHardware={() => {}}
      />
    );

    expect(screen.getByRole('dialog', { name: /hardware test mode/i })).toBeInTheDocument();
    expect(screen.getByText(/input silence warning/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm hardware ready/i })).toBeDisabled();
  });
});
