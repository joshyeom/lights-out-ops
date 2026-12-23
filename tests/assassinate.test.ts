import { describe, expect, it } from 'vitest';
import { dist } from '../src/sim/math';
import { cell } from '../src/sim/map';
import { findPath, walkable } from '../src/sim/path';
import { emptyInput, type Enemy, type Input } from '../src/sim/types';
import { World } from '../src/sim/world';

/** 임무 1에서 걸어 다니는 적 6명 */
const WALKERS = [0, 1, 3, 4, 5, 7];
interface Run { shown: number; done: number; spotted: boolean; noticed: boolean; who: number }

/** 순찰하는 적의 4타일 뒤에 앉아서 따라가고, 버튼이 뜨면 누른다. 시드마다 적과 출발 시점이 다르다. */
function chase(seed: number, limit = 20): Run {
  const w = new World(seed), who = WALKERS[seed % WALKERS.length], e = w.s.enemies[who], p = w.s.player;
  for (const o of w.s.enemies) if (o !== e) { o.dead = true; o.x = o.y = -50; }
  // 적이 4타일 넘게 이어서 걸을 때까지 기다린다. 그동안 플레이어는 멀리 떨어져 있다.
  const trail: { x: number; y: number }[] = [];
  let walked = 0, skip = 60 * (seed * 1.7);
  p.x = 3.4; p.y = 4.15; p.crouch = true;
  for (let t = 0; t < 60 * 120; t++) {
    const ox = e.x, oy = e.y;
    w.s.grace = 1; w.step(emptyInput()); w.ev.length = 0;
    const d = dist(ox, oy, e.x, e.y);
    if (d < 0.002) { trail.length = 0; walked = 0; } else { trail.push({ x: ox, y: oy }); walked += d; }
    if (--skip <= 0 && walked > 4.05 && walked < 4.6) break;
  }
  let k = trail.length - 1, back = 0;
  while (k > 0 && back < 4) { back += dist(trail[k].x, trail[k].y, trail[k - 1].x, trail[k - 1].y); k--; }
  p.x = trail[k].x; p.y = trail[k].y; p.crouch = true; p.ang = Math.atan2(e.y - p.y, e.x - p.x); w.s.grace = 0; e.meter = 0;
  const out: Run = { shown: -1, done: -1, spotted: false, noticed: false, who };
  for (let t = 1; t <= limit * 60; t++) {
    const inp = emptyInput();
    if (w.options[0]?.kind === 'takedown') { if (out.shown < 0) out.shown = t / 60; inp.act = t % 2 === 0; }
    let tx = e.x, ty = e.y;
    if (!walkable(p.x, p.y, tx, ty)) { const q = findPath(p.x, p.y, tx, ty); let i = 0; while (i * 2 + 2 < q.length && walkable(p.x, p.y, q[i * 2 + 2], q[i * 2 + 3])) i++; if (q.length) { tx = q[i * 2]; ty = q[i * 2 + 1]; } }
    const a = Math.atan2(ty - p.y, tx - p.x);
    if (dist(p.x, p.y, e.x, e.y) > 0.5) { inp.mx = Math.cos(a); inp.my = Math.sin(a); }
    w.step(inp); w.ev.length = 0;
    if (e.mode === 'suspicious' || e.mode === 'investigate') out.noticed = true;
    if (e.mode === 'combat') { out.spotted = true; break; }
    if (e.dead) { out.done = t / 60; break; }
  }
  return out;
}

/** 적 1명만 남겨 (22, 12)에 동쪽을 보게 세우고, 플레이어를 dx, dy만큼 떨어뜨려 앉힌다. */
function duel(dx: number, dy: number, crouch = true): { w: World; e: Enemy } {
  const w = new World(1), e = w.s.enemies[0], p = w.s.player;
  for (const o of w.s.enemies) if (o !== e) { o.dead = true; o.x = o.y = -50; }
  Object.assign(e, { x: 22, y: 12, ang: 0, homeAng: 0, route: [22, 12, 999], routeI: 0, wait: 999, path: [] });
  Object.assign(p, { x: 22 + dx, y: 12 + dy, ang: Math.atan2(-dy, -dx), crouch }); w.s.grace = 0;
  return { w, e };
}
function hold(w: World, sec: number, i: Partial<Input> = {}): void { for (let t = 0; t < Math.round(sec * 60); t++) w.step({ ...emptyInput(), ...i }); }

describe('암살 규칙', () => {
  it('앉은 채 등 뒤 1.7타일 안이면 암살 버튼이 첫 번째로 뜨고, 0.45초 안에 소리 없이 끝난다', () => {
    const { w, e } = duel(-1.6, 0), far = w.s.enemies[1];
    Object.assign(far, { dead: false, x: 22, y: 13.2, ang: Math.PI / 2, homeAng: Math.PI / 2, route: [22, 13.2, 999], wait: 999, path: [] });
    e.y = 12; let heard = 0; const noise = w.noise.bind(w); w.noise = (...a) => { heard++; noise(...a); };
    w.step(emptyInput()); w.options = w.findOptions(); expect(w.options[0]).toMatchObject({ kind: 'takedown', label: '암살', ref: 0 });
    hold(w, 0.45, { act: true });
    expect(e.dead).toBe(true); expect(heard).toBe(0); expect(far.meter).toBe(0); expect(w.s.stats).toMatchObject({ knifed: 1, takedowns: 1, kills: 0, loud: 0 });
  });
  it('1.7타일 밖, 앞쪽, 벽 너머, 교전 중인 적은 대상이 아니다', () => {
    expect(duel(-1.8, 0).w.takedownTarget()).toBe(-1); expect(duel(1.2, 0).w.takedownTarget()).toBe(-1);
    const a = duel(-1.4, 0); a.e.mode = 'combat'; expect(a.w.takedownTarget()).toBe(-1); a.e.blind = 1; expect(a.w.takedownTarget()).toBe(0);
    // (0, 0)부터 이어지는 바깥 벽을 사이에 둔다.
    const b = duel(-1.4, 0); let walls = 0;
    for (let y = 2; y < 30; y++) for (let x = 2; x < 50; x++) if (cell(x, y) === 1 && cell(x - 1, y) === 0 && cell(x + 1, y) === 0) { walls++; Object.assign(b.e, { x: x + 1.2, y: y + 0.5, ang: 0 }); Object.assign(b.w.s.player, { x: x - 0.2, y: y + 0.5 }); expect(b.w.takedownTarget()).toBe(-1); }
    expect(walls).toBeGreaterThan(0);
  });
  it('서 있으면 지금처럼 1.25타일에서 제압하고 암살로 세지 않는다', () => {
    expect(duel(-1.5, 0, false).w.takedownTarget()).toBe(-1);
    const { w, e } = duel(-1.1, 0, false); w.step(emptyInput()); w.options = w.findOptions(); expect(w.options[0].label).toBe('제압');
    hold(w, 0.6, { act: true }); expect(e.dead).toBe(false); hold(w, 0.3, { act: true }); expect(e.dead).toBe(true); expect(w.s.stats).toMatchObject({ knifed: 0, takedowns: 1 });
  });
  it('앉은 채 등 뒤에 붙으면 돌아보지 않고, 서 있거나 앞에서 닿으면 돌아본다', () => {
    const a = duel(-0.55, 0); hold(a.w, 1.5); expect(a.e.mode).toBe('patrol'); expect(a.e.meter).toBe(0);
    const b = duel(-0.55, 0, false); hold(b.w, 0.5); expect(b.e.mode).not.toBe('patrol');
    const c = duel(0, 0.55); c.e.ang = 0; hold(c.w, 0.5); expect(c.e.mode).not.toBe('patrol');
  });
});

describe('앉아서 뒤쫓아 암살하기', () => {
  it('시드 10개 중 9개 이상이 8초 안에 암살하고 발각되지 않는다', () => {
    const r = Array.from({ length: 10 }, (_, i) => chase(i + 1));
    console.log(r.map((q, i) => '시드 ' + (i + 1) + ' 적 ' + q.who + ' | 버튼 ' + (q.shown < 0 ? '안 뜸' : q.shown.toFixed(2) + '초') + ' | 완료 ' + (q.done < 0 ? '못 함' : q.done.toFixed(2) + '초') + ' | 발각 ' + (q.spotted ? 1 : 0) + ' | 의심 ' + (q.noticed ? 1 : 0)).join('\n'));
    expect(r.filter(q => q.done > 0 && q.done <= 8).length).toBeGreaterThanOrEqual(9);
    expect(r.filter(q => q.spotted).length).toBe(0);
  });
});
