import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  calculateCalibrationBaseline,
  calculatePeak,
  calculateRms,
  dbfsToNormalized,
  processDspFrame,
  rmsToDbfs,
  type GateAndSmoothState,
} from '../features/audio-engine/dsp';
import { WebAudioProvider, type WebAudioError } from '../features/audio-engine/WebAudioProvider';

describe('Audio DSP Math', () => {
  it('calculates RMS accurately for silence and known amplitudes', () => {
    expect(calculateRms(new Float32Array([0, 0, 0, 0]))).toBe(0);
    expect(calculateRms(new Float32Array([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5, 5);
  });

  it('calculates peak and clipping state', () => {
    const clean = calculatePeak(new Float32Array([0.2, -0.8, 0.4]));
    expect(clean.peak).toBeCloseTo(0.8, 5);
    expect(clean.isClipping).toBe(false);

    const clipped = calculatePeak(new Float32Array([0.99, 1.0, 0.5]));
    expect(clipped.peak).toBe(1);
    expect(clipped.isClipping).toBe(true);
  });

  it('converts RMS to clamped dBFS and normalized intensity', () => {
    expect(rmsToDbfs(0)).toBe(-100);
    expect(rmsToDbfs(1)).toBe(0);
    expect(rmsToDbfs(0.5)).toBeCloseTo(-6.0, 1);

    expect(dbfsToNormalized(-70)).toBe(0);
    expect(dbfsToNormalized(-60)).toBe(0);
    expect(dbfsToNormalized(-30)).toBe(50);
    expect(dbfsToNormalized(0)).toBe(100);
  });

  it('applies hysteresis noise gate, baseline subtraction, sensitivity, and attack/release', () => {
    const initial: GateAndSmoothState = { smoothed: 0, gateOpen: false, lastOpenMs: 0 };

    // Below open threshold (12) -> gate stays closed, score 0
    const gated = processDspFrame({
      rawDbfs: -55, // ~8.3%
      sensitivity: 1.0,
      noiseThreshold: 12,
      ambientBaseline: 4,
      attackResponse: 0.55,
      releaseResponse: 0.14,
      nowMs: 1000,
      state: initial,
    });
    expect(gated.gateOpen).toBe(false);
    expect(gated.gameplayScore).toBe(0);

    // Above open threshold with 1.5x sensitivity -> gate opens and rises via attackResponse
    const loud = processDspFrame({
      rawDbfs: -30, // 50% - 2 (half baseline) = 48 * 1.5 = 72
      sensitivity: 1.5,
      noiseThreshold: 8,
      ambientBaseline: 4,
      attackResponse: 0.5,
      releaseResponse: 0.14,
      nowMs: 1016,
      state: gated.nextState,
    });
    expect(loud.gateOpen).toBe(true);
    expect(loud.gameplayScore).toBeCloseTo(36, 1);
  });

  it('calculates robust ambient calibration baseline (median, avg, variation, quality)', () => {
    const res = calculateCalibrationBaseline([0.002, 0.003, 0.002, 0.003], [4, 6, 4, 6]);
    expect(res.ambientAvg).toBe(5.0);
    expect(res.ambientMedian).toBe(5.0);
    expect(res.quality).toBe('GOOD');
    expect(res.suggestedThreshold).toBeGreaterThanOrEqual(8);
  });
});

describe('WebAudioProvider Lifecycle & Error Handling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('maps NotAllowedError to PERMISSION_DENIED without crashing', async () => {
    const errors: WebAudioError[] = [];
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')),
        enumerateDevices: vi.fn().mockResolvedValue([]),
      },
    });
    vi.stubGlobal('AudioContext', vi.fn());

    const provider = new WebAudioProvider({
      onError: (e) => errors.push(e),
    });
    await provider.start();

    expect(errors).toHaveLength(1);
    expect(errors[0]?.code).toBe('PERMISSION_DENIED');
  });

  it('maps OverconstrainedError to DEVICE_UNAVAILABLE (no silent fallback)', async () => {
    const errors: WebAudioError[] = [];
    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi
          .fn()
          .mockRejectedValue(new DOMException('Missing device', 'OverconstrainedError')),
        enumerateDevices: vi.fn().mockResolvedValue([]),
      },
    });
    vi.stubGlobal('AudioContext', vi.fn());

    const provider = new WebAudioProvider({
      onError: (e) => errors.push(e),
    });
    provider.setDeviceId('missing-usb-id');
    await provider.start();

    expect(errors).toHaveLength(1);
    expect(errors[0]?.code).toBe('DEVICE_UNAVAILABLE');
  });
});
