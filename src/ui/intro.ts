import type { AudioEngine } from '../audio/engine';
import { HQ } from '../audio/lines';
import type { FrameOpts, Stage } from '../render/renderer';
import { DT, VISION } from '../sim/config';
import { detectRate } from '../sim/detection';
import { TAU, clamp, dist, lerp } from '../sim/math';
import { emptyInput } from '../sim/types';
import { collectVisible } from '../sim/vision';
import type { World } from '../sim/world';
import { el } from './hud';

/** 사격장 전체가 들어오는 카메라 위치와 주인공의 자리 */
const CAM = { x: 12, y: 5.6 }, HERO = { x: 6.5, y: 5 };
/** 지도 전체를 덮는 시야 거리 */
const ALL = 24;
/** key는 자막에서 색을 넣을 낱말, min은 화면 변화를 끝까지 보여 주는 데 필요한 시간(초)이다. */
const CUTS = [
  { id: 'tut_intro_1', key: '전체', min: 4 }, { id: 'tut_intro_2', key: '현장', min: 4.5 }, { id: 'tut_intro_3', key: '네 눈', min: 7 },
  { id: 'tut_intro_4', key: '소리', min: 6.5 }, { id: 'tut_intro_5', key: '어두운 곳', min: 7 }, { id: 'tut_intro_6', key: '불', min: 4 },
];
/** k가 a에서 b로 가는 동안 0에서 1로 부드럽게 바뀐다. */
function ease(k: number, a: number, b: number): number { const u = clamp((k - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }

/** 튜토리얼 소개 장면. 실제 게임의 시야 계산을 그대로 쓰면서 시야각과 거리만 직접 바꾼다. */
export class Intro {
  private root: HTMLElement; private line: HTMLElement; private i = -1; private t = 0; private len = 1; private acc = 0; private off = 0; private over = false;
  private stage: Stage = { outside: 1, lux: 0, edge: 0, focus: null };

  constructor(host: HTMLElement, private w: World, private audio: AudioEngine, private snap: () => void, private end: () => void, skip: () => void) {
    this.root = el('div', 'intro', '<div class="black"></div><h1>소<span>등</span></h1><p></p><button class="act">건너뛰기</button>');
    this.line = this.root.querySelector('p') as HTMLElement;
    this.root.addEventListener('pointerdown', () => this.next());
    const b = this.root.querySelector('button') as HTMLElement;
    b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', () => { this.audio.ui('ui_tap'); skip(); });
    host.appendChild(this.root);
    Object.assign(w.s.player, HERO, { ang: 0, crouch: false });
    for (const e of w.s.enemies) if (e.id > 2) { e.dead = true; e.x = e.y = -50; }
    this.next();
  }
  close(): void { this.over = true; this.root.remove(); }
  /** 지금 보여 주는 컷 번호(0부터)와 진행도. 검증에 쓴다. */
  get at(): { cut: number; k: number } { return { cut: this.i, k: this.t / this.len }; }

  /** 다음 컷을 처음 상태부터 시작한다. 화면을 눌러 건너뛰어도 앞 컷의 끝과 같은 상태가 된다. */
  next(): void {
    if (this.over) return;
    if (this.i >= CUTS.length - 1) { this.over = true; this.end(); return; }
    this.i++; this.t = 0; this.off = 0;
    const c = CUTS[this.i], text = HQ[c.id], s = this.w.s, [a, b, d] = s.enemies;
    this.len = Math.max(c.min, this.audio.hqLength(c.id) + 0.4);
    this.line.innerHTML = text.replace(c.key, () => '<b>' + c.key + '</b>'); this.root.classList.toggle('last', this.i === 5);
    this.audio.hq(c.id);
    for (let k = 0; k < s.lamps.length; k++) { s.lamps[k].on = this.i < 2 || k < 2 || k > 5; s.lamps[k].broken = this.i === 5 && k === 0; }
    a.grabbed = false; a.meter = 0; a.mode = 'patrol'; a.sees = false;
    if (this.i >= 3) for (const e of [b, d]) { e.dead = true; e.x = e.y = -50; }
    if (this.i === 3) Object.assign(a, { x: 10.4, y: 3, ang: 0, route: [10.4, 3, 0.1, 12.6, 3, 0.1], routeI: 0, wait: 0.05, path: [] });
    if (this.i === 4) Object.assign(a, { x: 12.6, y: 5, ang: Math.PI, grabbed: true });
    this.w.ev.push({ t: 'lights' }); this.pose(0);
  }

  update(dt: number): FrameOpts {
    if (!this.over) {
      this.t += dt; this.acc = Math.min(0.1, this.acc + dt);
      while (this.acc >= DT) { this.acc -= DT; this.snap(); this.tick(); }
      if (this.t >= this.len) this.next();
    }
    return { alpha: this.acc / DT, throwAt: null, free: false, camX: CAM.x, camY: CAM.y, dt, stage: this.stage };
  }
  private tick(): void {
    const w = this.w, s = w.s;
    s.grace = 1; for (const e of s.enemies) { e.idleT = 9; e.speakCd = 9; }
    w.step(emptyInput());
    this.pose(this.t / this.len); w.options = [];
  }
  /** 컷의 진행도 k에 맞춰 시야, 조명, 인물의 상태를 정한다. */
  private pose(k: number): void {
    const w = this.w, s = w.s, p = s.player, g = this.stage, e = s.enemies[0];
    p.x = HERO.x; p.y = HERO.y; p.fovHalf = VISION.half; p.range = VISION.range; p.ang = 0; g.outside = 0; g.lux = 0; g.edge = 0; g.focus = null;
    if (this.i === 0) { p.fovHalf = Math.PI; p.range = ALL; g.outside = 1; g.lux = 0.4; }
    else if (this.i === 1) {
      const u = ease(k, 0.1, 0.95); p.fovHalf = Math.PI; p.range = ALL; g.outside = lerp(1, 0.5, u); g.lux = 0.4 * (1 - u); g.edge = u * 0.8;
      // 바깥쪽 전등부터 하나씩 끈다.
      while (this.off < 4 && k > 0.16 + this.off * 0.17) { const n = [4, 3, 5, 2][this.off++]; s.lamps[n].on = false; w.ev.push({ t: 'lights' }); w.sfx('breaker_off', p.x, p.y, 0.35); }
    } else if (this.i === 2) {
      // 전체에서 360도로, 이어서 앞쪽 부채꼴로 좁힌다.
      const u = ease(k, 0, 0.46), v = ease(k, 0.44, 0.88);
      p.range = lerp(ALL, VISION.range, u); p.fovHalf = lerp(Math.PI, VISION.half, v); g.outside = 0.5 * (1 - ease(k, 0, 0.4)); g.edge = 0.8 * (1 - ease(k, 0.1, 0.5));
    } else if (this.i === 3) {
      p.ang = ease(k, 0.22, 0.72) * TAU * 0.3;
      g.focus = { x: e.x, y: e.y, r: 3.4, a: 0.5 * ease(k, 0, 0.12) };
    } else if (this.i === 4) {
      p.ang = TAU * 0.3 * (1 - ease(k, 0, 0.1));
      const lit = !s.lamps[0].broken;
      if (lit && k > 0.55) w.breakLamp(0);
      if (lit) { if (k > 0.14) e.meter = Math.min(0.86, e.meter + detectRate(dist(e.x, e.y, p.x, p.y), 0, w.lightAt(p.x, p.y), false, 0) * DT); e.sees = k > 0.14; e.ang = Math.PI; }
      else { e.sees = false; e.mode = 'suspicious'; e.meter = Math.max(0.04, e.meter - 0.35 * DT); e.ang = Math.PI + ease(k, 0.62, 0.9) * 1.3; }
      g.focus = { x: p.x, y: p.y, r: 4.6, a: 0.4 * ease(k, 0, 0.12) };
    }
    collectVisible(s, w.draw);
    // 시야 밖이 비쳐 보이는 동안에는 벽 뒤의 적도 그린다.
    if (g.outside > 0) w.draw.enemies = s.enemies.filter(q => !q.dead).map(q => q.id);
  }
}
