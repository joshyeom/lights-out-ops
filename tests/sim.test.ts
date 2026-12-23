import { describe, expect, it } from 'vitest';
import { DARK, VISION } from '../src/sim/config';
import { detectRate } from '../src/sim/detection';
import { brightness, lampLit } from '../src/sim/light';
import { bomb, breaker, lamps } from '../src/sim/map';
import { dist } from '../src/sim/math';
import { emptyInput, type Enemy, type Input } from '../src/sim/types';
import { buildPoly, collectVisible, newDrawList, newPoly, pointInPoly } from '../src/sim/vision';
import { World } from '../src/sim/world';

function quiet(w: World): void { for (const e of w.s.enemies) { e.x = 30 + (e.id % 5); e.y = 2.5; e.mode = 'patrol'; e.route = [e.x, e.y, 999]; e.routeI = 0; e.wait = 999; e.homeAng = 0; e.ang = 0; e.sentry = true; e.idleT = 9999; } w.s.grace = 0; }
function place(w: World, x: number, y: number, ang: number): void { const p = w.s.player; p.x = x; p.y = y; p.ang = ang; p.light = brightness(w.s, x, y); }
function putEnemy(w: World, id: number, x: number, y: number, ang: number): Enemy { const e = w.s.enemies[id]; e.x = x; e.y = y; e.ang = ang; e.homeAng = ang; e.route = [x, y, 999]; e.light = brightness(w.s, x, y); return e; }
function heard(w: World): string[] { return w.ev.flatMap(e => (e.t === 'sfx' ? [e.id] : [])); }
function run(w: World, sec: number, inp: Partial<Input> = {}): void { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) w.step({ ...emptyInput(), ...inp }); }

describe('맞는 소리', () => {
  it('플레이어가 맞으면 방탄판이 있든 없든 소리가 난다', () => {
    const w = new World(1), p = w.s.player; p.gear[0] = 'plate'; p.gearN[0] = 1; w.ev.length = 0;
    w.hurtPlayer(34, 0, 0); expect(heard(w)).toEqual(['armor_hit']);
    p.invuln = 0; w.ev.length = 0; w.hurtPlayer(34, 0, 0); expect(heard(w)).toEqual(['hit_flesh']);
    p.invuln = 0; w.ev.length = 0; w.hurtPlayer(99, 0, 0); expect(w.s.done).toBe('dead'); expect(heard(w)).toEqual(['hit_flesh']);
  });
  it('화면 밖의 적이 말하면 파동을 띄운다', () => {
    const w = new World(1); w.draw.enemies.length = 0; w.ev.length = 0; const e = w.s.enemies[0]; e.x = w.s.player.x + 4; e.y = w.s.player.y;
    w.speak(e, 'alert_1', true); expect(w.ev.some(v => v.t === 'ripple' && v.kind === 'voice')).toBe(true);
  });
});
describe('시야', () => {
  it('벽 뒤의 점은 시야 다각형 밖이고 앞의 점은 안이다', () => {
    const poly = newPoly();
    new World(1);
    // 홀 안(20.5, 12)에서 북쪽을 보면 선반(y 7.6) 뒤는 가려진다.
    buildPoly(poly, 22, 12, -Math.PI / 2, VISION.half, VISION.range, false, false);
    expect(pointInPoly(poly, 22, 9.5)).toBe(true);
    expect(pointInPoly(poly, 22, 6.5)).toBe(false);
    expect(pointInPoly(poly, 22, 13)).toBe(false);
    // 서쪽 벽(x 17) 너머
    buildPoly(poly, 19.5, 9, Math.PI, VISION.half, VISION.range, false, false);
    expect(pointInPoly(poly, 18.4, 9)).toBe(true);
    expect(pointInPoly(poly, 15, 9)).toBe(false);
  });
  it('유리창은 통과하고 낮은 엄폐물은 앉으면 가린다', () => {
    const w = new World(1); quiet(w);
    place(w, 20.5, 24.5, Math.PI);
    const e = putEnemy(w, 0, 15, 24.5, 0);
    e.light = 1;
    expect(collectVisible(w.s, newDrawList()).enemies).toContain(0);
    place(w, 12.4, 13.6, Math.PI / 2);
    putEnemy(w, 0, 12.4, 18, 0).light = 1;
    expect(collectVisible(w.s, newDrawList()).enemies).toContain(0);
    w.s.player.crouch = true;
    expect(collectVisible(w.s, newDrawList()).enemies).not.toContain(0);
  });
  it('시야 밖의 적, 시체, 총알은 그리기 목록에 없다', () => {
    const w = new World(1); quiet(w);
    place(w, 20, 12, 0);
    const front = putEnemy(w, 0, 24, 12, 0), back = putEnemy(w, 1, 18.6, 12.2, 0), wall = putEnemy(w, 2, 20, 20, 0);
    front.light = back.light = wall.light = 1;
    w.s.corpses.push({ id: 5, x: 20, y: 20.4, ang: 0, who: 'a', ko: true, found: false, variant: 0 });
    w.s.bullets.push({ x: 20, y: 20, dx: 1, dy: 0, dmg: 1, owner: 1, low: false, ox: 0, oy: 0, life: 1, near: 9, far: 1, breach: false });
    const d = collectVisible(w.s, newDrawList());
    expect(d.enemies).toEqual([0]);
    expect(d.corpses).toEqual([]);
    expect(d.bullets).toEqual([]);
    expect(VISION.memory).toBe('none');
  });
  it('어두운 곳의 적은 4칸 안에서만 보이고 야간투시경을 켜면 멀리서도 보인다', () => {
    const w = new World(1); quiet(w); w.s.power = false;
    place(w, 20, 12, 0);
    const e = putEnemy(w, 0, 26, 12, 0);
    expect(e.light).toBeLessThan(DARK);
    expect(collectVisible(w.s, newDrawList()).enemies).not.toContain(0);
    e.x = 23.5;
    const d = collectVisible(w.s, newDrawList());
    expect(d.enemies).toContain(0); expect(d.dim[0]).toBe(true);
    e.x = 26; w.s.player.nvg = true;
    expect(collectVisible(w.s, newDrawList()).enemies).toContain(0);
  });
  it('조준하면 0.2초 안에 60도, 15칸으로 바뀐다', () => {
    const w = new World(1); quiet(w);
    run(w, 0.22, { aiming: true, ax: 1 });
    expect(w.s.player.fovHalf).toBeCloseTo(VISION.aimHalf, 5);
    expect(w.s.player.range).toBeCloseTo(15, 5);
  });
});

describe('적의 감지', () => {
  function timeToSpot(light: number, d: number): number { let m = 0, t = 0; while (m < 1 && t < 600) { m += detectRate(d, 0, light, false, 1) / 60; t += 1 / 60; } return t; }
  it('같은 거리에서 어두운 곳은 밝은 곳보다 2.5배 이상 늦게 발각된다', () => {
    for (const d of [2, 4, 6, 8, 10, 12]) expect(timeToSpot(DARK, d) / timeToSpot(0.8, d)).toBeGreaterThan(2.5);
  });
  it('실제 게임에서도 정전 전후의 발각 시간이 2.5배 이상 차이 난다', () => {
    const measure = (power: boolean): number => {
      const w = new World(3); quiet(w); w.s.power = power; w.s.repairT = 999;
      place(w, 22.2, 12.2, 0);
      const e = putEnemy(w, 0, 27.5, 12.2, Math.PI);
      let t = 0;
      while (e.mode !== 'combat' && t < 1800) { e.x = 27.5; e.y = 12.2; e.ang = Math.PI; w.step(emptyInput()); t++; }
      return t / 60;
    };
    const lit = measure(true), dark = measure(false);
    expect(lit).toBeLessThan(2);
    expect(dark / lit).toBeGreaterThan(2.5);
  });
  it('등 뒤에 있으면 보이지 않는다', () => {
    const w = new World(1); quiet(w);
    place(w, 21, 12, 0);
    const e = putEnemy(w, 0, 23, 12, 0);
    w.step(emptyInput());
    expect(e.sees).toBe(false);
  });
});

describe('소리', () => {
  it('경로 거리로 줄고 벽 너머에는 들리지 않는다', () => {
    const w = new World(1); quiet(w);
    const near = putEnemy(w, 0, 22, 12, 0), wall = putEnemy(w, 1, 20.5, 20.5, 0);
    // 직선 거리 4칸이지만 벽을 돌아가면 훨씬 멀다.
    w.noise(20.5, 16.8, 7, 'step');
    expect(w.noiseField.at(wall.x, wall.y)).toBeGreaterThan(7);
    expect(wall.mode).toBe('patrol');
    expect(near.mode).not.toBe('patrol');
  });
  it('소총 소리를 들은 적은 확인하러 오지만 동시에 3명까지만 온다', () => {
    const w = new World(2); w.s.grace = 0;
    place(w, 27, 12, 0);
    w.noise(27, 12, 18, 'shot');
    const n = w.s.enemies.filter(e => e.mode === 'investigate').length;
    expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(3);
  });
  it('앉아서 걸으면 뒤의 적이 듣지 못하고 뛰면 듣는다', () => {
    const go = (crouch: boolean): string => {
      const w = new World(4); quiet(w); place(w, 20, 12, 0); w.s.player.crouch = crouch;
      const e = putEnemy(w, 0, 27, 12, 0);
      run(w, 1, { mx: 1 });
      return e.mode;
    };
    expect(go(true)).toBe('patrol'); expect(go(false)).not.toBe('patrol');
  });
});

describe('문, 전등, 배전반', () => {
  it('짧게 누르면 조용히 열고, 길게 누르면 걷어차 뒤의 적이 비틀거린다', () => {
    const w = new World(1); quiet(w);
    place(w, 34.4, 9.5, 0); w.step(emptyInput());
    w.options = w.findOptions();
    expect(w.options[0].kind).toBe('door');
    run(w, 0.1, { act: true }); run(w, 1);
    expect(w.s.doors[2].open).toBe(1);

    const k = new World(1); quiet(k);
    place(k, 34.4, 9.5, 0); k.step(emptyInput()); k.options = k.findOptions();
    const e = putEnemy(k, 0, 36.8, 9.5, 0);
    run(k, 0.5, { act: true });
    expect(k.s.doors[2].open).toBe(1);
    expect(e.stagger).toBeGreaterThan(0.7);
  });
  it('전등을 쏘면 영구히 꺼지고 주변이 어두워진다', () => {
    const w = new World(1); quiet(w);
    place(w, 19, 11.6, 0);
    const before = brightness(w.s, 22.2, 11.6);
    for (let i = 0; i < 40 && !w.s.lamps[7].broken; i++) run(w, 0.4, { ax: 1, aiming: true, fire: true, reload: true });
    expect(w.s.lamps[7].broken).toBe(true);
    expect(brightness(w.s, 22.2, 11.6)).toBeLessThan(before * 0.4);
    w.setPower(false); w.setPower(true);
    expect(lampLit(w.s, 7)).toBe(false);
  });
  it('배전반을 내리면 실내 전등이 모두 꺼지고 적 1명이 다시 올린다', () => {
    const w = new World(1); w.s.grace = 1e9;
    place(w, breaker.x - 1, breaker.y, 0);
    putEnemy(w, 9, 47.5, 27.5, Math.PI); w.step(emptyInput()); w.options = w.findOptions();
    expect(w.options.map(o => o.kind)).toContain('breaker');
    run(w, 1, { act: true });
    expect(w.s.power).toBe(false);
    lamps.forEach((l, i) => { if (l.indoor && l.fixture !== 'beacon') expect(lampLit(w.s, i)).toBe(false); });
    place(w, 27, 24.5, 0);
    run(w, 4);
    expect(w.s.enemies.filter(e => e.mode === 'repair').length).toBe(1);
    run(w, 30);
    expect(w.s.power).toBe(true);
  });
  it('섬광탄에 노출된 적은 3초 동안 앞을 못 본다', () => {
    const w = new World(1); quiet(w);
    place(w, 20, 12, 0);
    const e = putEnemy(w, 0, 27, 12, Math.PI); e.blind = 0.01;
    run(w, 1 / 60, { throwAt: { x: 25, y: 12 } });
    for (let i = 0; i < 90 && w.s.grenades.length; i++) { e.meter = 0; w.step(emptyInput()); }
    expect(e.blind).toBeGreaterThan(2.9);
  });
  it('뒤에서 제압하면 0.8초 뒤 쓰러지고 시체를 끌 수 있다', () => {
    const w = new World(1); quiet(w);
    place(w, 21.2, 12, 0); w.s.player.crouch = true;
    const e = putEnemy(w, 0, 22.1, 12, 0);
    w.step(emptyInput()); w.options = w.findOptions();
    expect(w.options[0].kind).toBe('takedown');
    run(w, 0.9, { act: true });
    expect(e.dead && e.ko).toBe(true);
    run(w, 0.2); w.options = w.findOptions();
    expect(w.options[0].kind).toBe('drag');
    const x0 = w.s.corpses[0].x;
    run(w, 0.05, { act: true }); run(w, 2, { mx: -1 });
    expect(w.s.corpses[0].x).toBeLessThan(x0 - 1.5);
  });
});

describe('해제와 저장 지점', () => {
  it('4초 동안 눌러야 해제되고 손을 떼면 멈춘다. 죽으면 저장 지점부터 이어 간다', () => {
    const w = new World(1); quiet(w);
    place(w, bomb.x + 1.1, bomb.y - 0.9, 2); w.step(emptyInput()); w.options = w.findOptions();
    expect(w.options[0].kind).toBe('defuse');
    run(w, 2, { act: true }); expect(w.s.defused).toBe(false);
    run(w, 0.2); w.options = w.findOptions();
    run(w, 2.3, { act: true });
    expect(w.s.defused).toBe(true); expect(w.s.objective).toBe(2);
    const at = { x: w.s.player.x, y: w.s.player.y };
    run(w, 2, { mx: 1 });
    w.hurtPlayer(34, 0, 0); w.s.player.invuln = 0; w.hurtPlayer(34, 0, 0); w.s.player.invuln = 0;
    expect(w.s.done).toBe('play');
    w.hurtPlayer(34, 0, 0);
    expect(w.s.done).toBe('dead');
    const t0 = performance.now(); w.restore();
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(w.s.done).toBe('play'); expect(w.s.defused).toBe(true);
    expect(dist(w.s.player.x, w.s.player.y, at.x, at.y)).toBeLessThan(0.1);
    place(w, 5, 35, 0); w.step(emptyInput());
    expect(w.s.done).toBe('win');
  });
});

describe('적의 무전', () => {
  it('발견한 적을 2.5초 안에 막지 못하면 최대 4명을 부르고, 막으면 부르지 않는다', () => {
    const go = (stop: boolean): { called: boolean; rush: number } => {
      const w = new World(5); w.s.grace = 0;
      place(w, 27, 12, 0); w.s.player.hp = 1e9;
      const e = w.s.enemies[3]; e.x = 32; e.y = 12; e.ang = Math.PI; e.path = []; e.wait = 99;
      let called = false, rush = 0;
      for (let i = 0; i < 60 * 6; i++) {
        w.step(emptyInput());
        if (stop && e.mode === 'combat' && !e.dead) w.downEnemy(e, false, 0);
        for (const v of w.ev) if (v.t === 'voice' && v.id === 'radio_backup') { called = true; rush = w.s.enemies.filter(o => o.rush > 0).length; }
        w.ev.length = 0;
        if (stop && e.dead) for (const o of w.s.enemies) { o.meter = 0; if (!o.dead && o.mode === 'combat') o.radio = 0; }
      }
      return { called, rush };
    };
    const a = go(false);
    expect(a.called).toBe(true); expect(a.rush).toBeGreaterThan(0); expect(a.rush).toBeLessThanOrEqual(4);
    expect(go(true).called).toBe(false);
  });
});
