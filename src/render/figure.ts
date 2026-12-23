import { LOOKS, type Look } from './chars';
import { T as TILE } from './ground';
import { Pix, ctx2d, hash, makeCanvas, mix, shade } from './pix';

/**
 * 비스듬히 본 인물 스프라이트. 인물을 작은 입체 도형으로 세우고 카메라를 기울여 1px 단위로 찍는다.
 * 명암은 4단계로만 나누고 도형이 겹치는 경계에 어두운 선을 넣어 도트처럼 보이게 한다.
 * 원점은 발이 닿는 바닥이고, 판정 위치와 같다.
 */
export const FW = 72, FH = 72, OX = 36, OY = 47;
/**
 * 자세 이름. 순서가 있는 자세는 ph에 몇 번째 그림인지 담는다.
 * knife 0~3: 달려들기, 붙잡고 치켜들기, 찌르기, 버티기. choke와 held: 앞뒤로 버티는 2장. reload 0~3: 탄창 빼기, 새 탄창 꺼내기, 끼우기, 장전 손잡이 당기기.
 * throw 0~1: 뒤로 젖히기, 던진 뒤. dead 0~3: 등을 대고 쓰러짐, 엎어짐, 옆으로 웅크림, 팔을 깔고 엎드림(뒤의 2개는 기절).
 */
export type PoseId = 'idle' | 'aim' | 'walk' | 'reload' | 'throw' | 'med' | 'work' | 'drag' | 'knife' | 'choke' | 'held' | 'stagger' | 'blind' | 'bound' | 'chair' | 'dead';
/** 0은 원래 색, 1은 윤곽선, 2는 야간투시경 색 */
export type Skin = 0 | 1 | 2;
type V = [number, number, number];
type Basis = [V, V, V];
type Ramp = [number, number, number, number];
/** 색 여러 개를 주면 얼룩무늬로 섞는다. */
type Mat = Ramp[];

/**
 * 주인공 복장의 색. 여기 숫자만 바꾸면 모든 자세의 색이 바뀐다. 파란색과 청록색은 쓰지 않는다.
 * camo는 전투복 얼룩무늬에 섞는 색이고, 비우면 단색이다.
 */
export interface Kit { cloth: number; camo: number[]; vest: number; pouch: number; strap: number; pack: number; helmet: number; mask: number; goggle: number; nvg: number; headset: number; glove: number; pad: number; boot: number; rim: number }
export const KITS: Record<'multicam' | 'black', Kit> = {
  multicam: { cloth: 0x9c9062, camo: [0x6a7040, 0x5c4a32, 0xb9ac7e], vest: 0x86643a, pouch: 0xb98f56, strap: 0x4e3d26, pack: 0x7a6038, helmet: 0xa48c5a, mask: 0x3c3628, goggle: 0x14120f, nvg: 0x2c2a27, headset: 0x3a3828, glove: 0x54452f, pad: 0x4a4028, boot: 0x6a5236, rim: 0xe9dfc8 },
  black: { cloth: 0x4e4b48, camo: [], vest: 0x201f1e, pouch: 0x7d7872, strap: 0x99938b, pack: 0x2c2a28, helmet: 0x3e3b38, mask: 0x1a1918, goggle: 0x0e0d0c, nvg: 0x494540, headset: 0x736e67, glove: 0x1e1d1c, pad: 0x8a847c, boot: 0x1e1c1b, rim: 0xe6dfd2 },
};
export type KitId = keyof typeof KITS;
/** 게임에서 쓰는 복장 */
export const KIT: KitId = 'multicam';

/** 카메라를 수직에서 기울인 각도, 키, 너비, 머리, 팔다리 굵기, 총 굵기의 배율, 몸이 향하는 방향의 개수, 명암 차이 */
const TILT = (50 * Math.PI) / 180, Z0 = 0.93, W0 = 1.16, HEAD = 1.36, LIMB = 1.26, GUN = 1.3, DIRS = 8, C = 1.2;
const KY = Math.cos(TILT), KZ = Math.sin(TILT), VIEW: V = [0, KZ, KY], TAU = Math.PI * 2;

const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const LIGHT = norm([-0.5, 0.42, 0.8]);

function ramp(c: number, k = 1): Ramp { return [mix(shade(c, 1 - 0.56 * k), 0x120e0a, 0.22), mix(shade(c, 1 - 0.28 * k), 0x1c1610, 0.1), c, mix(shade(c, 1 + 0.26 * k), 0xfff2d8, 0.12 * k)]; }
const mat = (c: number, k = C): Mat => [ramp(c, k)];
const flat = (c: number): Mat => [[c, c, c, c]];
const dull = (m: Mat, f: number): Mat => m.map(r => r.map(c => shade(c, f)) as Ramp);

/** 부드럽게 이어지는 3차원 노이즈(0..1) */
function blotch(p: V, size: number, s: number): number {
  const q = p.map(v => v / size + 50), i = q.map(Math.floor), f = q.map((v, k) => { const t = v - i[k]; return t * t * (3 - 2 * t); });
  let sum = 0;
  for (let k = 0; k < 8; k++) { const a = k & 1, b = (k >> 1) & 1, c = k >> 2; sum += hash(i[0] + a + (i[2] + c) * 71, i[1] + b, s) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (c ? f[2] : 1 - f[2]); }
  return sum;
}
/** 옷 위의 한 점에 들어갈 얼룩 번호. 몸에 고정된 좌표로 계산해서 걸어도 무늬가 옷과 함께 움직인다. */
function spot(p: V): number { return blotch(p, 3.4, 3) > 0.56 ? 1 : blotch(p, 3.1, 11) > 0.63 ? 2 : blotch(p, 2.9, 23) > 0.67 ? 3 : 0; }

/** 도형을 화면에 찍는 판. 앞뒤는 깊이로 가린다. */
class Rig {
  private depth = new Float32Array(FW * FH).fill(-1e9);
  private part = new Int16Array(FW * FH);
  private col = new Int32Array(FW * FH);
  at(p: V): [number, number] { return [OX + p[0], OY + p[1] * KY - p[2] * KZ]; }
  private put(i: number, t: number, g: number, n: V, m: Mat, local: V): void {
    const l = dot(n, LIGHT), r = m.length > 1 ? m[spot(local)] : m[0];
    this.depth[i] = t; this.part[i] = g; this.col[i] = r[l > 0.8 ? 3 : l > 0.36 ? 2 : l > -0.08 ? 1 : 0];
  }
  private span(cx: number, cy: number, rx: number, ry: number, f: (i: number, p: V) => void): void {
    for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(FH - 1, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(FW - 1, cx + rx); x++) {
      const sx = x + 0.5 - OX, sy = y + 0.5 - OY;
      f(y * FW + x, [sx, sy * KY, -sy * KZ]);
    }
  }
  /** 타원체. cut이 참을 돌려주는 부분은 잘라 낸다. */
  ell(c: V, r: V, b: Basis, m: Mat, g: number, cut?: (p: V) => boolean): void {
    const [cx, cy] = this.at(c), R = Math.max(r[0], r[1], r[2]) + 1, a = [0, 1, 2].map(k => dot(VIEW, b[k]) / r[k]), A = a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
    this.span(cx, cy, R, R, (i, p) => {
      const d = add(p, c, -1), q = [0, 1, 2].map(k => dot(d, b[k]) / r[k]), B = q[0] * a[0] + q[1] * a[1] + q[2] * a[2], D = B * B - A * (q[0] * q[0] + q[1] * q[1] + q[2] * q[2] - 1);
      if (D < 0) return;
      const t = (-B + Math.sqrt(D)) / A; if (t <= this.depth[i]) return;
      const u = q.map((v, k) => v + t * a[k]), local: V = [u[0] * r[0], u[1] * r[1], u[2] * r[2]]; if (cut && cut(local)) return;
      let n: V = [0, 0, 0]; for (let k = 0; k < 3; k++) n = add(n, b[k], u[k] / r[k]);
      this.put(i, t, g, norm(n), m, local);
    });
  }
  box(c: V, h: V, b: Basis, m: Mat, g: number): void {
    const [cx, cy] = this.at(c), R = Math.hypot(h[0], h[1], h[2]) + 1, a = [0, 1, 2].map(k => dot(VIEW, b[k]));
    this.span(cx, cy, R, R, (i, p) => {
      const d = add(p, c, -1); let t0 = -1e9, t1 = 1e9, ax = 0;
      for (let k = 0; k < 3; k++) {
        const q = dot(d, b[k]);
        if (Math.abs(a[k]) < 1e-6) { if (Math.abs(q) > h[k]) return; continue; }
        const u = (-h[k] - q) / a[k], w = (h[k] - q) / a[k]; t0 = Math.max(t0, Math.min(u, w)); if (Math.max(u, w) < t1) { t1 = Math.max(u, w); ax = k; }
      }
      if (t0 > t1 || t1 <= this.depth[i]) return;
      const s = Math.sign(a[ax]); this.put(i, t1, g, [b[ax][0] * s, b[ax][1] * s, b[ax][2] * s], m, d);
    });
  }
  /** 굵기가 있는 막대. b는 얼룩무늬를 고정할 기준 방향이다. */
  cap(p0: V, p1: V, r0: number, r1: number, m: Mat, g: number, b?: Basis): void {
    const [x0, y0] = this.at(p0), [x1, y1] = this.at(p1), d0 = dot(p0, VIEW), d1 = dot(p1, VIEW), dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, R = Math.max(r0, r1) + 1, len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
    this.span((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(dx) / 2 + R, Math.abs(dy) / 2 + R, (i) => {
      const x = (i % FW) + 0.5, y = Math.floor(i / FW) + 0.5, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L)), ex = x - x0 - dx * t, ey = y - y0 - dy * t, r = r0 + (r1 - r0) * t, q = r * r - ex * ex - ey * ey;
      if (q < 0) return;
      const h = Math.sqrt(q), z = d0 + (d1 - d0) * t + h; if (z <= this.depth[i]) return;
      const o: V = [ex, ey * KY + h * KZ, -ey * KZ + h * KY];
      this.put(i, z, g, norm(o), m, b ? [dot(o, b[0]) + g * 7, dot(o, b[1]), t * len] : o);
    });
  }
  /** 눈, 렌즈처럼 1~2px로 찍는 점. 앞이 가려지면 찍지 않는다. */
  dot(p: V, c: number, w = 1, h = 1, slack = 1.6): void {
    const [x, y] = this.at(p), t = dot(p, VIEW), px = Math.round(x - w / 2), py = Math.round(y - h / 2);
    for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) { const i = (py + j) * FW + px + k; if (px + k >= 0 && px + k < FW && py + j >= 0 && py + j < FH && this.depth[i] > -1e8 && t + slack >= this.depth[i]) { this.col[i] = c; this.part[i] = 99; } }
  }
  /** 도형 경계에 어두운 선을 넣고 외곽선을 두른다. 주인공은 바깥에 밝은 선을 한 겹 더 두른다. */
  finish(halo: number): Pix {
    const p = new Pix(FW, FH), D = this.depth, on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < FW && y < FH && D[y * FW + x] > -1e8;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const i = y * FW + x; if (D[i] < -1e8) continue;
      let c = this.col[i];
      if (this.part[i] !== 99) {
        let line = false;
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (on(x + u, y + v)) { const j = (y + v) * FW + x + u, gap = D[j] - D[i]; if (this.part[j] !== this.part[i] && this.part[j] !== 99 && gap > 1.1) line = true; }
        if (line) c = shade(c, 0.5); else if (halo && (!on(x, y - 1) || !on(x - 1, y))) c = mix(c, halo, 0.22);
      }
      p.set(x, y, c);
    }
    p.outline(0x070605);
    if (halo) p.outline(halo, 0.62);
    return p;
  }
}

/** 어깨와 손 사이의 팔꿈치, 골반과 발 사이의 무릎 위치 */
function joint(a: V, b: V, l0: number, l1: number, pole: V): V {
  const d = add(b, a, -1), L = Math.min(Math.hypot(d[0], d[1], d[2]), l0 + l1 - 0.01), n = norm(d), x = (l0 * l0 - l1 * l1 + L * L) / (2 * L || 1), h = Math.sqrt(Math.max(0, l0 * l0 - x * x));
  const k = dot(pole, n), side = norm(add(pole, n, -k));
  return add(add(a, n, x), side, h);
}

interface FigSpec { look: Look; hero: boolean; vip: boolean }
/** 걷는 그림의 수. 0번에서 오른발, 8번에서 왼발이 바닥에 닿는다. */
export const WALKS = 16;
/** walk는 걷는 그림의 번호(0~15)이고 멈춰 있으면 -1이다. stride는 한 걸음의 길이(타일)다. nvg는 야간투시경을 켠 상태다. */
interface Args { pose: PoseId; ang: number; body: number; leg: number; walk: number; stride: number; ph: number; crouch: boolean; nvg: boolean }

const GUN_LEN: Record<Look['gun'], number> = { pistol: 13, heavy: 11, smg: 16, rifle: 19, shotgun: 19, dmr: 22, carbine: 16 };
/** 총을 겨눈 높이와 총을 쥔 거리(기준 크기) */
const AIM_Z = 25.5, AIM_ZC = 18.5, GRIP = 6.5;
const STEEL = 0x66635e, BLACK = 0x33312e, WOOD = 0xa0683a, LENS = 0xffa050;

function drawGun(r: Rig, k: Look['gun'], at: V, b: Basis, mag = true): void {
  const [F, S, U] = b, s = GUN, p = (f: number, side: number, u: number): V => add(add(add(at, F, f), S, side), U, u);
  const box = (f0: number, f1: number, u0: number, u1: number, w: number, c: number): void => r.box(p((f0 + f1) / 2, 0, ((u0 + u1) / 2) * s), [(f1 - f0) / 2, (w / 2) * s, ((u1 - u0) / 2) * s], b, mat(c, 1), 60);
  const tube = (f0: number, f1: number, u: number, rad: number, c: number): void => r.cap(p(f0, 0, u * s), p(f1, 0, u * s), rad * s, rad * s, mat(c, 1), 61);
  if (k === 'pistol') { box(-1, 6, 0, 2.6, 2.2, 0x86827c); tube(6, 13, 1.4, 1.15, BLACK); box(-0.6, 1.6, -3, 0, 1.8, BLACK); return; }
  if (k === 'heavy') { box(-1, 9, 0, 3, 2.4, 0xc0bcb4); tube(8, 11, 1.6, 1, STEEL); box(-0.6, 1.8, -3, 0, 2, WOOD); return; }
  if (k === 'smg') { box(-6, -1, 0, 1.6, 1.6, BLACK); box(-1, 7, -0.4, 2.8, 2.4, STEEL); tube(7, 16, 1.2, 1.25, BLACK); if (mag) box(2, 4, -5, 0, 1.6, BLACK); return; }
  if (k === 'shotgun') { box(-8, -1, -1, 1.8, 2, WOOD); box(-1, 6, -0.2, 2.6, 2.4, STEEL); tube(6, 19, 1.8, 1, 0x96918a); box(8, 13, -0.8, 1.4, 2.6, WOOD); return; }
  if (k === 'dmr') { box(-8, -1, -1.2, 2, 2, 0x6e6c4a); box(-1, 9, -0.4, 2.6, 2.4, 0x6e6c4a); tube(9, 22, 1.4, 1, STEEL); tube(0, 7, 4, 1.2, BLACK); if (mag) box(3, 5.4, -3, 0, 1.8, BLACK); r.dot(p(7.6, 0, 4 * s), LENS); return; }
  if (k === 'rifle') { box(-7, -1, -1, 1.8, 2, BLACK); box(-1, 8, -0.4, 2.8, 2.4, STEEL); tube(8, 19, 1.3, 1.05, BLACK); box(8, 13, 0, 2.6, 2.4, 0x4c4a45); if (mag) box(3, 5.4, -4.6, 0, 1.8, BLACK); box(1, 5, 2.8, 4.6, 1.8, BLACK); r.dot(p(5.4, 0, 3.8 * s), LENS); return; }
  box(-7, -1, -1.4, 1.6, 2, WOOD); box(-1, 6, -0.4, 2.6, 2.2, STEEL); box(6, 11, -0.2, 2.2, 2.4, WOOD); tube(11, 16, 1.2, 1, BLACK); if (mag) box(3, 5.4, -4.8, 0, 1.8, BLACK);
}

const frameOf = (yaw: number, pitch: number): Basis => { const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); return [[c * cp, s * cp, sp], [-s, c, 0], [-c * sp, -s * sp, cp]]; };
/** 화면에서 보이는 방향이 실제 각도와 같도록 기울기만큼 방향을 바로잡는다. */
const fix = (q: number): number => Math.atan2(Math.sin(q) / KY, Math.cos(q));

/** 결박용 의자. 앉은 인물과 함께 그려서 앞뒤가 맞게 가려진다. */
function drawChair(r: Rig, B: Basis): void {
  const P = (f: number, s: number, z: number): V => add(add(add([0, 0, 0], B[0], f), B[1], s), B[2], z), w = mat(0x8a5c3a), d = mat(0x5e3e28);
  for (const f of [-5, 4]) for (const s of [-4.4, 4.4]) r.cap(P(f, s, 0.8), P(f, s, 7), 0.9, 0.9, d, 70);
  r.box(P(-0.5, 0, 7.4), [5.6, 5.4, 0.9], B, w, 71);
  for (const s of [-4.6, 4.6]) r.cap(P(-5.6, s, 7), P(-6.6, s, 20), 0.9, 0.9, d, 72);
  r.box(P(-6.4, 0, 17.5), [0.7, 4.8, 2], B, w, 73);
}

function build(sp: FigSpec, a: Args, kit: Kit): Pix {
  const r = new Rig(), k = sp.look, p = a.pose, hero = sp.hero ? kit : null, dead = p === 'dead', sit = p === 'bound', yaw = fix(a.body), gyaw = fix(a.ang), n = a.ph;
  // 쓰러진 자세는 몸의 위쪽을 바닥 방향으로 눕히고, 누운 모양에 따라 앞면이 향하는 쪽을 바꾼다.
  const lie = ((): Basis => { const [u, v] = frameOf(gyaw, 0); return n === 0 ? [[0, 0, 1], add([0, 0, 0], v, -1), u] : n === 2 ? [v, [0, 0, 1], u] : [[0, 0, -1], v, u]; });
  const B = dead ? lie() : frameOf(yaw, 0), org: V = dead ? add([0, 0, n === 2 ? 5 : 3.6], B[2], -14) : [0, 0, 0];
  if (p === 'chair') { drawChair(r, B); return r.finish(0); }
  if (sit) drawChair(r, B);
  const P = (f: number, s: number, z: number, b = B, o = org): V => add(add(add(o, b[0], f * W0), b[1], s * W0), b[2], z * Z0);
  const low = a.crouch && !dead && !sit, moving = a.walk >= 0, wave = (a.walk / WALKS) * TAU, sw = moving ? Math.cos(wave) : 0, sag = p === 'held' && n === 1, bl = low ? 7 : 7.1, standZ = sit ? 9 : low ? (moving ? 10 : 9) : p === 'knife' && n === 0 ? 13 : sag ? 11.5 : p === 'drag' ? 13 : 15;
  // 디딘 발은 몸이 나아간 만큼 뒤로 밀리고, 뜬 발은 앞으로 넘어온다. ground는 두 걸음 동안 몸이 나아가는 거리(px), duty는 그동안 발이 바닥에 있는 비율이다.
  const ground = moving ? 2 * a.stride * TILE * Math.hypot(Math.cos(a.leg), Math.sin(a.leg) / KY) : 1, run = a.stride > 1, duty = Math.min(0.5, (low ? 19 : 17) / ground), reach = (duty * ground) / 2;
  const step = (s: number): { f: number; z: number } => {
    const u = (a.walk / WALKS + (s < 0 ? 0.5 : 0)) % 1;
    if (u <= duty) return { f: reach - u * ground, z: 0 };
    const v = (u - duty) / (1 - duty), e = v * v * (3 - 2 * v); return { f: reach * (2 * e - 1), z: Math.sin(Math.PI * Math.pow(v, 0.8)) * (low ? 2.4 : run ? 5.4 : 3.4) };
  };
  // 발이 앞뒤로 벌어질수록 골반을 낮춰 다리가 바닥에 닿게 한다. bob은 그 높이 변화다.
  const bob = moving ? Math.min(0, ...[-1, 1].map(s => { const q = step(s); return 1.5 + q.z + Math.sqrt(Math.max(0, (bl * 1.97 * Z0) ** 2 - q.f * q.f)) / Z0 - standZ; })) : 0;
  // 전투복 상의와 하의, 카메라에서 먼 쪽 팔다리. 먼 쪽을 어둡게 칠해 두 다리가 붙어 보이지 않게 한다.
  const camo = (c: number, f: number): Mat => [c, ...(hero ? hero.camo : [])].map(q => ramp(shade(q, f), C * (hero && hero.camo.length ? 0.85 : 1)));
  const top = hero ? hero.cloth : k.jacket, leg = hero ? hero.cloth : k.pants, jac = camo(top, 1), pants = camo(leg, hero ? 0.88 : 1), farJac = dull(jac, 0.78), farPants = dull(pants, 0.74);
  const vest = mat(hero ? hero.vest : k.vest), strap = mat(hero ? hero.strap : 0x2c2a26), glove = mat(hero ? hero.glove : k.glove), boot = mat(hero ? hero.boot : 0x3a322c), skin = mat(k.skin, C * 0.7), hair = mat(k.headColor);
  const far = (s: number, b: Basis): boolean => !dead && b[1][1] * s < -0.35;

  // 다리
  const lunge = p === 'knife' && n === 0, wide = p === 'stagger' || p === 'drag' || p === 'throw';
  const hipZ = standZ + bob, hipF = low ? -2.5 : sit ? -1 : 0;
  const LB = dead || !moving ? B : frameOf(fix(a.leg), 0);
  for (const s of [-1, 1]) {
    const hip = P(hipF, s * 2.7, hipZ);
    let foot: V, pole: V = add(add([0, 0, 0], LB[0], 1), B[2], 0.25);
    if (dead) foot = n === 2 ? P(s < 0 ? 5 : 2.4, s * 1.6, s < 0 ? 5 : 2.6) : n === 3 ? P(0, s * 3.4, s < 0 ? 0.6 : 3.4) : P(0.4, s * (4.4 + s * 1.8), 0.5);
    else if (sit) foot = P(6.4, s * 3.4, 1.4);
    else if (low && !moving) foot = s < 0 ? P(5.5, -3.6, 1.4) : P(-8.5, 3.4, 1.8);
    else if (lunge) foot = s < 0 ? P(9, -2.6, 1.6) : P(-10.5, 2.8, 4.6);
    else if (wide && !moving) foot = P(s < 0 ? 4.2 : -4.6, s * 4, 1.5);
    else if (!moving) foot = P(0, s * 3, 1.5);
    else { const q = step(s); foot = add(P(0, s * 3, 1.5 + q.z), LB[0], q.f); }
    if (dead && n === 3) pole = add([0, 0, 0], B[1], s);
    if (low && !moving && s > 0) pole = add([0, 0, -1], LB[0], 1.2);
    if (low && moving) pole = add(LB[0], LB[1], s * 0.5);
    const knee = joint(hip, foot, bl * Z0, bl * Z0, pole), g = s < 0 ? 1 : 2, pt = far(s, LB) ? farPants : pants;
    r.cap(hip, knee, 2.7 * LIMB, 2.3 * LIMB, pt, g, LB); r.cap(knee, foot, 2.2 * LIMB, 1.8 * LIMB, pt, g, LB);
    if (hero) {
      r.ell(add(knee, LB[0], 1), [1.8 * LIMB, 1.9 * LIMB, 2.1 * LIMB], LB, mat(hero.pad), g + 20);
      if (s > 0) r.box(add(add(hip, add(knee, hip, -1), 0.45), LB[1], 2.6 * LIMB), [1.7, 1, 2.5], LB, strap, 25);
    }
    r.cap(add(foot, LB[0], -0.9), add(foot, LB[0], 2.4 * W0), 2 * LIMB, 1.8 * LIMB, boot, g + 10);
  }

  // 몸통은 골반을 축으로 앞뒤로 숙인다.
  const LEAN: Partial<Record<PoseId, number>> = { held: sag ? -0.3 : -0.08, knife: [0.62, 0.1, 0.26, 0.2][n], choke: 0.02 + n * 0.08, drag: 0.5, reload: 0.1, med: 0.24, work: 0.3, throw: n ? 0.34 : -0.16, stagger: -0.34 - (n & 1) * 0.08, blind: 0.2 + (n & 1) * 0.1, bound: 0.1 };
  const base = LEAN[p] ?? (p === 'aim' ? 0.14 : 0.05), lean = dead ? 0 : low ? Math.max(0.42, base) : base + (moving && LEAN[p] === undefined ? 0.07 : 0);
  const T = dead ? B : frameOf(yaw, -lean), hipC = P(hipF, 0, hipZ), M = (f: number, s: number, z: number): V => P(f, s, z, T, hipC), g3 = W0, trunk = low ? 0.92 : 1, h3 = (x: number, y: number, z: number): V => [x * g3, y * g3, z * Z0];
  r.ell(M(0, 0, 0.8), h3(3.7, 4.7, 3.6), T, pants, 3);
  r.ell(M(0, 0, 8 * trunk), h3(3.9, 5.9, 6.4), T, jac, 4);
  r.ell(M(0, 0, 3), h3(4.1, 5, 1.5), T, strap, 5);
  if (hero) {
    // 플레이트 캐리어: 옆구리를 감싼 띠, 앞판, 어깨끈, 탄창 주머니 3개, 가슴 주머니, 벨트 주머니
    const pouch = mat(hero.pouch);
    r.ell(M(0.2, 0, 7.4 * trunk), h3(4.3, 5.2, 4.2), T, vest, 6);
    r.box(M(3.5, 0, 8.4), h3(1.3, 3.7, 4.2), T, vest, 6);
    for (const s of [-1, 1]) { r.cap(M(3.4, s * 3, 12), M(-3, s * 3, 13), 1 * LIMB, 1 * LIMB, strap, 8); r.box(M(0.4, s * 5.2, 2.4), h3(1.7, 0.9, 1.5), T, pouch, 24); }
    for (const s of [-1, 0, 1]) r.box(M(5.3, s * 2.55, 5.6), h3(1.1, 1.05, 2.3), T, pouch, 9 + s);
    r.box(M(5, 1.6, 10.2), h3(0.7, 1.7, 1.1), T, strap, 12);
    // 작은 배낭과 무전기. 무전기에는 짧은 안테나가 있다.
    r.box(M(-5.2, 0, 8.2), h3(2, 3.7, 4.6), T, mat(hero.pack), 13); r.box(M(-7, 0, 6.4), h3(0.9, 2.5, 2), T, mat(shade(hero.pack, 1.28)), 14); r.box(M(-7.2, 0, 10.6), h3(0.4, 3.4, 0.5), T, strap, 15);
    r.box(M(-3.6, -5, 9.6), h3(1.4, 1, 2.6), T, mat(hero.headset), 16); r.cap(M(-3.6, -5.2, 12), M(-4.8, -5.8, 19.5), 0.55, 0.5, flat(hero.mask), 17);
  } else if (sp.vip) {
    r.box(M(3.4, 0, 6.6), h3(0.9, 1.7, 4.6), T, vest, 6); r.dot(M(4.6, 0, 5.6), 0x3aa0d8, 1, 2);
  } else {
    if (k.head === 'beanie') { r.box(M(3.3, 0, 8), h3(0.9, 1.7, 5.2), T, mat(0xb8a88c), 6); r.cap(M(3.6, -4, 12), M(4.4, 3.6, 4.6), 1.2 * LIMB, 1.2 * LIMB, mat(0x2e261e), 7); }
    else if (k.head === 'hair') { r.ell(M(0.4, 0, 7.4), h3(4.3, 5, 4.8), T, vest, 6); for (const s of [-1, 1]) r.box(M(4.3, s * 2.2, 6), h3(1, 1.6, 1.8), T, mat(0x6e6a4c), 7); }
    else { r.ell(M(0.4, 0, 7.8), h3(4.4, 5.2, 5.4), T, vest, 6); r.box(M(4.5, 0, 9.4), h3(0.6, 2.4, 1), T, mat(0xd8b048), 7); }
    if (k.pack) r.box(M(-4.8, 0, 8), h3(1.9, 3.4, 4), T, mat(k.pack), 9);
  }

  // 머리. 숙여도 얼굴은 앞을 본다.
  const tip = dead ? 0 : p === 'held' ? (sag ? 0.6 : 0.35) : p === 'stagger' ? 0.4 : p === 'bound' || p === 'med' || p === 'work' || p === 'drag' ? -0.35 : p === 'blind' ? -0.3 : low ? -0.05 : 0, HB = dead ? B : frameOf(yaw, tip), neck = M(0.2, 0, 13.6 * trunk), hs = HEAD;
  const hc = add(add(neck, HB[2], 5.1 * hs), HB[0], (low ? 1.6 : 0.9) * W0), H = (f: number, s: number, z: number): V => add(add(add(hc, HB[0], f * hs), HB[1], s * hs), HB[2], z * hs), e3 = (x: number, y: number, z: number): V => [x * hs, y * hs, z * hs];
  r.cap(neck, hc, 2.4 * LIMB, 2.4 * LIMB, hero ? mat(hero.mask) : skin, 29);
  if (hero) {
    // 발라클라바와 고글, 귀 위까지만 덮는 하이컷 헬멧, 귀를 덮는 헤드셋
    r.ell(H(0.2, 0, -0.9), e3(4.5, 4.3, 4.6), HB, mat(hero.mask), 30);
    r.box(H(3.5, 0, -0.5), e3(1.2, 3.5, 1.2), HB, mat(hero.goggle), 35);
    r.ell(H(-0.4, 0, 0.7), e3(5.3, 4.9, 5), HB, mat(hero.helmet), 31, q => q[2] < (Math.abs(q[1]) > 2.9 * hs && q[0] > -3.4 * hs ? 1.7 : q[0] < 0 ? -2 : 0.5) * hs);
    r.box(H(-0.4, 0, 5.4), e3(1.9, 1.3, 0.5), HB, mat(shade(hero.helmet, 0.72)), 36);
    for (const s of [-1, 1]) {
      r.ell(H(-0.2, s * 4.4, -0.8), e3(2.1, 1.3, 2.3), HB, mat(hero.headset), 32);
      r.box(H(0.2, s * 4.7, 2.3), e3(2.6, 0.5, 0.6), HB, strap, 37);
    }
    r.dot(H(3.6, -3.3, -3), hero.strap, 2, 1, 2.5);
    r.box(H(-5, 0, 2), e3(0.9, 1.7, 1.2), HB, strap, 34);
    // 헬멧에 단 야간투시경. 켜면 렌즈가 빛난다.
    const tube = mat(hero.nvg);
    r.box(H(4.7, 0, 2.6), e3(0.9, 1.3, 1.2), HB, strap, 38);
    for (const s of [-1, 1]) {
      const q0 = H(4.4, s * 1.8, 0.2), q1 = H(7.4, s * 1.8, -0.2);
      r.cap(q0, q1, 1.4 * hs, 1.45 * hs, tube, 33); r.dot(H(8.7, s * 1.85, -0.3), a.nvg ? 0x9aff8a : 0x7a5a30, 2, 2, 1.4); if (!a.nvg) r.dot(H(8.7, s * 1.85 - 0.3, 0.1), 0xf0c880, 1, 1, 1.4);
    }
  } else {
    r.ell(H(0, 0, -0.2), e3(4.5, 4.3, 4.9), HB, skin, 30);
    if (k.head === 'beanie') { r.ell(H(-1, 0, 2.4), e3(4.7, 4.8, 3.7), HB, hair, 31); r.ell(H(-0.8, 0, 1.6), e3(4.9, 5, 1.2), HB, mat(shade(k.headColor, 0.78)), 31); }
    else if (k.head === 'hair') { r.ell(H(-1.6, 0, 1.9), e3(4.5, 4.8, 4), HB, hair, 31); r.ell(H(1.7, 0, -3.6), e3(3.1, 3.4, 1.8), HB, hair, 31); }
    else if (k.head === 'cap') { r.ell(H(-0.5, 0, 2.1), e3(4.8, 4.7, 3.4), HB, hair, 31); r.box(H(4.7, 0, 2.2), e3(1.7, 3.3, 0.6), HB, mat(shade(k.headColor, 0.8)), 32); r.ell(H(-1.6, 0, -0.6), e3(3.7, 4.4, 2.6), HB, mat(0x3a2c22), 30); }
    else { r.ell(H(-1.7, 0, 1.6), e3(4.6, 4.9, 4.4), HB, hair, 31); r.cap(H(-4.8, 0, 1.6), H(-6.6, 0, -6), 2.2 * hs, 1.3 * hs, hair, 32); r.dot(H(-5.4, 0, 1.8), 0xd85a4a, 2, 1, 3); }
    if (!dead) for (const s of [-1, 1]) r.dot(H(4.4, s * 1.9, -0.4), 0x1a1418, 1, 2, 1.6);
  }

  // 팔과 총. 총은 몸이 향하는 8방향과 따로 실제 각도를 따른다.
  const sh = (s: number): V => M(0, s * 6, 11 * trunk), ua = 6.8 * (0.5 + 0.5 * W0), short = k.gun === 'pistol' || k.gun === 'heavy';
  const arm = (s: number, h: V, out = 0.6): void => { const e = joint(sh(s), h, ua, ua, add(add(dead ? [0, 0, 0] : [0, 0, -1], B[1], s * out), B[0], -0.3)), g = s < 0 ? 40 : 42, m = far(s, B) ? farJac : jac; r.cap(sh(s), e, 2.4 * LIMB, 2.1 * LIMB, m, g, T); r.cap(e, h, 2 * LIMB, 1.7 * LIMB, m, g, T); r.ell(h, [1.9 * LIMB, 1.9 * LIMB, 1.9 * LIMB], B, glove, g + 1); };
  const GB = frameOf(gyaw, 0), K = (f: number, s: number, z: number): V => P(f, s, z, GB, [0, 0, 0]);
  // 손을 쓰는 동안 긴 총은 끈에 걸려 몸 앞에 늘어진다.
  const sling = (): void => { if (hero && !short) drawGun(r, k.gun, M(5.6, 1.5, 7), [add([0, 0, 0], T[2], -1), T[1], T[0]]); };
  if (dead) {
    if (n === 0) { arm(-1, P(0.6, -10, 20), 1); arm(1, P(0.6, 9, 31), 1); }
    else if (n === 1) { arm(-1, P(0.6, -8.6, 34), 1); arm(1, P(0.6, 10, 18), 1); }
    else if (n === 2) { arm(-1, P(8.6, -1, 24), 0.2); arm(1, P(7.4, 2, 28), 0.2); }
    else { arm(-1, P(0.8, -5.4, 34), 1); arm(1, P(0.8, 7.6, 15), 1); }
    if (!sp.vip) drawGun(r, k.gun, add(add([0, 0, 1.4], frameOf(gyaw, 0)[1], n === 1 ? 15 : -15), B[2], 4), frameOf(gyaw + 0.5, 0));
  } else if (p === 'bound') { arm(-1, M(-4.4, -1.4, 2.5), 1.4); arm(1, M(-4.4, 1.4, 2.5), 1.4); for (const [x, y] of [[M(-4.6, -2.4, 3.4), M(-4.6, 2.4, 3.4)], [M(1, -6, 7), M(4.6, 0, 7)], [M(4.6, 0, 7), M(1, 6, 7)]]) r.cap(x, y, 1, 1, mat(0x7a5a36), 45); }
  else if (p === 'walk') { const q = sw * 4; arm(-1, M(1.5 + q, -6.6, 1.2), 0.4); arm(1, M(1.5 - q, 6.6, 1.2), 0.4); }
  else if (p === 'work') { const q = n & 1; sling(); arm(-1, M(9, -2.6, 7.4 + q * 1.2)); arm(1, M(9.4, 2.4, 8.8 - q * 1.6)); r.cap(M(9.6, 2.2, 9 - q * 1.6), M(13.4, 0.6, 8.6 - q * 1.6), 0.9, 0.8, flat(0xe0b050), 62); }
  else if (p === 'med') {
    // 왼팔에 붕대를 감는다.
    const q = n & 1, w = M(7.6, -3.6, 8.6); sling(); arm(-1, w, 1); arm(1, q ? M(8.6, -0.4, 11.4) : M(7.4, 0.4, 7), 1); r.cap(M(5.4, -4.6, 8), M(6.8, -4, 8.4), 2.1 * LIMB, 2.1 * LIMB, mat(0xf0e8da), 63); r.box(q ? M(9.4, -0.6, 12.6) : M(8.4, 0.2, 8.4), [1.7, 1.7, 1.7], T, mat(0xf0e8da), 64); r.dot(q ? M(11, -0.6, 13) : M(10, 0.2, 8.8), 0xd03a30, 2, 2, 3);
  } else if (p === 'throw') {
    sling();
    if (n) { arm(-1, M(-1, -8, 4), 1); arm(1, K(13, 2, 27), 0.6); }
    else { const h = M(-5.6, 7.6, 18.5); arm(-1, K(11.5, -3.4, 27), 0.8); arm(1, h, 1); r.cap(h, add(h, [0, 0, 1], 4.4), 1.7, 1.7, mat(0x7c7a5a), 63); }
  } else if (p === 'drag') { sling(); arm(-1, K(10.5, -2.8, 8.5), 0.8); arm(1, K(10.5, 2.8, 8.5), 0.8); }
  else if (p === 'held') { arm(-1, M(4.4, -2.2, sag ? 6 : 14.5), 1.6); arm(1, M(sag ? 0.5 : 4.6, sag ? 7 : 2.4, sag ? 2 : 13.4), 1.6); }
  else if (p === 'choke') { sling(); arm(1, K(13, -1.6, 27.4 - n), 1.4); arm(-1, K(10.5, 1.2, 31 - n), 1.4); }
  else if (p === 'stagger') { const q = n & 1, h = M(3.6, 8.4, 11 + q); drawGun(r, k.gun, h, frameOf(gyaw + 0.7, 0.5)); arm(1, h, 1); arm(-1, M(-1.6, -9.6, 13.4 - q * 1.6), 1); }
  else if (p === 'blind') { const q = n & 1, h = K(3.5 + q, 6.4, 14); drawGun(r, k.gun, h, frameOf(gyaw + 0.3, -0.7)); arm(1, h, 0.8); arm(-1, H(5, 1.6, -0.2), 2); }
  else if (p === 'knife') {
    const hand = [M(-3, 7.6, 9), K(1.5, 7.4, 36), K(10.6, 2.4, 25.5), K(11.4, 2, 23.5)][n], tipV = [M(1, 9.6, 5.6), K(6.4, 6.6, 43), K(15.8, 0.4, 22), K(16.2, 0, 20)][n];
    sling(); arm(-1, [K(16, -2.6, 25), K(12.2, -1.4, 29), K(12, -1.4, 29), K(11, -2, 28.4)][n]); arm(1, hand, 1);
    r.cap(hand, tipV, 0.95 * GUN, 0.75 * GUN, flat(0xf4eee0), 62);
  } else if (p === 'reload') {
    // 총구를 조금 들고 왼손이 탄창과 허리 주머니 사이를 오간다.
    const G = frameOf(gyaw, 0.36), at = add(add([0, 0, (low ? 15 : 21.5) * Z0], GB[0], (short ? 7 : 4.6) * W0), GB[1], 1.4 * W0), on = (f: number, s: number, u: number): V => add(add(add(at, G[0], f), G[1], s), G[2], u), well = short ? 0.4 : k.gun === 'shotgun' ? 5 : 4;
    drawGun(r, k.gun, at, G, n === 0 || n === 3); arm(1, on(0.4, 0.9, -1.4));
    const h = n === 1 ? M(3.6, -5.4, 3.2) : n === 3 ? on(short ? 2 : 5, -1.4, 4) : on(well, -0.8, n === 0 ? -8.5 : -6.2);
    if (n !== 3) r.box(add(h, G[2], 2.6), [1.3, 1.2, 2.8], G, mat(0x8a7a4c, 1), 63);
    arm(-1, h);
  } else {
    const aim = p === 'aim', gz = (low ? (aim ? AIM_ZC : 14.5) : aim ? AIM_Z : 19.5) + (aim ? 0 : bob), pitch = aim ? 0 : short ? -0.42 : -0.34, G = frameOf(gyaw, pitch);
    const fwd = aim ? (short ? 9.5 : GRIP) : short ? 7.5 : 4.4, at = add(add(add([0, 0, 0], GB[0], (fwd + (low ? 1.5 : 0)) * W0), GB[1], aim ? 0 : 1.6 * W0), [0, 0, 1], gz * Z0);
    drawGun(r, k.gun, at, G);
    const on = (f: number, s: number, u: number): V => add(add(add(at, G[0], f), G[1], s), G[2], u);
    arm(1, on(0.4, 0.9, -1.4)); arm(-1, short ? on(0.8, -1.3, -1.8) : on(k.gun === 'carbine' ? 8 : 9, -0.6, -0.6));
  }
  return r.finish(hero ? hero.rim : 0);
}

/** 야간투시경에서 쓰는 단색 그림. 밝기 차이를 넓혀 얼굴, 조끼, 총이 뭉개지지 않게 한다. */
function phosphor(p: Pix, hero: boolean): Pix {
  const o = new Pix(FW, FH);
  for (let i = 0; i < p.d.length; i += 4) {
    if (p.d[i + 3] === 0) continue;
    const l = (p.d[i] * 0.4 + p.d[i + 1] * 0.45 + p.d[i + 2] * 0.15) / 255, v = Math.min(1, Math.pow(l, 0.85) * 1.2), dim = l < 0.05;
    const c = dim ? 0x021006 : hero ? mix(0x04220f, 0x7ef0a0, v) : mix(0x0f4420, 0xf2ffe0, Math.min(1, v * 1.25));
    o.d[i] = c >> 16; o.d[i + 1] = (c >> 8) & 255; o.d[i + 2] = c & 255; o.d[i + 3] = p.d[i + 3];
  }
  return o;
}

export interface FigCell { page: HTMLCanvasElement; x: number; y: number }
interface Slot extends FigCell { key: string }
const PAGE = 576, PER = PAGE / FW, MAX_PAGES = 26;
/** 다리 모양이 정해져 있어 걷는 그림을 쓰지 않는 자세 */
const PLANTED = new Set<PoseId>(['knife', 'choke', 'held', 'bound', 'chair', 'dead']);

/** 필요한 자세와 각도만 그려 이미지 여러 장에 모은다. 26장이 차면 가장 오래된 장부터 다시 쓴다. */
export class Figures {
  private pages: HTMLCanvasElement[] = []; private slots: Slot[][] = []; private map = new Map<string, Slot>(); private cur = -1;
  /** 방금 만든 그림의 픽셀. 윤곽선과 야간투시경 그림을 만들 때 같은 자세를 다시 계산하지 않게 한다. */
  private raw = new Map<string, Pix>();
  /** 주인공이 야간투시경을 켰는지 */
  nvg = false;
  private specs: Record<string, FigSpec> = {};
  constructor(private kit: Kit = KITS[KIT]) {
    for (const k of Object.keys(LOOKS)) this.specs[k] = { look: LOOKS[k], hero: false, vip: k === 'vip' };
    // 주인공의 옷 색은 KITS에서 가져오고 여기서는 손에 든 무기만 바꾼다.
    for (const gun of ['pistol', 'heavy', 'rifle', 'smg', 'shotgun', 'dmr'] as const) this.specs['s_' + gun] = { look: { ...LOOKS.a, gun }, hero: true, vip: false };
  }
  /** 화면에서 바닥으로부터 떨어진 높이(px) */
  lift(z: number): number { return Math.round(z * Z0 * KZ); }
  gunLift(crouch: boolean): number { return this.lift(crouch ? AIM_ZC + 1.2 : AIM_Z + 1.2); }
  headLift(crouch: boolean): number { return this.lift(crouch ? 27 : 36) + Math.round(5 * HEAD); }
  /** 겨눈 총의 총구까지 화면에서 잰 거리(px) */
  muzzle(who: string, ang: number, crouch: boolean): number {
    const g = this.specs[who].look.gun, short = g === 'pistol' || g === 'heavy', y = fix(ang);
    return (((short ? 9.5 : GRIP) + (crouch ? 1.5 : 0)) * W0 + GUN_LEN[g]) * Math.hypot(Math.cos(y), Math.sin(y) * KY);
  }
  cell(who: string, pose: PoseId, ang: number, leg: number, walk: number, stride: number, ph: number, crouch: boolean, skin: Skin): FigCell {
    const idx = (q: number, n: number): number => ((Math.round((q / TAU) * n) % n) + n) % n, n = 48, still = walk < 0 || PLANTED.has(pose), sp = this.specs[who], nvg = this.nvg && sp.hero;
    // 겨눌 때만 각도를 48개로 나누고, 나머지 자세는 16개로 나눠 새로 그리는 횟수를 줄인다.
    const ai = pose === 'aim' ? idx(ang, n) : idx(ang, 16) * 3, bi = idx((ai / n) * TAU, DIRS), li = (still ? bi : idx(leg, DIRS)) * (n / DIRS), base = who + pose + ai + '_' + li + '_' + (still ? 'x' : walk + '.' + Math.round(stride * 100) + '.') + ph + (crouch ? 'c' : 's') + (nvg ? 'n' : ''), key = base + '_' + skin;
    const old = this.map.get(key); if (old) return old;
    let p = this.raw.get(base);
    if (!p) { p = build(sp, { pose, ang: (ai / n) * TAU, body: (bi / DIRS) * TAU, leg: (li / n) * TAU, walk: still ? -1 : walk, stride, ph, crouch, nvg }, this.kit); if (this.raw.size > 24) this.raw.clear(); this.raw.set(base, p); }
    if (skin === 1) p = p.rim(sp.hero ? this.kit.rim : 0xaecbe8); else if (skin === 2) p = phosphor(p, sp.hero);
    if (this.cur < 0 || this.slots[this.cur].length >= PER * PER) {
      this.cur = this.pages.length < MAX_PAGES ? this.pages.length : (this.cur + 1) % MAX_PAGES;
      if (this.cur === this.pages.length) this.pages.push(makeCanvas(PAGE, PAGE)); else for (const q of this.slots[this.cur]) this.map.delete(q.key);
      this.slots[this.cur] = [];
    }
    const list = this.slots[this.cur], page = this.pages[this.cur], s: Slot = { page, x: (list.length % PER) * FW, y: Math.floor(list.length / PER) * FH, key };
    ctx2d(page).putImageData(new ImageData(p.d, FW, FH), s.x, s.y); list.push(s); this.map.set(key, s);
    return s;
  }
}
