import { describe, expect, it } from 'vitest';
import { DECOY, GUNS, PRIMARIES, SIDEARMS, killTime } from '../src/sim/config';
import { cams } from '../src/sim/map';
import { dist } from '../src/sim/math';
import { emptyInput, type Enemy, type GunId, type Input, type Loadout } from '../src/sim/types';
import { collectVisible, newDrawList } from '../src/sim/vision';
import { World } from '../src/sim/world';

const ALL: GunId[] = [...PRIMARIES, ...SIDEARMS];
function world(gun: GunId, id: 1 | 2 = 1, gear: Loadout['gear'] = ['flash', 'medkit']): World {
  const w = new World(1, id, { primary: PRIMARIES.includes(gun) ? gun : 'rifle', sidearm: SIDEARMS.includes(gun) ? gun : 'pistol', gear });
  w.s.player.weapon = SIDEARMS.includes(gun) ? 0 : 1; w.s.grace = 0; w.s.boltIn = 1e9;
  for (const e of w.s.enemies) { e.x = 30 + (e.id % 5) * 0.8; e.y = 2.5; e.sentry = true; e.route = [e.x, e.y, 999]; e.wait = 999; e.idleT = 9999; }
  return w;
}
function put(w: World, id: number, x: number, y: number, ang: number): Enemy { const e = w.s.enemies[id]; e.x = x; e.y = y; e.ang = e.homeAng = ang; e.route = [x, y, 999]; return e; }
const step = (w: World, i: Partial<Input> = {}): void => { w.step({ ...emptyInput(), ...i }); };

describe('무기 6종', () => {
  it('적 1명을 쓰러뜨리는 시간이 수치표와 맞는다', () => {
    const rows: string[] = [];
    for (const id of ALL) for (const d of [3, 8]) {
      const w = world(id), p = w.s.player; p.x = 19.5; p.y = 12; p.ang = 0;
      const e = put(w, 0, 19.5 + d, 12, Math.PI); let first = -1, t = 0;
      for (let k = 0; k < 30; k++) step(w, { ax: 1, aiming: true });
      while (!e.dead && t < 600) { e.x = 19.5 + d; e.y = 12; e.mode = 'combat'; e.react = 99; e.cd = 99; e.reload = 0; step(w, { ax: 1, aiming: true, fire: true }); t++; if (first < 0 && w.s.stats.shots > 0) first = t; }
      const got = (t - first) / 60, want = killTime(id, d);
      rows.push(GUNS[id].name + ' ' + d + '칸: 계산 ' + want.toFixed(2) + '초, 실제 ' + got.toFixed(2) + '초');
      expect(e.dead, rows[rows.length - 1]).toBe(true);
      // 탄이 날아가는 시간과 탄이 퍼져 빗나가는 1~2발을 허용한다.
      expect(got, rows[rows.length - 1]).toBeGreaterThanOrEqual(want - 0.06); expect(got, rows[rows.length - 1]).toBeLessThanOrEqual(want + GUNS[id].cd * 2 + 0.15);
    }
    console.log(rows.join('\n'));
  });
  it('산탄총은 가까이에서 1발, 대구경 권총은 2발에 쓰러뜨린다', () => { expect(killTime('shotgun', 3)).toBe(0); expect(killTime('heavy', 5)).toBeCloseTo(GUNS.heavy.cd); expect(killTime('shotgun', 10)).toBeGreaterThan(0); });
  it('총소리는 수치표의 거리까지만 들린다', () => {
    for (const id of ALL) {
      const w = world(id), p = w.s.player, n = GUNS[id].noise; p.x = 19; p.y = 20.4; p.ang = Math.PI;
      const near = put(w, 0, 19 + n - 0.8, 20.4, 0), far = put(w, 1, 19 + n + 1.5, 20.4, 0);
      let shot = false; for (let k = 0; k < 20; k++) { step(w, { ax: -1, aiming: true, fire: !shot }); shot = shot || w.s.stats.shots > 0; }
      expect(near.mode, GUNS[id].name + ' 안쪽').not.toBe('patrol'); expect(far.mode, GUNS[id].name + ' 바깥쪽').toBe('patrol');
    }
  });
  it('지정사수소총은 조준하면 19칸까지 보인다', () => { const w = world('dmr'); for (let k = 0; k < 30; k++) step(w, { ax: 1, aiming: true }); expect(w.s.player.range).toBeCloseTo(19, 3); });
  it('산탄총은 잠긴 문을 부수고 다른 총은 부수지 못한다', () => {
    for (const id of ['shotgun', 'rifle'] as GunId[]) { const w = world(id, 2), p = w.s.player; p.x = 37.5; p.y = 7.4; p.ang = -Math.PI / 2; for (let k = 0; k < 40; k++) step(w, { ay: -1, aiming: true, fire: k === 30 }); expect(w.s.doors[18].locked).toBe(id !== 'shotgun'); expect(w.s.doors[18].target > 0.5).toBe(id === 'shotgun'); }
  });
  it('무기 무게에 따라 이동 속도가 다르다', () => {
    const run = (id: GunId, gear: Loadout['gear'] = ['flash', 'medkit']): number => { const w = world(id, 1, gear); w.s.player.x = 19; w.s.player.y = 20.4; for (let k = 0; k < 120; k++) step(w, { mx: 1 }); return w.s.player.x - 19; };
    expect(run('smg') / run('rifle')).toBeCloseTo(1.06, 1); expect(run('dmr') / run('rifle')).toBeCloseTo(0.93, 1); expect(run('rifle', ['plate', 'medkit']) / run('rifle')).toBeCloseTo(0.95, 1);
  });
});

describe('장비 5종', () => {
  it('연막은 6초 동안 나와 적의 시야를 막는다', () => {
    const w = world('rifle', 1, ['smoke', 'smoke']), p = w.s.player; p.x = 19.5; p.y = 12; p.ang = 0;
    const e = put(w, 0, 27, 12, Math.PI); e.light = 1;
    expect(collectVisible(w.s, newDrawList()).enemies).toContain(0);
    step(w, { throwAt: { x: 23.2, y: 12, slot: 1 } }); expect(p.gearN).toEqual([2, 1]);
    for (let k = 0; k < 130; k++) { e.x = 27; e.y = 12; e.ang = Math.PI; step(w, { ax: 1 }); }
    expect(w.s.smokes.length).toBe(1); expect(collectVisible(w.s, newDrawList()).enemies).not.toContain(0); expect(e.sees).toBe(false);
    for (let k = 0; k < 330; k++) step(w, { ax: 1 });
    expect(w.s.smokes.length).toBe(0);
  });
  it('유인 장치는 3초 뒤 적을 그 자리로 부른다', () => {
    const w = world('rifle', 1, ['decoy', 'medkit']), p = w.s.player; p.x = 19.5; p.y = 12;
    const e = put(w, 0, 32, 12, 0); e.sentry = false;
    step(w, { throwAt: { x: 24, y: 12, slot: 0 } }); for (let k = 0; k < DECOY.delay * 60 - 12; k++) step(w);
    expect(e.mode).toBe('patrol'); const d0 = dist(e.x, e.y, 24, 12);
    for (let k = 0; k < 200; k++) step(w);
    expect(e.mode).not.toBe('patrol'); expect(dist(e.x, e.y, 24, 12)).toBeLessThan(d0 - 1);
  });
  it('방탄판은 총알 1발만 막는다', () => { const w = world('rifle', 1, ['plate', 'medkit']), p = w.s.player; w.hurtPlayer(34, 0, 0); expect(p.hp).toBe(100); expect(p.gearN[0]).toBe(0); p.invuln = 0; w.hurtPlayer(34, 0, 0); expect(p.hp).toBeLessThan(100); });
  it('구급낭은 체력을 모두 채우고 없어진다', () => { const w = world('rifle'); w.s.player.hp = 20; for (let k = 0; k < 160; k++) step(w, { medkit: k === 0 }); expect(w.s.player.hp).toBe(100); expect(w.s.player.gearN[1]).toBe(0); });
});

describe('임무 2의 규칙', () => {
  const near = (): World => { const w = world('rifle', 2), c = cams[0]; w.s.player.x = c.x + Math.cos(c.ang) * 4; w.s.player.y = c.y + Math.sin(c.ang) * 4; for (const e of w.s.enemies) e.sentry = false; return w; };
  it('카메라는 2초 동안 잡아야 적 2명을 보낸다', () => {
    const w = near(); let t = 0, first = -1, n = 0;
    while (n === 0 && t < 900) { step(w); t++; if (first < 0 && w.s.cams[0].sees) first = t; if (w.ev.some(e => e.t === 'cam' && e.kind === 'alert')) n = w.s.enemies.filter(e => e.mode === 'investigate').length; w.ev.length = 0; }
    expect((t - first) / 60).toBeGreaterThan(1.9); expect(n).toBe(2);
  });
  it('보안실에서 끄거나 총으로 부수면 잡지 않는다', () => {
    const w = near(); w.s.camsOff = true; for (let k = 0; k < 600; k++) { step(w); expect(w.s.cams[0].sees).toBe(false); }
    const v = near(), c = cams[0], p = v.s.player, a = Math.atan2(c.y - p.y, c.x - p.x);
    for (let k = 0; k < 90 && !v.s.cams[0].broken; k++) step(v, { ax: Math.cos(a), ay: Math.sin(a), aiming: true, fire: k > 30 });
    expect(v.s.cams[0].broken).toBe(true);
  });
  it('비는 바깥의 소리 반경만 35% 줄인다', () => {
    const w = world('rifle', 2);
    // 진입로의 12칸 떨어진 적: 맑은 날 18칸이면 들리지만 비가 오면 11.7칸까지만 들린다.
    const e = put(w, 0, 3.5, 9.6, 0), f = put(w, 1, 3.5, 12.6, 0); w.noise(3.5, 22.4, 18, 'shot');
    expect(e.mode).toBe('patrol'); expect(f.mode).not.toBe('patrol');
  });
  it('기술자가 총알에 맞아 죽으면 임무에 실패한다', () => {
    const w = world('rifle', 2); w.setRoom(0); const v = w.s.vip; if (!v) throw new Error('기술자가 없다'); v.mode = 'follow';
    w.hurtVip(30, 0); expect(v.hp).toBe(70); v.invuln = 0; w.hurtVip(80, 0); expect(w.s.done).toBe('dead'); expect(w.s.failed).toBe('vip');
    w.restore(); expect(w.s.done).toBe('play'); expect(w.s.vip?.hp).toBe(100);
  });
  it('기술자는 내가 앉으면 앉고 버튼으로 기다리게 할 수 있다', () => {
    const w = world('rifle', 2); w.setRoom(0); const v = w.s.vip, p = w.s.player; if (!v) throw new Error('기술자가 없다');
    p.x = v.x + 1.1; p.y = v.y; for (let k = 0; k < 5; k++) step(w);
    expect(w.options[0].kind).toBe('free');
    for (let k = 0; k < 120; k++) step(w, { act: true });
    expect(v.mode).toBe('follow'); expect(w.s.objective).toBe(2);
    step(w); step(w, { crouch: true }); for (let k = 0; k < 5; k++) step(w);
    expect(v.crouch).toBe(true);
    const i = w.options.findIndex(o => o.kind === 'vipwait'); expect(i).toBeGreaterThanOrEqual(0);
    step(w, i === 0 ? { act: true } : { act2: true }); step(w); expect(v.mode).toBe('wait');
    const x = v.x; p.x = 18; p.y = 11; for (let k = 0; k < 120; k++) step(w); expect(v.x).toBeCloseTo(x, 1);
  });
});
