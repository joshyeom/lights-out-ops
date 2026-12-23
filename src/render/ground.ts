import { H, W, breaker, doors, exitZone, floorAt, grid, hole, lamps, mission, props, windows, zoneAt } from '../sim/map';
import { clutter, painters } from './props';
import { Pix, Rnd, hash, mix, shade, smooth } from './pix';

export const T = 24;

function floorPixel(f: string, x: number, y: number): number {
  const n = hash(x, y, 1), low = smooth(x, y, 34, 2), mid = smooth(x, y, 9, 3);
  switch (f) {
    case 'concrete': {
      const sx = x % 48, sy = y % 48, id = hash((x / 48) | 0, (y / 48) | 0, 4);
      let c = shade(0x77767a, 0.8 + id * 0.24 + (low - 0.5) * 0.4 + (n - 0.5) * 0.07);
      if (sx === 0 || sy === 0) c = shade(c, 0.45); else if (sx === 1 || sy === 1) c = shade(c, 1.18);
      if (mid > 0.78) c = shade(c, 0.84);
      return c;
    }
    case 'asphalt': {
      let c = shade(0x5f616b, 0.82 + (low - 0.5) * 0.5 + (n - 0.5) * 0.24);
      if (n > 0.985) c = shade(c, 1.5); if (mid > 0.8) c = shade(c, 0.78);
      return c;
    }
    case 'metal': {
      const sx = x % 48, sy = y % 48, q = (x + y * 2) % 16, k = (x * 2 - y + 960) % 16;
      let c = shade(0x676f7a, 0.84 + (low - 0.5) * 0.35 + (n - 0.5) * 0.05);
      const cell = ((x >> 3) + (y >> 3)) & 1;
      if (cell ? q < 3 : k < 3) if ((x & 7) > 1 && (y & 7) > 1 && (x & 7) < 7 && (y & 7) < 7) c = shade(c, 1.28);
      if (sx === 0 || sy === 0) c = shade(c, 0.35); else if (sx === 47 || sy === 47) c = shade(c, 0.75); else if (sx === 1 || sy === 1) c = shade(c, 1.2);
      if ((sx === 4 || sx === 43) && (sy === 4 || sy === 43)) c = 0xb6bec8;
      if (low > 0.7 && mid > 0.55) c = mix(c, 0x7a4a2c, 0.35);
      return c;
    }
    case 'tile': {
      const sx = x % 12, sy = y % 12, tx = (x / 12) | 0, ty = (y / 12) | 0, id = hash(tx, ty, 6);
      let c = (tx + ty) & 1 ? 0x8b9290 : 0x747b7e;
      c = shade(c, 0.86 + id * 0.2 + (low - 0.5) * 0.3 + (n - 0.5) * 0.04);
      if (id > 0.965) c = shade(0x4a4640, 0.8 + n * 0.4);
      if (sx === 0 || sy === 0) c = shade(0x34383c, 0.9 + n * 0.2); else if (sx === 1 || sy === 1) c = shade(c, 1.16);
      return c;
    }
    case 'wood': {
      const ry = (y / 8) | 0, off = Math.floor(hash(ry, 0, 7) * 40), sx = (x + off) % 44, id = hash(((x + off) / 44) | 0, ry, 8);
      let c = shade(mix(0x8a5f3c, 0x6d4a34, id), 0.86 + (hash(x >> 3, y, 9) - 0.5) * 0.22 + (low - 0.5) * 0.25);
      if (y % 8 === 0 || sx === 0) c = shade(c, 0.4); else if (y % 8 === 1) c = shade(c, 1.2);
      if ((sx === 2 || sx === 41) && y % 8 === 4) c = 0x2e2118;
      return c;
    }
    case 'carpet': {
      const h = ((x >> 2) + ((y & 4) ? 1 : 0) + (y >> 2)) & 1;
      return shade(h ? 0x5d5570 : 0x51496a, 0.9 + (low - 0.5) * 0.35 + (n - 0.5) * 0.2);
    }
    case 'dirt': {
      let c = mix(0x5f4c3a, 0x4a4238, low);
      c = shade(c, 0.86 + (mid - 0.5) * 0.45 + (n - 0.5) * 0.24);
      if (n > 0.975) c = shade(0x8c8070, 0.8 + mid * 0.4);
      return c;
    }
    case 'plank': {
      const rx = (x / 9) | 0, sy = (y + Math.floor(hash(rx, 1, 7) * 60)) % 70, id = hash(rx, ((y + 40) / 70) | 0, 8);
      let c = shade(mix(0x7d6448, 0x5e4e3e, id), 0.86 + (hash(x, y >> 3, 9) - 0.5) * 0.26 + (low - 0.5) * 0.25);
      if (x % 9 === 0) c = 0x0e141c; else if (x % 9 === 1) c = shade(c, 1.25); else if (x % 9 === 8) c = shade(c, 0.7);
      if (sy === 0) c = 0x14161a; if ((sy === 3 || sy === 66) && (x % 9 === 3 || x % 9 === 6)) c = 0xa8acb0;
      return c;
    }
    case 'grass': {
      const blade = hash(x, y >> 1, 11);
      let c = mix(0x2f5a3a, 0x47703c, low);
      c = shade(c, 0.82 + (mid - 0.5) * 0.4 + (blade - 0.5) * 0.34);
      if (blade > 0.93) c = shade(0x86b264, 0.8 + mid * 0.4); if (low < 0.22 && mid > 0.5) c = mix(c, 0x5a4a36, 0.5);
      return c;
    }
    case 'paving': {
      // 비에 젖은 판석. 군데군데 물기가 하늘빛을 반사한다.
      const ry = (y / 16) | 0, ox = x + (ry & 1 ? 14 : 0), rx = (ox / 28) | 0, sx = ox % 28, sy = y % 16, id = hash(rx, ry, 12);
      let c = shade(mix(0x59667a, 0x6c7484, id), 0.84 + (low - 0.5) * 0.3 + (n - 0.5) * 0.08);
      if (sx === 0 || sy === 0) c = 0x232a36; else if (sx === 1 || sy === 1) c = shade(c, 1.28);
      if (mid > 0.66 && sx > 1 && sy > 1) c = mix(c, 0x9ab4d8, 0.24);
      return c;
    }
    case 'rock': {
      let c = mix(0x4c5462, 0x6a6e74, mid); c = shade(c, 0.8 + (low - 0.5) * 0.5 + (n - 0.5) * 0.2);
      if (Math.abs(smooth(x, y, 13, 14) - 0.5) < 0.035) c = 0x1e232c; if (n > 0.97) c = 0xa8b4c4;
      return c;
    }
    case 'parquet': {
      // 헤링본 마루
      const u = (x + y) >> 0, v = x - y + 4800, a = ((u / 16) | 0) & 1, k = a ? v : u, m = a ? u : v, id = hash((k / 32) | 0, (m / 8) | 0, a + 15);
      let c = shade(mix(0xa8703e, 0x885530, id), 0.88 + (low - 0.5) * 0.2 + (hash(x, y, 16) - 0.5) * 0.1);
      if (m % 8 === 0) c = shade(c, 0.55); else if (m % 8 === 1) c = shade(c, 1.14);
      return c;
    }
    case 'marble': {
      const tx = (x / 24) | 0, ty = (y / 24) | 0, sx = x % 24, sy = y % 24;
      let c = (tx + ty) & 1 ? 0xb8aea2 : 0x6e5e5a;
      c = shade(c, 0.9 + (low - 0.5) * 0.16 + (n - 0.5) * 0.03); if (Math.abs(smooth(x, y, 19, 17) - 0.5) < 0.03) c = shade(c, 1.2);
      if (sx === 0 || sy === 0) c = shade(c, 0.55); else if (sx === 1 || sy === 1) c = shade(c, 1.12);
      return c;
    }
    case 'rug': {
      const k = ((x >> 2) + (y >> 2)) & 3;
      return shade(k === 0 ? 0x8a5652 : 0x7c4a4a, 0.9 + (low - 0.5) * 0.25 + (n - 0.5) * 0.2);
    }
    case 'cellar': {
      const ry = (y / 12) | 0, ox = x + (ry & 1 ? 9 : 0), sx = ox % 18, sy = y % 12, id = hash((ox / 18) | 0, ry, 18);
      let c = shade(0x74665a, 0.7 + id * 0.4 + (n - 0.5) * 0.1); if (sx < 2 || sy < 2) c = 0x2a241f; else if (sx === 2 || sy === 2) c = shade(c, 1.25);
      return c;
    }
    case 'pool': {
      const w = Math.sin(x * 0.17 + Math.sin(y * 0.13) * 2) + Math.sin(y * 0.21 + x * 0.05);
      let c = shade(x % 12 === 0 || y % 12 === 0 ? 0x2a7a96 : 0x3a9ab4, 0.9 + (low - 0.5) * 0.2); if (w > 1.25) c = mix(c, 0xb0f0ff, 0.5);
      return c;
    }
    default: {
      const w = Math.sin(x * 0.11 + Math.sin(y * 0.19) * 2.2) + Math.sin(y * 0.33 + x * 0.04);
      let c = shade(0x1d3a58, 0.8 + (low - 0.5) * 0.4 + w * 0.05);
      if (w > 1.55 && n > 0.25) c = 0x4a7a9c;
      return c;
    }
  }
}

const EDGE: Record<string, number> = { yard: 0x8d97ab, alley: 0x7f8c86, hall: 0xb08c6c, corridor: 0x8fa886, office: 0xb99a72, toilet: 0xa8c0c8, side: 0x90908a, lounge: 0x9a8fb8, material: 0x9a8a78, guard: 0x86b0a8, crawl: 0x8a6e54, storage: 0xb39a68, comms: 0x86a6c8, generator: 0xc08a58, pier: 0x90a0b4,
  garden: 0x7a90a8, garden2: 0x7a90a8, drive: 0x8296b0, deck: 0x8aa4bc, terrace: 0x8296b0, shore: 0x74849a, dock: 0x74849a, garage: 0xa0a8b0, study: 0xc89058, bed1: 0xd09080, bath: 0xb8ccd0, bed2: 0xc89a8a, foyer: 0xd8b080, living: 0xd8a060, dining: 0xd0985c, security: 0x6a9ac0, back: 0xb08a5c, kitchen: 0xd8c8a8, cellar: 0xa88a6a,
  range: 0xb08c6c, mock: 0xb99a72, dark: 0x86a6c8, blast: 0xc08a58, out: 0x8fa886 };
/** 빗물이 고인 곳. 렌더러가 가까운 전등의 빛을 비춘다. */
export interface Puddle { x: number; y: number; r: number; lamp: number; d: number }
export const puddles: Puddle[] = [];

function drawWalls(p: Pix): void {
  const solid = (x: number, y: number): boolean => x < 0 || y < 0 || x >= W || y >= H || grid[y * W + x] === 1;
  for (let cy = 0; cy < H; cy++) for (let cx = 0; cx < W; cx++) {
    if (!solid(cx, cy)) continue;
    const x0 = cx * T, y0 = cy * T;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) p.set(x0 + x, y0 + y, ((x0 + x + y0 + y) & 3) === 0 ? 0x1b1e27 : 0x12141b);
    const near = (dx: number, dy: number): number => { const z = zoneAt(cx + dx + 0.5, cy + dy + 0.5); return z ? EDGE[z.id] : 0x8d97ab; };
    const n = !solid(cx, cy - 1), s = !solid(cx, cy + 1), w = !solid(cx - 1, cy), e = !solid(cx + 1, cy);
    // 방을 향한 면마다 밝은 모서리 선과 안쪽 판을 그린다.
    const face = (c: number, k: number, set: (i: number, d: number, col: number) => void): void => {
      for (let i = 0; i < T; i++) {
        const v = 0.92 + hash(x0 + i * k, y0 + i * (1 - k), 3) * 0.16;
        set(i, 0, shade(c, 1.35 * v)); set(i, 1, shade(c, 0.95 * v)); set(i, 2, shade(c, 0.55)); set(i, 3, 0x0a0b10);
        set(i, 4, shade(c, 0.34)); set(i, 5, shade(c, 0.26));
      }
    };
    if (n) face(near(0, -1), 1, (i, d, c) => p.set(x0 + i, y0 + d, c));
    if (s) face(near(0, 1), 1, (i, d, c) => p.set(x0 + i, y0 + T - 1 - d, c));
    if (w) face(near(-1, 0), 0, (i, d, c) => p.set(x0 + d, y0 + i, c));
    if (e) face(near(1, 0), 0, (i, d, c) => p.set(x0 + T - 1 - d, y0 + i, c));
    // 안쪽으로 꺾인 모서리
    const corner = (ox: number, oy: number, dx: number, dy: number): void => { const c = near(dx, dy); for (let d = 0; d < 6; d++) for (let q = 0; q <= d; q++) { const col = d === 0 ? shade(c, 1.35) : d === 1 ? shade(c, 0.95) : d === 2 ? shade(c, 0.55) : d === 3 ? 0x0a0b10 : shade(c, 0.3); p.set(ox + (dx < 0 ? d : -d), oy + (dy < 0 ? q : -q), col); p.set(ox + (dx < 0 ? q : -q), oy + (dy < 0 ? d : -d), col); } };
    if (!n && !w && !solid(cx - 1, cy - 1)) corner(x0, y0, -1, -1);
    if (!n && !e && !solid(cx + 1, cy - 1)) corner(x0 + T - 1, y0, 1, -1);
    if (!s && !w && !solid(cx - 1, cy + 1)) corner(x0, y0 + T - 1, -1, 1);
    if (!s && !e && !solid(cx + 1, cy + 1)) corner(x0 + T - 1, y0 + T - 1, 1, 1);
    // 바깥으로 꺾인 모서리에는 기둥을 세운다.
    if ((n && w) || (n && e) || (s && w) || (s && e)) {
      const c = n ? near(0, -1) : near(0, 1);
      p.slab(x0 + 1, y0 + 1, T - 2, T - 2, shade(c, 0.62), 0.05);
      for (let q = 3; q < 11; q++) { p.set(x0 + q, y0 + q, shade(c, 1.2)); p.set(x0 + T - 1 - q, y0 + q, shade(c, 0.9)); p.set(x0 + q, y0 + T - 1 - q, shade(c, 0.6)); p.set(x0 + T - 1 - q, y0 + T - 1 - q, shade(c, 0.4)); }
      p.slab(x0 + 8, y0 + 8, 8, 8, shade(c, 0.95), 0.04);
    }
  }
}

/** 바닥, 벽, 고정 소품을 지도 크기의 캔버스 한 장에 굽는다. */
export function bakeGround(): HTMLCanvasElement {
  const p = new Pix(W * T, H * T), r = new Rnd(77);
  for (let cy = 0; cy < H; cy++) for (let cx = 0; cx < W; cx++) {
    const g = grid[cy * W + cx];
    if (g === 1) continue;
    const f = g === 4 ? (mission.id === 2 && cx < 40 ? 'pool' : 'water') : g === 2 || g === 3 || g === 5 ? (g === 5 ? 'dirt' : 'concrete') : floorAt[cy * W + cx];
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) p.set(cx * T + x, cy * T + y, floorPixel(f, cx * T + x, cy * T + y));
  }
  // 재질이 바뀌는 경계선
  for (let cy = 1; cy < H - 1; cy++) for (let cx = 1; cx < W - 1; cx++) {
    if (grid[cy * W + cx] !== 0) continue;
    const f = floorAt[cy * W + cx];
    if (grid[cy * W + cx + 1] === 0 && floorAt[cy * W + cx + 1] !== f) for (let y = 0; y < T; y++) { const j = f === 'dirt' || floorAt[cy * W + cx + 1] === 'dirt' ? Math.round((smooth(cx, cy * T + y, 5, 9) - 0.5) * 7) : 0; p.set(cx * T + T - 1 + j, cy * T + y, 0x24252a); p.set(cx * T + T + j, cy * T + y, 0x9a9a98, 0.5); }
    if (grid[(cy + 1) * W + cx] === 0 && floorAt[(cy + 1) * W + cx] !== f) for (let x = 0; x < T; x++) { const j = f === 'dirt' || floorAt[(cy + 1) * W + cx] === 'dirt' ? Math.round((smooth(cx * T + x, cy, 5, 9) - 0.5) * 7) : 0; p.set(cx * T + x, cy * T + T - 1 + j, 0x24252a); p.set(cx * T + x, cy * T + T + j, 0x9a9a98, 0.5); }
  }
  puddles.length = 0;
  if (mission.id === 2) villaMarks(p, r); else if (mission.id === 3) { rangeMarks(p); cracks(p, r); } else { marks(p, r); cracks(p, r); }
  scatter(p, r);
  // 벽과 물체 옆의 그늘
  for (let cy = 0; cy < H; cy++) for (let cx = 0; cx < W; cx++) {
    if (grid[cy * W + cx] === 1 || grid[cy * W + cx] === 4) continue;
    const s = (x: number, y: number): boolean => x < 0 || y < 0 || x >= W || y >= H || grid[y * W + x] === 1;
    const n = s(cx, cy - 1), w = s(cx - 1, cy), e = s(cx + 1, cy), b = s(cx, cy + 1);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const d = Math.min(n ? y : 99, w ? x : 99, e ? T - 1 - x : 99, b ? T - 1 - y : 99);
      if (d < 7) p.mul(cx * T + x, cy * T + y, 0.42 + d * 0.083);
    }
  }
  const sprites = props.map(q => { const w = Math.round(q.w * T), h = Math.round(q.h * T), s = new Pix(w, h), f = painters[q.type]; if (f) f(s, w, h, new Rnd(Math.round(q.x * 131 + q.y * 977))); return s; });
  // 그림자는 소품의 실제 모양을 따라 오른쪽 아래로 진다.
  props.forEach((q, n) => {
    const x = Math.round(q.x * T), y = Math.round(q.y * T), s = sprites[n], tall = q.kind === 'tall' ? 6 : 4;
    for (let j = -2; j < s.h + tall; j++) for (let i = -2; i < s.w + tall; i++) {
      if (s.has(i, j)) continue;
      let d = s.has(i + 1, j) || s.has(i, j + 1) || s.has(i + 1, j + 1) ? 1 : 99;
      for (let k = 1; k <= tall && d > k; k++) if (s.has(i - k, j - k) || s.has(i - k, j) || s.has(i, j - k)) d = k;
      if (d < 99) p.mul(x + i, y + j, 0.42 + ((d - 1) / tall) * 0.5);
    }
  });
  props.forEach((q, n) => p.blit(sprites[n], Math.round(q.x * T), Math.round(q.y * T)));
  drawWalls(p);
  // 문틀, 개구멍, 배전반
  for (const d of doors) {
    const x = d.x * T, y = d.y * T, w = (d.dir === 'h' ? d.len : 1) * T, h = (d.dir === 'v' ? d.len : 1) * T;
    p.rect(x, y, w, h, 0x2a2c33, 0.55);
    if (d.dir === 'h') { for (let i = 2; i < w - 2; i += 4) p.rect(x + i, y + 10, 2, 4, 0x8a8e98, 0.6); p.rect(x, y, 2, h, 0x6a6e78); p.rect(x + w - 2, y, 2, h, 0x6a6e78); }
    else { for (let i = 2; i < h - 2; i += 4) p.rect(x + 10, y + i, 4, 2, 0x8a8e98, 0.6); p.rect(x, y, w, 2, 0x6a6e78); p.rect(x, y + h - 2, w, 2, 0x6a6e78); }
  }
  if (hole.x > 0) {
    const x = hole.x * T, y = hole.y * T;
    p.rect(x, y, T, T, 0x100d0b, 0.55);
    for (let i = 0; i < T; i++) { const a = Math.floor(hash(i, 1, 5) * 5), b = Math.floor(hash(i, 2, 5) * 5); for (let k = 0; k < a + 1; k++) p.set(x + i, y + k, k === a ? 0xb08c6c : 0x2a2320); for (let k = 0; k < b + 1; k++) p.set(x + i, y + T - 1 - k, k === b ? 0x8a6a50 : 0x2a2320); }
    for (let k = 0; k < 9; k++) p.blob(x + r.range(-6, T + 6), y + r.range(3, T - 3), r.range(1.5, 3.2), r.range(1.2, 2.6), 0x8a6a54, 0.5);
  }
  {
    const x = Math.round(breaker.x * T), y = Math.round(breaker.y * T);
    p.slab(x - 3, y - 12, 11, 24, 0x9aa2a8, 0.04); p.rect(x - 1, y - 9, 4, 8, 0x1a1c20); p.rect(x - 1, y - 8, 4, 2, 0xffd23a); p.rect(x - 1, y + 2, 3, 2, 0xe04030); p.rect(x - 1, y + 6, 3, 2, 0x50e080);
    p.rect(x - 14, y - 12, 9, 1, 0xe0b030, 0.8); p.rect(x - 14, y + 11, 9, 1, 0xe0b030, 0.8); p.rect(x - 14, y - 12, 1, 24, 0xe0b030, 0.8);
  }
  return p.canvas();
}

function carpet(p: Pix, x0: number, y0: number, w: number, h: number, a: number, b: number, edge: number): void {
  const X = Math.round(x0 * T), Y = Math.round(y0 * T), n = Math.round(w * T), m = Math.round(h * T);
  for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
    const e = Math.min(x, y, n - 1 - x, m - 1 - y), q = Math.abs(((x % 24) - 12)) + Math.abs(((y % 24) - 12));
    p.set(X + x, Y + y, e < 2 ? edge : e < 5 ? a : e < 7 ? edge : q < 5 ? edge : q > 9 && q < 12 ? shade(b, 1.25) : b, 0.94);
  }
}
function villaMarks(p: Pix, r: Rnd): void {
  carpet(p, 12.6, 19.2, 4.4, 2.8, 0x5a1e26, 0x7a2a30, 0xd8b060);
  carpet(p, 21, 18.8, 4.6, 3, 0x2a3f5a, 0x35557a, 0xe0c890);
  carpet(p, 14.4, 12, 3.8, 2.4, 0x3a4a34, 0x4a6242, 0xd0b070);
  // 수영장 테두리
  { const x = 16 * T, y = 36 * T, w = 14 * T, h = 4 * T; for (let k = 1; k <= 5; k++) p.frame(x - k, y - k, w + k * 2, h + k * 2, k === 5 ? 0x3a4450 : k === 1 ? 0xe8f4f8 : 0xb8c4cc); for (let q = 0; q < 3; q++) p.rect(x + 8, y + 6 + q * 6, 12, 2, 0xd0e8ee); }
  // 진입로 바퀴 자국과 차고 앞 사선
  for (let k = 0; k < 10; k++) for (let i = 0; i < 10; i++) p.rect(4 * T + ((i + k * 5) % 46), 30 * T + 4 + i, 3, 1, 0xd0b050, 0.5);
  // 바위 해안의 물거품
  for (let y = T; y < 43 * T; y++) { if (y > 24 * T && y < 29 * T) continue; const o = Math.round(Math.sin(y * 0.09) * 3 + (smooth(3, y, 11, 21) - 0.5) * 10); p.rect(48 * T + o, y, 3, 1, 0xd8eaf4, 0.8); p.rect(48 * T + o + 5, y, 2, 1, 0x8ab4cc, 0.6); p.rect(48 * T + o + 14, y, 1, 1, 0x6a94b0, 0.6); }
  // 물웅덩이
  for (let k = 0; k < 900 && puddles.length < 64; k++) {
    const x = r.range(1.5, 43), y = r.range(1.5, 42), z = zoneAt(x, y), f = floorAt[(y | 0) * W + (x | 0)], R = r.range(0.45, 0.95);
    if (!z || z.indoor || (f !== 'paving' && f !== 'plank' && f !== 'rock' && r.next() > 0.12)) continue;
    if ([[-1, 0], [1, 0], [0, -0.7], [0, 0.7]].some(([u, v]) => grid[Math.floor(y + v * R) * W + Math.floor(x + u * R)] !== 0) || puddles.some(q => Math.hypot(q.x - x, q.y - y) < 1.9) || props.some(q => x > q.x - R && x < q.x + q.w + R && y > q.y - R * 0.7 && y < q.y + q.h + R * 0.7)) continue;
    let lamp = -1, d = 1e9; lamps.forEach((l, i) => { if (l.indoor) return; const q = Math.hypot(l.x - x, l.y - y); if (q < d && q < l.r * 1.1) { d = q; lamp = i; } });
    puddles.push({ x, y, r: R, lamp, d });
    const X = x * T, Y = y * T, S = R * T;
    for (let q = 0; q < 4; q++) p.oval(X + r.range(-S, S) * 0.3, Y + r.range(-S, S) * 0.2, S * r.range(0.6, 0.9), S * r.range(0.35, 0.55), 0x2c3f5c, 0.75);
    for (let q = 0; q < 4; q++) p.rect(X + r.range(-S * 0.5, S * 0.4), Y + r.range(-S * 0.3, S * 0.3), r.int(4, 10), 1, 0x9ec0e4, 0.6);
  }
  // 정원의 디딤돌
  for (const [x0, y0, x1, y1] of [[9.6, 9, 21, 7.6], [21, 7.6, 36.8, 6.9], [36.8, 6.9, 40.8, 9]]) { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.95); for (let k = 0; k <= n; k++) { const x = (x0 + ((x1 - x0) * k) / n) * T + r.range(-3, 3), y = (y0 + ((y1 - y0) * k) / n) * T + r.range(-3, 3); if (floorAt[((y / T) | 0) * W + ((x / T) | 0)] !== 'grass') continue; p.oval(x, y, 9, 7, 0x1e2a22); p.blob(x, y - 1, 8, 6, 0x808a94, 0.2, k + 1); } }
  // 탈출 지점과 보트
  const ex = exitZone.x0 * T, ey = exitZone.y0 * T, ew = (exitZone.x1 - exitZone.x0) * T, eh = (exitZone.y1 - exitZone.y0) * T;
  for (let i = 0; i < ew; i++) if ((i >> 3) & 1) { p.rect(ex + i, ey, 1, 2, 0x7affa0, 0.85); p.rect(ex + i, ey + eh - 2, 1, 2, 0x7affa0, 0.85); }
  for (let i = 0; i < eh; i++) if ((i >> 3) & 1) { p.rect(ex, ey + i, 2, 1, 0x7affa0, 0.85); p.rect(ex + ew - 2, ey + i, 2, 1, 0x7affa0, 0.85); }
  { const x = 48.6 * T, y = 29.3 * T; for (let j = 0; j < 40; j++) { const q = 1 - Math.abs(j - 19.5) / 20, L = 70 + Math.round(Math.sqrt(q) * 26); p.rect(x, y + j, L, 1, j < 3 || j > 36 ? 0x2a3038 : 0xc8ced4); } p.slab(x + 8, y + 6, 66, 28, 0x7a5638); for (let j = 10; j < 32; j += 5) p.rect(x + 10, y + j, 62, 1, 0x5a3c26); p.slab(x + 14, y + 8, 9, 24, 0x9a4438); p.slab(x + 44, y + 8, 5, 24, 0x3a5a70); p.rect(x + 49, y + 9, 2, 22, 0xa0d8ec); p.slab(x - 8, y + 12, 12, 16, 0x3a3f46); p.rect(x + 78, y + 18, 6, 3, 0xff5040); }
}
function marks(p: Pix, r: Rnd): void {
  const paint = (x: number, y: number, w: number, h: number, c: number, a = 0.8): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (smooth(x + i, y + j, 4, 12) > 0.28) p.set(x + i, y + j, c, a); };
  // 하역장 노란 구획선과 정지선
  paint(12 * T, 9 * T - 2, 5 * T, 3, 0xd0a02c); paint(12 * T, 15 * T - 2, 5 * T, 3, 0xd0a02c); paint(12 * T, 9 * T, 3, 6 * T, 0xd0a02c);
  for (let k = 0; k < 9; k++) for (let i = 0; i < 9; i++) p.rect(16 * T + 8 + ((i + k * 5) % 14), 9 * T + k * 14 + i, 3, 1, 0xd0a02c, 0.55);
  for (let k = 0; k < 5; k++) paint(3 * T, (15.4 + k * 1.6) * T, 2 * T + 6, 2, 0xc8ccd2, 0.4);
  // 창고 홀 통로 표시
  for (let x = 18; x < 35; x += 2) { paint(x * T, 11 * T - 1, T + 8, 2, 0xd8b03a, 0.7); paint(x * T, 13 * T - 1, T + 8, 2, 0xd8b03a, 0.7); }
  // 복도 안내선
  paint(18 * T, 20 * T + 11, 36 * T, 2, 0x4a9a72, 0.55);
  // 통신실 매트, 사무실 카펫
  for (let y = 0; y < 76; y++) for (let x = 0; x < 168; x++) { const X = 37 * T + 2 + x, Y = 8 * T - 10 + y, e = Math.min(x, y, 167 - x, 75 - y); p.set(X, Y, e < 2 ? 0x8a3f3a : e < 5 ? 0x4a2630 : ((x + y) >> 2) & 1 ? 0x6e3440 : 0x5f2d39, 0.9); }
  for (let y = 0; y < 66; y++) for (let x = 0; x < 78; x++) { const e = Math.min(x, y, 77 - x, 65 - y); if (((x + y) % 5) < 2 || e < 2) p.set(38 * T + 18 + x, 27 * T + 6 + y, e < 2 ? 0xc09a30 : 0x20242c, 0.7); }
  // 타이어 자국
  for (const [x0, y0, bend] of [[3, 16.2, 0.004], [6, 20.6, -0.003], [10.5, 13.6, 0.002]]) for (let t = 0; t < 150; t++) for (const o of [0, 13]) { const x = x0 * T + t, y = y0 * T + o + t * t * bend * 0.5; if ((t >> 1) % 3 !== 0) p.rect(x, y, 1, 4, 0x24252b, 0.45); }
  // 탈출 지점 표시
  const ex = exitZone.x0 * T, ey = exitZone.y0 * T, ew = (exitZone.x1 - exitZone.x0) * T, eh = (exitZone.y1 - exitZone.y0) * T;
  for (let i = 0; i < ew; i++) if ((i >> 3) & 1) { p.rect(ex + i, ey, 1, 2, 0x7affa0, 0.85); p.rect(ex + i, ey + eh - 2, 1, 2, 0x7affa0, 0.85); }
  for (let i = 0; i < eh; i++) if ((i >> 3) & 1) { p.rect(ex, ey + i, 2, 1, 0x7affa0, 0.85); p.rect(ex + ew - 2, ey + i, 2, 1, 0x7affa0, 0.85); }
  // 고무보트
  { const bx = 3.2 * T, by = 37.2 * T; p.bar(bx + 10, by + 8, bx + 66, by + 8, 7, 0x3a4048, 0.4); p.bar(bx + 10, by + 34, bx + 66, by + 34, 7, 0x343a42, 0.4); p.bar(bx + 66, by + 8, bx + 82, by + 21, 7, 0x3a4048, 0.4); p.bar(bx + 66, by + 34, bx + 82, by + 21, 7, 0x343a42, 0.4); p.rect(bx + 6, by + 14, 62, 14, 0x20242a); for (let x = 0; x < 60; x += 14) p.rect(bx + 10 + x, by + 14, 5, 14, 0x4a5058); p.slab(bx - 4, by + 13, 11, 16, 0x5a6068); }
  // 바닥 얼룩
  for (let k = 0; k < 46; k++) { const x = r.int(T, W * T - T), y = r.int(T, 36 * T); if (grid[((y / T) | 0) * W + ((x / T) | 0)] !== 0) continue; const R = r.range(5, 17); for (let q = 0; q < 5; q++) p.oval(x + r.range(-R, R) * 0.6, y + r.range(-R, R) * 0.5, R * r.range(0.4, 0.9), R * r.range(0.3, 0.7), r.pick([0x1c1c22, 0x2c2622, 0x24282c]), 0.2); }
}
/** 훈련장: 사선과 표적 자리, 출구 표시 */
function rangeMarks(p: Pix): void {
  const paint = (x: number, y: number, w: number, h: number, c: number, a = 0.8): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (smooth(x + i, y + j, 4, 12) > 0.28) p.set(x + i, y + j, c, a); };
  paint(13 * T, 4 * T, 3, 3 * T, 0xd0a02c); for (const y of [4, 7]) paint(16 * T, y * T - 1, 6 * T, 2, 0xc8ccd2, 0.45);
  for (const y of [3.2, 5, 6.8]) paint(20.4 * T, y * T + 9, 2 * T - 6, 2, 0xd0a02c, 0.6);
  for (let k = 0; k < 6; k++) paint((27.4 + k * 1.6) * T, 17 * T, T, 2, 0xc8ccd2, 0.35);
  const ex = exitZone.x0 * T, ey = exitZone.y0 * T, ew = (exitZone.x1 - exitZone.x0) * T, eh = (exitZone.y1 - exitZone.y0) * T;
  for (let i = 0; i < ew; i++) if ((i >> 3) & 1) { p.rect(ex + i, ey, 1, 2, 0x7affa0, 0.85); p.rect(ex + i, ey + eh - 2, 1, 2, 0x7affa0, 0.85); }
  for (let i = 0; i < eh; i++) if ((i >> 3) & 1) { p.rect(ex, ey + i, 2, 1, 0x7affa0, 0.85); p.rect(ex + ew - 2, ey + i, 2, 1, 0x7affa0, 0.85); }
}
function cracks(p: Pix, r: Rnd): void {
  for (let k = 0; k < 120; k++) {
    let x = r.int(T, W * T - T), y = r.int(T, 31 * T), a = r.range(0, 6.28);
    const f = floorAt[((y / T) | 0) * W + ((x / T) | 0)];
    if (f === 'dirt' || f === 'wood' || f === 'carpet' || f === 'metal') continue;
    for (let q = 0; q < r.int(10, 46); q++) {
      if (grid[((y / T) | 0) * W + ((x / T) | 0)] !== 0) break;
      p.set(x, y, 0x1a1a1f, 0.85); p.set(x + 1, y + 1, 0xa0a0a0, 0.22);
      a += r.range(-0.7, 0.7); x += Math.cos(a); y += Math.sin(a);
      if (r.next() < 0.07) { let bx = x, by = y, ba = a + r.pick([-1, 1]); for (let z = 0; z < r.int(3, 12); z++) { bx += Math.cos(ba); by += Math.sin(ba); ba += r.range(-0.4, 0.4); p.set(bx, by, 0x1f1f24, 0.7); } }
    }
  }
}
function scatter(p: Pix, r: Rnd): void {
  const table: Record<string, [string[], number]> = {
    yard: [['weed', 'stone', 'can', 'butt', 'oil', 'puddle', 'rust', 'plankbit', 'cable', 'paper', 'grate'], 0.26],
    alley: [['weed', 'stone', 'weed', 'can', 'puddle', 'plankbit', 'paper', 'glass'], 0.38],
    hall: [['butt', 'paper', 'oil', 'plankbit', 'cable', 'rust', 'stone'], 0.15],
    corridor: [['tile', 'paper', 'butt', 'cable', 'oil'], 0.2], office: [['paper', 'paper', 'butt', 'cable'], 0.28],
    toilet: [['tile', 'puddle', 'paper', 'tile'], 0.35], side: [['plankbit', 'paper', 'butt', 'can'], 0.24], lounge: [['can', 'butt', 'paper'], 0.18],
    material: [['plankbit', 'stone', 'cable', 'paper'], 0.28], guard: [['paper', 'butt', 'can'], 0.2], crawl: [['stone', 'rust', 'weed', 'can', 'stone'], 0.45],
    storage: [['plankbit', 'paper', 'rust', 'oil', 'butt'], 0.22], comms: [['cable', 'cable', 'cable', 'paper'], 0.3], generator: [['oil', 'oil', 'cable', 'rust', 'can'], 0.32],
    pier: [['rust', 'plankbit', 'puddle', 'cable', 'can', 'butt'], 0.17],
    garden: [['weed', 'weed', 'stone', 'weed'], 0.3], garden2: [['weed', 'stone'], 0.3], drive: [['weed', 'stone', 'butt'], 0.07], terrace: [['weed', 'plankbit', 'can'], 0.07], shore: [['stone', 'stone', 'weed', 'plankbit', 'can'], 0.4], dock: [['cable', 'plankbit', 'butt'], 0.14], garage: [['oil', 'oil', 'cable', 'butt'], 0.3],
    range: [['paper', 'butt', 'cable'], 0.08], mock: [['paper', 'plankbit'], 0.1], dark: [['cable', 'rust', 'oil'], 0.25], blast: [['stone', 'rust', 'plankbit'], 0.2],
    study: [['paper'], 0.12], security: [['cable', 'cable', 'paper'], 0.28], back: [['paper'], 0.06], cellar: [['stone', 'plankbit'], 0.25],
  };
  for (let cy = 1; cy < H - 3; cy++) for (let cx = 1; cx < W - 1; cx++) {
    if (grid[cy * W + cx] !== 0) continue;
    const z = zoneAt(cx, cy); if (!z) continue;
    const t = table[z.id]; if (!t) continue;
    if (r.next() < t[1]) p.blit(clutter(r.pick(t[0]), r), cx * T - 2 + r.int(-3, 3), cy * T - 2 + r.int(-3, 3), 0.95);
  }
  // 깨진 창문 밑의 유리 조각
  for (const w of windows) if (w.broken) for (let k = 0; k < 4; k++) p.blit(clutter('glass', r), w.x * T - 6 + r.int(0, 12), (w.y + r.pick([-1, 1])) * T + r.int(-4, 6));
}
