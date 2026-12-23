import { describe, expect, it } from 'vitest';
import { Bot } from '../src/sim/bot';
import { World, grade } from '../src/sim/world';

function play(style: 'stealth' | 'assault', seed: number): World {
  const w = new World(seed), b = new Bot(w, style);
  while (w.s.done === 'play' && w.s.tick < 60 * 300) { w.step(b.next()); w.ev.length = 0; }
  return w;
}
describe('자동 조종으로 임무 완료', () => {
  it('(가) 발각 0회로 잠입해 끝낸다', () => {
    const w = play('stealth', 1);
    expect(w.s.done).toBe('win'); expect(w.s.defused).toBe(true);
    expect(w.s.stats.spotted).toBe(0); expect(grade(w.s)).toBe('유령');
    console.log('잠입', JSON.stringify(w.s.stats));
  });
  it('(나) 총격전으로 끝낸다', () => {
    const w = play('assault', 5);
    expect(w.s.done).toBe('win'); expect(w.s.stats.spotted).toBeGreaterThan(0); expect(w.s.stats.kills).toBeGreaterThanOrEqual(6); expect(grade(w.s)).toBe('돌격');
    console.log('총격전', JSON.stringify(w.s.stats));
  });
  it('같은 시드와 같은 입력이면 결과가 같다', () => {
    const a = play('assault', 5), b = play('assault', 5);
    expect(JSON.stringify(a.s)).toBe(JSON.stringify(b.s));
  });
  it('시드를 바꿔도 10회 모두 끝까지 깬다', () => {
    const bad: string[] = [];
    for (let seed = 1; seed <= 5; seed++) for (const st of ['stealth', 'assault'] as const) { const w = play(st, seed); if (w.s.done !== 'win' || (st === 'stealth' && w.s.stats.spotted > 0)) bad.push(st + seed + ':' + w.s.done + ':' + w.s.stats.spotted); }
    expect(bad).toEqual([]);
  });
});
