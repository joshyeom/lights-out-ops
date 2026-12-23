import { DT, GUNS, PLAYER } from './config';
import { los } from './geom';
import { exitZone, lamps, start } from './map';
import { DEG, angDiff, dist } from './math';
import { pointVisible } from './vision';
import { newEnemy, type World } from './world';

export const STEPS = ['move', 'aim', 'fire', 'lamp', 'crouch', 'kill', 'nvg', 'throw', 'done'] as const;
export type StepId = (typeof STEPS)[number];
/** 강조할 버튼. 빈 문자열이면 강조할 버튼이 없다. */
export type Cue = '' | 'crouch' | 'nvg' | 'ctx0' | 'gear0';
/** 사격장 전등의 수. 지도에서 앞쪽 번호를 쓴다. */
const RANGE_LAMPS = 6;
const GOAL = { x: 12, y: 5 }, TARGETS = [{ x: 21.3, y: 3.2 }, { x: 21.3, y: 5 }, { x: 21.3, y: 6.8 }];
/** 적이 나오는 단계에서 들켰을 때 돌아가는 곳과 그 단계의 적 */
const BACK: Partial<Record<StepId, { x: number; y: number; ang: number; foe: number }>> = { kill: { x: 21.6, y: 5, ang: 0, foe: 3 }, throw: { x: 40.2, y: 16, ang: Math.PI, foe: 4 } };

/** 튜토리얼 연습을 진행한다. World.step 다음에 step을 한 번씩 부른다. */
export class Tutorial {
  private i = -1;
  private aimT = 0; private walked = 0; private base = 0; private refill = 0; private redo = 0;
  private lx = 0; private ly = 0;
  cue: Cue = '';
  /** 화면에 띄울 짧은 말. main이 읽고 지운다. */
  notes: { text: string; good: boolean }[] = [];
  /** 출구에 도착했는지 */ finished = false;
  /** 들켜서 되돌아간 횟수 */ caught = 0;

  constructor(private w: World) {
    const s = w.s;
    for (const e of s.enemies) { e.dead = true; e.x = e.y = -50; }
    s.player.x = start.x; s.player.y = start.y; s.player.ang = start.ang;
    w.targets = TARGETS.map(t => ({ ...t, hit: 0 }));
    this.next();
  }
  get id(): StepId { return STEPS[Math.min(this.i, STEPS.length - 1)]; }

  private next(): void {
    const w = this.w, s = w.s, p = s.player;
    if (this.i >= 0) this.notes.push({ text: '좋아요', good: true });
    this.i++; this.aimT = 0; this.walked = 0; this.redo = 0; this.lx = p.x; this.ly = p.y;
    const id = this.id;
    if (id === 'aim' || id === 'fire') for (const t of w.targets) t.hit = 0;
    else if (id === 'lamp') {
      // 앞 단계에서 전등을 모두 깼으면 다시 켠다.
      if (s.lamps.slice(0, RANGE_LAMPS).every(l => l.broken)) { for (let k = 0; k < RANGE_LAMPS; k++) s.lamps[k].broken = false; w.ev.push({ t: 'lights' }); }
      this.base = s.lamps.filter(l => l.broken).length;
    } else if (id === 'kill') { this.open(0); this.spawn(); this.base = s.stats.knifed; }
    else if (id === 'nvg') this.open(1);
    else if (id === 'throw') { this.open(2); this.spawn(); }
    else if (id === 'done') this.open(3);
    w.hq('tut_' + id); this.point();
  }
  private open(i: number): void { this.w.s.doors[i].locked = false; this.w.useDoor(i, true, 1.5, false); }
  /** 이 단계의 적을 제자리에 다시 세운다. */
  private spawn(): void {
    const b = BACK[this.id], s = this.w.s; if (!b) return;
    Object.assign(s.enemies[b.foe], newEnemy(b.foe));
    s.corpses = s.corpses.filter(c => c.id !== b.foe); s.player.drag = -1;
  }
  /** 단계의 시작 위치로 되돌린다. */
  private again(spotted: boolean): void {
    const w = this.w, s = w.s, p = s.player, b = BACK[this.id]; if (!b) return;
    this.spawn(); this.redo = 0;
    p.x = b.x; p.y = b.y; p.ang = b.ang; p.act = null; p.holdRef = -1; p.white = 0; p.speed = 0; p.noise = 0;
    s.bullets = []; s.grenades = []; s.smokes = []; s.engaged = false; s.fightT = 0; s.spottedCd = 0; s.grace = 1; w.options = [];
    w.ev.push({ t: 'restore' }, { t: 'lights' });
    if (spotted) { this.caught++; w.hq('tut_spotted'); this.notes.push({ text: '들켰어요', good: false }); }
  }

  step(): void {
    const w = this.w, s = w.s, p = s.player, id = this.id, b = BACK[id];
    if (this.finished) return;
    // 훈련 중에는 죽지 않고, 탄약과 섬광탄이 떨어지면 다시 채운다.
    p.hp = PLAYER.hp;
    for (const k of [0, 1] as const) { const m = GUNS[p.guns[k]].mag; if (p.reserve[k] < m) p.reserve[k] = m * 2; }
    if (p.gearN[0] <= 0 && s.grenades.length === 0) { this.refill += DT; if (this.refill > 0.8) { p.gearN[0] = 2; this.refill = 0; } } else this.refill = 0;
    if (id !== 'fire') for (const t of w.targets) if (t.hit > 0) t.hit = Math.max(0, t.hit - DT);

    if (id === 'done') { const e = s.enemies[4]; if (!e.dead) { e.blind = 1; e.mode = 'patrol'; e.meter = 0; } }
    else if (b && s.enemies.some(e => !e.dead && e.mode === 'combat')) { this.again(true); this.point(); return; }
    if (this.redo > 0) { this.redo -= DT; if (this.redo <= 0) this.again(false); this.point(); return; }

    if (p.crouch) this.walked += dist(p.x, p.y, this.lx, this.ly);
    this.lx = p.x; this.ly = p.y;
    const on = p.aiming && w.targets.some(t => t.hit <= 0 && pointVisible(s, t.x, t.y) && Math.abs(angDiff(p.ang, Math.atan2(t.y - p.y, t.x - p.x))) < 8 * DEG);
    this.aimT = Math.max(0, this.aimT + (on ? DT : -DT));
    const ok = id === 'move' ? dist(p.x, p.y, GOAL.x, GOAL.y) < 0.9
      : id === 'aim' ? this.aimT >= 0.4
      : id === 'fire' ? w.targets.every(t => t.hit > 0)
      : id === 'lamp' ? s.lamps.filter(l => l.broken).length > this.base
      : id === 'crouch' ? this.walked >= 3
      : id === 'kill' ? s.stats.knifed > this.base
      : id === 'nvg' ? p.nvg && p.x > 38.8 && p.y > 14.2
      : id === 'throw' ? !s.enemies[4].dead && s.enemies[4].blind > 0
      : p.x > exitZone.x0 && p.x < exitZone.x1 && p.y > exitZone.y0 && p.y < exitZone.y1;
    if (ok) { if (id === 'done') { this.finished = true; w.guide = null; this.cue = ''; w.aids = []; } else this.next(); return; }
    // 적을 다른 방법으로 쓰러뜨리면 잠시 뒤 적을 다시 세운다.
    if (b && s.enemies[b.foe].dead) { this.redo = 0.9; this.notes.push({ text: id === 'kill' ? '앉아서 등 뒤로 다가가 암살하세요' : '섬광탄을 던져 보세요', good: false }); }
    this.point();
  }

  /** 지금 누를 버튼이나 갈 곳 하나를 정한다. */
  private point(): void {
    const w = this.w, s = w.s, p = s.player, id = this.id;
    this.cue = ''; w.guide = null; w.aids = [];
    const up = w.targets.filter(t => t.hit <= 0);
    if (id === 'aim' || id === 'fire') { for (const t of up) if (pointVisible(s, t.x, t.y)) w.aids.push(t); }
    if (p.act) return;
    if (id === 'move') w.guide = GOAL;
    else if (id === 'aim') w.guide = up[1] ?? up[0] ?? null;
    else if (id === 'fire') w.guide = up[0] ?? null;
    else if (id === 'lamp') { const k = this.lamp(); if (k) { w.guide = k; w.aids.push(k); } }
    else if (id === 'crouch') { if (!p.crouch) this.cue = 'crouch'; }
    else if (id === 'kill') { if (w.options[0]?.kind === 'takedown') this.cue = 'ctx0'; else if (!p.crouch) this.cue = 'crouch'; else w.guide = s.enemies[3]; }
    else if (id === 'nvg') { if (!p.nvg && p.x > 38.5) this.cue = 'nvg'; else w.guide = p.x < 38.5 && p.y < 11 ? { x: 40, y: 8 } : p.y < 10.9 ? { x: 42.6, y: 11.4 } : p.y < 13.5 ? { x: 40, y: 14 } : { x: 40, y: 16 }; }
    else if (id === 'throw') { const e = s.enemies[4]; if (dist(p.x, p.y, e.x, e.y) < 9.5 && los(p.x, p.y, e.x, e.y, false)) this.cue = 'gear0'; else w.guide = { x: 36.6, y: 15.8 }; }
    else w.guide = { x: (exitZone.x0 + exitZone.x1) / 2, y: (exitZone.y0 + exitZone.y1) / 2 };
  }
  /** 가까우면서 벽에 가리지 않은 사격장 전등 */
  private lamp(): { x: number; y: number } | null {
    const p = this.w.s.player; let best = 1e9, out: { x: number; y: number } | null = null;
    lamps.slice(0, RANGE_LAMPS).forEach((l, k) => { const d = dist(p.x, p.y, l.x, l.y); if (!this.w.s.lamps[k].broken && d > 1 && d < best && los(p.x, p.y, l.x, l.y, false)) { best = d; out = { x: l.x, y: l.y }; } });
    return out;
  }
}
