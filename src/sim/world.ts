import { stepEnemy, hearNoise, alertByHit, applyBang } from './ai';
import { breakCam, camsOff, newCams, stepCams } from './cams';
import { DECOY, DEFAULT_LOADOUT, DT, ENEMY, GEAR, GUNS, KNIFE, NOISE, PLAYER, RAIN_NOISE, SMOKE, STRIDE, VISION, gunDamage, type GunDef } from './config';
import { newGait, pace, plant, type Gait } from './gait';
import { PN, collide, hit, los, moved, raycast, setDoorRect, syncDoors, syncSmoke } from './geom';
import { brightness, lampLit } from './light';
import { W, bomb, breaker, camConsole, cams, cell, doorMid, doors, exitZone, indoorAt, lamps, lampFixed, loadMap, mission, rooms, spawns, start, windowIndex, windows, zoneAt } from './map';
import { DEG, angDiff, bell, clamp, dist, nextRng, turnTo } from './math';
import { SoundField } from './sound';
import type { ActKind, ActOption, Enemy, GameEvent, GunId, Input, Loadout, Player, State } from './types';
import { newVip, scareVip, stepVip, vipAtExit } from './vip';
import { collectVisible, easeView, newDrawList, pointVisible } from './vision';

const DOOR_NEAR = 1.35, HOLD = 0.4;
/** 버튼을 누르고 있는 동안만 이어지는 행동 */
const HOLDS: ActKind[] = ['defuse', 'unlock', 'free'];
/** 무기마다 쏘는 소리와 재장전 소리 */
const SOUND: Record<GunId, [string, string]> = { rifle: ['shot_rifle', 'reload_rifle'], smg: ['shot_smg', 'reload_smg'], shotgun: ['shot_shotgun', 'reload_shotgun'], dmr: ['shot_dmr', 'reload_dmr'], pistol: ['shot_pistol_sup', 'reload_pistol'], heavy: ['shot_pistol_heavy', 'reload_pistol_heavy'] };

function newPlayer(l: Loadout): Player {
  const a = GUNS[l.sidearm], b = GUNS[l.primary];
  return {
    x: start.x, y: start.y, ang: start.ang, moveAng: start.ang, hp: PLAYER.hp, crouch: false, nvg: false,
    weapon: 0, guns: [l.sidearm, l.primary], mag: [a.mag, b.mag], reserve: [a.reserve, b.reserve], reload: 0, cd: 0, bloom: 0,
    gear: [l.gear[0], l.gear[1]], gearN: [GEAR[l.gear[0]].count, GEAR[l.gear[1]].count], med: 0, fovHalf: VISION.half, range: VISION.range, aiming: false,
    drag: -1, act: null, holdT: 0, holdRef: -1, light: 0, speed: 0, run: false, gait: newGait(start.x, start.y), white: 0, invuln: 0, dead: false, swap: 0, flashT: 0, noise: 0,
  };
}
export function newEnemy(id: number): Enemy {
  const q = spawns[id];
  return {
    id, who: q.who, sentry: q.sentry, x: q.route[0], y: q.route[1], ang: q.ang, hp: 100, mode: 'patrol', meter: 0, sees: false, dead: false, ko: false,
    route: q.route, routeI: 0, wait: q.route[2], homeAng: q.ang, path: [], pathI: 0, repath: 0, tx: 0, ty: 0, timer: 0, heavy: false,
    react: 0, burst: 0, cd: 0, ammo: ENEMY.mag, reload: 0, lost: 0, role: 'hold', coverT: 0, radio: 0, blind: 0, stagger: 0, grabbed: false,
    speakCd: 0, idleT: 8 + id * 3, searchLeft: 0, light: 0, moving: 0, run: false, gait: newGait(q.route[0], q.route[1]), flashT: 0, rush: 0, delay: 0,
  };
}
/** 시작하는 임무의 지도를 먼저 불러온 뒤에 부른다. */
export function newState(seed: number, l: Loadout): State {
  return {
    mission: mission.id || 1, vip: null, cams: newCams(), camsOff: false, camNoticeT: 0, smokes: [], bolt: 0, boltIn: 9, thunderT: 0, goneSeen: false, failed: '',
    tick: 0, rng: seed | 0, player: newPlayer(l), enemies: spawns.map((_, i) => newEnemy(i)), corpses: [], bullets: [], grenades: [],
    doors: doors.map(d => ({ locked: !!d.locked, open: 0, target: 0, speed: 1, byPlayer: false, autoClose: 0, noticed: false })),
    lamps: lamps.map(() => ({ on: true, broken: false, noticed: false })), glass: windows.map(w => w.broken), power: true, repairT: 0,
    defused: false, defuse: 0, objective: 1, done: 'play', stats: { time: 0, spotted: 0, takedowns: 0, knifed: 0, kills: 0, shots: 0, loud: 0, deaths: 0 },
    radioCd: 0, engaged: false, spottedCd: 0, fightT: 0, grace: 1.5, nextCorpse: 0,
  };
}

/**
 * 저장본에서만 쓴다. 경계 중이던 적을 플레이어에게서 8칸 이상 떨어지고 서로 보이지 않는 가장 가까운 순찰 지점으로 옮긴다.
 * 그런 지점이 없으면 플레이어에게서 가장 먼 순찰 지점으로 옮긴다.
 */
function sendBack(e: Enemy, p: Player): void {
  let pick = 0, best = 1e9, far = -1, safe = false;
  for (let i = 0; i < e.route.length / 3; i++) {
    const x = e.route[i * 3], y = e.route[i * 3 + 1], away = dist(x, y, p.x, p.y), d = dist(x, y, e.x, e.y);
    if (away >= 8 && !los(p.x, p.y, x, y, false)) { if (d < best) { best = d; pick = i; safe = true; } }
    else if (!safe && away > far) { far = away; pick = i; }
  }
  e.x = e.route[pick * 3]; e.y = e.route[pick * 3 + 1]; e.routeI = pick; e.wait = Math.max(0.6, e.route[pick * 3 + 2]); e.ang = e.homeAng;
  e.mode = 'patrol'; e.meter = 0; e.path = []; e.radio = 0; e.sees = false; e.heavy = false; e.rush = 0; e.coverT = 0;
}

export class World {
  s: State;
  ev: GameEvent[] = [];
  /** 플레이어 위치에서 퍼뜨린 경로 거리. 들리는 소리를 고르는 데 쓴다. */
  hear: SoundField;
  noiseField: SoundField;
  draw = newDrawList();
  private assist = false;
  /** 화면에 보여 줄 상황 버튼. 최대 2개다. */
  options: ActOption[] = [];
  /** 튜토리얼에서만 쓴다. 사격 표적(hit이 0보다 크면 넘어진 상태), 지금 가야 할 곳, 조준을 보정할 지점이다. */
  targets: { x: number; y: number; hit: number }[] = [];
  guide: { x: number; y: number } | null = null;
  aids: { x: number; y: number }[] = [];
  private saved = '';
  private prevAct = false; private prevAct2 = false;

  constructor(seed = 1, id: 1 | 2 | 3 = 1, loadout: Loadout = DEFAULT_LOADOUT) {
    loadMap(id);
    this.hear = new SoundField(); this.noiseField = new SoundField();
    this.s = newState(seed, loadout);
    if (rooms.length) this.s.vip = newVip(Math.floor(nextRng(this.s) * rooms.length));
    syncDoors(this.s); syncSmoke(this.s);
    this.refresh();
    this.save();
  }

  save(): void {
    const c = JSON.parse(JSON.stringify(this.s)) as State;
    c.player.hp = Math.max(c.player.hp, 67); c.player.act = null; c.bullets = []; c.grenades = []; c.smokes = []; c.bolt = 0; if (c.vip) c.vip.hp = 100; c.grace = 2; c.engaged = false; c.radioCd = 6;
    for (const e of c.enemies) if (!e.dead && (e.mode === 'combat' || e.mode === 'search' || e.mode === 'investigate' || e.mode === 'suspicious')) sendBack(e, c.player);
    for (const e of c.enemies) e.grabbed = false;
    this.saved = JSON.stringify(c);
  }
  /** 마지막 저장 지점으로 되돌린다. 시간과 발각 횟수는 이어서 센다. */
  restore(): void {
    const keep = this.s.stats;
    this.s = JSON.parse(this.saved) as State;
    this.s.stats = { ...keep, deaths: keep.deaths + 1 };
    this.prevAct = this.prevAct2 = false;
    syncDoors(this.s); syncSmoke(this.s);
    this.refresh();
    this.ev.push({ t: 'restore' }, { t: 'lights' });
  }
  private refresh(): void {
    const s = this.s, p = s.player;
    this.hear.flood(s, p.x, p.y, 24);
    p.light = brightness(s, p.x, p.y);
    for (const e of s.enemies) if (!e.dead) e.light = brightness(s, e.x, e.y);
    collectVisible(s, this.draw);
    this.options = this.findOptions();
  }

  lightAt(x: number, y: number): number { return brightness(this.s, x, y); }
  sfx(id: string, x: number, y: number, vol = 1): void { this.ev.push({ t: 'sfx', id, x, y, vol }); }
  /** 소리를 내서 반경 안의 적에게 알린다. 반경은 경로 거리 기준이다. */
  noise(x: number, y: number, radius: number, kind: 'step' | 'loud' | 'shot' | 'small'): void {
    // 빗소리가 바깥의 소리를 덮는다.
    if (mission.rain && !indoorAt(x, y)) radius *= RAIN_NOISE;
    if ((kind === 'shot' || kind === 'loud') && radius > 6 && this.s.vip && dist(x, y, this.s.vip.x, this.s.vip.y) < 14) scareVip(this, this.s.vip);
    this.noiseField.flood(this.s, x, y, radius);
    if (dist(x, y, this.s.player.x, this.s.player.y) < 12) this.s.player.noise = Math.max(this.s.player.noise, radius);
    hearNoise(this, x, y, radius, kind);
  }
  hq(id: string): void { this.ev.push({ t: 'voice', who: 'hq', id, x: 0, y: 0, enemy: -1 }); }
  eng(id: string): void { const v = this.s.vip; if (v) this.ev.push({ t: 'voice', who: 'eng', id, x: v.x, y: v.y, enemy: -1 }); }
  /** 조준하지 않고 쏠 때 고를 수 있는 대상. 화면에 보이는 적과 서 있는 표적이다. */
  aimables(): { id: number; x: number; y: number }[] {
    const out: { id: number; x: number; y: number }[] = this.draw.enemies.map(i => this.s.enemies[i]).filter(e => !e.dead);
    this.targets.forEach((t, i) => { if (t.hit <= 0 && pointVisible(this.s, t.x, t.y)) out.push({ id: 100 + i, x: t.x, y: t.y }); });
    return out;
  }
  consoleAt(): { x: number; y: number } { return camConsole; }
  /** 기술자가 붙잡혀 있는 방을 정한다. */
  setRoom(room: number): void { this.s.vip = newVip(room); this.save(); }
  gun(): GunDef { const p = this.s.player; return GUNS[p.guns[p.weapon]]; }
  /** 시야 밖에서 난 소리를 옅은 파문으로 알린다. 위치는 조금 어긋나게 준다. */
  ripple(x: number, y: number, kind: 'step' | 'voice' | 'door', reach: number): void {
    const d = this.hear.at(x, y);
    if (d > reach) return;
    this.ev.push({ t: 'ripple', x: x + bell(this.s) * (0.5 + d * 0.09), y: y + bell(this.s) * (0.5 + d * 0.09), kind });
  }

  step(inp: Input): void {
    const s = this.s, p = s.player;
    if (s.done !== 'play') return;
    s.tick++; s.stats.time += DT;
    if (s.grace > 0) s.grace -= DT;
    if (s.spottedCd > 0) s.spottedCd -= DT;
    if (s.radioCd > 0) s.radioCd -= DT;
    this.stepPlayer(inp);
    this.stepDoors();
    this.stepBullets();
    this.stepGrenades();
    this.stepWeather();
    if (s.vip) stepVip(this, s.vip);
    if (s.cams.length) stepCams(this);
    if (s.tick % 6 === 0) this.hear.flood(s, p.x, p.y, 24);
    if (s.tick % 3 === 0) p.light = brightness(s, p.x, p.y);
    for (const e of s.enemies) {
      if (e.dead) continue;
      if ((s.tick + e.id) % 6 === 0) e.light = brightness(s, e.x, e.y);
      stepEnemy(this, e);
    }
    this.stepMission();
    collectVisible(s, this.draw);
    if (s.tick % 4 === 0) this.options = this.findOptions();
  }

  private stepPlayer(inp: Input): void {
    const s = this.s, p = s.player; this.assist = inp.assist;
    p.cd = Math.max(0, p.cd - DT); p.swap = Math.max(0, p.swap - DT); p.flashT = Math.max(0, p.flashT - DT); p.invuln = Math.max(0, p.invuln - DT);
    p.bloom = Math.max(0, p.bloom - DT * 9); p.white = Math.max(0, p.white - DT / 2.6); p.noise = Math.max(0, p.noise - DT * 14);
    if (inp.crouch && !p.act) {
      if (!p.crouch) p.crouch = true;
      else if (cell(p.x, p.y) !== 5) p.crouch = false;
    }
    if (inp.nvg) { p.nvg = !p.nvg; this.ev.push({ t: 'sfx', id: p.nvg ? 'nvg_on' : 'nvg_off', x: p.x, y: p.y, ui: true }); }
    if (inp.swap && !p.act) { p.weapon = p.weapon === 0 ? 1 : 0; p.reload = 0; p.swap = 0.35; p.bloom = 0; this.ev.push({ t: 'sfx', id: 'ui_tap', x: p.x, y: p.y, ui: true }); }
    if (inp.reload) this.beginReload();
    if (inp.medkit && this.gearSlot('medkit') >= 0 && p.hp < PLAYER.hp && p.med <= 0) { p.med = PLAYER.medTime; p.reload = 0; }

    this.stepAction(inp);
    const held = p.act !== null && HOLDS.includes(p.act.kind), locked = p.act !== null && !held;

    // 이동
    let mx = inp.mx, my = inp.my, m = Math.hypot(mx, my);
    if (m > 1) { mx /= m; my /= m; m = 1; }
    p.aiming = inp.aiming && !locked;
    let sp = 0; p.run = false;
    if (m > 0.12 && !locked) {
      const slow = p.aiming || p.med > 0;
      p.run = p.drag < 0 && !p.crouch && m > 0.82 && !slow;
      sp = p.drag >= 0 ? PLAYER.drag * m : p.crouch ? PLAYER.crouch * clamp(m * 1.25, 0.4, 1) : p.run ? PLAYER.run : PLAYER.walk * clamp(m * 1.3, 0.35, 1);
      if (slow && p.drag < 0) sp = Math.min(sp, p.crouch ? PLAYER.crouch * 0.85 : PLAYER.walk * 0.9);
      sp *= this.gun().speed * (1 - 0.05 * this.plates());
      p.moveAng = Math.atan2(my, mx);
      if (held) p.act = null;
      const ox = p.x, oy = p.y;
      collide(s, p.x + (mx / m) * sp * DT, p.y + (my / m) * sp * DT, PLAYER.r, p.crouch);
      p.x = moved.x; p.y = moved.y;
      p.speed = dist(ox, oy, p.x, p.y) / DT;
    } else p.speed = 0;

    // 방향
    const hasLook = Math.abs(inp.ax) + Math.abs(inp.ay) > 0.01;
    if (!locked) {
      if (hasLook) p.ang = turnTo(p.ang, Math.atan2(inp.ay, inp.ax), 16 * DT);
      else if (sp > 0) p.ang = turnTo(p.ang, p.drag >= 0 ? p.moveAng + Math.PI : p.moveAng, 8 * DT);
    }
    if (locked) plant(p.gait, p.x, p.y);
    else if (pace(p.gait, p.x, p.y, p.ang, p.drag >= 0 ? STRIDE.drag : p.crouch ? STRIDE.crouch : p.run ? STRIDE.run : STRIDE.walk)) {
      this.footstep(p.gait, p.crouch ? 0.12 : p.run ? 0.8 : 0.4);
      if (!p.crouch) this.noise(p.x, p.y, p.run ? NOISE.run : NOISE.walk, 'step');
      const gi = windowIndex[Math.floor(p.y) * W + Math.floor(p.x)];
      if (gi >= 0 && !p.crouch) { this.sfx('glass_break', p.x, p.y, 0.25); this.noise(p.x, p.y, 4, 'small'); }
    }

    if (p.med > 0) { p.med -= DT; if (p.med <= 0) { p.med = 0; const k = this.gearSlot('medkit'); if (k >= 0) p.gearN[k]--; p.hp = PLAYER.hp; } }
    if (p.reload > 0) {
      p.reload -= DT;
      if (p.reload <= 0) {
        const w = this.gun(), need = Math.min(w.mag - p.mag[p.weapon], p.reserve[p.weapon]);
        p.mag[p.weapon] += need; p.reserve[p.weapon] -= need; p.reload = 0;
      }
    }
    if (inp.fire && !locked && p.swap <= 0) this.fire();
    const slot = inp.throwAt ? inp.throwAt.slot ?? (GEAR[p.gear[0]].thrown ? 0 : 1) : 0, kind = p.gear[slot];
    if (inp.throwAt && p.gearN[slot] > 0 && !locked && (kind === 'flash' || kind === 'smoke' || kind === 'decoy')) {
      const dx = inp.throwAt.x - p.x, dy = inp.throwAt.y - p.y, d = clamp(Math.hypot(dx, dy), 0.5, 9), a = Math.atan2(dy, dx);
      p.gearN[slot]--;
      s.grenades.push({ kind, x: p.x, y: p.y, vx: Math.cos(a) * d * 1.35, vy: Math.sin(a) * d * 1.35, t: kind === 'decoy' ? DECOY.delay : 1.15, n: 0 });
      this.sfx('flash_pin', p.x, p.y, 0.7);
    }
    if (p.drag >= 0) {
      const c = s.corpses[p.drag];
      if (inp.fire || !c) p.drag = -1;
      else {
        const a = Math.atan2(c.y - p.y, c.x - p.x), d = dist(p.x, p.y, c.x, c.y);
        if (d > 0.75) { collide(s, p.x + Math.cos(a) * 0.75, p.y + Math.sin(a) * 0.75, 0.2, true); c.x = moved.x; c.y = moved.y; c.ang = a; }
        if (dist(p.x, p.y, c.x, c.y) > 1.8) p.drag = -1;
        if (p.speed > 0.2 && s.tick % 40 === 0) this.sfx('body_drag', p.x, p.y, 0.5);
      }
    }
    easeView(s, DT);
  }

  /** 바닥마다 마지막으로 낸 발소리의 번호 */
  private lastStep: Record<string, number> = {};
  footstep(q: Gait, vol: number): void {
    const { x, y } = q;
    const z = zoneAt(x, y), f = z ? z.floor : 'concrete';
    const wet = mission.rain && z !== null && !z.indoor;
    const g = wet ? 'wet' : f === 'metal' ? 'metal' : f === 'wood' || f === 'parquet' || f === 'plank' ? 'wood' : f === 'dirt' || f === 'carpet' || f === 'rug' ? 'dirt' : 'concrete';
    // 같은 인물과 같은 바닥에서 방금 낸 번호는 다시 쓰지 않는다.
    let v = (q.v + 1 + (this.s.tick % 3)) % 4; while (v === q.v || v === this.lastStep[g]) v = (v + 1) % 4;
    q.v = this.lastStep[g] = v;
    this.sfx('step_' + g + '_' + (1 + v), x, y, vol);
  }
  private beginReload(): void {
    const p = this.s.player, w = this.gun();
    if (p.reload > 0 || p.mag[p.weapon] >= w.mag || p.reserve[p.weapon] <= 0) return;
    p.reload = w.reload;
    this.sfx(SOUND[w.id][1], p.x, p.y, 0.6);
  }
  /** 지금 쏘면 총알이 나가는 방향(퍼짐 제외). 손가락으로 겨누면 4도 안에 있는 보이는 적이나 안내 대상 쪽으로 맞춘다. */
  shotAng(): number {
    const s = this.s, p = s.player; let a = p.ang;
    if (this.assist) {
      let best = 4 * DEG;
      for (const id of this.draw.enemies) {
        const e = s.enemies[id], q = angDiff(p.ang, Math.atan2(e.y - p.y, e.x - p.x));
        if (Math.abs(q) < best) { best = Math.abs(q); a = p.ang + q; }
      }
      for (const t of this.aids) { const q = angDiff(p.ang, Math.atan2(t.y - p.y, t.x - p.x)); if (Math.abs(q) < best) { best = Math.abs(q); a = p.ang + q; } }
    }
    return a;
  }
  private fire(): void {
    const s = this.s, p = s.player, w = this.gun(), quiet = w.noise < 8;
    if (p.cd > 0 || p.reload > 0 || p.med > 0) return;
    if (p.mag[p.weapon] <= 0) { p.cd = 0.35; this.sfx('dry_fire', p.x, p.y, 0.6); this.beginReload(); return; }
    p.cd = w.cd; p.mag[p.weapon]--; s.stats.shots++; if (!quiet) s.stats.loud++;
    let a = this.shotAng();
    const spread = (w.spread + p.bloom + w.move * clamp(p.speed / PLAYER.walk, 0, 1.6)) * (p.crouch ? 0.65 : 1) * (p.aiming ? 0.8 : 1.3);
    a += bell(s) * spread * DEG;
    p.bloom = Math.min(w.bloomMax, p.bloom + w.bloom);
    for (let k = 0; k < w.pellets; k++) {
      const b = a + (w.pellets > 1 ? bell(s) * w.spread * 1.1 * DEG : 0), dx = Math.cos(b), dy = Math.sin(b);
      s.bullets.push({ x: p.x + dx * 0.3, y: p.y + dy * 0.3, dx, dy, dmg: w.dmg, owner: -1, low: p.crouch, ox: p.x, oy: p.y, life: 1, near: w.near, far: w.far, breach: w.breach });
    }
    p.flashT = quiet ? 0 : 0.09;
    this.sfx(SOUND[w.id][0], p.x, p.y, 1);
    this.ev.push({ t: 'shell', x: p.x, y: p.y, ang: a + Math.PI / 2 }, { t: 'shake', amt: w.pellets > 1 ? 4 : w.dmg > 50 ? 2.4 : quiet ? 0.5 : 1.2 });
    this.noise(p.x, p.y, w.noise, 'shot');
  }

  /** 상황 버튼 후보. 가까운 것부터 최대 2개를 고른다. */
  findOptions(): ActOption[] {
    const s = this.s, p = s.player, out: ActOption[] = [];
    if (p.dead || (p.act && !HOLDS.includes(p.act.kind))) return out;
    const front = (x: number, y: number): boolean => dist(x, y, p.x, p.y) < 0.5 || Math.abs(angDiff(p.ang, Math.atan2(y - p.y, x - p.x))) < 1.9;
    if (p.drag >= 0) { out.push({ kind: 'drop', ref: p.drag, label: '내려놓기' }); }
    else {
      const t = this.takedownTarget();
      if (t >= 0) out.push({ kind: 'takedown', ref: t, label: p.crouch ? '암살' : '제압' });
    }
    if (!s.defused && dist(p.x, p.y, bomb.x, bomb.y) < 1.75) out.push({ kind: 'defuse', ref: 0, label: '해제' });
    if (s.power && dist(p.x, p.y, breaker.x, breaker.y) < 1.4) out.push({ kind: 'breaker', ref: 0, label: '전원 차단' });
    if (camConsole.x > 0 && !s.camsOff && dist(p.x, p.y, camConsole.x, camConsole.y) < 1.5) out.push({ kind: 'camoff', ref: 0, label: '카메라 끄기' });
    const v = s.vip;
    if (v && v.mode === 'bound' && dist(p.x, p.y, v.x, v.y) < 1.5) out.push({ kind: 'free', ref: 0, label: '풀어 주기' });
    let bd = DOOR_NEAR, bi = -1;
    doors.forEach((d, i) => {
      const cx = d.x + (d.dir === 'h' ? d.len / 2 : 0.5), cy = d.y + (d.dir === 'v' ? d.len / 2 : 0.5);
      const qx = d.dir === 'h' ? clamp(p.x, d.x, d.x + d.len) : cx, qy = d.dir === 'v' ? clamp(p.y, d.y, d.y + d.len) : cy;
      const r = dist(p.x, p.y, qx, qy);
      if (r < bd && front(cx, cy)) { bd = r; bi = i; }
    });
    // 훈련장의 잠긴 문은 단계를 끝내야 열린다.
    if (bi >= 0 && !(s.mission === 3 && s.doors[bi].locked)) out.push(s.doors[bi].locked && s.doors[bi].open < 0.5 ? { kind: 'unlock', ref: bi, label: '자물쇠 풀기' } : { kind: 'door', ref: bi, label: s.doors[bi].target > 0.5 ? '문 닫기' : '문 열기' });
    if (p.drag < 0) {
      let cd = 1.15, ci = -1;
      s.corpses.forEach((c, i) => { const r = dist(p.x, p.y, c.x, c.y); if (r < cd) { cd = r; ci = i; } });
      if (ci >= 0) out.push({ kind: 'drag', ref: ci, label: '끌기' });
    }
    if (v && v.mode !== 'bound' && p.drag < 0 && dist(p.x, p.y, v.x, v.y) < 3.2) out.push(v.mode === 'follow' ? { kind: 'vipwait', ref: 0, label: '기다리기' } : { kind: 'vipfollow', ref: 0, label: '따라오기' });
    if (out.length > 2) out.length = 2;
    return out;
  }
  /** 제압하거나 암살할 적. 앉아 있으면 등 뒤 1.7타일까지 닿는다. 없으면 -1이다. */
  takedownTarget(): number {
    const s = this.s, p = s.player;
    let best = p.crouch ? KNIFE.reach : 1.25, id = -1;
    for (const e of s.enemies) {
      if (e.dead || (e.mode === 'combat' && e.blind <= 0 && e.stagger <= 0)) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d >= best || !los(p.x, p.y, e.x, e.y, false)) continue;
      const back = Math.abs(angDiff(e.ang, Math.atan2(p.y - e.y, p.x - e.x)));
      if (back < 95 * DEG && ((e.blind <= 0 && e.stagger <= 0) || d >= 1.25)) continue;
      // 멀리서 다가갈 때는 낮은 물건도 넘지 않는다.
      if (d >= 1.25 && !los(p.x, p.y, e.x, e.y, true)) continue;
      best = d; id = e.id;
    }
    return id;
  }

  private stepAction(inp: Input): void {
    const s = this.s, p = s.player;
    const down1 = inp.act && !this.prevAct, down2 = inp.act2 && !this.prevAct2;
    const o = down1 ? this.options[0] : down2 ? this.options[1] : undefined;
    const held = inp.act || inp.act2;
    this.prevAct = inp.act; this.prevAct2 = inp.act2;
    if (o && !p.act) {
      p.reload = o.kind === 'door' ? p.reload : 0;
      if (o.kind === 'takedown') {
        const id = this.takedownTarget(), e = s.enemies[id];
        if (e) {
          e.grabbed = true; e.path = []; p.ang = Math.atan2(e.y - p.y, e.x - p.x);
          p.act = { kind: 'takedown', ref: e.id, t: 0, dur: p.crouch ? KNIFE.dur : 0.8, knife: p.crouch };
          this.sfx('takedown', p.x, p.y, p.crouch ? 0.4 : 0.7); if (!p.crouch) this.noise(p.x, p.y, NOISE.takedown, 'small');
        }
      } else if (o.kind === 'defuse') {
        p.act = { kind: 'defuse', ref: 0, t: 0, dur: 4 }; p.ang = Math.atan2(bomb.y - p.y, bomb.x - p.x);
        if (s.defuse < 0.2) this.hq('hq_defuse_start');
      } else if (o.kind === 'unlock') { const m = doorMid(o.ref); p.act = { kind: 'unlock', ref: o.ref, t: 0, dur: 3 }; p.ang = Math.atan2(m.y - p.y, m.x - p.x); this.sfx('defuse_loop', p.x, p.y, 0.3); }
      else if (o.kind === 'free' && s.vip) { p.act = { kind: 'free', ref: 0, t: 0, dur: 1.6 }; p.ang = Math.atan2(s.vip.y - p.y, s.vip.x - p.x); }
      else if (o.kind === 'camoff') { p.act = { kind: 'camoff', ref: 0, t: 0, dur: 1.2 }; p.ang = Math.atan2(camConsole.y - p.y, camConsole.x - p.x); }
      else if ((o.kind === 'vipwait' || o.kind === 'vipfollow') && s.vip) { s.vip.mode = o.kind === 'vipwait' ? 'wait' : 'follow'; this.eng(o.kind === 'vipwait' ? 'eng_wait' : 'eng_follow'); this.options = this.findOptions(); }
      else if (o.kind === 'breaker') p.act = { kind: 'breaker', ref: 0, t: 0, dur: 0.7 };
      else if (o.kind === 'door') { p.holdRef = o.ref; p.holdT = 0; }
      else if (o.kind === 'drag') p.drag = o.ref;
      else if (o.kind === 'drop') p.drag = -1;
    }
    // 문: 짧게 누르면 천천히 열고, 길게 누르면 걷어찬다.
    if (p.holdRef >= 0) {
      const d = s.doors[p.holdRef];
      if (held) {
        p.holdT += DT;
        if (p.holdT >= HOLD && d.target < 0.5) { this.kickDoor(p.holdRef); p.holdRef = -1; }
      } else {
        this.useDoor(p.holdRef, d.target < 0.5, 1.5, true);
        p.holdRef = -1;
      }
    }
    const a = p.act;
    if (!a) { if (!s.defused && s.defuse > 0) s.defuse = Math.max(0, s.defuse - DT * 0.5); return; }
    a.t += DT;
    if (a.kind === 'takedown') {
      const e = s.enemies[a.ref];
      if (a.knife) {
        const d = dist(p.x, p.y, e.x, e.y);
        if (d > 0.62) { collide(s, p.x + Math.cos(p.ang) * Math.min(d - 0.62, 6 * DT), p.y + Math.sin(p.ang) * Math.min(d - 0.62, 6 * DT), PLAYER.r, true); p.x = moved.x; p.y = moved.y; }
        if (a.t >= KNIFE.hit && a.t - DT < KNIFE.hit) this.sfx('hit_flesh', e.x, e.y, 0.6);
      }
      if (e.dead) p.act = null;
      else if (a.t >= a.dur) { p.act = null; e.grabbed = false; if (a.knife) s.stats.knifed++; this.downEnemy(e, true, p.ang); }
    } else if (a.kind === 'breaker') {
      if (a.t >= a.dur) { p.act = null; this.setPower(false); this.hq('hq_power_off'); }
    } else if (a.kind === 'camoff') {
      if (a.t >= a.dur) { p.act = null; camsOff(this); }
    } else if (a.kind === 'unlock') {
      if (!held) { p.act = null; return; }
      if (s.tick % 45 === 0) { this.sfx('shell_drop', p.x, p.y, 0.4); this.noise(p.x, p.y, NOISE.unlock, 'small'); }
      if (a.t >= a.dur) { p.act = null; s.doors[a.ref].locked = false; this.useDoor(a.ref, true, 1.5, true); }
    } else if (a.kind === 'free') {
      if (!held) { p.act = null; return; }
      if (a.t >= a.dur && s.vip) {
        p.act = null; s.vip.mode = 'follow'; s.vip.crouch = false; s.objective = 2;
        this.eng('eng_found'); this.hq('hq2_found'); this.save(); this.ev.push({ t: 'checkpoint' });
      }
    } else if (a.kind === 'defuse') {
      if (!held || dist(p.x, p.y, bomb.x, bomb.y) > 1.9) { p.act = null; return; }
      const before = Math.floor(s.defuse);
      s.defuse += DT;
      if (Math.floor(s.defuse) !== before || s.defuse <= DT * 1.5) { this.sfx('defuse_loop', bomb.x, bomb.y, 0.7); this.noise(bomb.x, bomb.y, NOISE.defuse, 'small'); }
      if (s.defuse >= 4) {
        s.defused = true; s.objective = 2; p.act = null;
        this.sfx('defuse_done', bomb.x, bomb.y); this.hq('hq_defuse_done');
        this.save(); this.ev.push({ t: 'checkpoint' });
      }
    }
  }

  setPower(on: boolean): void {
    const s = this.s;
    if (s.power === on) return;
    s.power = on; s.repairT = on ? 0 : 3;
    this.sfx(on ? 'breaker_on' : 'breaker_off', breaker.x - 0.6, breaker.y);
    if (!on) this.noise(breaker.x - 0.6, breaker.y, NOISE.breaker, 'small');
    this.ev.push({ t: 'lights' });
    s.player.light = brightness(s, s.player.x, s.player.y);
    for (const e of s.enemies) if (!e.dead) e.light = brightness(s, e.x, e.y);
  }
  /** 장비 칸에서 남은 것이 있는 칸의 번호. 없으면 -1이다. */
  gearSlot(id: string): number { const p = this.s.player; return p.gear[0] === id && p.gearN[0] > 0 ? 0 : p.gear[1] === id && p.gearN[1] > 0 ? 1 : -1; }
  plates(): number { const p = this.s.player; return (p.gear[0] === 'plate' ? p.gearN[0] : 0) + (p.gear[1] === 'plate' ? p.gearN[1] : 0); }
  useDoor(i: number, open: boolean, speed: number, byPlayer: boolean, vip = false): void {
    const d = this.s.doors[i], q = doors[i];
    d.target = open ? 1 : 0; d.speed = speed; d.byPlayer = byPlayer && open; d.noticed = false; d.autoClose = 0;
    const x = q.x + (q.dir === 'h' ? q.len / 2 : 0.5), y = q.y + (q.dir === 'v' ? q.len / 2 : 0.5);
    this.sfx('door_creak', x, y, byPlayer ? 0.35 : 0.6);
    if (byPlayer) { if (!vip) this.noise(this.s.player.x, this.s.player.y, NOISE.doorSlow, 'small'); }
    else this.ripple(x, y, 'door', 11);
  }
  /** 문을 걷어차거나 산탄으로 부순다. */
  kickDoor(i: number): void {
    const s = this.s, d = s.doors[i], q = doors[i], p = s.player;
    d.locked = false;
    d.target = 1; d.open = 1; d.speed = 9; d.byPlayer = true; d.noticed = false; d.autoClose = 0;
    setDoorRect(i, 1);
    const x = q.x + (q.dir === 'h' ? q.len / 2 : 0.5), y = q.y + (q.dir === 'v' ? q.len / 2 : 0.5);
    this.sfx('door_kick', x, y); this.ev.push({ t: 'shake', amt: 3 }, { t: 'lights' });
    for (const e of s.enemies) {
      if (e.dead) continue;
      const side = q.dir === 'h' ? (e.y - y) * (p.y - y) : (e.x - x) * (p.x - x);
      if (side < 0 && dist(e.x, e.y, x, y) < 1.9) { e.stagger = ENEMY.stagger; e.react = 0.5; }
    }
    this.noise(x, y, NOISE.kick, 'loud');
  }
  private stepDoors(): void {
    const s = this.s;
    for (let i = 0; i < s.doors.length; i++) {
      const d = s.doors[i];
      if (d.autoClose > 0) {
        d.autoClose -= DT;
        if (d.autoClose <= 0 && d.target > 0.5) { if (this.doorway(i)) d.autoClose = 0.5; else { d.target = 0; d.speed = 1.6; } }
      }
      if (d.open === d.target) continue;
      if (d.target < d.open && this.doorway(i)) continue;
      const before = d.open;
      d.open = d.target > d.open ? Math.min(d.target, d.open + d.speed * DT) : Math.max(d.target, d.open - d.speed * DT);
      setDoorRect(i, d.open);
      if (d.open === d.target || (before < 0.5) !== (d.open < 0.5)) this.ev.push({ t: 'lights' });
    }
  }
  private doorway(i: number): boolean {
    const q = doors[i], s = this.s, x1 = q.x + (q.dir === 'h' ? q.len : 1), y1 = q.y + (q.dir === 'v' ? q.len : 1);
    const inside = (x: number, y: number): boolean => x > q.x - 0.35 && x < x1 + 0.35 && y > q.y - 0.35 && y < y1 + 0.35;
    if (inside(s.player.x, s.player.y) || (s.vip && inside(s.vip.x, s.vip.y))) return true;
    for (const e of s.enemies) if (!e.dead && inside(e.x, e.y)) return true;
    for (const c of s.corpses) if (inside(c.x, c.y)) return true;
    return false;
  }

  downEnemy(e: Enemy, ko: boolean, ang: number): void {
    const s = this.s;
    e.dead = true; e.ko = ko; e.mode = 'patrol'; e.sees = false; e.meter = 0; e.radio = 0;
    s.corpses.push({ id: e.id, x: e.x, y: e.y, ang, who: e.who, ko, found: false, variant: s.nextCorpse++ % 3 });
    if (ko) s.stats.takedowns++; else s.stats.kills++;
    this.ev.push({ t: 'blood', x: e.x, y: e.y, ang, big: !ko });
  }
  hurtPlayer(dmg: number, fromX: number, fromY: number): void {
    const s = this.s, p = s.player;
    if (p.invuln > 0 || p.dead) return;
    const pl = this.gearSlot('plate');
    if (pl >= 0) { p.gearN[pl]--; p.invuln = 0.35; this.sfx('armor_hit', p.x, p.y); this.ev.push({ t: 'armor' }, { t: 'shake', amt: 3 }, { t: 'spark', x: p.x, y: p.y, ang: Math.atan2(fromY - p.y, fromX - p.x) }); return; }
    p.hp -= dmg; p.invuln = 0.3; p.med = 0;
    if (p.act && p.act.kind === 'takedown') { const e = s.enemies[p.act.ref]; e.grabbed = false; e.stagger = 0.6; p.act = null; }
    else if (p.act) p.act = null;
    this.ev.push({ t: 'hurt', ang: Math.atan2(fromY - p.y, fromX - p.x) }, { t: 'shake', amt: 4 }, { t: 'blood', x: p.x, y: p.y, ang: Math.atan2(p.y - fromY, p.x - fromX), big: false });
    this.sfx('hit_flesh', p.x, p.y, 0.8);
    if (p.hp <= 0) { p.hp = 0; p.dead = true; s.done = 'dead'; s.failed = 'player'; this.hq('hq_fail'); this.ev.push({ t: 'dead' }); }
  }

  /** 비 오는 임무의 번개. 0.3초 동안 바깥이 밝아져 서로 잘 보인다. */
  private stepWeather(): void {
    const s = this.s;
    for (let i = s.smokes.length - 1; i >= 0; i--) { const q = s.smokes[i]; q.t -= DT; q.r = SMOKE.r * clamp((SMOKE.time - q.t) * 2.5, 0.2, 1) * clamp(q.t * 1.5, 0.1, 1); if (q.t <= 0) s.smokes.splice(i, 1); }
    if (!mission.rain) return;
    if (s.thunderT > 0) { s.thunderT -= DT; if (s.thunderT <= 0) this.ev.push({ t: 'sfx', id: 'thunder', x: s.player.x, y: s.player.y, ui: true, vol: indoorAt(s.player.x, s.player.y) ? 0.35 : 0.7 }); }
    if (s.bolt > 0) { s.bolt = Math.max(0, s.bolt - DT); return; }
    s.boltIn -= DT;
    if (s.boltIn <= 0) { s.bolt = 0.3; s.boltIn = 15 + nextRng(s) * 14; s.thunderT = 0.7 + nextRng(s) * 1.4; this.ev.push({ t: 'bolt' }); }
  }
  hurtVip(dmg: number, ang: number): void {
    const s = this.s, v = s.vip;
    if (!v || v.invuln > 0 || s.done !== 'play') return;
    v.hp -= dmg; v.invuln = 0.6; v.scared = 4;
    this.sfx('hit_flesh', v.x, v.y, 0.9); this.ev.push({ t: 'blood', x: v.x, y: v.y, ang, big: v.hp <= 0 });
    if (v.hp <= 0) { v.hp = 0; s.done = 'dead'; s.failed = 'vip'; this.hq('hq2_fail'); this.ev.push({ t: 'dead' }); } else this.hq('hq2_hostage_hit');
  }

  private stepBullets(): void {
    const s = this.s, p = s.player, SPEED = 42 * DT;
    for (let i = s.bullets.length - 1; i >= 0; i--) {
      const b = s.bullets[i];
      const free = b.low ? Math.max(0, 1.1 - dist(b.x, b.y, b.ox, b.oy)) : 0;
      const t = raycast(b.x, b.y, b.dx, b.dy, SPEED, b.low, free), kind = hit.kind, ref = hit.ref;
      // 맞은 대상 중 가장 가까운 것
      let bt = t, target = -2;
      const test = (x: number, y: number, r: number): number => {
        const lx = x - b.x, ly = y - b.y, along = lx * b.dx + ly * b.dy;
        if (along < -r || along > bt + r) return -1;
        const off = Math.abs(lx * b.dy - ly * b.dx);
        return off < r ? Math.max(0, along) : -1;
      };
      let down: { hit: number } | null = null;
      if (b.owner === -1) {
        for (const g of this.targets) { if (g.hit > 0) continue; const q = test(g.x, g.y, 0.36); if (q >= 0 && q <= bt) { bt = q; down = g; } }
        for (const e of s.enemies) { if (e.dead) continue; const q = test(e.x, e.y, 0.34); if (q >= 0 && q <= bt) { bt = q; target = e.id; } }
        for (let k = 0; k < lamps.length; k++) {
          if (s.lamps[k].broken || lampFixed(k)) continue;
          const l = lamps[k];
          if (Math.abs(l.x - b.x) > 1.2 || Math.abs(l.y - b.y) > 1.2) continue;
          if (test(l.x, l.y, 0.32) >= 0) this.breakLamp(k);
        }
        for (let k = 0; k < cams.length; k++) { if (s.cams[k].broken || Math.abs(cams[k].x - b.x) > 1.2 || Math.abs(cams[k].y - b.y) > 1.2) continue; if (test(cams[k].x, cams[k].y, 0.34) >= 0) breakCam(this, k); }
      } else if (!p.dead) { const q = test(p.x, p.y, 0.3); if (q >= 0 && q <= bt) { bt = q; target = -1; } }
      const v = s.vip;
      if (v && v.mode !== 'bound' && dist(v.x, v.y, b.ox, b.oy) > 0.7) { const q = test(v.x, v.y, 0.26); if (q >= 0 && q <= bt) { bt = q; target = -3; } }
      // 유리창
      for (let k = 0; k <= 2; k++) {
        const gx = b.x + (b.dx * bt * k) / 2, gy = b.y + (b.dy * bt * k) / 2, gi = windowIndex[Math.floor(gy) * W + Math.floor(gx)];
        if (gi >= 0 && !s.glass[gi]) { s.glass[gi] = true; this.sfx('glass_break', gx, gy); this.ev.push({ t: 'glass', x: gx, y: gy }); this.noise(gx, gy, NOISE.glass, 'loud'); }
      }
      b.x += b.dx * bt; b.y += b.dy * bt; b.life -= DT;
      const ang = Math.atan2(b.dy, b.dx);
      if (down && target === -2) { down.hit = 1; this.sfx('hit_wall_1', b.x, b.y, 0.9); this.ev.push({ t: 'spark', x: b.x, y: b.y, ang: ang + Math.PI }); s.bullets.splice(i, 1); }
      else if (target >= 0) {
        const e = s.enemies[target], alert = e.mode === 'investigate' || e.mode === 'search';
        // 경계하지 않는 적은 한 발에 쓰러진다.
        e.hp -= gunDamage(b, dist(b.x, b.y, b.ox, b.oy)) * (e.mode === 'combat' ? 1 : alert ? 1.6 : 3);
        this.sfx('hit_flesh', e.x, e.y); this.ev.push({ t: 'blood', x: e.x, y: e.y, ang, big: false });
        if (e.hp <= 0) { if (e.grabbed && p.act) p.act = null; this.downEnemy(e, false, ang); } else alertByHit(this, e, b.ox, b.oy);
        s.bullets.splice(i, 1);
      } else if (target === -3) { this.hurtVip(b.dmg * 0.375, ang); s.bullets.splice(i, 1); }
      else if (target === -1) { this.hurtPlayer(b.dmg, b.ox, b.oy); s.bullets.splice(i, 1); }
      else if (kind !== 0) {
        if (kind === 4 && b.breach && dist(b.x, b.y, b.ox, b.oy) < 4.5 && ref >= PN && s.doors[ref - PN].open < 0.6) this.kickDoor(ref - PN);
        this.sfx('hit_wall_' + (1 + (s.tick % 3)), b.x, b.y, 0.7); this.ev.push({ t: 'spark', x: b.x, y: b.y, ang: ang + Math.PI });
        s.bullets.splice(i, 1);
      } else if (b.life <= 0) s.bullets.splice(i, 1);
    }
  }
  breakLamp(k: number): void {
    const s = this.s, l = lamps[k], was = lampLit(s, k);
    s.lamps[k].broken = true; s.lamps[k].noticed = !was;
    this.sfx('lamp_break', l.x, l.y); this.ev.push({ t: 'lamp', i: k }, { t: 'lights' });
    this.noise(l.x, l.y, NOISE.lamp, 'small');
    s.player.light = brightness(s, s.player.x, s.player.y);
  }

  private stepGrenades(): void {
    const s = this.s, p = s.player;
    for (let i = s.grenades.length - 1; i >= 0; i--) {
      const g = s.grenades[i], v = Math.hypot(g.vx, g.vy);
      g.t -= DT;
      if (v > 0.05) {
        const dx = g.vx / v, dy = g.vy / v, d = v * DT, t = raycast(g.x, g.y, dx, dy, d + 0.12, false);
        if (hit.kind !== 0) { if (hit.nx !== 0) g.vx *= -0.45; else g.vy *= -0.45; this.sfx('shell_drop', g.x, g.y, 0.6); }
        else { g.x += dx * Math.min(d, t); g.y += dy * Math.min(d, t); }
        const f = Math.exp(-1.35 * DT); g.vx *= f; g.vy *= f;
      }
      if (g.t > 0) continue;
      if (g.kind === 'decoy') {
        // 유인 장치는 3초 뒤부터 세 번 울린다.
        if (g.n === 0) this.sfx('decoy_beep', g.x, g.y);
        this.noise(g.x, g.y, DECOY.noise, 'loud');
        if (++g.n >= 3) s.grenades.splice(i, 1); else g.t = 1.3;
        continue;
      }
      s.grenades.splice(i, 1);
      if (g.kind === 'smoke') {
        s.smokes.push({ x: g.x, y: g.y, r: 0.5, t: SMOKE.time });
        this.sfx('smoke_hiss', g.x, g.y); this.ev.push({ t: 'smoke', x: g.x, y: g.y }); this.noise(g.x, g.y, 4, 'small');
        continue;
      }
      this.sfx('flash_bang', g.x, g.y); this.ev.push({ t: 'bang', x: g.x, y: g.y }, { t: 'shake', amt: 6 });
      applyBang(this, g.x, g.y);
      const d = dist(g.x, g.y, p.x, p.y);
      if (d < 10 && los(g.x, g.y, p.x, p.y, false)) {
        const facing = Math.abs(angDiff(p.ang, Math.atan2(g.y - p.y, g.x - p.x)));
        if (facing < 80 * DEG) p.white = 1; else if (d < 3) p.white = Math.max(p.white, 0.55);
      }
      this.noise(g.x, g.y, NOISE.bang, 'loud');
    }
  }

  private stepMission(): void {
    const s = this.s, p = s.player;
    let fight = false, look = false;
    for (const e of s.enemies) { if (e.dead) continue; if (e.mode === 'combat') fight = true; else if (e.mode === 'search' || (e.mode === 'investigate' && e.heavy)) look = true; }
    // 알아챈 적을 0.5초 안에 막으면 발각으로 세지 않는다.
    if (fight) {
      const before = s.fightT; s.fightT += DT;
      if (before < 0.5 && s.fightT >= 0.5) { if (s.spottedCd <= 0) { s.stats.spotted++; this.ev.push({ t: 'spotted' }); this.hq('hq_spotted'); } s.spottedCd = 6; }
    } else s.fightT = 0;
    if (s.engaged && !fight) { s.engaged = false; if (look && s.spottedCd <= 0) this.hq('hq_clear'); }
    if (!s.power) this.assignRepair();
    if (s.objective === 2 && !p.dead && (!s.vip || vipAtExit(s.vip)) && p.x > exitZone.x0 && p.x < exitZone.x1 && p.y > exitZone.y0 && p.y < exitZone.y1) {
      s.done = 'win'; if (s.vip) { s.vip.safe = true; this.eng('eng_safe'); } this.hq(s.vip ? 'hq2_extract' : 'hq_extract'); this.ev.push({ t: 'win' });
    }
  }
  /** 정전이 되면 3초 뒤 실내에서 가장 가까운 적 1명이 배전반을 올리러 간다. */
  private assignRepair(): void {
    const s = this.s;
    for (const e of s.enemies) if (!e.dead && e.mode === 'repair') return;
    if (s.repairT > 0) { s.repairT -= DT; return; }
    let best = 1e9, id = -1;
    for (const e of s.enemies) {
      if (e.dead || e.sentry || (e.mode !== 'patrol' && e.mode !== 'return')) continue;
      const d = dist(e.x, e.y, breaker.x, breaker.y) + (indoorAt(e.x, e.y) === indoorAt(breaker.x, breaker.y) ? 0 : 20);
      if (d < best) { best = d; id = e.id; }
    }
    s.repairT = 18;
    if (id < 0) return;
    const e = s.enemies[id];
    e.mode = 'repair'; e.path = []; e.tx = breaker.x - 1; e.ty = breaker.y; e.timer = 0;
    this.speak(e, 'power_out', true);
  }

  /** 적이 말한 것을 알린다. 대사는 보여 주지 않고, 화면 밖에 있으면 그 자리에 파동만 띄운다. */
  speak(e: Enemy, id: string, force = false): void {
    if (e.speakCd > 0 && !force) return;
    e.speakCd = 3.2;
    this.ev.push({ t: 'voice', who: e.who, id, x: e.x, y: e.y, enemy: e.id });
    if (!this.draw.enemies.includes(e.id)) this.ripple(e.x, e.y, 'voice', 15);
  }
}

/** 결과 등급 */
export function grade(s: State): '유령' | '그림자' | '돌격' {
  const q = s.stats;
  if (q.spotted === 0 && q.loud === 0) return '유령';
  if (q.spotted <= 2 && q.kills <= 5) return '그림자';
  return '돌격';
}
export function actKinds(o: ActOption[]): ActKind[] { return o.map(q => q.kind); }
