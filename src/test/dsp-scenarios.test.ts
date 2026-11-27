import { describe, expect, it } from 'vitest';
import {
  calculateCalibrationBaseline,
  calculatePeak,
  calculateRms,
  processDspFrame,
  rmsToDbfs,
  type GateAndSmoothState,
} from '../features/audio-engine/dsp';
import { ENVIRONMENT_PRESETS } from '../features/audio-engine/presets';
import { SessionController } from '../features/scream-session/SessionController';

function runSequence(dbfsList: number[], stepMs = 16, preset = ENVIRONMENT_PRESETS.NORMAL) {
  let state: GateAndSmoothState = { smoothed: 0, gateOpen: false, lastOpenMs: 0 };
  const scores: number[] = [];
  let t = 1000;
  for (const rawDbfs of dbfsList) {
    const res = processDspFrame({
      rawDbfs,
      sensitivity: preset.sensitivity,
      noiseThreshold: preset.noiseThreshold,
      ambientBaseline: 4,
      attackResponse: preset.attackResponse,
      releaseResponse: preset.releaseResponse,
      nowMs: t,
      state,
    });
    state = res.nextState;
    scores.push(res.gameplayScore);
    t += stepMs;
  }
  return scores;
}

describe('Iteration 6 — Reproducible DSP Scenarios', () => {
  it('1 & 2. Silence and low-level background noise produce zero false activation', () => {
    const silenceScores = runSequence([-100, -100, -100, -100, -100]);
    expect(Math.max(...silenceScores)).toBe(0);

    const bgNoiseScores = runSequence([-57, -56, -58, -56, -57]);
    expect(Math.max(...bgNoiseScores)).toBe(0);
  });

  it('3 & 4. Normal speech stays moderate while loud speech scores higher', () => {
    const normalSpeech = runSequence(Array(15).fill(-36));
    const loudSpeech = runSequence(Array(15).fill(-20));
    expect(normalSpeech[normalSpeech.length - 1]!).toBeGreaterThan(20);
    expect(loudSpeech[loudSpeech.length - 1]!).toBeGreaterThan(normalSpeech[normalSpeech.length - 1]!);
  });

  it('5 & 6. Short scream responds fast and sustained scream holds high score', () => {
    // 5 frames (~80ms) of -6 dBFS scream
    const shortScream = runSequence([-56, -56, -6, -6, -6, -6, -6, -56, -56, -56]);
    expect(shortScream[6]!).toBeGreaterThan(75);
    // Natural release decay (not snapping to 0 immediately)
    expect(shortScream[7]!).toBeGreaterThan(50);

    const sustained = runSequence(Array(20).fill(-4));
    expect(sustained[19]!).toBeGreaterThan(85);
    expect(sustained[19]!).toBeLessThanOrEqual(100);
  });

  it('7 & 8. Sudden loud peak and clipping stay bounded <= 100 and flag clipping', () => {
    const samples = new Float32Array([0.99, 1.0, -1.0, 0.99]);
    const rms = calculateRms(samples);
    const { isClipping } = calculatePeak(samples);
    expect(isClipping).toBe(true);

    const scores = runSequence([rmsToDbfs(rms), rmsToDbfs(rms), rmsToDbfs(rms)]);
    expect(Math.max(...scores)).toBeLessThanOrEqual(100);
  });

  it('9. Unstable ambient noise is flagged as UNSTABLE during calibration', () => {
    const unstable = calculateCalibrationBaseline(
      [0.001, 0.02, 0.002, 0.03, 0.001],
      [2, 22, 4, 26, 2]
    );
    expect(unstable.quality).toBe('UNSTABLE');
    expect(unstable.noiseVariation).toBeGreaterThan(4.5);
  });

  it('10, 11 & 12. Multiple sources, recalibration, and repeated sessions preserve accuracy', () => {
    const noisyPreset = ENVIRONMENT_PRESETS.NOISY;
    // Ambient bleed (-52 dBFS -> ~13.3%) stays gated under Noisy preset (gate 15)
    const ambientOnly = runSequence(Array(10).fill(-52), 16, noisyPreset);
    expect(Math.max(...ambientOnly)).toBe(0);

    // Scream over ambient (-5 dBFS) breaks through cleanly
    const screamOverAmbient = runSequence([-52, -52, -5, -5, -5, -5], 16, noisyPreset);
    expect(Math.max(...screamOverAmbient)).toBeGreaterThan(60);

    // Repeated game sessions reset peak cleanly
    const ctrl = new SessionController();
    ctrl.configure(3, 5);
    ctrl.start(0);
    ctrl.tick(3000);
    ctrl.ingestSample(94.2);
    ctrl.tick(8000);
    ctrl.tick(8600);
    expect(ctrl.getSnapshot(8600).result?.finalPeak).toBe(94.2);

    ctrl.replay(9000);
    expect(ctrl.getSnapshot(9000).sessionPeak).toBe(0);
  });
});
