import { useCallback, useEffect, useRef, useState } from 'react';
import { AudienceLayout } from './components/audience/AudienceLayout';
import { CountdownOverlay } from './components/audience/CountdownOverlay';
import { HeroBottle } from './components/audience/HeroBottle';
import { HeroFxCanvas } from './components/audience/HeroFxCanvas';
import { IntensityDisplay } from './components/audience/IntensityDisplay';
import { ResultScreen } from './components/audience/ResultScreen';
import { ScreamHeader } from './components/audience/ScreamHeader';
import { HardwareTestPanel } from './components/operator/HardwareTestPanel';
import { OperatorPage } from './components/operator/OperatorPage';
import { OperatorPanel } from './components/operator/OperatorPanel';
import { SystemHealthPanel } from './components/operator/SystemHealthPanel';
import { useScreamApp } from './hooks/useScreamApp';
import {
  createTabSyncChannel,
  type SyncedAudienceState,
  type SyncToAudienceMessage,
  type SyncToOperatorMessage,
} from './services/sync/tabSync';

function isOperatorViewRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('view') === 'operator' || window.location.pathname === '/operator';
}

export function App() {
  if (isOperatorViewRoute()) {
    return <OperatorPage />;
  }
  return <AudienceStageApp />;
}

function AudienceStageApp() {
  const {
    config,
    updateConfig,
    resetConfig,
    applyPreset,
    applyCalibration,
    connectionStatus,
    permissionStatus,
    devices,
    audioError,
    isAudioReady,
    calibrationResult,
    isCalibrating,
    isTestToneActive,
    hardwareSteps,
    hardwareConfirmed,
    warningOverride,
    setWarningOverride,
    offlineState,
    audioDiagnostics,
    session,
    telemetry,
    bufferRef,
    refreshDevices,
    connectLiveAudio,
    disconnectLiveAudio,
    resumeAudioContext,
    prepareSession,
    startSession,
    cancelCountdown,
    stopRunning,
    replaySession,
    resetSession,
    toggleTestTone,
    runCalibration,
    setHardwareStepStatus,
    resetHardwareSteps,
    confirmHardwareReady,
  } = useScreamApp();

  const [isOperatorOpen, setIsOperatorOpen] = useState(false);
  const [isHardwareTestOpen, setIsHardwareTestOpen] = useState(false);
  const [isSystemHealthOpen, setIsSystemHealthOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [capPopped, setCapPopped] = useState(false);
  const [crownState, setCrownState] = useState<'idle' | 'go' | 'out'>('idle');
  const [dip, setDip] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  const celebratingRef = useRef(false);
  const celebrationTimersRef = useRef<number[]>([]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Sync body class for cursor visibility & operator drawer state
  useEffect(() => {
    const anyModal = isOperatorOpen || isHardwareTestOpen || isSystemHealthOpen;
    document.body.classList.toggle('op', anyModal);
    document.body.classList.toggle('hide-cursor', !anyModal);
    return () => {
      document.body.classList.remove('op', 'hide-cursor');
    };
  }, [isOperatorOpen, isHardwareTestOpen, isSystemHealthOpen]);

  // Compute bottle fill & display value:
  // - IDLE / READY: bottle liquid reacts live to telemetry.currentIntensity (great for mic testing!)
  // - COUNTDOWN: 0% reset before shout starts
  // - RUNNING: real-time up/down telemetry.currentIntensity (50% meter = 50% bottle)
  // - FINISHING / RESULT: locked session peak (finalPeak)
  const displayPct =
    session.state === 'COUNTDOWN'
      ? 0
      : session.state === 'RESULT' && session.result
        ? session.result.finalPeak
        : session.state === 'FINISHING'
          ? telemetry.sessionPeak
          : telemetry.currentIntensity;
  const fillFraction = Math.max(0, Math.min(1, displayPct / 100));
  const liveLevel = Math.max(0, Math.min(1, telemetry.currentIntensity / 100));

  // Trigger 100% celebration once, lock for 5 seconds, then return all animations to normal
  const clearCelebrationTimers = useCallback(() => {
    celebrationTimersRef.current.forEach((id) => window.clearTimeout(id));
    celebrationTimersRef.current = [];
  }, []);

  useEffect(() => {
    if (session.state === 'COUNTDOWN') {
      clearCelebrationTimers();
      celebratingRef.current = false;
      setCapPopped(false);
      setCrownState('idle');
      setDip(false);
      return;
    }
    if (
      (session.state === 'RUNNING' || session.state === 'IDLE' || session.state === 'READY') &&
      fillFraction >= 0.98 &&
      !celebratingRef.current
    ) {
      celebratingRef.current = true;
      setCapPopped(true);
      setCrownState('go');
      setDip(true);

      clearCelebrationTimers();
      const tOut = window.setTimeout(() => {
        setCrownState('out');
      }, 4300);
      const tReset = window.setTimeout(() => {
        setDip(false);
        setCrownState('idle');
        setCapPopped(false);
        celebratingRef.current = false;
      }, 5000);
      celebrationTimersRef.current = [tOut, tReset];
    }
  }, [session.state, fillFraction, clearCelebrationTimers]);

  useEffect(() => () => clearCelebrationTimers(), [clearCelebrationTimers]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) {
        return;
      }
      if (e.key === 'Escape') {
        if (isSystemHealthOpen) {
          setIsSystemHealthOpen(false);
          return;
        }
        if (isHardwareTestOpen) {
          setIsHardwareTestOpen(false);
          return;
        }
        if (isOperatorOpen) {
          setIsOperatorOpen(false);
          return;
        }
      }
      if (e.key === 'o' || e.key === 'O') {
        setIsOperatorOpen((prev) => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'r' || e.key === 'R') {
        resetSession();
      } else if (e.key === 'd' || e.key === 'D') {
        updateConfig({ inputMode: config.inputMode === 'SIMULATED' ? 'LIVE_MIC' : 'SIMULATED' });
      } else if (e.key === 'm' || e.key === 'M') {
        updateConfig({ inputMode: 'LIVE_MIC' });
        connectLiveAudio();
      } else if (e.key === ' ' && !isHardwareTestOpen && !isSystemHealthOpen) {
        e.preventDefault();
        if (session.state === 'IDLE' || session.state === 'READY') {
          startSession();
        } else if (session.state === 'RESULT') {
          replaySession();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isOperatorOpen,
    isHardwareTestOpen,
    isSystemHealthOpen,
    session.state,
    config.inputMode,
    startSession,
    replaySession,
    resetSession,
    toggleFullscreen,
    updateConfig,
    connectLiveAudio,
  ]);

  const handleCancelAction = useCallback(() => {
    if (session.state === 'COUNTDOWN') {
      cancelCountdown();
    } else if (session.state === 'RUNNING') {
      stopRunning();
    }
  }, [session.state, cancelCountdown, stopRunning]);

  // Cross-tab BroadcastChannel sync with dedicated Operator Tab (/?view=operator)
  const syncStateRef = useRef<SyncedAudienceState | null>(null);
  syncStateRef.current = {
    config,
    connectionStatus,
    permissionStatus,
    devices,
    audioError,
    isAudioReady,
    sessionState: session.state,
    remainingSec: session.remainingSec,
    sessionPeak: session.sessionPeak,
    telemetry,
    calibrationResult,
    isCalibrating,
    isTestToneActive,
    isFullscreen,
    hardwareConfirmed,
  };

  const syncActionsRef = useRef({
    updateConfig,
    applyPreset,
    applyCalibration,
    resetConfig,
    refreshDevices,
    connectLiveAudio,
    disconnectLiveAudio,
    resumeAudioContext,
    toggleTestTone,
    runCalibration,
    toggleFullscreen,
    prepareSession,
    startSession,
    handleCancelAction,
    replaySession,
    resetSession,
  });
  syncActionsRef.current = {
    updateConfig,
    applyPreset,
    applyCalibration,
    resetConfig,
    refreshDevices,
    connectLiveAudio,
    disconnectLiveAudio,
    resumeAudioContext,
    toggleTestTone,
    runCalibration,
    toggleFullscreen,
    prepareSession,
    startSession,
    handleCancelAction,
    replaySession,
    resetSession,
  };

  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  const lastBroadcastMsRef = useRef(0);

  useEffect(() => {
    const ch = createTabSyncChannel();
    syncChannelRef.current = ch;
    if (!ch) return;

    const sendSync = () => {
      if (!syncStateRef.current) return;
      ch.postMessage({
        type: 'STATE_SYNC',
        payload: syncStateRef.current,
        timestampMs: Date.now(),
      } satisfies SyncToOperatorMessage);
    };

    const onMessage = (event: MessageEvent<SyncToAudienceMessage>) => {
      const msg = event.data;
      if (!msg) return;
      const a = syncActionsRef.current;
      switch (msg.type) {
        case 'REQUEST_SYNC':
          sendSync();
          break;
        case 'CONFIG_UPDATE':
          a.updateConfig(msg.patch);
          break;
        case 'APPLY_PRESET':
          a.applyPreset(msg.presetId);
          break;
        case 'APPLY_CALIBRATION':
          a.applyCalibration();
          break;
        case 'RESET_CONFIG':
          a.resetConfig();
          break;
        case 'REFRESH_DEVICES':
          a.refreshDevices();
          break;
        case 'CONNECT_LIVE_AUDIO':
          a.connectLiveAudio();
          break;
        case 'DISCONNECT_LIVE_AUDIO':
          a.disconnectLiveAudio();
          break;
        case 'RESUME_AUDIO':
          a.resumeAudioContext();
          break;
        case 'TOGGLE_TEST_TONE':
          a.toggleTestTone();
          break;
        case 'RUN_CALIBRATION':
          a.runCalibration();
          break;
        case 'TOGGLE_FULLSCREEN':
          a.toggleFullscreen();
          break;
        case 'PREPARE_SESSION':
          a.prepareSession();
          break;
        case 'START_SESSION':
          a.startSession();
          break;
        case 'CANCEL_SESSION':
          a.handleCancelAction();
          break;
        case 'REPLAY_SESSION':
          a.replaySession();
          break;
        case 'RESET_SESSION':
          a.resetSession();
          break;
      }
    };

    ch.addEventListener('message', onMessage);
    sendSync();

    return () => {
      ch.removeEventListener('message', onMessage);
      ch.close();
      syncChannelRef.current = null;
    };
  }, []);

  useEffect(() => {
    const ch = syncChannelRef.current;
    if (!ch || !syncStateRef.current) return;
    const now = performance.now();
    if (now - lastBroadcastMsRef.current < 50) return;
    lastBroadcastMsRef.current = now;
    ch.postMessage({
      type: 'STATE_SYNC',
      payload: syncStateRef.current,
      timestampMs: Date.now(),
    } satisfies SyncToOperatorMessage);
  }, [config, connectionStatus, session.state, session.remainingSec, telemetry, devices, isCalibrating, calibrationResult]);

  const renderLede = () => {
    if (session.state === 'RUNNING') {
      return (
        <>
          Shout <b>&ldquo;UNSTOPPABLE!&rdquo;</b> as loud as you can!
        </>
      );
    }
    if (session.state === 'RESULT' || session.state === 'FINISHING') {
      return <>The hero has risen!</>;
    }
    return (
      <>
        Who will be our hero? <b>Watch the live cam.</b>
      </>
    );
  };

  return (
    <AudienceLayout
      stageRef={stageRef}
      shakeRef={shakeRef}
      dip={dip}
      header={
        <ScreamHeader
          mode={config.inputMode === 'SIMULATED' ? 'simulated' : 'live'}
          connectionStatus={connectionStatus}
          onOpenOperator={() => setIsOperatorOpen(true)}
        />
      }
      copy={
        <section className="copy">
          <h1 className="title">
            Hero Power<span>Boost</span>
          </h1>
          <p className="lede" id="lede">
            {renderLede()}
          </p>
        </section>
      }
      bottle={
        <HeroBottle
          sessionState={session.state}
          fillFraction={fillFraction}
          liveLevel={liveLevel}
          crownState={crownState}
          capPopped={capPopped}
        />
      }
      readout={
        <IntensityDisplay
          sessionState={session.state}
          displayValue={displayPct}
          remainingSec={session.remainingSec}
          durationSec={config.sessionDurationSec}
        />
      }
      fxCanvas={
        <HeroFxCanvas
          sessionState={session.state}
          fillFraction={fillFraction}
          dip={dip}
          capPopped={capPopped}
          shakeRef={shakeRef}
          stageRef={stageRef}
        />
      }
      overlays={
        <>
          <CountdownOverlay
            visible={session.state === 'COUNTDOWN'}
            label={session.countdownLabel}
          />
          <ResultScreen
            visible={session.state === 'RESULT'}
            result={session.result}
          />
        </>
      }
      operatorDrawer={
        <>
          <OperatorPanel
            isOpen={isOperatorOpen}
            config={config}
            connectionStatus={connectionStatus}
            permissionStatus={permissionStatus}
            devices={devices}
            audioError={audioError}
            isAudioReady={isAudioReady}
            sessionState={session.state}
            telemetry={telemetry}
            calibrationResult={calibrationResult}
            isCalibrating={isCalibrating}
            isTestToneActive={isTestToneActive}
            isFullscreen={isFullscreen}
            hardwareConfirmed={hardwareConfirmed}
            onClose={() => setIsOperatorOpen(false)}
            onOpenHardwareTest={() => setIsHardwareTestOpen(true)}
            onOpenSystemHealth={() => setIsSystemHealthOpen(true)}
            onUpdateConfig={updateConfig}
            onApplyPreset={applyPreset}
            onApplyCalibration={applyCalibration}
            onResetConfig={resetConfig}
            onRefreshDevices={refreshDevices}
            onConnectLiveAudio={connectLiveAudio}
            onDisconnectLiveAudio={disconnectLiveAudio}
            onResumeAudioContext={resumeAudioContext}
            onToggleTestTone={toggleTestTone}
            onRunCalibration={runCalibration}
            onToggleFullscreen={toggleFullscreen}
            onPrepareSession={prepareSession}
            onStartSession={startSession}
            onCancelSession={handleCancelAction}
            onReplaySession={replaySession}
            onResetSession={resetSession}
          />

          <HardwareTestPanel
            isOpen={isHardwareTestOpen}
            inputMode={config.inputMode}
            selectedDeviceId={config.selectedDeviceId}
            devices={devices}
            connectionStatus={connectionStatus}
            permissionStatus={permissionStatus}
            telemetry={telemetry}
            bufferRef={bufferRef}
            noiseThreshold={config.noiseThreshold}
            steps={hardwareSteps}
            hardwareConfirmed={hardwareConfirmed}
            onClose={() => setIsHardwareTestOpen(false)}
            onSelectDevice={(deviceId) => updateConfig({ selectedDeviceId: deviceId })}
            onRefreshDevices={refreshDevices}
            onConnect={connectLiveAudio}
            onDisconnect={disconnectLiveAudio}
            onSetStepStatus={setHardwareStepStatus}
            onResetSteps={resetHardwareSteps}
            onConfirmHardware={confirmHardwareReady}
          />

          <SystemHealthPanel
            isOpen={isSystemHealthOpen}
            inputMode={config.inputMode}
            selectedDeviceId={config.selectedDeviceId}
            devices={devices}
            connectionStatus={connectionStatus}
            sessionState={session.state}
            offlineState={offlineState}
            audioDiagnostics={audioDiagnostics}
            audioError={audioError}
            hardwareConfirmed={hardwareConfirmed}
            calibrationResult={calibrationResult}
            isFullscreen={isFullscreen}
            warningOverride={warningOverride}
            onClose={() => setIsSystemHealthOpen(false)}
            onReconnect={connectLiveAudio}
            onResumeAudio={resumeAudioContext}
            onToggleOverride={setWarningOverride}
          />
        </>
      }
    />
  );
}

export default App;
