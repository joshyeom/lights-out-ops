import { DT } from '../sim/config';
import { DEG, angDiff, clamp } from '../sim/math';
import { emptyInput, type Input, type Player } from '../sim/types';

const MOVE_R = 54, AIM_ON = 12, AIM_R = 62;
/** 손가락을 HOLD_MS 넘게 STILL_PX 안에 두면 연사한다. TAP_MS 안에 떼면 탭이다. */
const HOLD_MS = 180, STILL_PX = 2, TAP_MS = 220;
/** 조준하던 손을 뗀 뒤 자세를 유지하는 시간, 조준 없이 쏜 뒤 자세를 유지하는 시간, 몸이 돌기를 기다리는 시간의 상한(초) */
const KEEP = 1.2, LINGER = 0.35, TURN_MAX = 0.25, ALIGNED = 3 * DEG;
type Edge = 'crouch' | 'nvg' | 'swap' | 'reload' | 'medkit';
interface Stick { id: number; x: number; y: number; dx: number; dy: number; root: HTMLElement; knob: HTMLElement }
/** 조준 쪽 화면에 닿은 손가락. drag는 끌어서 조준하는 중, held는 누른 채 연사하는 중이다. t0은 닿은 시각, ax, ay, at은 마지막으로 멈춘 위치와 시각, shot은 이 손가락으로 이미 연사했는지다. */
interface Finger { id: number; t0: number; shot: boolean; x: number; y: number; cx: number; cy: number; ax: number; ay: number; at: number; drag: boolean; held: boolean; mark: HTMLElement | null }
export interface Foe { id: number; x: number; y: number }

/** 터치, 키보드, 마우스를 시뮬레이션 입력 하나로 모은다. 손가락마다 pointerId를 따로 추적한다. */
export class Controls {
  enabled = false; leftHanded = false;
  usingTouch = matchMedia('(pointer: coarse)').matches;
  private move: Stick; private aim: Stick;
  private edges = new Set<Edge>();
  private act = [new Set<number>(), new Set<number>()];
  private keys = new Set<string>();
  private mouse = { x: 0, y: 0, l: false, r: false, seen: false };
  /** 끌고 있는 장비 칸 */ private slot: 0 | 1 = 0; private flashId = -1; private flashKey = false; private flashAt = { x: 0, y: 0 }; private flashMoved = false;
  private throwOut: { x: number; y: number; slot: 0 | 1 } | null = null;
  private last = { x: 1, y: 0 };
  private fingers: Finger[] = [];
  /** 아직 쏘지 못한 탭의 수, 몸이 돌기를 기다린 시간, 조준 자세를 유지할 남은 시간 */
  private taps = 0; private turnT = 0; private keepT = 0;
  /** 조준하지 않고 쏠 때의 방향. foe가 -1이면 바라보던 방향 ang로 쏜다. */
  private snap: { foe: number; ang: number; t: number } | null = null;
  /** 연사하는 손가락이 첫 발을 쏠 준비가 됐는지 */ private burst = false;
  now: () => number = () => performance.now();
  onPause: () => void = () => {}; onMap: () => void = () => {};
  /** 화면 좌표를 지도 좌표로 바꾼다. main이 넣어 준다. */
  toWorld: (cx: number, cy: number) => { x: number; y: number } = () => ({ x: 0, y: 0 });
  playerAt: () => Pick<Player, 'x' | 'y' | 'ang' | 'cd' | 'swap' | 'reload' | 'med' | 'act'> = () => ({ x: 0, y: 0, ang: 0, cd: 0, swap: 0, reload: 0, med: 0, act: null });
  /** 지금 화면에 보이는 적. 조준하지 않고 쏠 때 이 중에서만 고른다. */
  foes: () => Foe[] = () => [];
  /** 장비 칸에 남은 수와 쓰는 방법. 방탄판처럼 저절로 쓰이는 장비는 none이다. */
  gear: (slot: 0 | 1) => { n: number; use: 'throw' | 'tap' | 'none' } = () => ({ n: 0, use: 'none' });

  constructor(private pad: HTMLElement) {
    const mk = (cls: string): Stick => {
      const root = document.createElement('div'); root.className = 'stick ' + cls; const knob = document.createElement('i'); root.appendChild(knob); pad.appendChild(root);
      return { id: -1, x: 0, y: 0, dx: 0, dy: 0, root, knob };
    };
    this.move = mk('move'); this.aim = mk('aim');
    window.addEventListener('pointerdown', e => { this.usingTouch = e.pointerType !== 'mouse'; }, { capture: true });
    pad.addEventListener('pointerdown', e => this.down(e));
    // 기본 동작을 막아야 브라우저가 처음 몇 px의 움직임을 숨기지 않는다. 느리게 끌기와 가만히 누르기를 구분하는 데 필요하다.
    pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    window.addEventListener('pointermove', e => this.moved(e));
    for (const t of ['pointerup', 'pointercancel'] as const) window.addEventListener(t, e => this.up(e));
    for (const t of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart']) document.addEventListener(t, e => e.preventDefault());
    document.addEventListener('touchmove', e => { if (!(e.target as HTMLElement).closest('.scroll, input')) e.preventDefault(); }, { passive: false });
    document.addEventListener('dblclick', e => e.preventDefault());
    window.addEventListener('keydown', e => this.key(e, true)); window.addEventListener('keyup', e => this.key(e, false));
    window.addEventListener('blur', () => this.release());
  }
  release(): void {
    this.end(this.move); this.end(this.aim); for (const f of this.fingers) f.mark?.remove(); this.fingers.length = 0; this.taps = 0; this.keepT = 0; this.snap = null; this.burst = false; this.keys.clear(); this.act[0].clear(); this.act[1].clear(); this.mouse.l = this.mouse.r = false; this.flashId = -1; this.flashKey = false; this.edges.clear(); this.throwOut = null;
  }
  private down(e: PointerEvent): void {
    if (!this.enabled) return;
    if (e.pointerType === 'mouse') { this.usingTouch = false; this.mouse.seen = true; this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (e.button === 0) this.mouse.l = true; if (e.button === 2) this.mouse.r = true; return; }
    this.usingTouch = true;
    const leftSide = e.clientX < innerWidth * 0.46, x = e.clientX, y = e.clientY;
    if (leftSide === this.leftHanded) { this.fingers.push({ id: e.pointerId, t0: this.now(), shot: false, x, y, cx: x, cy: y, ax: x, ay: y, at: this.now(), drag: false, held: false, mark: null }); return; }
    if (this.move.id === -1) this.begin(this.move, e.pointerId, x, y);
  }
  private begin(s: Stick, id: number, x: number, y: number): void { s.id = id; s.x = x; s.y = y; s.dx = s.dy = 0; s.root.style.left = x + 'px'; s.root.style.top = y + 'px'; s.root.classList.add('on'); this.knob(s); }
  /** 쏜 손가락 자리에 짧은 표시를 남긴다. */
  private mark(f: Finger): HTMLElement { const m = document.createElement('div'); m.className = 'shot'; m.style.left = f.cx + 'px'; m.style.top = f.cy + 'px'; this.pad.appendChild(m); return m; }
  private moved(e: PointerEvent): void {
    if (e.pointerType === 'mouse') { this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (this.enabled) this.mouse.seen = true; }
    if (e.pointerId === this.flashId) { this.flashAt.x = e.clientX; this.flashAt.y = e.clientY; this.flashMoved = true; }
    const f = this.fingers.find(q => q.id === e.pointerId);
    if (f) {
      f.cx = e.clientX; f.cy = e.clientY;
      if (Math.hypot(f.cx - f.ax, f.cy - f.ay) > STILL_PX) { f.ax = f.cx; f.ay = f.cy; f.at = this.now(); }
      if (!f.held && !f.drag && Math.hypot(f.cx - f.x, f.cy - f.y) > AIM_ON) { f.drag = true; if (this.aim.id === -1) this.begin(this.aim, f.id, f.x, f.y); }
      if (f.mark) { f.mark.style.left = f.cx + 'px'; f.mark.style.top = f.cy + 'px'; }
    }
    for (const s of [this.move, this.aim]) if (s.id === e.pointerId) { s.dx = e.clientX - s.x; s.dy = e.clientY - s.y; this.knob(s); }
  }
  private knob(s: Stick): void {
    const d = Math.hypot(s.dx, s.dy), R = s === this.move ? MOVE_R : AIM_R, k = d > R ? R / d : 1;
    s.knob.style.transform = 'translate(' + (s.dx * k).toFixed(1) + 'px,' + (s.dy * k).toFixed(1) + 'px)';
    if (s === this.move) s.root.classList.toggle('hot', d >= MOVE_R * 0.82);
  }
  private end(s: Stick): void { s.id = -1; s.dx = s.dy = 0; s.root.classList.remove('on', 'hot'); s.knob.style.transform = ''; }
  private up(e: PointerEvent): void {
    if (e.pointerType === 'mouse') { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; }
    for (const s of [this.move, this.aim]) if (s.id === e.pointerId) this.end(s);
    const k = this.fingers.findIndex(q => q.id === e.pointerId);
    if (k >= 0) {
      const f = this.fingers[k]; this.fingers.splice(k, 1); f.mark?.remove();
      if (f.drag || (f.held && this.steer(f))) this.keepT = KEEP;
      // 이미 연사한 손가락은 떼면서 더 쏘지 않는다. 조금 끌다가 늦게 뗀 손가락은 조준하려던 것으로 보고 쏘지 않는다.
      else if (!f.shot && this.enabled && e.type === 'pointerup' && (f.held || this.now() - f.t0 <= TAP_MS || Math.hypot(f.cx - f.x, f.cy - f.y) <= STILL_PX * 3)) { this.taps = Math.min(2, this.taps + 1); const m = this.mark(f); window.setTimeout(() => m.remove(), 240); }
    }
    if (e.pointerId === this.flashId) { this.flashId = -1; if (this.flashMoved && e.type === 'pointerup' && !this.overFlash(e.clientX, e.clientY)) this.throwOut = { ...this.toWorld(e.clientX, e.clientY), slot: this.slot }; }
    this.act[0].delete(e.pointerId); this.act[1].delete(e.pointerId);
  }
  private flashBtn: HTMLElement | null = null;
  private overFlash(x: number, y: number): boolean { const r = this.flashBtn?.getBoundingClientRect(); return !!r && x > r.left - 6 && x < r.right + 6 && y > r.top - 6 && y < r.bottom + 6; }

  private key(e: KeyboardEvent, on: boolean): void {
    const k = e.code;
    if (on && !e.repeat) {
      if (k === 'Escape' || k === 'KeyP') this.onPause();
      if (k === 'KeyM') this.onMap();
      if (this.enabled) {
        const m: Record<string, Edge> = { KeyC: 'crouch', KeyN: 'nvg', KeyQ: 'swap', KeyR: 'reload' };
        if (m[k]) this.edges.add(m[k]);
        if ((k === 'KeyG' || k === 'KeyH') && !this.flashKey) { const s = k === 'KeyG' ? 0 : 1, g = this.gear(s); if (g.n > 0) { if (g.use === 'throw') { this.flashKey = true; this.slot = s; } else if (g.use === 'tap') this.edges.add('medkit'); } }
      }
    }
    if (!on && k === (this.slot === 0 ? 'KeyG' : 'KeyH') && this.flashKey) { this.flashKey = false; if (this.enabled) this.throwOut = { ...this.toWorld(this.mouse.x, this.mouse.y), slot: this.slot }; }
    if (on) this.keys.add(k); else this.keys.delete(k);
    if (this.enabled && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault();
    if (on && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(k)) this.usingTouch = false;
  }

  /** 누르는 순간 한 번만 처리하는 버튼 */
  bindTap(el: HTMLElement, edge: Edge | (() => void)): void {
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (e.pointerType !== 'mouse') this.usingTouch = true; el.classList.add('down'); navigator.vibrate?.(8); if (typeof edge === 'function') edge(); else if (this.enabled) this.edges.add(edge); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, () => el.classList.remove('down'));
  }
  /** 누르고 있는 동안 이어지는 상황 버튼 */
  bindHold(el: HTMLElement, slot: 0 | 1): void {
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); this.act[slot].add(e.pointerId); navigator.vibrate?.(8); });
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, e => { if (!this.act[slot].has((e as PointerEvent).pointerId)) el.classList.remove('down'); });
  }
  /** 장비 버튼. 던지는 장비는 끌어서 던지고, 구급낭은 누르면 바로 쓴다. */
  bindGear(el: HTMLElement, slot: 0 | 1): void {
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); const g = this.gear(slot); if (!this.enabled || g.n <= 0) return; this.usingTouch = e.pointerType !== 'mouse'; if (g.use !== 'throw') { if (g.use === 'tap') { this.edges.add('medkit'); el.classList.add('down'); } return; } if (this.flashId !== -1) return; this.flashBtn = el; this.slot = slot; this.flashId = e.pointerId; this.flashMoved = false; this.flashAt = { x: e.clientX, y: e.clientY }; el.classList.add('down'); try { el.releasePointerCapture(e.pointerId); } catch { /* 캡처가 없던 경우 */ } });
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => el.classList.remove('down'));
  }
  /** 장비를 던질 위치. 끌고 있지 않으면 null이다. */
  throwPreview(): { x: number; y: number } | null {
    if (!this.enabled) return null;
    let q: { x: number; y: number } | null = null;
    if (this.flashId !== -1 && this.flashMoved && !this.overFlash(this.flashAt.x, this.flashAt.y)) q = this.toWorld(this.flashAt.x, this.flashAt.y); else if (this.flashKey) q = this.toWorld(this.mouse.x, this.mouse.y);
    return q ? this.reach(q) : null;
  }
  private reach(q: { x: number; y: number }): { x: number; y: number } { const p = this.playerAt(), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, 9 / d); return { x: p.x + dx * k, y: p.y + dy * k }; }

  read(): Input {
    const i = emptyInput();
    if (!this.enabled) return i;
    const k = this.keys, m = this.move;
    if (m.id !== -1) { const d = Math.hypot(m.dx, m.dy), v = clamp(d / MOVE_R, 0, 1); if (d > 6) { i.mx = (m.dx / d) * v; i.my = (m.dy / d) * v; } }
    let kx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), ky = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { const d = Math.hypot(kx, ky), v = k.has('ShiftLeft') || k.has('ShiftRight') ? 1 : 0.76; kx = (kx / d) * v; ky = (ky / d) * v; i.mx = kx; i.my = ky; }
    if (this.usingTouch) this.touchAim(i);
    else if (this.mouse.seen) {
      const q = this.toWorld(this.mouse.x, this.mouse.y), p = this.playerAt(), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d > 0.2) { i.ax = dx / d; i.ay = dy / d; }
      i.aiming = this.mouse.r || this.mouse.l; i.fire = this.mouse.l;
    }
    i.act = this.act[0].size > 0 || k.has('KeyE'); i.act2 = this.act[1].size > 0 || k.has('KeyF');
    for (const e of this.edges) i[e] = true;
    if (this.throwOut) i.throwAt = { ...this.reach(this.throwOut), slot: this.throwOut.slot };
    return i;
  }
  /** 연사하면서 총구를 돌릴 만큼 끌었는지 */
  private steer(f: Finger): boolean { return Math.hypot(f.cx - f.x, f.cy - f.y) > AIM_ON; }
  /** 조준하지 않고 쏠 방향. 바라보는 방향에서 가장 가까운 보이는 적을 고르고, 없으면 바라보는 방향이다. */
  private pick(): { foe: number; ang: number; t: number } {
    const p = this.playerAt(); let best = 1e9, foe = -1;
    for (const e of this.foes()) { const d = Math.abs(angDiff(p.ang, Math.atan2(e.y - p.y, e.x - p.x))); if (d < best) { best = d; foe = e.id; } }
    return { foe, ang: p.ang, t: LINGER };
  }
  /** 조준 쪽 손가락을 조준과 발사로 바꾼다. 시뮬레이션 1단계마다 한 번 부른다. */
  private touchAim(i: Input): void {
    const p = this.playerAt(), now = this.now();
    for (const f of this.fingers) if (!f.held && !f.drag && now - f.at >= HOLD_MS) { f.held = true; f.mark = this.mark(f); f.mark.classList.add('hold'); }
    const held = this.fingers.some(f => f.held);
    // 끌고 있는 손가락이 먼저고, 없으면 연사하면서 끄는 손가락을 따른다.
    const a = this.fingers.find(f => f.drag) ?? this.fingers.find(f => f.held && this.steer(f));
    if (a) { const dx = a.cx - a.x, dy = a.cy - a.y, d = Math.hypot(dx, dy); if (d > 4) { this.last.x = dx / d; this.last.y = dy / d; } this.keepT = KEEP; this.snap = null; }
    else if (this.keepT > 0) { this.keepT -= DT; if (held || this.taps > 0) this.keepT = KEEP; }
    const want = held || this.taps > 0;
    if (a || this.keepT > 0) { i.ax = this.last.x; i.ay = this.last.y; }
    else {
      const foes = this.foes(), cur = this.snap;
      if (want && (!cur || (cur.foe >= 0 && !foes.some(e => e.id === cur.foe)) || (cur.foe < 0 && foes.length > 0))) { this.snap = this.pick(); this.burst = false; }
      const s = this.snap;
      if (!s) { this.burst = false; this.turnT = 0; return; }
      const e = foes.find(q => q.id === s.foe);
      if (e) s.ang = Math.atan2(e.y - p.y, e.x - p.x);
      if (want) s.t = LINGER; else if ((s.t -= DT) <= 0) { this.snap = null; this.burst = false; return; }
      i.ax = Math.cos(s.ang); i.ay = Math.sin(s.ang);
    }
    i.aiming = true; i.assist = true;
    if (!want) { this.burst = false; this.turnT = 0; return; }
    if (held && this.burst) { i.fire = true; this.taps = 0; for (const f of this.fingers) if (f.held) f.shot = true; return; }
    // 재장전이나 제압 중에 친 탭은 쏠 수 없으므로 지운다. 발사 간격과 무기 교체는 기다린다.
    if (p.reload > 0 || p.med > 0 || (p.act && p.act.kind === 'takedown')) { this.taps = 0; this.turnT = 0; return; }
    if (p.cd > DT || p.swap > DT) return;
    this.turnT += DT;
    if (Math.abs(angDiff(p.ang, Math.atan2(i.ay, i.ax))) > ALIGNED && this.turnT < TURN_MAX) return;
    i.fire = true; this.turnT = 0; if (held) { this.burst = true; for (const f of this.fingers) if (f.held) f.shot = true; } this.taps = Math.max(0, this.taps - 1);
  }
  /** 한 번 처리한 입력을 지운다. */
  consume(): void { this.edges.clear(); this.throwOut = null; }
  tapEdge(e: Edge): void { this.edges.add(e); }
}
