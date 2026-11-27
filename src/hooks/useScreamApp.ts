import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioDeviceManager } from '../features/audio-engine/AudioDeviceManager';
import { calculateCalibrationBaseline } from '../features/audio-engine/dsp';
import { ENVIRONMENT_PRESETS } from '../features/audio-engine/presets';
import { SimulatedAudioSource } from '../features/audio-engine/SimulatedAudioSource';
import type { AudioInputProvider, AudioSample } from '../features/audio-engine/types';
import { WebAudioProvider, type WebAudioError } from '../features/audio-engine/WebAudioProvider';
import { SessionController, type SessionSnapshot } from '../features/scream-session/SessionController';
import { CircularBuffer } from '../features/visualization/CircularBuffer';
import {
  registerOfflineServiceWorker,
  type OfflineState,
} from '../services/offline/serviceWorkerManager';
import {
  DEFAULT_OPERATOR_CONFIG,
  loadOperatorConfig,
  saveOperatorConfig,
} from '../services/storage/settingsStorage';
import {
  getIntensityTier,
  type AudioConnectionStatus,
  type AudioDeviceInfo,
  type CalibrationResult,
  type EnvironmentPresetId,
  type HardwareCheckStep,
  type OperatorConfig,
  type PermissionStatus,
  type TelemetrySnapshot,
  type ValidationStepStatus,
} from '../types/scream';

const INITIAL_HARDWARE_STEPS: HardwareCheckStep[] = [
  {
    id: 'engagement-active',
    title: 'Engagement Mic Active',
    expected: 'Speaking into wireless mic moves meter & graph.',
    status: 'PENDING',
  },
  {
    id: 'engagement-muted',
    title: 'Engagement Mic Muted',
    expected: 'Muting channel drops signal to ambient floor.',
    status: 'PENDING',
  },
  {
    id: 'mc-isolated',
    title: 'MC Microphone Active',
    expected: 'No significant response on Scream Meter.',
    status: 'PENDING',
  },
  {
    id: 'music-isolated',
    title: 'Background Music Active',
    expected: 'No bleed into engagement channel.',
    status: 'PENDING',
  },
  {
    id: 'gain-staging',
    title: 'Gain Staging & No Clipping',
    expected: 'Loud scream peaks -6 to -3 dBFS without CLIP.',
    status: 'PENDING',
  },
];

export function useScreamApp() {
  const [config, setConfig] = useState<OperatorConfig>(() => loadOperatorConfig());
  const [connectionStatus, setConnectionStatus] = useState<AudioConnectionStatus>(() =>
    loadOperatorConfig().inputMode === 'SIMULATED' ? 'SIMULATED' : 'DISCONNECTED'
  );
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('prompt');
  const [devices, setDevices] = useState<AudioDeviceInfo[]>([]);
  const [audioError, setAudioError] = useState<WebAudioError | null>(null);
  const [calibrationResult, setCalibrationResult] = useState<CalibrationResult | null>(null);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [isTestToneActive, setIsTestToneActive] = useState(false);
  const [hardwareSteps, setHardwareSteps] = useState<HardwareCheckStep[]>(INITIAL_HARDWARE_STEPS);
  const [hardwareConfirmed, setHardwareConfirmed] = useState(false);
  const [warningOverride, setWarningOverride] = useState(false);
  const [offlineState, setOfflineState] = useState<OfflineState>({
    cacheStatus: 'UPDATING',
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    errorMessage: null,
  });

  const bufferRef = useRef<CircularBuffer>(new CircularBuffer(360));
  const simSourceRef = useRef<SimulatedAudioSource>(new SimulatedAudioSource());
  const webAudioRef = useRef<WebAudioProvider | null>(null);
  const sessionRef = useRef<SessionController>(new SessionController());
  const calibrationRmsRef = useRef<number[]>([]);
  const calibrationNormRef = useRef<number[]>([]);
  const isCalibratingRef = useRef(false);
  const silentSinceMsRef = useRef<number | null>(null);
  const calibrationTimerRef = useRef<number | null>(null);

  const [session, setSession] = useState<SessionSnapshot>(() =>
    sessionRef.current.getSnapshot(performance.now())
  );

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    currentIntensity: 0,
    sessionPeak: 0,
    rawRms: 0,
    rawPeak: 0,
    rawDbfs: -100,
    gatedIntensity: 0,
    smoothedIntensity: 0,
    gateOpen: false,
    isClipping: false,
    isSilent: false,
    signalDetected: false,
    tier: 'LOW',
  });

  if (!webAudioRef.current) {
    webAudioRef.current = new WebAudioProvider({
      onStateChange: (state) => {
        setConnectionStatus(state);
        if (state === 'CONNECTED') {
          setAudioError(null);
        } else if (state === 'DISCONNECTED' || state === 'ERROR') {
          setHardwareConfirmed(false);
        }
      },
      onError: (err) => {
        setAudioError(err);
        setHardwareConfirmed(false);
        const snap = sessionRef.current.getSnapshot(performance.now());
        if (snap.state === 'RUNNING' || snap.state === 'COUNTDOWN') {
          sessionRef.current.freezeOnDisconnect();
          setSession(sessionRef.current.getSnapshot(performance.now()));
        }
        if (err.code === 'PERMISSION_DENIED') {
          setPermissionStatus('denied');
        }
      },
    });
  }

  const refreshDevices = useCallback(async () => {
    const perm = await AudioDeviceManager.getPermissionStatus();
    setPermissionStatus(perm);
    const list = await AudioDeviceManager.enumerateAudioInputs();
    setDevices(list);
  }, []);

  useEffect(() => {
    void refreshDevices();
    return AudioDeviceManager.subscribeDeviceChange(() => {
      void refreshDevices();
    });
  }, [refreshDevices]);

  // Register offline Service Worker & track online/offline + tab visibility
  useEffect(() => {
    void registerOfflineServiceWorker(setOfflineState);

    const onOnline = () => setOfflineState((prev) => ({ ...prev, isOnline: true }));
    const onOffline = () => setOfflineState((prev) => ({ ...prev, isOnline: false }));
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && config.inputMode === 'LIVE_MIC') {
        const diag = webAudioRef.current?.getDiagnostics();
        if (diag?.contextState === 'suspended') {
          setConnectionStatus('SUSPENDED');
        }
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [config.inputMode]);

  useEffect(() => {
    saveOperatorConfig(config);
    sessionRef.current.configure(config.countdownDurationSec, config.sessionDurationSec);

    const providerPatch = {
      minDbfs: config.minDbfs,
      maxDbfs: config.maxDbfs,
      curveExponent: config.curveExponent,
      sensitivity: config.sensitivity,
      noiseThreshold: config.noiseThreshold,
      ambientBaseline: config.ambientBaseline,
      attackResponse: config.attackResponse,
      releaseResponse: config.releaseResponse,
      simulationIntensity: config.simulationIntensity,
      simulationProfile: config.simulationProfile,
    };
    simSourceRef.current.configure(providerPatch);
    webAudioRef.current?.configure(providerPatch);
    webAudioRef.current?.setDeviceId(config.selectedDeviceId);
  }, [config]);

  useEffect(() => {
    const newCapacity = Math.max(120, Math.round(config.graphHistorySec * 60));
    if (bufferRef.current.capacity !== newCapacity) {
      bufferRef.current = new CircularBuffer(newCapacity);
    }
  }, [config.graphHistorySec]);

  useEffect(() => {
    const sim = simSourceRef.current;
    const web = webAudioRef.current!;
    const controller = sessionRef.current;
    let lastUiSyncMs = 0;

    const activeProvider: AudioInputProvider = config.inputMode === 'SIMULATED' ? sim : web;
    const inactiveProvider: AudioInputProvider = config.inputMode === 'SIMULATED' ? web : sim;

    void inactiveProvider.stop();
    bufferRef.current.clear();
    silentSinceMsRef.current = null;

    const handleSample = (sample: AudioSample) => {
      const stateChanged = controller.tick(sample.timestampMs);
      const snap = controller.getSnapshot(sample.timestampMs);

      if (config.inputMode === 'SIMULATED') {
        sim.setSessionContext({
          isRecording: snap.state === 'RUNNING',
          elapsedSessionSec: snap.elapsedSec,
          sessionDurationSec: config.sessionDurationSec,
        });
      }

      if (isCalibratingRef.current) {
        calibrationRmsRef.current.push(sample.rawRms ?? 0);
        calibrationNormRef.current.push(sample.intensity);
      }

      if (snap.state === 'RUNNING') {
        controller.ingestSample(sample.intensity);
      }

      if (snap.state !== 'FINISHING' && snap.state !== 'RESULT') {
        bufferRef.current.push(sample.intensity);
      }

      const dbfs = sample.rawDbfs ?? -100;
      if (dbfs <= -75) {
        if (silentSinceMsRef.current === null) {
          silentSinceMsRef.current = sample.timestampMs;
        }
      } else {
        silentSinceMsRef.current = null;
      }

      if (stateChanged || sample.timestampMs - lastUiSyncMs >= 55) {
        lastUiSyncMs = sample.timestampMs;
        const latestSnap = controller.getSnapshot(sample.timestampMs);
        const isSilent =
          silentSinceMsRef.current !== null &&
          sample.timestampMs - silentSinceMsRef.current >= 2500;
        setSession(latestSnap);
        setTelemetry({
          currentIntensity: sample.intensity,
          sessionPeak: latestSnap.sessionPeak,
          rawRms: sample.rawRms ?? 0,
          rawPeak: sample.rawPeak ?? 0,
          rawDbfs: dbfs,
          gatedIntensity: sample.gatedIntensity ?? sample.intensity,
          smoothedIntensity: sample.smoothedIntensity ?? sample.intensity,
          gateOpen: sample.gateOpen ?? sample.intensity > 0,
          isClipping: sample.isClipping,
          isSilent,
          signalDetected: dbfs > -60,
          tier: getIntensityTier(sample.intensity),
        });
      }
    };

    const unsubscribe = activeProvider.subscribe(handleSample);

    if (config.inputMode === 'SIMULATED') {
      setAudioError(null);
      setConnectionStatus('SIMULATED');
      void sim.start();
    } else {
      setConnectionStatus('DISCONNECTED');
    }

    return () => {
      unsubscribe();
      void activeProvider.stop();
      if (calibrationTimerRef.current !== null) {
        window.clearTimeout(calibrationTimerRef.current);
        calibrationTimerRef.current = null;
      }
    };
  }, [config.inputMode, config.sessionDurationSec]);

  const connectLiveAudio = useCallback(async () => {
    if (!webAudioRef.current) return;
    setAudioError(null);
    webAudioRef.current.setDeviceId(config.selectedDeviceId);
    await webAudioRef.current.start();
    await refreshDevices();
  }, [config.selectedDeviceId, refreshDevices]);

  const disconnectLiveAudio = useCallback(async () => {
    if (!webAudioRef.current) return;
    await webAudioRef.current.stop();
    setConnectionStatus('DISCONNECTED');
    setHardwareConfirmed(false);
  }, []);

  const resumeAudioContext = useCallback(async () => {
    if (!webAudioRef.current) return;
    await webAudioRef.current.resumeContext();
  }, []);

  const isAudioReady =
    config.inputMode === 'SIMULATED' ||
    (connectionStatus === 'CONNECTED' && hardwareConfirmed);

  const prepareSession = useCallback(() => {
    if (!isAudioReady) return;
    sessionRef.current.prepare();
    setSession(sessionRef.current.getSnapshot(performance.now()));
  }, [isAudioReady]);

  const startSession = useCallback(() => {
    if (!isAudioReady) return;
    bufferRef.current.clear();
    simSourceRef.current.resetPeak();
    webAudioRef.current?.resetPeak();
    sessionRef.current.start(performance.now());
    setSession(sessionRef.current.getSnapshot(performance.now()));
  }, [isAudioReady]);

  const cancelCountdown = useCallback(() => {
    sessionRef.current.cancelCountdown();
    setSession(sessionRef.current.getSnapshot(performance.now()));
  }, []);

  const stopRunning = useCallback(() => {
    bufferRef.current.clear();
    sessionRef.current.stopRunning();
    setSession(sessionRef.current.getSnapshot(performance.now()));
  }, []);

  const replaySession = useCallback(() => {
    if (!isAudioReady) return;
    bufferRef.current.clear();
    simSourceRef.current.resetPeak();
    webAudioRef.current?.resetPeak();
    sessionRef.current.replay(performance.now());
    setSession(sessionRef.current.getSnapshot(performance.now()));
  }, [isAudioReady]);

  const resetSession = useCallback(() => {
    bufferRef.current.clear();
    simSourceRef.current.resetPeak();
    webAudioRef.current?.resetPeak();
    sessionRef.current.reset();
    setSession(sessionRef.current.getSnapshot(performance.now()));
    setTelemetry((prev) => ({ ...prev, sessionPeak: 0 }));
  }, []);

  const triggerManualBurst = useCallback((active: boolean) => {
    simSourceRef.current.setManualBurst(active);
  }, []);

  const toggleTestTone = useCallback(() => {
    setIsTestToneActive((prev) => {
      const next = !prev;
      simSourceRef.current.setTestTone(next);
      return next;
    });
  }, []);

  const runCalibration = useCallback(() => {
    if (isCalibratingRef.current) return;
    isCalibratingRef.current = true;
    calibrationRmsRef.current = [];
    calibrationNormRef.current = [];
    setIsCalibrating(true);
    setCalibrationResult(null);

    const durationMs = config.calibrationDurationSec * 1000;
    calibrationTimerRef.current = window.setTimeout(() => {
      isCalibratingRef.current = false;
      calibrationTimerRef.current = null;
      setIsCalibrating(false);
      const res = calculateCalibrationBaseline(
        calibrationRmsRef.current,
        calibrationNormRef.current
      );
      setCalibrationResult(res);
    }, durationMs);
  }, [config.calibrationDurationSec]);

  const applyCalibration = useCallback(() => {
    if (!calibrationResult) return;
    setConfig((prev) => ({
      ...prev,
      presetId: 'CUSTOM',
      noiseThreshold: calibrationResult.suggestedThreshold,
      ambientBaseline: calibrationResult.ambientMedian,
    }));
  }, [calibrationResult]);

  const applyPreset = useCallback((presetId: Exclude<EnvironmentPresetId, 'CUSTOM'>) => {
    const preset = ENVIRONMENT_PRESETS[presetId];
    setConfig((prev) => ({
      ...prev,
      presetId,
      noiseThreshold: preset.noiseThreshold,
      sensitivity: preset.sensitivity,
      attackResponse: preset.attackResponse,
      releaseResponse: preset.releaseResponse,
      peakHoldMs: preset.peakHoldMs,
    }));
  }, []);

  const updateConfig = useCallback((patch: Partial<OperatorConfig>) => {
    if (patch.selectedDeviceId !== undefined) {
      setHardwareConfirmed(false);
    }
    const isDspPatch =
      patch.sensitivity !== undefined ||
      patch.noiseThreshold !== undefined ||
      patch.attackResponse !== undefined ||
      patch.releaseResponse !== undefined ||
      patch.peakHoldMs !== undefined;

    setConfig((prev) => ({
      ...prev,
      ...patch,
      presetId: patch.presetId ?? (isDspPatch ? 'CUSTOM' : prev.presetId),
    }));
  }, []);

  const resetConfig = useCallback(() => {
    setCalibrationResult(null);
    setConfig(DEFAULT_OPERATOR_CONFIG);
  }, []);

  const setHardwareStepStatus = useCallback((id: string, status: ValidationStepStatus) => {
    setHardwareSteps((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
  }, []);

  const resetHardwareSteps = useCallback(() => {
    setHardwareSteps(INITIAL_HARDWARE_STEPS);
    setHardwareConfirmed(false);
  }, []);

  const confirmHardwareReady = useCallback(() => {
    const allPassed = hardwareSteps.every((s) => s.status === 'PASS');
    if (allPassed && connectionStatus === 'CONNECTED') {
      setHardwareConfirmed(true);
    }
  }, [hardwareSteps, connectionStatus]);

  return {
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
    audioDiagnostics: webAudioRef.current?.getDiagnostics() ?? {
      processingMode: 'NONE',
      contextState: 'uninitialized',
    },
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
    triggerManualBurst,
    toggleTestTone,
    runCalibration,
    setHardwareStepStatus,
    resetHardwareSteps,
    confirmHardwareReady,
  };
}
