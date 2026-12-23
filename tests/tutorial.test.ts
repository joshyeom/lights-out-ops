import { describe, expect, it } from 'vitest';
import { lamps, spawns } from '../src/sim/map';
import { dist } from '../src/sim/math';
import { findPath, walkable } from '../src/sim/path';
import { STEPS, Tutorial, type StepId } from '../src/sim/tutorial';
import { emptyInput, type Input } from '../src/sim/types';
import { World } from '../src/sim/world';

/** 안내대로 움직이는 자동 입력 */
class Trainee {
  w = new World(1, 3); t = new Tutorial(this.w); time = 0; seen: StepId[] = [this.t.id];
  private pulse = 0;
  step(i: Partial<Input> = {}): void { this.w.step({ ...emptyInput(), ...i }); this.t.step(); this.w.ev.length = 0; this.time += 1 / 60; if (this.seen[this.seen.length - 1] !== this.t.id) this.seen.push(this.t.id); }
  run(sec: number, i: Partial<Input> = {}): void { for (let k = 0; k < sec * 60; k++) this.step(i); }
  go(x: number, y: number, extra: Partial<Input> = {}, m = 0.7): Partial<Input> {
    const p = this.w.s.player; let tx = x, ty = y;
    if (!walkable(p.x, p.y, x, y)) { const q = findPath(p.x, p.y, x, y); let i = 0; while (i * 2 + 2 < q.length && walkable(p.x, p.y, q[i * 2 + 2], q[i * 2 + 3])) i++; if (q.length) { tx = q[i * 2]; ty = q[i * 2 + 1]; } }
    const d = dist(p.x, p.y, tx, ty); return d < 0.1 ? extra : { mx: ((tx - p.x) / d) * m, my: ((ty - p.y) / d) * m, ...extra };
  }
  aim(x: number, y: number, fire = false): Partial<Input> { const p = this.w.s.player, d = dist(p.x, p.y, x, y) || 1; return { ax: (x - p.x) / d, ay: (y - p.y) / d, aiming: true, assist: true, fire: fire && ++this.pulse % 30 === 0 }; }
  /** 지금 단계의 안내를 따른다. */
  follow(): void {
    const w = this.w, p = w.s.player, g = w.guide, id = this.t.id, press = this.w.s.tick % 12 === 0;
    if (this.t.cue === 'crouch') this.step({ crouch: press });
    else if (this.t.cue === 'nvg') this.step({ nvg: press });
    else if (this.t.cue === 'ctx0') this.step({ act: press });
    else if (this.t.cue === 'gear0') { const e = w.s.enemies[4]; this.step({ throwAt: press && w.s.grenades.length === 0 ? { x: e.x, y: e.y, slot: 0 } : null }); }
    else if (id === 'aim' && g) this.step(this.aim(g.x, g.y));
    else if ((id === 'fire' || id === 'lamp') && g) this.step(this.aim(g.x, g.y, true));
    else if (id === 'crouch') this.step(this.go(p.y < 5.5 ? 18 : 12, p.x > 17.5 ? 6.2 : p.x < 12.5 ? 4.6 : p.y));
    else if (g) this.step(this.go(g.x, g.y));
    else this.step();
  }
  until(id: StepId, limit = 90): void { const end = this.time + limit; while (this.t.id !== id && this.time < end) this.follow(); expect(this.t.id).toBe(id); }
  finish(limit = 180): void { const end = this.time + limit; while (!this.t.finished && this.time < end) this.follow(); expect(this.t.id).toBe('done'); expect(this.t.finished).toBe(true); expect(this.w.s.player.dead).toBe(false); expect(this.w.s.done).toBe('play'); expect(this.seen).toEqual([...STEPS]); }
}

describe('튜토리얼 연습', () => {
  it('안내대로 하면 끝까지 간다', () => { const a = new Trainee(); a.finish(); console.log('튜토리얼 연습 자동 완주 ' + a.time.toFixed(0) + '초'); expect(a.t.caught).toBe(0); });
  it('시키기 전에 표적과 전등을 모두 쏘고 섬광탄을 다 써도 막히지 않는다', () => {
    const a = new Trainee(), p = a.w.s.player;
    a.run(0.1, { crouch: true }); a.run(0.3); a.run(1 / 60, { nvg: true });
    for (let k = 0; k < 3; k++) { a.run(1 / 60, { throwAt: { x: 8, y: 8, slot: 0 } }); a.run(2); }
    for (const l of lamps.slice(0, 6)) for (let n = 0; n < 400 && !a.w.s.lamps[lamps.indexOf(l)].broken; n++) a.step({ ...a.go(l.x, l.y > 5 ? l.y - 1.6 : l.y + 1.6), ...a.aim(l.x, l.y, true) });
    a.w.s.lamps.slice(0, 6).forEach(l => { l.broken = true; });
    for (const t of a.w.targets) for (let n = 0; n < 200; n++) a.step(a.aim(t.x, t.y, true));
    expect(p.mag[0] + p.reserve[0]).toBeGreaterThan(0); a.run(1.5); expect(p.gearN[0]).toBeGreaterThan(0);
    a.finish();
  });
  it('적을 쏘거나 서서 제압하거나 들켜도 그 단계를 다시 할 수 있다', () => {
    const a = new Trainee(); a.until('kill');
    const e = a.w.s.enemies[3], p = a.w.s.player;
    // 총으로 쓰러뜨리면 적이 다시 선다.
    for (let n = 0; n < 1200 && !e.dead; n++) a.step(dist(p.x, p.y, e.x, e.y) > 7 ? a.go(e.x, e.y) : a.aim(e.x, e.y, true));
    expect(e.dead).toBe(true); a.run(1.2); expect(a.t.id).toBe('kill'); expect(e.dead).toBe(false); expect(a.w.s.corpses.length).toBe(0);
    // 서서 제압해도 암살로 치지 않고 적이 다시 선다.
    if (p.crouch) a.step({ crouch: true });
    Object.assign(p, { x: 31.2, y: 5, ang: 0 }); for (let n = 0; n < 600 && !e.dead; n++) a.step(a.w.options[0]?.kind === 'takedown' ? { act: a.w.s.tick % 12 === 0 } : a.go(e.x, e.y, {}, 0.45));
    expect(e.dead).toBe(true); expect(a.w.s.stats.knifed).toBe(0); a.run(1.2); expect(a.t.id).toBe('kill'); expect(e.dead).toBe(false);
    // 뛰어가서 들킨다.
    const n0 = a.t.caught; for (let n = 0; n < 1500 && a.t.caught === n0; n++) a.step(a.go(35.6, 5, {}, 1)); expect(a.t.caught).toBe(n0 + 1); expect(p.x).toBeCloseTo(21.6, 0); expect(e.mode).toBe('patrol');
    a.until('throw');
    const f = a.w.s.enemies[4]; for (let n = 0; n < 1500 && !f.dead && a.t.id === 'throw'; n++) a.step(dist(p.x, p.y, f.x, f.y) > 7 ? a.go(f.x, f.y) : a.aim(f.x, f.y, true));
    expect(a.t.id).toBe('throw'); a.run(1.2); expect(f.dead).toBe(false);
    a.finish();
  });
  it('투시경 없이 복도를 지나거나 문을 닫고 되돌아가도 막히지 않는다', () => {
    const a = new Trainee(), p = a.w.s.player; a.until('nvg'); if (p.nvg) a.step({ nvg: true });
    for (let n = 0; n < 1800 && dist(p.x, p.y, 40, 16) > 0.5; n++) a.step(a.go(40, 16));
    expect(a.t.id).toBe('nvg'); expect(a.t.cue).toBe('nvg');
    // 되돌아가 문을 닫는다.
    for (let n = 0; n < 1800 && dist(p.x, p.y, 36.9, 8) > 0.3; n++) a.step(a.go(36.9, 8));
    a.w.useDoor(1, false, 1.5, true); a.run(1); a.w.step({ ...emptyInput(), ax: 1 }); a.run(0.4, { ax: 1 });
    expect(a.w.options[0]?.kind).toBe('door'); a.run(0.1, { act: true }); a.run(1.2);
    a.finish();
  });
  it('기록에 들어가는 승리 이벤트를 내지 않고, 잠긴 문은 열 수 없다', () => {
    const w = new World(1, 3), t = new Tutorial(w); expect(t.id).toBe('move'); Object.assign(w.s.player, { x: 22.3, y: 5, ang: 0 }); w.step(emptyInput()); w.options = w.findOptions(); expect(w.options).toEqual([]);
    expect(spawns.length).toBe(5); expect(w.s.enemies.every(e => e.dead)).toBe(true);
  });
});
