import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Controls } from '../src/input/controls';
import { DT } from '../src/sim/config';
import { angDiff } from '../src/sim/math';
import type { Input } from '../src/sim/types';
import { World } from '../src/sim/world';

type Fn = (e: unknown) => void;
/** Controls가 쓰는 만큼만 흉내 낸 DOM 요소 */
class El {
  on = new Map<string, Fn[]>(); className = ''; style: Record<string, string> = {}; kids: El[] = []; parent: El | null = null; cls = new Set<string>();
  classList = { add: (...c: string[]) => c.forEach(x => this.cls.add(x)), remove: (...c: string[]) => c.forEach(x => this.cls.delete(x)), toggle: (c: string, v?: boolean) => { if (v ?? !this.cls.has(c)) this.cls.add(c); else this.cls.delete(c); } };
  addEventListener(t: string, f: Fn): void { this.on.set(t, [...(this.on.get(t) ?? []), f]); }
  appendChild(c: El): El { c.parent = this; this.kids.push(c); return c; }
  remove(): void { if (this.parent) this.parent.kids = this.parent.kids.filter(k => k !== this); }
  releasePointerCapture(): void {}
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0 }; }
}
let win: El, pad: El, ctl: Controls, w: World, clock = 0, shots = 0;
const RIGHT = 600, LEFT = 150, Y = 200;

/** 손가락이 el에 닿는다. 버튼이 전파를 막으면 pad로 넘어가지 않는다. */
function fire(type: string, id: number, x: number, y: number, el: El = pad): void {
  let stop = false;
  const e = { type, pointerId: id, pointerType: 'touch', clientX: x, clientY: y, button: 0, preventDefault() {}, stopPropagation() { stop = true; } };
  if (type === 'pointerdown') { for (const f of win.on.get(type) ?? []) f(e); for (const f of el.on.get(type) ?? []) f(e); if (el !== pad && !stop) for (const f of pad.on.get(type) ?? []) f(e); } else for (const f of win.on.get(type) ?? []) f(e);
}
/** ms만큼 시뮬레이션을 돌린다. */
function run(ms: number, each?: (i: Input) => void): void {
  for (let t = 0; t < ms - 0.01; t += DT * 1000) {
    const i = ctl.read(); each?.(i); const before = w.s.stats.shots;
    w.step(i); ctl.consume(); w.ev.length = 0; shots += w.s.stats.shots - before; clock += DT * 1000;
  }
}
function drag(id: number, x: number, y: number, dx: number, dy: number, ms: number): void {
  fire('pointerdown', id, x, y); const n = Math.max(1, Math.round(ms / 16.7));
  for (let k = 1; k <= n; k++) { fire('pointermove', id, x + (dx * k) / n, y + (dy * k) / n); run(DT * 1000); }
}
const tap = (id: number, x: number, ms = 70): void => { fire('pointerdown', id, x, Y); run(ms); fire('pointerup', id, x, Y); };

beforeEach(() => {
  win = new El(); pad = new El(); clock = 1000; shots = 0;
  const g = { window: win, document: Object.assign(new El(), { createElement: () => new El() }), matchMedia: () => ({ matches: true }), innerWidth: 844, navigator: { vibrate() {} } };
  for (const [k, v] of Object.entries(g)) vi.stubGlobal(k, v);
  Object.assign(win, { setTimeout: (f: () => void) => { f(); return 0; } });
  ctl = new Controls(pad as unknown as HTMLElement); ctl.now = () => clock; ctl.enabled = true;
  w = new World(1); for (const e of w.s.enemies) { e.dead = true; e.x = e.y = -50; }
  Object.assign(w.s.player, { x: 20, y: 4.5, ang: 0, weapon: 1 });
  ctl.playerAt = () => w.s.player; ctl.foes = () => [];
});

describe('오른쪽 화면 조작', () => {
  it('끌기 50회는 느리든 빠르든 한 발도 쏘지 않는다', () => {
    for (let k = 0; k < 50; k++) {
      const len = 12.5 + (187.5 * k) / 49, a = k * 0.7, slow = k % 2 === 0;
      drag(1, RIGHT, Y, Math.cos(a) * len, Math.sin(a) * len, slow ? 700 : 60);
      if (k % 5 === 0) run(400);
      fire('pointerup', 1, 0, 0); run(60);
    }
    expect(shots).toBe(0);
  });
  it('탭 50회에 50발을 쏜다', () => {
    for (let k = 0; k < 50; k++) { w.s.player.mag[1] = 30; tap(1, RIGHT, 20 + k * 4); run(330); }
    expect(shots).toBe(50);
  });
  it('가만히 누르고 있으면 뗄 때까지 연사하고, 끌면 총구가 따라간다', () => {
    fire('pointerdown', 1, RIGHT, Y); run(160); expect(shots).toBe(0);
    run(500); const n = shots; expect(n).toBeGreaterThan(3);
    for (let k = 1; k <= 10; k++) { fire('pointermove', 1, RIGHT, Y + k * 6); run(DT * 1000); }
    run(400); expect(shots).toBeGreaterThan(n); expect(Math.abs(angDiff(w.s.player.ang, Math.PI / 2))).toBeLessThan(0.1);
    fire('pointerup', 1, RIGHT, Y + 60); run(50); const end = shots; run(800); expect(shots).toBe(end);
  });
  for (const lefty of [false, true]) describe(lefty ? '왼손잡이 배치' : '오른손잡이 배치', () => {
    const MOVE = lefty ? RIGHT : LEFT, AIM = lefty ? LEFT : RIGHT;
    beforeEach(() => { ctl.leftHanded = lefty; });
    it('왼쪽으로 걸으며 오른쪽을 조준했다가 떼고 탭하면 오른쪽으로 나간다', () => {
      fire('pointerdown', 1, MOVE, Y); fire('pointermove', 1, MOVE - 40, Y); drag(2, AIM, Y, 60, 0, 200); run(200);
      fire('pointerup', 2, AIM + 60, Y); run(700); expect(w.s.player.x).toBeLessThan(20);
      tap(3, AIM); let ang = NaN; run(300, i => { if (i.fire) ang = w.s.player.ang; });
      expect(shots).toBe(1); expect(Math.abs(angDiff(ang, 0))).toBeLessThan(0.06);
      // 쏘면 유지 시간이 다시 1.2초로 늘어난다.
      run(800); expect(ctl.read().aiming).toBe(true); run(600); expect(ctl.read().aiming).toBe(false);
    });
    it('이동, 조준, 발사 손가락 3개를 함께 쓴다', () => {
      fire('pointerdown', 1, MOVE, Y); fire('pointermove', 1, MOVE - 40, Y); drag(2, AIM, Y, 0, -60, 150); run(250); expect(shots).toBe(0);
      tap(3, AIM + 40); run(200); expect(shots).toBe(1);
      fire('pointerdown', 3, AIM + 40, Y); run(600); expect(shots).toBeGreaterThan(3); expect(Math.abs(angDiff(w.s.player.ang, -Math.PI / 2))).toBeLessThan(0.1);
      const i = ctl.read(); expect(i.mx).toBeLessThan(-0.5); expect(i.ay).toBeCloseTo(-1); expect(i.assist).toBe(true);
    });
    it('이동 쪽 화면을 쳐도 쏘지 않는다', () => { for (let k = 0; k < 5; k++) { tap(1, MOVE); run(300); } expect(shots).toBe(0); });
  });
  it('조준하지 않고 치면 보이는 적 중 바라보는 방향에서 가장 가까운 적에게 쏜다', () => {
    ctl.foes = () => [{ id: 1, x: 20, y: 9.5 }, { id: 2, x: 15, y: 4.5 }];
    let aim = NaN, ang = NaN; tap(1, RIGHT); run(300, i => { if (i.fire) { aim = Math.atan2(i.ay, i.ax); ang = w.s.player.ang; expect(i.aiming && i.assist).toBe(true); } });
    expect(shots).toBe(1); expect(aim).toBeCloseTo(Math.PI / 2, 1); expect(Math.abs(angDiff(ang, aim))).toBeLessThan(0.06);
  });
  it('보이는 적이 없으면 바라보는 방향으로 쏜다', () => {
    w.s.player.ang = 1; let aim = NaN; tap(1, RIGHT); run(200, i => { if (i.fire) aim = Math.atan2(i.ay, i.ax); }); expect(shots).toBe(1); expect(aim).toBeCloseTo(1, 5);
  });
  it('뒤에 있는 적을 치면 몸이 돌 때까지 기다리되 0.25초를 넘기지 않는다', () => {
    ctl.foes = () => [{ id: 1, x: 15, y: 4.5 }]; tap(1, RIGHT, 20); let t = 0, at = -1; run(400, i => { t += DT; if (i.fire && at < 0) at = t; });
    expect(at).toBeGreaterThan(0.1); expect(at).toBeLessThanOrEqual(0.25 + DT * 1.5);
  });
  it('버튼 위 터치는 쏘지 않는다', () => {
    const b = new El(), g = new El(), c = new El(); ctl.bindTap(b as unknown as HTMLElement, 'crouch'); ctl.bindGear(g as unknown as HTMLElement, 0); ctl.bindHold(c as unknown as HTMLElement, 0);
    for (const q of [b, g, c]) { fire('pointerdown', 5, RIGHT, Y, q); run(400); fire('pointerup', 5, RIGHT, Y); run(300); } expect(shots).toBe(0);
  });
  it('화면이 바뀌면 대기 중인 발사와 누르고 있던 손가락을 지운다', () => {
    ctl.foes = () => [{ id: 1, x: 15, y: 4.5 }]; tap(1, RIGHT, 20); ctl.release(); ctl.enabled = false; run(100); ctl.enabled = true; run(500); expect(shots).toBe(0);
    fire('pointerdown', 1, RIGHT, Y); run(400); expect(shots).toBeGreaterThan(0); ctl.release(); const n = shots; run(500); fire('pointerup', 1, RIGHT, Y); run(300); expect(shots).toBe(n); expect(pad.kids.length).toBe(2);
  });
});
