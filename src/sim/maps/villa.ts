import type { CamDef, DoorDef, LampDef, PropDef, PropKind, RoomSpot, Spawn, WindowDef, Zone } from '../types';
import type { MapDef } from './def';

/** 임무 2: 해안 별장. 서쪽 진입로에서 시작해 동쪽 선착장으로 빠져나간다. */
const zones: Zone[] = [
  { id: 'garden', name: '정원', x0: 1, y0: 1, x1: 33, y1: 8, floor: 'grass', indoor: false },
  { id: 'garden2', name: '정원', x0: 34, y0: 6, x1: 42, y1: 8, floor: 'grass', indoor: false },
  { id: 'drive', name: '진입로', x0: 1, y0: 9, x1: 10, y1: 31, floor: 'paving', indoor: false },
  { id: 'deck', name: '수영장', x0: 11, y0: 33, x1: 38, y1: 42, floor: 'paving', indoor: false },
  { id: 'terrace', name: '테라스', x0: 39, y0: 9, x1: 42, y1: 42, floor: 'plank', indoor: false },
  { id: 'shore', name: '바위 해안', x0: 43, y0: 1, x1: 47, y1: 42, floor: 'rock', indoor: false },
  { id: 'dock', name: '선착장', x0: 43, y0: 24, x1: 52, y1: 28, floor: 'plank', indoor: false },
  { id: 'garage', name: '차고', x0: 1, y0: 33, x1: 9, y1: 41, floor: 'concrete', indoor: true },
  { id: 'study', name: '서재', x0: 12, y0: 10, x1: 19, y1: 15, floor: 'parquet', indoor: true },
  { id: 'bed1', name: '침실', x0: 21, y0: 10, x1: 26, y1: 15, floor: 'rug', indoor: true },
  { id: 'bath', name: '욕실', x0: 28, y0: 10, x1: 31, y1: 15, floor: 'marble', indoor: true },
  { id: 'bed2', name: '손님방', x0: 33, y0: 10, x1: 37, y1: 15, floor: 'rug', indoor: true },
  { id: 'foyer', name: '현관 홀', x0: 12, y0: 17, x1: 17, y1: 23, floor: 'marble', indoor: true },
  { id: 'living', name: '거실', x0: 19, y0: 17, x1: 29, y1: 24, floor: 'parquet', indoor: true },
  { id: 'dining', name: '식당', x0: 31, y0: 17, x1: 37, y1: 24, floor: 'parquet', indoor: true },
  { id: 'security', name: '보안실', x0: 12, y0: 25, x1: 17, y1: 31, floor: 'metal', indoor: true },
  { id: 'back', name: '뒤 복도', x0: 19, y0: 26, x1: 25, y1: 31, floor: 'wood', indoor: true },
  { id: 'kitchen', name: '주방', x0: 27, y0: 26, x1: 37, y1: 31, floor: 'tile', indoor: true },
  { id: 'cellar', name: '별채 저장고', x0: 35, y0: 1, x1: 41, y1: 4, floor: 'cellar', indoor: true },
];
const doors: DoorDef[] = [
  { x: 11, y: 20, len: 2, dir: 'v' }, // 0 현관
  { x: 18, y: 20, len: 2, dir: 'v' }, // 1 현관 홀과 거실
  { x: 14, y: 16, len: 1, dir: 'h' }, // 2 서재와 현관 홀
  { x: 23, y: 16, len: 1, dir: 'h' }, // 3 침실과 거실
  { x: 28, y: 16, len: 1, dir: 'h' }, // 4 욕실과 거실
  { x: 32, y: 12, len: 1, dir: 'v' }, // 5 욕실과 손님방
  { x: 35, y: 16, len: 1, dir: 'h' }, // 6 손님방과 식당
  { x: 30, y: 20, len: 2, dir: 'v' }, // 7 거실과 식당
  { x: 21, y: 25, len: 2, dir: 'h' }, // 8 거실과 뒤 복도
  { x: 34, y: 25, len: 1, dir: 'h' }, // 9 식당과 주방
  { x: 26, y: 29, len: 1, dir: 'v' }, // 10 뒤 복도와 주방
  { x: 18, y: 28, len: 1, dir: 'v', locked: true }, // 11 보안실과 뒤 복도
  { x: 15, y: 24, len: 1, dir: 'h', locked: true }, // 12 보안실과 현관 홀
  { x: 21, y: 32, len: 2, dir: 'h' }, // 13 뒤 복도와 수영장
  { x: 33, y: 32, len: 1, dir: 'h' }, // 14 주방과 수영장
  { x: 38, y: 20, len: 2, dir: 'v' }, // 15 식당과 테라스
  { x: 4, y: 32, len: 2, dir: 'h' }, // 16 차고와 진입로
  { x: 10, y: 37, len: 1, dir: 'v' }, // 17 차고와 수영장
  { x: 37, y: 5, len: 1, dir: 'h', locked: true }, // 18 별채 저장고
  { x: 20, y: 12, len: 1, dir: 'v' }, // 19 서재와 침실
];
const windows: WindowDef[] = [
  { x: 23, y: 9, dir: 'h', broken: true },
  { x: 15, y: 9, dir: 'h', broken: false },
  { x: 16, y: 9, dir: 'h', broken: false },
  { x: 35, y: 9, dir: 'h', broken: false },
  { x: 38, y: 12, dir: 'v', broken: false },
  { x: 38, y: 23, dir: 'v', broken: false },
  { x: 11, y: 18, dir: 'v', broken: false },
  { x: 11, y: 29, dir: 'v', broken: false },
  { x: 29, y: 32, dir: 'h', broken: false },
  { x: 30, y: 32, dir: 'h', broken: false },
  { x: 42, y: 2, dir: 'v', broken: false },
];

const props: PropDef[] = [];
function p(type: string, x: number, y: number, w: number, h: number, kind: PropKind, rot = 0): void { props.push({ type, x, y, w, h, kind, rot }); }

// 정원
p('hedge', 4, 2.2, 6, 0.9, 'tall');
p('hedge', 13, 2.2, 6, 0.9, 'tall');
p('hedge', 22, 2.2, 5, 0.9, 'tall');
p('statue', 8.2, 3.9, 1, 1, 'tall');
p('tree', 2, 5.6, 1.9, 1.9, 'tall');
p('tree', 11.4, 5.2, 1.9, 1.9, 'tall');
p('tree', 20.6, 4.6, 1.8, 1.8, 'tall');
p('tree', 30.6, 1.3, 1.9, 1.9, 'tall');
p('bush', 8.6, 6.6, 1.2, 1, 'low');
p('bush', 17.2, 6.9, 1.2, 1, 'low');
p('bush', 26.2, 4.6, 1.2, 1, 'low');
p('bench', 15.4, 4.4, 1.8, 0.55, 'low');
p('fountain', 28.6, 5.1, 2.4, 2.4, 'low');
p('bush', 40.8, 7.6, 1.2, 1, 'low');
p('planter', 34.2, 6.05, 1.7, 0.7, 'low');

// 진입로
p('sedanV', 6, 10.6, 2.1, 4.4, 'low');
p('vanV', 1.6, 24.2, 2.3, 5, 'tall');
p('hedgeV', 9.4, 11, 0.9, 5, 'tall');
p('planter', 9.3, 18.7, 1.4, 0.8, 'low');
p('planter', 9.3, 22.5, 1.4, 0.8, 'low');
p('gatePost', 1.05, 18.1, 0.9, 0.9, 'tall');
p('gatePost', 1.05, 22.4, 0.9, 0.9, 'tall');
p('bush', 1.3, 11.2, 1.2, 1, 'low');
p('bush', 1.2, 14.9, 1.1, 1, 'low');
p('dumpster', 8.9, 30.6, 1.8, 1.1, 'tall');
p('barrierRope', 5.1, 24.6, 2.4, 0.5, 'low');

// 차고
p('sedanH', 2.6, 35.8, 4.4, 2.1, 'low');
p('toolbench', 1.05, 38.6, 1, 2.2, 'low');
p('shelfSmall', 6.2, 33.05, 2.2, 0.8, 'tall');
p('tires', 1.2, 33.2, 1.1, 1.1, 'low');
p('tires', 2.4, 33.1, 1, 1, 'low');
p('drumBlue', 9, 40.9, 0.85, 0.85, 'low');
p('boxes', 4.6, 40.9, 1.5, 1, 'low');

// 수영장
p('lounger', 17.2, 34.7, 1.9, 0.9, 'low');
p('lounger', 20.6, 34.7, 1.9, 0.9, 'low');
p('lounger', 25.6, 34.7, 1.9, 0.9, 'low');
p('parasol', 31.4, 36.4, 1.8, 1.8, 'tall');
p('tableSmall', 33.8, 36.8, 1.1, 1.1, 'low');
p('grill', 35.6, 40.8, 1.8, 1, 'low');
p('planter', 12, 41.4, 1.7, 0.7, 'low');
p('planter', 36.6, 33.2, 1.7, 0.7, 'low');
p('hedge', 18, 41.7, 5, 0.9, 'low');
p('tree', 31, 40.4, 1.9, 1.9, 'tall');

// 테라스
p('planterV', 39.1, 11.6, 0.7, 1.7, 'low');
p('planterV', 41.9, 16.6, 0.7, 1.7, 'low');
p('tableSmall', 40.2, 24.3, 1.2, 1.2, 'low');
p('planterV', 39.1, 28.8, 0.7, 1.7, 'low');
p('hedgeV', 42, 33, 0.9, 4, 'tall');
p('woodpile', 39.1, 34, 0.9, 2.2, 'low');

// 바위 해안과 선착장
p('rockBig', 44, 2, 2.4, 1.8, 'tall');
p('rockBig', 45.2, 8.2, 2.2, 1.7, 'tall');
p('rockSmall', 43.4, 12.8, 1.3, 1, 'low');
p('rockBig', 45, 15.2, 2.4, 2, 'tall');
p('rockSmall', 46.4, 20.2, 1.2, 1, 'low');
p('rockBig', 44.6, 31, 2.4, 1.8, 'tall');
p('rockSmall', 43.4, 35.4, 1.3, 1, 'low');
p('rockBig', 45.4, 37.6, 2.2, 2, 'tall');
p('rockSmall', 46, 41.4, 1.4, 1, 'low');
p('crate', 44.2, 24.1, 1, 1, 'low');
p('fishCrates', 46.8, 28, 1.4, 0.9, 'low');
p('ropeCoil', 50.6, 24.1, 0.9, 0.9, 'low');
p('bollard', 52.2, 24.2, 0.6, 0.6, 'low');
p('bollard', 48.3, 28.3, 0.6, 0.6, 'low');

// 현관 홀
p('plant', 12.1, 17.1, 0.8, 0.8, 'low');
p('coatRack', 16.2, 17.05, 1.6, 0.6, 'low');
p('sideTable', 12.1, 23.2, 1.9, 0.7, 'low');
// 서재
p('desk', 15.2, 12.6, 2.4, 1.1, 'low');
p('bookshelf', 17.7, 10, 2.2, 0.6, 'tall');
p('bookshelfV', 12, 12.8, 0.6, 2.2, 'tall');
p('safe', 19, 15, 0.9, 0.9, 'low');
p('armchair', 17.1, 14.8, 1, 1, 'low');
// 침실
p('bed', 24.5, 13.5, 2.4, 2, 'low');
p('nightstand', 26.2, 12.6, 0.7, 0.7, 'low');
p('wardrobe', 25, 10, 1.9, 0.8, 'tall');
p('plant', 21.1, 15.1, 0.8, 0.8, 'low');
// 욕실
p('bathtub', 28.1, 10.1, 1.2, 2.4, 'low');
p('toiletBowl', 30.4, 10.05, 0.7, 0.8, 'low');
p('sink', 30, 15.3, 1.9, 0.65, 'low');
// 손님방
p('bedV', 33.05, 13.3, 1.8, 2.5, 'low');
p('wardrobe', 33.1, 10, 1.7, 0.7, 'tall');
p('nightstand', 37.2, 15.2, 0.7, 0.7, 'low');
// 거실
p('fireplace', 25, 17, 2.4, 0.8, 'tall');
p('sofaLong', 21.2, 22, 3.4, 1, 'low');
p('coffeeTable', 22, 20.1, 1.6, 1, 'low');
p('armchair', 25, 19.9, 1, 1, 'low');
p('piano', 26.8, 22.4, 2.4, 2.1, 'low');
p('plant', 19.1, 17.1, 0.8, 0.8, 'low');
p('sideTable', 19.05, 23.9, 1.2, 0.7, 'low');
// 식당
p('diningTable', 32.7, 19.7, 3, 1.7, 'low');
p('sideTable', 31.1, 24.2, 2, 0.7, 'low');
p('plant', 37.1, 17.1, 0.8, 0.8, 'low');
p('cabinet', 31.1, 17.05, 1.6, 0.65, 'tall');
// 주방
p('counter', 27.1, 26, 4.8, 0.8, 'low');
p('fridge', 36.9, 26, 1, 0.95, 'tall');
p('island', 29.6, 28.3, 3.4, 1.2, 'low');
p('sink', 28.4, 31.2, 3, 0.75, 'low');
p('stove', 35.6, 31.1, 2.2, 0.85, 'low');
// 뒤 복도
p('shelfSmall', 23.5, 26.05, 2.3, 0.8, 'tall');
p('washer', 19.1, 30.9, 1, 1, 'low');
p('boxes', 24.5, 30.9, 1.4, 1, 'low');
// 보안실
p('monitorWall', 12, 26, 0.9, 3.4, 'low');
p('serverRackH', 12.3, 31, 1.8, 0.9, 'tall');
p('weaponRack', 16, 31.3, 1.8, 0.6, 'low');
p('tableSmall', 15.6, 29.1, 1, 1, 'low');
// 별채 저장고
p('wineRack', 35, 1, 4, 0.8, 'tall');
p('barrel', 35.1, 4, 0.9, 0.9, 'low');
p('barrel', 41, 4, 0.9, 0.9, 'low');
p('barrel', 40.1, 4.1, 0.85, 0.85, 'low');

const lamps: LampDef[] = [
  { x: 10.6, y: 19.2, r: 6.5, color: '#ffc27a', power: 0.95, indoor: false, fixture: 'wall' },
  { x: 4.4, y: 17.4, r: 6, color: '#ffe0a0', power: 0.9, indoor: false, fixture: 'pole' },
  { x: 8.2, y: 28.4, r: 5.5, color: '#ffe0a0', power: 0.8, indoor: false, fixture: 'pole' },
  { x: 3, y: 31.5, r: 4.5, color: '#ffb866', power: 0.7, indoor: false, fixture: 'wall' },
  { x: 7, y: 5, r: 5, color: '#bfe8ff', power: 0.7, indoor: false, fixture: 'pole' },
  { x: 18.6, y: 5.6, r: 5.5, color: '#ffe0a0', power: 0.8, indoor: false, fixture: 'pole' },
  { x: 32, y: 6, r: 5.5, color: '#bfe8ff', power: 0.75, indoor: false, fixture: 'pole' },
  { x: 38.8, y: 6.3, r: 4.5, color: '#ffb866', power: 0.8, indoor: false, fixture: 'wall' },
  { x: 39.3, y: 19.2, r: 5.5, color: '#ffc27a', power: 0.9, indoor: false, fixture: 'wall' },
  { x: 41.4, y: 10.6, r: 5, color: '#bfe8ff', power: 0.65, indoor: false, fixture: 'pole' },
  { x: 39.3, y: 31.2, r: 5, color: '#ffb866', power: 0.7, indoor: false, fixture: 'wall' },
  { x: 47.6, y: 24.5, r: 6.5, color: '#ffe0a0', power: 0.9, indoor: false, fixture: 'pole' },
  { x: 52.5, y: 26.6, r: 4, color: '#79ff9c', power: 0.6, indoor: false, fixture: 'beacon' },
  { x: 43.6, y: 39.2, r: 4.5, color: '#7fb6ff', power: 0.6, indoor: false, fixture: 'pole' },
  { x: 19.6, y: 38, r: 5.8, color: '#48dcff', power: 0.9, indoor: false, fixture: 'pool' },
  { x: 26.6, y: 38, r: 5.8, color: '#48dcff', power: 0.9, indoor: false, fixture: 'pool' },
  { x: 24.6, y: 33.4, r: 5, color: '#ffc27a', power: 0.75, indoor: false, fixture: 'wall' },
  { x: 5.4, y: 38.8, r: 6, color: '#d9f2ff', power: 0.9, indoor: true, fixture: 'ceil' },
  { x: 14.8, y: 20.4, r: 5.5, color: '#ffd9a0', power: 0.95, indoor: true, fixture: 'pendant' },
  { x: 22.8, y: 19.2, r: 6.5, color: '#ffc880', power: 0.95, indoor: true, fixture: 'pendant' },
  { x: 26.2, y: 18.2, r: 4.4, color: '#ff8a3c', power: 0.8, indoor: true, fixture: 'screen', flicker: true },
  { x: 34.2, y: 20.5, r: 5.5, color: '#ffd08a', power: 0.95, indoor: true, fixture: 'pendant' },
  { x: 31.3, y: 29.8, r: 6, color: '#fff0d0', power: 0.95, indoor: true, fixture: 'ceil' },
  { x: 22.6, y: 28.6, r: 4.5, color: '#ffb866', power: 0.7, indoor: true, fixture: 'pendant' },
  { x: 13.2, y: 27.7, r: 4.8, color: '#59c8ff', power: 0.9, indoor: true, fixture: 'screen' },
  { x: 16.2, y: 11.6, r: 5.5, color: '#ffc27a', power: 0.9, indoor: true, fixture: 'pendant' },
  { x: 24.2, y: 12.2, r: 4.6, color: '#ff9a70', power: 0.8, indoor: true, fixture: 'pendant' },
  { x: 30, y: 13.2, r: 4.4, color: '#d9f2ff', power: 0.9, indoor: true, fixture: 'ceil' },
  { x: 35.8, y: 12.8, r: 4.5, color: '#ffb0a0', power: 0.8, indoor: true, fixture: 'pendant' },
  { x: 39.4, y: 2.2, r: 4.5, color: '#ffb04a', power: 0.85, indoor: true, fixture: 'pendant' },
];

const spawns: Spawn[] = [
  { who: 'a', sentry: false, ang: 1.57, area: 'drive', route: [8.5, 17.5, 3, 8.5, 25.5, 1.5, 5.5, 29.5, 2.5, 8.5, 25.5, 0, 4.5, 20.5, 1.5, 3.5, 13.5, 2, 4.5, 20.5, 0] },
  { who: 'c', sentry: false, ang: 0, area: 'garden', route: [3.5, 4.5, 2, 12.5, 4.5, 1.5, 19.5, 7.5, 2, 12.5, 7.5, 0] },
  { who: 'b', sentry: false, ang: 0, area: 'garden', route: [27.5, 3.5, 2, 32.5, 4.5, 1.5, 38.5, 7.5, 3, 27.5, 7.5, 1.5] },
  { who: 'a', sentry: false, ang: 1.57, area: 'terrace', route: [40.5, 9.5, 2.5, 40.5, 20.5, 1.5, 40.5, 31.5, 2.5, 40.5, 20.5, 1] },
  { who: 'c', sentry: false, ang: 0, area: 'deck', route: [13.5, 34.5, 2, 30.5, 33.5, 2.5, 33.5, 39.5, 1.5, 14.5, 40.5, 2] },
  { who: 'b', sentry: false, ang: 0, area: 'foyer', route: [13.5, 18.5, 2, 16.5, 22.5, 2.5, 14.5, 14.5, 2.5, 14.5, 18.5, 0] },
  { who: 'a', sentry: false, ang: 0, area: 'living', route: [20.5, 18.5, 2, 28.5, 18.5, 2, 25.5, 21.5, 1.5, 20.5, 21.5, 2] },
  { who: 'c', sentry: false, ang: 0, area: 'dining', route: [36.5, 18.5, 2.5, 32.5, 22.5, 2, 34.5, 27.5, 2.5, 34.5, 23.5, 0] },
  { who: 'b', sentry: false, ang: 3.14, area: 'security', route: [14.5, 27.5, 8, 16.5, 26.5, 4] },
  { who: 'a', sentry: false, ang: 1.57, area: 'bed1', route: [22.5, 11.5, 3, 23.5, 14.5, 2, 23.5, 18.5, 1.5, 29.5, 14.5, 2, 28.5, 18.5, 0, 23.5, 18.5, 0] },
  { who: 'c', sentry: true, ang: 3.14, area: 'dock', route: [46.5, 26.5, 99] },
  { who: 'b', sentry: false, ang: 0, area: 'garage', route: [7.5, 39.5, 5, 3.5, 34.5, 3, 8.5, 35.5, 3] },
  { who: 'a', sentry: false, ang: 0, area: 'back', route: [20.5, 27.5, 3, 24.5, 28.5, 2, 28.5, 30.5, 3, 24.5, 29.5, 0] },
];
const cams: CamDef[] = [
  { x: 10.72, y: 17.3, ang: Math.PI, sweep: 0.8, name: '현관' },
  { x: 25.4, y: 8.7, ang: -Math.PI / 2, sweep: 0.9, name: '정원' },
  { x: 27.6, y: 33.25, ang: Math.PI / 2, sweep: 0.9, name: '수영장' },
  { x: 29.72, y: 17.25, ang: 2.45, sweep: 0.6, name: '거실' },
];
/** 기술자가 붙잡혀 있을 수 있는 방 */
const rooms: RoomSpot[] = [
  { x: 13.4, y: 11.2, ang: 0.6, name: '서재' },
  { x: 36.6, y: 11.2, ang: 2.4, name: '손님방' },
  { x: 40.6, y: 2.6, ang: 2.9, name: '별채 저장고' },
];

export const villa: MapDef = {
  h: 44, rain: true, zones, doors, windows, props, lamps, spawns, cams, rooms, hole: null,
  roofs: [[11, 9, 39, 33], [0, 32, 11, 43], [34, 0, 43, 6]],
  under: [[48, 1, 54, 42, 4, 'water']],
  over: [[16, 36, 29, 39, 4, 'water']], after: [],
  // 현관 카메라가 닿지 않고 가로등 빛이 약한 대문 옆이다.
  start: { x: 1.6, y: 21.4, ang: 0 }, bomb: null, breaker: { x: 9.75, y: 34.5 }, exitZone: { x0: 49, y0: 24.2, x1: 52.9, y1: 28.9 },
  console: { x: 12.6, y: 27.7 },
};
