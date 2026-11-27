import React, { useEffect, useMemo, useRef } from 'react';
import { SessionState } from '../../types/scream';
import { BOT, CX, PK, PROF, curve, hw, yFor } from './heroGeometry';

interface HeroBottleProps {
  sessionState: SessionState;
  fillFraction: number; // 0..1
  liveLevel: number; // 0..1
  crownState: 'idle' | 'go' | 'out';
  capPopped: boolean;
}

const SVGNS = 'http://www.w3.org/2000/svg';
const NC = 23;
const CR = 59;
const NF = 14;
const LX0 = 78;
const LW = 204;
const NS = 34;
const SW = LW / NS;

interface BubbleItem {
  el: SVGCircleElement;
  x: number;
  y: number;
  r: number;
  s: number;
}

interface StripItem {
  g: SVGGElement;
  i: number;
  cx: number;
}

interface CapFly {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  done: boolean;
}

export const HeroBottle: React.FC<HeroBottleProps> = ({
  sessionState,
  fillFraction,
  liveLevel,
  crownState,
  capPopped,
}) => {
  const capRidgesRef = useRef<SVGGElement>(null);
  const capGRef = useRef<SVGGElement>(null);
  const capPathRef = useRef<SVGPathElement>(null);
  const flutesRef = useRef<SVGGElement>(null);
  const lblStripsRef = useRef<SVGGElement>(null);
  const podSide1Ref = useRef<SVGGElement>(null);
  const podSide2Ref = useRef<SVGGElement>(null);
  const liquidRef = useRef<SVGPathElement>(null);
  const foamRef = useRef<SVGPathElement>(null);
  const bubblesRef = useRef<SVGGElement>(null);
  const ticksRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef({ sessionState, fillFraction, liveLevel, capPopped });
  stateRef.current = { sessionState, fillFraction, liveLevel, capPopped };

  const { outlinePath, hiLPath, hiRPath } = useMemo(() => {
    const Rpts = PROF.map(([y, w]) => [CX + w, y] as const);
    const Lpts = PROF.map(([y, w]) => [CX - w, y] as const).reverse();
    const lastW = PROF[PROF.length - 1]![1];
    const lEnd = Lpts[Lpts.length - 1]!;
    const rStart = Rpts[0]!;
    const lStart = Lpts[0]!;
    const outline = `M${lEnd[0]},${lEnd[1]} L${rStart[0]},${rStart[1]}${curve(Rpts)} A${lastW},${(lastW * PK).toFixed(1)} 0 0 1 ${lStart[0]},${lStart[1]}${curve(Lpts)} Z`;

    const strip = (f1: number, f2: number, y1: number, y2: number) => {
      const A: [number, number][] = [];
      const B: [number, number][] = [];
      for (let y = y1; y <= y2; y += 10) {
        A.push([CX + f1 * hw(y), y]);
        B.unshift([CX + f2 * hw(y), y]);
      }
      const a0 = A[0]!;
      const b0 = B[0]!;
      return `M${a0[0]},${a0[1]}${curve(A)} L${b0[0]},${b0[1]}${curve(B)} Z`;
    };

    return {
      outlinePath: outline,
      hiLPath: strip(-0.8, -0.64, 60, 840),
      hiRPath: strip(0.68, 0.76, 150, 820),
    };
  }, []);

  const labelClipRects = useMemo(
    () =>
      Array.from({ length: NS }, (_, k) => ({
        id: `ls${k}`,
        x: Number((LX0 + k * SW - 0.35).toFixed(2)),
        y: 322,
        width: Number((SW + 0.7).toFixed(2)),
        height: 170,
      })),
    [],
  );

  useEffect(() => {
    const capRidgesEl = capRidgesRef.current;
    const flutesEl = flutesRef.current;
    const lblStripsEl = lblStripsRef.current;
    const podSide1El = podSide1Ref.current;
    const podSide2El = podSide2Ref.current;
    const bubblesEl = bubblesRef.current;
    if (!capRidgesEl || !flutesEl || !lblStripsEl || !podSide1El || !podSide2El || !bubblesEl) {
      return;
    }

    // Clear on mount/remount
    capRidgesEl.innerHTML = '';
    flutesEl.innerHTML = '';
    lblStripsEl.innerHTML = '';
    podSide1El.innerHTML = '';
    podSide2El.innerHTML = '';
    bubblesEl.innerHTML = '';

    const capRidgeEls: SVGLineElement[] = [];
    for (let k = 0; k < NC; k++) {
      const l = document.createElementNS(SVGNS, 'line');
      capRidgesEl.appendChild(l);
      capRidgeEls.push(l);
    }

    const strips: StripItem[] = [];
    for (let i = 0; i < 2; i++) {
      for (let k = 0; k < NS; k++) {
        const g = document.createElementNS(SVGNS, 'g');
        const u = document.createElementNS(SVGNS, 'use');
        u.setAttribute('href', '#lblArt');
        u.setAttribute('clip-path', `url(#ls${k})`);
        g.appendChild(u);
        lblStripsEl.appendChild(g);
        strips.push({ g, i, cx: LX0 + (k + 0.5) * SW });
      }
    }

    const fluteEls: SVGPathElement[] = [];
    for (let k = 0; k < NF; k++) {
      const pth = document.createElementNS(SVGNS, 'path');
      flutesEl.appendChild(pth);
      fluteEls.push(pth);
    }

    const mkRect = (parent: SVGGElement, height: number, fill: string) => {
      const r = document.createElementNS(SVGNS, 'rect');
      r.setAttribute('y', '0');
      r.setAttribute('height', String(height));
      r.setAttribute('rx', '2');
      r.setAttribute('fill', fill);
      parent.appendChild(r);
      return r;
    };

    const s1 = Array.from({ length: 16 }, () => mkRect(podSide1El, 18, '#ffd0d0'));
    const s2 = Array.from({ length: 20 }, () => mkRect(podSide2El, 12, '#ff8a8a'));

    const bubbles: BubbleItem[] = [];
    for (let i = 0; i < 26; i++) {
      const c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('fill', 'rgba(255,232,205,.6)');
      bubblesEl.appendChild(c);
      bubbles.push({
        el: c,
        x: 90 + Math.random() * 180,
        y: BOT - Math.random() * 700,
        r: 2 + Math.random() * 5,
        s: 0.6 + Math.random() * 1.6,
      });
    }

    const capDraw = (ph: number) => {
      const pts: [number, number, number][] = [];
      for (let k = 0; k < NC * 2; k++) {
        const a = ph + (k * Math.PI) / NC;
        const c = Math.cos(a);
        if (c > 0) pts.push([CX + Math.sin(a) * CR, k % 2 ? 33 : 28, c]);
      }
      pts.sort((p, q) => q[0] - p[0]);
      let d = 'M121,15 Q121,3 134,3 L226,3 Q239,3 239,15 L239,28';
      pts.forEach(([x, y]) => {
        d += ` L${x.toFixed(1)},${y}`;
      });
      d += ' L121,28 Z';
      capPathRef.current?.setAttribute('d', d);

      capRidgeEls.forEach((el, k) => {
        const a = ph + (k * 2 * Math.PI) / NC + Math.PI / NC;
        const c = Math.cos(a);
        if (c <= 0.05) {
          el.setAttribute('stroke-opacity', '0');
          return;
        }
        const x = (CX + Math.sin(a) * CR).toFixed(1);
        el.setAttribute('x1', x);
        el.setAttribute('x2', x);
        el.setAttribute('y1', '13');
        el.setAttribute('y2', '31');
        el.setAttribute('stroke', '#6a0008');
        el.setAttribute('stroke-width', (0.6 + 1.4 * c).toFixed(2));
        el.setAttribute('stroke-opacity', (0.55 * c).toFixed(2));
      });
    };

    const podDraw = (ph: number) => {
      const side = (arr: SVGRectElement[], rx: number, ry: number, cy: number, top: number, w: number) =>
        arr.forEach((el, k) => {
          const a = ph + (k * 2 * Math.PI) / arr.length;
          const c = Math.cos(a);
          if (c <= 0.04) {
            el.setAttribute('opacity', '0');
            return;
          }
          const x = 320 + Math.sin(a) * rx;
          const yb = cy + c * ry;
          el.setAttribute('x', (x - (w * c) / 2).toFixed(1));
          el.setAttribute('width', (w * c).toFixed(2));
          el.setAttribute('y', (yb + top).toFixed(1));
          el.setAttribute('opacity', (0.55 * c).toFixed(2));
        });
      side(s1, 210, 24, 40, 6, 7);
      side(s2, 280, 30, 92, 6, 8);
    };

    const spinDraw = (ph: number) => {
      capDraw(ph);
      podDraw(ph);
      fluteEls.forEach((el, k) => {
        const a = ph + (k * 2 * Math.PI) / NF;
        const c = Math.cos(a);
        const s = Math.sin(a);
        if (c <= 0.02) {
          el.setAttribute('d', '');
          return;
        }
        const P: [number, number][] = [];
        for (let y = 640; y <= 846; y += 14) P.push([CX + s * hw(y) * 0.96, y]);
        const p0 = P[0]!;
        el.setAttribute('d', `M${p0[0]},${p0[1]}${curve(P)}`);
        el.setAttribute('stroke-opacity', (0.2 * Math.pow(c, 0.6)).toFixed(3));
        el.setAttribute('stroke-width', (0.8 + 1.6 * c).toFixed(2));
      });

      const R = hw(402);
      strips.forEach((st) => {
        const a = ph + st.i * Math.PI + (st.cx - CX) / R;
        const c = Math.cos(a);
        if (c <= 0.015) {
          st.g.setAttribute('display', 'none');
          return;
        }
        st.g.removeAttribute('display');
        st.g.setAttribute(
          'transform',
          `translate(${(CX + Math.sin(a) * R).toFixed(2)},0) scale(${c.toFixed(4)},1) translate(${(-st.cx).toFixed(2)},0)`,
        );
        st.g.setAttribute('opacity', Math.min(1, Math.pow(c, 0.55) * 1.15).toFixed(3));
      });
    };

    let ph = 0;
    let shown = 0;
    let prev = 0;
    let lastCapPopped = false;
    let capFly: CapFly | null = null;
    let lastTs = performance.now();
    let rafId = 0;

    spinDraw(0);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now / 1000;
      const { sessionState: st, fillFraction: targetFill, liveLevel: lvl, capPopped: popped } = stateRef.current;

      // Spin on idle/ready, gently hold front-facing during active game
      if (st === 'IDLE' || st === 'READY') {
        ph = (ph + dt * 0.65) % (Math.PI * 2);
        spinDraw(ph);
      } else if (ph !== 0) {
        ph = 0;
        spinDraw(0);
      }

      // Cap pop trigger / reset
      if (popped && !lastCapPopped) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        capFly = {
          x: 0,
          y: 0,
          vx: dir * (10 + Math.random() * 4),
          vy: -10 - Math.random() * 3,
          r: 0,
          vr: dir * (9 + Math.random() * 7),
          done: false,
        };
      } else if (!popped && lastCapPopped) {
        capFly = null;
        capGRef.current?.removeAttribute('transform');
        capGRef.current?.removeAttribute('visibility');
      }
      lastCapPopped = popped;

      if (capFly && !capFly.done) {
        const k = dt * 60;
        capFly.x += capFly.vx * k;
        capFly.y += capFly.vy * k;
        capFly.vy += 0.42 * k;
        capFly.r += capFly.vr * k;
        capGRef.current?.setAttribute(
          'transform',
          `translate(${capFly.x.toFixed(1)} ${capFly.y.toFixed(1)}) rotate(${capFly.r.toFixed(1)} 180 18)`,
        );
        if (capFly.y > 1150) {
          capFly.done = true;
          capGRef.current?.setAttribute('visibility', 'hidden');
        }
      }

      // Liquid smoothing & ripple
      shown += (targetFill - shown) * Math.min(1, dt * 10);
      const vel = Math.abs(shown - prev);
      prev = shown;

      const y = yFor(shown);
      const amp = 3 + 12 * Math.min(1, (st === 'RUNNING' ? lvl : 0) + vel * 6);
      const W = hw(y) + 2;
      const ry = W * PK;
      const fp: string[] = [];
      let d = `M0,${BOT + 20} L0,${y}`;
      for (let x = 0; x <= 360; x += 8) {
        const u = Math.max(-1, Math.min(1, (x - CX) / W));
        const arc = -ry * Math.sqrt(1 - u * u) * 0.6;
        const yy = (y + arc + Math.sin(x / 38 + t * 5) * amp + Math.sin(x / 17 - t * 7) * amp * 0.4).toFixed(1);
        d += ` L${x},${yy}`;
        fp.push(`${x},${yy}`);
      }
      d += ` L360,${BOT + 20} Z`;
      liquidRef.current?.setAttribute('d', shown > 0.002 ? d : '');
      foamRef.current?.setAttribute('d', shown > 0.002 && shown < 0.995 ? `M${fp.join(' L')}` : '');

      bubbles.forEach((b) => {
        b.y -= b.s * (1 + shown * 3);
        if (b.y < y + 8) b.y = BOT - Math.random() * 40;
        b.el.setAttribute('cx', String(b.x + Math.sin(t * 3 + b.r) * 4));
        b.el.setAttribute('cy', String(b.y));
        b.el.setAttribute('r', shown > 0.02 ? String(b.r) : '0');
      });

      if (ticksRef.current) {
        const tickEls = ticksRef.current.querySelectorAll<HTMLElement>('.tick');
        tickEls.forEach((el) => {
          const tv = Number(el.dataset.v ?? '1');
          el.classList.toggle('hit', shown >= tv - 0.001);
        });
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <>
      <div className="podium" id="podium">
        <svg viewBox="0 0 640 150" width="640" height="150">
          <defs>
            <linearGradient id="pSide" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#2a0207" />
              <stop offset=".18" stopColor="#7a0a12" />
              <stop offset=".38" stopColor="#d8202a" />
              <stop offset=".46" stopColor="#ff8a8a" />
              <stop offset=".54" stopColor="#c0141e" />
              <stop offset=".82" stopColor="#5a050c" />
              <stop offset="1" stopColor="#1c0105" />
            </linearGradient>
            <linearGradient id="pSide2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#120103" />
              <stop offset=".25" stopColor="#4a0710" />
              <stop offset=".45" stopColor="#9a1018" />
              <stop offset=".52" stopColor="#d66a6a" />
              <stop offset=".6" stopColor="#7a0a12" />
              <stop offset=".8" stopColor="#3a0409" />
              <stop offset="1" stopColor="#120103" />
            </linearGradient>
            <radialGradient id="pTop" cx=".5" cy=".5" r=".5">
              <stop offset="0" stopColor="#ff3b3b" stopOpacity=".55" />
              <stop offset=".35" stopColor="#8a0a12" stopOpacity=".9" />
              <stop offset="1" stopColor="#1c0205" />
            </radialGradient>
            <radialGradient id="pTop2" cx=".5" cy=".5" r=".5">
              <stop offset="0" stopColor="#5a0810" />
              <stop offset="1" stopColor="#200206" />
            </radialGradient>
            <filter id="pGlow" x="-20%" y="-60%" width="140%" height="220%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>
          <path d="M40,92 L40,116 A280,30 0 0 0 600,116 L600,92 Z" fill="url(#pSide2)" />
          <ellipse cx="320" cy="92" rx="280" ry="30" fill="url(#pTop2)" />
          <ellipse cx="320" cy="92" rx="280" ry="30" fill="none" stroke="#ff2b36" strokeWidth="2" opacity=".5" />
          <path d="M40,116 A280,30 0 0 0 600,116" fill="none" stroke="#ff2b36" strokeWidth="1.5" opacity=".35" />
          <g ref={podSide2Ref} />
          <path d="M110,40 L110,72 A210,24 0 0 0 530,72 L530,40 Z" fill="url(#pSide)" />
          <path d="M110,72 A210,24 0 0 0 530,72" fill="none" stroke="#ff6a6a" strokeWidth="2" opacity=".5" />
          <g ref={podSide1Ref} />
          <ellipse className="pRing" cx="320" cy="40" rx="210" ry="24" fill="none" stroke="#ff2b36" strokeWidth="6" filter="url(#pGlow)" />
          <ellipse cx="320" cy="40" rx="210" ry="24" fill="url(#pTop)" />
          <ellipse cx="320" cy="40" rx="210" ry="24" fill="none" stroke="#ffb3b3" strokeWidth="2" opacity=".8" />
          <ellipse cx="320" cy="40" rx="150" ry="15" fill="none" stroke="#fff" strokeWidth="1" opacity=".18" />
          <ellipse className="pCore" cx="320" cy="40" rx="120" ry="12" fill="#ff4040" opacity=".25" filter="url(#pGlow)" />
          <ellipse cx="320" cy="37" rx="100" ry="12" fill="#000" opacity=".45" filter="url(#pGlow)" />
          <rect x="150" y="54" width="340" height="3" fill="#fff" opacity=".12" />
        </svg>
      </div>

      <div className="bottle" id="bottle">
        <svg viewBox="0 0 360 860" aria-hidden="true">
          <defs>
            <clipPath id="bclip">
              <path d={outlinePath} />
            </clipPath>
            <linearGradient id="liq" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#e8d2b8" />
              <stop offset=".02" stopColor="#b07a4c" />
              <stop offset=".045" stopColor="#4a1a0a" />
              <stop offset=".25" stopColor="#2a0c05" />
              <stop offset=".7" stopColor="#170603" />
              <stop offset="1" stopColor="#0c0302" />
            </linearGradient>
            <linearGradient id="liqRim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#ff2b36" stopOpacity=".6" />
              <stop offset=".2" stopColor="#ff2b36" stopOpacity="0" />
              <stop offset=".82" stopColor="#ff2b36" stopOpacity="0" />
              <stop offset="1" stopColor="#ff2b36" stopOpacity=".6" />
            </linearGradient>
            <linearGradient id="glassG" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity=".16" />
              <stop offset=".18" stopColor="#fff" stopOpacity=".02" />
              <stop offset=".78" stopColor="#fff" stopOpacity=".02" />
              <stop offset=".92" stopColor="#fff" stopOpacity=".12" />
              <stop offset="1" stopColor="#fff" stopOpacity=".02" />
            </linearGradient>
            <g id="lblArt">
              <image
                href="/assets/hero/label-art.png"
                x="82"
                y="352"
                width="196"
                height="58.5"
                preserveAspectRatio="xMidYMid meet"
              />
              <text
                x="180"
                y="438"
                textAnchor="middle"
                fontFamily="CCEP Rhythm Narrow"
                fontWeight="800"
                fontSize="17"
                letterSpacing="3.5"
                fill="#fff"
              >
                ORIGINAL TASTE
              </text>
              <text
                x="180"
                y="459"
                textAnchor="middle"
                fontFamily="CCEP Rhythm"
                fontWeight="600"
                fontSize="9.5"
                letterSpacing=".5"
                fill="#fff"
                opacity=".85"
              >
                Delicious &amp; Refreshing
              </text>
            </g>
            <g id="lsClips">
              {labelClipRects.map((r) => (
                <clipPath key={r.id} id={r.id}>
                  <rect x={r.x} y={r.y} width={r.width} height={r.height} />
                </clipPath>
              ))}
            </g>
            <linearGradient id="lblG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f0101c" />
              <stop offset="1" stopColor="#c8000d" />
            </linearGradient>
            <linearGradient id="lblShade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#000" stopOpacity=".55" />
              <stop offset=".22" stopColor="#000" stopOpacity="0" />
              <stop offset=".3" stopColor="#fff" stopOpacity=".18" />
              <stop offset=".38" stopColor="#fff" stopOpacity="0" />
              <stop offset=".8" stopColor="#000" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity=".55" />
            </linearGradient>
            <linearGradient id="capG1" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8a0010" />
              <stop offset=".25" stopColor="#ff3b45" />
              <stop offset=".5" stopColor="#e4000f" />
              <stop offset=".85" stopColor="#9a000c" />
              <stop offset="1" stopColor="#5a0006" />
            </linearGradient>
            <filter id="neon" x="-30%" y="-10%" width="160%" height="120%">
              <feGaussianBlur stdDeviation="5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <g clipPath="url(#bclip)">
            <rect x="0" y="0" width="360" height="880" fill="rgba(70,40,45,.22)" />
            <path ref={liquidRef} id="liquid" fill="url(#liq)" />
            <use href="#liquid" fill="url(#liqRim)" />
            <path
              ref={foamRef}
              id="foam"
              fill="none"
              stroke="#f3e2c6"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity=".95"
            />
            <g ref={bubblesRef} id="bubbles" />
            <rect x="0" y="0" width="360" height="880" fill="url(#glassG)" />
            <g ref={flutesRef} id="flutes" fill="none" stroke="#fff" strokeLinecap="round" />
            <path d={hiLPath} fill="#fff" opacity=".22" />
            <path d={hiRPath} fill="#fff" opacity=".1" />
            <g id="label">
              <rect x="0" y="330" width="360" height="148" fill="url(#lblG)" />
              <rect x="0" y="330" width="360" height="3" fill="#fff" opacity=".35" />
              <rect x="0" y="475" width="360" height="3" fill="#000" opacity=".25" />
              <g ref={lblStripsRef} id="lblStrips" />
            </g>
            <rect x="0" y="330" width="360" height="148" fill="url(#lblShade)" />
          </g>

          <path d={outlinePath} fill="none" stroke="#ff2b36" strokeWidth="3.5" filter="url(#neon)" opacity=".85" />
          <path d={outlinePath} fill="none" stroke="#fff" strokeWidth="1.4" opacity=".6" />
          <g ref={capGRef} id="capG">
            <path ref={capPathRef} id="cap" fill="url(#capG1)" stroke="#7a0008" strokeWidth="1.5" />
            <g ref={capRidgesRef} id="capRidges" strokeLinecap="round" />
            <rect x="130" y="7" width="100" height="4" rx="2" fill="#fff" opacity=".35" />
          </g>
        </svg>

        <div className="ticks" ref={ticksRef} id="ticks">
          <div className="tick" data-v="0.5" style={{ top: `${yFor(0.5)}px` }}>
            Super
          </div>
          <div className="tick" data-v="0.75" style={{ top: `${yFor(0.75)}px` }}>
            Ultra
          </div>
          <div className="tick" data-v="1" style={{ top: `${yFor(1)}px` }}>
            Unstoppable
          </div>
        </div>
      </div>

      <img
        id="crown"
        src="/assets/hero/crown.webp"
        alt=""
        className={crownState === 'go' ? 'go' : crownState === 'out' ? 'out' : ''}
      />
    </>
  );
};
