import { describe, expect, it } from 'vitest';
import { Bot } from '../src/sim/bot';
import { los } from '../src/sim/geom';
import { emptyInput } from '../src/sim/types';
import { World } from '../src/sim/world';

function play(style: 'stealth' | 'assault', seed: number, room?: number, wait = 0): World {
  const w = new World(seed, 2);
  if (room !== undefined && w.s.vip) { w.s.vip = null; w.setRoom(room); }
  for (let k = 0; k < wait * 60; k++) { w.step(emptyInput()); w.ev.length = 0; }
  const b = new Bot(w, style);
  while (w.s.done === 'play' && w.s.tick < 60 * 420) { w.step(b.next()); w.ev.length = 0; }
  return w;
}
const brief = (w: World): string => JSON.stringify({ done: w.s.done, failed: w.s.failed, room: w.s.vip?.room, vip: w.s.vip?.mode, t: Math.round(w.s.stats.time), sp: w.s.stats.spotted, k: w.s.stats.kills, hp: w.s.player.hp, vh: w.s.vip?.hp, p: [w.s.player.x.toFixed(1), w.s.player.y.toFixed(1)], v: [w.s.vip?.x.toFixed(1), w.s.vip?.y.toFixed(1)] });
describe('임무 2 자동 조종', () => {
  /**
   * 같은 시각에 출발하면 시드를 바꿔도 거의 같은 판이 되어, 순찰병과 한 번 마주치면 모두 들킨다. 그래서 시드 1, 2, 3마다 출발을 0초부터 9초까지 늦춰 90판을 돌린다.
   * 0.1.0을 같은 방식으로 재면 90판을 모두 구출하고, 들키지 않은 판은 22, 17, 18판으로 모두 57판(63%)이다. 기준은 여기서 10%p를 뺀 53%, 90판 중 48판이다.
   */
  it('방 3곳에서 출발 시각을 바꿔도 모두 구출하고 절반 이상은 들키지 않는다', () => {
    const out = [0, 1, 2].flatMap(r => Array.from({ length: 30 }, (_, k) => play('stealth', 1 + Math.floor(k / 10), r, k % 10)));
    const clean = out.filter(w => w.s.stats.spotted === 0).length; console.log('들키지 않은 판 ' + clean + '/' + out.length);
    expect(out.filter(w => w.s.done !== 'win').map(brief)).toEqual([]); expect(clean).toBeGreaterThanOrEqual(48);
  }, 120000);
  it('총격전으로도 구출한다', () => {
    const out = [0, 1, 2].map(r => play('assault', 3, r)); console.log(out.map(brief).join('\n'));
    for (const w of out) expect(w.s.done).toBe('win');
  });
  it('10개 시드에서 기술자가 끼이지 않고 보트까지 온다', () => {
    const bad: string[] = [];
    for (let seed = 1; seed <= 10; seed++) { const w = play(seed % 2 ? 'stealth' : 'assault', seed); if (w.s.done !== 'win') bad.push(seed + brief(w)); }
    expect(bad).toEqual([]);
  });
});

describe('시작 위치와 저장 지점', () => {
  it('시작 위치에서 가만히 있으면 20초 동안 발각되지 않는다', () => {
    for (const id of [1, 2] as const) for (let seed = 1; seed <= 10; seed++) {
      const w = new World(seed, id); w.s.grace = 0;
      let cam = 0;
      while (w.s.stats.time < 20) { w.step(emptyInput()); w.ev.length = 0; for (const c of w.s.cams) cam = Math.max(cam, c.meter); }
      expect([id, seed, w.s.stats.spotted, w.s.enemies.some(e => e.mode === 'combat'), cam]).toEqual([id, seed, 0, false, 0]);
    }
  });
});
describe('저장 지점에서 다시 시작', () => {
  it('유예를 끄고 되돌린 뒤 5초 동안 가만히 있어도 발각되지 않는다', () => {
    const bad: string[] = []; let n = 0;
    for (const id of [1, 2] as const) for (const style of ['stealth', 'assault'] as const) for (let seed = 1; seed <= 10; seed++) {
      const w = new World(seed, id), b = new Bot(w, style, 'human');
      let saved = false;
      while (!saved && w.s.done !== 'win' && w.s.stats.deaths < 15) {
        if (w.s.done === 'dead') { w.restore(); b.restart(); w.ev.length = 0; w.s.rng = (w.s.rng + 7919 * w.s.stats.deaths) >>> 0; }
        w.step(b.next()); b.hear(w.ev); saved = w.ev.some(e => e.t === 'checkpoint'); w.ev.length = 0;
      }
      if (!saved) continue;
      n++; w.restore(); w.s.grace = 0;
      let who = -1; const t0 = w.s.stats.time;
      while (w.s.stats.time - t0 < 5 && who < 0) { w.step(emptyInput()); w.ev.length = 0; who = w.s.enemies.findIndex(e => !e.dead && e.mode === 'combat'); }
      if (who >= 0) bad.push([id, style, seed, '적', who, (w.s.stats.time - t0).toFixed(1) + '초'].join(' '));
    }
    expect(bad).toEqual([]); expect(n).toBeGreaterThanOrEqual(36);
  }, 60000);
});
describe('기술자의 회피', () => {
  const scene = (px: number, py: number, vx: number, vy: number, ex: number, ey: number): World => {
    const w = new World(1, 2); w.setRoom(0);
    const v = w.s.vip!, p = w.s.player, e = w.s.enemies[0];
    for (const o of w.s.enemies) if (o !== e) o.dead = true;
    v.mode = 'follow'; v.x = vx; v.y = vy; p.x = px; p.y = py; p.invuln = 99; e.x = ex; e.y = ey; e.mode = 'combat'; e.stagger = 99;
    w.noise(ex, ey, 11, 'shot');
    for (let i = 0; i < 90; i++) { w.step(emptyInput()); w.ev.length = 0; }
    return w;
  };
  it('총성이 나면 몸을 낮추고 적에게 보이지 않는 곳으로 간다', () => {
    const w = scene(28.4, 19, 28, 18.4, 20.5, 18.5), v = w.s.vip!, e = w.s.enemies[0];
    expect(v.crouch).toBe(true); expect(los(e.x, e.y, v.x, v.y, false)).toBe(false);
  });
  it('가까운 엄폐물이 없으면 적의 반대편, 플레이어 뒤에 선다', () => {
    const w = scene(6, 20.5, 6.6, 21.6, 8.5, 17), v = w.s.vip!, e = w.s.enemies[0], p = w.s.player;
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    expect(v.crouch).toBe(true); expect(v.cover).toBe(false);
    expect(Math.hypot(v.x - p.x - Math.cos(a) * 0.8, v.y - p.y - Math.sin(a) * 0.8)).toBeLessThan(0.2);
  });
});
