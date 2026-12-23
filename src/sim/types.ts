// 시뮬레이션 전체에서 쓰는 타입. DOM을 참조하지 않는다.
import type { Gait } from './gait';

export type Floor = 'concrete' | 'asphalt' | 'metal' | 'tile' | 'wood' | 'dirt' | 'plank' | 'water' | 'carpet' | 'grass' | 'paving' | 'rock' | 'parquet' | 'marble' | 'rug' | 'cellar';
export type PropKind = 'tall' | 'low' | 'deco';

export interface Zone { id: string; name: string; x0: number; y0: number; x1: number; y1: number; floor: Floor; indoor: boolean }
export interface PropDef { type: string; x: number; y: number; w: number; h: number; kind: PropKind; rot: number }
/** dir 'h'는 벽이 가로로 이어진 문이고 'v'는 세로로 이어진 문이다. */
export interface DoorDef { x: number; y: number; len: number; dir: 'h' | 'v'; locked?: boolean }
export interface LampDef { x: number; y: number; r: number; color: string; power: number; indoor: boolean; fixture: 'ceil' | 'wall' | 'pole' | 'screen' | 'beacon' | 'pendant' | 'pool'; flicker?: boolean }
export interface WindowDef { x: number; y: number; dir: 'h' | 'v'; broken: boolean }

export type GunId = 'rifle' | 'smg' | 'shotgun' | 'dmr' | 'pistol' | 'heavy';
export type GearId = 'flash' | 'smoke' | 'decoy' | 'medkit' | 'plate';
export interface Loadout { primary: GunId; sidearm: GunId; gear: [GearId, GearId] }
export interface Spawn { who: Who; sentry: boolean; route: number[]; ang: number; area: string }
/** 감시 카메라. ang를 중심으로 좌우 sweep만큼 돈다. */
export interface CamDef { x: number; y: number; ang: number; sweep: number; name: string }
export interface CamState { ang: number; meter: number; sees: boolean; broken: boolean; noticed: boolean; cd: number }
export interface RoomSpot { x: number; y: number; ang: number; name: string }

export interface DoorState { locked: boolean; open: number; target: number; speed: number; byPlayer: boolean; autoClose: number; noticed: boolean }
export interface LampState { on: boolean; broken: boolean; noticed: boolean }

export type EnemyMode = 'patrol' | 'suspicious' | 'investigate' | 'search' | 'combat' | 'return' | 'repair';
export type Who = 'a' | 'b' | 'c';

export interface Enemy {
  id: number; who: Who; sentry: boolean;
  x: number; y: number; ang: number; hp: number;
  mode: EnemyMode; meter: number; sees: boolean; dead: boolean; ko: boolean;
  route: number[]; routeI: number; wait: number; homeAng: number;
  path: number[]; pathI: number; repath: number;
  tx: number; ty: number; timer: number; heavy: boolean;
  react: number; burst: number; cd: number; ammo: number; reload: number;
  lost: number; role: 'hold' | 'flank' | 'cover'; coverT: number; radio: number;
  blind: number; stagger: number; grabbed: boolean; speakCd: number; idleT: number;
  searchLeft: number; light: number; moving: number; run: boolean; gait: Gait; flashT: number; rush: number; delay: number;
}

export interface Corpse { id: number; x: number; y: number; ang: number; who: Who; ko: boolean; found: boolean; variant: number }
/** near는 위력이 그대로인 거리, far는 그 밖에서 남는 위력의 비율이다. */
export interface Bullet { x: number; y: number; dx: number; dy: number; dmg: number; owner: number; low: boolean; ox: number; oy: number; life: number; near: number; far: number; breach: boolean }
export interface Grenade { kind: 'flash' | 'smoke' | 'decoy'; x: number; y: number; vx: number; vy: number; t: number; n: number }
export interface Smoke { x: number; y: number; r: number; t: number }
/** 구출할 기술자 */
export interface Vip {
  x: number; y: number; ang: number; hp: number; mode: 'bound' | 'follow' | 'wait'; room: number; crouch: boolean; scared: number; speakCd: number; invuln: number;
  path: number[]; pathI: number; repath: number; stuck: number; moving: number; run: boolean; gait: Gait; safe: boolean;
  /** 총성을 피해 가는 위치와 다시 고를 때까지 남은 시간. cover가 false면 플레이어 뒤로 간다. */
  hx: number; hy: number; hideT: number; cover: boolean;
}

export type ActKind = 'takedown' | 'defuse' | 'breaker' | 'door' | 'drag' | 'drop' | 'unlock' | 'free' | 'camoff' | 'vipwait' | 'vipfollow';
export interface ActOption { kind: ActKind; ref: number; label: string }

export interface Player {
  x: number; y: number; ang: number; moveAng: number; hp: number; crouch: boolean; nvg: boolean;
  /** weapon 0은 보조 무기, 1은 주무기. guns, mag, reserve가 같은 순서를 쓴다. */
  weapon: 0 | 1; guns: [GunId, GunId]; mag: [number, number]; reserve: [number, number]; reload: number; cd: number; bloom: number;
  gear: [GearId, GearId]; gearN: [number, number]; med: number; fovHalf: number; range: number; aiming: boolean;
  drag: number; act: { kind: ActKind; ref: number; t: number; dur: number; knife?: boolean } | null; holdT: number; holdRef: number;
  /** run은 뛰고 있는지다. 무기와 방탄판 때문에 느려져도 뛰면 true다. */
  light: number; speed: number; run: boolean; gait: Gait; white: number; invuln: number; dead: boolean; swap: number; flashT: number; noise: number;
}

/** takedowns에는 암살이 들어 있고, knifed는 그중 암살만 센 수다. */
export interface Stats { time: number; spotted: number; takedowns: number; knifed: number; kills: number; shots: number; loud: number; deaths: number }

export interface State {
  /** 3은 튜토리얼이다. */
  mission: 1 | 2 | 3; vip: Vip | null; cams: CamState[]; camsOff: boolean; camNoticeT: number; smokes: Smoke[]; bolt: number; boltIn: number; thunderT: number; goneSeen: boolean; failed: '' | 'player' | 'vip';
  tick: number; rng: number; player: Player; enemies: Enemy[]; corpses: Corpse[]; bullets: Bullet[]; grenades: Grenade[];
  doors: DoorState[]; lamps: LampState[]; glass: boolean[]; power: boolean; repairT: number; defused: boolean; defuse: number;
  objective: 1 | 2; done: 'play' | 'win' | 'dead'; stats: Stats; radioCd: number; engaged: boolean; spottedCd: number; fightT: number; grace: number; nextCorpse: number;
}

export interface Input {
  mx: number; my: number; ax: number; ay: number; aiming: boolean; fire: boolean;
  crouch: boolean; nvg: boolean; swap: boolean; reload: boolean; medkit: boolean;
  act: boolean; act2: boolean; throwAt: { x: number; y: number; slot?: 0 | 1 } | null; assist: boolean;
}

export type GameEvent =
  | { t: 'sfx'; id: string; x: number; y: number; vol?: number; ui?: boolean }
  | { t: 'voice'; who: 'hq' | 'eng' | Who; id: string; x: number; y: number; enemy: number }
  | { t: 'ripple'; x: number; y: number; kind: 'step' | 'voice' | 'door' }
  | { t: 'spark'; x: number; y: number; ang: number }
  | { t: 'blood'; x: number; y: number; ang: number; big: boolean }
  | { t: 'glass'; x: number; y: number }
  | { t: 'shell'; x: number; y: number; ang: number }
  | { t: 'lamp'; i: number }
  | { t: 'lights' }
  | { t: 'bang'; x: number; y: number }
  | { t: 'smoke'; x: number; y: number }
  | { t: 'bolt' }
  | { t: 'cam'; i: number; kind: 'alert' | 'break' | 'off' }
  | { t: 'armor' }
  | { t: 'hurt'; ang: number }
  | { t: 'shake'; amt: number }
  | { t: 'checkpoint' } | { t: 'restore' } | { t: 'spotted' } | { t: 'win' } | { t: 'dead' };

export function emptyInput(): Input {
  return { mx: 0, my: 0, ax: 0, ay: 0, aiming: false, fire: false, crouch: false, nvg: false, swap: false, reload: false, medkit: false, act: false, act2: false, throwAt: null, assist: false };
}
