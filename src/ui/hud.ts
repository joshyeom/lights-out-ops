import type { AudioEngine } from '../audio/engine';
import type { Controls } from '../input/controls';
import { gunArt } from '../render/arsenal';
import { icon } from '../render/icons';
import { CAM, DARK, GEAR, GUNS } from '../sim/config';
import { brightness } from '../sim/light';
import { los } from '../sim/geom';
import { cams, indoorAt } from '../sim/map';
import type { Cue, StepId, Tutorial } from '../sim/tutorial';
import type { World } from '../sim/world';

export function el(tag: string, cls = '', html = ''): HTMLElement { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
/** 키보드를 쓸 때 버튼에 함께 보여 주는 키 */
const KEYS: Record<string, string> = { gear0: 'G', gear1: 'H', reload: 'R', nvg: 'N', crouch: 'C' };
const TIP: Partial<Record<string, string>> = { door: '길게 눌러 걷어차기', defuse: '4초 동안 누르기', unlock: '3초 동안 누르기', free: '누르고 있기' };
const WHO = { hq: '본부', eng: '기술자' } as const;

interface Hint { id: string; m: 1 | 2; touch: string; pc: string; when: (w: World) => boolean; done: (w: World) => boolean }
const start = { x: 0, y: 0 };
/** 이번 임무에서 큰 지도를 열어 봤는지 */
let mapped = false;
const nearCam = (w: World): boolean => !w.s.camsOff && cams.some((c, i) => !w.s.cams[i].broken && Math.hypot(c.x - w.s.player.x, c.y - w.s.player.y) < CAM.range && los(w.s.player.x, w.s.player.y, c.x, c.y, false));
const canThrow = (w: World): boolean => [0, 1].some(i => GEAR[w.s.player.gear[i]].thrown && w.s.player.gearN[i] > 0);
/** m은 안내를 보여 줄 임무다. 임무 2에서는 새로 나온 것만 안내한다. */
const HINTS: Hint[] = [
  { id: 'move', m: 1, touch: '왼쪽 화면을 밀어 움직이세요. 끝까지 밀면 뛰지만 발소리가 커져요.', pc: 'WASD로 움직이세요. Shift를 누르면 뛰지만 발소리가 커져요.', when: () => true, done: w => Math.hypot(w.s.player.x - start.x, w.s.player.y - start.y) > 0.8 },
  { id: 'map', m: 1, touch: '지도를 누르면 크게 볼 수 있어요.', pc: 'M을 누르면 지도를 크게 볼 수 있어요.', when: () => true, done: () => mapped },
  { id: 'aim', m: 1, touch: '오른쪽 화면을 끌면 조준하고, 톡 치면 쏴요. 누르고 있으면 연사해요.', pc: '마우스 오른쪽 버튼으로 조준하고 왼쪽 버튼으로 발사하세요.', when: () => true, done: w => w.s.player.aiming },
  { id: 'crouch', m: 1, touch: '앉으면 발소리가 나지 않고, 낮은 엄폐물 뒤에 숨을 수 있어요.', pc: 'C를 눌러 앉으면 발소리가 나지 않고, 낮은 엄폐물 뒤에 숨을 수 있어요.', when: () => true, done: w => w.s.player.crouch },
  { id: 'arc', m: 1, touch: '노란 호가 다 차면 발각돼요. 호가 가리키는 적의 시야에서 벗어나세요.', pc: '노란 호가 다 차면 발각돼요. 호가 가리키는 적의 시야에서 벗어나세요.', when: w => w.s.enemies.some(e => !e.dead && e.sees && e.meter > 0.12 && e.mode !== 'combat'), done: w => !w.s.enemies.some(e => !e.dead && e.sees && e.mode !== 'combat') },
  { id: 'door', m: 1, touch: '문은 짧게 누르면 조용히 열리고, 길게 누르면 걷어차요.', pc: '문 앞에서 E를 짧게 누르면 조용히 열리고, 길게 누르면 걷어차요.', when: w => w.options.some(o => o.kind === 'door'), done: w => w.s.doors.some(d => d.byPlayer) },
  { id: 'takedown', m: 1, touch: '앉아서 적의 등 뒤로 다가가면 암살 버튼이 나타나요. 소리가 나지 않아요.', pc: '앉아서 적의 등 뒤로 다가가 E를 누르면 소리 없이 암살해요.', when: w => w.draw.enemies.some(i => w.s.enemies[i].mode === 'patrol'), done: w => w.s.player.act?.kind === 'takedown' || w.s.corpses.length > 0 },
  { id: 'drag', m: 1, touch: '쓰러진 적은 끌어서 어두운 곳에 숨기세요. 다른 적이 보면 수색을 시작해요.', pc: '쓰러진 적은 E를 눌러 끌고 가서 어두운 곳에 숨기세요. 다른 적이 보면 수색을 시작해요.', when: w => w.options.some(o => o.kind === 'drag'), done: w => w.s.player.drag >= 0 },
  { id: 'nvg', m: 1, touch: '어두우면 야간투시경을 켜세요. 대신 시야가 좁아져요.', pc: '어두우면 N을 눌러 야간투시경을 켜세요. 대신 시야가 좁아져요.', when: w => w.s.player.light < DARK && w.s.stats.time > 14, done: w => w.s.player.nvg },
  { id: 'lamp', m: 1, touch: '전등을 쏘면 그 자리가 어두워져요. 밝은 곳보다 훨씬 늦게 발각돼요.', pc: '전등을 쏘면 그 자리가 어두워져요. 밝은 곳보다 훨씬 늦게 발각돼요.', when: w => w.s.player.light > 0.55 && w.s.stats.time > 22, done: w => w.s.lamps.some(l => l.broken) },
  { id: 'throw', m: 1, touch: '장비는 버튼에서 던질 위치까지 끌었다가 손을 떼면 던져요.', pc: '장비는 G나 H를 누른 채 마우스로 위치를 정하고 떼면 던져요.', when: w => w.s.engaged && canThrow(w), done: w => w.s.grenades.length > 0 },
  { id: 'rain', m: 2, touch: '빗소리가 바깥의 발소리와 총소리를 덮어 줘요. 실내에서는 그대로 들려요.', pc: '빗소리가 바깥의 발소리와 총소리를 덮어 줘요. 실내에서는 그대로 들려요.', when: () => true, done: w => indoorAt(w.s.player.x, w.s.player.y) },
  { id: 'camera', m: 2, touch: '카메라에 2초 동안 잡히면 적이 와요. 쏴서 부수거나 보안실에서 끄세요.', pc: '카메라에 2초 동안 잡히면 적이 와요. 쏴서 부수거나 보안실에서 끄세요.', when: nearCam, done: w => w.s.camsOff || w.s.cams.some(c => c.broken) },
  { id: 'vip', m: 2, touch: '기술자는 따라오면서 함께 앉아요. 버튼으로 기다리게 할 수 있어요.', pc: '기술자는 따라오면서 함께 앉아요. E나 F로 기다리게 할 수 있어요.', when: w => !!w.s.vip && w.s.vip.mode !== 'bound', done: w => w.s.vip?.mode === 'wait' },
];

/** 튜토리얼 단계의 이름과 안내. next는 버튼을 누른 뒤에 바꿔 보여 줄 안내다. */
const STEP: Record<StepId, { name: string; touch: string; pc: string; next?: string }> = {
  move: { name: '이동', touch: '왼쪽 화면을 밀어 움직이세요.', pc: 'WASD로 움직이세요.' },
  aim: { name: '조준', touch: '오른쪽 화면을 끌어 겨누세요.', pc: '마우스 오른쪽 버튼을 누른 채 겨누세요.' },
  fire: { name: '발사', touch: '오른쪽 화면을 톡 치면 쏴요. 누르고 있으면 연사해요.', pc: '마우스 왼쪽 버튼을 누르면 쏴요. 누르고 있으면 연사해요.' },
  lamp: { name: '불 끄기', touch: '전등을 겨누고 쏘세요.', pc: '전등을 겨누고 쏘세요.' },
  crouch: { name: '앉기', touch: '앉기 버튼을 누르세요.', pc: 'C를 눌러 앉으세요.', next: '앉은 채 움직이세요.' },
  kill: { name: '암살', touch: '적의 등 뒤로 다가가 암살 버튼을 누르세요.', pc: '적의 등 뒤로 다가가 E를 눌러 암살하세요.' },
  nvg: { name: '야간투시경', touch: '야간투시경 버튼을 누르세요.', pc: 'N을 눌러 야간투시경을 켜세요.', next: '켠 채 복도를 지나가세요.' },
  throw: { name: '섬광탄', touch: '섬광탄 버튼을 적 쪽으로 끌었다가 놓으세요.', pc: 'G를 누른 채 마우스로 적 쪽을 가리키고 떼세요.' },
  done: { name: '출구로 이동', touch: '', pc: '' },
};
/** 튜토리얼에서 이미 배워 임무 1에서 다시 띄우지 않는 안내 */
const TAUGHT = ['move', 'aim', 'crouch', 'takedown', 'lamp', 'nvg', 'throw'];
const CUES: Exclude<Cue, ''>[] = ['crouch', 'nvg', 'ctx0', 'gear0'];
const flip = (t: string): string => t.replace(/왼쪽|오른쪽/g, d => (d === '왼쪽' ? '오른쪽' : '왼쪽'));

/** 플레이 화면의 상태판과 버튼. 값이 바뀐 곳만 DOM을 고친다. */
export class Hud {
  root = el('div', 'hide');
  private q: Record<string, HTMLElement> = {};
  private memo = new Map<string, string>();
  private hintCur: Hint | null = null; private hintT = 0; private hintGap = 1; private hintSeen = new Set<string>();
  /** 튜토리얼 중이면 그 진행 상태 */ tut: Tutorial | null = null;
  private toastT = 0; private hurtT = 0; private subKey = '';

  constructor(host: HTMLElement, private ctl: Controls, mini: HTMLCanvasElement, onMap: () => void, onPause: () => void, onSkip: () => void) {
    this.root.innerHTML =
      '<div class="fx tube hide" data-k="tube"></div><div class="fx hurt" data-k="hurt"></div><div class="hurtdir" data-k="hdir"></div>' +
      '<div class="tl"><div class="stat panel"><div class="goal" data-k="goal"></div><div class="hp" data-k="hp"><i data-k="hpi"></i></div><div class="gauges"><span>밝기</span><div class="cells light" data-k="lt">' + '<b></b>'.repeat(8) + '</div><span>소리</span><div class="cells sound" data-k="sd">' + '<b></b>'.repeat(8) + '</div></div><div class="vip hide" data-k="vip"><span>기술자</span><div class="hp"><i data-k="vhp"></i></div><em data-k="vst"></em></div></div></div>' +
      '<div class="tr"></div><div class="rc"></div><div class="acts" data-k="acts"></div><div class="subs" data-k="subs" aria-live="polite"></div><div class="hint hide" data-k="hint"></div><div class="toast hide" data-k="toast"></div><button class="act skip hide" data-k="skip">건너뛰기</button>';
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach(e => { this.q[e.dataset.k as string] = e; });
    const btn = (k: string, ic: string, label: string, cls = ''): HTMLElement => { const b = el('button', 'btn ' + cls, '<img alt="" src="' + icon(ic) + '"><span>' + label + '</span><em></em>' + (KEYS[k] ? '<kbd>' + KEYS[k] + '</kbd>' : '')); b.setAttribute('aria-label', label); b.dataset.b = k; this.q[k] = b; return b; };
    const tr = this.root.querySelector('.tr') as HTMLElement, rc = this.root.querySelector('.rc') as HTMLElement;
    const gun = el('button', 'gun', '<img alt=""><div class="ammo"></div><u></u><kbd>Q</kbd>'); gun.setAttribute('aria-label', '무기 교체'); this.q.gun = gun; tr.appendChild(gun); ctl.bindTap(gun, 'swap');
    const ps = el('button', 'btn', '<img alt="" src="' + icon('pause') + '"><kbd>Esc</kbd>'); ps.setAttribute('aria-label', '일시정지'); this.q.pause = ps; tr.appendChild(ps); ctl.bindTap(ps, onPause);
    const g0 = btn('gear0', 'flash', ''), g1 = btn('gear1', 'medkit', ''), rl = btn('reload', 'reload', '재장전'), nv = btn('nvg', 'nvg', '야간투시경', 'nv'), cr = btn('crouch', 'crouch', '앉기');
    rc.append(g0, g1, rl, nv, cr); ctl.bindGear(g0, 0); ctl.bindGear(g1, 1); ctl.bindTap(rl, 'reload'); ctl.bindTap(nv, 'nvg'); ctl.bindTap(cr, 'crouch');
    for (const i of [0, 1] as const) { const c = el('button', 'ctx hide', '<img alt=""><div></div>'); this.q['ctx' + i] = c; this.q.acts.appendChild(c); ctl.bindHold(c, i); }
    ctl.bindTap(this.q.skip, onSkip);
    const mp = el('button', 'mini', '<kbd>M</kbd>'); mp.setAttribute('aria-label', '지도 크게 보기'); mp.prepend(mini); (this.root.querySelector('.tl') as HTMLElement).appendChild(mp); ctl.bindTap(mp, onMap);
    host.appendChild(this.root);
  }
  /** learned면 튜토리얼에서 배운 안내를 다시 띄우지 않는다. */
  reset(w: World, learned = false): void { start.x = w.s.player.x; start.y = w.s.player.y; this.hintCur = null; this.hintGap = 1; this.hintSeen.clear(); mapped = false; if (learned) TAUGHT.forEach(k => this.hintSeen.add(k)); this.memo.clear(); this.q.skip.classList.toggle('hide', !this.tut); for (const k of CUES) this.q[k].classList.remove('cue');
    ([0, 1] as const).forEach(i => { const d = GEAR[w.s.player.gear[i]], b = this.q['gear' + i]; (b.querySelector('img') as HTMLImageElement).src = icon(d.id); (b.querySelector('span') as HTMLElement).textContent = d.name; b.setAttribute('aria-label', d.name); (b.querySelector('kbd') as HTMLElement).textContent = d.id === 'plate' ? '' : KEYS['gear' + i]; });
    this.toastT = 0; this.q.toast.classList.add('hide'); this.q.hint.classList.add('hide'); this.hurtT = 0; }
  show(on: boolean): void { this.root.classList.toggle('hide', !on); }
  /** 큰 지도를 열면 지도 안내를 더 띄우지 않는다. */
  opened(): void { mapped = true; }
  /** 튜토리얼에서 지금 띄운 안내 글 */
  get tip(): string { return this.q.hint.textContent ?? ''; }
  private set(key: string, v: string, f: () => void): void { if (this.memo.get(key) !== v) { this.memo.set(key, v); f(); } }

  toast(text: string, cls = ''): void { const t = this.q.toast; t.className = 'toast ' + cls; t.textContent = text; this.toastT = 1.8; }
  hurt(ang: number): void { this.hurtT = 1; this.q.hdir.style.transform = 'rotate(' + ang + 'rad)'; }

  update(w: World, a: AudioEngine, dt: number, playing: boolean): void {
    const s = w.s, p = s.player, q = this.q;
    this.set('keys', String(this.ctl.usingTouch), () => this.root.classList.toggle('keys', !this.ctl.usingTouch));
    this.set('goal', s.mission + '/' + s.objective + (this.tut?.id ?? ''), () => { q.goal.textContent = this.tut ? '훈련: ' + STEP[this.tut.id].name : s.mission === 1 ? (s.objective === 1 ? '목표: 기폭 장치 해제' : '목표: 남쪽 부두로 탈출') : s.objective === 1 ? '목표: 붙잡힌 기술자 찾기' : '목표: 기술자와 보트로 탈출'; q.goal.classList.toggle('exit', s.objective === 2); });
    this.set('hp', String(p.hp), () => { q.hpi.style.transform = 'scaleX(' + Math.max(0, p.hp / 100) + ')'; q.hp.classList.toggle('low', p.hp <= 34); });
    if (s.tick % 6 === 0) {
      const lt = Math.round(Math.min(1, brightness(s, p.x, p.y) * 1.1) * 8), sd = Math.min(8, Math.ceil(p.noise / 2.25));
      this.set('lt', String(lt), () => [...q.lt.children].forEach((c, i) => c.classList.toggle('on', i < lt)));
      this.set('sd', String(sd), () => [...q.sd.children].forEach((c, i) => c.classList.toggle('on', i < sd)));
    }
    const v = s.vip, vs = !v || v.mode === 'bound' ? '' : v.mode === 'wait' ? '대기' : '동행';
    this.set('vip', vs + (v ? Math.ceil(v.hp) : ''), () => { q.vip.classList.toggle('hide', vs === ''); if (!v) return; q.vhp.style.transform = 'scaleX(' + Math.max(0, v.hp / 100) + ')'; q.vst.textContent = vs; q.vip.classList.toggle('low', v.hp <= 40); });
    const wp = GUNS[p.guns[p.weapon]];
    this.set('gun', wp.id, () => { (q.gun.querySelector('img') as HTMLImageElement).src = gunArt(wp.id); q.gun.setAttribute('aria-label', '무기 교체, 지금 ' + wp.name); });
    this.set('ammo', p.mag[p.weapon] + '/' + p.reserve[p.weapon], () => { const e = q.gun.querySelector('.ammo') as HTMLElement; e.innerHTML = p.mag[p.weapon] + '<small>' + p.reserve[p.weapon] + '</small>'; e.classList.toggle('low', p.mag[p.weapon] <= wp.mag * 0.25); });
    const rl = p.reload > 0 ? 1 - p.reload / wp.reload : 0;
    this.set('rl', rl.toFixed(2), () => { (q.gun.querySelector('u') as HTMLElement).style.transform = 'scaleX(' + rl.toFixed(2) + ')'; });
    this.set('cr', String(p.crouch), () => { q.crouch.classList.toggle('on', p.crouch); (q.crouch.querySelector('img') as HTMLImageElement).src = icon(p.crouch ? 'stand' : 'crouch'); (q.crouch.querySelector('span') as HTMLElement).textContent = p.crouch ? '일어서기' : '앉기'; });
    this.set('nv', String(p.nvg), () => { q.nvg.classList.toggle('on', p.nvg); q.tube.classList.toggle('hide', !p.nvg); });
    for (const i of [0, 1] as const) { const n = p.gearN[i], id = p.gear[i]; this.set('g' + i, n + '/' + (p.hp < 100), () => { const b = q['gear' + i]; (b.querySelector('em') as HTMLElement).textContent = String(n); b.classList.toggle('off', n === 0 || (id === 'medkit' && p.hp >= 100)); b.classList.toggle('worn', id === 'plate' && n > 0); }); }
    const canR = p.mag[p.weapon] < wp.mag && p.reserve[p.weapon] > 0;
    this.set('rb', String(canR), () => q.reload.classList.toggle('off', !canR));
    // 해제 중에는 버튼을 그대로 둔다. 누르고 있는 버튼이 바뀌면 손을 뗀 것처럼 되기 때문이다.
    const opts = w.options, key = opts.map(o => o.kind + o.label).join('|') + this.ctl.usingTouch;
    this.set('opt', key, () => {
      for (let i = 0; i < 2; i++) { const o = opts[i], c = q['ctx' + i]; c.className = 'ctx ' + (o ? o.kind : 'hide'); if (!o) continue; (c.querySelector('img') as HTMLImageElement).src = icon(o.kind === 'takedown' && o.label === '암살' ? 'knife' : o.kind); const tip = o.kind === 'door' && o.label === '문 닫기' ? '' : TIP[o.kind] ?? ''; (c.querySelector('div') as HTMLElement).innerHTML = (this.ctl.usingTouch ? '' : i === 0 ? 'E ' : 'F ') + o.label + (tip ? '<small>' + tip + '</small>' : ''); }
      q.acts.classList.toggle('busy', opts.length === 1); q.acts.classList.toggle('busy2', opts.length > 1);
    });
    this.subtitles(a);
    this.hurtT = Math.max(0, this.hurtT - dt * 1.4);
    this.set('hurt', this.hurtT.toFixed(2), () => { q.hurt.style.opacity = this.hurtT.toFixed(2); q.hdir.style.opacity = this.hurtT.toFixed(2); });
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) q.toast.classList.add('hide'); }
    if (this.tut) this.coach(this.tut, p.crouch, p.nvg); else if (playing) this.hints(w, dt);
  }
  private subtitles(a: AudioEngine): void {
    const now = performance.now(); if (a.subs.some(s => s.until <= now)) a.subs = a.subs.filter(s => s.until > now);
    const key = a.subs.map(s => s.who + s.text).join('|'); if (key === this.subKey) return; this.subKey = key;
    this.q.subs.innerHTML = a.subs.map(s => '<p class="' + s.who + '"><b>' + WHO[s.who] + '</b>' + s.text + '</p>').join('');
  }
  /** 튜토리얼 안내. 그 단계를 끝낼 때까지 남기고, 눌러야 할 버튼 하나만 강조한다. */
  private coach(t: Tutorial, crouch: boolean, nvg: boolean): void {
    const d = STEP[t.id], after = (t.id === 'crouch' && crouch) || (t.id === 'nvg' && nvg), raw = after && d.next ? d.next : this.ctl.usingTouch ? d.touch : d.pc, text = this.ctl.usingTouch && this.ctl.leftHanded ? flip(raw) : raw;
    this.set('coach', text, () => { this.q.hint.textContent = text; this.q.hint.classList.toggle('hide', !text); });
    this.set('cue', t.cue, () => { for (const k of CUES) this.q[k].classList.toggle('cue', k === t.cue); });
    if (t.cue === 'ctx0') this.q.ctx0.classList.add('cue');
  }
  private hints(w: World, dt: number): void {
    const h = this.hintCur, box = this.q.hint;
    if (h) {
      this.hintT += dt;
      // 안내한 행동을 하면 바로, 하지 않아도 6초 뒤에 지운다.
      if (h.done(w) || this.hintT > 6) { this.hintCur = null; this.hintGap = 0.9; box.classList.add('hide'); }
      return;
    }
    this.hintGap -= dt; if (this.hintGap > 0) return;
    for (const c of HINTS) {
      if (this.hintSeen.has(c.id) || c.m !== w.s.mission) continue;
      if (c.id !== 'arc' && c.done(w)) { this.hintSeen.add(c.id); continue; }
      if ((w.s.engaged && c.id !== 'throw' && c.id !== 'vip') || !c.when(w)) continue;
      this.hintSeen.add(c.id); this.hintCur = c; this.hintT = 0; box.textContent = !this.ctl.usingTouch ? c.pc : this.ctl.leftHanded ? flip(c.touch) : c.touch; box.classList.remove('hide'); return;
    }
  }
  get hintId(): string { return this.hintCur?.id ?? ''; }
}
