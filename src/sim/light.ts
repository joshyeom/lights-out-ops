import { AMBIENT } from './config';
import { los } from './geom';
import { indoorAt, lamps } from './map';
import type { State } from './types';

/** 렌더러의 조명 그라데이션과 같은 곡선을 쓴다. u는 거리를 반경으로 나눈 값이다. */
export function falloff(u: number): number { return u >= 1 ? 0 : Math.pow(1 - u, 1.35); }

export function lampLit(s: State, i: number): boolean {
  const l = s.lamps[i];
  return l.on && !l.broken && (s.power || !lamps[i].indoor || lamps[i].fixture === 'beacon');
}

/** 한 지점의 밝기(0..1). 벽, 닫힌 문, 키 큰 물체 뒤에는 빛이 닿지 않는다. */
export function brightness(s: State, x: number, y: number): number {
  // 번개가 치는 동안에는 바깥 전체가 밝아진다.
  let b = indoorAt(x, y) ? AMBIENT.indoor : AMBIENT.outdoor + (s.bolt > 0 ? 0.62 : 0);
  for (let i = 0; i < lamps.length; i++) {
    const l = lamps[i], dx = l.x - x, dy = l.y - y, d2 = dx * dx + dy * dy;
    if (d2 >= l.r * l.r || !lampLit(s, i)) continue;
    const v = l.power * falloff(Math.sqrt(d2) / l.r);
    if (v > 0.02 && los(l.x, l.y, x, y, false)) b += v;
  }
  return b > 1 ? 1 : b;
}
