import { DETECT, ENEMY } from './config';
import { los, smokeBetween } from './geom';
import { DEG, angDiff, clamp } from './math';
import type { Enemy, State } from './types';

/**
 * 적이 플레이어를 알아채는 속도(초당 수치). 1이 되면 발각이다.
 * 내 화면에 무엇을 그리는지는 vision.ts가 정하고, 여기서는 적의 눈만 다룬다.
 */
export function detectRate(distance: number, offAxis: number, light: number, crouch: boolean, speed: number, run = false): number {
  if (distance > ENEMY.range || offAxis > ENEMY.half) return 0;
  const byDist = 1 / (0.28 + Math.pow(distance / 12, 1.4) * 2.1);
  // 밝기 0.27 이하는 0.34배 이하가 되어 밝은 곳보다 2.5배 이상 늦게 발각된다.
  const l = clamp((light - 0.05) / 0.6, 0, 1);
  const byLight = 0.1 + 0.9 * l * l * (3 - 2 * l);
  const byAngle = offAxis > 30 * DEG ? 0.55 : 1;
  const byPose = crouch ? 0.6 : 1;
  const byMove = speed < 0.2 ? 0.7 : run ? 1.35 : 1;
  return DETECT * byDist * byLight * byAngle * byPose * byMove;
}

/** 적의 시야각, 거리, 가림을 확인한다. */
export function enemySeesPoint(e: Enemy, x: number, y: number, low: boolean, range = ENEMY.range): boolean {
  const dx = x - e.x, dy = y - e.y, d = Math.sqrt(dx * dx + dy * dy);
  if (d > range) return false;
  if (d > 0.05 && Math.abs(angDiff(e.ang, Math.atan2(dy, dx))) > ENEMY.half) return false;
  return los(e.x, e.y, x, y, low) && !smokeBetween(e.x, e.y, x, y);
}
export function sensePlayer(s: State, e: Enemy): number {
  const p = s.player;
  if (e.blind > 0 || p.dead || s.grace > 0) { e.sees = false; return 0; }
  e.sees = enemySeesPoint(e, p.x, p.y, p.crouch);
  if (!e.sees) return 0;
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.sqrt(dx * dx + dy * dy);
  const light = p.flashT > 0 ? 1 : p.light;
  return detectRate(d, Math.abs(angDiff(e.ang, Math.atan2(dy, dx))), light, p.crouch, p.speed, p.run);
}
