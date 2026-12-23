import { Pix } from './pix';

/** 버튼 아이콘. 24px 격자에 그리고 CSS에서 정수배로 키운다. */
const W = 0xe6ebf2, D = 0x8995a8;
const draw: Record<string, (p: Pix) => void> = {
  crouch: p => { p.disc(14, 5, 2.6, W); p.bar(12, 9, 8, 14, 2, W); p.bar(8, 14, 14, 15, 1.7, W); p.bar(14, 15, 12, 20, 1.5, W); p.rect(11, 20, 5, 2, W); p.bar(12, 10, 17, 12, 1.2, W); p.bar(7, 14, 7, 20, 1.5, D); p.rect(5, 20, 4, 2, D); },
  stand: p => { p.disc(12, 4, 2.6, W); p.bar(12, 8, 12, 14, 2.2, W); p.bar(11, 14, 9, 21, 1.5, W); p.bar(13, 14, 15, 21, 1.5, W); p.bar(10, 8, 7, 13, 1.2, D); p.bar(14, 8, 17, 13, 1.2, D); },
  nvg: p => { p.rect(3, 9, 18, 3, D); for (const x of [7, 17]) { p.disc(x, 13, 4.6, W); p.disc(x, 13, 3.2, 0x1a3a26); p.disc(x, 13, 2, 0x5cff94); p.set(x - 1, 12, 0xffffff); } p.rect(11, 5, 3, 5, W); },
  flash: p => { p.rect(9, 8, 7, 13, W); p.rect(9, 11, 7, 2, 0x4a90d0); p.rect(9, 16, 7, 1, D); p.rect(10, 4, 5, 4, D); p.line(15, 4, 19, 8, W); p.line(19, 8, 19, 13, W); p.disc(6, 5, 2, 0xffe070); },
  reload: p => { for (let k = 0; k < 40; k++) { const a = -0.5 + k * 0.125; if (a > 4.4) break; p.rect(12 + Math.cos(a) * 8, 12 + Math.sin(a) * 8, 2, 2, W); } p.rect(16, 3, 2, 7, W); p.rect(12, 8, 6, 2, W); p.rect(10, 9, 4, 7, 0xe0b050); p.rect(10, 9, 4, 1, 0xfff0c0); },
  medkit: p => { p.slab(3, 7, 18, 13, 0xd8dde4, 0.02); p.rect(9, 4, 6, 3, D); p.rect(11, 9, 3, 9, 0xd83a34); p.rect(8, 12, 9, 3, 0xd83a34); },
  takedown: p => { p.disc(8, 6, 2.6, W); p.disc(15, 8, 2.4, D); p.bar(8, 10, 9, 16, 2, W); p.bar(15, 11, 15, 17, 1.8, D); p.bar(9, 10, 16, 11, 1.3, W); p.bar(8, 16, 6, 21, 1.4, W); p.bar(10, 16, 11, 21, 1.4, W); p.bar(15, 17, 17, 21, 1.3, D); },
  knife: p => { p.bar(10, 14, 20, 4, 1.8, W, 0); p.line(11, 13, 20, 4, 0xffffff); p.bar(7, 12, 12, 17, 1.2, 0xffbe55); p.bar(4, 20, 9, 15, 1.9, D); },
  defuse: p => { p.slab(4, 9, 16, 11, 0xb04a30); p.rect(9, 11, 7, 4, 0x200a0a); p.rect(10, 12, 2, 2, 0xff5a4a); p.rect(13, 12, 2, 2, 0xff5a4a); p.line(7, 9, 5, 3, 0xe0c040); p.line(12, 9, 12, 3, 0x5ab0f0); p.line(16, 9, 19, 3, 0x7ad070); },
  door: p => { p.rect(5, 3, 14, 19, D); p.rect(7, 5, 10, 17, 0x20242c); p.bar(7, 5, 13, 8, 1, W); p.rect(7, 6, 6, 15, W); p.rect(11, 13, 1, 2, 0x20242c); },
  breaker: p => { p.slab(5, 3, 14, 18, 0x9aa4ae, 0.02); p.rect(8, 6, 8, 9, 0x14161a); p.rect(11, 10, 2, 5, 0xffd23a); p.rect(9, 14, 6, 2, 0xffd23a); p.rect(8, 17, 2, 2, 0xe04030); },
  drag: p => { p.bar(3, 17, 12, 17, 2.4, D); p.disc(14, 17, 2.4, D); p.disc(18, 5, 2.4, W); p.bar(17, 9, 15, 14, 1.8, W); p.bar(16, 9, 12, 14, 1.2, W); p.bar(16, 14, 19, 20, 1.4, W); p.line(3, 8, 9, 8, W); p.line(3, 8, 6, 5, W); p.line(3, 8, 6, 11, W); },
  drop: p => { p.bar(4, 19, 14, 19, 2.2, D); p.disc(17, 19, 2.2, D); p.rect(11, 3, 2, 9, W); p.line(12, 13, 7, 8, W); p.line(12, 13, 17, 8, W); p.line(12, 14, 7, 9, W); p.line(12, 14, 17, 9, W); },
  smoke: p => { p.rect(8, 10, 8, 12, W); p.rect(8, 13, 8, 2, 0x7a9a6a); p.rect(10, 7, 4, 3, D); p.disc(7, 5, 2.6, D); p.disc(12, 4, 2.8, W); p.disc(17, 5, 2.4, D); },
  decoy: p => { p.slab(4, 10, 13, 11, 0xc08436, 0.02); p.rect(6, 13, 6, 5, 0x20242c); p.disc(14, 14, 1.4, 0xff5a4a); for (const r of [5, 9]) for (let k = -6; k <= 6; k++) p.set(13 + Math.cos(-0.8 + k * 0.11) * r, 11 + Math.sin(-0.8 + k * 0.11) * r, W); },
  plate: p => { for (let j = 0; j < 18; j++) { const i = j < 4 ? 4 - j : j > 14 ? j - 14 : 0; p.rect(5 + i, 3 + j, 14 - i * 2, 1, j < 9 ? W : D); } p.rect(8, 9, 8, 1, 0x3c4858); p.rect(8, 14, 8, 1, 0x3c4858); },
  unlock: p => { p.slab(5, 11, 14, 10, 0xe0b040, 0.02); p.rect(11, 14, 2, 4, 0x2a2010); p.rect(7, 4, 2, 7, W); p.rect(7, 3, 9, 2, W); p.rect(15, 4, 2, 4, W); },
  free: p => { p.disc(12, 5, 2.8, W); p.bar(12, 9, 12, 15, 2.6, W); p.line(3, 11, 8, 13, 0xe0c040); p.line(21, 11, 16, 13, 0xe0c040); p.line(3, 12, 8, 14, 0xe0c040); p.line(21, 12, 16, 14, 0xe0c040); p.bar(11, 16, 9, 21, 1.4, D); p.bar(13, 16, 15, 21, 1.4, D); },
  camoff: p => { p.slab(6, 7, 13, 8, 0xc8d0da, 0.02); p.rect(18, 9, 3, 4, D); p.rect(10, 15, 3, 5, D); p.bar(4, 21, 20, 3, 1.2, 0xff5a4a); },
  vipwait: p => { p.disc(12, 6, 2.6, W); p.bar(12, 10, 9, 14, 2, W); p.bar(9, 15, 15, 16, 1.6, W); p.bar(15, 16, 13, 21, 1.4, W); p.rect(18, 4, 2, 6, 0xffbe55); p.rect(21, 4, 2, 6, 0xffbe55); },
  vipfollow: p => { p.disc(6, 6, 2.4, D); p.bar(6, 10, 6, 15, 1.8, D); p.bar(6, 15, 4, 21, 1.3, D); p.bar(6, 15, 9, 21, 1.3, D); p.disc(16, 5, 2.6, W); p.bar(16, 9, 16, 15, 2, W); p.bar(16, 15, 13, 21, 1.4, W); p.bar(16, 15, 19, 21, 1.4, W); p.line(9, 11, 12, 11, 0xffbe55); p.set(11, 10, 0xffbe55); p.set(11, 12, 0xffbe55); },
  pause: p => { p.rect(7, 5, 4, 14, W); p.rect(14, 5, 4, 14, W); },
  eye: p => { p.oval(12, 12, 9, 5, W); p.oval(12, 12, 7, 3.4, 0x14181f); p.disc(12, 12, 2.6, W); },
};
const cache = new Map<string, string>();
export function icon(name: string): string {
  let u = cache.get(name); if (u) return u;
  const p = new Pix(24, 24); (draw[name] ?? draw.eye)(p); p.outline(0x0a0c10); u = p.canvas().toDataURL(); cache.set(name, u); return u;
}
