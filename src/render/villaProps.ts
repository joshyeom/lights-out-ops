import { Pix, Rnd, hash, shade } from './pix';

type Painter = (p: Pix, w: number, h: number, r: Rnd) => void;

function leaves(p: Pix, w: number, h: number, r: Rnd, c: number, n: number): void {
  for (let k = 0; k < n; k++) { const x = r.range(3, w - 3), y = r.range(3, h - 3), q = r.range(2, 4.2); p.blob(x, y, q, q * 0.85, shade(c, r.range(0.7, 1.3)), 0.5, k + 1); }
  for (let k = 0; k < n * 0.7; k++) { const x = r.int(3, w - 4), y = r.int(2, h - 4); if (p.has(x, y)) { p.set(x, y, shade(c, 1.9)); p.set(x + 1, y, shade(c, 1.5)); } }
  p.outline(0x0a120c);
}
function hedge(p: Pix, w: number, h: number, r: Rnd): void { p.rect(2, 2, w - 4, h - 4, 0x24452e); leaves(p, w, h, r, 0x3f7a48, Math.round((w * h) / 18)); }
function tree(p: Pix, w: number, h: number, r: Rnd): void {
  const c = w / 2; p.disc(c, c, w * 0.4, 0x1e3a26);
  for (let k = 0; k < 34; k++) { const a = r.range(0, 6.28), d = Math.sqrt(r.next()) * w * 0.38; p.blob(c + Math.cos(a) * d, c + Math.sin(a) * d, r.range(3, 6.5), r.range(3, 6), shade(0x4a8650, 1.25 - (d / w) * 1.3 + r.range(-0.15, 0.15)), 0.5, k + 1); }
  for (let k = 0; k < 40; k++) { const x = r.int(4, w - 5), y = r.int(4, h - 6); if (p.has(x, y)) p.set(x, y, r.next() < 0.5 ? 0xa4d08a : 0x1a3020); }
  p.outline(0x0a120c);
}
function rock(p: Pix, w: number, h: number, r: Rnd): void {
  for (let k = 0; k < 6; k++) p.blob(w * r.range(0.3, 0.7), h * r.range(0.32, 0.68), w * r.range(0.22, 0.32), h * r.range(0.22, 0.32), shade(0x6d7480, r.range(0.8, 1.15)), 0.55, k + 2);
  for (let k = 0; k < 5; k++) { let x = w * r.range(0.25, 0.75), y = h * r.range(0.2, 0.6); for (let q = 0; q < 12; q++) { if (p.has(x, y)) { p.set(x, y, 0x2a2e36); p.set(x + 1, y + 1, 0xa2acba, 0.5); } x += r.range(-1, 1.6); y += r.range(-0.3, 1.2); } }
  p.speckle(0, 0, w, h, 0x4a6a52, 0.08, 5, 0.7); p.outline(0x0c0e12);
}
function car(p: Pix, w: number, h: number, c: number, v: boolean): void {
  // 세로로 세운 차는 위쪽이 앞이다. 가로 그림을 그려 좌표만 바꾼다.
  const L = v ? h : w, S = v ? w : h, put = (x: number, y: number, a: number, b: number, k: number): void => { if (v) p.rect(y, L - x - a, b, a, k); else p.rect(x, y, a, b, k); };
  for (const x of [12, L - 26]) { put(x, 0, 14, 3, 0x0e0f12); put(x, S - 3, 14, 3, 0x0e0f12); }
  put(1, 3, L - 2, S - 6, shade(c, 0.3)); put(2, 4, L - 4, S - 8, c); put(3, 5, L - 6, 1, shade(c, 1.7)); put(3, S - 7, L - 6, 2, shade(c, 0.6));
  put(L - 24, 6, 20, S - 12, shade(c, 1.12)); put(L - 22, S >> 1, 16, 1, shade(c, 0.7));
  const a = Math.round(L * 0.3), b = Math.round(L * 0.74);
  put(a - 6, 7, b - a + 12, S - 14, 0x18222c); put(a, 9, b - a, S - 18, shade(c, 0.95)); put(a, 9, b - a, 1, shade(c, 1.6)); put(b + 1, 9, 2, S - 18, 0x6a98b4); put(a - 4, 10, 1, S - 20, 0x4a6a80);
  put(L - 4, 6, 2, 6, 0xfff0c0); put(L - 4, S - 12, 2, 6, 0xfff0c0); put(2, 6, 2, 6, 0xd8382c); put(2, S - 12, 2, 6, 0xd8382c); put(b - 2, 2, 3, 3, shade(c, 0.8)); put(b - 2, S - 5, 3, 3, shade(c, 0.8));
}
function planter(p: Pix, w: number, h: number, r: Rnd): void { p.slab(0, 0, w, h, 0x8a6a52); p.rect(3, 3, w - 6, h - 6, 0x2a2018); for (let k = 0; k < (w * h) / 34; k++) { const x = r.range(4, w - 4), y = r.range(4, h - 4); p.blob(x, y, 2.4, 2, r.pick([0x4c8a4c, 0x3c7244, 0x64a058]), 0.5, k + 1); if (r.next() < 0.45) p.rect(x, y - 1, 2, 2, r.pick([0xe88aa0, 0xf0d070, 0xf2f0ea])); } }
function plankTop(p: Pix, x: number, y: number, w: number, h: number, c: number): void { p.slab(x, y, w, h, c, 0.05); for (let j = 5; j < h - 2; j += 6) p.rect(x + 2, y + j, w - 4, 1, shade(c, 0.78)); }
function chair(p: Pix, x: number, y: number, c = 0x7a4c34): void { p.slab(x, y, 9, 8, c); p.rect(x + 2, y + 2, 5, 4, shade(c, 1.35)); }
function bed(p: Pix, w: number, h: number, v: boolean, c: number): void {
  p.slab(0, 0, w, h, 0x5a3c2c); p.slab(2, 2, w - 4, h - 4, 0xe6e0d4, 0.03);
  if (v) { p.slab(2, 18, w - 4, h - 21, c, 0.05); p.rect(3, 19, w - 6, 4, shade(c, 1.4)); for (const x of [5, w / 2 + 2]) p.slab(x, 5, w / 2 - 8, 10, 0xf6f2ea, 0.03); p.line(8, 28, w - 10, h - 8, shade(c, 0.75)); }
  else { p.slab(2, 2, w - 21, h - 4, c, 0.05); p.rect(w - 24, 3, 4, h - 6, shade(c, 1.4)); for (const y of [5, h / 2 + 2]) p.slab(w - 15, y, 10, h / 2 - 8, 0xf6f2ea, 0.03); p.line(8, 9, w - 30, h - 10, shade(c, 0.75)); }
}
function books(p: Pix, w: number, h: number, r: Rnd, v: boolean): void { p.slab(0, 0, w, h, 0x5a3a26); const L = v ? h : w; for (let i = 3; i < L - 4;) { const n = r.int(2, 4), c = r.pick([0x8a3a34, 0x3a5a7a, 0xb08a3a, 0x4a6a4a, 0xc8b898, 0x5a3a5a]); if (v) { p.rect(3, i, w - 6, n, c); p.rect(3, i, w - 6, 1, shade(c, 1.4)); } else { p.rect(i, 3, n, h - 6, c); p.rect(i, 3, 1, h - 6, shade(c, 1.4)); } i += n + (r.next() < 0.15 ? 3 : 0); } }

/** 임무 2의 소품 */
export const villaPainters: Record<string, Painter> = {
  hedge, hedgeV: hedge, tree,
  bush: (p, w, h, r) => { p.oval(w / 2, h / 2, w * 0.42, h * 0.4, 0x1e3a26); leaves(p, w, h, r, 0x4c8a50, 16); },
  statue: (p, w, h) => { p.slab(1, 1, w - 2, h - 2, 0x8d929a); p.disc(w / 2, h / 2, 8, 0x5a6068); p.blob(w / 2 - 1, h / 2, 6.5, 5, 0xc8ccd2, 0.5); p.blob(w / 2 + 1, h / 2, 3.2, 3.2, 0xe6e8ec, 0.5); },
  fountain: (p, w) => { const c = w / 2; p.disc(c, c, c - 0.5, 0x2a2e34); p.blob(c, c, c - 1.5, c - 1.5, 0xa2a8b0, 0.15); p.disc(c, c, c - 6, 0x1a4058); for (let k = 0; k < 60; k++) { const a = k * 0.7, d = 8 + (k % 5) * 3; p.set(c + Math.cos(a) * d, c + Math.sin(a) * d, k % 3 ? 0x4a8aa8 : 0xb0e0f0); } p.disc(c, c, 6, 0x5a6068); p.blob(c, c, 5, 5, 0xc0c6cc, 0.5); p.disc(c, c, 1.8, 0xe0f6ff); },
  planter, planterV: planter,
  gatePost: (p, w, h) => { p.slab(0, 0, w, h, 0x9a9088); p.slab(5, 5, w - 10, h - 10, 0xb8aea4); p.disc(w / 2, h / 2, 2.5, 0xffe6a8); },
  sedanV: (p, w, h) => car(p, w, h, 0x7a2e38, true), sedanH: (p, w, h) => car(p, w, h, 0x3f6a8a, false),
  vanV: (p, w, h) => { car(p, w, h, 0xb8bcc0, true); p.rect(8, 34, w - 16, 62, 0xc8ccd0); for (let y = 40; y < 92; y += 12) p.rect(10, y, w - 20, 2, 0x9aa0a6); p.frame(8, 34, w - 16, 62, 0x7a8086); },
  barrierRope: (p, w, h) => { p.rect(4, h >> 1, w - 8, 2, 0xb03a3a); for (const x of [0, (w >> 1) - 4, w - 9]) { p.disc(x + 4, h / 2, 4, 0x1a1a1e); p.disc(x + 4, h / 2, 3, 0xd0a850); p.disc(x + 4, h / 2, 1.2, 0xfff0c0); } },
  lounger: (p, w, h) => { p.slab(0, 1, w, h - 2, 0xc8b898); for (let x = 4; x < w - 12; x += 5) p.rect(x, 3, 3, h - 6, 0x4aa0b0); p.slab(w - 13, 3, 11, h - 6, 0xf0ece0); },
  parasol: (p, w, h) => { const c = w / 2; for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x + 0.5 - c, v = y + 0.5 - c, d = Math.hypot(u, v); if (d > c - 1) continue; let q = Math.atan2(v, u) - a; q -= Math.floor(q / 6.283) * 6.283; if (q < 0.7854) p.set(x, y, shade(k & 1 ? 0xe8e4da : 0xc04a44, 1.12 - (d / c) * 0.3 - (u + v) * 0.006)); } } p.disc(c, c, 2.4, 0x6a4a30); p.outline(); },
  grill: (p, w, h) => { p.slab(0, 0, w, h, 0x3a3e44); p.rect(4, 4, w - 18, h - 8, 0x1a1210); for (let x = 5; x < w - 15; x += 3) p.rect(x, 4, 1, h - 8, 0x8a9098); p.set(9, 9, 0xff7a3a); p.set(15, 12, 0xff9a4a); p.slab(w - 12, 4, 9, h - 8, 0x9a7048); },
  woodpile: (p, w, h, r) => { for (let y = 3; y < h - 3; y += 6) for (let x = 3; x < w - 2; x += 6) { p.disc(x + 1, y + 1, 3.2, 0x4a3220); p.disc(x + 1, y + 1, 2.4, r.pick([0xc09a68, 0xb08a58])); p.set(x + 1, y + 1, 0x7a5836); } p.outline(); },
  rockBig: rock, rockSmall: rock,
  coatRack: (p, w) => { p.slab(0, 0, w, 5, 0x5a3c28); for (const [x, c] of [[4, 0x3a4a6a], [14, 0x7a3a3a], [25, 0x4a4a42]]) { p.blob(x + 4, 8, 5, 5.5, c, 0.4); } p.rect(0, 0, w, 1, 0x9a6c48); p.outline(); },
  sideTable: (p, w, h, r) => { plankTop(p, 0, 0, w, h, 0x7a4e32); p.disc(w * 0.25, h / 2, 4, 0x2a5a6a); p.blob(w * 0.25, h / 2, 3, 3, 0xf0d0a0, 0.4); p.rect(w * 0.55, 5, 8, 6, r.pick([0xe6e0d2, 0x8a3a3a])); },
  bookshelfV: (p, w, h, r) => books(p, w, h, r, true),
  safe: (p, w, h) => { p.slab(0, 0, w, h, 0x4a525c); p.slab(3, 3, w - 6, h - 6, 0x5e6874); p.disc(w / 2, h / 2, 4, 0x1a1e24); p.disc(w / 2, h / 2, 3, 0xc0c8d2); p.rect(w / 2, h / 2 - 3, 1, 3, 0x20242a); },
  armchair: (p, w, h) => { p.slab(0, 0, w, h, 0x7a3a30, 0.05); p.slab(5, 5, w - 10, h - 7, 0xa05a48, 0.05); p.rect(6, 6, w - 12, 2, 0xc47a62); },
  bed: (p, w, h) => bed(p, w, h, false, 0x7a4a5e), bedV: (p, w, h) => bed(p, w, h, true, 0x3f6a72),
  nightstand: (p, w, h) => { p.slab(0, 0, w, h, 0x6a4430); p.disc(w / 2, h / 2, 5, 0x8a6a40); p.blob(w / 2, h / 2, 4, 4, 0xffe2a8, 0.4); },
  wardrobe: (p, w, h) => { p.slab(0, 0, w, h, 0x6a4632); p.rect(w >> 1, 2, 1, h - 4, 0x2a1a12); p.set((w >> 1) - 3, h - 5, 0xe8c878); p.set((w >> 1) + 3, h - 5, 0xe8c878); p.rect(4, 5, w - 8, 1, 0x8a6048); },
  bathtub: (p, w, h) => { p.slab(0, 0, w, h, 0xdfe4e4, 0.02); p.oval(w / 2, h / 2, w * 0.36, h * 0.4, 0x8a9aa0); p.oval(w / 2, h / 2 + 1, w * 0.31, h * 0.36, 0x6ab0c4); p.rect(w / 2 - 6, h * 0.35, 5, 1, 0xd0f4ff); p.rect(w / 2 - 1, 3, 3, 6, 0xa0a8ae); },
  fireplace: (p, w, h) => { p.slab(0, 0, w, h, 0x8a7a70, 0.08); p.rect(12, 5, w - 24, h - 5, 0x120a08); for (let x = 14; x < w - 14; x += 3) { const q = 4 + Math.floor(hash(x, 3, 2) * 7); p.rect(x, h - q, 3, q, 0xff7a28); p.rect(x + 1, h - q + 2, 1, q - 2, 0xffe08a); } p.rect(0, 0, w, 3, 0xb8a89c); for (let x = 4; x < w; x += 9) p.rect(x, 6, 1, 6, 0x5a4c44); },
  sofaLong: (p, w, h) => { const c = 0x3f5f68; p.slab(0, 0, w, h, c, 0.05); p.slab(0, h - 8, w, 8, shade(c, 0.85)); const n = 3, s = (w - 12) / n; for (let k = 0; k < n; k++) { p.slab(6 + k * s, 2, s, h - 10, shade(c, 1.25), 0.05); } p.slab(8, 4, 9, 8, 0xd8a050); p.slab(w - 18, 4, 9, 8, 0xc06a52); },
  piano: (p, w, h) => { p.blob(w * 0.42, h * 0.5, w * 0.4, h * 0.47, 0x1c1d24, 0.5); p.rect(w * 0.42, 2, w * 0.5, h - 4, 0x1c1d24); p.line(8, 14, w * 0.8, 8, 0x5a6070); p.rect(w - 12, 3, 9, h - 6, 0xe8e6de); for (let y = 5; y < h - 4; y += 3) { p.rect(w - 12, y, 9, 1, 0x8a8880); if (y % 7 > 1) p.rect(w - 12, y + 1, 5, 1, 0x101014); } p.outline(); },
  diningTable: (p, w, h, r) => { for (let x = 9; x < w - 12; x += 17) { chair(p, x, 0, 0x6a4430); chair(p, x, h - 8, 0x6a4430); } plankTop(p, 3, 6, w - 6, h - 12, 0x8a5a38); for (let x = 12; x < w - 10; x += 17) { p.disc(x + 1, 12, 3, 0xe8e6de); p.disc(x + 1, 12, 1.8, 0xc8c6be); p.disc(x + 1, h - 13, 3, 0xe8e6de); p.disc(x + 1, h - 13, 1.8, 0xc8c6be); } p.disc(w / 2, h / 2, 3, 0x2a5a3a); p.disc(w / 2, h / 2, 1.6, r.pick([0xe8707a, 0xf0c860])); },
  counter: (p, w, h) => { p.slab(0, 0, w, h, 0xc8bfb2, 0.03); p.rect(0, h - 4, w, 4, 0x6a4a38); for (let x = 20; x < w - 4; x += 24) p.rect(x, h - 4, 1, 4, 0x2a1c14); p.slab(8, 3, 13, 9, 0x7a5636); p.rect(12, 5, 6, 2, 0xd8584a); p.slab(40, 3, 15, 10, 0x3a3e46); p.rect(42, 5, 8, 5, 0x1a2a30); p.disc(74, 8, 4, 0x4a7a8a); p.disc(74, 8, 2.6, 0xe8d8b0); for (let k = 0; k < 4; k++) p.rect(92 + k * 4, 3, 3, 8, [0xb04a3a, 0xd0a040, 0x4a8a5a, 0x8a5a9a][k]); },
  island: (p, w, h, r) => { p.slab(0, 0, w, h, 0x5a4234); p.slab(2, 2, w - 4, h - 4, 0xd6cec2, 0.03); p.slab(8, 7, 18, 12, 0x9a7048); p.bar(12, 10, 22, 15, 1, 0xd0d6dc); for (let k = 0; k < 6; k++) p.blob(44 + r.range(-5, 5), 14 + r.range(-4, 4), 2.6, 2.6, r.pick([0xd85a3a, 0xe8b040, 0x6aa84a]), 0.5); p.disc(66, 13, 5, 0x8a929a); p.disc(66, 13, 3.6, 0x3a4048); },
  stove: (p, w, h) => { p.slab(0, 0, w, h, 0x4a4e56); for (const x of [10, 25, 40]) { p.disc(x, h / 2, 6, 0x17181c); p.disc(x, h / 2, 4.4, 0x3a3e44); p.disc(x, h / 2, 2.4, 0x17181c); } p.disc(25, h / 2, 5, 0x9aa2aa); p.disc(25, h / 2, 3.6, 0xc85a3a); },
  washer: (p, w, h) => { p.slab(0, 0, w, h, 0xd4d8da, 0.03); p.disc(w / 2, h / 2 + 1, 7, 0x6a747c); p.disc(w / 2, h / 2 + 1, 5.4, 0x2a3a48); p.rect(w / 2 - 3, h / 2 - 2, 3, 1, 0x8ac0d8); p.rect(4, 3, 5, 2, 0x4a90c0); },
  monitorWall: (p, w, h) => { p.slab(0, 0, w, h, 0x2c3038); for (let y = 4; y < h - 14; y += 15) { p.slab(4, y, w - 9, 13, 0x14171c); p.rect(6, y + 2, w - 13, 9, 0x1c4a6a); p.rect(6, y + 7, w - 13, 4, 0x3a90b8); p.rect(8, y + 4, 3, 4, 0xbfeaff); p.set(w - 8, y + 2, 0xff5040); } p.slab(4, h - 9, w - 8, 6, 0x4a4e58); },
  wineRack: (p, w, h, r) => { p.slab(0, 0, w, h, 0x4a2e20); for (let x = 5; x < w - 4; x += 7) for (const y of [6, 13]) { p.disc(x, y, 2.8, 0x1a100c); p.disc(x, y, 1.9, r.pick([0x5a1a2a, 0x2a4a34, 0x6a2030])); p.set(x - 1, y - 1, 0xc0a0a0); } },
  barrel: (p, w, h) => { const c = w / 2; p.disc(c, c, c - 0.5, 0x120c08); p.blob(c, c, c - 1.5, c - 1.5, 0x8a5c38, 0.3); for (let x = 4; x < w - 3; x += 4) for (let y = 2; y < h - 2; y++) if (Math.hypot(x - c, y - c) < c - 3) p.set(x, y, 0x5a3a22); for (let k = 0; k < 60; k++) p.set(c + Math.cos(k * 0.105) * (c - 3), c + Math.sin(k * 0.105) * (c - 3), 0x9aa2aa); p.disc(c, c, 1.5, 0x2a1a10); },
};
