import { DT, PLAYER, STRIDE } from './config';
import { doorCell } from './ai';
import { newGait, pace } from './gait';
import { collide, los, moved } from './geom';
import { H, W, doorMid, exitZone, rooms } from './map';
import { dist, turnTo } from './math';
import { findPath, nearestWalk, pathLength, walkable } from './path';
import type { Enemy, Vip } from './types';
import type { World } from './world';

export function newVip(room: number): Vip {
  const r = rooms[room];
  return { x: r.x, y: r.y, ang: r.ang, hp: 100, mode: 'bound', room, crouch: true, scared: 0, speakCd: 0, invuln: 0, path: [], pathI: 0, repath: 0, stuck: 0, moving: 0, run: false, gait: newGait(r.x, r.y), safe: false, hx: 0, hy: 0, hideT: 0, cover: false };
}

/**
 * 총성이 난 뒤 3초 동안 피할 위치를 hx, hy에 정한다. 교전 중인 적에게서 가려진 가까운 곳을 먼저 고르고,
 * 없으면 가장 가까운 적의 반대편, 플레이어 바로 뒤에 붙는다. 피할 필요가 없으면 false다.
 */
function takeCover(w: World, v: Vip): boolean {
  const s = w.s, p = s.player;
  if (v.scared <= 0 || dist(v.x, v.y, p.x, p.y) > 4) { v.hideT = 0; return false; }
  const foes: Enemy[] = [];
  for (const e of s.enemies) if (!e.dead && e.mode === 'combat' && e.blind <= 0 && dist(e.x, e.y, v.x, v.y) < 18) foes.push(e);
  if (foes.length === 0) { v.hideT = 0; return false; }
  const hidden = (x: number, y: number): boolean => foes.every(e => !los(e.x, e.y, x, y, false));
  v.hideT -= DT;
  if (v.hideT <= 0) {
    v.hideT = 0.4; v.cover = false;
    if (hidden(v.x, v.y)) { v.cover = true; v.hx = v.x; v.hy = v.y; }
    else {
      const near: { x: number; y: number; c: number }[] = [], ix = Math.floor(v.x), iy = Math.floor(v.y);
      for (let cy = Math.max(1, iy - 4); cy <= Math.min(H - 2, iy + 4); cy++) for (let cx = Math.max(1, ix - 4); cx <= Math.min(W - 2, ix + 4); cx++) {
        const x = cx + 0.5, y = cy + 0.5;
        if (dist(x, y, p.x, p.y) > 3 || nearestWalk(x, y) !== cy * W + cx || !hidden(x, y)) continue;
        near.push({ x, y, c: dist(x, y, v.x, v.y) + dist(x, y, p.x, p.y) * 0.3 });
      }
      near.sort((a, b) => a.c - b.c);
      for (const q of near.slice(0, 5)) if (pathLength(findPath(v.x, v.y, q.x, q.y)) < 5 || walkable(v.x, v.y, q.x, q.y)) { v.cover = true; v.hx = q.x; v.hy = q.y; break; }
    }
  }
  if (v.cover) return true;
  if (v.mode === 'wait') return false;
  let e = foes[0];
  for (const o of foes) if (dist(o.x, o.y, p.x, p.y) < dist(e.x, e.y, p.x, p.y)) e = o;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  collide(s, p.x + Math.cos(a) * 0.8, p.y + Math.sin(a) * 0.8, 0.27, false);
  v.hx = moved.x; v.hy = moved.y;
  return true;
}

/** 기술자를 움직인다. 플레이어를 1.3칸 뒤에서 따라오고, 멀어지면 길을 찾아 뛰어온다. */
export function stepVip(w: World, v: Vip): void {
  v.run = false; walkVip(w, v);
  if (pace(v.gait, v.x, v.y, v.ang, v.run ? STRIDE.run : v.crouch ? STRIDE.crouch : STRIDE.walk)) w.footstep(v.gait, v.crouch ? 0.1 : v.run ? 0.6 : 0.3);
}
function walkVip(w: World, v: Vip): void {
  const s = w.s, p = s.player;
  v.speakCd = Math.max(0, v.speakCd - DT); v.scared = Math.max(0, v.scared - DT); v.invuln = Math.max(0, v.invuln - DT); v.moving = 0;
  if (v.mode === 'bound') return;
  v.crouch = v.mode === 'wait' || p.crouch || v.scared > 0;
  const hide = takeCover(w, v), gx = hide ? v.hx : p.x, gy = hide ? v.hy : p.y;
  const near = dist(v.x, v.y, p.x, p.y), d = hide ? dist(v.x, v.y, gx, gy) : near, clear = d < 6 && walkable(v.x, v.y, gx, gy) && los(v.x, v.y, gx, gy, true);
  // 플레이어와 겹치면 옆으로 비켜 선다. 문과 좁은 길에서 길을 막지 않기 위해 플레이어를 밀지 않는다.
  if (near < 0.55) { const a = near > 0.02 ? Math.atan2(v.y - p.y, v.x - p.x) : p.ang + Math.PI; collide(s, v.x + Math.cos(a) * 1.15 * DT, v.y + Math.sin(a) * 1.15 * DT, 0.26, false); v.x = moved.x; v.y = moved.y; }
  if (v.mode === 'wait' && !hide) { v.path = []; v.ang = turnTo(v.ang, Math.atan2(p.y - v.y, p.x - v.x), 3 * DT); return; }
  if (d < (hide ? 0.15 : clear ? 1.3 : 0.8)) { v.path = []; v.stuck = 0; return; }

  let tx = gx, ty = gy;
  if (clear) v.path = [];
  else {
    v.repath -= DT;
    const n = v.path.length;
    if (v.repath <= 0 || n === 0 || dist(v.path[n - 2], v.path[n - 1], gx, gy) > (hide ? 0.8 : 2.5)) { v.path = findPath(v.x, v.y, gx, gy); v.pathI = 0; v.repath = 0.8; }
    if (v.path.length === 0) return;
    while (v.pathI * 2 + 2 < v.path.length && walkable(v.x, v.y, v.path[v.pathI * 2 + 2], v.path[v.pathI * 2 + 3])) v.pathI++;
    tx = v.path[v.pathI * 2]; ty = v.path[v.pathI * 2 + 1];
    if (dist(v.x, v.y, tx, ty) < 0.13) { if (v.pathI * 2 + 2 < v.path.length) v.pathI++; else v.path = []; return; }
  }
  const a = Math.atan2(ty - v.y, tx - v.x);
  // 닫힌 문은 직접 연다. 잠긴 문 앞에서는 기다린다.
  const di = Math.max(doorCell[Math.floor(v.y + Math.sin(a) * 0.9) * W + Math.floor(v.x + Math.cos(a) * 0.9)], doorCell[Math.floor(ty) * W + Math.floor(tx)] >= 0 && dist(v.x, v.y, tx, ty) < 1.3 ? doorCell[Math.floor(ty) * W + Math.floor(tx)] : -1);
  if (di >= 0) {
    const q = s.doors[di], m = doorMid(di);
    if (q.open < 0.85 && dist(v.x, v.y, m.x, m.y) < 1.7) { if (q.target < 0.5 && !q.locked) w.useDoor(di, true, 2.4, true, true); v.ang = turnTo(v.ang, a, 7 * DT); return; }
  }
  const low = v.crouch && d <= 4.5, sp = hide ? PLAYER.walk * 1.2 : low ? PLAYER.crouch * 1.05 : d > 2.6 || p.run ? PLAYER.run * 0.97 : PLAYER.walk * 1.05;
  v.run = hide || (!low && (d > 2.6 || p.run));
  const ox = v.x, oy = v.y;
  collide(s, v.x + Math.cos(a) * sp * DT, v.y + Math.sin(a) * sp * DT, 0.27, false);
  v.x = moved.x; v.y = moved.y; v.ang = turnTo(v.ang, a, 9 * DT);
  const went = dist(ox, oy, v.x, v.y);
  v.moving = went / DT;
  // 모서리에 끼면 가장 가까운 통로의 가운데로 옮겨 가며 길을 다시 찾는다.
  if (went < sp * DT * 0.2) { v.stuck += DT; if (v.stuck > 0.6) { v.path = []; v.repath = 0; const cx = Math.floor(v.x) + 0.5, cy = Math.floor(v.y) + 0.5; v.x += (cx - v.x) * 0.12; v.y += (cy - v.y) * 0.12; } } else v.stuck = 0;
}

/** 총소리에 놀라면 몸을 낮추고 소리친다. 3초 동안 stepVip이 피할 곳을 찾는다. */
export function scareVip(w: World, v: Vip): void {
  if (v.mode === 'bound') return;
  v.scared = 3;
  if (v.speakCd <= 0 && w.s.engaged) { v.speakCd = 14; w.eng('eng_scared'); }
}
export function vipAtExit(v: Vip): boolean { return v.x > exitZone.x0 - 1.5 && v.x < exitZone.x1 + 1 && v.y > exitZone.y0 - 1 && v.y < exitZone.y1 + 1; }
