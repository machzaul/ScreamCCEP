import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorBoundary } from '../app/ErrorBoundary';
import { SystemHealthPanel } from '../components/operator/SystemHealthPanel';
import { SessionController } from '../features/scream-session/SessionController';

describe('Iteration 7 — Reliability & Error Recovery', () => {
  it('freezeOnDisconnect preserves achieved peak into RESULT when recording', () => {
    const ctrl = new SessionController();
    ctrl.configure(3, 10);
    ctrl.start(0);
    ctrl.tick(3000);
    ctrl.ingestSample(84.6);

    ctrl.freezeOnDisconnect();
    const snap = ctrl.getSnapshot(4000);
    expect(snap.state).toBe('RESULT');
    expect(snap.result?.finalPeak).toBe(84.6);
  });

  it('freezeOnDisconnect returns safely to IDLE if no signal was recorded', () => {
    const ctrl = new SessionController();
    ctrl.configure(3, 10);
    ctrl.start(0);
    ctrl.freezeOnDisconnect();
    expect(ctrl.getSnapshot(1000).state).toBe('IDLE');
  });

  it('ErrorBoundary catches render failures and shows recovery UI', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Bomb = () => {
      throw new Error('Simulated startup crash');
    };

    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>
    );

    expect(screen.getByText(/application recovery required/i)).toBeInTheDocument();
    expect(screen.getByText(/simulated startup crash/i)).toBeInTheDocument();
    spy.mockRestore();
  });

  it('SystemHealthPanel shows ERROR when live audio is disconnected and READY when simulated + offline cached', () => {
    const { rerender } = render(
      <SystemHealthPanel
        isOpen={true}
        inputMode="LIVE_MIC"
        selectedDeviceId=""
        devices={[]}
        connectionStatus="DISCONNECTED"
        sessionState="IDLE"
        offlineState={{ cacheStatus: 'READY', isOnline: false, errorMessage: null }}
        audioDiagnostics={{ processingMode: 'NONE', contextState: 'uninitialized' }}
        audioError={{ code: 'DEVICE_DISCONNECTED', message: 'USB unplugged' }}
        hardwareConfirmed={false}
        calibrationResult={null}
        isFullscreen={false}
        warningOverride={false}
        onClose={() => {}}
        onReconnect={() => {}}
        onResumeAudio={() => {}}
        onToggleOverride={() => {}}
      />
    );

    expect(screen.getByText('ERROR')).toBeInTheDocument();
    expect(screen.getByText(/offline mode active/i)).toBeInTheDocument();

    const onOverride = vi.fn();
    rerender(
      <SystemHealthPanel
        isOpen={true}
        inputMode="SIMULATED"
        selectedDeviceId=""
        devices={[]}
        connectionStatus="SIMULATED"
        sessionState="IDLE"
        offlineState={{ cacheStatus: 'READY', isOnline: false, errorMessage: null }}
        audioDiagnostics={{ processingMode: 'NONE', contextState: 'uninitialized' }}
        audioError={null}
        hardwareConfirmed={false}
        calibrationResult={null}
        isFullscreen={false}
        warningOverride={false}
        onClose={() => {}}
        onReconnect={() => {}}
        onResumeAudio={() => {}}
        onToggleOverride={onOverride}
      />
    );

    expect(screen.getByText('WARNING')).toBeInTheDocument();
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(onOverride).toHaveBeenCalledWith(true);
  });
});
