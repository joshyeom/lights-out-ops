import { CAM, DARK, KNIFE, SMOKE, VISION, type GunDef } from '../sim/config';
import { gaitFrame, type Gait } from '../sim/gait';
import { hit, raycast } from '../sim/geom';
import { lampLit } from '../sim/light';
import { H, HMAX, W, breaker, cams, doors, indoorAt, lampFixed, lamps, mission, rooms, windows } from '../sim/map';
import { TAU, clamp, lerp } from '../sim/math';
import type { GameEvent } from '../sim/types';
import { buildPoly, newPoly, pointVisible } from '../sim/vision';
import type { World } from '../sim/world';
import { FH, FW, Figures, OX, OY, type FigCell, type Kit, type PoseId, type Skin } from './figure';
import { T, bakeGround, puddles, type Puddle } from './ground';
import { LightMap } from './lights';
import { Pix, ctx2d, hash, makeCanvas, shade } from './pix';

export const VIEW_H = 270;
const SS = 2;

interface Particle { on: boolean; kind: number; x: number; y: number; vx: number; vy: number; z: number; vz: number; a: number; va: number; life: number; max: number; c: string }
interface Ripple { on: boolean; x: number; y: number; t: number; kind: number }
/** 인물 1명을 그리는 데 필요한 값. ph는 동작의 몇 번째 그림인지, a는 시야 끝에서 옅어지는 정도다. gait가 없으면 멈춰 있는 그림을 쓴다. */
interface Person { i: number; who: string; pose: PoseId; x: number; y: number; ang: number; crouch: boolean; kick: number; ph: number; dim: boolean; a: number; gait: Gait | null }
/** 이번 프레임에 그린 인물의 그림과 화면 위치. fx, fy는 발이 닿는 곳이다. */
interface Mark { i: number; cell: FigCell; x: number; y: number; fx: number; fy: number; a: number; hero: boolean; dim: boolean }
const K_SHELL = 0, K_SPARK = 1, K_GLASS = 2, K_BLOOD = 3, K_DUST = 4, K_BULB = 5;

export interface FrameOpts { alpha: number; throwAt: { x: number; y: number } | null; free: boolean; camX?: number; camY?: number; dt: number; flickerAll?: number; stage?: Stage; /** 다음에 갈 방향. 없으면 화살표를 그리지 않는다. */ way?: number | null }
/**
 * 소개 장면의 화면 효과. outside는 시야 밖까지 보이는 정도, lux는 전체를 밝히는 정도, edge는 가장자리가 어두운 정도(0..1)다.
 * focus를 주면 그 둘레 r타일만 또렷하게 두고 나머지를 a만큼 어둡게 한다.
 */
export interface Stage { outside: number; lux: number; edge: number; focus: { x: number; y: number; r: number; a: number } | null }

function glowSprite(color: string, size: number, power: number): HTMLCanvasElement {
  const c = makeCanvas(size, size), g = ctx2d(c), n = parseInt(color.slice(1), 16), rgb = (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (let k = 0; k <= 8; k++) gr.addColorStop(k / 8, 'rgba(' + rgb + ',' + (Math.pow(1 - k / 8, 2) * power).toFixed(3) + ')');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}

export class Renderer {
  private out: CanvasRenderingContext2D;
  private vw = 480; private vh = VIEW_H + 2;
  viewW = 480;
  private wcv = makeCanvas(1, 1); private g = ctx2d(this.wcv);
  private lcv = makeCanvas(1, 1); private lg = ctx2d(this.lcv);
  private bcv = makeCanvas(1, 1); private bg = ctx2d(this.bcv);
  private ncv = makeCanvas(96, 96); private ng = ctx2d(this.ncv);
  private ground!: HTMLCanvasElement; private groundNv!: HTMLCanvasElement; private mapId = 0;
  private baked = new Map<number, { day: HTMLCanvasElement; nv: HTMLCanvasElement; pud: Puddle[] }>(); private pud: Puddle[] = [];
  /** 번쩍임 줄이기. 번개와 섬광의 밝기를 낮춘다. */
  calm = false; private boltGlow = 0;
  private camSpr: HTMLCanvasElement[] = []; private puff = glowSprite('#c8ced8', 96, 1.5);
  private decals = makeCanvas(W * T, HMAX * T); private dg = ctx2d(this.decals);
  light = new LightMap();
  private poly = newPoly(); private fog = newPoly(); private near = newPoly();
  private fall: HTMLCanvasElement; private nearFall: HTMLCanvasElement;
  private glows = new Map<string, HTMLCanvasElement>();
  private whiteGlow = glowSprite('#ffffff', 128, 0.9); private selfGlow = glowSprite('#9fb4e0', 128, 0.6); private muzzle = glowSprite('#ffd48a', 256, 1);
  private noise: HTMLCanvasElement;
  private flash: HTMLCanvasElement[] = [];
  private lampSpr: Record<string, HTMLCanvasElement> = {};
  private targetSpr: HTMLCanvasElement[] = [];
  private doorSpr: HTMLCanvasElement[] = []; private glassSpr: HTMLCanvasElement[] = [];
  private parts: Particle[] = Array.from({ length: 260 }, () => ({ on: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, z: 0, vz: 0, a: 0, va: 0, life: 0, max: 1, c: '#fff' }));
  private rip: Ripple[] = Array.from({ length: 28 }, () => ({ on: false, x: 0, y: 0, t: 0, kind: 0 }));
  private pi = 0; private ri = 0;
  private camX = 0; private camY = 0; private camReady = false;
  private shake = 0; private time = 0; private pistolFlash = 0;
  private seen: HTMLCanvasElement | null = null;
  /** 직전 프레임에 실제로 그린 적의 번호. 디버그와 검증에 쓴다. */
  drawn: number[] = [];
  /** 화면 좌표로 바꾸는 값. 입력(마우스, 섬광탄)이 함께 쓴다. */
  left = 0; top = 0;
  px = 0; py = 0;

  private figs: Figures;
  private people: Person[] = []; private marks: Mark[] = []; private seenFor = new Float32Array(20);
  private tint = makeCanvas(FW * 24, FH); private tg = ctx2d(this.tint); private lit = makeCanvas(FW * 24, FH); private hg = ctx2d(this.lit);
  /** 던진 뒤 팔을 뻗고 있는 시간과 방향, 떨어져서 제압할 때 몸을 옮겨 그리는 거리(타일) */
  private throwT = 0; private throwA = 0; private reachX = 0; private reachY = 0;

  constructor(private canvas: HTMLCanvasElement, kit?: Kit) {
    this.figs = new Figures(kit);
    this.out = canvas.getContext('2d') as CanvasRenderingContext2D;
    const mk = (size: number, from: number): HTMLCanvasElement => {
      const c = makeCanvas(size, size), g = ctx2d(c), h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
      gr.addColorStop(0, '#fff'); gr.addColorStop(from, '#fff'); gr.addColorStop((from + 1) / 2, 'rgba(255,255,255,.62)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
    };
    this.fall = mk(512, 0.78); this.nearFall = mk(96, 0.7);
    const n = new Pix(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const v = hash(x, y, 9); if (v > 0.55) n.set(x, y, 0xc8ffd0, (v - 0.55) * 0.5); }
    this.noise = n.canvas();
    for (let k = 0; k < 3; k++) { const p = new Pix(20, 16); p.oval(5, 8, 5, 2.4 + k * 0.5, 0xffc860); p.oval(4, 8, 3.6, 1.6, 0xfff6d8); for (const a of [-0.7, 0, 0.6]) { const L = 9 + hash(k, a * 10, 1) * 7; p.bar(3, 8, 3 + Math.cos(a) * L, 8 + Math.sin(a) * L * 0.7, 1.1, 0xffd890); } this.flash.push(p.canvas()); }
    this.buildSmall();
    this.setMap();
    this.reset();
  }

  /** 지금 불러온 지도의 바닥과 문, 조명을 준비한다. 한 번 만든 바닥은 다시 쓴다. */
  setMap(): void {
    if (this.mapId === mission.id) return;
    this.mapId = mission.id;
    let b = this.baked.get(mission.id);
    if (!b) {
      // 야간투시경 바닥은 미리 녹색으로 만들어 둔다. 프레임마다 색을 바꾸면 느리다.
      const day = bakeGround(), nvc = makeCanvas(W * T, H * T), nv = ctx2d(nvc);
      nv.drawImage(day, 0, 0); nv.globalCompositeOperation = 'color'; nv.fillStyle = '#3dff6a'; nv.fillRect(0, 0, W * T, H * T);
      b = { day, nv: nvc, pud: [...puddles] }; this.baked.set(mission.id, b);
    }
    this.ground = b.day; this.groundNv = b.nv; this.pud = b.pud;
    this.buildDoors(); this.light.setMap(); this.reset();
  }

  private buildSmall(): void {
    const mk = (f: (p: Pix) => void, w = 16, h = 16): HTMLCanvasElement => { const p = new Pix(w, h); f(p); return p.canvas(); };
    // 천장은 형광등 기구, 벽은 철망을 씌운 등, 야외는 기둥에 단 투광등이다.
    this.targetSpr = [
      mk(p => { p.rect(9, 13, 2, 7, 0x5a4632); p.rect(5, 19, 10, 2, 0x3a3f46); p.slab(3, 0, 14, 16, 0xe6d8b4, 0.03); p.disc(10, 5, 2.6, 0x2c3138); p.rect(6, 8, 8, 6, 0x2c3138); p.rect(9, 9, 2, 2, 0xff5a4a); }, 20, 22),
      mk(p => { p.slab(2, 13, 16, 7, 0x9a8c6c, 0.03); p.rect(6, 15, 8, 3, 0x2c3138); p.rect(9, 15, 2, 2, 0x0a0a0c); p.rect(5, 20, 10, 1, 0x3a3f46); }, 20, 22),
    ];
    const tube = (p: Pix, on: boolean, broken: boolean): void => {
      p.slab(1, 3, 30, 10, 0x6a7078, 0.04); p.rect(2, 4, 3, 8, 0x3a3e45); p.rect(27, 4, 3, 8, 0x3a3e45);
      for (const y of [5, 9]) { p.rect(5, y, 22, 2, on ? 0xffffff : 0x4a5058); p.rect(5, y + 1, 22, 1, on ? 0xe8f0ff : 0x363b42); }
      if (broken) { p.rect(12, 5, 8, 2, 0x15171b); p.rect(17, 9, 10, 2, 0x15171b); p.line(12, 4, 15, 12, 0x9ab4c0); p.set(20, 11, 0xc8e4ee); p.set(10, 7, 0xc8e4ee); }
    };
    const wall = (p: Pix, on: boolean, broken: boolean): void => { p.disc(16, 8, 6.4, 0x14161a); p.disc(16, 8, 5.6, 0x5a626c); p.disc(15.4, 7.4, 4.9, 0x7c8692); p.disc(16, 8, 3.9, broken ? 0x101216 : on ? 0xffe2a4 : 0x3c4047); if (on) p.disc(16, 8, 2.1, 0xffffff); for (const [x, y] of [[16, 2], [16, 13], [10, 8], [21, 8]]) p.rect(x - 1, y, 2, 1, 0x23262c); if (broken) p.line(14, 5, 18, 11, 0x9ab4c0); };
    const pole = (p: Pix, on: boolean, broken: boolean): void => { p.disc(8, 8, 5.4, 0x1a1c20); p.disc(8, 8, 4.4, 0x6a7078); p.disc(7.4, 7.4, 2, 0xa0a8b2); p.rect(11, 6, 8, 4, 0x3a3f46); p.disc(22, 8, 6.4, 0x14161a); p.disc(22, 8, 5.6, 0x565e68); p.disc(21.4, 7.4, 4.8, 0x78828e); p.disc(22, 8, 3.7, broken ? 0x101216 : on ? 0xffe2a4 : 0x3a3e45); if (on) p.disc(22, 8, 2, 0xffffff); p.rect(17, 7, 2, 2, 0x2a2e34); if (broken) p.line(20, 5, 24, 11, 0x9ab4c0); };
    for (const [n, f] of [['ceil', tube], ['wall', wall], ['pole', pole]] as const) { this.lampSpr[n + 'On'] = mk(p => f(p, true, false), 32, 16); this.lampSpr[n + 'Off'] = mk(p => f(p, false, false), 32, 16); this.lampSpr[n + 'Broken'] = mk(p => f(p, false, true), 32, 16); }
    this.lampSpr.beaconOn = mk(p => { p.slab(10, 2, 12, 12, 0x3a3f46); p.disc(16, 8, 3.6, 0x202226); p.disc(16, 8, 2.4, 0xffffff); }, 32, 16);
    // 갓을 씌운 실내등
    const pend = (p: Pix, on: boolean, broken: boolean): void => { p.disc(16, 8, 7, 0x1a1410); p.disc(16, 8, 6.2, on ? 0xf0c890 : 0x6a5a4a); p.disc(16, 8, 4.4, broken ? 0x120e0a : on ? 0xfff2d2 : 0x4a3e34); if (on) p.disc(16, 8, 2.4, 0xffffff); for (const [x, y] of [[16, 1], [16, 14], [10, 8], [22, 8]]) p.set(x, y, on ? 0xa87a4a : 0x2a221c); if (broken) p.line(12, 5, 19, 12, 0x9ab4c0); };
    this.lampSpr.pendantOn = mk(p => pend(p, true, false), 32, 16); this.lampSpr.pendantOff = mk(p => pend(p, false, false), 32, 16); this.lampSpr.pendantBroken = mk(p => pend(p, false, true), 32, 16);
    // 감시 카메라: 켜짐, 꺼짐, 부서짐
    this.camSpr = [0, 1, 2].map(k => mk(p => { p.disc(7, 8, 4.4, 0x14171c); p.disc(7, 8, 3.4, 0x5a626c); p.slab(8, 4, 11, 8, k === 2 ? 0x3a3e44 : 0xd0d6dc, 0.03); p.rect(18, 5, 3, 6, 0x14171c); p.rect(20, 6, 1, 4, k === 0 ? 0xff5040 : 0x2a2e34); if (k === 2) { p.line(9, 5, 17, 11, 0x0e1014); p.line(16, 4, 11, 11, 0x8a9298); } p.set(11, 6, k === 0 ? 0xff4030 : 0x3a3e44); }, 24, 16));
    this.glassSpr = [false, true].map(broken => mk(p => {
      p.rect(0, 7, 24, 10, 0x2a3038); p.rect(0, 7, 24, 1, 0x9ab0c0); p.rect(0, 16, 24, 1, 0x7a90a0); p.rect(0, 7, 2, 10, 0x8898a8); p.rect(22, 7, 2, 10, 0x8898a8);
      if (!broken) { p.rect(2, 10, 20, 4, 0x5fb0c8); p.rect(2, 10, 20, 1, 0xd0f6ff); p.rect(6, 11, 4, 1, 0xffffff); } else { for (const [x, h] of [[2, 4], [4, 2], [18, 3], [21, 4]]) p.rect(x, 10, 1, h, 0xbfeaf4); for (let k = 0; k < 7; k++) p.set(4 + ((k * 7) % 17), 10 + (k % 4), 0x9ad0dc); }
    }, 24, 24));
  }
  private buildDoors(): void {
    this.doorSpr.length = 0;
    for (const d of doors) {
      const v2 = mission.id === 2, L = d.len * T, p = new Pix(L, 8), c = v2 ? (d.locked ? 0x59626c : d.len === 2 ? 0x9a6440 : 0x8a5c3c) : d.len === 2 ? 0x7a8088 : d.x > 34 && d.y < 16 ? 0x8a6238 : 0x5f7a86;
      p.slab(0, 1, L, 6, c, 0.06); for (let x = 8; x < L - 6; x += 12) p.rect(x, 3, 6, 2, shade(c, 0.6)); p.rect(L - 5, 2, 2, 4, 0xe8d08a); p.rect(0, 1, 3, 6, 0x2a2d33);
      if (d.locked) { p.rect(L - 9, 1, 4, 6, 0xe0b030); p.rect(L - 8, 3, 2, 2, 0x2a2010); }
      this.doorSpr.push(p.canvas());
    }
  }

  resize(cssW: number, cssH: number): void {
    this.viewW = Math.round(clamp((VIEW_H * cssW) / cssH, 300, 660));
    this.vw = this.viewW + 2;
    for (const c of [this.wcv, this.lcv, this.bcv]) { c.width = this.vw; c.height = this.vh; }
    this.g.imageSmoothingEnabled = false; this.lg.imageSmoothingEnabled = false;
    this.canvas.width = this.viewW * SS; this.canvas.height = VIEW_H * SS;
  }
  reset(): void {
    this.dg.clearRect(0, 0, W * T, HMAX * T); this.camReady = false; this.shake = 0; this.seen = null;
    for (const p of this.parts) p.on = false; for (const r of this.rip) r.on = false;
  }
  private glow(color: string): HTMLCanvasElement { let c = this.glows.get(color); if (!c) { c = glowSprite(color, 96, 0.8); this.glows.set(color, c); } return c; }

  private spawn(kind: number, x: number, y: number, a: number, v: number, life: number, c: string, vz = 1.6): void {
    const p = this.parts[this.pi]; this.pi = (this.pi + 1) % this.parts.length;
    p.on = true; p.kind = kind; p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.z = kind === K_SHELL || kind === K_BLOOD || kind === K_SPARK ? this.figs.gunLift(false) / 6 : 0.4; p.vz = vz; p.a = Math.random() * TAU; p.va = (Math.random() - 0.5) * 20; p.life = p.max = life; p.c = c;
  }
  /** 시뮬레이션이 낸 이벤트를 화면 효과로 바꾼다. */
  handle(w: World, e: GameEvent): void {
    const r = Math.random;
    switch (e.t) {
      case 'sfx': if (e.id === 'flash_pin') { const q = w.s.grenades[w.s.grenades.length - 1]; this.throwT = 0.28; this.throwA = Math.atan2(q.vy, q.vx); } break;
      case 'shell': this.spawn(K_SHELL, e.x, e.y, e.ang + (r() - 0.5) * 0.6, 2.4 + r(), 0.7, '#e8c060', 2.4); if (Math.hypot(e.x - w.s.player.x, e.y - w.s.player.y) < 0.1) this.pistolFlash = 0.05; break;
      case 'spark':
        for (let k = 0; k < 6; k++) this.spawn(K_SPARK, e.x, e.y, e.ang + (r() - 0.5) * 1.8, 2 + r() * 5, 0.16 + r() * 0.2, r() < 0.5 ? '#ffe9a0' : '#ffb050');
        for (let k = 0; k < 4; k++) this.spawn(K_DUST, e.x, e.y, e.ang + (r() - 0.5) * 1.6, 0.4 + r() * 0.8, 0.5 + r() * 0.5, '#8a8c94');
        this.stamp(g => { g.fillStyle = '#0a0a0c'; g.fillRect(-1, -1, 3, 3); g.fillStyle = 'rgba(190,190,190,.6)'; g.fillRect(-2, -1, 1, 1); g.fillRect(1, -2, 1, 1); }, e.x + Math.cos(e.ang + Math.PI) * 0.1, e.y + Math.sin(e.ang + Math.PI) * 0.1, 0);
        break;
      case 'blood':
        for (let k = 0; k < (e.big ? 9 : 5); k++) this.spawn(K_BLOOD, e.x, e.y, e.ang + (r() - 0.5) * 1.1, 1 + r() * 3.4, 0.3 + r() * 0.2, r() < 0.5 ? '#6a1418' : '#8a1c1e', 1.2);
        if (e.big) this.stamp(g => { g.globalAlpha = 0.8; g.fillStyle = '#4a0f12'; for (let k = 0; k < 9; k++) { const a = r() * TAU, d = r() * 6, s = 2 + r() * 5; g.beginPath(); g.ellipse(Math.cos(a) * d + 3, Math.sin(a) * d, s, s * 0.7, a, 0, TAU); g.fill(); } g.globalAlpha = 1; }, e.x, e.y, e.ang);
        break;
      case 'glass': for (let k = 0; k < 16; k++) this.spawn(K_GLASS, e.x, e.y, r() * TAU, 0.8 + r() * 2.6, 0.5 + r() * 0.4, r() < 0.5 ? '#c8f4ff' : '#7ab8cc'); break;
      case 'lamp': { const l = lamps[e.i]; for (let k = 0; k < 12; k++) this.spawn(K_GLASS, l.x, l.y, r() * TAU, 0.6 + r() * 2.2, 0.5 + r() * 0.3, '#fff2c8'); for (let k = 0; k < 8; k++) this.spawn(K_SPARK, l.x, l.y, r() * TAU, 1 + r() * 4, 0.3, '#fff0b0'); break; }
      case 'bang': for (let k = 0; k < 26; k++) this.spawn(K_SPARK, e.x, e.y, r() * TAU, 3 + r() * 9, 0.25 + r() * 0.3, '#ffffff'); for (let k = 0; k < 16; k++) this.spawn(K_DUST, e.x, e.y, r() * TAU, 0.6 + r() * 1.6, 1 + r(), '#b8bcc4'); this.stamp(g => { g.globalAlpha = 0.5; g.fillStyle = '#0c0c10'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); g.globalAlpha = 1; }, e.x, e.y, 0); break;
      case 'ripple': { const q = this.rip[this.ri]; this.ri = (this.ri + 1) % this.rip.length; q.on = true; q.x = e.x; q.y = e.y; q.t = 0; q.kind = e.kind === 'step' ? 0 : e.kind === 'door' ? 1 : 2; break; }
      case 'cam': if (e.kind === 'break') { const c = cams[e.i]; for (let k = 0; k < 12; k++) this.spawn(K_SPARK, c.x, c.y, r() * TAU, 1 + r() * 4, 0.35, '#bfe8ff'); for (let k = 0; k < 8; k++) this.spawn(K_GLASS, c.x, c.y, r() * TAU, 0.6 + r() * 2, 0.5 + r() * 0.3, '#c8d4dc'); } break;
      case 'bolt': this.boltGlow = 1; break;
      case 'shake': this.shake = Math.min(7, this.shake + e.amt); break;
      case 'lights': this.light.update(w.s); break;
      case 'restore': this.reset(); break;
      default: break;
    }
  }
  private stamp(f: (g: CanvasRenderingContext2D) => void, x: number, y: number, a: number): void { const g = this.dg; g.save(); g.translate(Math.round(x * T), Math.round(y * T)); g.rotate(a); f(g); g.restore(); }

  /** 인물을 그리고, 조명과 시야를 맞출 때 쓸 윤곽 위치를 남긴다. */
  private person(q: Person, skin: Skin): void {
    const a = q.gait, fx = Math.round(q.x * T) - this.ox, fy = Math.round(q.y * T) - this.oy;
    const c = this.figs.cell(q.who, q.pose, q.ang, a ? a.leg : q.ang, a ? gaitFrame(a) : -1, a ? a.stride : 1, q.ph, q.crouch, skin), x = fx - OX - Math.round(Math.cos(q.ang) * q.kick), y = fy - OY - Math.round(Math.sin(q.ang) * q.kick), g = this.g;
    if (skin === 0) {
      g.setTransform(1, 0, 0, 1, 0, 0); if (q.pose !== 'dead') { g.fillStyle = 'rgba(0,0,0,.42)'; g.beginPath(); g.ellipse(fx + 1, fy + 1, 9, 5.5, 0, 0, TAU); g.fill(); }
      this.marks.push({ i: q.i, cell: c, x, y, fx, fy, a: q.a, hero: q.i === 0, dim: q.dim });
    }
    g.drawImage(c.page, c.x, c.y, FW, FH, x, y, FW, FH);
  }
  /** 이번 프레임에 보이는 인물을 모아 화면 위쪽에 있는 인물부터 그린다. */
  private drawPeople(w: World, o: FrameOpts, prev: Float64Array, gun: GunDef, px: number, py: number, kick: number): void {
    const s = w.s, p = s.player, list = w.draw, out = this.people, act = p.act; out.length = 0; this.marks.length = 0; this.figs.nvg = p.nvg;
    const beat = (hz: number): number => Math.floor(this.time * hz) & 1;
    // 시야의 끝에서 바닥과 같은 비율로 옅어지고, 새로 보인 인물은 0.1초에 걸쳐 나타난다.
    const veil = (i: number, x: number, y: number): number => { const u = Math.hypot(x - px, y - py) / p.range; this.seenFor[i] = Math.min(1, this.seenFor[i] + o.dt * 10); return this.seenFor[i] * (u < 0.78 ? 1 : u < 0.89 ? 1 - ((u - 0.78) / 0.11) * 0.38 : clamp((1 - u) / 0.11, 0, 1) * 0.62); };
    for (let k = 1; k < 20; k++) if (!(k === 18 ? list.vip : list.enemies.includes(k - 1))) this.seenFor[k] = 0;
    for (const i of list.corpses) { const c = s.corpses[i]; this.person({ i: 19, who: c.who, pose: 'dead', x: c.x, y: c.y, ang: c.ang + (p.drag === i ? 0 : (c.variant - 1) * 0.5), crouch: false, kick: 0, ph: (c.ko ? 2 : 0) + (c.variant & 1), dim: false, a: 1, gait: null }, 0); }
    list.enemies.forEach((id, k) => {
      const e = s.enemies[id], x = lerp(prev[2 + id * 2], e.x, o.alpha), y = lerp(prev[3 + id * 2], e.y, o.alpha), caught = act?.kind === 'takedown' && act.ref === id;
      let pose: PoseId = e.mode === 'combat' || e.mode === 'investigate' || e.mode === 'search' ? 'aim' : 'idle', ph = 0;
      if (caught) { pose = 'held'; ph = act.t > (act.knife ? KNIFE.hit : act.dur * 0.6) ? 1 : 0; } else if (e.blind > 0) { pose = 'blind'; ph = beat(3); } else if (e.stagger > 0) { pose = 'stagger'; ph = beat(8); } else if (e.reload > 0) { pose = 'reload'; ph = Math.floor(this.time * 3) & 3; }
      this.drawn.push(id); out.push({ i: 1 + id, who: e.who, pose, x, y, ang: e.ang, crouch: false, kick: e.flashT > 0 ? 1.5 : 0, ph, dim: list.dim[k], a: veil(1 + id, x, y), gait: e.gait });
    });
    const v = s.vip, n = prev.length;
    if (v && list.vip) { const x = lerp(prev[n - 2], v.x, o.alpha), y = lerp(prev[n - 1], v.y, o.alpha); out.push({ i: 18, who: 'vip', pose: v.hp <= 0 ? 'dead' : v.mode === 'bound' ? 'bound' : 'walk', x, y, ang: v.ang, crouch: v.crouch, kick: 0, ph: 0, dim: false, a: veil(18, x, y), gait: v.gait }); }
    this.throwT = Math.max(0, this.throwT - o.dt);
    // 서서 제압할 때는 판정 위치가 떨어져 있어도 팔이 닿는 곳까지 다가서게 그리고, 끝나면 제자리로 되돌린다.
    let wx = 0, wy = 0; if (act?.kind === 'takedown' && !act.knife) { const e = s.enemies[act.ref], d = Math.hypot(e.x - px, e.y - py), u = Math.max(0, d - 0.55) / (d || 1); wx = (e.x - px) * u; wy = (e.y - py) * u; }
    const near = 1 - Math.exp(-o.dt * 16); this.reachX = lerp(this.reachX, wx, near); this.reachY = lerp(this.reachY, wy, near);
    if (!(o.free && o.camX !== undefined)) {
      let pose: PoseId = p.aiming || p.flashT > 0 || this.pistolFlash > 0 ? 'aim' : 'idle', ph = 0, ang = p.ang, crouch = p.crouch;
      if (p.dead) pose = 'dead';
      else if (act?.knife) { const e = s.enemies[act.ref]; pose = 'knife'; crouch = false; ph = act.t < KNIFE.hit ? (Math.hypot(e.x - px, e.y - py) > 0.9 ? 0 : 1) : act.t < KNIFE.hit + 0.1 ? 2 : 3; }
      else if (act?.kind === 'takedown') { pose = 'choke'; ph = beat(6); }
      else if (act) { pose = 'work'; ph = beat(5); crouch ||= act.kind === 'defuse' || act.kind === 'free'; if (act.kind === 'breaker') ang = Math.atan2(breaker.y - py, breaker.x - px); }
      else if (p.drag >= 0) pose = 'drag';
      else if (this.throwT > 0) { pose = 'throw'; ph = 1; ang = this.throwA; }
      else if (o.throwAt) { pose = 'throw'; ang = Math.atan2(o.throwAt.y - py, o.throwAt.x - px); }
      else if (p.flashT > 0 || this.pistolFlash > 0) pose = 'aim';
      else if (p.reload > 0) { pose = 'reload'; ph = Math.min(3, Math.floor((1 - p.reload / gun.reload) * 4)); }
      else if (p.med > 0) { pose = 'med'; ph = beat(3); }
      out.push({ i: 0, who: 's_' + gun.id, pose, x: px + this.reachX, y: py + this.reachY, ang, crouch, kick, ph, dim: p.light < DARK, a: 1, gait: p.gait });
    }
    out.sort((a, b) => a.y - b.y);
    for (const q of out) this.person(q, 0);
  }
  /** 인물의 밝기는 머리 뒤의 벽이 아니라 발밑의 빛을 따른다. 어두운 곳에서도 주인공은 일정 밝기 아래로 내려가지 않는다. */
  private lightPeople(L: CanvasRenderingContext2D): void {
    // 조명 이미지를 읽는 일과 고치는 일을 섞으면 그때마다 복사가 일어나 느리다. 먼저 모두 읽어 한 줄로 모으고, 마지막에 한꺼번에 옮긴다.
    const t = this.tg, h = this.hg, n = Math.min(24, this.marks.length); if (!n) return;
    t.globalCompositeOperation = 'source-over'; t.imageSmoothingEnabled = true; h.globalCompositeOperation = 'source-over'; h.clearRect(0, 0, n * FW, FH);
    for (let i = 0; i < n; i++) { const m = this.marks[i]; t.drawImage(this.lcv, m.fx - 6, m.fy - 6, 12, 12, i * FW, 0, FW, FH); h.drawImage(m.cell.page, m.cell.x, m.cell.y, FW, FH, i * FW, 0, FW, FH); }
    for (let i = 0; i < n; i++) {
      const m = this.marks[i];
      if (m.hero || m.dim) { t.globalCompositeOperation = 'lighten'; t.fillStyle = m.hero ? '#aca69c' : '#586078'; t.fillRect(i * FW, 0, FW, FH); }
      // 주인공의 옷에 조명 색이 묻어 푸르게 보이지 않도록 밝기만 남긴다.
      if (m.hero) { t.globalCompositeOperation = 'saturation'; t.fillStyle = '#808080'; t.fillRect(i * FW, 0, FW, FH); }
    }
    h.globalCompositeOperation = 'source-in'; h.drawImage(this.tint, 0, 0, n * FW, FH, 0, 0, n * FW, FH);
    L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1;
    for (let i = 0; i < n; i++) L.drawImage(this.lit, i * FW, 0, FW, FH, this.marks[i].x, this.marks[i].y, FW, FH);
  }
  private ox = 0; private oy = 0;

  frame(w: World, o: FrameOpts, prev: Float64Array): void {
    const s = w.s, p = s.player, g = this.g, dt = o.dt, gun = w.gun(), vip = s.vip;
    this.time += dt; this.pistolFlash = Math.max(0, this.pistolFlash - dt);
    const px = lerp(prev[0], p.x, o.alpha), py = lerp(prev[1], p.y, o.alpha);
    this.px = px; this.py = py;
    // 카메라는 바라보는 쪽으로 앞서 나간다. 조준하면 더 멀리 간다.
    const lead = p.aiming ? 1 : 0;
    const tx = o.camX !== undefined ? o.camX : px + Math.cos(p.ang) * lerp(2.4, 5.4, lead), ty = o.camY !== undefined ? o.camY : py + Math.sin(p.ang) * lerp(1.4, 2.4, lead);
    const k = this.camReady ? 1 - Math.exp(-dt * (lead ? 7 : 4.2)) : 1;
    this.camX = lerp(this.camX, tx, k); this.camY = lerp(this.camY, ty, k); this.camReady = true;
    this.shake *= Math.exp(-dt * 11);
    const sh = this.shake, shx = (Math.random() - 0.5) * sh, shy = (Math.random() - 0.5) * sh;
    const mx = this.viewW * 0.34, my = VIEW_H * 0.3;
    const left = clamp(this.camX * T - this.viewW / 2, -mx, W * T - this.viewW + mx) + (sh > 0.2 ? shx : 0), top = clamp(this.camY * T - VIEW_H / 2, -my, H * T - VIEW_H + my) + (sh > 0.2 ? shy : 0);
    this.left = left; this.top = top;
    const ox = Math.floor(left), oy = Math.floor(top), vw = this.vw, vh = this.vh;
    this.ox = ox; this.oy = oy;
    const X = (x: number): number => Math.round(x * T) - ox, Y = (y: number): number => Math.round(y * T) - oy;
    const inView = (x: number, y: number, m: number): boolean => { const a = x * T - ox, b = y * T - oy; return a > -m && b > -m && a < vw + m && b < vh + m; };

    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = '#000'; g.fillRect(0, 0, vw, vh);
    g.drawImage(p.nvg && !o.free ? this.groundNv : this.ground, ox, oy, vw, vh, 0, 0, vw, vh);
    g.drawImage(this.decals, ox, oy, vw, vh, 0, 0, vw, vh);
    this.particles(dt, true, X, Y);
    for (let i = 0; i < windows.length; i++) { const q = windows[i]; if (!inView(q.x, q.y, 30)) continue; const im = this.glassSpr[s.glass[i] ? 1 : 0]; if (q.dir === 'h') g.drawImage(im, X(q.x), Y(q.y)); else { g.setTransform(0, 1, -1, 0, X(q.x) + T, Y(q.y)); g.drawImage(im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); } }
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i]; if (!inView(d.x, d.y, 70)) continue;
      const a = (d.dir === 'h' ? 0 : Math.PI / 2) + s.doors[i].open * 1.5 * (d.dir === 'h' ? 1 : -1);
      g.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), X(d.dir === 'h' ? d.x : d.x + 0.5), Y(d.dir === 'h' ? d.y + 0.5 : d.y)); g.drawImage(this.doorSpr[i], 0, -4); g.setTransform(1, 0, 0, 1, 0, 0);
    }
    const list = w.draw;
    // 기술자가 떠난 뒤에 남은 의자
    if (vip && vip.mode !== 'bound') { const r = rooms[vip.room]; if (inView(r.x, r.y, 30)) { const c = this.figs.cell('vip', 'chair', r.ang, 0, -1, 1, 0, false, 0); g.drawImage(c.page, c.x, c.y, FW, FH, X(r.x) - OX, Y(r.y) - OY, FW, FH); } }
    for (const q of w.targets) if (inView(q.x, q.y, 20)) g.drawImage(this.targetSpr[q.hit > 0 ? 1 : 0], X(q.x) - 10, Y(q.y) - 11);
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const i of list.grenades) { const q = s.grenades[i]; g.fillStyle = '#0a0a0c'; g.fillRect(X(q.x) - 3, Y(q.y) - 2, 6, 5); g.fillStyle = q.kind === 'smoke' ? '#7a9a6a' : q.kind === 'decoy' ? '#d0903a' : '#9aa4ae'; g.fillRect(X(q.x) - 2, Y(q.y) - 1, 4, 3); g.fillStyle = q.kind === 'decoy' && Math.sin(this.time * 22) > 0 ? '#ff4030' : '#ffffff'; g.fillRect(X(q.x) - 1, Y(q.y) - 1, q.kind === 'decoy' ? 2 : 1, 1); }

    // 인물: 그리기 목록에 있는 인물만 그린다.
    this.drawn.length = 0;
    const kick = p.cd > 0 && p.cd > gun.cd - 0.06 ? (gun.dmg * gun.pellets > 60 ? 3 : 1.6) : 0;
    this.drawPeople(w, o, prev, gun, px, py, kick);
    g.setTransform(1, 0, 0, 1, 0, 0);

    // 조명
    const L = this.lg;
    L.globalCompositeOperation = 'source-over'; L.globalAlpha = 1;
    L.fillStyle = '#4a5674'; L.fillRect(0, 0, vw, vh); L.drawImage(this.light.cv, ox, oy, vw, vh, 0, 0, vw, vh);
    L.globalCompositeOperation = 'lighter';
    if (!o.free) L.drawImage(this.selfGlow, X(px) - 72, Y(py) - 72, 144, 144);
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i]; if (!l.flicker || !lampLit(s, i) || !inView(l.x, l.y, l.r * T)) continue;
      const v = Math.sin(this.time * 31) * Math.sin(this.time * 7.3) > 0.55 ? 0.25 : 0.85 + Math.sin(this.time * 47) * 0.1;
      const R = Math.ceil(l.r * T); L.globalAlpha = v; L.drawImage(this.light.image(i), X(l.x) - R, Y(l.y) - R); L.globalAlpha = 1;
    }
    const mz = (x: number, y: number, a: number, r: number): void => { L.drawImage(this.muzzle, X(x + Math.cos(a) * 0.8) - r, Y(y + Math.sin(a) * 0.8) - r, r * 2, r * 2); };
    if (p.flashT > 0) mz(px, py, p.ang, 120); else if (this.pistolFlash > 0) mz(px, py, p.ang, 34);
    for (const id of this.drawn) { const e = s.enemies[id]; if (e.flashT > 0.04) mz(e.x, e.y, e.ang, 90); }
    if (p.white > 0.6 && !this.calm) { L.globalAlpha = (p.white - 0.6) * 2.4; L.fillStyle = '#fff'; L.fillRect(0, 0, vw, vh); L.globalAlpha = 1; }
    if (p.nvg && !o.free) { L.globalCompositeOperation = 'lighter'; L.fillStyle = '#5a605a'; L.fillRect(0, 0, vw, vh); }
    if (o.stage && o.stage.lux > 0) { L.globalCompositeOperation = 'lighter'; L.globalAlpha = o.stage.lux; L.fillStyle = '#e8ecf4'; L.fillRect(0, 0, vw, vh); L.globalAlpha = 1; }
    if (o.flickerAll !== undefined && o.flickerAll < 1) { L.globalCompositeOperation = 'multiply'; const q = Math.round(o.flickerAll * 255); L.fillStyle = 'rgb(' + q + ',' + q + ',' + q + ')'; L.fillRect(0, 0, vw, vh); }
    this.lightPeople(L);
    g.globalCompositeOperation = 'multiply'; g.drawImage(this.lcv, 0, 0);
    if (this.boltGlow > 0) {
      // 번개. 조명이 이미 밝은 곳도 함께 밝아지도록 화면에 직접 더한다. 번쩍임 줄이기를 켜면 깜빡이지 않고 은은하게만 밝아진다.
      this.boltGlow = Math.max(0, this.boltGlow - dt * 3);
      g.globalCompositeOperation = 'color-dodge'; g.globalAlpha = this.boltGlow * (this.calm ? 0.1 : Math.sin(this.time * 52) > -0.3 ? 0.55 : 0.2);
      g.drawImage(this.light.sky, ox, oy, vw, vh, 0, 0, vw, vh); g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'source-over';

    // 어두운 곳의 인물은 윤곽을 밝게 그린다.
    if (!p.nvg) {
      for (const q of this.people) if (q.dim && q.pose !== 'dead') { g.globalAlpha = q.i === 0 ? 0.5 : 0.42 * q.a; this.person(q, 1); }
      g.globalAlpha = 1;
    }
    if (p.nvg && !o.free) {
      g.globalCompositeOperation = 'multiply'; g.fillStyle = '#4fe476'; g.fillRect(0, 0, vw, vh);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 1; g.fillStyle = '#04240c'; g.fillRect(0, 0, vw, vh); g.globalAlpha = 0.5;
      for (let i = 0; i < lamps.length; i++) { const l = lamps[i]; if (!lampLit(s, i) || !inView(l.x, l.y, 90) || !pointVisible(s, l.x, l.y)) continue; const R = l.r * T * 0.62; g.drawImage(this.whiteGlow, X(l.x) - R, Y(l.y) - R, R * 2, R * 2); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      // 인물은 불빛 번짐 위에 단색 그림으로 다시 그려 뭉개지지 않게 한다.
      for (const q of this.people) this.person(q, 2);
      g.globalAlpha = 0.5;
      const nx = Math.floor(Math.random() * 128), ny = Math.floor(Math.random() * 128);
      for (let y = -ny; y < vh; y += 128) for (let x = -nx; x < vw; x += 128) g.drawImage(this.noise, x, y);
      g.globalAlpha = 1;
    }
    // 전등 갓과 빛 번짐
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i]; if (!inView(l.x, l.y, 60)) continue;
      const lit = lampLit(s, i), fx = l.fixture;
      if (fx === 'screen') { if (lit) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.4 + Math.sin(this.time * 9) * 0.08; g.drawImage(this.glow(l.color), X(l.x) - 26, Y(l.y) - 26, 52, 52); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } continue; }
      const name = fx === 'beacon' ? 'beaconOn' : fx + (s.lamps[i].broken ? 'Broken' : lit ? 'On' : 'Off');
      if (fx === 'pool') { if (lit && !p.nvg) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.35 + Math.sin(this.time * 1.7 + i) * 0.08; g.drawImage(this.glow(l.color), X(l.x) - 60, Y(l.y) - 34, 120, 68); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } continue; }
      // 등 아래에 인물이 있으면 등을 옅게 그려 인물을 가리지 않는다.
      const near = (x: number, y: number): boolean => Math.abs(l.x - x) < 1.3 && l.y - y < 1.1 && y - l.y < 2;
      let under = near(px, py) && !o.free;
      for (const id of this.drawn) if (near(s.enemies[id].x, s.enemies[id].y)) under = true;
      if (vip && list.vip && near(vip.x, vip.y)) under = true;
      const veil = under && (fx === 'ceil' || fx === 'pendant') ? 0.14 : under ? 0.5 : 1;
      const blink = fx === 'beacon' ? (Math.sin(this.time * 5) > 0 ? 1 : 0.25) : 1;
      g.globalAlpha = (lit ? 1 : 0.5) * veil; g.drawImage(this.lampSpr[name], X(l.x) - (fx === 'pole' ? 22 : 16), Y(l.y) - 8); g.globalAlpha = 1;
      if (lit && !p.nvg) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = (under ? 0.18 : fx === 'pendant' ? 0.4 : 0.6) * blink * (o.flickerAll ?? 1); const R = fx === 'beacon' ? 20 : 34; g.drawImage(this.glow(l.color), X(l.x) - R, Y(l.y) - R, R * 2, R * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    }
    this.drawCams(w, X, Y, inView);
    if (mission.rain && !o.free) this.rain(s.bolt > 0, ox, oy, X, Y, inView, w);
    this.drawSmoke(g, w, X, Y);
    // 총알 궤적, 총구 화염, 레이저, 불꽃
    g.globalCompositeOperation = 'lighter';
    for (const i of list.bullets) { const b = s.bullets[i]; const x = b.x * T - ox, y = b.y * T - oy - this.figs.gunLift(b.low); g.strokeStyle = b.owner < 0 ? '#ffe9b0' : '#ff9a70'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - b.dx * 20, y - b.dy * 20); g.stroke(); }
    const fl = this.flash[Math.floor(this.time * 60) % 3];
    // 총은 가슴 높이로 든다. 화염과 레이저를 그 높이만큼 위로 옮긴다.
    const up = this.figs.gunLift(p.crouch), upE = this.figs.gunLift(false), reach = this.figs.muzzle('s_' + gun.id, p.ang, p.crouch);
    const fire = (x: number, y: number, a: number, off: number, small: number, z: number): void => { const c = Math.cos(a) * small, q = Math.sin(a) * small; g.setTransform(c, q, -q, c, x * T - ox + Math.cos(a) * off, y * T - oy - z + Math.sin(a) * off); g.drawImage(fl, 0, -8); g.setTransform(1, 0, 0, 1, 0, 0); };
    if (p.flashT > 0.03) fire(px, py, p.ang, reach, 1, up); else if (this.pistolFlash > 0.02) fire(px, py, p.ang, reach, 0.5, up);
    for (const id of this.drawn) { const e = s.enemies[id]; if (e.flashT > 0.04) fire(e.x, e.y, e.ang, this.figs.muzzle(e.who, e.ang, false), 1, upE); }
    if (p.aiming && !p.dead && !p.act) {
      const aim = w.shotAng(), dx = Math.cos(aim), dy = Math.sin(aim);
      let t = raycast(px, py, dx, dy, p.range, p.crouch, p.crouch ? 1.1 : 0); const wall = hit.kind !== 0; let onE = false, foe = -1;
      for (const id of this.drawn) { const e = s.enemies[id], lx = e.x - px, ly = e.y - py, al = lx * dx + ly * dy; if (al > 0 && al < t && Math.abs(lx * dy - ly * dx) < 0.34) { t = al; onE = true; foe = id; } }
      // 전등, 카메라, 표적은 총보다 낮게 그려져 있다. 쏘면 맞는 방향일 때 레이저를 그 물체까지 내려 긋는다.
      let end = up;
      const low = (x: number, y: number, r: number, z: number): void => { const lx = x - px, ly = y - py, al = lx * dx + ly * dy; if (!onE && al > 0 && al < t && Math.abs(lx * dy - ly * dx) < r && pointVisible(s, x, y)) { t = al; end = z; } };
      for (const q of w.targets) if (q.hit <= 0) low(q.x, q.y, 0.36, 3);
      for (let i = 0; i < lamps.length; i++) if (!s.lamps[i].broken && !lampFixed(i)) low(lamps[i].x, lamps[i].y, 0.32, 0);
      for (let i = 0; i < cams.length; i++) if (!s.cams[i].broken) low(cams[i].x, cams[i].y, 0.34, 0);
      if (end !== up) onE = true;
      const x0 = px * T - ox + Math.cos(p.ang) * reach, y0 = py * T - oy + Math.sin(p.ang) * reach - up;
      let x1 = (px + dx * t) * T - ox, y1 = (py + dy * t) * T - oy - end;
      // 맞는 적이면 가슴 한가운데까지 긋는다. 빗나가는 적은 레이저가 몸 뒤로 지나가게 지워서 맞는 것처럼 보이지 않게 한다.
      const m = this.marks.find(q => q.i === foe + 1); if (foe >= 0 && m) { x1 = m.fx; y1 = m.fy - up; }
      const b = this.bg; b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, vw, vh);
      b.strokeStyle = onE ? 'rgba(255,60,50,.85)' : 'rgba(255,70,60,.45)'; b.lineWidth = 1; b.beginPath(); b.moveTo(x0, y0); b.lineTo(x1, y1); b.stroke();
      if (wall || onE) { b.fillStyle = '#ff5a48'; b.fillRect(Math.round(x1) - 1, Math.round(y1) - 1, 3, 3); }
      b.globalCompositeOperation = 'destination-out';
      for (const q of this.marks) if (q.i > 0 && q.i < 18 && q.i !== foe + 1) b.drawImage(q.cell.page, q.cell.x, q.cell.y, FW, FH, q.x, q.y, FW, FH);
      g.drawImage(this.bcv, 0, 0);
    }
    g.globalCompositeOperation = 'source-over';
    this.particles(dt, false, X, Y);

    // 시야로 잘라 화면에 옮긴다.
    const q = this.out, S = SS;
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.imageSmoothingEnabled = false;
    q.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (o.free) q.drawImage(this.wcv, (ox - left) * S, (oy - top) * S, vw * S, vh * S);
    else {
      buildPoly(this.poly, px, py, p.ang, p.fovHalf, p.range, p.crouch, true, true);
      buildPoly(this.near, px, py, 0, Math.PI, VISION.near + 0.25, p.crouch);
      const sx = (px * T - left) * S, sy = (py * T - top) * S;
      this.path(q, this.poly.pts, this.poly.n, left, top, S); q.fillStyle = '#fff'; q.fill();
      q.imageSmoothingEnabled = true;
      const R = p.range * T * S; q.globalCompositeOperation = 'destination-in'; q.drawImage(this.fall, sx - R, sy - R, R * 2, R * 2);
      const ng = this.ng, half = 48, zs = half / ((VISION.near + 0.25) * T);
      ng.setTransform(1, 0, 0, 1, 0, 0); ng.globalCompositeOperation = 'source-over'; ng.clearRect(0, 0, 96, 96);
      this.path(ng, this.near.pts, this.near.n, px * T - half / zs, py * T - half / zs, zs); ng.fillStyle = '#fff'; ng.fill();
      ng.globalCompositeOperation = 'destination-in'; ng.drawImage(this.nearFall, 0, 0);
      q.globalCompositeOperation = 'source-over'; const nr = (VISION.near + 0.25) * T * S; q.drawImage(this.ncv, sx - nr, sy - nr, nr * 2, nr * 2);
      q.imageSmoothingEnabled = false;
      // 발이 보이는 인물은 머리가 벽이나 시야 경계를 넘어도 온전히 보이게 한다.
      for (const m of this.marks) { q.globalAlpha = m.a; q.drawImage(m.cell.page, m.cell.x, m.cell.y, FW, FH, (ox - left + m.x) * S, (oy - top + m.y) * S, FW * S, FH * S); } q.globalAlpha = 1;
      q.globalCompositeOperation = 'source-in'; q.drawImage(this.wcv, (ox - left) * S, (oy - top) * S, vw * S, vh * S);
      if (s.smokes.length > 0) {
        // 연기 너머는 보이지 않으므로 검은 구멍으로 남는다. 시선이 닿는 방향의 빈 곳을 연기로 채워 덩어리로 보이게 한다.
        buildPoly(this.fog, px, py, p.ang, p.fovHalf, p.range, p.crouch, true, false);
        q.save(); this.path(q, this.fog.pts, this.fog.n, left, top, S); q.clip(); q.globalCompositeOperation = 'destination-over'; q.setTransform(S, 0, 0, S, (ox - left) * S, (oy - top) * S);
        this.drawSmoke(q, w, X, Y); q.restore();
      }
      if (VISION.memory === 'dim') this.memory(q, left, top);
      if (o.stage) this.stage(q, o.stage, sx, sy, () => q.drawImage(this.wcv, (ox - left) * S, (oy - top) * S, vw * S, vh * S));
      q.globalCompositeOperation = 'source-over';
      this.overlay(w, q, o, prev);
    }
    if (p.white > 0 && !o.free) { q.globalAlpha = clamp(p.white * 1.6, 0, 1); q.fillStyle = this.calm ? '#5a6270' : '#f4f8ff'; q.fillRect(0, 0, this.canvas.width, this.canvas.height); q.globalAlpha = 1; }
  }

  /** 감시 카메라와 감지 범위. 시야로 자르기 전에 그리므로 시야 안에서만 보인다. */
  private drawCams(w: World, X: (x: number) => number, Y: (y: number) => number, inView: (x: number, y: number, m: number) => boolean): void {
    const g = this.g, s = w.s;
    for (let i = 0; i < cams.length; i++) {
      const d = cams[i], c = s.cams[i]; if (!inView(d.x, d.y, CAM.range * T)) continue;
      const on = !c.broken && !s.camsOff, x = X(d.x), y = Y(d.y);
      if (on) {
        buildPoly(this.camPoly, d.x, d.y, c.ang, CAM.half, CAM.range, false, false);
        this.path(g, this.camPoly.pts, this.camPoly.n, this.ox, this.oy, 1);
        g.globalAlpha = c.sees ? 0.3 : 0.15; g.fillStyle = c.sees ? '#ff5a40' : '#8fd8ff'; g.fill();
        g.globalAlpha = c.sees ? 0.9 : 0.4; g.strokeStyle = g.fillStyle; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
      }
      const a = c.broken ? d.ang + 0.6 : c.ang;
      g.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x, y); g.drawImage(this.camSpr[c.broken ? 2 : on ? 0 : 1], -7, -8); g.setTransform(1, 0, 0, 1, 0, 0);
      if (on && Math.sin(this.time * 6) > 0) { g.globalCompositeOperation = 'lighter'; g.drawImage(this.glow('#ff5040'), x - 9, y - 9, 18, 18); g.globalCompositeOperation = 'source-over'; }
    }
  }
  private camPoly = newPoly();
  private rainX = Float32Array.from({ length: 190 }, () => Math.random()); private rainY = Float32Array.from({ length: 190 }, () => Math.random());
  /** 바깥에만 내리는 빗줄기, 바닥의 물방울, 물웅덩이에 비친 불빛 */
  private rain(flash: boolean, ox: number, oy: number, X: (x: number) => number, Y: (y: number) => number, inView: (x: number, y: number, m: number) => boolean, w: World): void {
    const g = this.g, vw = this.vw, vh = this.vh, nv = w.s.player.nvg;
    g.globalCompositeOperation = 'lighter';
    if (!nv) for (const q of this.pud) {
      if (q.lamp < 0 || !inView(q.x, q.y, 40) || !lampLit(w.s, q.lamp)) continue;
      const l = lamps[q.lamp], k = clamp(1 - q.d / (l.r * 1.1), 0, 1), S = q.r * T;
      g.globalAlpha = 0.25 + k * 0.5 + Math.sin(this.time * 3 + q.x) * 0.06;
      g.drawImage(this.glow(l.color), X(q.x) - S * 0.55, Y(q.y) - S * 0.5, S * 1.1, S);
    }
    g.globalCompositeOperation = 'source-over';
    const drop = nv ? '#7affa0' : flash ? '#ffffff' : '#a8c4ee';
    g.fillStyle = drop;
    for (let i = 0; i < this.rainX.length; i++) {
      // 지도 좌표에 고정된 비라서 걸어도 빗줄기가 함께 끌려오지 않는다.
      const t = this.time * (1.5 + (i % 7) * 0.09) + this.rainY[i], n = Math.floor(t), u = t - n, jx = hash(i, n, 31), jy = hash(i, n, 32);
      const wx = Math.floor(ox / vw) * vw + jx * vw, wy = Math.floor(oy / vh) * vh + jy * vh, bx = wx < ox ? wx + vw : wx, by = wy < oy ? wy + vh : wy;
      if (indoorAt(bx / T, by / T)) continue;
      const x = Math.round(bx - ox), y = Math.round(by - oy);
      if (u < 0.62) { const h = (0.62 - u) * 110; g.globalAlpha = 0.34; g.fillRect(x + Math.round(h * 0.16), y - Math.round(h) - 8, 1, 9); }
      else { const k = (u - 0.62) / 0.38; g.globalAlpha = (1 - k) * 0.5; const r = 1 + Math.round(k * 3); g.fillRect(x - r, y, 1, 1); g.fillRect(x + r, y, 1, 1); g.fillRect(x - r + 1, y - 1, r * 2 - 1, 1); g.fillRect(x - r + 1, y + 1, r * 2 - 1, 1); }
    }
    g.globalAlpha = 1;
  }
  private drawSmoke(g: CanvasRenderingContext2D, w: World, X: (x: number) => number, Y: (y: number) => number): void {
    for (const q of w.s.smokes) {
      const life = clamp((SMOKE.time - q.t) * 2.5, 0, 1) * clamp(q.t * 1.2, 0, 1);
      // 가운데는 큰 덩어리로 채우고, 가장자리는 작은 덩어리를 둘러 연기의 경계가 보이게 한다.
      for (let k = 0; k < 24; k++) {
        const rim = k >= 8, a = rim ? k * Math.PI / 8 + this.time * 0.18 : k * 2.4 - this.time * 0.25, d = rim ? q.r * (0.8 + Math.sin(this.time * 0.9 + k * 1.7) * 0.07) : Math.sqrt(k / 8) * q.r * 0.6, R = q.r * T * ((rim ? 0.5 : 0.75) + Math.sin(this.time * 1.3 + k) * 0.05);
        g.globalAlpha = (rim ? 0.8 : 0.6) * life; g.drawImage(this.puff, X(q.x + Math.cos(a) * d) - R, Y(q.y + Math.sin(a) * d) - R, R * 2, R * 2);
      }
      g.globalAlpha = 1;
    }
  }

  /** 소개 장면: 시야로 자른 그림 밑에 자르지 않은 그림을 깔고, 가장자리와 초점 밖을 어둡게 한다. */
  private stage(q: CanvasRenderingContext2D, o: Stage, sx: number, sy: number, full: () => void): void {
    const cw = this.canvas.width, ch = this.canvas.height;
    if (o.outside > 0) { q.globalCompositeOperation = 'destination-over'; q.globalAlpha = o.outside; full(); q.globalAlpha = 1; }
    q.globalCompositeOperation = 'source-over';
    const veil = (x: number, y: number, r0: number, r1: number, a: number): void => { const g = q.createRadialGradient(x, y, r0, x, y, r1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + a.toFixed(3) + ')'); q.fillStyle = g; q.fillRect(0, 0, cw, ch); };
    if (o.edge > 0) veil(sx, sy, lerp(cw * 0.7, 5 * T * SS, o.edge), lerp(cw, 14 * T * SS, o.edge), Math.min(1, o.edge * 1.2));
    if (o.focus && o.focus.a > 0) { const f = o.focus, r = f.r * T * SS; veil((f.x * T - this.left) * SS, (f.y * T - this.top) * SS, r * 0.7, r * 1.6, f.a); }
  }
  private path(q: CanvasRenderingContext2D, pts: Float64Array, n: number, left: number, top: number, S: number): void {
    q.beginPath();
    for (let i = 0; i < n; i++) { const x = (pts[i * 2] * T - left) * S, y = (pts[i * 2 + 1] * T - top) * S; if (i === 0) q.moveTo(x, y); else q.lineTo(x, y); }
    q.closePath();
  }
  /** VISION.memory가 'dim'일 때만 지나온 곳을 흐리게 깐다. */
  private memory(q: CanvasRenderingContext2D, left: number, top: number): void {
    if (!this.seen) this.seen = makeCanvas(W * T, HMAX * T);
    const m = ctx2d(this.seen); m.globalCompositeOperation = 'source-over'; this.path(m, this.poly.pts, this.poly.n, 0, 0, 1); m.save(); m.clip(); m.drawImage(this.ground, 0, 0); m.restore();
    q.globalCompositeOperation = 'destination-over'; q.globalAlpha = 0.13; q.drawImage(this.seen, left, top, this.viewW, VIEW_H, 0, 0, this.viewW * SS, VIEW_H * SS); q.globalAlpha = 1;
  }

  private particles(dt: number, ground: boolean, X: (x: number) => number, Y: (y: number) => number): void {
    const g = this.g;
    for (const p of this.parts) {
      if (!p.on) continue;
      const stays = p.kind === K_SHELL || p.kind === K_GLASS || p.kind === K_BLOOD || p.kind === K_BULB, low = stays || p.kind === K_DUST;
      if (low !== ground) continue;
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 9 * dt; p.a += p.va * dt;
      const drag = Math.exp(-dt * (p.kind === K_SPARK ? 7 : 4)); p.vx *= drag; p.vy *= drag;
      if (p.z < 0) { p.z = 0; p.vz *= -0.4; }
      const x = X(p.x), y = Y(p.y) - Math.round(p.z * 6);
      g.fillStyle = p.c;
      if (p.kind === K_SHELL) { if (Math.abs(Math.cos(p.a)) > 0.5) g.fillRect(x, y, 3, 1); else g.fillRect(x, y, 1, 3); }
      else if (p.kind === K_DUST) { g.globalAlpha = 0.14 * (p.life / p.max); const r = 2 + (1 - p.life / p.max) * 5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1; }
      else if (p.kind === K_SPARK) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, (p.life / p.max) * 1.6); g.fillRect(x, y, 2, 1); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      else g.fillRect(x, y, p.kind === K_BLOOD ? 2 : 1, p.kind === K_BLOOD ? 2 : 1);
      if (p.life <= 0) {
        p.on = false;
        if (stays) { const d = this.dg; d.fillStyle = p.c; d.globalAlpha = p.kind === K_BLOOD ? 0.7 : 0.95; const wx = Math.round(p.x * T), wy = Math.round(p.y * T); if (p.kind === K_SHELL) { d.fillRect(wx, wy, 3, 1); d.fillStyle = '#6a4a18'; d.fillRect(wx, wy + 1, 3, 1); } else d.fillRect(wx, wy, p.kind === K_BLOOD ? 2 : 1, 1); d.globalAlpha = 1; }
      }
    }
  }

  private overlay(w: World, q: CanvasRenderingContext2D, o: FrameOpts, prev: Float64Array): void {
    const s = w.s, p = s.player, S = SS, sx = (this.px * T - this.left) * S, sy = (this.py * T - this.top - this.figs.gunLift(p.crouch) * 0.7) * S, cw = this.canvas.width, ch = this.canvas.height;
    // 들리는 소리: 화면 밖이면 가장자리에 표시한다. 소개 장면에서는 크고 진하게 그린다.
    for (const r of this.rip) {
      if (!r.on) continue;
      r.t += o.dt; const life = r.kind === 0 ? 0.75 : 1.1; if (r.t > life) { r.on = false; continue; }
      const u = r.t / life, x = clamp((r.x * T - this.left) * S, 26, cw - 26), y = clamp((r.y * T - this.top) * S, 26, ch - 26), b = o.stage ? 2 : 1, R = (r.kind === 0 ? 7 : 11) * S * b;
      q.strokeStyle = r.kind === 2 ? '#ffd9a0' : '#a8c4e8'; q.lineWidth = 1.5 * b;
      q.globalAlpha = (1 - u) * 0.5 * b; q.beginPath(); q.arc(x, y, 3 + R * u, 0, TAU); q.stroke();
      if (u > 0.25) { q.globalAlpha = (1 - u) * 0.35; q.beginPath(); q.arc(x, y, 1 + R * (u - 0.25), 0, TAU); q.stroke(); }
    }
    q.globalAlpha = 1;
    // 나를 알아채는 중인 적의 방향과 수치
    if (!p.dead) for (const e of s.enemies) {
      if (e.dead || (e.mode !== 'combat' && (e.meter < 0.06 || !(e.sees || e.mode === 'suspicious' || e.mode === 'investigate')))) continue;
      if (e.mode === 'combat' && !e.sees) continue;
      const a = Math.atan2(e.y - p.y, e.x - p.x), R = 30 * S, h = 0.36, m = e.mode === 'combat' ? 1 : clamp(e.meter, 0, 1);
      q.lineWidth = 3.5 * S * 0.6; q.lineCap = 'butt';
      q.strokeStyle = 'rgba(10,12,18,.75)'; q.lineWidth = 7; q.beginPath(); q.arc(sx, sy, R, a - h - 0.03, a + h + 0.03); q.stroke();
      q.strokeStyle = 'rgba(200,210,225,.28)'; q.lineWidth = 4; q.beginPath(); q.arc(sx, sy, R, a - h, a + h); q.stroke();
      q.strokeStyle = m >= 1 ? '#ff4438' : m > 0.6 ? '#ff9a3c' : '#ffe070'; q.beginPath(); q.arc(sx, sy, R, a - h * m, a + h * m); q.stroke();
    }
    // 보이는 적의 머리 위 표시
    q.textAlign = 'center'; q.font = '22px Galmuri11';
    for (const id of this.drawn) {
      const e = s.enemies[id]; const t = e.blind > 0 || e.stagger > 0 ? '*' : e.mode === 'combat' ? '!' : e.mode === 'suspicious' || e.mode === 'investigate' || e.mode === 'search' ? '?' : '';
      if (!t) continue;
      const x = (lerp(prev[2 + id * 2], e.x, o.alpha) * T - this.left) * S, y = (lerp(prev[3 + id * 2], e.y, o.alpha) * T - this.top) * S - (this.figs.headLift(false) + 4) * S;
      q.fillStyle = '#07080b'; q.fillText(t, x + 2, y + 2); q.fillStyle = t === '!' ? '#ff5144' : t === '?' ? '#ffd866' : '#cfe6ff'; q.fillText(t, x, y);
    }
    // 암살할 수 있는 적의 머리 위에 아래를 가리키는 칼을 띄운다.
    const kt = w.options[0];
    if (kt?.kind === 'takedown' && !p.act) {
      const e = s.enemies[kt.ref], x = Math.round((lerp(prev[2 + e.id * 2], e.x, o.alpha) * T - this.left) * S), y = Math.round((lerp(prev[3 + e.id * 2], e.y, o.alpha) * T - this.top) * S - (this.figs.headLift(false) + 14) * S + Math.sin(this.time * 7) * 3);
      q.fillStyle = '#07080b'; q.fillRect(x - 9, y - 9, 18, 8); q.fillRect(x - 5, y - 20, 10, 32); q.beginPath(); q.moveTo(x - 6, y + 10); q.lineTo(x + 6, y + 10); q.lineTo(x, y + 20); q.fill();
      q.fillStyle = '#ffbe55'; q.fillRect(x - 7, y - 7, 14, 4); q.fillRect(x - 3, y - 18, 6, 11); q.fillStyle = '#fff3d6'; q.fillRect(x - 3, y - 3, 6, 13); q.beginPath(); q.moveTo(x - 3, y + 10); q.lineTo(x + 3, y + 10); q.lineTo(x, y + 16); q.fill();
    }
    // 길을 따라 다음에 갈 방향
    if (!p.dead) {
      if (o.way !== undefined && o.way !== null) {
        const a = o.way, R = 41 * S, x = sx + Math.cos(a) * R, y = sy + Math.sin(a) * R;
        q.save(); q.translate(x, y); q.rotate(a); q.globalAlpha = 0.8; q.fillStyle = '#07080b'; q.beginPath(); q.moveTo(15, 0); q.lineTo(-8, -13); q.lineTo(-2, 0); q.lineTo(-8, 13); q.fill(); q.fillStyle = s.objective === 1 ? '#8fd0ff' : '#8affa8'; q.beginPath(); q.moveTo(11, 0); q.lineTo(-5, -9); q.lineTo(1, 0); q.lineTo(-5, 9); q.fill(); q.restore(); q.globalAlpha = 1;
      }
    }
    // 튜토리얼에서 지금 가거나 쏠 곳
    if (w.guide) {
      const x = (w.guide.x * T - this.left) * S, y = (w.guide.y * T - this.top) * S, u = (this.time * 0.9) % 1, R = 17 * S;
      q.strokeStyle = '#07080b'; q.lineWidth = 7; q.globalAlpha = 0.6; q.beginPath(); q.arc(x, y, R, 0, TAU); q.stroke();
      q.strokeStyle = '#ffbe55'; q.lineWidth = 4; q.globalAlpha = 1; q.beginPath(); q.arc(x, y, R, 0, TAU); q.stroke();
      q.lineWidth = 3; q.globalAlpha = 1 - u; q.beginPath(); q.arc(x, y, R + u * 12 * S, 0, TAU); q.stroke(); q.globalAlpha = 1;
    }
    // 뒤처진 기술자의 방향
    if (s.vip && s.vip.mode !== 'bound' && !p.dead && s.vip.hp > 0 && !w.draw.vip) {
      const a = Math.atan2(s.vip.y - p.y, s.vip.x - p.x), x = sx + Math.cos(a) * 34 * S, y = sy + Math.sin(a) * 34 * S;
      q.globalAlpha = 0.9; q.fillStyle = '#07080b'; q.beginPath(); q.arc(x, y, 8, 0, TAU); q.fill(); q.fillStyle = '#ffd866'; q.beginPath(); q.arc(x, y, 5, 0, TAU); q.fill(); q.globalAlpha = 1;
    }
    // 던질 위치
    if (o.throwAt) {
      const x = (o.throwAt.x * T - this.left) * S, y = (o.throwAt.y * T - this.top) * S;
      q.strokeStyle = '#e8f4ff'; q.lineWidth = 2; q.setLineDash([8, 7]); q.beginPath(); q.moveTo(sx, sy); q.quadraticCurveTo((sx + x) / 2, Math.min(sy, y) - 24, x, y); q.stroke();
      q.beginPath(); q.arc(x, y, 26 + Math.sin(this.time * 8) * 2, 0, TAU); q.stroke(); q.setLineDash([]); q.fillStyle = '#e8f4ff'; q.fillRect(x - 2, y - 2, 4, 4);
    }
    // 진행 원(해제, 전원 차단, 구급낭). 제압과 암살은 동작 자체가 진행을 보여 준다.
    const pr = p.act?.kind === 'takedown' ? 0 : p.act ? (p.act.kind === 'defuse' ? s.defuse / 4 : p.act.t / p.act.dur) : p.med > 0 ? 1 - p.med / 2.2 : 0;
    if (pr > 0) { q.lineWidth = 7; q.strokeStyle = 'rgba(8,10,14,.8)'; q.beginPath(); q.arc(sx, sy, 21 * S, 0, TAU); q.stroke(); q.lineWidth = 4; q.strokeStyle = p.med > 0 ? '#7affa0' : '#8fd0ff'; q.beginPath(); q.arc(sx, sy, 21 * S, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(pr, 0, 1)); q.stroke(); }
  }
  /** 화면 비율 좌표(0..1)를 지도 좌표로 바꾼다. */
  toWorld(u: number, v: number): { x: number; y: number } { return { x: (this.left + u * this.viewW) / T, y: (this.top + v * VIEW_H) / T }; }
  get tileCss(): number { return 1 / (VIEW_H / T); }
}
