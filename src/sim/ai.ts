import { DT, ENEMY, DARK, STRIDE } from './config';
import { enemySeesPoint, sensePlayer } from './detection';
import { pace } from './gait';
import { collide, los, moved, smokeBetween } from './geom';
import { H, HMAX, W, breaker, camConsole, cams, doors, grid, lamps, onMap, rooms } from './map';
import { DEG, angDiff, bell, clamp, dist, nextRng, turnTo } from './math';
import { findPath, nearestWalk, pathLength, walkable } from './path';
import type { Enemy } from './types';
import type { World } from './world';

export const doorCell = new Int8Array(W * HMAX);
onMap(() => { doorCell.fill(-1); doors.forEach((d, i) => { for (let k = 0; k < d.len; k++) doorCell[(d.y + (d.dir === 'v' ? k : 0)) * W + d.x + (d.dir === 'h' ? k : 0)] = i; }); });

function go(e: Enemy, x: number, y: number, avoid: number[] | null = null): boolean {
  e.path = findPath(e.x, e.y, x, y, avoid); e.pathI = 0; e.repath = 0;
  return e.path.length > 0;
}

/** 경로를 따라 걷는다. 도착했거나 길이 없으면 true. run은 뛰는지, face가 false면 몸의 방향은 바꾸지 않는다. */
function follow(w: World, e: Enemy, speed: number, run = false, face = true): boolean {
  if (e.pathI * 2 >= e.path.length) { e.moving = 0; return true; }
  // 곧장 갈 수 있는 다음 지점은 건너뛴다.
  while (e.pathI * 2 + 2 < e.path.length && walkable(e.x, e.y, e.path[e.pathI * 2 + 2], e.path[e.pathI * 2 + 3])) e.pathI++;
  const tx = e.path[e.pathI * 2], ty = e.path[e.pathI * 2 + 1], d = dist(e.x, e.y, tx, ty);
  if (d < 0.14) { e.pathI++; return e.pathI * 2 >= e.path.length; }
  const a = Math.atan2(ty - e.y, tx - e.x);
  // 앞의 문을 열고 기다린다.
  const ax = e.x + Math.cos(a) * 0.95, ay = e.y + Math.sin(a) * 0.95;
  let di = doorCell[Math.floor(ay) * W + Math.floor(ax)];
  if (di < 0) di = doorCell[Math.floor(ty) * W + Math.floor(tx)] >= 0 && d < 1.3 ? doorCell[Math.floor(ty) * W + Math.floor(tx)] : -1;
  if (di >= 0) {
    const q = w.s.doors[di];
    if (q.target < 0.5) { w.useDoor(di, true, run ? 5 : 2.4, false); }
    if (!q.byPlayer) q.autoClose = 1.6;
    if (q.open < 0.85) { e.moving = 0; if (face) e.ang = turnTo(e.ang, a, 7 * DT); return false; }
  }
  if (face) e.ang = turnTo(e.ang, a, 7 * DT);
  const off = face ? Math.abs(angDiff(e.ang, a)) : 0;
  const v = off > 1 ? speed * 0.25 : speed;
  const ox = e.x, oy = e.y;
  let nx = e.x + Math.cos(a) * v * DT, ny = e.y + Math.sin(a) * v * DT;
  for (const o of w.s.enemies) {
    if (o === e || o.dead) continue;
    const q = dist(nx, ny, o.x, o.y);
    if (q < 0.6 && q > 0.01) { nx += ((nx - o.x) / q) * 0.0086 + Math.cos(a + 1.57) * 0.0043; ny += ((ny - o.y) / q) * 0.0086 + Math.sin(a + 1.57) * 0.0043; }
  }
  collide(w.s, nx, ny, 0.27, false);
  e.x = moved.x; e.y = moved.y;
  const went = dist(ox, oy, e.x, e.y);
  e.moving = went / DT; e.run = run;
  if (went < v * DT * 0.2) { e.repath += DT; if (e.repath > 0.7) { const n = e.path.length; const gx = e.path[n - 2], gy = e.path[n - 1]; go(e, gx, gy); } } else e.repath = 0;
  return false;
}

function busyCount(w: World): number { let n = 0; for (const e of w.s.enemies) if (!e.dead && e.mode === 'investigate') n++; return n; }

export function suspect(w: World, e: Enemy, x: number, y: number, voice: string): void {
  if (e.mode === 'combat') return;
  if (e.mode !== 'suspicious' && e.mode !== 'investigate' && e.mode !== 'search') { e.mode = 'suspicious'; e.timer = 1.5 + nextRng(w.s) * 0.8; e.path = []; w.speak(e, voice); w.ev.push({ t: 'sfx', id: 'detect_rise', x: w.s.player.x, y: w.s.player.y, ui: true, vol: 0.5 }); }
  e.tx = x; e.ty = y;
}
export function investigate(w: World, e: Enemy, x: number, y: number, heavy: boolean, voice: string, delay = 0): void {
  if (e.mode === 'combat' || e.mode === 'repair') return;
  const n = nearestWalk(x, y);
  if (n < 0) return;
  if (e.mode !== 'investigate') w.speak(e, voice);
  e.mode = 'investigate'; e.heavy = e.heavy || heavy; e.tx = (n % W) + 0.5; e.ty = ((n / W) | 0) + 0.5; e.timer = 0; e.delay = delay;
  go(e, e.tx, e.ty);
}

export function enterCombat(w: World, e: Enemy): void {
  if (e.mode === 'combat' || e.dead) return;
  const s = w.s, p = s.player;
  let others = 0, flank = false;
  for (const o of s.enemies) if (!o.dead && o.mode === 'combat') { others++; if (o.role === 'flank') flank = true; }
  e.mode = 'combat'; e.meter = 1; e.path = []; e.react = 0.35 + nextRng(s) * 0.25; e.burst = 0; e.lost = 0; e.coverT = 0; e.tx = p.x; e.ty = p.y; e.heavy = true;
  e.role = others >= 1 && !flank ? 'flank' : 'hold';
  if (others === 0) {
    e.radio = s.radioCd <= 0 ? ENEMY.radio : 0;
  }
  s.engaged = true;
  w.speak(e, nextRng(s) < 0.5 ? 'alert_1' : 'alert_2', true);
  w.ev.push({ t: 'sfx', id: 'detect_alert', x: p.x, y: p.y, ui: true });
}

export function alertByHit(w: World, e: Enemy, ox: number, oy: number): void {
  e.stagger = Math.max(e.stagger, 0.12);
  if (e.mode === 'combat') return;
  e.ang = Math.atan2(oy - e.y, ox - e.x);
  enterCombat(w, e);
}
export function applyBang(w: World, x: number, y: number): void {
  for (const e of w.s.enemies) {
    if (e.dead || dist(e.x, e.y, x, y) > 9 || !los(x, y, e.x, e.y, false)) continue;
    e.blind = ENEMY.blind; e.sees = false; e.path = []; e.radio = 0; e.burst = 0;
    w.speak(e, 'flash', true);
  }
}

export function hearNoise(w: World, x: number, y: number, radius: number, kind: 'step' | 'loud' | 'shot' | 'small'): void {
  const s = w.s, near: { e: Enemy; d: number }[] = [];
  for (const e of s.enemies) {
    if (e.dead || e.grabbed || e.blind > 0) continue;
    const d = w.noiseField.at(e.x, e.y);
    if (d <= radius) near.push({ e, d });
  }
  near.sort((a, b) => a.d - b.d || a.e.id - b.e.id);
  for (const { e, d } of near) {
    const k = 1 - d / radius;
    if (e.mode === 'combat') { if (!e.sees && kind !== 'small') { e.tx = x; e.ty = y; } continue; }
    const jx = x + bell(s) * d * 0.12, jy = y + bell(s) * d * 0.12;
    const voice = nextRng(s) < 0.5 ? 'sus_sound_1' : 'sus_sound_2';
    if (kind === 'step' || kind === 'small') {
      e.meter = Math.min(0.92, e.meter + 0.2 + 0.35 * k);
      if (e.meter > 0.62 && (!e.sentry || d < 7) && busyCount(w) < ENEMY.maxInvestigators) investigate(w, e, jx, jy, false, voice);
      else suspect(w, e, jx, jy, voice);
    } else {
      e.meter = Math.max(e.meter, 0.5);
      if ((!e.sentry || d < 8) && busyCount(w) < ENEMY.maxInvestigators) investigate(w, e, jx, jy, true, voice, nextRng(s) * 0.8);
      else suspect(w, e, jx, jy, voice);
    }
  }
}

/** 시체, 플레이어가 연 문, 꺼진 전등을 눈으로 확인한다. */
function noticeThings(w: World, e: Enemy): void {
  const s = w.s;
  for (const c of s.corpses) {
    if (c.found) continue;
    if (!enemySeesPoint(e, c.x, c.y, false, bodyRange(w, c.x, c.y))) continue;
    c.found = true;
    e.meter = Math.max(e.meter, 0.6);
    e.speakCd = 0;
    if (e.mode === 'investigate') w.speak(e, 'body_found', true);
    investigate(w, e, c.x, c.y, true, 'body_found');
    let n = 0;
    const list = s.enemies.filter(o => o !== e && !o.dead && !o.sentry && o.mode !== 'combat').sort((a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y));
    for (const o of list) { if (n >= 2 || dist(o.x, o.y, c.x, c.y) > 16) break; investigate(w, o, c.x, c.y, true, 'search_1', 0.6 + n); n++; }
    return;
  }
  // 기술자가 앉아 있던 빈 의자를 보면 주변 2명과 함께 찾아 나선다.
  if (s.vip && s.vip.mode !== 'bound' && !s.goneSeen) {
    const r = rooms[s.vip.room];
    if (enemySeesPoint(e, r.x, r.y, false, 6)) {
      s.goneSeen = true; e.speakCd = 0; w.speak(e, 'hostage_gone', true); beginSearch(w, e, false); e.tx = r.x; e.ty = r.y;
      let n = 0;
      for (const o of s.enemies.filter(o => o !== e && !o.dead && !o.sentry && o.mode !== 'combat').sort((a, b) => dist(a.x, a.y, r.x, r.y) - dist(b.x, b.y, r.x, r.y))) { if (n >= 2 || dist(o.x, o.y, r.x, r.y) > 18) break; investigate(w, o, r.x, r.y, true, 'search_1', 0.8 + n); n++; }
      return;
    }
  }
  if (e.mode !== 'patrol' && e.mode !== 'return') return;
  for (let i = 0; i < cams.length; i++) {
    const c = s.cams[i];
    if (!c.broken || c.noticed || !enemySeesPoint(e, cams[i].x, cams[i].y, false, 7)) continue;
    c.noticed = true; e.meter = Math.max(e.meter, 0.45);
    if (e.sentry) suspect(w, e, cams[i].x, cams[i].y, 'camera_out'); else investigate(w, e, camConsole.x + 1, camConsole.y, false, 'camera_out');
    return;
  }
  for (let i = 0; i < doors.length; i++) {
    const q = s.doors[i];
    if (!q.byPlayer || q.noticed || q.open < 0.6) continue;
    const d = doors[i], cx = d.x + (d.dir === 'h' ? d.len / 2 : 0.5), cy = d.y + (d.dir === 'v' ? d.len / 2 : 0.5);
    if (!enemySeesPoint(e, cx, cy, false, 7)) continue;
    q.noticed = true; q.byPlayer = false; q.autoClose = 6;
    e.meter = Math.max(e.meter, 0.45);
    investigate(w, e, cx, cy, false, 'door_open');
    return;
  }
  for (let i = 0; i < lamps.length; i++) {
    const l = s.lamps[i];
    if (!l.broken || l.noticed) continue;
    if (!enemySeesPoint(e, lamps[i].x, lamps[i].y, false, 9)) continue;
    l.noticed = true;
    e.meter = Math.max(e.meter, 0.45);
    if (!e.sentry) investigate(w, e, lamps[i].x, lamps[i].y, false, 'light_out'); else suspect(w, e, lamps[i].x, lamps[i].y, 'light_out');
    return;
  }
}
const bodyLight: { x: number; y: number; t: number; v: number }[] = [];
function bodyRange(w: World, x: number, y: number): number {
  // 어두운 곳에 숨긴 시체는 3칸 안에서만 보인다.
  for (const b of bodyLight) if (b.x === x && b.y === y && w.s.tick - b.t < 60 && w.s.tick >= b.t) return b.v;
  const v = w.lightAt(x, y) < DARK ? 3 : 9;
  if (bodyLight.length > 12) bodyLight.length = 0;
  bodyLight.push({ x, y, t: w.s.tick, v });
  return v;
}

function radioCall(w: World, e: Enemy): void {
  const s = w.s;
  s.radioCd = 28;
  w.speak(e, 'radio_backup', true); w.sfx('radio_open', e.x, e.y, 0.6);
  const list = s.enemies.filter(o => o !== e && !o.dead && o.mode !== 'combat' && !(o.sentry && dist(o.x, o.y, e.x, e.y) > 12)).map(o => ({ o, d: pathLength(findPath(o.x, o.y, e.tx, e.ty)) || 999 })).sort((a, b) => a.d - b.d);
  let n = 0;
  for (const { o, d } of list) {
    if (n >= ENEMY.backup || d > 45) break;
    o.meter = Math.max(o.meter, 0.6); o.rush = 12;
    investigate(w, o, e.tx, e.ty, true, 'search_1', n * 0.7);
    n++;
  }
}

function findCover(w: World, e: Enemy): boolean {
  const p = w.s.player;
  let best = 1e9, bx = 0, by = 0;
  for (let oy = -5; oy <= 5; oy++) for (let ox = -5; ox <= 5; ox++) {
    const cx = Math.floor(e.x) + ox, cy = Math.floor(e.y) + oy;
    if (cx < 1 || cy < 1 || cx >= W - 1 || cy >= H - 1 || grid[cy * W + cx] !== 0) continue;
    const x = cx + 0.5, y = cy + 0.5, d = Math.hypot(ox, oy);
    if (d >= best || dist(x, y, p.x, p.y) < 3) continue;
    if (nearestWalk(x, y) !== cy * W + cx || los(p.x, p.y, x, y, false)) continue;
    best = d; bx = x; by = y;
  }
  if (best > 50 || !go(e, bx, by)) return false;
  if (pathLength(e.path) > 9) { e.path = []; return false; }
  return true;
}

function shoot(w: World, e: Enemy): void {
  const s = w.s, p = s.player, d = dist(e.x, e.y, p.x, p.y);
  let err = 4.6 + clamp(p.speed, 0, 3.6) * 1.5 + (p.light < DARK ? 4 : 0) + (p.crouch ? 1.5 : 0) + e.moving * 1.1;
  if (d < 3) err *= 1.2;
  const a = Math.atan2(p.y - e.y, p.x - e.x) + bell(s) * err * 1.7 * DEG;
  const dx = Math.cos(a), dy = Math.sin(a);
  s.bullets.push({ x: e.x + dx * 0.3, y: e.y + dy * 0.3, dx, dy, dmg: ENEMY.dmg, owner: e.id, low: p.crouch, ox: e.x, oy: e.y, life: 1, near: 99, far: 1, breach: false });
  e.ammo--; e.flashT = 0.1;
  w.sfx('shot_enemy', e.x, e.y); w.ev.push({ t: 'shell', x: e.x, y: e.y, ang: a + Math.PI / 2 });
  if (!w.draw.enemies.includes(e.id)) w.ripple(e.x, e.y, 'voice', 18);
  if (e.burst % 3 === 0) w.noise(e.x, e.y, 11, 'shot');
}

function combat(w: World, e: Enemy): void {
  const s = w.s, p = s.player;
  if (e.radio > 0) { e.radio -= DT; if (e.radio <= 0) radioCall(w, e); }
  if (e.sees) {
    if (e.lost > 0.6) e.react = Math.max(e.react, 0.3 + nextRng(s) * 0.2);
    e.lost = 0; e.tx = p.x; e.ty = p.y;
    for (const o of s.enemies) if (o !== e && !o.dead && o.mode === 'combat' && !o.sees && dist(o.x, o.y, e.x, e.y) < 10) { o.tx = p.x; o.ty = p.y; }
  } else {
    if (e.lost === 0 && smokeBetween(e.x, e.y, p.x, p.y)) w.speak(e, 'smoke');
    e.lost += DT;
  }

  if (e.reload > 0) {
    e.reload -= DT;
    if (e.reload <= 0) { e.ammo = ENEMY.mag; e.coverT = 0; }
    follow(w, e, ENEMY.combat, true);
    return;
  }
  if (e.ammo <= 0) { e.reload = ENEMY.reload; w.speak(e, 'reload', true); if (e.sees) findCover(w, e); return; }
  if (e.coverT > 0) {
    // 엄폐물로 옮긴 뒤 잠깐 숨었다가 다시 나온다.
    if (follow(w, e, ENEMY.combat, true)) { e.coverT -= DT; e.ang = turnTo(e.ang, Math.atan2(e.ty - e.y, e.tx - e.x), 7 * DT); }
    if (e.coverT <= 0 || (e.sees && dist(e.x, e.y, p.x, p.y) < 3)) { e.coverT = 0; e.path = []; e.burst = 0; }
    return;
  }
  if (e.sees) {
    e.ang = turnTo(e.ang, Math.atan2(p.y - e.y, p.x - e.x), 8 * DT);
    e.path = []; e.moving = 0;
    if (e.react > 0) { e.react -= DT; return; }
    e.cd -= DT;
    if (e.cd <= 0 && Math.abs(angDiff(e.ang, Math.atan2(p.y - e.y, p.x - e.x))) < 0.2) {
      shoot(w, e); e.burst++;
      if (e.burst % 3 === 0) e.cd = 0.65 + nextRng(s) * 0.5; else e.cd = 0.13;
      if (e.burst >= 6 + (e.id % 3) * 3) { e.burst = 0; if (nextRng(s) < 0.65 && findCover(w, e)) e.coverT = 0.7 + nextRng(s) * 0.8; }
    }
    return;
  }
  // 놓쳤을 때: 잠깐 겨누고 있다가 마지막으로 본 위치로 간다. 1명은 다른 길로 돌아간다.
  e.burst = 0;
  if (e.lost < 0.9) { e.ang = turnTo(e.ang, Math.atan2(e.ty - e.y, e.tx - e.x), 7 * DT); e.moving = 0; return; }
  if (e.path.length === 0) {
    const direct = findPath(e.x, e.y, e.tx, e.ty);
    if (e.role === 'flank' && direct.length > 14) { go(e, e.tx, e.ty, direct); } else { e.path = direct; e.pathI = 0; }
    if (e.path.length === 0) { beginSearch(w, e); return; }
  }
  if (follow(w, e, ENEMY.combat * 0.85, true) || e.lost > 9) beginSearch(w, e);
}

function beginSearch(w: World, e: Enemy, talk = true): void {
  e.mode = 'search'; e.searchLeft = 13 + nextRng(w.s) * 5; e.path = []; e.timer = 0; e.meter = 0.6; e.radio = 0;
  if (talk) w.speak(e, nextRng(w.s) < 0.5 ? 'search_1' : 'search_2');
}
function beginReturn(w: World, e: Enemy, voice: boolean): void {
  e.mode = 'return'; e.meter = 0; e.heavy = false; e.path = []; e.rush = 0;
  if (voice) w.speak(e, 'give_up');
  go(e, e.route[e.routeI * 3], e.route[e.routeI * 3 + 1]);
}

export function stepEnemy(w: World, e: Enemy): void {
  e.run = false; think(w, e);
  if (!pace(e.gait, e.x, e.y, e.ang, e.run ? STRIDE.run : STRIDE.foe)) return;
  w.footstep(e.gait, e.run ? 0.9 : 0.55);
  if (!w.draw.enemies.includes(e.id)) w.ripple(e.x, e.y, 'step', e.run ? 11 : 7.5);
}
function think(w: World, e: Enemy): void {
  const s = w.s, p = s.player;
  e.speakCd = Math.max(0, e.speakCd - DT); e.flashT = Math.max(0, e.flashT - DT); e.moving = 0;
  if (e.grabbed) { e.sees = false; return; }
  if (e.stagger > 0) { e.stagger -= DT; e.sees = false; return; }
  if (e.blind > 0) {
    e.blind -= DT; e.sees = false; e.ang += Math.sin(s.tick * 0.13 + e.id) * 0.03;
    if (e.blind <= 0) { if (e.mode !== 'combat') investigate(w, e, p.x, p.y, true, 'search_2'); e.react = 0.4; }
    return;
  }
  const rate = sensePlayer(s, e);
  if (e.mode === 'combat') { combat(w, e); return; }
  if (rate > 0) {
    const alerted = e.mode === 'search' || e.mode === 'investigate' ? 1.7 : e.mode === 'suspicious' ? 1.2 : 1;
    e.meter += rate * alerted * DT;
    if (e.meter >= 1) { enterCombat(w, e); return; }
    if (e.meter > 0.3 && e.mode !== 'investigate') {
      if (e.meter > 0.68 && e.mode === 'suspicious' && !e.sentry) investigate(w, e, p.x, p.y, false, 'sus_sight_2');
      else suspect(w, e, p.x, p.y, nextRng(s) < 0.5 ? 'sus_sight_1' : 'sus_sight_2');
    } else if (e.mode === 'investigate' && e.meter > 0.5) { e.tx = p.x; e.ty = p.y; }
  } else e.meter = Math.max(e.mode === 'search' ? 0.35 : 0, e.meter - DT * (e.mode === 'patrol' ? 0.35 : 0.14));
  if ((s.tick + e.id * 7) % 18 === 0) noticeThings(w, e);
  // 몸이 닿으면 바로 돌아본다. 앉은 채 등 뒤에 붙은 플레이어는 알아채지 못한다.
  if (dist(e.x, e.y, p.x, p.y) < 0.62 && s.grace <= 0 && !p.dead && !(p.crouch && Math.abs(angDiff(e.ang, Math.atan2(p.y - e.y, p.x - e.x))) >= 95 * DEG)) { e.meter = Math.min(0.95, e.meter + DT * 2.2); suspect(w, e, p.x, p.y, 'sus_sight_2'); }

  switch (e.mode) {
    case 'patrol': {
      const i = e.routeI * 3;
      if (e.route.length <= 3) {
        if (dist(e.x, e.y, e.route[0], e.route[1]) > 0.5) { if (e.path.length === 0) go(e, e.route[0], e.route[1]); if (follow(w, e, ENEMY.patrol)) e.path = []; }
        else e.ang = turnTo(e.ang, e.homeAng + Math.sin(s.tick * 0.009 + e.id) * 0.75, 1.6 * DT);
      } else if (e.wait > 0) {
        e.wait -= DT;
        e.ang += Math.sin(s.tick * 0.021 + e.id * 2) * 0.011;
        if (e.wait <= 0) { e.routeI = (e.routeI + 1) % (e.route.length / 3); go(e, e.route[e.routeI * 3], e.route[e.routeI * 3 + 1]); }
      } else if (follow(w, e, ENEMY.patrol)) {
        if (dist(e.x, e.y, e.route[i], e.route[i + 1]) > 1.4 && go(e, e.route[i], e.route[i + 1])) break;
        e.wait = Math.max(0.05, e.route[i + 2]);
      }
      e.idleT -= DT;
      if (e.idleT <= 0) { e.idleT = 22 + nextRng(s) * 26; if (w.hear.at(e.x, e.y) < 13) w.speak(e, 'idle_' + (1 + Math.floor(nextRng(s) * 3))); }
      break;
    }
    case 'suspicious':
      e.ang = turnTo(e.ang, Math.atan2(e.ty - e.y, e.tx - e.x), 4 * DT);
      e.timer -= DT;
      if (e.timer <= 0) {
        if (e.meter > 0.42 && !e.sentry && busyCount(w) < ENEMY.maxInvestigators) investigate(w, e, e.tx, e.ty, false, 'sus_sound_2');
        else if (rate <= 0) beginReturn(w, e, nextRng(s) < 0.5);
      }
      break;
    case 'investigate':
      if (e.delay > 0) { e.delay -= DT; e.ang = turnTo(e.ang, Math.atan2(e.ty - e.y, e.tx - e.x), 4 * DT); break; }
      if (e.rush > 0) e.rush -= DT;
      if (follow(w, e, e.rush > 0 ? ENEMY.combat : ENEMY.investigate, e.rush > 0)) {
        e.timer += DT;
        e.ang += Math.sin(e.timer * 2.1) * 0.035;
        if (e.timer > 2.6) { if (e.heavy) beginSearch(w, e); else beginReturn(w, e, true); }
      }
      break;
    case 'search':
      e.searchLeft -= DT;
      if (e.searchLeft <= 0) { beginReturn(w, e, true); break; }
      if (e.path.length === 0) {
        e.timer += DT; e.ang += Math.sin(e.timer * 2.4 + e.id) * 0.04;
        if (e.timer > 1.3) {
          e.timer = 0;
          const n = nearestWalk(clamp(e.tx + bell(s) * 7, 1, W - 2), clamp(e.ty + bell(s) * 7, 1, H - 2));
          if (n >= 0 && go(e, (n % W) + 0.5, ((n / W) | 0) + 0.5) && pathLength(e.path) > 14) e.path = [];
          if (nextRng(s) < 0.2) w.speak(e, nextRng(s) < 0.5 ? 'search_1' : 'search_2');
        }
      } else if (follow(w, e, ENEMY.investigate)) e.path = [];
      break;
    case 'return':
      if (follow(w, e, ENEMY.patrol * 1.15)) { e.mode = 'patrol'; e.path = []; e.wait = 0.6; if (e.sentry) e.ang = turnTo(e.ang, e.homeAng, 3); }
      break;
    case 'repair':
      if (s.power) { beginReturn(w, e, false); break; }
      if (e.path.length === 0) go(e, breaker.x - 1, breaker.y);
      if (follow(w, e, ENEMY.investigate * 0.9)) {
        e.ang = turnTo(e.ang, 0, 6 * DT); e.timer += DT;
        if (e.timer > 2) { w.setPower(true); beginReturn(w, e, false); }
      }
      break;
  }
}
