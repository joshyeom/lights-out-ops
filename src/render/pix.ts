/** 픽셀 단위 그리기 도구. 색은 0xRRGGBB 정수로 쓴다. */
export function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** 부드럽게 이어지는 노이즈(0..1). size는 격자 간격(px)이다. */
export function smooth(x: number, y: number, size: number, s = 0): number {
  const gx = Math.floor(x / size), gy = Math.floor(y / size), fx = x / size - gx, fy = y / size - gy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(gx, gy, s), b = hash(gx + 1, gy, s), c = hash(gx, gy + 1, s), d = hash(gx + 1, gy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function shade(c: number, f: number): number {
  const r = Math.min(255, ((c >> 16) & 255) * f), g = Math.min(255, ((c >> 8) & 255) * f), b = Math.min(255, (c & 255) * f);
  return (r << 16) | (g << 8) | b;
}
export function mix(a: number, b: number, t: number): number {
  const r = ((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t, g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t, l = (a & 255) * (1 - t) + (b & 255) * t;
  return (r << 16) | (g << 8) | l;
}
export function css(c: number, a = 1): string { return 'rgba(' + ((c >> 16) & 255) + ',' + ((c >> 8) & 255) + ',' + (c & 255) + ',' + a + ')'; }

export class Rnd {
  constructor(private s: number) {}
  next(): number { this.s = (this.s + 0x6d2b79f5) | 0; let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return Math.floor(this.range(a, b + 1)); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
}

export class Pix {
  d: Uint8ClampedArray<ArrayBuffer>;
  constructor(public w: number, public h: number) { this.d = new Uint8ClampedArray(w * h * 4); }
  set(x: number, y: number, c: number, a = 1): void {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.d, r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    if (a >= 1 || d[i + 3] === 0) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a >= 1 ? 255 : a * 255; return; }
    d[i] += (r - d[i]) * a; d[i + 1] += (g - d[i + 1]) * a; d[i + 2] += (b - d[i + 2]) * a; d[i + 3] = Math.max(d[i + 3], a * 255);
  }
  has(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[(y * this.w + x) * 4 + 3] > 0; }
  get(x: number, y: number): number { const i = (y * this.w + x) * 4; return (this.d[i] << 16) | (this.d[i + 1] << 8) | this.d[i + 2]; }
  mul(x: number, y: number, f: number): void {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4; this.d[i] *= f; this.d[i + 1] *= f; this.d[i + 2] *= f;
  }
  rect(x: number, y: number, w: number, h: number, c: number, a = 1): void { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a); }
  frame(x: number, y: number, w: number, h: number, c: number, a = 1): void { this.rect(x, y, w, 1, c, a); this.rect(x, y + h - 1, w, 1, c, a); this.rect(x, y + 1, 1, h - 2, c, a); this.rect(x + w - 1, y + 1, 1, h - 2, c, a); }
  /** 위와 왼쪽은 밝고 아래와 오른쪽은 어두운 판. 어두운 외곽선을 두른다. */
  slab(x: number, y: number, w: number, h: number, c: number, noise = 0.08, seed = 1): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, shade(c, 1 + (hash(x + i, y + j, seed) - 0.5) * noise * 2 - (j / h) * 0.14));
    this.rect(x + 1, y + 1, w - 2, 1, shade(c, 1.45)); this.rect(x + 1, y + 1, 1, h - 2, shade(c, 1.25));
    this.rect(x + 1, y + h - 2, w - 2, 1, shade(c, 0.62)); this.rect(x + w - 2, y + 1, 1, h - 2, shade(c, 0.7));
    this.frame(x, y, w, h, shade(c, 0.22));
  }
  disc(cx: number, cy: number, r: number, c: number, a = 1): void { this.oval(cx, cy, r, r, c, a); }
  oval(cx: number, cy: number, rx: number, ry: number, c: number, a = 1): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if (u * u + v * v <= 1) this.set(x, y, c, a);
    }
  }
  /** 가운데가 밝고 가장자리가 어두운 둥근 덩어리 */
  blob(cx: number, cy: number, rx: number, ry: number, c: number, lit = 0.35, seed = 3): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, q = u * u + v * v;
      if (q <= 1) this.set(x, y, shade(c, 1 + lit * (0.7 - q * 1.5) - (u + v) * 0.1 + (hash(x, y, seed) - 0.5) * 0.12));
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number, a = 1): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c, a);
  }
  /** 두께가 있는 막대 */
  bar(x0: number, y0: number, x1: number, y1: number, r: number, c: number, lit = 0.25): void {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.max(y0, y1) + r; y++) for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x++) {
      const px = x + 0.5, py = y + 0.5, t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L));
      const ex = px - x0 - dx * t, ey = py - y0 - dy * t, d = Math.sqrt(ex * ex + ey * ey);
      if (d <= r) this.set(x, y, shade(c, 1 + lit * (0.6 - (d / r) * 1.2) - ey * 0.05));
    }
  }
  speckle(x: number, y: number, w: number, h: number, c: number, amount: number, seed: number, a = 1): void { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (hash(x + i, y + j, seed) < amount && this.has(x + i, y + j)) this.set(x + i, y + j, c, a); }
  /** 불투명한 부분 바깥에 1px 외곽선을 두른다. */
  outline(c = 0x08090c, a = 1): void {
    const mark: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.has(x, y) && (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1))) mark.push(x, y);
    for (let i = 0; i < mark.length; i += 2) this.set(mark[i], mark[i + 1], c, a);
  }
  /** 외곽선만 남긴 사본. 어두운 곳의 윤곽 표시에 쓴다. */
  rim(c: number): Pix {
    const o = new Pix(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.has(x, y) && !(this.has(x - 1, y) && this.has(x + 1, y) && this.has(x, y - 1) && this.has(x, y + 1))) o.set(x, y, c);
    return o;
  }
  blit(s: Pix, x: number, y: number, a = 1): void { for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const k = (j * s.w + i) * 4 + 3; if (s.d[k] > 0) this.set(x + i, y + j, s.get(i, j), (s.d[k] / 255) * a); } }
  canvas(): HTMLCanvasElement {
    const c = makeCanvas(this.w, this.h);
    (c.getContext('2d') as CanvasRenderingContext2D).putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return c;
  }
}
export function makeCanvas(w: number, h: number): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D { const x = c.getContext('2d') as CanvasRenderingContext2D; x.imageSmoothingEnabled = false; return x; }
