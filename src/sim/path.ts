import { PN, raycast, rkind, rx0, rx1, ry0, ry1 } from './geom';
import { H, HMAX, W, grid, onMap } from './map';

const CLEAR = 0.29;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
/** 칸마다 8방향으로 지나갈 수 있는지 비트로 저장한다. 문은 열고 지나가므로 막지 않는다. */
const links = new Uint8Array(W * HMAX);
export const walk = new Uint8Array(W * HMAX);

function free(x: number, y: number): boolean {
  for (let cy = Math.floor(y - CLEAR); cy <= Math.floor(y + CLEAR); cy++) for (let cx = Math.floor(x - CLEAR); cx <= Math.floor(x + CLEAR); cx++) {
    const g = cx < 0 || cy < 0 || cx >= W || cy >= H ? 1 : grid[cy * W + cx];
    if (g !== 0 && g !== 2) return false;
  }
  for (let i = 0; i < PN; i++) {
    if (rkind[i] === 0) continue;
    const qx = Math.max(rx0[i], Math.min(x, rx1[i])), qy = Math.max(ry0[i], Math.min(y, ry1[i]));
    if ((x - qx) * (x - qx) + (y - qy) * (y - qy) < CLEAR * CLEAR) return false;
  }
  return true;
}
onMap(() => {
  links.fill(0); walk.fill(0);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) walk[y * W + x] = free(x + 0.5, y + 0.5) ? 1 : 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (!walk[y * W + x]) continue;
  for (let k = 0; k < 8; k++) {
    const nx = x + DX[k], ny = y + DY[k];
    if (nx < 0 || ny < 0 || nx >= W || ny >= H || !walk[ny * W + nx]) continue;
    let ok = true;
    for (let t = 1; t < 5 && ok; t++) ok = free(x + 0.5 + (DX[k] * t) / 5, y + 0.5 + (DY[k] * t) / 5);
    if (ok) links[y * W + x] |= 1 << k;
  }
}
});

export function nearestWalk(x: number, y: number): number {
  const cx = Math.floor(x), cy = Math.floor(y);
  let best = -1, bd = 1e9;
  for (let r = 0; r < 6; r++) {
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
      const nx = cx + ox, ny = cy + oy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || !walk[ny * W + nx]) continue;
      const d = (nx + 0.5 - x) ** 2 + (ny + 0.5 - y) ** 2;
      if (d < bd) { bd = d; best = ny * W + nx; }
    }
    if (best >= 0 && r >= 1) return best;
  }
  return best;
}

const g = new Float32Array(W * HMAX), from = new Int32Array(W * HMAX), state = new Uint8Array(W * HMAX);
const heap: number[] = [], hf: number[] = [];
function hpush(n: number, f: number): void {
  let i = heap.length; heap.push(n); hf.push(f);
  while (i > 0) { const q = (i - 1) >> 1; if (hf[q] <= f) break; heap[i] = heap[q]; hf[i] = hf[q]; i = q; }
  heap[i] = n; hf[i] = f;
}
function hpop(): number {
  const top = heap[0], n = heap.pop() as number, f = hf.pop() as number, L = heap.length;
  if (L > 0) {
    let i = 0;
    for (;;) { let c = i * 2 + 1; if (c >= L) break; if (c + 1 < L && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; heap[i] = heap[c]; hf[i] = hf[c]; i = c; }
    heap[i] = n; hf[i] = f;
  }
  return top;
}

/** A* 길찾기. 결과는 칸 중심 좌표 x, y를 차례로 담는다. avoid를 주면 그 길 주변을 피해 돌아간다. */
export function findPath(ax: number, ay: number, bx: number, by: number, avoid: number[] | null = null): number[] {
  const s = nearestWalk(ax, ay), e = nearestWalk(bx, by);
  if (s < 0 || e < 0) return [];
  const extra = avoid ? new Float32Array(W * H) : null;
  if (extra && avoid) for (let i = 4; i < avoid.length - 4; i += 2) {
    const cx = Math.floor(avoid[i]), cy = Math.floor(avoid[i + 1]);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (cx + ox >= 0 && cy + oy >= 0 && cx + ox < W && cy + oy < H) extra[(cy + oy) * W + cx + ox] = 9;
  }
  state.fill(0); heap.length = 0; hf.length = 0;
  const ex = e % W, ey = (e / W) | 0;
  g[s] = 0; from[s] = -1; state[s] = 1; hpush(s, 0);
  let found = false;
  while (heap.length) {
    const c = hpop();
    if (state[c] === 2) continue;
    state[c] = 2;
    if (c === e) { found = true; break; }
    const cx = c % W, cy = (c / W) | 0, L = links[c];
    for (let k = 0; k < 8; k++) {
      if (!(L & (1 << k))) continue;
      const n = (cy + DY[k]) * W + cx + DX[k];
      if (state[n] === 2) continue;
      const v = g[c] + (k < 4 ? 1 : 1.4142) + (extra ? extra[n] : 0) + (grid[n] === 2 ? 0.8 : 0);
      if (state[n] === 0 || v < g[n]) {
        g[n] = v; from[n] = c; state[n] = 1;
        const dx = Math.abs((n % W) - ex), dy = Math.abs(((n / W) | 0) - ey);
        hpush(n, v + Math.max(dx, dy) + 0.414 * Math.min(dx, dy));
      }
    }
  }
  if (!found) return [];
  const rev: number[] = [];
  for (let c = e; c !== -1; c = from[c]) rev.push(c);
  const out: number[] = [];
  for (let i = rev.length - 1; i >= 0; i--) out.push((rev[i] % W) + 0.5, ((rev[i] / W) | 0) + 0.5);
  return out;
}
export function pathLength(p: number[]): number {
  let l = 0;
  for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return l;
}
/** 몸 폭을 감안해 두 점을 곧장 걸어갈 수 있는지 본다. */
export function walkable(ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.05) return true;
  const ux = dx / d, uy = dy / d, ox = -uy * 0.3, oy = ux * 0.3;
  for (let t = 0.4; t < d; t += 0.4) { const c = grid[Math.floor(ay + uy * t) * W + Math.floor(ax + ux * t)]; if (c !== 0 && c !== 2) return false; }
  return raycast(ax + ox, ay + oy, ux, uy, d, true) >= d && raycast(ax - ox, ay - oy, ux, uy, d, true) >= d && raycast(ax, ay, ux, uy, d, true) >= d;
}
