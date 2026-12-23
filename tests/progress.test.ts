import { beforeEach, describe, expect, it } from 'vitest';
import { loadProgress, needsTutorial, parseProgress, record, saveProgress, unlocked } from '../src/settings';

const mem = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); } } });
beforeEach(() => mem.clear());

describe('진행 상황 저장', () => {
  it('처음에는 기본 장비이고 임무 2가 잠겨 있다', () => { const p = loadProgress(); expect(p.loadout).toEqual({ primary: 'rifle', sidearm: 'pistol', gear: ['flash', 'medkit'] }); expect(unlocked(p, 1)).toBe(true); expect(unlocked(p, 2)).toBe(false); });
  it('임무 1을 깨면 임무 2가 열리고, 다시 불러와도 남아 있다', () => {
    const p = loadProgress(); expect(record(p, 1, '돌격', 90)).toBe(true); p.loadout = { primary: 'dmr', sidearm: 'heavy', gear: ['smoke', 'smoke'] }; saveProgress(p);
    const q = loadProgress(); expect(q).toEqual(p); expect(unlocked(q, 2)).toBe(true);
  });
  it('등급이 높거나 같은 등급에서 빠를 때만 기록을 바꾼다', () => { const p = loadProgress(); record(p, 1, '그림자', 90); expect(record(p, 1, '돌격', 10)).toBe(false); expect(record(p, 1, '그림자', 95)).toBe(false); expect(record(p, 1, '그림자', 80)).toBe(true); expect(record(p, 1, '유령', 200)).toBe(true); expect(p.best[1]).toEqual({ grade: '유령', time: 200 }); });
  it('0.1.0에서 저장한 기록, 장비, 임무 2 잠금 해제를 그대로 읽고 튜토리얼을 강제로 띄우지 않는다', () => {
    const old = { best: { 1: { grade: '그림자', time: 91.2 } }, loadout: { primary: 'smg', sidearm: 'heavy', gear: ['smoke', 'plate'] } };
    mem.set('lights-out-ops-progress', JSON.stringify(old)); const p = loadProgress();
    expect(p).toEqual({ ...old, tutorial: 'none' }); expect(unlocked(p, 2)).toBe(true); expect(needsTutorial(p)).toBe(false);
  });
  it('기록이 없고 튜토리얼을 본 적이 없을 때만 튜토리얼을 먼저 보여 준다', () => {
    const p = loadProgress(); expect(needsTutorial(p)).toBe(true); p.tutorial = 'seen'; saveProgress(p); expect(needsTutorial(loadProgress())).toBe(false); p.tutorial = 'done'; saveProgress(p); expect(loadProgress().tutorial).toBe('done');
  });
  it('저장된 값이 망가져도 기본값으로 시작한다', () => {
    mem.set('lights-out-ops-progress', '{깨진 값'); expect(loadProgress().best).toEqual({});
    const p = parseProgress({ best: { 1: { grade: '없음', time: 3 }, 2: null }, loadout: { primary: 'pistol', sidearm: 'x', gear: ['decoy', 'zzz'] } });
    expect(p.best).toEqual({}); expect(p.loadout).toEqual({ primary: 'rifle', sidearm: 'pistol', gear: ['decoy', 'medkit'] });
  });
});
