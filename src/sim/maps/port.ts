import type { DoorDef, LampDef, PropDef, PropKind, Spawn, WindowDef, Zone } from '../types';
import type { MapDef } from './def';

/** 임무 1: 항만 창고 */
const zones: Zone[] = [
  { id: 'yard', name: '하역장', x0: 1, y0: 1, x1: 16, y1: 30, floor: 'asphalt', indoor: false },
  { id: 'alley', name: '북쪽 골목', x0: 17, y0: 1, x1: 54, y1: 4, floor: 'dirt', indoor: false },
  { id: 'hall', name: '창고 홀', x0: 18, y0: 6, x1: 34, y1: 17, floor: 'concrete', indoor: true },
  { id: 'corridor', name: '복도', x0: 18, y0: 19, x1: 53, y1: 21, floor: 'tile', indoor: true },
  { id: 'office', name: '사무실', x0: 36, y0: 6, x1: 45, y1: 11, floor: 'wood', indoor: true },
  { id: 'toilet', name: '화장실', x0: 36, y0: 13, x1: 40, y1: 17, floor: 'tile', indoor: true },
  { id: 'side', name: '연결 통로', x0: 42, y0: 13, x1: 45, y1: 17, floor: 'concrete', indoor: true },
  { id: 'lounge', name: '휴게실', x0: 47, y0: 6, x1: 53, y1: 11, floor: 'carpet', indoor: true },
  { id: 'material', name: '자재실', x0: 47, y0: 13, x1: 53, y1: 17, floor: 'concrete', indoor: true },
  { id: 'guard', name: '경비실', x0: 18, y0: 23, x1: 24, y1: 26, floor: 'wood', indoor: true },
  { id: 'crawl', name: '배관 통로', x0: 18, y0: 28, x1: 24, y1: 30, floor: 'dirt', indoor: true },
  { id: 'storage', name: '보관실', x0: 26, y0: 23, x1: 34, y1: 30, floor: 'concrete', indoor: true },
  { id: 'comms', name: '통신실', x0: 36, y0: 23, x1: 44, y1: 30, floor: 'metal', indoor: true },
  { id: 'generator', name: '발전기실', x0: 46, y0: 23, x1: 53, y1: 30, floor: 'metal', indoor: true },
  { id: 'pier', name: '남쪽 부두', x0: 1, y0: 32, x1: 54, y1: 36, floor: 'plank', indoor: false },
];

const doors: DoorDef[] = [
  { x: 17, y: 11, len: 2, dir: 'v' }, // 0 정문
  { x: 26, y: 18, len: 2, dir: 'h' }, // 1 홀과 복도
  { x: 35, y: 9, len: 1, dir: 'v' }, // 2 홀과 사무실
  { x: 35, y: 15, len: 1, dir: 'v' }, // 3 홀과 화장실
  { x: 43, y: 12, len: 1, dir: 'h' }, // 4 사무실과 연결 통로
  { x: 46, y: 9, len: 1, dir: 'v' }, // 5 사무실과 휴게실
  { x: 41, y: 15, len: 1, dir: 'v' }, // 6 화장실과 연결 통로
  { x: 43, y: 18, len: 1, dir: 'h' }, // 7 연결 통로와 복도
  { x: 50, y: 12, len: 1, dir: 'h' }, // 8 휴게실과 자재실
  { x: 50, y: 18, len: 1, dir: 'h' }, // 9 자재실과 복도
  { x: 21, y: 22, len: 1, dir: 'h' }, // 10 경비실과 복도
  { x: 30, y: 22, len: 1, dir: 'h' }, // 11 보관실과 복도
  { x: 40, y: 22, len: 1, dir: 'h' }, // 12 통신실과 복도
  { x: 50, y: 22, len: 1, dir: 'h' }, // 13 발전기실과 복도
  { x: 45, y: 27, len: 1, dir: 'v' }, // 14 통신실과 발전기실
  { x: 30, y: 31, len: 1, dir: 'h' }, // 15 보관실과 부두
  { x: 49, y: 31, len: 1, dir: 'h' }, // 16 발전기실과 부두
];

const windows: WindowDef[] = [
  { x: 39, y: 5, dir: 'h', broken: true },
  { x: 42, y: 5, dir: 'h', broken: false },
  { x: 43, y: 5, dir: 'h', broken: false },
  { x: 17, y: 24, dir: 'v', broken: false },
  { x: 17, y: 25, dir: 'v', broken: false },
  { x: 38, y: 22, dir: 'h', broken: false },
  { x: 42, y: 22, dir: 'h', broken: false },
  { x: 41, y: 31, dir: 'h', broken: false },
  { x: 30, y: 5, dir: 'h', broken: false },
];

const props: PropDef[] = [];
function p(type: string, x: number, y: number, w: number, h: number, kind: PropKind, rot = 0): void { props.push({ type, x, y, w, h, kind, rot }); }

// 하역장
p('containerRed', 5, 1.1, 6, 2.2, 'tall');
p('containerBlue', 4, 5, 6, 2.2, 'tall');
p('containerGreenV', 1.1, 8, 2.2, 6, 'tall');
p('truck', 5.6, 10, 5.8, 2.2, 'tall');
p('crateBig', 12.2, 5.4, 1.5, 1.5, 'tall');
p('crate', 13.8, 5.9, 1, 1, 'tall');
p('barrier', 11.1, 15, 2.6, 0.55, 'low');
p('barrier', 13.1, 16.6, 2.6, 0.55, 'low');
p('forklift', 5.2, 14.2, 2, 1.3, 'low');
p('drumRed', 4.3, 17.2, 0.8, 0.8, 'low');
p('drumBlue', 5.15, 17.4, 0.8, 0.8, 'low');
p('drumBlue', 4.7, 18, 0.8, 0.8, 'low');
p('containerOrangeV', 10.2, 18.9, 2.2, 6, 'tall');
p('containerYellow', 4, 22.4, 6, 2.2, 'tall');
p('pallet', 1.3, 18.2, 1.4, 1.4, 'low');
p('tires', 14.9, 19.4, 1.1, 1.1, 'low');
p('tires', 15.4, 20.6, 1, 1, 'low');
p('crateBig', 14.2, 26.6, 1.6, 1.4, 'tall');
p('scrap', 10.2, 28.6, 2.2, 1.4, 'low');
p('crate', 6.2, 26.2, 1, 1, 'tall');
p('crate', 7.3, 26.4, 1, 1, 'tall');
p('drumRed', 2.2, 29.1, 0.8, 0.8, 'low');
p('cableReel', 12.9, 22.2, 1.3, 1.3, 'low');
p('boothBarrier', 14.6, 7.6, 1.6, 0.5, 'low');
p('sandbag', 13.6, 9.6, 1.5, 0.7, 'low');
p('pallet', 1.2, 5.4, 1.3, 1.3, 'low');

// 북쪽 골목
p('dumpster', 21.5, 1.1, 1.8, 1.1, 'tall');
p('trash', 23.6, 1.3, 0.8, 0.8, 'low');
p('acUnit', 28, 3.9, 1.6, 1, 'low');
p('crate', 32.4, 1.2, 1, 1, 'tall');
p('pallet', 33.6, 1.2, 1.3, 1.2, 'low');
p('pipes', 44.8, 1.1, 3.6, 0.9, 'low');
p('dumpster', 36, 1.1, 1.8, 1.1, 'tall');
p('acUnit', 45.4, 3.9, 1.6, 1, 'low');
p('crateBig', 51.5, 2, 1.6, 1.5, 'tall');
p('drumBlue', 25.2, 1.3, 0.8, 0.8, 'low');

// 창고 홀
p('shelf', 20, 7.6, 5, 1, 'tall');
p('shelf', 27.2, 7.6, 5, 1, 'tall');
p('shelf', 20, 14.4, 5, 1, 'tall');
p('shelf', 28.6, 14.4, 4.4, 1, 'tall');
p('crateBig', 25.6, 10, 1.4, 1, 'low');
p('crate', 20.2, 9.6, 1, 1, 'low');
p('crate', 21.3, 9.8, 1, 1, 'low');
p('forklift', 30.2, 9.4, 2, 1.3, 'low');
p('boxes', 21.2, 16.7, 1.6, 1, 'low');
p('boxes', 32.8, 16.8, 1.2, 1, 'low');
p('palletJack', 28, 12.9, 1.6, 0.8, 'low');
p('drumRed', 18.2, 6.2, 0.8, 0.8, 'low');
p('drumRed', 19.05, 6.2, 0.8, 0.8, 'low');
p('crate', 33.8, 6.2, 1, 1, 'tall');

// 복도
p('locker', 23.2, 19.05, 1.8, 0.6, 'tall');
p('vending', 33, 19.05, 1.1, 0.8, 'tall');
p('bench', 34.6, 21.3, 1.8, 0.55, 'low');
p('trolley', 37, 19.1, 1.2, 0.7, 'low');
p('locker', 46.2, 19.05, 1.8, 0.6, 'tall');
p('boxes', 25.2, 21.1, 1.3, 0.8, 'low');
p('extinguisher', 32.2, 21.45, 0.5, 0.5, 'low');

// 사무실
p('desk', 37.2, 7.4, 2, 1, 'low');
p('desk', 41.2, 7.4, 2, 1, 'low');
p('desk', 38.4, 9.7, 2, 1, 'low');
p('cabinet', 36, 11.3, 1.6, 0.65, 'tall');
p('bookshelf', 44.2, 6, 1.8, 0.6, 'tall');
p('copier', 44.9, 10.6, 1, 1.2, 'low');
p('plant', 36.1, 6.1, 0.8, 0.8, 'low');

// 화장실
p('stall', 36, 13, 0.25, 1.5, 'tall');
p('stall', 37.4, 13, 0.25, 1.5, 'tall');
p('stall', 38.8, 13, 0.25, 1.5, 'tall');
p('toiletBowl', 36.5, 13.05, 0.7, 0.8, 'low');
p('toiletBowl', 37.9, 13.05, 0.7, 0.8, 'low');
p('sink', 37, 17.3, 2.8, 0.65, 'low');

// 연결 통로
p('boxes', 44.8, 13.1, 1.2, 1, 'low');
p('crate', 45, 16, 1, 1, 'tall');

// 휴게실
p('sofa', 47.1, 7.1, 1, 2.2, 'low');
p('tvStand', 53.1, 7.2, 0.85, 1.8, 'low');
p('coffeeTable', 49.4, 7.6, 1.5, 1, 'low');
p('fridge', 47.1, 11, 1, 0.95, 'tall');
p('bunk', 51.6, 10.6, 2.3, 1.3, 'low');

// 자재실
p('shelfSmall', 47.1, 13.1, 2.4, 0.9, 'tall');
p('shelfSmall', 51.5, 13.1, 2.4, 0.9, 'tall');
p('boxes', 47.2, 16.7, 1.4, 1.1, 'low');
p('ladder', 52.6, 15.8, 0.8, 2, 'low');

// 경비실
p('deskMonitor', 18.05, 23.05, 2.4, 0.95, 'low');
p('weaponRack', 23.3, 23.05, 1.6, 0.6, 'tall');
p('tableSmall', 23.6, 25.4, 1.2, 1.2, 'low');

// 배관 통로
p('pipes', 19.4, 28.05, 3.6, 0.8, 'low');
p('valve', 23.6, 28.1, 0.8, 0.8, 'low');

// 보관실
p('crateBig', 26.2, 23.2, 1.6, 1.4, 'tall');
p('crate', 26.3, 24.8, 1, 1, 'tall');
p('crateBig', 32.6, 25.2, 1.6, 1.5, 'tall');
p('shelfSmall', 32.4, 23.1, 2.4, 0.9, 'tall');
p('boxes', 28.4, 26.4, 1.4, 1.1, 'low');
p('drumBlue', 33.9, 29.8, 0.9, 0.9, 'low');
p('drumRed', 33, 30, 0.85, 0.85, 'low');
p('crate', 26.6, 26.8, 1, 1, 'low');

// 통신실
p('serverRack', 36.1, 23.1, 1, 3.2, 'tall');
p('serverRack', 36.1, 27.4, 1, 3, 'tall');
p('radioDesk', 42.6, 23.1, 2.3, 1, 'low');
p('serverRackH', 38.6, 25.3, 1.8, 0.9, 'tall');
p('bomb', 39.6, 28.1, 1.6, 1, 'low');
p('antennaCase', 43.4, 29.8, 1.4, 1, 'low');

// 발전기실
p('generator', 47.6, 24.2, 2.7, 1.6, 'tall');
p('fuelTank', 46.2, 29.2, 1.8, 1.4, 'tall');
p('drumRed', 51.6, 29.9, 0.85, 0.85, 'low');
p('toolbench', 52.9, 23.2, 1, 2.2, 'low');
p('generator', 50.4, 27, 2, 1.4, 'low');

// 부두
p('crateBig', 24.2, 32.2, 1.6, 1.4, 'tall');
p('fishCrates', 26, 32.2, 1.4, 1, 'low');
p('ropeCoil', 33.2, 35.6, 1, 1, 'low');
p('crate', 37.6, 33.2, 1, 1, 'low');
p('crateBig', 42.2, 32.1, 1.6, 1.4, 'tall');
p('netPile', 44.4, 35, 1.8, 1.2, 'low');
p('containerRed', 10.4, 32.1, 6, 2, 'tall');
p('drumBlue', 18.6, 32.2, 0.8, 0.8, 'low');
p('sandbag', 21, 33.6, 1.5, 0.7, 'low');
p('bollard', 14, 36.2, 0.6, 0.6, 'low');
p('bollard', 28, 36.2, 0.6, 0.6, 'low');
p('bollard', 40, 36.2, 0.6, 0.6, 'low');
p('crate', 8, 35.6, 1, 1, 'low');
p('fishCrates', 52.4, 32.3, 1.5, 1, 'low');

const lamps: LampDef[] = [
  { x: 16.7, y: 9.6, r: 8, color: '#ffb866', power: 1, indoor: false, fixture: 'wall' },
  { x: 8.2, y: 18.2, r: 8, color: '#ffe08a', power: 0.95, indoor: false, fixture: 'pole' },
  { x: 2.2, y: 15.3, r: 5.5, color: '#7fb6ff', power: 0.7, indoor: false, fixture: 'pole' },
  { x: 16.7, y: 22.6, r: 5.5, color: '#ff5a4a', power: 0.75, indoor: false, fixture: 'wall' },
  { x: 13.2, y: 4.4, r: 5.6, color: '#ffd08a', power: 0.9, indoor: false, fixture: 'pole' },
  { x: 25.6, y: 4.7, r: 6, color: '#6fd6c8', power: 0.8, indoor: false, fixture: 'wall' },
  { x: 49, y: 4.7, r: 5, color: '#ffb866', power: 0.7, indoor: false, fixture: 'wall', flicker: true },
  { x: 22.2, y: 11.6, r: 7.5, color: '#ffe9c2', power: 1, indoor: true, fixture: 'ceil' },
  { x: 30.6, y: 12, r: 7, color: '#ffd9a0', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 29.6, y: 17.6, r: 4.5, color: '#ffb866', power: 0.6, indoor: true, fixture: 'wall' },
  { x: 21, y: 20, r: 6, color: '#b9f27c', power: 0.8, indoor: true, fixture: 'ceil' },
  { x: 41.4, y: 20, r: 6, color: '#b9f27c', power: 0.85, indoor: true, fixture: 'ceil' },
  { x: 53.6, y: 20.4, r: 5, color: '#ff5a4a', power: 0.7, indoor: true, fixture: 'wall' },
  { x: 40.6, y: 8.8, r: 6, color: '#ffc27a', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 39.8, y: 15.6, r: 4.6, color: '#d9f2ff', power: 1, indoor: true, fixture: 'ceil' },
  { x: 52.9, y: 8.1, r: 5.5, color: '#6aa8ff', power: 0.85, indoor: true, fixture: 'screen' },
  { x: 19.4, y: 23.9, r: 4.6, color: '#59e0c0', power: 0.85, indoor: true, fixture: 'screen' },
  { x: 23.6, y: 26.4, r: 3.6, color: '#ffb866', power: 0.7, indoor: true, fixture: 'wall' },
  { x: 30.4, y: 27.4, r: 5, color: '#ffb04a', power: 0.85, indoor: true, fixture: 'ceil' },
  { x: 41.6, y: 26.2, r: 6, color: '#7cc4ff', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 40.4, y: 28.4, r: 3, color: '#ff4040', power: 0.7, indoor: true, fixture: 'beacon' },
  { x: 47, y: 26.8, r: 6, color: '#ff9440', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 53.5, y: 28.6, r: 4.4, color: '#ffd23a', power: 0.75, indoor: true, fixture: 'wall' },
  { x: 32, y: 32.3, r: 6, color: '#6fd6c8', power: 0.85, indoor: false, fixture: 'wall' },
  { x: 19.6, y: 35.4, r: 6.5, color: '#ffe08a', power: 0.9, indoor: false, fixture: 'pole' },
  { x: 47.4, y: 32.3, r: 5.5, color: '#ff9440', power: 0.8, indoor: false, fixture: 'wall' },
  { x: 4.6, y: 36.3, r: 4, color: '#79ff9c', power: 0.55, indoor: false, fixture: 'beacon' },
];

/** route는 x, y, 머무는 시간(초)을 차례로 이어 적은 배열이다. */
const spawns: Spawn[] = [
  { who: 'a', sentry: false, ang: 0, area: 'yard', route: [3.5, 20.5, 2, 9.5, 17.5, 0, 14.5, 18.5, 2.5, 13.5, 25.5, 1.5, 8.5, 25.5, 0, 2.5, 25.5, 2] },
  { who: 'b', sentry: false, ang: 1.57, area: 'yard', route: [12.5, 3.5, 3, 12.5, 8.5, 0, 4.5, 8.5, 2, 4.5, 15.8, 1.5, 12.5, 13.5, 1.5] },
  { who: 'c', sentry: true, ang: 3.14, area: 'yard', route: [15.5, 14.5, 99] },
  { who: 'a', sentry: false, ang: 0, area: 'hall', route: [19.5, 12.5, 2, 33.5, 12.5, 2.5, 33.5, 16.5, 0, 19.5, 16.5, 1.5] },
  { who: 'b', sentry: false, ang: 0, area: 'hall', route: [26.5, 6.5, 2.5, 33.5, 9.5, 2, 26.5, 9.2, 0, 20.5, 6.5, 2.5] },
  { who: 'c', sentry: false, ang: 0, area: 'corridor', route: [19.5, 20.5, 3, 33.5, 20.5, 1, 52.5, 20.5, 3, 38.5, 20.5, 0] },
  { who: 'b', sentry: false, ang: 0, area: 'guard', route: [19.5, 24.5, 7, 22.5, 25.5, 4, 21.5, 23.5, 2] },
  { who: 'a', sentry: false, ang: 1.57, area: 'office', route: [40.5, 6.5, 3, 40.5, 11.5, 2, 43.5, 14.5, 2.5, 43.5, 10.5, 1] },
  { who: 'c', sentry: false, ang: 3.14, area: 'comms', route: [38.5, 29.5, 4, 42.5, 28.5, 3, 42.5, 24.5, 4, 40.5, 24.5, 2] },
  { who: 'b', sentry: false, ang: 0, area: 'generator', route: [47.5, 27.5, 4, 49.5, 29.5, 1, 52.5, 26.2, 4, 51.5, 24.5, 2] },
  { who: 'a', sentry: true, ang: 0, area: 'pier', route: [22.5, 35.5, 99] },
];

export const port: MapDef = {
  h: 40, rain: false, zones, doors, windows, props, lamps, spawns, hole: { x: 17, y: 29 }, roofs: [[17, 5, 55, 32]],
  under: [[1, 37, 54, 39, 4, 'water']],
  // 바닥 재질 변화: 하역장 철판, 흙길, 홀의 철판 길
  over: [[12, 9, 16, 14, 0, 'metal'], [1, 25, 16, 30, 0, 'dirt'], [1, 1, 4, 4, 0, 'dirt'], [18, 11, 34, 12, 0, 'metal'], [42, 19, 45, 21, 0, 'concrete']],
  after: [[25, 29, 25, 29, 0, 'dirt'], [17, 29, 17, 29, 5, 'dirt']],
  start: { x: 3.4, y: 4.15, ang: 0 }, bomb: { x: 40.4, y: 28.6 }, breaker: { x: 53.75, y: 26.4 }, exitZone: { x0: 2, y0: 33.6, x1: 7.4, y1: 36.9 },
  cams: [], console: null, rooms: [],
};
