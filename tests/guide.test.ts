import { describe, expect, it } from 'vitest';
import { Bot } from '../src/sim/bot';
import { Guide } from '../src/sim/guide';
import { bomb, exitZone, rooms } from '../src/sim/map';
import { dist } from '../src/sim/math';
import { emptyInput } from '../src/sim/types';
import { World } from '../src/sim/world';

const DT = 1 / 60;
function mission2(room: number): World { const w = new World(5, 2); w.s.vip = null; w.setRoom(room); w.s.enemies = []; return w; }
describe('길 안내', () => {
  it('임무 1에서는 기폭 장치로, 해제한 뒤에는 탈출 지점으로 안내한다', () => {
    const w = new World(1, 1), g = new Guide(); g.reset(); g.update(w, DT);
    expect(g.goal).toEqual(bomb); expect(g.path.length).toBeGreaterThan(10); expect(g.ang).not.toBeNull();
    const n = g.path.length; expect(dist(g.path[n - 2], g.path[n - 1], bomb.x, bomb.y)).toBeLessThan(2.5);
    w.s.objective = 2; g.update(w, 1); expect(g.goal?.x).toBe((exitZone.x0 + exitZone.x1) / 2);
  });
  it('화살표를 따라 걸으면 벽에 막히지 않고 목표에 닿는다', () => {
    const w = new World(1, 1), g = new Guide(); w.s.enemies = []; g.reset(); const p = w.s.player;
    while (w.s.tick < 60 * 90 && dist(p.x, p.y, bomb.x, bomb.y) > 2.6) {
      g.update(w, DT);
      const door = w.options.findIndex(o => o.kind === 'door' && w.s.doors[o.ref].target < 0.5);
      w.step({ ...emptyInput(), mx: Math.cos(g.ang ?? 0) * 0.76, my: Math.sin(g.ang ?? 0) * 0.76, act: door === 0 && w.s.tick % 8 < 4, act2: door === 1 && w.s.tick % 8 < 4 }); w.ev.length = 0;
    }
    expect(dist(p.x, p.y, bomb.x, bomb.y)).toBeLessThan(2.7);
  });
  it('임무 2에서 기술자를 보기 전에는 실제 방이 어디든 안내가 같다', () => {
    const seen = [0, 1, 2].map(room => { const w = mission2(room), g = new Guide(); g.reset(); for (let i = 0; i < 120; i++) { w.step(emptyInput()); g.update(w, DT); } return JSON.stringify([g.goal, g.path, g.ang, g.clear, g.known]); });
    expect(new Set(seen).size).toBe(1);
  });
  it('안을 본 빈 방은 지우고 남은 방 중 가장 가까운 곳으로 안내한다', () => {
    const w = mission2(2), g = new Guide(), p = w.s.player; g.reset(); g.update(w, DT);
    const first = rooms.indexOf(g.goal as typeof rooms[number]); expect(first).toBeGreaterThanOrEqual(0); expect(first).not.toBe(2);
    p.x = rooms[first].x + 1.6; p.y = rooms[first].y + 1; p.ang = Math.atan2(-1, -1.6); w.step(emptyInput()); g.update(w, DT);
    expect(g.clear[first]).toBe(true); expect(g.goal).not.toEqual(rooms[first]); expect(g.clear[2]).toBe(false); expect(g.known).toBe(-1);
  });
  it('기술자를 보면 그 방으로, 풀어 준 뒤에는 보트로 안내한다', () => {
    const w = mission2(1), g = new Guide(), p = w.s.player, r = rooms[1]; g.reset();
    p.x = r.x - 2; p.y = r.y + 1; p.ang = Math.atan2(-1, 2); w.step(emptyInput()); g.update(w, DT); expect(g.known).toBe(1); expect(g.goal).toEqual(r);
    p.ang = Math.PI; w.step(emptyInput()); g.update(w, 1); expect(g.goal).toEqual(r);
    w.s.objective = 2; if (w.s.vip) w.s.vip.mode = 'follow'; g.update(w, 1); expect(g.goal?.x).toBe((exitZone.x0 + exitZone.x1) / 2);
  });
  it('안내를 켜도 시뮬레이션 결과가 달라지지 않는다', () => {
    const play = (on: boolean): string => { const w = new World(4, 2), b = new Bot(w, 'stealth'), g = new Guide(); g.reset(); while (w.s.tick < 60 * 30) { w.step(b.next()); if (on) g.update(w, DT); w.ev.length = 0; } return JSON.stringify(w.s); };
    expect(play(true)).toBe(play(false));
  });
});
