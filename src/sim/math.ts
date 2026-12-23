export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export function clamp(v: number, a: number, b: number): number { return v < a ? a : v > b ? b : v; }
export function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
export function angDiff(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
  return d;
}
export function turnTo(a: number, b: number, max: number): number {
  const d = angDiff(a, b);
  return Math.abs(d) <= max ? b : a + Math.sign(d) * max;
}
export function dist(ax: number, ay: number, bx: number, by: number): number { return Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)); }
export function approach(v: number, to: number, step: number): number { return v < to ? Math.min(to, v + step) : Math.max(to, v - step); }

/** 시드 난수(mulberry32). 상태는 정수 하나라 저장 지점에 함께 저장한다. */
export function nextRng(s: { rng: number }): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** 평균 0, 대략 -1..1 범위의 종형 분포 */
export function bell(s: { rng: number }): number { return (nextRng(s) + nextRng(s) + nextRng(s)) / 1.5 - 1; }
