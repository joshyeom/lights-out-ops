import { describe, expect, it } from 'vitest';
import { Bot } from '../src/sim/bot';
import { PLAYER, STRIDE } from '../src/sim/config';
import { gaitFrame, newGait, pace } from '../src/sim/gait';
import { emptyInput, type GunId, type Input } from '../src/sim/types';
import { World } from '../src/sim/world';

/** 발소리가 난 단계의 그림 번호는 발이 닿는 그림(0, 8)이거나 그 옆이어야 한다. */
const onGround = (n: number): boolean => n >= 0 && Math.min(n % 8, 8 - (n % 8)) <= 1;
interface Heard { t: number; id: string; vol: number; frame: number }
function run(set: (w: World) => void, input: (w: World, i: number) => Partial<Input>, sec = 6): Heard[] {
  const w = new World(1); w.s.enemies = []; set(w);
  // 골목의 곧은 길을 왕복한다.
  const p = w.s.player; p.x = 20; p.y = 2.5; p.ang = 0;
  const out: Heard[] = [];
  for (let i = 0; i < sec * 60; i++) {
    w.step({ ...emptyInput(), ...input(w, i) });
    for (const e of w.ev) if (e.t === 'sfx' && e.id.startsWith('step_')) out.push({ t: i / 60, id: e.id, vol: e.vol ?? 1, frame: gaitFrame(p.gait) });
    w.ev.length = 0;
  }
  return out;
}
/** 가장 붐비는 1초에 들린 발소리의 수가 아니라, 첫 소리와 마지막 소리 사이의 평균 걸음 수다. */
const rate = (h: Heard[]): number => (h.length - 1) / (h[h.length - 1].t - h[0].t);
const GUNS: GunId[] = ['rifle', 'smg', 'shotgun', 'dmr'];

describe('걸음과 발소리', () => {
  for (const [name, cap, stride, set, input] of [
    ['걷기', 2.4, STRIDE.walk, () => {}, () => ({ mx: 0.79, my: 0 })],
    ['뛰기', 3.3, STRIDE.run, () => {}, () => ({ mx: 1, my: 0 })],
    ['앉기', 2, STRIDE.crouch, (w: World) => { w.s.player.crouch = true; }, () => ({ mx: 1, my: 0 })],
  ] as const) it(name + ': 1초당 걸음 수가 상한을 넘지 않고, 발이 닿는 그림에서 소리가 난다', () => {
    for (const gun of GUNS) {
      const h = run(w => { w.s.player.guns[1] = gun; w.s.player.weapon = 1; set(w); }, input);
      expect(h.length).toBeGreaterThan(5); expect(rate(h)).toBeLessThanOrEqual(cap + 0.02); expect(h.filter(q => !onGround(q.frame))).toEqual([]);
      for (let i = 1; i < h.length; i++) expect(h[i].id).not.toBe(h[i - 1].id);
    }
    expect(stride).toBeGreaterThan(0.7);
  });
  it('뒷걸음에서도 발이 닿는 그림에서 소리가 난다', () => {
    const h = run(() => {}, () => ({ mx: 0.7, my: 0, ax: -1, ay: 0, aiming: true }));
    expect(h.length).toBeGreaterThan(5); expect(h.filter(q => !onGround(q.frame))).toEqual([]);
  });
  it('방탄판을 입고 무거운 총을 들어도 뛰면 뛰는 소리가 난다', () => {
    const w = new World(1, 1, { primary: 'dmr', sidearm: 'heavy', gear: ['plate', 'plate'] }); w.s.enemies = [];
    const p = w.s.player; p.x = 20; p.y = 2.5; p.weapon = 1; const vol: number[] = []; let noise = 0;
    for (let i = 0; i < 180; i++) { w.step({ ...emptyInput(), mx: 1 }); for (const e of w.ev) if (e.t === 'sfx' && e.id.startsWith('step_')) vol.push(e.vol ?? 1); noise = Math.max(noise, p.noise); w.ev.length = 0; }
    expect(p.run).toBe(true); expect(p.speed).toBeLessThan(PLAYER.run); expect(vol.length).toBeGreaterThan(3); expect(new Set(vol)).toEqual(new Set([0.8]));
  });
  it('멈추면 발을 모으고 소리가 끊긴다', () => {
    const w = new World(1); w.s.enemies = []; const p = w.s.player; p.x = 20; p.y = 2.5; let late = 0;
    for (let i = 0; i < 180; i++) { w.step({ ...emptyInput(), mx: i < 90 ? 1 : 0 }); if (i > 91) late += w.ev.filter(e => e.t === 'sfx' && e.id.startsWith('step_')).length; w.ev.length = 0; if (i === 100) expect(gaitFrame(p.gait)).toBe(-1); }
    expect(late).toBe(0);
  });
  it('제자리에서 앞뒤로 흔들어도 같은 발이 거듭 닿지 않는다', () => {
    const g = newGait(5, 5); let n = 0;
    for (let i = 0; i < 600; i++) if (pace(g, 5 + Math.sin(i / 6) * 0.12, 5, 0, STRIDE.walk)) n++;
    expect(n).toBeLessThanOrEqual(2);
  });
  it('적과 기술자도 발이 닿는 그림에서 소리가 나고, 순찰은 1초에 1.6걸음을 넘지 않는다', () => {
    const w = new World(3, 2), b = new Bot(w, 'stealth'); let bad = 0, steps = 0, vip = 0;
    const last = w.s.enemies.map(() => -9), k = w.s.enemies.map(e => e.gait.k), fast: number[] = [];
    while (w.s.done === 'play' && w.s.tick < 60 * 200) {
      w.step(b.next()); w.ev.length = 0;
      const t = w.s.tick / 60, v = w.s.vip;
      w.s.enemies.forEach((e, i) => {
        if (e.dead || e.gait.k === k[i]) return; k[i] = e.gait.k; if (e.gait.k < -1e8) return;
        steps++; if (!onGround(gaitFrame(e.gait))) bad++;
        if (e.mode === 'patrol') { if (t - last[i] < 1 / 1.62) fast.push(t - last[i]); last[i] = t; } else last[i] = -9;
      });
      if (v && v.gait.on && v.moving > 0) vip++;
    }
    expect(w.s.done).toBe('win'); expect(steps).toBeGreaterThan(100); expect(bad).toBe(0); expect(fast).toEqual([]); expect(vip).toBeGreaterThan(100);
  });
});
