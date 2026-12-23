import { describe, expect, it } from 'vitest';
import { Bot } from '../src/sim/bot';
import { emptyInput } from '../src/sim/types';
import { World } from '../src/sim/world';

/** 난이도 측정용. 오래 걸려서 BALANCE=1을 줄 때만 돌린다. 결과표를 출력하고, 시간 안에 끝나지 않은 판의 수를 함께 센다. 난이도 기준을 정하지는 않는다. */
const MAX_DEATHS = 15, MAX_MIN = 12;
function play(id: 1 | 2, style: 'stealth' | 'assault', seed: number, info: 'all' | 'seen' | 'human'): { ok: boolean; t: number; sp: number; d: number; k: number; vip: number; at: string } {
  const w = new World(seed, id);
  // 같은 시각에 출발하면 시드를 바꿔도 거의 같은 판이 되므로, 시드마다 출발을 1초씩 늦춘다.
  for (let k = 0; k < (seed - 1) * 60; k++) { w.step(emptyInput()); w.ev.length = 0; }
  const b = new Bot(w, style, info);
  let vip = 0;
  // 되돌린 뒤 난수를 바꾼다. 바꾸지 않으면 자동 조종이 같은 자리에서 똑같이 죽기를 되풀이한다.
  while (w.s.done !== 'win' && w.s.stats.deaths < MAX_DEATHS && w.s.stats.time < MAX_MIN * 60) {
    if (w.s.done === 'dead') { if (w.s.failed === 'vip') vip++; w.restore(); b.restart(); w.ev.length = 0; w.s.rng = (w.s.rng + 7919 * w.s.stats.deaths) >>> 0; }
    w.step(b.next()); b.hear(w.ev); w.ev.length = 0;
  }
  const s = w.s.stats;
  return { ok: w.s.done === 'win', t: s.time, sp: s.spotted, d: s.deaths, k: s.kills + s.takedowns, vip, at: w.s.player.x.toFixed(1) + ',' + w.s.player.y.toFixed(1) };
}
const med = (a: number[]): number => { const b = [...a].sort((x, y) => x - y); return (b[4] + b[5]) / 2; };
describe.skipIf(!import.meta.env.BALANCE)('정보를 제한한 자동 조종', () => {
  for (const id of [1, 2] as const) for (const style of ['stealth', 'assault'] as const) it('임무 ' + id + ' ' + style, () => {
    const rows: string[] = [];
    for (const info of ['all', 'seen', 'human'] as const) {
      const r = Array.from({ length: 10 }, (_, i) => play(id, style, i + 1, info));
      rows.push([id, style, info, '완료 ' + r.filter(q => q.ok).length, '무발각 ' + r.filter(q => q.ok && q.sp === 0).length, '발각 ' + r.map(q => q.sp).join(' ') + ' (중앙 ' + med(r.map(q => q.sp)) + ')', '사망 ' + r.map(q => q.d).join(' ') + ' (중앙 ' + med(r.map(q => q.d)) + ', 기술자 ' + r.reduce((a, q) => a + q.vip, 0) + ')', '초 ' + r.map(q => Math.round(q.t)).join(' ') + ' (중앙 ' + Math.round(med(r.map(q => q.t))) + ')', '쓰러뜨린 적 ' + med(r.map(q => q.k)), r.filter(q => !q.ok).map(q => '미완료 위치 ' + q.at).join(' ')].join(' | '));
    }
    console.log(rows.join('\n')); expect(rows.length).toBe(3);
  }, 240000);
});
