import { DEFAULT_LOADOUT, GEARS, PRIMARIES, SIDEARMS } from './sim/config';
import type { GearId, GunId, Loadout } from './sim/types';

export interface Settings { music: number; sfx: number; lefty: boolean; calm: boolean }
export type Grade = '유령' | '그림자' | '돌격';
export interface Record1 { grade: Grade; time: number }
/** 튜토리얼을 아직 안 봤는지, 건너뛰었는지, 끝까지 했는지 */
export type Tutored = 'none' | 'seen' | 'done';
/** 기기에 남기는 진행 상황: 임무별 최고 기록, 마지막 장비 구성, 튜토리얼 */
export interface Progress { best: Partial<Record<1 | 2, Record1>>; loadout: Loadout; tutorial: Tutored }
const KEY = 'lights-out-ops', SAVE = 'lights-out-ops-progress', RANK: Grade[] = ['돌격', '그림자', '유령'];

function read(key: string): Record<string, unknown> { try { const v: unknown = JSON.parse(localStorage.getItem(key) ?? '{}'); return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}; } catch { return {}; } }
function put(key: string, v: unknown): void { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* 저장소를 쓸 수 없는 환경 */ } }

export function loadSettings(): Settings { return { music: 0.6, sfx: 0.85, lefty: false, calm: false, ...(read(KEY) as Partial<Settings>) }; }
export function saveSettings(s: Settings): void { put(KEY, s); }

/** 저장된 값이 망가졌거나 예전 형식이면 그 항목만 기본값으로 되돌린다. */
export function parseProgress(v: Record<string, unknown>): Progress {
  const out: Progress = { best: {}, loadout: { ...DEFAULT_LOADOUT, gear: [...DEFAULT_LOADOUT.gear] }, tutorial: v.tutorial === 'seen' || v.tutorial === 'done' ? v.tutorial : 'none' };
  const best = (v.best ?? {}) as Record<string, Partial<Record1> | undefined>, l = (v.loadout ?? {}) as Partial<Loadout>;
  for (const id of [1, 2] as const) { const b = best[id]; if (b && RANK.includes(b.grade as Grade) && typeof b.time === 'number' && b.time > 0) out.best[id] = { grade: b.grade as Grade, time: b.time }; }
  if (PRIMARIES.includes(l.primary as GunId)) out.loadout.primary = l.primary as GunId;
  if (SIDEARMS.includes(l.sidearm as GunId)) out.loadout.sidearm = l.sidearm as GunId;
  if (Array.isArray(l.gear)) for (const i of [0, 1] as const) if (GEARS.includes(l.gear[i] as GearId)) out.loadout.gear[i] = l.gear[i];
  return out;
}
export function loadProgress(): Progress { return parseProgress(read(SAVE)); }
export function saveProgress(p: Progress): void { put(SAVE, p); }
/** 기록이 하나도 없고 튜토리얼을 본 적이 없으면 임무보다 튜토리얼을 먼저 보여 준다. */
export function needsTutorial(p: Progress): boolean { return p.tutorial === 'none' && !p.best[1] && !p.best[2]; }
/** 임무 2는 임무 1을 깨면 열린다. */
export function unlocked(p: Progress, id: 1 | 2): boolean { return id === 1 || !!p.best[1]; }
/** 등급이 더 높거나, 같은 등급에서 더 빠르면 기록을 바꾸고 true를 돌려준다. */
export function record(p: Progress, id: 1 | 2, grade: Grade, time: number): boolean {
  const b = p.best[id], d = b ? RANK.indexOf(grade) - RANK.indexOf(b.grade) : 1;
  if (b && (d < 0 || (d === 0 && time >= b.time))) return false;
  p.best[id] = { grade, time }; return true;
}
