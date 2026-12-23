import type { CamDef, DoorDef, Floor, LampDef, PropDef, RoomSpot, Spawn, WindowDef, Zone } from '../types';

export type Fill = [x0: number, y0: number, x1: number, y1: number, v: number, floor?: Floor];
/** 임무 하나의 지도 자료 */
export interface MapDef {
  h: number; rain: boolean; zones: Zone[];
  /** 구역 앞과 뒤, 문 뒤에 차례로 칠하는 칸 */
  under: Fill[]; over: Fill[]; after: Fill[];
  doors: DoorDef[]; windows: WindowDef[]; hole: { x: number; y: number } | null; props: PropDef[]; lamps: LampDef[];
  /** 지붕이 있는 범위 [x0, y0, x1, y1] */
  roofs: [number, number, number, number][];
  start: { x: number; y: number; ang: number }; bomb: { x: number; y: number } | null; breaker: { x: number; y: number };
  exitZone: { x0: number; y0: number; x1: number; y1: number }; spawns: Spawn[];
  cams: CamDef[]; console: { x: number; y: number } | null; rooms: RoomSpot[];
}
