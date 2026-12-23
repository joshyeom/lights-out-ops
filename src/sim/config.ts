import { DEG } from './math';
import type { GearId, GunId, Loadout } from './types';

export const DT = 1 / 60;

/** memory: 'none'이면 시야 밖을 완전히 가리고, 'dim'이면 지나온 곳을 흐리게 남긴다. */
export const VISION: { memory: 'none' | 'dim'; half: number; range: number; near: number; aimHalf: number; aimRange: number; nvgHalf: number; ease: number; darkSee: number } = {
  memory: 'none', half: 55 * DEG, range: 11, near: 1.3, aimHalf: 30 * DEG, aimRange: 15, nvgHalf: 37.5 * DEG, ease: 0.2, darkSee: 4,
};
export const DARK = 0.27;
export const AMBIENT = { indoor: 0.07, outdoor: 0.12 };
export const PLAYER = { r: 0.3, crouch: 1.5, walk: 1.9, run: 3.3, drag: 1.1, hp: 100, medTime: 2.2 };
/** 한 걸음의 길이(타일). 속도를 이 값으로 나누면 1초당 걸음 수다. foe는 적이 뛰지 않을 때의 보폭이다. */
export const STRIDE = { crouch: 0.8, walk: 0.85, run: 1.08, drag: 0.6, foe: 0.72 };
/** 앉은 채 등 뒤에서 하는 암살. reach는 버튼이 뜨는 거리(타일), dur은 걸리는 시간, hit는 칼이 닿는 시각(초)이다. */
export const KNIFE = { reach: 1.7, dur: 0.42, hit: 0.18 };
export const NOISE = { walk: 2, run: 7, kick: 12, doorSlow: 1.2, lamp: 5, bang: 16, glass: 8, defuse: 5, breaker: 4, takedown: 1, unlock: 1.5 };
export interface GunDef {
  id: GunId; name: string; slot: 0 | 1; note: string; mag: number; reserve: number; dmg: number; pellets: number; cd: number; noise: number; reload: number;
  spread: number; move: number; bloom: number; bloomMax: number; near: number; far: number; aimRange: number; speed: number; breach: boolean;
}
/** 무기 수치. noise는 소리가 전달되는 경로 거리(타일), near는 위력이 그대로인 거리, far는 그 밖에서 남는 위력의 비율이다. */
export const GUNS: Record<GunId, GunDef> = {
  rifle: { id: 'rifle', name: '돌격소총', slot: 1, note: '어느 거리에서나 쓸 만하지만 소리가 크다.', mag: 30, reserve: 90, dmg: 36, pellets: 1, cd: 0.1, noise: 18, reload: 2.3, spread: 1.6, move: 3.6, bloom: 0.8, bloomMax: 6, near: 13, far: 0.8, aimRange: 15, speed: 1, breach: false },
  smg: { id: 'smg', name: '소음 기관단총', slot: 1, note: '소리가 5칸까지만 퍼진다. 멀어지면 위력이 줄어든다.', mag: 30, reserve: 120, dmg: 21, pellets: 1, cd: 0.075, noise: 5, reload: 1.9, spread: 2.2, move: 2.2, bloom: 0.6, bloomMax: 6, near: 6, far: 0.5, aimRange: 13, speed: 1.06, breach: false },
  shotgun: { id: 'shotgun', name: '산탄총', slot: 1, note: '가까이에서 1발로 쓰러뜨리고 잠긴 문을 부순다.', mag: 6, reserve: 24, dmg: 24, pellets: 9, cd: 0.85, noise: 23, reload: 2.8, spread: 5.5, move: 2, bloom: 1, bloomMax: 3, near: 3.6, far: 0.25, aimRange: 12, speed: 0.97, breach: true },
  dmr: { id: 'dmr', name: '지정사수소총', slot: 1, note: '조준하면 19칸까지 보인다. 연사가 느리다.', mag: 10, reserve: 40, dmg: 78, pellets: 1, cd: 0.45, noise: 20, reload: 2.6, spread: 0.5, move: 6, bloom: 3, bloomMax: 6, near: 20, far: 1, aimRange: 19, speed: 0.93, breach: false },
  pistol: { id: 'pistol', name: '소음 권총', slot: 0, note: '소리가 3칸까지만 퍼진다. 잠입의 기본이다.', mag: 12, reserve: 36, dmg: 40, pellets: 1, cd: 0.3, noise: 3, reload: 1.5, spread: 1.2, move: 2.4, bloom: 1.6, bloomMax: 4, near: 9, far: 0.7, aimRange: 15, speed: 1, breach: false },
  heavy: { id: 'heavy', name: '대구경 권총', slot: 0, note: '2발에 쓰러뜨리지만 소리가 크다.', mag: 7, reserve: 28, dmg: 62, pellets: 1, cd: 0.38, noise: 16, reload: 1.8, spread: 1.4, move: 3, bloom: 3, bloomMax: 6, near: 10, far: 0.8, aimRange: 15, speed: 1, breach: false },
};
export const PRIMARIES: GunId[] = ['rifle', 'smg', 'shotgun', 'dmr'], SIDEARMS: GunId[] = ['pistol', 'heavy'];
export const GEAR: Record<GearId, { id: GearId; name: string; count: number; note: string; thrown: boolean }> = {
  flash: { id: 'flash', name: '섬광탄', count: 2, note: '터지는 것을 본 적은 3초 동안 앞을 보지 못한다.', thrown: true },
  smoke: { id: 'smoke', name: '연막탄', count: 2, note: '6초 동안 적과 나, 카메라의 시야를 모두 가린다.', thrown: true },
  decoy: { id: 'decoy', name: '유인 장치', count: 2, note: '던진 곳에서 3초 뒤 소리가 나 적을 불러낸다.', thrown: true },
  medkit: { id: 'medkit', name: '구급낭', count: 1, note: '2초 동안 써서 체력을 모두 회복한다.', thrown: false },
  plate: { id: 'plate', name: '방탄판', count: 1, note: '총알 1발을 막는다. 남아 있는 동안 5% 느려진다.', thrown: false },
};
export const GEARS: GearId[] = ['flash', 'smoke', 'decoy', 'medkit', 'plate'];
export const DEFAULT_LOADOUT: Loadout = { primary: 'rifle', sidearm: 'pistol', gear: ['flash', 'medkit'] };
export const SMOKE = { r: 2.4, time: 6, depth: 1.2 };
export const DECOY = { delay: 3, noise: 15 };
export const RAIN_NOISE = 0.65;
export const CAM = { half: 26 * DEG, range: 9.5, time: 2, turn: 0.55 };
/** 경계 상태의 적을 d타일 거리에서 쓰러뜨리는 데 걸리는 시간(초). 첫 발은 0초로 친다. */
export function gunDamage(g: { dmg: number; near: number; far: number }, d: number): number { return g.dmg * (d <= g.near ? 1 : Math.max(g.far, 1 - (d - g.near) * 0.12)); }
export function killTime(id: GunId, d: number): number { const g = GUNS[id]; return (Math.ceil(100 / (gunDamage(g, d) * g.pellets)) - 1) * g.cd; }
/** 적이 알아채는 속도의 배율. 이동이 0.72배로 느려져 적의 시야를 지나는 시간이 길어진 만큼 낮춘다. */
export const DETECT = 0.7;
export const ENEMY = {
  r: 0.3, half: 50 * DEG, range: 14, dmg: 34, patrol: 0.97, investigate: 1.5, combat: 2.25, mag: 20, reload: 2.1,
  radio: 2.5, backup: 4, maxInvestigators: 3, blind: 3, stagger: 1,
};
