import type { DoorDef, LampDef, PropDef, PropKind, Spawn, Zone } from '../types';
import type { MapDef } from './def';

/** 튜토리얼: 훈련장. 사격장은 S26 가로 화면에 한 번에 들어오는 크기다. 사격장, 모의 건물, 어두운 복도, 투척장, 출구 순서로 이어진다. */
const zones: Zone[] = [
  { id: 'range', name: '사격장', x0: 1, y0: 1, x1: 22, y1: 9, floor: 'concrete', indoor: true },
  { id: 'mock', name: '모의 건물', x0: 24, y0: 1, x1: 37, y1: 9, floor: 'wood', indoor: true },
  { id: 'dark', name: '어두운 복도', x0: 39, y0: 6, x1: 43, y1: 18, floor: 'metal', indoor: true },
  { id: 'blast', name: '투척장', x0: 24, y0: 12, x1: 37, y1: 18, floor: 'concrete', indoor: true },
  { id: 'out', name: '출구', x0: 14, y0: 12, x1: 22, y1: 18, floor: 'tile', indoor: true },
];
/** 단계를 끝내면 차례로 열리는 문. 잠긴 동안에는 플레이어가 열 수 없다. */
const doors: DoorDef[] = [
  { x: 23, y: 4, len: 2, dir: 'v', locked: true }, // 0 사격장과 모의 건물
  { x: 38, y: 7, len: 2, dir: 'v', locked: true }, // 1 모의 건물과 어두운 복도
  { x: 38, y: 15, len: 2, dir: 'v', locked: true }, // 2 어두운 복도와 투척장
  { x: 23, y: 14, len: 2, dir: 'v', locked: true }, // 3 투척장과 출구
];

const props: PropDef[] = [];
function p(type: string, x: number, y: number, w: number, h: number, kind: PropKind, rot = 0): void { props.push({ type, x, y, w, h, kind, rot }); }

// 사격장
p('locker', 1.2, 1.05, 1.8, 0.6, 'tall');
p('weaponRack', 3.4, 1.05, 1.6, 0.6, 'tall');
p('deskMonitor', 5.6, 1.05, 2.4, 0.95, 'low');
p('bench', 2.2, 9.35, 1.8, 0.55, 'low');
p('extinguisher', 8.4, 9.4, 0.5, 0.5, 'low');
p('boxes', 10.1, 1.1, 1.3, 0.8, 'low');
p('crateBig', 10.1, 8.5, 1.5, 1.4, 'tall');
p('sandbag', 13.2, 9.2, 1.5, 0.7, 'low');
p('tires', 16.2, 1.2, 1.1, 1.1, 'low');
p('crate', 16.1, 8.9, 1, 1, 'tall');
p('pallet', 18.6, 8.6, 1.3, 1.3, 'low');

// 모의 건물
p('desk', 25.6, 1.3, 2, 1, 'low');
p('bookshelf', 30.4, 1.05, 1.8, 0.6, 'tall');
p('cabinet', 35.6, 1.05, 1.6, 0.65, 'tall');
p('crate', 27.2, 7.7, 1, 1, 'low');
p('sofa', 30.2, 7.6, 1, 2.2, 'low');
p('tableSmall', 34.6, 8.2, 1.2, 1.2, 'low');
p('plant', 24.2, 9, 0.8, 0.8, 'low');

// 어두운 복도
p('drumBlue', 43.1, 6.2, 0.8, 0.8, 'low');
p('pipes', 39.2, 9.15, 2.6, 0.7, 'low');
p('boxes', 42.7, 12.15, 1.3, 0.8, 'low');
p('crate', 42.9, 14.1, 1, 1, 'tall');
p('drumRed', 39.2, 18.1, 0.8, 0.8, 'low');

// 투척장
p('sandbag', 34.2, 13.2, 1.5, 0.7, 'low');
p('sandbag', 34.2, 17.6, 1.5, 0.7, 'low');
p('barrier', 29.4, 12.3, 2.6, 0.55, 'low');
p('crateBig', 24.2, 17.4, 1.5, 1.4, 'tall');
p('drumRed', 24.3, 12.2, 0.8, 0.8, 'low');

// 출구
p('vending', 20.4, 12.05, 1.1, 0.8, 'tall');
p('bench', 18.2, 18.35, 1.8, 0.55, 'low');
p('trolley', 14.3, 12.2, 1.2, 0.7, 'low');

/** 0부터 5까지가 사격장의 전등이다. */
const lamps: LampDef[] = [
  { x: 6.5, y: 4, r: 6.5, color: '#ffe9c2', power: 1, indoor: true, fixture: 'ceil' },
  { x: 12.4, y: 3, r: 6.5, color: '#ffd9a0', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 12.4, y: 7.4, r: 6, color: '#ffe9c2', power: 0.9, indoor: true, fixture: 'ceil' },
  { x: 19, y: 2.8, r: 6, color: '#d9f2ff', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 19, y: 7.4, r: 6, color: '#d9f2ff', power: 0.9, indoor: true, fixture: 'ceil' },
  { x: 1.4, y: 7.4, r: 4.6, color: '#ffb866', power: 0.75, indoor: true, fixture: 'wall' },
  { x: 27.6, y: 5, r: 6, color: '#ffc27a', power: 0.75, indoor: true, fixture: 'ceil' },
  { x: 34, y: 3.4, r: 6, color: '#ffd9a0', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 34.4, y: 15.4, r: 6, color: '#ffe9c2', power: 0.85, indoor: true, fixture: 'ceil' },
  { x: 27.6, y: 14, r: 6.5, color: '#ffb04a', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 17.6, y: 15, r: 7, color: '#b9f27c', power: 1, indoor: true, fixture: 'ceil' },
];

/** 0부터 2까지는 소개 장면에만 나오고, 3은 암살 단계, 4는 섬광탄 단계에 나온다. */
const spawns: Spawn[] = [
  { who: 'a', sentry: false, ang: 0, area: 'range', route: [11.4, 2.5, 0.5, 14, 2.5, 0.3, 14, 7.6, 0.5, 11.4, 7.6, 0.3] },
  { who: 'b', sentry: false, ang: 1.57, area: 'range', route: [21.4, 2.4, 0.4, 21.4, 7.6, 0.4, 17.6, 7.6, 0.4, 17.6, 2.6, 0.4] },
  { who: 'c', sentry: false, ang: 0, area: 'range', route: [2.4, 8.4, 0.4, 7.4, 8.4, 0.4] },
  { who: 'b', sentry: true, ang: 0, area: 'mock', route: [32.6, 5, 99] },
  { who: 'c', sentry: true, ang: Math.PI, area: 'blast', route: [28.6, 15.6, 99] },
];

export const training: MapDef = {
  h: 20, rain: false, zones, doors, windows: [], props, lamps, spawns, hole: null, roofs: [[0, 0, 56, 20]],
  under: [],
  // 사격장의 칸막이와 사선 바닥, 모의 건물의 칸막이, 어두운 복도의 꺾인 벽
  over: [[10, 4, 22, 6, 0, 'metal'], [9, 1, 9, 2, 1], [9, 8, 9, 9, 1], [15, 1, 15, 3, 1], [15, 7, 15, 9, 1], [29, 1, 29, 2, 1], [29, 8, 29, 9, 1], [39, 10, 41, 10, 1], [41, 13, 43, 13, 1]],
  after: [],
  start: { x: 3, y: 5, ang: 0 }, bomb: null, breaker: { x: -99, y: -99 }, exitZone: { x0: 15.2, y0: 13.4, x1: 18.6, y1: 17.2 },
  cams: [], console: null, rooms: [],
};
