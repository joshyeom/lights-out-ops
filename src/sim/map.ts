import type { MapDef } from './maps/def';
import { port } from './maps/port';
import { training } from './maps/training';
import { villa } from './maps/villa';
import type { CamDef, DoorDef, Floor, LampDef, PropDef, RoomSpot, Spawn, WindowDef, Zone } from './types';

/** 임무마다 지도를 갈아 끼운다. 배열과 객체는 그대로 두고 내용만 바꾸므로 다른 모듈이 참조를 계속 쓸 수 있다. */
export const W = 56, HMAX = 44;
export let H = 40;
/** 격자 값: 0 통로, 1 벽, 2 문, 3 유리창, 4 물, 5 개구멍(앉아야 통과) */
export const grid = new Uint8Array(W * HMAX);
export const floorAt: Floor[] = new Array<Floor>(W * HMAX).fill('concrete');
export const zoneOf = new Int8Array(W * HMAX);
export const windowIndex = new Int8Array(W * HMAX);
export const zones: Zone[] = [], doors: DoorDef[] = [], windows: WindowDef[] = [], props: PropDef[] = [], lamps: LampDef[] = [], spawns: Spawn[] = [], cams: CamDef[] = [], rooms: RoomSpot[] = [];
const roofs: [number, number, number, number][] = [];
export const start = { x: 0, y: 0, ang: 0 }, bomb = { x: -99, y: -99 }, breaker = { x: 0, y: 0 }, hole = { x: -99, y: -99 }, camConsole = { x: -99, y: -99 };
export const exitZone = { x0: 0, y0: 0, x1: 0, y1: 0 };
export const mission: { id: 0 | 1 | 2 | 3; rain: boolean } = { id: 0, rain: false };
const DEFS: Record<1 | 2 | 3, MapDef> = { 1: port, 2: villa, 3: training };

const hooks: (() => void)[] = [];
/** 지도가 바뀔 때마다 다시 계산할 표를 등록한다. 등록할 때도 한 번 실행한다. */
export function onMap(f: () => void): void { hooks.push(f); f(); }
function put<T>(to: T[], from: T[]): void { to.length = 0; to.push(...from); }

export function loadMap(id: 1 | 2 | 3): void {
  if (mission.id === id) return;
  const m = DEFS[id];
  mission.id = id; mission.rain = m.rain; H = m.h;
  grid.fill(1); floorAt.fill('concrete'); zoneOf.fill(-1); windowIndex.fill(-1);
  const fill = (x0: number, y0: number, x1: number, y1: number, v: number, floor?: Floor): void => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { grid[y * W + x] = v; if (floor) floorAt[y * W + x] = floor; }
  };
  for (const f of m.under) fill(...f);
  m.zones.forEach((z, i) => {
    fill(z.x0, z.y0, z.x1, z.y1, 0, z.floor);
    for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) zoneOf[y * W + x] = i;
  });
  for (const f of m.over) fill(...f);
  for (const d of m.doors) fill(d.x, d.y, d.dir === 'h' ? d.x + d.len - 1 : d.x, d.dir === 'v' ? d.y + d.len - 1 : d.y, 2);
  for (const f of m.after) fill(...f);
  m.windows.forEach((w, i) => { grid[w.y * W + w.x] = 3; windowIndex[w.y * W + w.x] = i; });
  put(zones, m.zones); put(doors, m.doors); put(windows, m.windows); put(props, m.props); put(lamps, m.lamps); put(spawns, m.spawns); put(cams, m.cams); put(rooms, m.rooms); put(roofs, m.roofs);
  const off = { x: -99, y: -99 };
  Object.assign(start, m.start); Object.assign(bomb, m.bomb ?? off); Object.assign(breaker, m.breaker); Object.assign(hole, m.hole ?? off); Object.assign(camConsole, m.console ?? off); Object.assign(exitZone, m.exitZone);
  for (const f of hooks) f();
}
loadMap(1);

/** 표시등과 수중등은 전원 차단과 총격에 꺼지지 않는다. */
export function lampFixed(i: number): boolean { return lamps[i].fixture === 'beacon' || lamps[i].fixture === 'pool'; }
export function roofRects(): readonly [number, number, number, number][] { return roofs; }
export function cell(x: number, y: number): number {
  const cx = x | 0, cy = y | 0;
  return x < 0 || y < 0 || cx >= W || cy >= H ? 1 : grid[cy * W + cx];
}
export function zoneAt(x: number, y: number): Zone | null {
  const cx = x | 0, cy = y | 0;
  if (x < 0 || y < 0 || cx >= W || cy >= H) return null;
  const z = zoneOf[cy * W + cx];
  return z < 0 ? null : zones[z];
}
/** 벽과 문 칸은 지붕 범위로 실내 여부를 정한다. */
export function indoorAt(x: number, y: number): boolean {
  const z = zoneAt(x, y);
  if (z) return z.indoor;
  for (const r of roofs) if (x >= r[0] && x < r[2] && y >= r[1] && y < r[3]) return true;
  return false;
}
/** 문의 가운데 */
export function doorMid(i: number): { x: number; y: number } { const d = doors[i]; return { x: d.x + (d.dir === 'h' ? d.len / 2 : 0.5), y: d.y + (d.dir === 'v' ? d.len / 2 : 0.5) }; }
