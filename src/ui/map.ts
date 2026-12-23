import type { Guide } from '../sim/guide';
import { H, W, breaker, exitZone, grid, mission, rooms, zones } from '../sim/map';
import type { World } from '../sim/world';
import { PLAN_WALL, drawMarks, paintPlan } from './plan';

/** 작은 지도의 크기(CSS px), 한 칸의 크기(CSS px), 미리 그려 둔 바탕의 한 칸 크기(px), 다시 그리는 간격(초) */
export const MINI = { w: 122, h: 92 };
const TILE = 5.6, BAKE = 12, EVERY = 0.1;
type Ctx = CanvasRenderingContext2D;

/** 길의 모서리를 둥글게 이어 점선으로 그린다. */
function dots(g: Ctx, q: number[], px: number, py: number, k: number, line: number, color: string): void {
  if (q.length < 4) return;
  g.save(); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
  g.beginPath(); g.moveTo(px, py);
  for (let i = 2; i + 3 < q.length; i += 2) g.quadraticCurveTo(q[i], q[i + 1], (q[i] + q[i + 2]) / 2, (q[i + 1] + q[i + 3]) / 2);
  g.lineTo(q[q.length - 2], q[q.length - 1]);
  g.setLineDash([line * 0.1, (line * 2.1)]); g.lineWidth = line; g.strokeStyle = color; g.stroke(); g.restore();
}
/** 내 위치와 바라보는 방향 */
function me(g: Ctx, x: number, y: number, a: number, r: number): void {
  g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.75, -r * 0.8); g.lineTo(-r * 0.35, 0); g.lineTo(-r * 0.75, r * 0.8); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = r * 0.5; g.strokeStyle = '#07080b'; g.stroke(); g.fillStyle = '#fff'; g.fill(); g.restore();
}
const lane = (w: World): string => (w.s.objective === 1 ? '#8fd0ff' : '#86f0a4');

/** 작은 지도와 큰 지도를 그린다. 바탕은 지도가 바뀔 때 한 번만 그린다. 적과 카메라는 어느 지도에도 그리지 않는다. */
export class MapView {
  readonly mini = document.createElement('canvas');
  private g = this.mini.getContext('2d') as Ctx;
  private base = document.createElement('canvas'); private id = 0; private t = 0; private px = 0; private py = 0;

  reset(): void { this.t = 0; if (this.id !== mission.id) { this.id = mission.id; paintPlan(this.base, BAKE, false); } }

  /** 작은 지도를 1초에 10번까지만 다시 그린다. */
  tick(w: World, way: Guide, dt: number): void {
    this.t -= dt; if (this.t > 0) return; this.t = EVERY;
    const p = w.s.player, d = Math.min(3, window.devicePixelRatio || 1), c = this.mini, g = this.g, bw = Math.round(MINI.w * d), bh = Math.round(MINI.h * d);
    if (c.width !== bw) { c.width = bw; c.height = bh; }
    const k = TILE * d;
    // 지도 끝에서는 바깥이 2칸까지만 보이도록 멈춘다.
    const slide = (at: number, view: number, size: number): number => (size + 4 < view ? (view - size) / 2 : Math.min(2, Math.max(view - size - 2, view / 2 - at))) * k;
    const ox = slide(p.x, bw / k, W), oy = slide(p.y, bh / k, H);
    this.px = ox + p.x * k; this.py = oy + p.y * k;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = PLAN_WALL; g.fillRect(0, 0, bw, bh);
    g.imageSmoothingEnabled = true; g.drawImage(this.base, ox, oy, W * k, H * k);
    g.setTransform(1, 0, 0, 1, ox, oy);
    if (mission.id !== 3) { g.fillStyle = '#ffd23a'; g.fillRect(breaker.x * k - 2 * d, breaker.y * k - 3 * d, 4 * d, 6 * d); }
    g.strokeStyle = '#86f0a4'; g.lineWidth = 1.2 * d; g.setLineDash([3 * d, 2 * d]); g.strokeRect(exitZone.x0 * k, exitZone.y0 * k, (exitZone.x1 - exitZone.x0) * k, (exitZone.y1 - exitZone.y0) * k); g.setLineDash([]);
    dots(g, way.path, p.x, p.y, k, 0.42, lane(w));
    const seek = w.s.vip !== null && w.s.objective === 1;
    if (seek) rooms.forEach((r, i) => { if (way.known >= 0 ? i === way.known : true) this.spot(r.x, r.y, ox, oy, bw, bh, k, d, way.known < 0 && way.clear[i], r === way.goal); });
    else if (way.goal) this.spot(way.goal.x, way.goal.y, ox, oy, bw, bh, k, d, false, true);
    const v = w.s.vip; if (v && v.mode !== 'bound') { g.fillStyle = '#07080b'; g.beginPath(); g.arc(v.x * k, v.y * k, 3.4 * d, 0, 7); g.fill(); g.fillStyle = '#ffd866'; g.beginPath(); g.arc(v.x * k, v.y * k, 2.3 * d, 0, 7); g.fill(); }
    me(g, p.x * k, p.y * k, p.ang, 6 * d);
  }
  /** 목표 표시. 지도 밖에 있으면 가장자리에 그 방향을 가리키는 화살표를 그린다. */
  private spot(x: number, y: number, ox: number, oy: number, bw: number, bh: number, k: number, d: number, done: boolean, main: boolean): void {
    const g = this.g, m = 8 * d, sx = ox + x * k, sy = oy + y * k, out = sx < m || sy < m || sx > bw - m || sy > bh - m, col = done ? '#7f8b9c' : '#ff6a50';
    if (out && done) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = main || done ? 1 : 0.65;
    if (out) {
      const dx = sx - this.px, dy = sy - this.py, r = (main ? 6 : 4.5) * d;
      g.translate(Math.max(m, Math.min(bw - m, sx)), Math.max(m, Math.min(bh - m, sy))); g.rotate(Math.atan2(dy, dx)); g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.7, -r * 0.8); g.lineTo(-r * 0.7, r * 0.8); g.closePath(); g.lineWidth = 2 * d; g.strokeStyle = '#07080b'; g.stroke(); g.fillStyle = col; g.fill();
    } else {
      const r = 5.5 * d; g.lineWidth = 2 * d; g.strokeStyle = col; g.beginPath(); g.arc(sx, sy, r, 0, 7); if (done) { g.moveTo(sx - r * 0.7, sy - r * 0.7); g.lineTo(sx + r * 0.7, sy + r * 0.7); } g.stroke();
      if (main) { g.fillStyle = col; g.beginPath(); g.arc(sx, sy, 2 * d, 0, 7); g.fill(); }
    }
    g.restore();
  }

  /** 큰 지도. 걸을 수 있는 칸이 있는 범위만 잘라서 그린다. */
  big(c: HTMLCanvasElement, w: World, way: Guide): void {
    const k = 18, p = w.s.player, full = document.createElement('canvas'), g = paintPlan(full, k, false), id = mission.id;
    dots(g, way.path, p.x, p.y, k, 0.4, lane(w));
    if (id === 1 || id === 2) {
      const done = w.s.objective === 2; if (done) { g.fillStyle = 'rgba(134,240,164,.24)'; g.fillRect(exitZone.x0 * k, exitZone.y0 * k, (exitZone.x1 - exitZone.x0) * k, (exitZone.y1 - exitZone.y0) * k); }
      drawMarks(g, id, true, id === 1 ? [done] : rooms.map((_, i) => done || (way.known >= 0 ? i !== way.known : way.clear[i])));
    } else {
      g.strokeStyle = '#86f0a4'; g.lineWidth = 3; g.setLineDash([10, 7]); g.strokeRect(exitZone.x0 * k, exitZone.y0 * k, (exitZone.x1 - exitZone.x0) * k, (exitZone.y1 - exitZone.y0) * k); g.setLineDash([]);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '20px Galmuri11'; g.fillStyle = '#c8dff2';
      for (const z of zones) { const x = ((z.x0 + z.x1 + 1) / 2) * k, y = (z.id === 'dark' ? 8.2 : z.y1 - 0.2) * k, tw = g.measureText(z.name).width; g.fillStyle = 'rgba(8,16,26,.8)'; g.fillRect(x - tw / 2 - 5, y - 13, tw + 10, 26); g.fillStyle = '#c8dff2'; g.fillText(z.name, x, y); }
      if (way.goal) { g.strokeStyle = '#ff6a50'; g.lineWidth = 4; g.beginPath(); g.arc(way.goal.x * k, way.goal.y * k, 24, 0, 7); g.stroke(); }
    }
    const v = w.s.vip; if (v && v.mode !== 'bound') { g.fillStyle = '#07080b'; g.beginPath(); g.arc(v.x * k, v.y * k, 11, 0, 7); g.fill(); g.fillStyle = '#ffd866'; g.beginPath(); g.arc(v.x * k, v.y * k, 8, 0, 7); g.fill(); }
    me(g, p.x * k, p.y * k, p.ang, 19);
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[y * W + x] !== 1) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(W, x1 + 2); y1 = Math.min(H, y1 + 2);
    c.width = (x1 - x0) * k; c.height = (y1 - y0) * k; (c.getContext('2d') as Ctx).drawImage(full, -x0 * k, -y0 * k);
  }
}

/** 큰 지도 위에 쓰는 지금 할 일 */
export function todo(w: World, way: Guide): string {
  const s = w.s;
  if (s.mission === 1) return s.objective === 1 ? '통신실로 가서 기폭 장치를 해제하세요.' : '남쪽 부두로 빠져나가세요.';
  if (s.objective === 2) return '기술자와 함께 보트로 빠져나가세요.';
  if (way.known >= 0) return rooms[way.known].name + '에 있는 기술자를 풀어 주세요.';
  const left = rooms.filter((_, i) => !way.clear[i]);
  return left.length === rooms.length ? '붉은 원으로 표시한 방 ' + left.length + '곳에서 기술자를 찾으세요.' : left.length > 1 ? '남은 방 ' + left.length + '곳에서 기술자를 찾으세요.' : left[0].name + '에서 기술자를 찾으세요.';
}
