import { Pix, shade } from './pix';
import type { GearId, GunId } from '../sim/types';

/** 장비 선택 화면과 상태판에 쓰는 무기와 장비 그림. 총구는 오른쪽을 본다. */
export const GUN_W = 92, GUN_H = 30, GEAR_ART = 42;
const S = 0x7a766e, K = 0x3c3a36, L = 0xb8b2a6, WOOD = 0x9a6238, OLIVE = 0x66704e;

/** 위쪽 모서리가 밝고 아래쪽이 어두운 부품 */
function part(p: Pix, x: number, y: number, w: number, h: number, c: number): void {
  p.rect(x, y, w, h, c); p.rect(x, y, w, 1, shade(c, 1.55)); if (h > 2) p.rect(x, y + h - 1, w, 1, shade(c, 0.6));
}
/** 아래로 비스듬히 내려가는 부품. 손잡이와 탄창에 쓴다. */
function lean(p: Pix, x: number, y: number, w: number, h: number, dx: number, c: number): void {
  for (let j = 0; j < h; j++) { const o = Math.round((j / h) * dx); p.rect(x + o, y + j, w, 1, shade(c, 1.08 - (j / h) * 0.3)); p.set(x + o, y + j, shade(c, 1.5)); p.set(x + o + w - 1, y + j, shade(c, 0.6)); }
}
function guard(p: Pix, x: number, y: number, w = 7): void { p.rect(x, y + 3, w, 1, K); p.set(x + w - 1, y + 2, K); p.set(x + w - 1, y + 1, K); p.rect(x + 3, y, 1, 3, L); }

const guns: Record<GunId, (p: Pix) => void> = {
  rifle: p => {
    part(p, 3, 9, 4, 11, K); part(p, 7, 10, 13, 6, S); lean(p, 7, 16, 9, 3, 2, K); part(p, 18, 11, 6, 3, K);
    part(p, 24, 8, 23, 8, S); p.rect(27, 11, 8, 2, K); p.rect(38, 10, 5, 1, L); p.rect(24, 8, 40, 1, L);
    part(p, 47, 9, 19, 6, K); for (let x = 49; x < 64; x += 4) p.rect(x, 11, 2, 2, shade(K, 0.55));
    part(p, 66, 11, 15, 2, L); part(p, 80, 10, 7, 4, K); p.rect(82, 11, 1, 2, 0x10141a); p.rect(84, 11, 1, 2, 0x10141a);
    lean(p, 25, 16, 6, 10, -4, K); guard(p, 31, 16);
    for (let j = 0; j < 12; j++) { const o = Math.round((j * j) / 34); p.rect(39 + o, 16 + j, 8, 1, shade(0xc08a3c, 1.15 - j * 0.04)); p.set(39 + o, 16 + j, 0xf0c878); if (j % 4 === 3) p.rect(40 + o, 16 + j, 6, 1, 0x7a5420); }
    part(p, 30, 3, 13, 5, K); p.rect(32, 4, 9, 3, 0x1c1812); p.rect(39, 4, 2, 3, 0xffa050); part(p, 62, 6, 3, 3, K);
  },
  smg: p => {
    p.rect(4, 8, 2, 12, L); p.rect(5, 8, 17, 2, L); p.rect(6, 17, 15, 1, S);
    part(p, 21, 7, 28, 9, S); p.rect(24, 10, 10, 2, K); p.rect(38, 9, 6, 2, L); part(p, 27, 4, 14, 3, K); p.rect(38, 4, 2, 3, 0xff6a50);
    part(p, 49, 7, 34, 8, K); for (let x = 53; x < 82; x += 6) p.rect(x, 8, 1, 6, shade(K, 0.55)); p.rect(49, 9, 34, 1, shade(K, 1.5)); part(p, 83, 9, 2, 4, L);
    lean(p, 24, 16, 7, 10, -3, K); guard(p, 31, 16); part(p, 39, 16, 7, 13, 0x8c8578); for (let y = 19; y < 28; y += 3) p.rect(40, y, 5, 1, 0x5c564c);
  },
  shotgun: p => {
    for (let j = 0; j < 10; j++) p.rect(3 + (j > 7 ? 1 : 0), 10 + j, 22 - j * 2, 1, shade(WOOD, 1.25 - j * 0.07)); p.rect(3, 10, 2, 10, 0x3a2418); p.line(6, 13, 19, 12, shade(WOOD, 0.75));
    lean(p, 22, 14, 7, 8, -5, WOOD); part(p, 25, 8, 19, 8, S); p.rect(31, 10, 9, 3, K); p.rect(31, 10, 9, 1, 0x1a2028); guard(p, 29, 16);
    part(p, 44, 8, 43, 3, L); part(p, 44, 12, 37, 3, S); part(p, 81, 7, 3, 9, K); p.rect(86, 8, 1, 3, 0x14181e); p.set(85, 6, 0xffd23a); p.set(85, 7, 0xffd23a);
    part(p, 50, 11, 19, 7, WOOD); for (let x = 52; x < 68; x += 3) p.rect(x, 12, 1, 5, shade(WOOD, 0.6));
    for (let k = 0; k < 4; k++) { part(p, 26 + k * 4, 17, 3, 5, 0xc84a38); p.rect(26 + k * 4, 21, 3, 1, 0xe8c060); }
  },
  dmr: p => {
    part(p, 2, 10, 4, 11, K); part(p, 6, 11, 18, 6, OLIVE); lean(p, 7, 17, 10, 3, 3, OLIVE); part(p, 10, 8, 9, 3, shade(OLIVE, 0.8));
    part(p, 22, 10, 22, 7, OLIVE); p.rect(27, 11, 9, 2, K); part(p, 44, 11, 17, 5, OLIVE); part(p, 61, 12, 24, 2, L); part(p, 84, 11, 6, 4, K); p.rect(86, 12, 1, 2, 0x10141a);
    lean(p, 23, 17, 6, 9, -4, K); guard(p, 29, 17); part(p, 37, 17, 8, 6, K);
    part(p, 25, 2, 25, 5, K); part(p, 21, 1, 6, 7, K); part(p, 48, 1, 8, 7, K); p.rect(54, 2, 2, 5, 0xffa050); p.rect(21, 2, 1, 5, 0x8a5a30); part(p, 35, 0, 4, 3, S); p.rect(29, 7, 3, 3, S); p.rect(43, 7, 3, 3, S);
    p.bar(57, 16, 53, 27, 0.9, L); p.bar(59, 16, 65, 27, 0.9, S);
  },
  pistol: p => {
    part(p, 18, 6, 32, 7, S); for (let x = 20; x < 28; x += 2) p.rect(x, 7, 1, 5, K); p.rect(35, 7, 8, 2, K); p.rect(20, 5, 2, 1, L); p.rect(46, 5, 2, 1, 0x86f0a4);
    part(p, 20, 13, 28, 3, K); lean(p, 20, 15, 10, 14, -4, K); for (let j = 18; j < 27; j += 2) p.rect(20, j, 6, 1, shade(K, 1.4)); guard(p, 30, 16, 8);
    part(p, 50, 5, 32, 9, K); p.rect(50, 7, 32, 1, shade(K, 1.6)); for (const x of [55, 76]) p.rect(x, 6, 1, 7, 0x161b22); part(p, 82, 8, 2, 3, L);
  },
  heavy: p => {
    part(p, 20, 4, 48, 10, 0xc0bcb4); for (let x = 23; x < 33; x += 2) p.rect(x, 5, 1, 8, 0x76726a); part(p, 38, 5, 11, 4, 0x524f49); p.rect(52, 10, 14, 1, 0x86827a); p.rect(22, 2, 3, 2, K); p.rect(63, 2, 3, 2, 0xff6a50);
    part(p, 68, 6, 5, 6, K); p.rect(72, 7, 1, 4, 0x10141a); part(p, 23, 14, 42, 4, 0x96918a); p.rect(50, 16, 14, 1, 0x5e5a54);
    lean(p, 22, 17, 13, 13, -4, WOOD); p.rect(24, 21, 6, 1, 0xd89a60); p.disc(28, 24, 1.5, 0xe8c878); guard(p, 35, 18, 9);
  },
};
const gears: Record<GearId, (p: Pix) => void> = {
  flash: p => { part(p, 13, 11, 16, 26, 0x98948a); p.rect(13, 16, 16, 4, 0xd0a850); for (const y of [23, 28]) for (const x of [16, 21, 26]) p.disc(x, y + 1, 1.6, 0x1e252e); part(p, 15, 5, 12, 6, K); p.bar(26, 5, 33, 12, 1.2, L); p.bar(33, 12, 33, 23, 1.2, L); for (let k = 0; k < 30; k++) p.set(10 + Math.cos(k * 0.21) * 4, 8 + Math.sin(k * 0.21) * 4, 0xffd23a); },
  smoke: p => { part(p, 12, 13, 17, 25, 0x5f7a52); p.rect(12, 18, 17, 3, 0xe8e4d2); p.rect(12, 32, 17, 2, 0xe8e4d2); part(p, 15, 8, 11, 5, K); p.bar(25, 8, 32, 14, 1.2, L); p.bar(32, 14, 32, 25, 1.2, L); for (const [x, y, r] of [[15, 5, 4], [9, 7, 3], [21, 3, 3.4], [28, 4, 2.6]]) p.blob(x, y, r, r, 0xc4ccd6, 0.4); },
  decoy: p => { part(p, 8, 14, 25, 21, 0xb8782e); part(p, 11, 18, 11, 11, 0x20262e); for (let y = 20; y < 28; y += 2) p.rect(12, y, 9, 1, 0x7a8694); p.disc(28, 20, 2.4, 0x5a1410); p.disc(28, 20, 1.6, 0xff5a44); p.rect(25, 26, 6, 2, K); p.rect(12, 5, 1, 9, L); p.disc(12, 5, 1.6, 0xff5a44); for (const r of [7, 11]) for (let k = -5; k <= 5; k++) p.set(28 + Math.cos(-0.9 + k * 0.1) * r, 17 + Math.sin(-0.9 + k * 0.1) * r, 0xffd98a); },
  medkit: p => { part(p, 5, 13, 31, 23, 0xdfe4ea); part(p, 14, 7, 13, 3, K); p.rect(14, 9, 2, 5, K); p.rect(25, 9, 2, 5, K); p.rect(18, 17, 5, 15, 0xd83a34); p.rect(13, 22, 15, 5, 0xd83a34); p.rect(18, 17, 5, 1, 0xff7a6a); p.rect(5, 34, 31, 2, 0x96a0ac); },
  plate: p => { for (let j = 0; j < 31; j++) { const i = j < 7 ? 7 - j : j > 25 ? j - 25 : 0; p.rect(7 + i, 5 + j, 27 - i * 2, 1, shade(0x86683e, 1.25 - j * 0.02)); } p.rect(14, 5, 13, 1, 0xdcc89c); p.rect(7, 13, 1, 16, 0xbca678); p.rect(12, 14, 17, 2, 0x54422a); p.rect(12, 21, 17, 2, 0x54422a); p.disc(24, 27, 2.2, 0x1a2028); p.disc(24, 27, 1.1, 0xd0a850); p.line(24, 27, 29, 31, 0x33291a); p.line(24, 27, 20, 32, 0x33291a); },
};
const cache = new Map<string, string>();
function bake(key: string, w: number, h: number, f: (p: Pix) => void): string { let u = cache.get(key); if (!u) { const p = new Pix(w, h); f(p); p.outline(0x07090d); u = p.canvas().toDataURL(); cache.set(key, u); } return u; }
export function gunArt(id: GunId): string { return bake('g' + id, GUN_W, GUN_H, guns[id]); }
export function gearArt(id: GearId): string { return bake('e' + id, 42, 42, gears[id]); }
