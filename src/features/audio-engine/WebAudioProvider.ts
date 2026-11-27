import type { AudioErrorCode } from '../../types/scream';
import { AudioDeviceManager } from './AudioDeviceManager';
import {
  calculatePeak,
  calculateRms,
  processDspFrame,
  rmsToDbfs,
  type GateAndSmoothState,
} from './dsp';
import type { AudioInputProvider, AudioProviderConfig, AudioSample } from './types';

export interface WebAudioError {
  code: AudioErrorCode;
  message: string;
}

export interface WebAudioProviderCallbacks {
  onError?: (err: WebAudioError) => void;
  onStateChange?: (state: 'CONNECTING' | 'CONNECTED' | 'SUSPENDED' | 'DISCONNECTED' | 'ERROR') => void;
}

/**
 * Real Web Audio API input provider.
 * Uses MediaDevices.getUserMedia() -> MediaStreamAudioSourceNode -> AudioWorkletNode
 * (with AnalyserNode fallback if AudioWorklet is unavailable).
 * Never silently falls back to a different device if the selected deviceId is unavailable.
 */
export class WebAudioProvider implements AudioInputProvider {
  public readonly isSimulated = false;

  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private fallbackRafId = 0;
  private fallbackScratch: Float32Array<ArrayBuffer> | null = null;

  private dspState: GateAndSmoothState = {
    smoothed: 0,
    gateOpen: false,
    lastOpenMs: 0,
  };
  private currentLevel = 0;
  private peakLevel = 0;
  private selectedDeviceId = '';
  private listeners = new Set<(sample: AudioSample) => void>();
  private callbacks: WebAudioProviderCallbacks;

  private config: AudioProviderConfig = {
    sensitivity: 1.0,
    noiseThreshold: 8,
    ambientBaseline: 0,
    attackResponse: 0.55,
    releaseResponse: 0.14,
    simulationIntensity: 1.0,
    simulationProfile: 'REALISTIC_SCREAM',
  };

  constructor(callbacks: WebAudioProviderCallbacks = {}) {
    this.callbacks = callbacks;
  }

  setDeviceId(deviceId: string): void {
    this.selectedDeviceId = deviceId;
  }

  configure(patch: Partial<AudioProviderConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  getCurrentLevel(): number {
    return this.currentLevel;
  }

  getPeakLevel(): number {
    return this.peakLevel;
  }

  getDiagnostics(): {
    processingMode: 'WORKLET' | 'ANALYSER' | 'NONE';
    contextState: AudioContextState | 'uninitialized';
  } {
    const processingMode = this.workletNode
      ? 'WORKLET'
      : this.analyserNode
        ? 'ANALYSER'
        : 'NONE';
    const contextState = this.audioContext ? this.audioContext.state : 'uninitialized';
    return { processingMode, contextState };
  }

  resetPeak(): void {
    this.peakLevel = 0;
  }

  subscribe(callback: (sample: AudioSample) => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  async resumeContext(): Promise<boolean> {
    if (!this.audioContext) return false;
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
    const active = this.audioContext.state === 'running';
    this.callbacks.onStateChange?.(active ? 'CONNECTED' : 'SUSPENDED');
    return active;
  }

  async start(): Promise<void> {
    if (!AudioDeviceManager.isSupported() || typeof AudioContext === 'undefined') {
      this.emitError(
        'UNSUPPORTED_BROWSER',
        'Web Audio or MediaDevices API is unavailable. Ensure you are on localhost or HTTPS in a modern browser.'
      );
      return;
    }

    await this.stop();
    this.callbacks.onStateChange?.('CONNECTING');

    try {
      const constraints: MediaStreamConstraints = {
        audio: {
          deviceId: this.selectedDeviceId ? { exact: this.selectedDeviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.mediaStream = stream;

      const track = stream.getAudioTracks()[0];
      if (track) {
        track.onended = () => {
          void this.stop();
          this.emitError(
            'DEVICE_DISCONNECTED',
            'The selected audio input device was disconnected or stopped.'
          );
        };
      }

      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.audioContext = ctx;

      ctx.onstatechange = () => {
        if (ctx.state === 'suspended') {
          this.callbacks.onStateChange?.('SUSPENDED');
        } else if (ctx.state === 'running') {
          this.callbacks.onStateChange?.('CONNECTED');
        }
      };

      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      this.sourceNode = source;

      if (ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
        try {
          await ctx.audioWorklet.addModule('/worklets/meter-processor.js');
          const worklet = new AudioWorkletNode(ctx, 'scream-meter-processor');
          worklet.port.onmessage = (event: MessageEvent<{ rms: number; peak: number; isClipping: boolean }>) => {
            const { rms, peak, isClipping } = event.data;
            this.handleDspFrame(rms, peak, isClipping);
          };
          source.connect(worklet);
          this.workletNode = worklet;
          this.callbacks.onStateChange?.(ctx.state === 'running' ? 'CONNECTED' : 'SUSPENDED');
          return;
        } catch {
          // Fall through to AnalyserNode fallback if worklet loading fails
        }
      }

      // Documented fallback: AnalyserNode + requestAnimationFrame
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      this.analyserNode = analyser;
      this.fallbackScratch = new Float32Array(analyser.fftSize) as Float32Array<ArrayBuffer>;

      const pollAnalyser = () => {
        if (!this.analyserNode || !this.fallbackScratch) return;
        this.analyserNode.getFloatTimeDomainData(this.fallbackScratch);
        const rms = calculateRms(this.fallbackScratch);
        const { peak, isClipping } = calculatePeak(this.fallbackScratch);
        this.handleDspFrame(rms, peak, isClipping);
        this.fallbackRafId = requestAnimationFrame(pollAnalyser);
      };
      this.fallbackRafId = requestAnimationFrame(pollAnalyser);
      this.callbacks.onStateChange?.(ctx.state === 'running' ? 'CONNECTED' : 'SUSPENDED');
    } catch (err) {
      await this.stop();
      this.handleGetUserMediaError(err);
    }
  }

  async stop(): Promise<void> {
    if (this.fallbackRafId) {
      cancelAnimationFrame(this.fallbackRafId);
      this.fallbackRafId = 0;
    }
    this.fallbackScratch = null;

    if (this.workletNode) {
      this.workletNode.port.onmessage = null;
      this.workletNode.disconnect();
      this.workletNode = null;
    }

    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.onended = null;
        track.stop();
      }
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.onstatechange = null;
      if (this.audioContext.state !== 'closed') {
        await this.audioContext.close().catch(() => {});
      }
      this.audioContext = null;
    }

    this.dspState = { smoothed: 0, gateOpen: false, lastOpenMs: 0 };
    this.currentLevel = 0;
    this.callbacks.onStateChange?.('DISCONNECTED');
  }

  reset(): void {
    this.dspState = { smoothed: 0, gateOpen: false, lastOpenMs: 0 };
    this.currentLevel = 0;
    this.peakLevel = 0;
  }

  private handleDspFrame(rms: number, rawPeak: number, isClipping: boolean): void {
    const nowMs = performance.now();
    const rawDbfs = rmsToDbfs(rms);
    const processed = processDspFrame({
      rawDbfs,
      minDbfs: this.config.minDbfs ?? -60,
      maxDbfs: this.config.maxDbfs ?? 0,
      curveExponent: this.config.curveExponent ?? 1.0,
      sensitivity: this.config.sensitivity,
      noiseThreshold: this.config.noiseThreshold,
      ambientBaseline: this.config.ambientBaseline ?? 0,
      attackResponse: this.config.attackResponse ?? 0.55,
      releaseResponse: this.config.releaseResponse ?? 0.14,
      nowMs,
      state: this.dspState,
    });

    this.dspState = processed.nextState;
    this.currentLevel = processed.gameplayScore;
    if (processed.gameplayScore > this.peakLevel) {
      this.peakLevel = processed.gameplayScore;
    }

    const sample: AudioSample = {
      intensity: processed.gameplayScore,
      peak: this.peakLevel,
      rawRms: Number(rms.toFixed(4)),
      rawPeak: Number(rawPeak.toFixed(4)),
      rawDbfs,
      gatedIntensity: processed.gatedIntensity,
      smoothedIntensity: processed.smoothedIntensity,
      gateOpen: processed.gateOpen,
      isClipping,
      timestampMs: nowMs,
    };

    for (const listener of this.listeners) {
      listener(sample);
    }
  }

  private handleGetUserMediaError(err: unknown): void {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      this.emitError(
        'PERMISSION_DENIED',
        'Microphone permission was denied. Allow microphone access in your browser site settings and retry.'
      );
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      this.emitError(
        'NO_DEVICE',
        'No audio input device was found. Connect your USB mixer or audio interface and scan devices.'
      );
    } else if (name === 'OverconstrainedError') {
      this.emitError(
        'DEVICE_UNAVAILABLE',
        'The previously selected audio device is no longer available. Select another input device.'
      );
    } else if (name === 'NotReadableError' || name === 'AbortError') {
      this.emitError(
        'DEVICE_UNAVAILABLE',
        'The selected audio device is busy or could not be opened. Close other audio apps and retry.'
      );
    } else {
      this.emitError('PROCESSING_ERROR', 'Unexpected audio initialization failure.');
    }
  }

  private emitError(code: AudioErrorCode, message: string): void {
    this.callbacks.onStateChange?.('ERROR');
    this.callbacks.onError?.({ code, message });
  }
}
