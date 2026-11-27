/**
 * AudioWorkletProcessor running on the dedicated Web Audio rendering thread.
 * Accumulates 128-sample quanta into ~16ms windows and posts compact
 * { rms, peak, isClipping } telemetry to the main thread.
 */
class ScreamMeterProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._sumSq = 0;
    this._peak = 0;
    this._clipCount = 0;
    this._sampleCount = 0;
    this._windowSize = 768; // ~16ms at 48kHz
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0) return true;

    const channel = input[0];
    if (!channel || channel.length === 0) return true;

    for (let i = 0; i < channel.length; i++) {
      const sample = channel[i];
      this._sumSq += sample * sample;
      const abs = Math.abs(sample);
      if (abs > this._peak) this._peak = abs;
      if (abs >= 0.99) this._clipCount++;
      this._sampleCount++;
    }

    if (this._sampleCount >= this._windowSize) {
      const rms = Math.sqrt(this._sumSq / this._sampleCount);
      this.port.postMessage({
        rms,
        peak: Math.min(1, this._peak),
        isClipping: this._clipCount >= 2,
      });
      this._sumSq = 0;
      this._peak = 0;
      this._clipCount = 0;
      this._sampleCount = 0;
    }

    return true;
  }
}

registerProcessor('scream-meter-processor', ScreamMeterProcessor);
