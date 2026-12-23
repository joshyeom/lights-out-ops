import { DARK, GUNS, VISION } from './config';
import { RN, los, raycast, hit, rkind, rx0, rx1, ry0, ry1, smokeBetween, smokeStop, wallCorners } from './geom';
import { angDiff, approach } from './math';
import type { State } from './types';

/** 시야 다각형. pts에는 x, y를 차례로 넣고 n은 점의 개수다. */
export interface Poly { pts: Float64Array; n: number }
export function newPoly(): Poly { return { pts: new Float64Array(4096), n: 0 }; }
const angles = new Float64Array(2048);

/** 벽과 문은 면에서 안쪽으로 일정한 깊이만큼, 키 큰 물체는 반대쪽 끝까지 보이게 한다. */
const deep = { x: 0, y: 0 };
function extend(x: number, y: number, dx: number, dy: number, t: number): void {
  const px = x + dx * t, py = y + dy * t;
  if (hit.kind === 1 || hit.kind === 4) { const d = hit.kind === 1 ? 0.3 : 0.26; deep.x = px - hit.nx * d; deep.y = py - hit.ny * d; return; }
  const e = hit.kind === 0 ? t : Math.max(t, Math.min(hit.exit, t + 2.7));
  deep.x = x + dx * e; deep.y = y + dy * e;
}

/**
 * (x, y)에서 center 방향으로 좌우 half만큼 펼친 부채꼴의 가시 다각형을 구한다.
 * 벽과 물체의 모서리마다 광선을 3개씩 보내고, 막힌 광선은 벽 안쪽으로 조금 더 보낸다.
 */
export function buildPoly(out: Poly, x: number, y: number, center: number, half: number, range: number, low: boolean, deepen = true, smoke = false): void {
  let n = 0;
  const full = half >= Math.PI - 1e-6;
  const step = 0.045, count = Math.max(4, Math.ceil((half * 2) / step));
  for (let i = 0; i <= count; i++) angles[n++] = -half + (half * 2 * i) / count;
  const r2 = (range + 0.5) * (range + 0.5);
  const add = (px: number, py: number): void => {
    const dx = px - x, dy = py - y;
    if (dx * dx + dy * dy > r2 || n > 2040) return;
    const a = angDiff(center, Math.atan2(dy, dx));
    if (a < -half || a > half) return;
    angles[n++] = Math.max(-half, a - 1e-4); angles[n++] = a; angles[n++] = Math.min(half, a + 1e-4);
  };
  for (let i = 0; i < wallCorners.length; i += 2) add(wallCorners[i], wallCorners[i + 1]);
  for (let i = 0; i < RN; i++) {
    if (rkind[i] === 0 || (rkind[i] === 2 && !low)) continue;
    if (Math.abs(rx0[i] - x) > range + 7 || Math.abs(ry0[i] - y) > range + 7) continue;
    add(rx0[i], ry0[i]); add(rx1[i], ry0[i]); add(rx0[i], ry1[i]); add(rx1[i], ry1[i]);
  }
  angles.subarray(0, n).sort();
  let k = 0;
  if (!full) { out.pts[k++] = x; out.pts[k++] = y; }
  for (let i = 0; i < n && k < out.pts.length - 2; i++) {
    const a = center + angles[i], dx = Math.cos(a), dy = Math.sin(a);
    const t = raycast(x, y, dx, dy, range, low), fog = smoke ? smokeStop(x, y, dx, dy, t) : t;
    if (fog < t) { out.pts[k++] = x + dx * fog; out.pts[k++] = y + dy * fog; }
    else if (deepen) { extend(x, y, dx, dy, t); out.pts[k++] = deep.x; out.pts[k++] = deep.y; }
    else { out.pts[k++] = x + dx * t; out.pts[k++] = y + dy * t; }
  }
  out.n = k >> 1;
}

export function pointInPoly(p: Poly, x: number, y: number): boolean {
  let inside = false;
  const q = p.pts;
  for (let i = 0, j = p.n - 1; i < p.n; j = i++) {
    const xi = q[i * 2], yi = q[i * 2 + 1], xj = q[j * 2], yj = q[j * 2 + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** 조준과 야간투시경에 따라 부채꼴의 폭과 사거리를 부드럽게 옮긴다. */
export function easeView(s: State, dt: number): void {
  const p = s.player;
  const half = p.aiming ? VISION.aimHalf : p.nvg ? VISION.nvgHalf : VISION.half;
  const range = p.aiming ? GUNS[p.guns[p.weapon]].aimRange : VISION.range;
  const k = dt / VISION.ease;
  p.fovHalf = approach(p.fovHalf, half, (VISION.half - VISION.aimHalf) * k);
  p.range = approach(p.range, range, (VISION.aimRange - VISION.range) * k);
}

/** 플레이어의 시야에 그 지점이 들어오는지 본다. 화면에 무엇을 그릴지 정할 때만 쓴다. */
export function pointVisible(s: State, x: number, y: number): boolean {
  const p = s.player, dx = x - p.x, dy = y - p.y, d = Math.sqrt(dx * dx + dy * dy);
  if (d > VISION.near) {
    if (d > p.range) return false;
    if (Math.abs(angDiff(p.ang, Math.atan2(dy, dx))) > p.fovHalf) return false;
  }
  return los(p.x, p.y, x, y, p.crouch) && !smokeBetween(p.x, p.y, x, y);
}
export function bodyVisible(s: State, x: number, y: number, r: number): boolean {
  if (pointVisible(s, x, y)) return true;
  const dx = x - s.player.x, dy = y - s.player.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
  const px = (-dy / d) * r, py = (dx / d) * r;
  return pointVisible(s, x + px, y + py) || pointVisible(s, x - px, y - py);
}

/** 이번 프레임에 그려도 되는 대상의 번호. 렌더러와 조준 보정은 이 목록만 쓴다. */
export interface DrawList { enemies: number[]; dim: boolean[]; corpses: number[]; bullets: number[]; grenades: number[]; vip: boolean }
export function newDrawList(): DrawList { return { enemies: [], dim: [], corpses: [], bullets: [], grenades: [], vip: false }; }

export function collectVisible(s: State, out: DrawList): DrawList {
  out.enemies.length = out.dim.length = out.corpses.length = out.bullets.length = out.grenades.length = 0;
  const p = s.player;
  for (const e of s.enemies) {
    if (e.dead) continue;
    if (!bodyVisible(s, e.x, e.y, 0.26)) continue;
    const dark = e.light < DARK && e.flashT <= 0;
    if (dark && !p.nvg) {
      const dx = e.x - p.x, dy = e.y - p.y;
      if (dx * dx + dy * dy > VISION.darkSee * VISION.darkSee) continue;
    }
    out.enemies.push(e.id); out.dim.push(dark && !p.nvg);
  }
  const v = s.vip;
  out.vip = v !== null && bodyVisible(s, v.x, v.y, 0.26);
  for (let i = 0; i < s.corpses.length; i++) if (bodyVisible(s, s.corpses[i].x, s.corpses[i].y, 0.4)) out.corpses.push(i);
  for (let i = 0; i < s.bullets.length; i++) if (pointVisible(s, s.bullets[i].x, s.bullets[i].y)) out.bullets.push(i);
  for (let i = 0; i < s.grenades.length; i++) if (pointVisible(s, s.grenades[i].x, s.grenades[i].y)) out.grenades.push(i);
  return out;
}
