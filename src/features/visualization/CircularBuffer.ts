/**
 * Fixed-capacity circular buffer backed by Float32Array.
 * Guarantees O(1) writes and bounded memory for long-running live events.
 */
export class CircularBuffer {
  private readonly data: Float32Array;
  private head = 0;
  private count = 0;

  constructor(public readonly capacity: number) {
    if (capacity <= 0) {
      throw new Error('CircularBuffer capacity must be greater than 0');
    }
    this.data = new Float32Array(capacity);
  }

  push(value: number): void {
    this.data[this.head] = value;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) {
      this.count++;
    }
  }

  clear(): void {
    this.data.fill(0);
    this.head = 0;
    this.count = 0;
  }

  get length(): number {
    return this.count;
  }

  /**
   * Copies chronological samples (oldest -> newest) into a caller-provided buffer
   * to avoid per-frame allocations inside requestAnimationFrame.
   */
  copyTo(target: Float32Array): number {
    const n = Math.min(this.count, target.length);
    const start = (this.head - n + this.capacity) % this.capacity;
    for (let i = 0; i < n; i++) {
      target[i] = this.data[(start + i) % this.capacity] ?? 0;
    }
    return n;
  }
}
