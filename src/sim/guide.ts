import { bomb, exitZone, mission, rooms } from './map';
import { angDiff, dist } from './math';
import { findPath, pathLength, walkable } from './path';
import { bodyVisible } from './vision';
import type { World } from './world';

/** 길을 다시 계산하는 간격(초) */
const EVERY = 0.5;
/** 지금 목표까지 가는 길을 정한다. 지도와 화면 안 화살표가 함께 쓴다. 상태를 읽기만 하고 시뮬레이션은 바꾸지 않는다. */
export class Guide {
  /** 길의 칸 좌표. x, y를 차례로 담는다. */
  path: number[] = [];
  goal: { x: number; y: number } | null = null;
  /** 화살표의 방향. 목표가 가깝거나 없으면 null이다. */
  ang: number | null = null;
  /** 안을 보고 기술자가 없는 것을 확인한 방 */
  clear: boolean[] = [];
  /** 기술자를 본 방의 번호. 아직 못 봤으면 -1이다. */
  known = -1;
  private t = 0; private i = 0; private pick = -1; private left = 0;

  reset(): void { this.path = []; this.goal = null; this.ang = null; this.clear = rooms.map(() => false); this.known = this.pick = -1; this.t = this.i = this.left = 0; }

  /** direct면 길 대신 목표 쪽을 바로 가리킨다. 튜토리얼에서 겨눌 곳을 알려 줄 때 쓴다. */
  update(w: World, dt: number, direct = false): void {
    const p = w.s.player;
    if (p.dead) { this.ang = null; return; }
    if (this.look(w)) this.t = 0;
    this.t -= dt; if (this.t <= 0) { this.t = EVERY; this.route(w, direct); }
    const g = this.goal, q = this.path;
    if (!g || (!direct && q.length === 0)) { this.ang = null; return; }
    // 가까운 지점은 지나간 것으로 보고 다음 지점을 가리킨다.
    while (this.i + 2 < q.length && dist(p.x, p.y, q[this.i], q[this.i + 1]) < 0.8) this.i += 2;
    const end = direct || this.i + 2 >= q.length, x = end ? g.x : q[this.i], y = end ? g.y : q[this.i + 1];
    if ((direct ? dist(p.x, p.y, g.x, g.y) : this.left) < 2.5) { this.ang = null; return; }
    const a = Math.atan2(y - p.y, x - p.x);
    this.ang = this.ang === null ? a : this.ang + angDiff(this.ang, a) * Math.min(1, dt * 9);
  }

  /** 화면에 보인 방만 확인한 것으로 센다. 기술자가 보이는 조건과 같은 판정을 쓴다. 새로 알게 된 것이 있으면 true다. */
  private look(w: World): boolean {
    const s = w.s, v = s.vip; if (!v || s.objective !== 1 || v.mode !== 'bound' || this.known >= 0) return false;
    if (w.draw.vip) { this.known = v.room; return true; }
    let news = false;
    rooms.forEach((r, i) => { if (i !== v.room && !this.clear[i] && bodyVisible(s, r.x, r.y, 0.26)) this.clear[i] = news = true; });
    return news;
  }

  private route(w: World, direct: boolean): void {
    const s = w.s, p = s.player;
    this.i = 0; this.path = []; this.goal = null;
    if (mission.id === 3) this.goal = w.guide;
    else if (s.objective === 2) this.goal = { x: (exitZone.x0 + exitZone.x1) / 2, y: (exitZone.y0 + exitZone.y1) / 2 };
    else if (mission.id === 1) this.goal = bomb;
    else { this.nearestRoom(p.x, p.y); this.follow(p.x, p.y); return; }
    if (this.goal && !direct) this.path = findPath(p.x, p.y, this.goal.x, this.goal.y);
    this.follow(p.x, p.y);
  }
  /** 아직 확인하지 않은 방 중 걸어서 가장 가까운 곳을 고른다. 거리가 비슷하면 지금 안내하는 방을 유지한다. */
  private nearestRoom(x: number, y: number): void {
    let best = 1e9, at = -1;
    rooms.forEach((r, i) => {
      if (this.known >= 0 ? i !== this.known : this.clear[i]) return;
      const q = findPath(x, y, r.x, r.y), l = q.length ? pathLength(q) - (i === this.pick ? 2 : 0) : 1e8;
      if (l < best) { best = l; at = i; this.path = q; }
    });
    this.pick = at; this.goal = at < 0 ? null : rooms[at];
  }
  /** 곧장 걸어갈 수 있는 지점까지 건너뛴다. 닫힌 문이 있으면 그 앞을 가리킨다. */
  private follow(x: number, y: number): void {
    const q = this.path; this.left = pathLength(q);
    while (this.i + 2 < q.length && dist(x, y, q[this.i + 2], q[this.i + 3]) < 9 && walkable(x, y, q[this.i + 2], q[this.i + 3])) this.i += 2;
  }
}
