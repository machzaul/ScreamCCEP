import React, { useEffect, useRef } from 'react';
import { SessionState } from '../../types/scream';
import { BY, hw, yFor } from './heroGeometry';

interface HeroFxCanvasProps {
  sessionState: SessionState;
  fillFraction: number;
  dip: boolean;
  capPopped: boolean;
  shakeRef: React.RefObject<HTMLDivElement | null>;
  stageRef: React.RefObject<HTMLDivElement | null>;
  onTierBurst?: (tier: number) => void;
}

interface BoltNode {
  P: [number, number][];
  br: BoltNode[];
}

interface ActiveBolt {
  b: BoltNode;
  w: number;
  life: number;
  flick: boolean;
  hot?: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  l: number;
  s: number;
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  foam: boolean;
  l: number;
}

function mkBolt(x1: number, y1: number, x2: number, y2: number, rough: number, depth: number): BoltNode {
  let P: [number, number][] = [
    [x1, y1],
    [x2, y2],
  ];
  for (let it = 0; it < 6; it++) {
    const N: [number, number][] = [P[0]!];
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, ay] = P[i]!;
      const [bx2, by] = P[i + 1]!;
      const len = Math.hypot(bx2 - ax, by - ay);
      const nx = -(by - ay) / (len || 1);
      const ny = (bx2 - ax) / (len || 1);
      const o = (Math.random() - 0.5) * len * rough;
      N.push([(ax + bx2) / 2 + nx * o, (ay + by) / 2 + ny * o], P[i + 1]!);
    }
    P = N;
  }
  const br: BoltNode[] = [];
  if (depth > 0) {
    const count = 2 + Math.random() * 2;
    for (let i = 0; i < count; i++) {
      const k = (4 + Math.random() * (P.length - 8)) | 0;
      const [sx, sy] = P[k] ?? P[0]!;
      const ang = Math.atan2(y2 - y1, x2 - x1) + (Math.random() - 0.5) * 1.6;
      const L = Math.hypot(x2 - x1, y2 - y1) * (0.25 + Math.random() * 0.35);
      br.push(mkBolt(sx, sy, sx + Math.cos(ang) * L, sy + Math.sin(ang) * L, rough * 1.1, depth - 1));
    }
  }
  return { P, br };
}

function strokeBolt(g: CanvasRenderingContext2D, b: BoltNode, w: number, a: number, hot?: boolean) {
  const path = () => {
    g.beginPath();
    b.P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  };
  g.lineJoin = 'round';
  g.lineCap = 'round';
  if (hot) {
    g.save();
    g.globalCompositeOperation = 'source-over';
    path();
    g.strokeStyle = `rgba(255,120,110,${a * 0.55})`;
    g.lineWidth = w * 7;
    g.shadowColor = '#ff3030';
    g.shadowBlur = 34;
    g.stroke();

    path();
    g.strokeStyle = `rgba(255,240,235,${a * 0.6})`;
    g.lineWidth = w * 3.4;
    g.shadowColor = '#fff';
    g.shadowBlur = 20;
    g.stroke();

    path();
    g.strokeStyle = `rgba(255,255,255,${a})`;
    g.lineWidth = w * 1.6;
    g.shadowColor = '#ffd0c8';
    g.shadowBlur = 12;
    g.stroke();
    g.restore();
    b.br.forEach((c) => strokeBolt(g, c, w * 0.6, a * 0.85, true));
    return;
  }

  path();
  g.strokeStyle = `rgba(255,40,40,${a * 0.35})`;
  g.lineWidth = w * 9;
  g.shadowColor = '#ff1a1a';
  g.shadowBlur = 40;
  g.stroke();

  path();
  g.strokeStyle = `rgba(255,110,100,${a * 0.8})`;
  g.lineWidth = w * 3.2;
  g.shadowBlur = 18;
  g.stroke();

  path();
  g.strokeStyle = `rgba(255,250,245,${a})`;
  g.lineWidth = w;
  g.shadowBlur = 6;
  g.stroke();

  b.br.forEach((c) => strokeBolt(g, c, w * 0.55, a * 0.85));
}

export const HeroFxCanvas: React.FC<HeroFxCanvasProps> = ({
  sessionState,
  fillFraction,
  dip,
  capPopped,
  shakeRef,
  stageRef,
  onTierBurst,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ sessionState, fillFraction, dip, capPopped, onTierBurst });
  stateRef.current = { sessionState, fillFraction, dip, capPopped, onTierBurst };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;

    let sparks: Spark[] = [];
    let bolts: ActiveBolt[] = [];
    let drops: Drop[] = [];
    let flash = 0;
    let kick = 0;
    let lastTier = 0;
    let geyser = 0;
    let dipY = 0;
    let lastCapPopped = false;
    let lastState: SessionState = stateRef.current.sessionState;
    let lastTs = performance.now();
    let rafId = 0;

    const spawnArc = (v: number, byOffset: number) => {
      const bx = 960;
      const s = Math.random() < 0.5 ? -1 : 1;
      const yy = 120 + Math.random() * 700;
      const ex = bx + s * hw(yy) - 2 * s;
      const sy = byOffset + yy;
      const L = 160 + Math.random() * 320 * (0.5 + v);
      const ang = (s > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.3;
      bolts.push({
        b: mkBolt(ex, sy, ex + Math.cos(ang) * L, sy + Math.sin(ang) * L, 0.42, 1),
        w: 1.6 + v * 2.2,
        life: 0.12 + Math.random() * 0.16,
        flick: true,
      });
    };

    const burst = (n: number, y: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 6 + Math.random() * 16;
        sparks.push({
          x: 960 + (Math.random() - 0.5) * 60,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 4,
          l: 1,
          s: 2 + Math.random() * 3,
        });
      }
      flash = Math.max(flash, 0.55);
      kick = 22;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const {
        sessionState: st,
        fillFraction: v,
        dip: isDipped,
        capPopped: isCapPopped,
        onTierBurst: tierCb,
      } = stateRef.current;

      const targetDipY = isDipped ? 195 : 0;
      dipY += (targetDipY - dipY) * Math.min(1, dt * 10);
      const byOffset = BY + dipY;

      if (st === 'COUNTDOWN' && lastState !== st) {
        lastTier = 0;
        geyser = 0;
      }
      if (!isCapPopped && v < 0.4) {
        lastTier = 0;
      }
      lastState = st;

      g.clearRect(0, 0, 1920, 1080);
      const bx = 960;
      const top = byOffset + yFor(v);

      // Trigger 100% burst + cola geyser exactly once per celebration cycle
      if (isCapPopped && !lastCapPopped) {
        geyser = 1.6;
        kick = 26;
        burst(70, byOffset + yFor(1));
        tierCb?.(3);
      }
      lastCapPopped = isCapPopped;

      if (st === 'RUNNING' || ((st === 'IDLE' || st === 'READY') && v > 0.05)) {
        if (v > 0.3 && Math.random() < (v - 0.3) * 0.12) {
          spawnArc(v, byOffset);
        }
        if (Math.random() < 0.1 + v * 0.45) {
          sparks.push({
            x: bx + (Math.random() - 0.5) * 2 * hw(yFor(v) - 10) * 0.8,
            y: top,
            vx: (Math.random() - 0.5) * 8,
            vy: -4 - Math.random() * 12 * v,
            l: 1,
            s: 2 + Math.random() * 2.5,
          });
        }
        const tier = v >= 0.98 ? 3 : v >= 0.75 ? 2 : v >= 0.5 ? 1 : 0;
        if (tier > lastTier && tier < 3) {
          burst(tier === 2 ? 60 : 40, top);
          tierCb?.(tier);
        }
        lastTier = Math.max(lastTier, tier);
      }

      if (geyser > 0) {
        geyser -= dt;
        const n = 10 + geyser * 8;
        for (let i = 0; i < n; i++) {
          drops.push({
            x: 960 + (Math.random() - 0.5) * 26,
            y: byOffset + 30,
            vx: (Math.random() - 0.5) * (6 + 10 * Math.random()),
            vy: -(14 + Math.random() * 24) * (0.55 + 0.45 * Math.min(1, geyser / 1.6)),
            r: 2 + Math.random() * 6,
            foam: Math.random() < 0.35,
            l: 1,
          });
        }
      }

      drops = drops.filter((p) => p.y < 1120 && (p.l -= 0.006) > 0);
      drops.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.75;
        p.vx *= 0.99;
        g.fillStyle = p.foam ? `rgba(246,230,206,${p.l})` : `rgba(96,36,12,${p.l * 0.95})`;
        g.beginPath();
        g.ellipse(
          p.x,
          p.y,
          p.r,
          p.r * (1 + Math.min(1.2, Math.abs(p.vy) / 30)),
          Math.atan2(p.vy, p.vx) - Math.PI / 2,
          0,
          Math.PI * 2,
        );
        g.fill();
        if (!p.foam) {
          g.fillStyle = `rgba(255,214,170,${p.l * 0.55})`;
          g.beginPath();
          g.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.3, 0, Math.PI * 2);
          g.fill();
        }
      });

      g.save();
      g.globalCompositeOperation = 'lighter';
      bolts = bolts.filter((o) => (o.life -= dt) > 0);
      bolts.forEach((o) => {
        const a = o.flick ? (Math.random() < (o.hot ? 0.12 : 0.25) ? 0.45 : 1) : 0.9;
        strokeBolt(g, o.b, o.w, a * Math.min(1, o.life * 8), o.hot);
        if (o.flick && Math.random() < 0.3 && o.b.P.length > 1) {
          const pFirst = o.b.P[0]!;
          const pLast = o.b.P[o.b.P.length - 1]!;
          o.b = mkBolt(
            pFirst[0],
            pFirst[1],
            pLast[0],
            pLast[1],
            0.38,
            o.b.br.length ? 1 : 0,
          );
        }
      });
      g.shadowBlur = 0;

      sparks = sparks.filter((p) => (p.l -= 0.018) > 0);
      sparks.forEach((p) => {
        const ox = p.x;
        const oy = p.y;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35;
        p.vx *= 0.985;
        g.strokeStyle = `rgba(255,${(190 + Math.random() * 60) | 0},150,${p.l})`;
        g.lineWidth = p.s;
        g.beginPath();
        g.moveTo(ox, oy);
        g.lineTo(p.x - p.vx * 1.5, p.y - p.vy * 1.5);
        g.stroke();
      });
      g.restore();

      if (flash > 0) {
        g.fillStyle = `rgba(255,${(200 - flash * 120) | 0},${(190 - flash * 150) | 0},${flash * 0.55})`;
        g.fillRect(0, 0, 1920, 1080);
        flash = Math.max(0, flash - dt * 2.6);
      }

      // Stage glow & screen shake
      if (stageRef.current) {
        const energy = st === 'RUNNING' ? v : st === 'RESULT' || st === 'FINISHING' ? v * 0.85 : 0;
        stageRef.current.style.setProperty('--g', (0.28 + energy * 0.55).toFixed(3));
        stageRef.current.style.setProperty('--pe', energy.toFixed(3));
      }
      if (shakeRef.current) {
        const sh = (st === 'RUNNING' ? Math.max(0, v - 0.55) * 9 : 0) + kick;
        kick = Math.max(0, kick - dt * 55);
        shakeRef.current.style.transform =
          sh > 0.2 ? `translate(${((Math.random() - 0.5) * sh).toFixed(1)}px,${((Math.random() - 0.5) * sh).toFixed(1)}px)` : '';
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [shakeRef, stageRef]);

  return <canvas id="fx" ref={canvasRef} width={1920} height={1080} />;
};
