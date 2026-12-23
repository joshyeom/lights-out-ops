import { investigate } from './ai';
import { CAM, DT } from './config';
import { los, smokeBetween } from './geom';
import { cams } from './map';
import { angDiff, dist } from './math';
import type { CamState } from './types';
import type { World } from './world';

export function newCams(): CamState[] { return cams.map(c => ({ ang: c.ang, meter: 0, sees: false, broken: false, noticed: false, cd: 0 })); }

/** 카메라는 좌우로 돌며 살피고, 2초 동안 잡히면 가까운 적 2명을 그 자리로 보낸다. */
export function stepCams(w: World): void {
  const s = w.s, p = s.player;
  if (s.camNoticeT > 0) { s.camNoticeT -= DT; if (s.camNoticeT <= 0) sendGuard(w); }
  for (let i = 0; i < cams.length; i++) {
    const c = s.cams[i], d = cams[i];
    c.sees = false; c.cd = Math.max(0, c.cd - DT);
    if (c.broken || s.camsOff) { c.meter = 0; continue; }
    // 잡은 동안에는 그쪽을 계속 비춘다.
    const r = dist(d.x, d.y, p.x, p.y), a = Math.atan2(p.y - d.y, p.x - d.x);
    if (!p.dead && s.grace <= 0 && r < CAM.range && Math.abs(angDiff(c.ang, a)) < CAM.half && los(d.x, d.y, p.x, p.y, p.crouch) && !smokeBetween(d.x, d.y, p.x, p.y)) c.sees = true;
    if (c.sees) c.meter = Math.min(1, c.meter + DT / CAM.time);
    else { c.meter = Math.max(0, c.meter - DT / 1.6); c.ang = d.ang + Math.sin(s.tick * DT * CAM.turn + i * 1.7) * d.sweep; }
    if (c.meter < 1 || c.cd > 0) continue;
    c.cd = 9; c.meter = 0.4;
    w.sfx('camera_detect', d.x, d.y); w.ev.push({ t: 'cam', i, kind: 'alert' }); w.hq('hq2_camera');
    const list = s.enemies.filter(e => !e.dead && !e.sentry && e.mode !== 'combat' && e.mode !== 'investigate').sort((x, y) => dist(x.x, x.y, p.x, p.y) - dist(y.x, y.y, p.x, p.y));
    for (let k = 0; k < 2 && k < list.length; k++) { list[k].meter = Math.max(list[k].meter, 0.45); investigate(w, list[k], p.x, p.y, true, 'search_1', 0.3 + k * 0.7); }
  }
}
export function breakCam(w: World, i: number): void {
  const c = w.s.cams[i], d = cams[i];
  c.broken = true; w.sfx('camera_break', d.x, d.y); w.ev.push({ t: 'cam', i, kind: 'break' }); w.noise(d.x, d.y, 5, 'small');
}
export function camsOff(w: World): void { w.s.camsOff = true; w.s.camNoticeT = 7; w.ev.push({ t: 'cam', i: -1, kind: 'off' }); w.hq('hq2_camera_off'); }
/** 화면이 모두 꺼진 것을 알아챈 적 1명이 보안실을 확인하러 간다. */
function sendGuard(w: World): void {
  const s = w.s, c = w.consoleAt();
  let best = 26, e = null;
  for (const o of s.enemies) { if (o.dead || o.sentry || o.mode !== 'patrol') continue; const d = dist(o.x, o.y, c.x, c.y); if (d < best && d > 3) { best = d; e = o; } }
  if (e) investigate(w, e, c.x + 1.2, c.y, false, 'camera_out');
}
