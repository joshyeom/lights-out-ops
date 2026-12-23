import { los } from './geom';
import { W, bomb, cams, doors, hole, mission, rooms, windowIndex } from './map';
import { angDiff, dist } from './math';
import { findPath, walkable } from './path';
import { emptyInput, type Enemy, type GameEvent, type Input } from './types';
import { pointVisible } from './vision';
import type { World } from './world';

const SEA = [[41.4, 20.5], [46, 25.6], [51.2, 26.6]], OUT2 = [[37.5, 6.6], [39.5, 8.5], ...SEA];
/** 테스트와 디버그용 자동 조종. 사람과 똑같이 Input만 만들어 게임을 진행한다. */
export class Bot {
  private leg = 0;
  private path: number[] = [];
  private pi = 0;
  private tap = 0;
  private wait = 0;
  private stuck = 0;
  private lx = 0; private ly = 0;
  private legs: number[][];
  private seenT = 0; private err = 0;
  /** 화면에서 본 적과 들은 소리의 마지막 위치. key가 음수면 소리다. */
  private memo = new Map<number, { x: number; y: number; t: number }>();
  private lookT = 0; private lookX = 0; private lookY = 0; private savedLeg = 0;
  private human: boolean; private limited: boolean;
  /**
   * info가 'all'이면 모든 적과 기술자의 위치를 안다.
   * 'seen'이면 화면에 그려진 적과 hear()로 받은 소리만 알고, 기술자는 후보 방을 차례로 돌며 찾는다.
   * 'human'이면 'seen'에 더해 반응이 늦고 조준이 빗나간다.
   */
  constructor(private w: World, private style: 'stealth' | 'assault', info: 'all' | 'seen' | 'human' = 'all') {
    this.human = info === 'human'; this.limited = info !== 'all';
    const room = w.s.vip?.room ?? 0, out = room === 2 ? OUT2 : SEA;
    this.legs = mission.id === 2 && this.limited
      ? [[14.5, 20.6], [-3, 0], [28.4, 20.4], [35.5, 18.4], [-3, 1], [41.4, 18.5], [39.5, 8.5], [-3, 2], [-2, 0]]
      : mission.id === 2
      ? [...(room === 2 ? (style === 'stealth' ? [[10.5, 7.6], [21.5, 7.6], [31.5, 7.6], [37.5, 6.6]] : [[10.5, 7.6], [37.5, 6.6]]) : room === 1 ? [[15.5, 20.6], [28.4, 20.4], [35.5, 18.4]] : style === 'stealth' ? [[15.5, 20.6], [28.4, 20.4], [35.5, 18.4], [28.4, 20.4], [14.5, 18.5]] : [[14.5, 18.5]]), [-2, 0], ...out]
      : style === 'stealth'
      ? [[15.5, 28.5], [hole.x - 0.6, hole.y + 0.5, 1], [hole.x + 1.6, hole.y + 0.5, 1], [28.5, 29.5], [30.5, 23.5], [30.5, 20.5], [40.5, 21.4], [40.5, 23.6], [bomb.x + 1.1, bomb.y - 0.9], [-1, 0], [44.4, 27.5], [47.5, 27.5], [49.5, 29.6], [49.5, 32.6], [22.5, 33.2], [9, 34.6], [4.5, 35.2]]
      : [[15.5, 12.5], [19.5, 12.5], [27, 16.5], [27, 20.2], [40.5, 20.6], [40.5, 23.6], [bomb.x + 1.1, bomb.y - 0.9], [-1, 0], [44.4, 27.5], [47.5, 27.5], [49.5, 29.6], [49.5, 32.6], [22.5, 33.2], [9, 34.6], [4.5, 35.2]];
  }
  /** 이번 프레임에 들린 소리를 받는다. World.ev를 비우기 전에 부른다. */
  hear(ev: GameEvent[]): void {
    const p = this.w.s.player, t = this.w.s.tick;
    for (const e of ev) {
      if (e.t === 'checkpoint') this.savedLeg = this.leg;
      if (e.t !== 'ripple' || e.kind === 'door') continue;
      this.memo.set(-1 - (t % 8), { x: e.x, y: e.y, t });
      if (dist(e.x, e.y, p.x, p.y) < 7 && this.lookT <= -60) { this.lookT = 34; this.lookX = e.x; this.lookY = e.y; }
    }
  }
  /** 저장 지점에서 다시 시작했을 때 부른다. */
  restart(): void { this.leg = this.savedLeg; this.path = []; this.pi = this.tap = this.wait = this.stuck = this.seenT = this.lookT = 0; this.memo.clear(); }
  /** 목적지. [-2]는 기술자, [-3, 방 번호]는 확인할 후보 방이다. */
  private goal(leg: number[]): [number, number] {
    const v = this.w.s.vip;
    if (leg[0] === -2 && v) return [v.x, v.y];
    if (leg[0] === -3) return [rooms[leg[1]].x, rooms[leg[1]].y];
    return [leg[0], leg[1]];
  }
  private threat(): Enemy | null {
    const s = this.w.s, p = s.player;
    let best: Enemy | null = null, bd = this.style === 'stealth' ? 8.5 : 13;
    for (const e of s.enemies) {
      if (e.dead || (this.limited && !this.w.draw.enemies.includes(e.id))) continue;
      const d = dist(e.x, e.y, p.x, p.y);
      if (d < bd && los(p.x, p.y, e.x, e.y, p.crouch) && !(this.style === 'stealth' && this.glassBetween(e))) { bd = d; best = e; }
    }
    return best;
  }
  private glassBetween(e: { x: number; y: number }): boolean {
    const p = this.w.s.player, d = dist(e.x, e.y, p.x, p.y);
    for (let t = 0; t < d; t += 0.2) { const g = windowIndex[Math.floor(p.y + ((e.y - p.y) * t) / d) * W + Math.floor(p.x + ((e.x - p.x) * t) / d)]; if (g >= 0 && !this.w.s.glass[g]) return true; }
    return false;
  }
  next(): Input {
    const inp = emptyInput(), s = this.w.s, p = s.player, w = this.w;
    const want: 0 | 1 = this.style === 'stealth' ? 0 : 1;
    if (p.weapon !== want && p.swap <= 0 && p.mag[want] + p.reserve[want] > 0) inp.swap = true;
    if (this.tap > 0) { this.tap--; inp.act = this.tap > 0; return inp; }
    if (this.limited) for (const i of w.draw.enemies) this.memo.set(i, { x: s.enemies[i].x, y: s.enemies[i].y, t: s.tick });
    // 기술자가 화면에 보이면 찾던 방을 건너뛰고 바로 간다.
    if (this.legs[this.leg]?.[0] === -3 && w.draw.vip) { this.leg = this.legs.findIndex(l => l[0] === -2); this.path = []; }
    const leg = this.legs[this.leg];
    let t = this.threat();
    if (this.human) {
      this.seenT = t ? this.seenT + 1 : 0;
      if (this.seenT < 22) t = null;
      if (s.tick % 14 === 0) this.err = Math.sin(s.tick * 12.9898) * 0.09;
    }
    if (t && !(p.act && p.act.kind === 'takedown')) {
      const a = Math.atan2(t.y - p.y, t.x - p.x) + (this.human ? this.err : 0), d = dist(t.x, t.y, p.x, p.y);
      inp.assist = this.human;
      inp.ax = Math.cos(a); inp.ay = Math.sin(a); inp.aiming = true;
      if (this.style === 'stealth' && !p.crouch && t.mode !== 'combat') inp.crouch = true;
      const tk = w.options.findIndex(o => o.kind === 'takedown');
      if (tk === 0 && this.style === 'stealth') { inp.act = true; return inp; }
      const off = Math.abs(angDiff(p.ang, a));
      if (off < (this.human ? 0.14 : 0.05) && p.bloom < 3.2) inp.fire = p.mag[p.weapon] > 0 || p.reload <= 0;
      if (this.style === 'assault' && d > 3) { inp.mx = Math.cos(a + 1.57 * (((s.tick >> 6) & 1) ? 1 : -1)) * 0.7; inp.my = Math.sin(a + 1.57 * (((s.tick >> 6) & 1) ? 1 : -1)) * 0.7; }
      if (p.mag[p.weapon] === 0) inp.reload = true;
      this.path = [];
      return inp;
    }
    // 소리가 난 쪽을 잠깐 돌아본다.
    if (this.limited && this.lookT-- > 0) { inp.ax = this.lookX - p.x; inp.ay = this.lookY - p.y; inp.aiming = this.style === 'assault'; if (this.style === 'stealth' && !p.crouch) inp.crouch = true; return inp; }
    // 보이는 카메라는 소리 없는 총으로 부순다.
    if (this.style === 'stealth' && !s.camsOff && p.weapon === 0) for (let i = 0; i < cams.length; i++) {
      const c = cams[i], d = dist(c.x, c.y, p.x, p.y);
      if (s.cams[i].broken || d > 7 || !los(p.x, p.y, c.x, c.y, p.crouch) || this.glassBetween(c) || (this.limited && !p.aiming && !pointVisible(s, c.x, c.y))) continue;
      const a = Math.atan2(c.y - p.y, c.x - p.x); inp.ax = Math.cos(a); inp.ay = Math.sin(a); inp.aiming = true;
      if (Math.abs(angDiff(p.ang, a)) < 0.04 && p.bloom < 1) inp.fire = p.mag[0] > 0 || p.reload <= 0;
      if (p.mag[0] === 0) inp.reload = true;
      this.path = []; return inp;
    }
    if (p.hp < 40 && w.gearSlot('medkit') >= 0) inp.medkit = true;
    if (p.mag[p.weapon] < w.gun().mag * 0.4) inp.reload = true;
    if (p.med > 0 || (this.style === 'assault' && p.reload > 0)) return inp;
    if (!leg) return inp;
    // 잠긴 문은 자물쇠를 끝까지 풀 때까지 누르고 있는다.
    if (p.act?.kind === 'unlock' || p.act?.kind === 'free') { inp.act = true; return inp; }
    const lk = w.options.findIndex(o => o.kind === 'unlock' && this.doorAhead(o.ref));
    if (lk >= 0) { if (lk === 0) inp.act = s.tick % 3 !== 0; else inp.act2 = s.tick % 3 !== 0; return inp; }
    const v = s.vip;
    if (leg[0] === -2 && v) {
      if (v.mode !== 'bound') { if (this.limited) this.legs.splice(this.leg + 1, 99, ...(v.room === 2 ? OUT2 : SEA)); this.leg++; this.savedLeg = this.leg; this.path = []; return inp; }
      const k = w.options.findIndex(o => o.kind === 'free');
      if (k >= 0) { if (k === 0) inp.act = s.tick % 3 !== 0; else inp.act2 = s.tick % 3 !== 0; return inp; }
    }
    // 기술자가 뒤처지면 기다린다.
    if (v && v.mode === 'follow' && dist(v.x, v.y, p.x, p.y) > 4.5) { inp.crouch = this.style === 'stealth' && !p.crouch && s.tick % 20 === 0; return inp; }
    if (leg[0] === -1) {
      if (s.defused) { this.leg++; return inp; }
      if (w.options[0]?.kind === 'defuse' || p.act?.kind === 'defuse') inp.act = true;
      else if (w.options[1]?.kind === 'defuse') inp.act2 = true;
      else this.leg--;
      return inp;
    }
    const [gx, gy] = this.goal(leg);
    if (leg[0] === -3 && !w.draw.vip && (dist(p.x, p.y, gx, gy) < 1.2 || (dist(p.x, p.y, gx, gy) < 5 && pointVisible(s, gx, gy)))) { this.leg++; this.path = []; return inp; }
    if (leg[0] !== -2 && dist(p.x, p.y, gx, gy) < 0.35) { this.leg++; this.path = []; return inp; }
    if (this.wait > 0) { this.wait--; return inp; }
    // 닫힌 문 앞이면 연다.
    const di = w.options.findIndex(o => o.kind === 'door' && s.doors[o.ref].target < 0.5 && this.doorAhead(o.ref));
    if (di >= 0) {
      this.tap = this.style === 'stealth' ? 4 : 30; this.wait = this.style === 'stealth' ? 50 : 6;
      if (di === 0) inp.act = true; else { inp.act2 = true; this.tap = 0; }
      return inp;
    }
    let tx = gx, ty = gy;
    if (leg[2] === 1) { if (!p.crouch) inp.crouch = true; }
    else {
      if (this.path.length === 0) { this.path = findPath(p.x, p.y, tx, ty); this.pi = 0; }
      while (this.pi * 2 + 2 < this.path.length && walkable(p.x, p.y, this.path[this.pi * 2 + 2], this.path[this.pi * 2 + 3])) this.pi++;
      if (this.pi * 2 < this.path.length) {
        tx = this.path[this.pi * 2]; ty = this.path[this.pi * 2 + 1];
        if (dist(p.x, p.y, tx, ty) < 0.12) { this.pi++; if (this.pi * 2 >= this.path.length) { tx = gx; ty = gy; } }
      }
      const near = this.limited ? [...this.memo.values()].some(m => s.tick - m.t < 240 && dist(m.x, m.y, p.x, p.y) < 9) : s.enemies.some(e => !e.dead && dist(e.x, e.y, p.x, p.y) < 9);
      const wantCrouch = this.style === 'stealth' && near;
      if (wantCrouch !== p.crouch && s.tick % 20 === 0) inp.crouch = true;
    }
    const a = Math.atan2(ty - p.y, tx - p.x), m = this.style === 'stealth' ? 0.75 : 1;
    inp.mx = Math.cos(a) * m; inp.my = Math.sin(a) * m;
    if (s.tick % 60 === 0) { if (dist(p.x, p.y, this.lx, this.ly) < 0.15) { this.stuck++; this.path = []; } this.lx = p.x; this.ly = p.y; }
    if (this.stuck > 0 && s.tick % 60 < 12) { inp.mx = Math.cos(a + 1.9) * 0.7; inp.my = Math.sin(a + 1.9) * 0.7; if (s.tick % 60 === 11) this.stuck = 0; }
    return inp;
  }
  private doorAhead(i: number): boolean {
    const d = doors[i], leg = this.legs[this.leg], p = this.w.s.player;
    const x = d.x + (d.dir === 'h' ? d.len / 2 : 0.5), y = d.y + (d.dir === 'v' ? d.len / 2 : 0.5);
    const path = this.path.length || !leg ? this.path : findPath(p.x, p.y, ...this.goal(leg));
    for (let k = Math.max(0, this.pi - 1) * 2; k < Math.min(path.length, this.pi * 2 + 12); k += 2) if (dist(path[k], path[k + 1], x, y) < 0.8) return true;
    return false;
  }
}
