import { falloff, lampLit } from '../sim/light';
import { HMAX, W, lamps, doors, mission, roofRects } from '../sim/map';
import type { State } from '../sim/types';
import { buildPoly, newPoly } from '../sim/vision';
import { T } from './ground';
import { ctx2d, makeCanvas } from './pix';

/** 임무마다 실내와 바깥의 기본 밝기. 시야 안의 어두운 바닥도 재질이 보일 만큼 밝게 둔다. */
export const AMB = { 1: { in: '#6c7696', out: '#8ea0d2' }, 2: { in: '#7c7280', out: '#6f8ac4' } } as const;

/** 조명 색의 채도를 높인다. 가장 밝은 성분은 유지한다. */
function saturate(c: number, k: number): number {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, m = Math.max(r, g, b), f = (v: number): number => Math.max(0, Math.round(m - (m - v) * k));
  return (f(r) << 16) | (f(g) << 8) | f(b);
}

/** 지도 전체 크기의 조명 캔버스. 전등이 깨지거나 문이 움직일 때만 다시 그린다. */
export class LightMap {
  cv = makeCanvas(W * T, HMAX * T);
  /** 번개가 칠 때 더하는 바깥 하늘빛 */
  sky = makeCanvas(W * T, HMAX * T);
  private g = ctx2d(this.cv);
  private layer: (HTMLCanvasElement | null)[] = [];
  private seen: number[] = [];
  private poly = newPoly();
  private ambient = makeCanvas(W * T, HMAX * T);
  rebuilds = 0;

  /** 지도가 바뀌면 조명 그림을 모두 버리고 바탕을 다시 칠한다. */
  setMap(): void {
    this.layer = lamps.map(() => null); this.seen = doors.map(() => -1);
    const a = ctx2d(this.ambient), k = ctx2d(this.sky), c = AMB[mission.id === 2 ? 2 : 1];
    a.fillStyle = c.out; a.fillRect(0, 0, W * T, HMAX * T); k.globalCompositeOperation = 'source-over'; k.fillStyle = '#a8bcf0'; k.fillRect(0, 0, W * T, HMAX * T);
    a.fillStyle = c.in;
    for (const [x0, y0, x1, y1] of roofRects()) { a.fillRect(x0 * T + 8, y0 * T + 8, (x1 - x0) * T - 16, (y1 - y0) * T - 16); k.clearRect(x0 * T + 8, y0 * T + 8, (x1 - x0) * T - 16, (y1 - y0) * T - 16); }
  }
  private bake(i: number): HTMLCanvasElement {
    const l = lamps[i], R = Math.ceil(l.r * T), c = makeCanvas(R * 2, R * 2), g = ctx2d(c);
    const q = this.poly;
    buildPoly(q, l.x, l.y, 0, Math.PI, l.r, false);
    const gr = g.createRadialGradient(R, R, 0, R, R, R), n = saturate(parseInt(l.color.slice(1), 16), 1.45);
    for (let k = 0; k <= 10; k++) { const u = k / 10, v = Math.min(1, falloff(u) * l.power * 1.5); gr.addColorStop(u, 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + v.toFixed(3) + ')'); }
    g.fillStyle = gr; g.beginPath();
    for (let k = 0; k < q.n; k++) { const x = R + (q.pts[k * 2] - l.x) * T, y = R + (q.pts[k * 2 + 1] - l.y) * T; if (k === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.closePath(); g.fill();
    return c;
  }
  image(i: number): HTMLCanvasElement { return this.layer[i] ?? (this.layer[i] = this.bake(i)); }

  update(s: State): void {
    doors.forEach((d, k) => {
      const o = s.doors[k].open;
      if (Math.abs(o - this.seen[k]) < 0.02) return;
      this.seen[k] = o;
      lamps.forEach((l, i) => { if (Math.abs(l.x - d.x) < l.r + 2 && Math.abs(l.y - d.y) < l.r + 2) this.layer[i] = null; });
    });
    const g = this.g;
    g.globalCompositeOperation = 'source-over'; g.drawImage(this.ambient, 0, 0);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lamps.length; i++) { const l = lamps[i]; if (!lampLit(s, i) || l.flicker) continue; const R = Math.ceil(l.r * T); g.drawImage(this.image(i), Math.round(l.x * T) - R, Math.round(l.y * T) - R); }
    this.rebuilds++;
  }
}
