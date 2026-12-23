import { H, W, bomb, breaker, camConsole, doors, exitZone, grid, hole, loadMap, props, rooms, start, windows, zones } from '../sim/map';

/** 약도에서 벽 안쪽을 칠하는 색 */
export const PLAN_WALL = '#17324a';
/** 지금 불러온 지도의 바닥, 벽, 문을 한 칸에 k픽셀로 그린다. 지도를 새로 불러오지 않으므로 임무 중에도 쓸 수 있다. targets면 목표가 있는 방을 붉게 칠한다. */
export function paintPlan(c: HTMLCanvasElement, k: number, targets: boolean): CanvasRenderingContext2D {
  const g = c.getContext('2d') as CanvasRenderingContext2D; c.width = W * k; c.height = H * k;
  g.fillStyle = '#0a1420'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = 'rgba(80,140,190,.14)'; g.lineWidth = 1; for (let x = 0; x <= W; x += 2) { g.beginPath(); g.moveTo(x * k + 0.5, 0); g.lineTo(x * k + 0.5, c.height); g.stroke(); } for (let y = 0; y <= H; y += 2) { g.beginPath(); g.moveTo(0, y * k + 0.5); g.lineTo(c.width, y * k + 0.5); g.stroke(); }
  g.fillStyle = 'rgba(40,96,140,.45)'; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (grid[y * W + x] === 4) g.fillRect(x * k, y * k, k, k);
  for (const z of zones) if (z.indoor) { g.fillStyle = targets && (z.id === 'comms' || rooms.some(r => r.x > z.x0 && r.x < z.x1 + 1 && r.y > z.y0 && r.y < z.y1 + 1)) ? 'rgba(255,120,90,.24)' : 'rgba(110,170,220,.13)'; g.fillRect(z.x0 * k, z.y0 * k, (z.x1 - z.x0 + 1) * k, (z.y1 - z.y0 + 1) * k); }
  const solid = (x: number, y: number): boolean => x < 0 || y < 0 || x >= W || y >= H || grid[y * W + x] === 1;
  g.fillStyle = PLAN_WALL; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(x, y)) g.fillRect(x * k, y * k, k, k);
  g.strokeStyle = '#8fc6ee'; g.lineWidth = 2; g.beginPath();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (solid(x, y)) continue; if (solid(x, y - 1)) { g.moveTo(x * k, y * k); g.lineTo((x + 1) * k, y * k); } if (solid(x, y + 1)) { g.moveTo(x * k, (y + 1) * k); g.lineTo((x + 1) * k, (y + 1) * k); } if (solid(x - 1, y)) { g.moveTo(x * k, y * k); g.lineTo(x * k, (y + 1) * k); } if (solid(x + 1, y)) { g.moveTo((x + 1) * k, y * k); g.lineTo((x + 1) * k, (y + 1) * k); } }
  g.stroke();
  g.fillStyle = 'rgba(143,198,238,.22)'; for (const q of props) if (q.kind === 'tall') g.fillRect(q.x * k, q.y * k, q.w * k, q.h * k);
  g.fillStyle = '#ffd98a'; for (const d of doors) if (d.dir === 'h') g.fillRect(d.x * k, d.y * k + k * 0.35, d.len * k, k * 0.3); else g.fillRect(d.x * k + k * 0.35, d.y * k, k * 0.3, d.len * k);
  return g;
}
/** 임무 선택과 브리핑에 쓰는 약도. 해당 임무의 지도를 불러와 그린다. */
export function drawPlan(c: HTMLCanvasElement, id: 1 | 2, labels: boolean): void { loadMap(id); drawMarks(paintPlan(c, 18, true), id, labels, null); }

/** 목표, 탈출 지점, 이름을 한 칸이 18픽셀인 약도 위에 그린다. clear를 주면 임무 중에 보는 지도로, 확인한 방을 지운 표시로 그리고 침투 지점은 뺀다. */
export function drawMarks(g: CanvasRenderingContext2D, id: 1 | 2, labels: boolean, clear: boolean[] | null): void {
  const k = 18, F = clear ? 26 : 22;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F + 'px Galmuri11';
  const label = (t: string, x: number, y: number, c2 = '#c8dff2'): void => { g.fillStyle = 'rgba(8,16,26,.8)'; const w = g.measureText(t).width; g.fillRect(x * k - w / 2 - 5, y * k - F / 2 - 3, w + 10, F + 6); g.fillStyle = c2; g.fillText(t, x * k, y * k); };
  const mark = (x: number, y: number, t: string, col: string): void => { g.fillStyle = col; g.beginPath(); g.arc(x * k, y * k, 15, 0, 6.3); g.fill(); g.fillStyle = '#0a1420'; g.font = '700 22px Galmuri11'; g.fillText(t, x * k, y * k + 1); g.font = F + 'px Galmuri11'; };
  const ring = (x: number, y: number, done = false): void => { g.strokeStyle = done ? '#7f8b9c' : '#ff6a50'; g.lineWidth = 4; g.beginPath(); g.arc(x * k, y * k, 34, 0, 6.3); if (done) { g.moveTo(x * k - 24, y * k - 24); g.lineTo(x * k + 24, y * k + 24); } g.stroke(); };
  const exit = (): void => { g.strokeStyle = '#86f0a4'; g.lineWidth = 3; g.setLineDash([10, 7]); g.strokeRect(exitZone.x0 * k, exitZone.y0 * k, (exitZone.x1 - exitZone.x0) * k, (exitZone.y1 - exitZone.y0) * k); g.setLineDash([]); };
  if (id === 1) ring(bomb.x, bomb.y - 1.4, clear?.[0]); else rooms.forEach((r, i) => ring(r.x, r.y, clear?.[i]));
  exit();
  if (!clear) { g.fillStyle = '#8fd0ff'; g.beginPath(); g.moveTo((start.x - 0.9) * k, (start.y - 0.9) * k); g.lineTo((start.x + 0.7) * k, start.y * k); g.lineTo((start.x - 0.9) * k, (start.y + 0.9) * k); g.fill(); }
  if (!labels) return;
  if (id === 1) {
    label('하역장', 8.5, 16); label('창고 홀', 26.5, 12); label('사무실', 41, 8.4); label('화장실', 38.5, 15.4); label('경비실', 21.5, 25); label('복도', 28, 20.5); label('발전기실', 50, 24.6); label('남쪽 부두', 27, 34.5);
    mark(17.5, 12, 'A', '#ffd98a'); label('정문', 14.6, 12); mark(windows[0].x + 0.5, 5.5, 'B', '#ffd98a'); label('깨진 창문', 39.5, 3); mark(hole.x + 0.5, hole.y + 0.5, 'C', '#ffd98a'); label('개구멍', 14, 29.5);
    label('통신실', bomb.x, bomb.y - 1.4, '#ffb3a0'); label('탈출', 4.7, 35.2, '#a8ffc0'); if (!clear) label('침투', start.x + 1.6, start.y + 1.4, '#bfe4ff');
    g.fillStyle = '#ffd23a'; g.fillRect(breaker.x * k - 14, breaker.y * k - 14, 16, 28); label('배전반', 50.4, 28.8);
    return;
  }
  label('정원', 17, 4); label('진입로', 5.6, 27.4); label('현관 홀', 14.6, 21.8); label('거실', 24.4, 21); label('식당', 34.4, 21); label('주방', 32.4, 28.8); label('차고', 5.4, 38.8); label('수영장', 23, 38); label('바위 해안', 45.4, 35.4);
  mark(11.5, 21, 'A', '#ffd98a'); label('현관', 8.8, 21); mark(windows[0].x + 0.5, 9.5, 'B', '#ffd98a'); label('깨진 창문', 23.5, 7.4); mark(22, 32.5, 'C', '#ffd98a'); label('뒷문', 22, 34.6); mark(38.5, 21, 'D', '#ffd98a'); label('테라스 문', 42, 18.8);
  rooms.forEach((r, i) => label(r.name, r.x, r.y + (r.y < 5 ? 2.4 : 2.7), clear?.[i] ? '#93a0b3' : '#ffb3a0'));
  g.fillStyle = '#6ae0ff'; g.fillRect(camConsole.x * k - 9, camConsole.y * k - 12, 18, 24); label('보안실', 15, 29.4, '#9fe8ff');
  g.fillStyle = '#ffd23a'; g.fillRect(breaker.x * k - 14, breaker.y * k - 14, 16, 28); label('배전반', 7.2, 34.6);
  label('보트', 50.9, 26.6, '#a8ffc0'); if (!clear) label('침투', start.x + 1.4, start.y - 2, '#bfe4ff');
}
