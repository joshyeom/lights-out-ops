import { H, HMAX, W, doors, grid } from './map';
import type { State } from './types';

/** 소리의 경로 거리. 벽은 통과하지 못하고, 닫힌 문과 유리창은 거리 3칸을 더한다. */
const INF = 1e9;
export class SoundField {
  d = new Float32Array(W * HMAX).fill(INF);
  private heap: number[] = [];
  private doorAt = new Int8Array(W * HMAX).fill(-1);
  constructor() {
    doors.forEach((q, i) => { for (let k = 0; k < q.len; k++) this.doorAt[(q.y + (q.dir === 'v' ? k : 0)) * W + q.x + (q.dir === 'h' ? k : 0)] = i; });
  }
  flood(s: State, x: number, y: number, max: number): void {
    const d = this.d, h = this.heap;
    d.fill(INF);
    const c0 = Math.floor(y) * W + Math.floor(x);
    if (c0 < 0 || c0 >= W * H) return;
    d[c0] = 0; h.length = 0; h.push(c0);
    // 한 번 갱신된 칸을 다시 넣는 방식의 최단 거리 탐색. 반경이 작아 정렬 대신 버킷 없이 충분하다.
    let head = 0;
    while (head < h.length) {
      const c = h[head++], base = d[c], cx = c % W, cy = (c / W) | 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (!ox && !oy) continue;
        const nx = cx + ox, ny = cy + oy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx, g = grid[n];
        if (g === 1) continue;
        if (ox && oy && (grid[cy * W + nx] === 1 || grid[ny * W + cx] === 1)) continue;
        let cost = ox && oy ? 1.4142 : 1;
        if (g === 2) cost += 3 * (1 - s.doors[this.doorAt[n]].open);
        if (g === 3) cost += 3;
        const v = base + cost;
        if (v <= max && v < d[n] - 1e-4) { d[n] = v; h.push(n); }
      }
    }
  }
  at(x: number, y: number): number {
    const cx = Math.floor(x), cy = Math.floor(y);
    return cx < 0 || cy < 0 || cx >= W || cy >= H ? INF : this.d[cy * W + cx];
  }
}
