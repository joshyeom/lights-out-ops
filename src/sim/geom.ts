import { SMOKE } from './config';
import { H, HMAX, W, doors, grid, onMap, props, windowIndex } from './map';
import type { State } from './types';

/** 칸마다 걸친 직사각형(소품, 문)의 번호. 문은 props 뒤에 이어 붙인다. */
const buckets: number[][] = Array.from({ length: W * HMAX }, () => []);
const N = 400;
/** 소품의 개수와 소품과 문을 합친 개수 */
export let PN = 0, RN = 0;
export const rx0 = new Float64Array(N), ry0 = new Float64Array(N), rx1 = new Float64Array(N), ry1 = new Float64Array(N);
/** 1 키 큰 물체, 2 낮은 엄폐물, 3 문, 0 막지 않음 */
export const rkind = new Uint8Array(N);
const DOOR_T = 0.13;

function put(i: number): void {
  for (let y = Math.floor(ry0[i]); y <= Math.floor(ry1[i] - 1e-6); y++)
    for (let x = Math.floor(rx0[i]); x <= Math.floor(rx1[i] - 1e-6); x++)
      if (x >= 0 && y >= 0 && x < W && y < H) buckets[y * W + x].push(i);
}
onMap(() => {
  for (const b of buckets) b.length = 0;
  rkind.fill(0); PN = props.length; RN = PN + doors.length;
  props.forEach((q, i) => {
  if (q.kind === 'deco') return;
  rx0[i] = q.x; ry0[i] = q.y; rx1[i] = q.x + q.w; ry1[i] = q.y + q.h; rkind[i] = q.kind === 'tall' ? 1 : 2; put(i);
});
  doors.forEach((d, k) => {
  const i = PN + k;
  rx0[i] = d.x; ry0[i] = d.y; rx1[i] = d.x + (d.dir === 'h' ? d.len : 1); ry1[i] = d.y + (d.dir === 'v' ? d.len : 1);
  rkind[i] = 3; put(i);
  setDoorRect(k, 0);
  });
});

/** 열린 정도(0..1)만큼 문짝의 길이를 줄여 시야, 총알, 이동 판정에 함께 쓴다. */
export function setDoorRect(k: number, open: number): void {
  const d = doors[k], i = PN + k, left = Math.max(0, 1 - open);
  if (d.dir === 'h') { ry0[i] = d.y + 0.5 - DOOR_T; ry1[i] = d.y + 0.5 + DOOR_T; rx0[i] = d.x; rx1[i] = d.x + d.len * left; }
  else { rx0[i] = d.x + 0.5 - DOOR_T; rx1[i] = d.x + 0.5 + DOOR_T; ry0[i] = d.y; ry1[i] = d.y + d.len * left; }
  rkind[i] = left > 0.02 ? 3 : 0;
}
export function syncDoors(s: State): void { for (let k = 0; k < doors.length; k++) setDoorRect(k, s.doors[k].open); }

/** raycast 결과를 담는 공용 객체. 새 객체를 만들지 않기 위해 하나만 쓴다. */
export const hit = { t: 0, kind: 0, ref: -1, exit: 0, nx: 0, ny: 0 };

/**
 * 격자를 따라가며 광선이 처음 만나는 벽, 문, 물체를 구한다. dx, dy는 단위 벡터다.
 * low가 true면 낮은 엄폐물도 막는다. lowFrom보다 가까운 낮은 엄폐물은 무시한다.
 */
export function raycast(x0: number, y0: number, dx: number, dy: number, max: number, low: boolean, lowFrom = 0): number {
  let cx = Math.floor(x0), cy = Math.floor(y0);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const ix = dx !== 0 ? 1 / dx : 1e9, iy = dy !== 0 ? 1 / dy : 1e9;
  const tdx = Math.abs(ix), tdy = Math.abs(iy);
  let tx = dx !== 0 ? ((dx > 0 ? cx + 1 : cx) - x0) * ix : 1e9;
  let ty = dy !== 0 ? ((dy > 0 ? cy + 1 : cy) - y0) * iy : 1e9;
  let t = 0, axis = 0;
  hit.kind = 0; hit.ref = -1; hit.nx = 0; hit.ny = 0;
  for (let n = 0; n < 200; n++) {
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) { hit.t = Math.min(t, max); hit.exit = hit.t; hit.kind = 1; return hit.t; }
    const c = cy * W + cx;
    const tExit = Math.min(tx, ty);
    if (grid[c] === 1) {
      hit.t = t; hit.kind = 1; hit.exit = tExit;
      if (axis === 1) { hit.nx = -sx; hit.ny = 0; } else { hit.nx = 0; hit.ny = -sy; }
      return t;
    }
    const b = buckets[c];
    let best = 1e9, bestI = -1, bestExit = 0;
    for (let k = 0; k < b.length; k++) {
      const i = b[k], kd = rkind[i];
      if (kd === 0 || (kd === 2 && !low)) continue;
      const ax = (rx0[i] - x0) * ix, bx = (rx1[i] - x0) * ix, ay = (ry0[i] - y0) * iy, by = (ry1[i] - y0) * iy;
      if (dx === 0 && (x0 < rx0[i] || x0 > rx1[i])) continue;
      if (dy === 0 && (y0 < ry0[i] || y0 > ry1[i])) continue;
      const near = Math.max(dx === 0 ? -1e9 : Math.min(ax, bx), dy === 0 ? -1e9 : Math.min(ay, by));
      const far = Math.min(dx === 0 ? 1e9 : Math.max(ax, bx), dy === 0 ? 1e9 : Math.max(ay, by));
      if (near > far || far < 0 || near < -1e-6) continue;
      if (kd === 2 && near < lowFrom) continue;
      if (near < best) { best = near; bestI = i; bestExit = far; }
    }
    if (bestI >= 0 && best <= tExit + 1e-6) {
      if (best >= max) break;
      hit.t = best; hit.kind = rkind[bestI] === 1 ? 2 : rkind[bestI] === 2 ? 3 : 4; hit.ref = bestI; hit.exit = bestExit;
      const px = x0 + dx * best, py = y0 + dy * best;
      if (Math.min(Math.abs(px - rx0[bestI]), Math.abs(px - rx1[bestI])) < Math.min(Math.abs(py - ry0[bestI]), Math.abs(py - ry1[bestI]))) hit.nx = -sx; else hit.ny = -sy;
      return best;
    }
    if (tExit >= max) break;
    if (tx < ty) { t = tx; tx += tdx; cx += sx; axis = 1; } else { t = ty; ty += tdy; cy += sy; axis = 2; }
  }
  hit.t = max; hit.exit = max;
  return max;
}

/** 두 점 사이가 트여 있는지 본다. */
export function los(ax: number, ay: number, bx: number, by: number, low: boolean): boolean {
  const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-4) return true;
  return raycast(ax, ay, dx / d, dy / d, d, low) >= d - 1e-3;
}

/** 연막은 가장자리에서 SMOKE.depth만큼만 들여다보인다. 시야가 멈추는 거리를 구한다. */
let smokes: State['smokes'] = [];
export function syncSmoke(s: State): void { smokes = s.smokes; }
export function smokeStop(x: number, y: number, dx: number, dy: number, max: number): number {
  let stop = max;
  for (const q of smokes) {
    const ox = q.x - x, oy = q.y - y, b = ox * dx + oy * dy, h2 = q.r * q.r - (ox * ox + oy * oy - b * b);
    if (h2 <= 0) continue;
    const h = Math.sqrt(h2), t0 = Math.max(0, b - h), t1 = b + h;
    if (t1 - t0 < SMOKE.depth) continue;
    stop = Math.min(stop, t0 + SMOKE.depth);
  }
  return stop;
}
export function smokeBetween(ax: number, ay: number, bx: number, by: number): boolean {
  if (smokes.length === 0) return false;
  const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy);
  return d > 0.01 && smokeStop(ax, ay, dx / d, dy / d, d) < d - 1e-6;
}

export const moved = { x: 0, y: 0, hit: false };
/** 반지름 r인 원을 벽과 물체 밖으로 밀어낸다. */
export function collide(s: State | null, x: number, y: number, r: number, crouch: boolean, ignoreDoors = false): void {
  moved.hit = false;
  for (let pass = 0; pass < 3; pass++) {
    let any = false;
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const c = cx < 0 || cy < 0 || cx >= W || cy >= H ? 1 : grid[cy * W + cx];
      if (c === 1 || c === 4 || (c === 5 && !crouch) || (c === 3 && !(s && s.glass[glassIndex(cx, cy)]))) {
        if (push(cx, cy, cx + 1, cy + 1, x, y, r)) { x = moved.x; y = moved.y; any = true; }
      }
      if (c === 1 || cx < 0 || cy < 0 || cx >= W || cy >= H) continue;
      const b = buckets[cy * W + cx];
      for (let k = 0; k < b.length; k++) {
        const i = b[k];
        if (rkind[i] === 0 || (ignoreDoors && rkind[i] === 3)) continue;
        if (push(rx0[i], ry0[i], rx1[i], ry1[i], x, y, r)) { x = moved.x; y = moved.y; any = true; }
      }
    }
    if (any) moved.hit = true; else break;
  }
  moved.x = x; moved.y = y;
}
function glassIndex(cx: number, cy: number): number { return windowIndex[cy * W + cx]; }

function push(ax: number, ay: number, bx: number, by: number, x: number, y: number, r: number): boolean {
  const qx = x < ax ? ax : x > bx ? bx : x, qy = y < ay ? ay : y > by ? by : y;
  let dx = x - qx, dy = y - qy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r - 1e-9) return false;
  if (d2 < 1e-9) {
    const l = x - ax, rr = bx - x, u = y - ay, dn = by - y, m = Math.min(l, rr, u, dn);
    moved.x = m === l ? ax - r : m === rr ? bx + r : x; moved.y = m === u && m !== l && m !== rr ? ay - r : m === dn && m !== l && m !== rr && m !== u ? by + r : y;
    return true;
  }
  const d = Math.sqrt(d2);
  dx /= d; dy /= d;
  moved.x = qx + dx * r; moved.y = qy + dy * r;
  return true;
}

/** 시야 다각형과 조명 그림자에 쓰는 모서리 목록. 벽 모서리는 고정이고 물체 모서리는 rect에서 읽는다. */
export const wallCorners: number[] = [];
onMap(() => {
  wallCorners.length = 0;
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
  const a = grid[(y - 1) * W + x - 1] === 1 ? 1 : 0, b = grid[(y - 1) * W + x] === 1 ? 1 : 0, c = grid[y * W + x - 1] === 1 ? 1 : 0, d = grid[y * W + x] === 1 ? 1 : 0;
  const n = a + b + c + d;
  if (n === 1 || n === 3 || (n === 2 && a === d)) wallCorners.push(x, y);
}
});
