import { describe, expect, it } from 'vitest';
import { W, bomb, breaker, exitZone, loadMap, props, rooms, spawns, start, zones } from '../src/sim/map';
import { findPath, walk } from '../src/sim/path';

const ok = (ax: number, ay: number, bx: number, by: number): boolean => findPath(ax, ay, bx, by).length > 0;
describe('지도', () => {
  for (const id of [1, 2] as const) it('임무 ' + id + '에 필요한 지점이 모두 이어져 있다', () => {
    loadMap(id);
    if (id === 1) { expect(ok(start.x, start.y, bomb.x, bomb.y)).toBe(true); expect(ok(bomb.x, bomb.y, (exitZone.x0 + exitZone.x1) / 2, 35.5)).toBe(true); }
    expect(ok(start.x, start.y, breaker.x - 1, breaker.y)).toBe(true);
    for (const r of rooms) { expect(walk[Math.floor(r.y) * W + Math.floor(r.x)], r.name).toBe(1); expect(ok(start.x, start.y, r.x, r.y), r.name).toBe(true); expect(ok(r.x, r.y, 51.5, 26.5), r.name).toBe(true); }
    for (const z of zones) expect(ok(start.x, start.y, (z.x0 + z.x1 + 1) / 2, (z.y0 + z.y1 + 1) / 2), z.id).toBe(true);
    const bad: string[] = [];
    for (const q of spawns) for (let i = 0; i < q.route.length; i += 3) if (walk[Math.floor(q.route[i + 1]) * W + Math.floor(q.route[i])] !== 1 || !ok(q.route[0], q.route[1], q.route[i], q.route[i + 1])) bad.push(q.area + ' ' + q.route[i] + ',' + q.route[i + 1]);
    expect(bad).toEqual([]);
    expect(new Set(props.map(q => q.type)).size).toBeGreaterThanOrEqual(20);
  });
});
