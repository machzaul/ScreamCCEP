import { useEffect, useRef } from 'react';
import type { CircularBuffer } from '../../features/visualization/CircularBuffer';
import { renderIntensityGraph } from '../../features/visualization/GraphRenderer';

interface LiveGraphProps {
  bufferRef: React.RefObject<CircularBuffer>;
  sessionPeak: number;
  noiseThreshold: number;
  isRecording: boolean;
}

export function LiveGraph({
  bufferRef,
  sessionPeak,
  noiseThreshold,
  isRecording,
}: LiveGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Store latest props in refs so the rAF loop never tears down on prop updates
  const optionsRef = useRef({ sessionPeak, noiseThreshold, isRecording });
  optionsRef.current = { sessionPeak, noiseThreshold, isRecording };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth;
    let height = container.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    let scratch = new Float32Array(bufferRef.current.capacity);
    let rafId = 0;

    const draw = () => {
      const buf = bufferRef.current;
      if (scratch.length !== buf.capacity) {
        scratch = new Float32Array(buf.capacity);
      }

      const opts = optionsRef.current;
      renderIntensityGraph(ctx, buf, scratch, {
        width,
        height,
        dpr,
        peakValue: opts.sessionPeak,
        noiseThreshold: opts.noiseThreshold,
        isRecording: opts.isRecording,
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [bufferRef]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      aria-label="Real-time scream intensity graph"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
