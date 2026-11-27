import type { CircularBuffer } from './CircularBuffer';

export interface GraphRenderOptions {
  width: number;
  height: number;
  dpr: number;
  peakValue: number;
  noiseThreshold: number;
  isRecording: boolean;
}

/**
 * Pure Canvas 2D renderer for the real-time scream intensity graph.
 * Uses a caller-owned scratch Float32Array to guarantee zero heap allocations per frame.
 */
export function renderIntensityGraph(
  ctx: CanvasRenderingContext2D,
  buffer: CircularBuffer,
  scratch: Float32Array,
  options: GraphRenderOptions
): void {
  const { width, height, dpr, peakValue, noiseThreshold, isRecording } = options;
  if (width <= 0 || height <= 0) return;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  const padTop = 20;
  const padBottom = 18;
  const plotHeight = Math.max(1, height - padTop - padBottom);

  const valueToY = (val: number): number => {
    const clamped = Math.max(0, Math.min(100, val));
    return padTop + plotHeight * (1 - clamped / 100);
  };

  // 1. Subtle horizontal reference grid (25%, 50%, 75%, 100%)
  ctx.lineWidth = 1;
  ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';

  const gridLevels = [25, 50, 75, 100];
  for (const level of gridLevels) {
    const y = Math.round(valueToY(level)) + 0.5;
    ctx.strokeStyle = level === 100 ? 'rgba(255, 46, 99, 0.22)' : 'rgba(56, 189, 248, 0.1)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.fillText(`${level}`, 10, y - 9);
  }

  // 2. Noise threshold guide line (subtle)
  if (noiseThreshold > 0) {
    const gateY = valueToY(noiseThreshold);
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, gateY);
    ctx.lineTo(width, gateY);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Copy samples from ring buffer
  const count = buffer.copyTo(scratch);
  if (count > 1) {
    const stepX = width / Math.max(1, buffer.capacity - 1);
    const startX = width - (count - 1) * stepX;

    // Vertical gradient matching intensity tiers
    const strokeGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotHeight);
    strokeGrad.addColorStop(0.0, '#ff2e63');
    strokeGrad.addColorStop(0.22, '#f59e0b');
    strokeGrad.addColorStop(0.45, '#10b981');
    strokeGrad.addColorStop(1.0, '#00e5ff');

    const fillGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotHeight);
    fillGrad.addColorStop(0.0, 'rgba(255, 46, 99, 0.28)');
    fillGrad.addColorStop(0.35, 'rgba(16, 185, 129, 0.16)');
    fillGrad.addColorStop(1.0, 'rgba(0, 229, 255, 0.02)');

    // Build smooth curve path
    ctx.beginPath();
    const firstX = startX;
    const firstY = valueToY(scratch[0] ?? 0);
    ctx.moveTo(firstX, firstY);

    for (let i = 1; i < count; i++) {
      const prevX = startX + (i - 1) * stepX;
      const prevY = valueToY(scratch[i - 1] ?? 0);
      const currX = startX + i * stepX;
      const currY = valueToY(scratch[i] ?? 0);
      const midX = (prevX + currX) * 0.5;
      const midY = (prevY + currY) * 0.5;
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
    }
    const lastX = startX + (count - 1) * stepX;
    const lastY = valueToY(scratch[count - 1] ?? 0);
    ctx.lineTo(lastX, lastY);

    // Stroke with subtle neon glow
    ctx.save();
    ctx.strokeStyle = strokeGrad;
    ctx.lineWidth = isRecording ? 3.5 : 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = isRecording ? 'rgba(0, 229, 255, 0.55)' : 'rgba(0, 229, 255, 0.25)';
    ctx.shadowBlur = isRecording ? 12 : 6;
    ctx.stroke();
    ctx.restore();

    // Area fill under curve
    ctx.lineTo(lastX, padTop + plotHeight);
    ctx.lineTo(firstX, padTop + plotHeight);
    ctx.closePath();
    ctx.fillStyle = fillGrad;
    ctx.fill();

    // Active head dot
    ctx.beginPath();
    ctx.arc(lastX, lastY, isRecording ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = (scratch[count - 1] ?? 0) >= 88 ? '#ff2e63' : '#00e5ff';
    ctx.fill();
  }

  // 4. Session Peak Hold line
  if (peakValue > 0.5) {
    const peakY = valueToY(peakValue);
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#ff2e63';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, peakY);
    ctx.lineTo(width, peakY);
    ctx.stroke();

    // Peak label pill on right edge
    const label = `PEAK ${peakValue.toFixed(1)}`;
    const textW = ctx.measureText(label).width;
    const pillW = textW + 16;
    const pillH = 20;
    const pillX = Math.max(8, width - pillW - 12);
    const pillY = Math.max(4, peakY - pillH - 4);

    ctx.fillStyle = 'rgba(255, 46, 99, 0.92)';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 4);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, pillX + 8, pillY + pillH / 2 + 0.5);
    ctx.restore();
  }

  ctx.restore();
}
