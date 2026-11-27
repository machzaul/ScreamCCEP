export const PK = 0.114;
export const BY = 100;
export const CX = 180;
export const BOT = 860;
export const TOP = 40;
export const FILL_TOP = 80;
export const FILL_BOT = BOT;

export const PROF: ReadonlyArray<readonly [number, number]> = [
  [31, 51.6], [36, 54], [40, 56.4], [45, 58.8], [50, 60.3], [55, 61.9],
  [59, 63.5], [64, 64.3], [69, 62.7], [74, 56.4], [82, 56.4], [97, 56.4],
  [113, 57.2], [129, 58], [145, 59.6], [161, 62.7], [177, 65.9], [193, 70.7],
  [209, 76.2], [225, 81.8], [240, 87.7], [256, 93.7], [272, 99.2], [288, 105.2],
  [304, 110.4], [320, 115.1], [336, 113.5], [352, 115.1], [367, 117.5], [383, 119.1],
  [399, 120.7], [415, 122.3], [431, 123.9], [447, 124.7], [463, 124.7], [479, 124.7],
  [494, 123.5], [510, 124.7], [526, 122.7], [542, 120.7], [558, 119.1], [574, 117.1],
  [590, 115.1], [606, 113.5], [622, 111.6], [637, 109.6], [653, 108], [669, 106.4],
  [685, 105.6], [701, 106.4], [717, 109.6], [733, 112.7], [749, 116.7], [764, 120.7],
  [780, 123.5], [796, 125.5], [812, 126.2], [828, 124.7], [844, 119.9], [849, 116.7],
  [853, 112], [857, 106.8],
];

export function hw(y: number): number {
  const first = PROF[0]!;
  const last = PROF[PROF.length - 1]!;
  if (y <= first[0]) return first[1];
  for (let i = 0; i < PROF.length - 1; i++) {
    const [y1, w1] = PROF[i]!;
    const [y2, w2] = PROF[i + 1]!;
    if (y <= y2) {
      const k = (y - y1) / (y2 - y1);
      const s = k * k * (3 - 2 * k);
      return w1 + (w2 - w1) * s;
    }
  }
  return last[1];
}

export function curve(P: ReadonlyArray<readonly [number, number]>): string {
  let d = '';
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)]!;
    const p1 = P[i]!;
    const p2 = P[i + 1]!;
    const p3 = P[Math.min(P.length - 1, i + 2)]!;
    const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export function yFor(v: number): number {
  return FILL_BOT - (FILL_BOT - FILL_TOP) * v;
}

export type HeroTierKind = 'charging' | 'super' | 'ultra' | 'unstoppable';

export function heroTierOf(v: number): { kind: HeroTierKind; label: string } {
  if (v >= 0.98) return { kind: 'unstoppable', label: 'Unstoppable!' };
  if (v >= 0.75) return { kind: 'ultra', label: 'Ultra hero' };
  if (v >= 0.5) return { kind: 'super', label: 'Super hero' };
  return { kind: 'charging', label: 'Charging' };
}
