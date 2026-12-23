import { Pix, Rnd, hash, mix, shade } from './pix';
import { villaPainters } from './villaProps';

type Painter = (p: Pix, w: number, h: number, r: Rnd) => void;

function crate(p: Pix, w: number, h: number, r: Rnd, base = 0x9a7448, cross = true): void {
  p.slab(0, 0, w, h, base, 0.1, r.int(1, 99));
  for (let y = 5; y < h - 3; y += 5) { p.rect(2, y, w - 4, 1, shade(base, 0.5)); p.rect(2, y + 1, w - 4, 1, shade(base, 1.18)); }
  for (let i = 0; i < w * h * 0.03; i++) { const x = r.int(3, w - 8), y = r.int(3, h - 4); p.rect(x, y, r.int(2, 5), 1, shade(base, 0.72)); }
  const t = 4;
  p.slab(1, 1, w - 2, t, shade(base, 1.12), 0.06); p.slab(1, h - t - 1, w - 2, t, shade(base, 0.95), 0.06); p.slab(1, 1, t, h - 2, shade(base, 1.12), 0.06); p.slab(w - t - 1, 1, t, h - 2, shade(base, 0.95), 0.06);
  if (cross) for (let k = -1; k <= 2; k++) p.line(t + 1 + k, t + 1, w - t - 2 + k, h - t - 2, k === -1 ? shade(base, 0.45) : k === 2 ? shade(base, 0.5) : shade(base, 1.2));
  for (const [x, y] of [[1, 1], [w - 5, 1], [1, h - 5], [w - 5, h - 5]]) { p.rect(x, y, 4, 4, 0x6d7684); p.rect(x, y, 4, 1, 0xaab4c2); p.set(x + 1, y + 1, 0x22262e); }
}
function box(p: Pix, x: number, y: number, w: number, h: number, r: Rnd): void {
  const c = r.pick([0xa98455, 0x98744a, 0xb59263, 0x8a6a45]);
  p.slab(x, y, w, h, c, 0.06, r.int(1, 99));
  if (w > h) p.rect(x + 1, y + (h >> 1), w - 2, 2, shade(c, 1.3)); else p.rect(x + (w >> 1), y + 1, 2, h - 2, shade(c, 1.3));
  if (r.next() < 0.5 && w > 8 && h > 8) { p.rect(x + 2, y + 2, 4, 3, 0xd8d2c2); p.rect(x + 3, y + 3, 2, 1, 0x40404a); }
}
function container(p: Pix, w: number, h: number, r: Rnd, c: number): void {
  p.slab(0, 0, w, h, c, 0.05);
  const v = h > w, L = v ? h : w, S = v ? w : h;
  for (let i = 4; i < L - 4; i++) {
    const k = i % 6, f = k === 0 ? 0.55 : k === 1 ? 0.75 : k === 3 ? 1.28 : k === 4 ? 1.12 : 1;
    for (let j = 4; j < S - 4; j++) { const x = v ? j : i, y = v ? i : j, n = hash(x, y, 5) * 0.12; p.set(x, y, shade(c, f * (0.94 + n))); }
  }
  p.frame(2, 2, w - 4, h - 4, shade(c, 1.35)); p.frame(3, 3, w - 6, h - 6, shade(c, 0.5));
  for (let i = 0; i < L * 0.16; i++) { const a = r.int(4, L - 10), b = r.int(4, S - 6), n = r.int(2, 7); for (let q = 0; q < n; q++) p.set(v ? b + (q >> 2) : a + q, v ? a + q : b + (q >> 2), r.next() < 0.5 ? 0x7c4526 : 0x54301f, 0.75); }
  for (const [x, y] of [[0, 0], [w - 6, 0], [0, h - 6], [w - 6, h - 6]]) { p.slab(x, y, 6, 6, shade(c, 0.8)); p.rect(x + 2, y + 2, 2, 2, 0x0c0c10); }
  // 흰색 일련번호 표식
  const n = 7; for (let q = 0; q < n; q++) { const a = L * 0.62 + q * 5; if (hash(q, 3, 1) < 0.8) { const x = v ? S / 2 - 2 : a, y = v ? a : S / 2 - 3; p.rect(x, y, v ? 5 : 3, v ? 3 : 5, 0xd9dde0, 0.65); p.rect(x + 1, y + 1, 1, v ? 1 : 3, shade(c, 0.7)); } }
}
function drum(p: Pix, w: number, h: number, c: number): void {
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 0.5;
  p.disc(cx, cy, R, 0x0a0b0e); p.blob(cx, cy, R - 1, R - 1, c, 0.3);
  p.disc(cx, cy, R - 3, shade(c, 0.55)); p.blob(cx, cy, R - 4, R - 4, shade(c, 0.95), 0.25);
  p.disc(cx + 3, cy - 2, 1.6, 0x15161a); p.set(cx - 3, cy + 2, shade(c, 1.7)); p.set(cx - 4, cy + 1, shade(c, 1.7));
}
function shelf(p: Pix, w: number, h: number, r: Rnd): void {
  p.rect(0, 0, w, h, 0x15171c); p.frame(0, 0, w, h, 0x0a0b0d);
  for (let x = 2; x < w - 4;) {
    const bw = Math.min(r.int(5, 14), w - 3 - x), bh = r.int(h - 9, h - 5), y = r.int(2, Math.max(2, h - bh - 2));
    if (bw < 4) break;
    const k = r.next();
    if (k < 0.55) box(p, x, y, bw, bh, r);
    else if (k < 0.75) { const c = r.pick([0x3f6f8a, 0x8a4a3a, 0x4d7a4a, 0xb08a2e]); p.slab(x, y, bw, bh, c); p.rect(x + 1, y + (bh >> 1), bw - 2, 1, shade(c, 0.5)); }
    else if (k < 0.9) for (let q = 0; q < bw - 2; q += 5) drumlet(p, x + q + 2.5, y + bh / 2, r.pick([0xc2c6cc, 0x6e8c5a, 0xb0563a]));
    x += bw + r.int(1, 3);
  }
  p.rect(0, 0, w, 2, 0xb0622c); p.rect(0, h - 2, w, 2, 0x8a4a22); p.rect(0, 0, w, 1, 0xe08a48);
  for (let x = 0; x < w; x += Math.floor(w / Math.max(2, Math.round(w / 40)))) { p.rect(x, 0, 2, h, 0x3a5a86); p.rect(x, 0, 1, h, 0x6a90c4); }
}
function drumlet(p: Pix, x: number, y: number, c: number): void { p.disc(x, y, 2.6, shade(c, 0.4)); p.disc(x, y, 1.8, c); p.set(x - 1, y - 1, shade(c, 1.5)); }
function screen(p: Pix, x: number, y: number, w: number, h: number, c: number): void { p.slab(x, y, w, h, 0x23262d); p.rect(x + 2, y + 2, w - 4, h - 4, shade(c, 0.45)); for (let i = 0; i < h - 4; i += 2) p.rect(x + 2, y + 2 + i, Math.max(1, (w - 4) * (0.4 + hash(i, x, 4) * 0.6)), 1, c); }
function paper(p: Pix, x: number, y: number, r: Rnd): void {
  const c = r.pick([0xb9b5a8, 0xa5a297, 0xc4bfb0]), a = r.range(0, 3.1), u = Math.cos(a), v = Math.sin(a);
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const q = i * u + j * v, w = -i * v + j * u; if (Math.abs(q) <= 2.2 && Math.abs(w) <= 2.9) p.set(x + 2 + i, y + 3 + j, w > 2 ? shade(c, 0.7) : Math.abs(w) < 1.8 && Math.abs(Math.round(w * 1.2)) % 2 === 1 && Math.abs(q) < 1.6 ? shade(c, 0.72) : c); }
}
function desk(p: Pix, w: number, h: number, r: Rnd, c = 0x7a5638): void {
  p.slab(0, 0, w, h, c); for (let y = 4; y < h - 2; y += 4) for (let x = 2; x < w - 3; x += r.int(5, 12)) p.rect(x, y, r.int(3, 8), 1, shade(c, 0.85));
}
function server(p: Pix, x: number, y: number, w: number, h: number, r: Rnd, v: boolean): void {
  p.slab(x, y, w, h, 0x2b3038);
  const L = v ? h : w;
  for (let i = 3; i < L - 4; i += 4) for (let j = 3; j < (v ? w : h) - 3; j += 2) { const px = v ? x + j : x + i, py = v ? y + i : y + j; p.set(px, py, r.next() < 0.22 ? r.pick([0x57ff9a, 0x57ff9a, 0xffb23c, 0xff4a4a, 0x5ab8ff]) : 0x14171c); p.set(px + (v ? 0 : 1), py + (v ? 1 : 0), 0x414956); }
}

export const painters: Record<string, Painter> = {
  ...villaPainters,
  containerRed: (p, w, h, r) => container(p, w, h, r, 0x9c3f34),
  containerBlue: (p, w, h, r) => container(p, w, h, r, 0x35628c),
  containerGreenV: (p, w, h, r) => container(p, w, h, r, 0x3f7058),
  containerOrangeV: (p, w, h, r) => container(p, w, h, r, 0xb06a2c),
  containerYellow: (p, w, h, r) => container(p, w, h, r, 0xa8903a),
  truck: (p, w, h, r) => {
    const cab = 34;
    p.rect(6, 0, 14, 3, 0x101114); p.rect(6, h - 3, 14, 3, 0x101114); p.rect(26, 0, 14, 3, 0x101114); p.rect(26, h - 3, 14, 3, 0x101114); p.rect(w - 28, 0, 14, 3, 0x101114); p.rect(w - 28, h - 3, 14, 3, 0x101114);
    p.slab(1, 2, w - cab - 3, h - 4, 0x5b6247, 0.09);
    for (let x = 10; x < w - cab - 6; x += 15) { p.rect(x, 3, 2, h - 6, 0x3c4230); p.rect(x + 2, 3, 2, h - 6, 0x7d8563); }
    for (let i = 0; i < 26; i++) p.rect(r.int(4, w - cab - 14), r.int(5, h - 8), r.int(3, 9), 1, r.next() < 0.5 ? 0x474d38 : 0x757c5a);
    p.slab(w - cab, 3, cab - 1, h - 6, 0x6c7450, 0.05);
    p.slab(w - cab + 3, 7, 13, h - 14, 0x59603f); p.rect(w - 18, 7, 6, h - 14, 0x1c2a36); p.rect(w - 17, 8, 2, h - 16, 0x5d86a0); p.line(w - 16, 14, w - 13, 24, 0xbcd8e6);
    p.rect(w - 9, 6, 6, h - 12, 0x7d865d); for (let y = 10; y < h - 10; y += 4) p.rect(w - 8, y, 5, 2, 0x3f4630);
    p.rect(w - 3, 6, 2, 6, 0xffe9a8); p.rect(w - 3, h - 12, 2, 6, 0xffe9a8); p.rect(w - 21, 1, 3, 3, 0x2a2d30); p.rect(w - 21, h - 4, 3, 3, 0x2a2d30);
    p.disc(w * 0.3, h / 2, 6, 0xc9c6b0, 0.5); p.disc(w * 0.3, h / 2, 4, 0x5b6247);
  },
  crateBig: (p, w, h, r) => crate(p, w, h, r),
  crate: (p, w, h, r) => crate(p, w, h, r, r.pick([0x8c6a44, 0x7c6a4a, 0x6d7552]), true),
  barrier: (p, w, h) => { p.slab(0, 0, w, h, 0x9b9a94, 0.1); p.rect(2, h >> 1, w - 4, 1, 0xd2d0c6); for (let x = 4; x < w - 8; x += 12) for (let k = 0; k < 5; k++) p.rect(x + k, 2 + ((k * (h - 4)) / 5 | 0), 3, 2, 0xc9a02c); for (let i = 0; i < 9; i++) p.set(3 + ((i * 17) % (w - 6)), 2 + (i % (h - 4)), 0x5a5954); },
  forklift: (p, w, h) => {
    p.rect(w - 16, 6, 15, 3, 0x9aa0aa); p.rect(w - 16, h - 9, 15, 3, 0x9aa0aa); p.rect(w - 16, 8, 15, 1, 0x4a4e56); p.rect(w - 16, h - 7, 15, 1, 0x4a4e56);
    p.rect(5, 1, 9, 4, 0x101114); p.rect(5, h - 5, 9, 4, 0x101114); p.rect(22, 1, 8, 4, 0x101114); p.rect(22, h - 5, 8, 4, 0x101114);
    p.slab(1, 3, w - 17, h - 6, 0xd19a28, 0.06); p.slab(4, 6, 10, h - 12, 0x3a3c40); p.slab(15, 7, 11, h - 14, 0x23252a); p.rect(17, 9, 6, h - 18, 0x4a4438);
    p.frame(14, 5, 15, h - 10, 0x5d4510); p.line(14, 5, 28, h - 6, 0x8f6c18); p.rect(w - 18, 3, 3, h - 6, 0x2c2e33); p.disc(26, h / 2, 2.4, 0x14151a);
    for (let k = 0; k < 4; k++) p.rect(2, 5 + k * 6, 2, 3, 0x1a1a1c);
  },
  drumRed: (p, w, h) => drum(p, w, h, 0xa8402e),
  drumBlue: (p, w, h) => drum(p, w, h, 0x3a6d92),
  pallet: (p, w, h, r) => { for (let x = 1; x < w - 5; x += 7) p.slab(x, 1, 5, h - 2, shade(0x9c7a4c, r.range(0.8, 1.15)), 0.1, x + 1); p.rect(0, 3, w, 2, 0x4e3a22); p.rect(0, h - 5, w, 2, 0x4e3a22); p.rect(0, h >> 1, w, 2, 0x4e3a22); for (let x = 3; x < w - 4; x += 7) { p.set(x, 4, 0xc8ccd2); p.set(x, h - 4, 0xc8ccd2); } if (w > 28) box(p, 6, 5, 16, 13, r); },
  tires: (p, w, h) => { const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 1; for (const [ox, oy, k] of [[1.5, 1.5, 0.8], [0, 0, 1]]) { p.disc(cx + ox, cy + oy, R, 0x08090b); p.blob(cx + ox, cy + oy, R - 1, R - 1, shade(0x34363c, k), 0.4); p.disc(cx + ox, cy + oy, R * 0.5, 0x08090b); } for (let a = 0; a < 16; a++) p.set(cx + Math.cos(a * 0.39) * (R - 1.5), cy + Math.sin(a * 0.39) * (R - 1.5), 0x5a5e66); p.disc(cx, cy, R * 0.3, 0x5c584e); },
  scrap: (p, w, h, r) => { for (let i = 0; i < 42; i++) { const x = r.int(5, w - 6), y = r.int(5, h - 6), a = r.range(0, 6.28), L = r.int(4, 13), c = r.pick([0x7c5236, 0x6b7078, 0x54483c, 0x8a6a44, 0x4d5a62, 0x94402e]); p.bar(x, y, Math.max(2, Math.min(w - 3, x + Math.cos(a) * L)), Math.max(2, Math.min(h - 3, y + Math.sin(a) * L)), r.range(0.8, 2.2), c); } p.outline(); },
  cableReel: (p, w) => { const c = w / 2, R = c - 1; p.disc(c, c, R, 0x2a1d10); p.blob(c, c, R - 1, R - 1, 0x9a744a, 0.2); for (let k = 0; k < 8; k++) p.line(c, c, c + Math.cos(k * 0.785) * (R - 2), c + Math.sin(k * 0.785) * (R - 2), 0x5a4024); p.disc(c, c, R * 0.42, 0x1a1a1e); p.disc(c, c, R * 0.3, 0x8c6c44); p.disc(c, c, 2, 0x0c0c0e); },
  boothBarrier: (p, w, h) => { p.slab(0, 1, w, h - 2, 0xd8d4cc); for (let x = 3; x < w - 3; x += 10) p.rect(x, 2, 5, h - 4, 0xb8322a); p.slab(0, 0, 6, h, 0x4a4e56); p.slab(w - 6, 0, 6, h, 0x4a4e56); },
  sandbag: (p, w, _h, r) => { for (let k = 0; k < 2; k++) for (let x = 0; x < w - 8; x += 9) p.blob(x + 6 + k * 3, 4 + k * 7, 6, 4.4, shade(0x9a8a62, r.range(0.85, 1.1)), 0.35, x + 2); for (let x = 5; x < w - 4; x += 9) p.rect(x, 5, 1, 6, 0x5e5338); p.outline(); },
  dumpster: (p, w, h, r) => { p.slab(0, 0, w, h, 0x3f6a52, 0.08); p.slab(2, 2, (w >> 1) - 3, h - 4, 0x4a7a60); p.slab((w >> 1) + 1, 2, (w >> 1) - 3, h - 4, 0x2d4c3c); for (let i = 0; i < 12; i++) p.rect(r.int(w / 2 + 3, w - 8), r.int(5, h - 7), r.int(2, 5), r.int(1, 3), r.pick([0xc9c4b4, 0x7a5a3c, 0x2a2c30, 0x9a4a38])); p.rect(4, 0, 6, 1, 0x86b89c); },
  trash: (p, w, h) => { p.blob(w * 0.4, h * 0.45, w * 0.36, h * 0.36, 0x34363e, 0.5); p.blob(w * 0.65, h * 0.65, w * 0.3, h * 0.28, 0x2a2c33, 0.5); p.line(5, 4, 9, 9, 0x6e7280); p.outline(); },
  acUnit: (p, w, h) => { p.slab(0, 0, w, h, 0xa9aeb4, 0.04); const cy = h / 2; for (const cx of [w * 0.28, w * 0.7]) { p.disc(cx, cy, h * 0.36, 0x1a1c20); for (let k = 0; k < 5; k++) p.bar(cx, cy, cx + Math.cos(k * 1.257) * h * 0.28, cy + Math.sin(k * 1.257) * h * 0.28, 1.2, 0x6a7078); p.disc(cx, cy, 2, 0xc2c6cc); } },
  pipes: (p, w, h, r) => { for (let y = 1; y < h - 5; y += 6) { p.rect(0, y, w, 5, 0x5c4a3c); p.rect(0, y + 1, w, 1, 0xb08a6a); p.rect(0, y + 4, w, 1, 0x2a2018); for (let x = r.int(4, 14); x < w - 5; x += r.int(18, 30)) { p.rect(x, y - 1, 4, 7, 0x7d8690); p.rect(x, y - 1, 4, 1, 0xb8c0ca); } } p.outline(); },
  shelf, shelfSmall: shelf,
  boxes: (p, w, h, r) => { box(p, 0, 1, Math.floor(w * 0.55), h - 2, r); box(p, Math.floor(w * 0.52), 0, Math.floor(w * 0.46), Math.floor(h * 0.58), r); box(p, Math.floor(w * 0.56), Math.floor(h * 0.5), Math.floor(w * 0.38), Math.floor(h * 0.48), r); },
  palletJack: (p, w, h) => { p.rect(12, 2, w - 14, 4, 0xb8402e); p.rect(12, h - 6, w - 14, 4, 0xb8402e); p.rect(12, 2, w - 14, 1, 0xe87860); p.rect(12, h - 6, w - 14, 1, 0xe87860); p.slab(6, 1, 9, h - 2, 0x8a2e22); p.bar(1, h / 2, 8, h / 2, 1.4, 0x9aa0aa); p.rect(0, h / 2 - 4, 2, 8, 0x24262a); p.outline(); },
  locker: (p, w, h) => { const n = Math.round(w / 11); for (let k = 0; k < n; k++) { const x = Math.floor((k * w) / n), c = [0x5d7a86, 0x567078, 0x64828e, 0x4e6872][k % 4]; p.slab(x, 0, Math.floor(w / n), h, c); p.rect(x + 3, 4, 4, 1, shade(c, 0.4)); p.rect(x + 3, 6, 4, 1, shade(c, 0.4)); p.set(x + 7, h - 5, 0xe8d27a); } },
  vending: (p, w, h) => { p.slab(0, 0, w, h, 0xb03a34); p.rect(3, h - 6, w - 9, 4, 0x9fe6ff); p.rect(3, h - 4, w - 9, 1, 0xffffff); p.rect(w - 5, h - 6, 3, 4, 0x24262c); p.rect(3, 3, w - 6, 2, 0xe0675e); },
  bench: (p, w, h) => { for (let k = 0; k < 3; k++) p.slab(0, Math.floor((k * h) / 3), w, Math.ceil(h / 3), shade(0x8a6438, 1 - k * 0.08)); p.rect(4, 0, 2, h, 0x3a3d44); p.rect(w - 6, 0, 2, h, 0x3a3d44); },
  trolley: (p, w, h, r) => { p.slab(0, 0, w, h, 0x7d8894, 0.04); p.frame(2, 2, w - 4, h - 4, 0x4a525c); p.rect(5, 4, 5, 5, 0xc8443a); p.rect(12, 5, 7, 4, 0xd8dce0); p.rect(20, 4, 4, 6, r.pick([0x4a90c0, 0xe0b040])); p.rect(0, 3, 2, h - 6, 0xb8c2cc); },
  extinguisher: (p, w, h) => { p.disc(w / 2, h / 2, w / 2 - 1, 0x3a0c0a); p.blob(w / 2, h / 2, w / 2 - 2, h / 2 - 2, 0xd03a2e, 0.5); p.rect(w / 2 - 1, h / 2 - 1, 3, 2, 0x16171a); },
  desk: (p, w, h, r) => { desk(p, w, h, r); screen(p, Math.floor(w * 0.36), 2, 17, 8, 0x7ad0ff); p.slab(Math.floor(w * 0.38), 12, 14, 6, 0x30333a); for (let x = 0; x < 5; x++) p.rect(Math.floor(w * 0.38) + 2 + x * 2, 14, 1, 2, 0x8a909c); paper(p, 4, 6, r); paper(p, 7, 12, r); p.disc(w - 8, 8, 2.6, 0xe8e2d2); p.disc(w - 8, 8, 1.5, 0x3a2214); p.rect(w - 12, 14, 7, 5, 0x9a3a32); p.rect(w - 11, 15, 5, 1, 0xd8d0c0); },
  cabinet: (p, w, h) => { const n = Math.max(2, Math.round(w / 13)); for (let k = 0; k < n; k++) { p.slab(Math.floor((k * w) / n), 0, Math.floor(w / n), h, 0x7a7f78); p.rect(Math.floor((k * w) / n) + 4, h - 5, 5, 2, 0xc8ccc4); } },
  bookshelf: (p, w, h, r) => { p.slab(0, 0, w, h, 0x5c3f28); for (let x = 2; x < w - 3; x += r.int(2, 4)) p.rect(x, 3, r.int(1, 3), h - 6, r.pick([0xa8483a, 0x3f6a8a, 0xb8a05a, 0x4a7a56, 0x8a5a7a, 0xcfc6b0])); },
  copier: (p, w, h) => { p.slab(0, 0, w, h, 0xb4b8b8, 0.03); p.slab(3, 3, w - 6, h * 0.5, 0x3a3e44); p.rect(5, 5, w - 12, 1, 0x7ad8b0); p.rect(4, h - 9, w - 8, 4, 0xe6e4dc); p.rect(w - 6, 5, 2, 2, 0x5aff8a); },
  plant: (p, w, h, r) => { p.disc(w / 2, h / 2, w * 0.3, 0x6a4028); for (let k = 0; k < 15; k++) { const a = k * 0.83 + r.range(-0.2, 0.2), L = w * r.range(0.3, 0.48); p.bar(w / 2, h / 2, w / 2 + Math.cos(a) * L, h / 2 + Math.sin(a) * L, 1.5, r.pick([0x4f8a4a, 0x6aa858, 0x3a6e40])); } p.outline(); },
  stall: (p, w, h) => { p.rect(0, 0, w, h, 0x7c93a0); p.rect(0, 0, 1, h, 0xc2d6e0); p.rect(w - 1, 0, 1, h, 0x3a4850); p.rect(0, h - 2, w, 2, 0x26323a); },
  toiletBowl: (p, w, h) => { p.slab(2, 0, w - 4, 6, 0xd8dcda, 0.03); p.disc(w / 2, h * 0.6, w * 0.38, 0x5a6268); p.disc(w / 2, h * 0.6, w * 0.33, 0xe2e6e4); p.disc(w / 2, h * 0.62, w * 0.2, 0x5f8ea0); },
  sink: (p, w, h) => { p.slab(0, 0, w, h, 0xc2c8c8, 0.04); for (let x = 11; x < w; x += 22) { p.oval(x, h / 2, 7, h * 0.33, 0x6a747a); p.oval(x, h / 2, 5.5, h * 0.25, 0xe4e9e9); p.set(x, h / 2, 0x20242a); p.rect(x - 1, h - 5, 2, 4, 0x8c949c); } },
  sofa: (p, w, h) => { p.slab(0, 0, w, h, 0x7a3f38, 0.06); p.slab(8, 5, w - 9, (h >> 1) - 6, 0x96524a); p.slab(8, (h >> 1) + 1, w - 9, (h >> 1) - 6, 0x8e4c44); p.rect(12, 12, 5, 2, 0x5a2a26); p.rect(10, h - 18, 7, 6, 0xc0a868); },
  tvStand: (p, w, h) => { p.slab(0, 0, w, h, 0x4a3626); p.slab(6, 5, 7, h - 10, 0x1a1c22); p.rect(6, 7, 2, h - 14, 0x9fd0ff); p.rect(14, 8, 4, 8, 0x2a2c33); p.set(15, 10, 0xff5040); },
  coffeeTable: (p, w, h, r) => { p.slab(1, 1, w - 2, h - 2, 0x6a4a30); paper(p, 5, 6, r); paper(p, 13, 9, r); p.disc(w - 9, 8, 2, 0xc8c4b8); p.disc(w - 13, 15, 1.6, 0x7a9a50); p.rect(8, h - 8, 5, 3, 0xe0b040); },
  fridge: (p, w, h) => { p.slab(0, 0, w, h, 0xc4cccc, 0.03); p.rect(2, 4, w - 4, 1, 0x7a8686); p.rect(4, 7, 2, 8, 0x6a7474); p.rect(12, 10, 4, 3, 0xe0b848); p.rect(10, 15, 3, 3, 0x4a90b8); },
  bunk: (p, w, h) => { p.slab(0, 0, w, h, 0x4a4e58); p.slab(2, 3, w - 4, h - 6, 0x5f7a5a, 0.08); p.slab(w - 15, 5, 12, h - 10, 0xd8d6cc, 0.05); p.line(12, 5, 18, h - 7, 0x4a6248); p.line(24, 6, 21, h - 6, 0x7a9672); },
  ladder: (p, w, h) => { p.rect(2, 0, 3, h, 0xc09a38); p.rect(w - 5, 0, 3, h, 0xc09a38); p.rect(2, 0, 1, h, 0xf0cc68); for (let y = 4; y < h - 3; y += 7) { p.rect(4, y, w - 8, 3, 0xa07e2a); p.rect(4, y, w - 8, 1, 0xe8c460); } p.outline(); },
  deskMonitor: (p, w, h, r) => { desk(p, w, h, r, 0x5a5048); screen(p, 4, 2, 15, 9, 0x59ffd0); screen(p, 20, 2, 15, 9, 0x59ffd0); screen(p, 36, 2, 15, 9, 0x9affc0); p.slab(16, 13, 18, 6, 0x30333a); p.disc(42, 16, 2.4, 0xc0402e); paper(p, 5, 13, r); },
  weaponRack: (p, w, h) => { p.slab(0, 0, w, h, 0x3a332a); for (let x = 5; x < w - 5; x += 7) { p.rect(x, 2, 2, h - 4, 0x16181c); p.rect(x, 3, 1, 5, 0x6a7078); p.rect(x, h - 6, 3, 3, 0x7a4c28); } },
  tableSmall: (p, w, h, r) => { p.blob(w / 2, h / 2, w / 2 - 1, h / 2 - 1, 0x74583c, 0.12); for (let k = 0; k < 5; k++) p.rect(r.int(6, w - 11), r.int(6, h - 11), 4, 5, r.pick([0xe6e2d8, 0xd85a4a, 0xe6e2d8])); p.disc(w * 0.7, h * 0.35, 2, 0x9ac0d0); p.outline(); },
  valve: (p, w, h) => { const c = w / 2; p.rect(0, h / 2 - 3, w, 6, 0x5a6470); p.rect(0, h / 2 - 3, w, 1, 0x98a4b2); p.disc(c, c, w * 0.42, 0x5a1a14); p.disc(c, c, w * 0.34, 0xb8402e); p.disc(c, c, w * 0.22, 0x5a6470); p.rect(c - 1, 2, 2, w - 4, 0xb8402e); p.rect(2, c - 1, w - 4, 2, 0xb8402e); },
  serverRack: (p, w, h, r) => { const n = Math.round(h / 25); for (let k = 0; k < n; k++) server(p, 0, Math.floor((k * h) / n), w, Math.floor(h / n), r, true); },
  serverRackH: (p, w, h, r) => { server(p, 0, 0, w >> 1, h, r, false); server(p, w >> 1, 0, w >> 1, h, r, false); },
  radioDesk: (p, w, h, r) => { desk(p, w, h, r, 0x4c5248); p.slab(3, 2, 20, 11, 0x3a4236); p.rect(5, 4, 9, 4, 0xffb848); p.disc(18, 7, 2.4, 0x14161a); p.set(18, 6, 0xe0e4e0); p.slab(25, 2, 13, 11, 0x2b2f35); for (let x = 27; x < 36; x += 2) p.rect(x, 4, 1, 6, 0x6affb0); p.bar(42, 5, 50, 14, 1.4, 0x22242a); p.disc(42, 6, 3, 0x16181c); p.disc(50, 15, 3, 0x16181c); paper(p, 8, 15, r); },
  bomb: (p, w, h) => {
    p.slab(0, 2, w, h - 4, 0x3a3f46, 0.05); p.slab(3, 5, 11, h - 10, 0xb04a30); p.slab(15, 5, 11, h - 10, 0xb04a30); p.rect(3, 9, 23, 2, 0x20222a); p.rect(3, h - 11, 23, 2, 0x20222a);
    p.slab(28, 4, 9, 10, 0x15171b); p.rect(29, 6, 7, 4, 0x5a0a0a); p.rect(30, 7, 2, 2, 0xff4a3a); p.rect(33, 7, 2, 2, 0xff4a3a);
    p.line(12, 5, 30, 15, 0xe0c040); p.line(22, 6, 31, 17, 0x4aa0e0); p.line(8, h - 6, 32, 15, 0xe05a4a); p.rect(29, 15, 6, 3, 0x7ad070);
  },
  antennaCase: (p, w, h) => { p.slab(0, 0, w, h, 0x4a5238); p.rect(3, 3, w - 6, 1, 0x7a8660); p.rect(5, h - 6, 5, 3, 0xb0b8a0); p.rect(w - 11, h - 6, 5, 3, 0xb0b8a0); p.bar(4, 8, w - 5, 14, 1, 0xc0c6cc); },
  generator: (p, w, h) => {
    p.slab(0, 0, w, h, 0x8c6a2a, 0.06); p.slab(4, 4, Math.floor(w * 0.45), h - 8, 0x3a3d42); for (let x = 8; x < w * 0.45; x += 4) { p.rect(x, 7, 2, h - 14, 0x16181b); p.rect(x + 2, 7, 1, h - 14, 0x6a7078); }
    const x = Math.floor(w * 0.56); p.slab(x, 4, w - x - 4, h - 8, 0xb08a38); p.disc(x + 9, h / 2, 6, 0x2a2c30); p.disc(x + 9, h / 2, 4, 0x6c7278); p.disc(x + 9, h / 2, 1.5, 0x101114); p.rect(w - 11, 7, 5, 3, 0x7aff9a); p.rect(w - 11, 12, 5, 2, 0xe04a3a);
    for (let k = 0; k < 4; k++) p.rect(w - 12 + k * 2, h - 9, 1, 4, 0x1a1a1c);
  },
  fuelTank: (p, w, h) => { for (let y = 0; y < h; y++) { const v = (y + 0.5) / h, f = 0.55 + Math.sin(v * Math.PI) * 0.75; for (let x = 0; x < w; x++) p.set(x, y, shade(0x8c949a, f * (0.96 + hash(x, y, 8) * 0.08))); } p.rect(8, 0, 2, h, 0x3a3e44); p.rect(w - 10, 0, 2, h, 0x3a3e44); p.disc(w / 2, h / 2, 5, 0x4a4e54); p.disc(w / 2, h / 2, 3, 0xb8c0c6); p.rect(12, 4, 9, 6, 0xd8a828); p.rect(15, 5, 2, 4, 0x1a1a1a); p.frame(0, 0, w, h, 0x0c0d10); },
  toolbench: (p, w, h, r) => { desk(p, w, h, r, 0x5e4a34); p.bar(5, 6, 15, 12, 1.2, 0xb8c0c8); p.bar(6, 20, 16, 17, 1.5, 0xb8402e); p.rect(5, 28, 9, 7, 0x3a5a7a); p.rect(6, 29, 7, 2, 0x86b0d0); p.disc(14, 42, 3, 0x5a6068); p.disc(14, 42, 1.4, 0x14161a); },
  fishCrates: (p, w, h, r) => { for (let k = 0; k < 2; k++) { const x = Math.floor((k * w) / 2); p.slab(x, 0, w >> 1, h, [0x3f7a8c, 0x4a8a6a][k]); p.rect(x + 3, 3, (w >> 1) - 6, h - 6, 0x1c2a30); for (let q = 0; q < 6; q++) { const fx = x + r.int(5, (w >> 1) - 8), fy = r.int(5, h - 7); p.bar(fx, fy, fx + 4, fy + r.int(-1, 1), 1.2, 0xaebcc4); } } },
  ropeCoil: (p, w, h) => { const c = w / 2; for (let R = c - 1; R > 3; R -= 2.4) { p.disc(c, h / 2, R, 0x4a3a22); p.disc(c, h / 2, R - 0.8, 0xb89a62); p.disc(c, h / 2, R - 1.8, 0x5a4628); } p.disc(c, h / 2, 2.6, 0x1c1812); },
  netPile: (p, w, h, r) => { p.blob(w * 0.45, h * 0.5, w * 0.42, h * 0.42, 0x3f5a4a, 0.3); for (let k = -h; k < w; k += 5) for (let q = 0; q < h; q++) { if (p.has(k + q, q)) p.set(k + q, q, 0x86a68c); if (p.has(k + h - q, q)) p.set(k + h - q, q, 0x24382c); } for (let k = 0; k < 6; k++) p.disc(r.int(6, w - 8), r.int(5, h - 6), 2, 0xd0703a); p.outline(); },
  bollard: (p, w, h) => { p.disc(w / 2, h / 2, w / 2 - 0.5, 0x0c0d10); p.blob(w / 2, h / 2, w / 2 - 1.5, h / 2 - 1.5, 0x5a6068, 0.5); p.disc(w / 2, h / 2, 2.2, 0xc8a030); },
};

/** 흩뿌리는 작은 장식. 이동을 막지 않는다. */
export function clutter(kind: string, r: Rnd): Pix {
  const p = new Pix(28, 28);
  switch (kind) {
    case 'paper': for (let k = 0; k < r.int(1, 4); k++) paper(p, r.int(3, 18), r.int(3, 18), r); break;
    case 'weed': { const c = r.pick([0x6f9a48, 0x5a8a5a, 0x86a050]); for (let k = 0; k < r.int(6, 13); k++) { const a = r.range(0, 6.28), L = r.range(3, 9); p.bar(14, 14, 14 + Math.cos(a) * L, 14 + Math.sin(a) * L, 0.9, shade(c, r.range(0.7, 1.25))); } p.set(14, 14, 0xd8d070); break; }
    case 'stone': for (let k = 0; k < r.int(1, 5); k++) p.blob(r.int(6, 22), r.int(6, 22), r.range(1.5, 4), r.range(1.3, 3.2), r.pick([0x86827a, 0x9a9488, 0x6d6a66]), 0.5); p.outline(0x15161a, 0.7); break;
    case 'plankbit': for (let k = 0; k < r.int(1, 3); k++) { const a = r.range(0, 3.1), L = r.range(5, 11); p.bar(14 - Math.cos(a) * L, 14 - Math.sin(a) * L + k * 3, 14 + Math.cos(a) * L, 14 + Math.sin(a) * L, 1.6, r.pick([0x8a6840, 0x70543a])); } p.outline(0x15120e, 0.8); break;
    case 'cable': { let x = 2, y = r.int(8, 20), a = 0; for (let k = 0; k < 44; k++) { a += r.range(-0.5, 0.5); a *= 0.9; x += Math.cos(a); y += Math.sin(a); p.set(x, y, 0x17181c); p.set(x, y - 1, 0x43464e); if (x > 26) break; } break; }
    case 'grate': p.slab(4, 4, 20, 20, 0x3c4048); for (let y = 7; y < 21; y += 3) p.rect(7, y, 14, 2, 0x0a0b0d); break;
    case 'can': for (let k = 0; k < r.int(1, 3); k++) { const x = r.int(5, 20), y = r.int(5, 20), c = r.pick([0xb8402e, 0x4a90b8, 0xc8ccd0, 0x5a9a5a]); p.rect(x, y, 5, 3, c); p.rect(x, y, 5, 1, shade(c, 1.5)); p.rect(x + 4, y, 1, 3, 0xd0d4d8); } p.outline(0x101114, 0.7); break;
    case 'glass': for (let k = 0; k < 12; k++) p.set(r.int(3, 24), r.int(3, 24), r.pick([0xaee0e8, 0x7ab4c0, 0xe6ffff])); break;
    case 'tile': for (let k = 0; k < r.int(2, 5); k++) { const x = r.int(4, 20), y = r.int(4, 20); p.rect(x, y, r.int(2, 5), r.int(2, 4), 0x9aa09a); p.set(x, y, 0xd0d6d0); } break;
    case 'butt': for (let k = 0; k < r.int(2, 6); k++) { const x = r.int(4, 22), y = r.int(4, 22); p.rect(x, y, 2, 1, 0xd8d4c8); p.set(x + 2, y, 0xc87a3a); } break;
    case 'bulb': p.disc(14, 14, 3, 0x6a7078); break;
    case 'oil': for (let k = 0; k < 5; k++) p.oval(14 + r.range(-5, 5), 14 + r.range(-4, 4), r.range(3, 7), r.range(2, 5), 0x121318, 0.55); break;
    case 'puddle': for (let k = 0; k < 4; k++) p.oval(14 + r.range(-4, 4), 14 + r.range(-3, 3), r.range(5, 9), r.range(3, 6), 0x26364a, 0.8); for (let k = 0; k < 3; k++) p.rect(r.int(8, 18), r.int(10, 18), r.int(2, 5), 1, 0x7a9ab8, 0.7); break;
    case 'rust': for (let k = 0; k < 40; k++) p.set(14 + r.range(-9, 9) * r.next(), 14 + r.range(-9, 9) * r.next(), mix(0x7a4526, 0x40281c, r.next()), 0.6); break;
  }
  return p;
}
