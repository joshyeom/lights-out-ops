import { DT } from './config';
import { DEG, angDiff } from './math';

/**
 * 걸음의 위상. 다리 그림과 발소리가 이 값 하나를 같이 쓴다.
 * ph가 정수가 되는 순간 발 하나가 바닥에 닿고, 뒷걸음에서는 ph가 줄어든다. leg는 발끝이 향하는 방향이고 stride는 지금 보폭(타일)이다.
 */
export interface Gait { x: number; y: number; ph: number; leg: number; back: boolean; on: boolean; still: number; stride: number; k: number; v: number }
export function newGait(x: number, y: number): Gait { return { x, y, ph: 0.5, leg: 0, back: false, on: false, still: 0, stride: 0.85, k: -1e9, v: 0 }; }

/** 움직임이 멎으면 발을 모은다. 다시 걸을 때 반걸음 뒤에 첫 발이 닿도록 위상을 반으로 맞춘다. */
export function plant(g: Gait, x: number, y: number): void { g.x = x; g.y = y; if (g.on) { g.on = false; g.ph = Math.floor(g.ph) + 0.5; g.k = -1e9; } }

/** 이번 단계에 실제로 움직인 거리만큼 위상을 옮긴다. 발이 바닥에 닿으면 true다. */
export function pace(g: Gait, x: number, y: number, ang: number, stride: number): boolean {
  const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy);
  g.x = x; g.y = y;
  // 0.5타일보다 멀리 옮겨졌으면 걸은 것이 아니다.
  if (d < 0.2 * DT || d > 0.5) { g.still += DT; if (g.still >= 0.1) plant(g, x, y); return false; }
  const a = Math.atan2(dy, dx), off = Math.abs(angDiff(ang, a));
  if (g.back ? off < 80 * DEG : off > 100 * DEG) g.back = !g.back;
  const step = g.back ? Math.ceil : Math.floor, was = step(g.ph);
  g.still = 0; g.on = true; g.stride = stride; g.leg = g.back ? a + Math.PI : a;
  g.ph += (g.back ? -d : d) / stride;
  const k = step(g.ph);
  // 앞뒤로 조금씩 움직일 때 같은 발이 거듭 닿지 않게 한다.
  if (k === was || k === g.k) return false;
  g.k = k; return true;
}
/** 걷는 그림의 번호(0~15). 0과 8이 발이 닿는 그림이다. 멈춰 있으면 -1이다. */
export function gaitFrame(g: Gait): number { return g.on ? (g.back ? Math.ceil(g.ph * 8) : Math.floor(g.ph * 8)) & 15 : -1; }
