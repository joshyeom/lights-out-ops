import type { AudioEngine } from '../audio/engine';
import { HQ } from '../audio/lines';
import { GEAR_ART, GUN_H, GUN_W, gearArt, gunArt } from '../render/arsenal';
import { GEAR, GEARS, GUNS, PRIMARIES, SIDEARMS, type GunDef } from '../sim/config';
import type { GearId, GunId, Loadout, State } from '../sim/types';
import { grade } from '../sim/world';
import { unlocked, type Progress, type Settings } from '../settings';
import { el } from './hud';
import { drawPlan } from './plan';

/** 버튼은 손가락과 키보드 모두 click으로 받는다. */
function button(label: string, f: () => void, main = false): HTMLElement { const b = el('button', 'act' + (main ? ' main' : ''), label); b.addEventListener('click', f); return b; }
const clock = (t: number): string => Math.floor(t / 60) + '분 ' + String(Math.floor(t % 60)).padStart(2, '0') + '초';
export type MissionId = 1 | 2;
export const MISSIONS: Record<MissionId, { name: string; place: string; line: string; goals: [string, string]; brief: string[]; start: string }> = {
  1: { name: '항만 창고 침투', place: '새벽 2시 40분, 폐쇄된 7번 부두', line: '기폭 장치를 해제하고 남쪽 부두로 빠져나온다.', goals: ['통신실의 기폭 장치 해제', '남쪽 부두로 탈출'], brief: ['hq_brief_1', 'hq_brief_2', 'hq_brief_3'], start: 'hq_start' },
  2: { name: '해안 별장 구출', place: '밤 11시 20분, 비 내리는 해안 별장', line: '붙잡힌 기술자를 찾아 보트까지 데려온다.', goals: ['후보 방 3곳에서 기술자 찾기', '기술자와 보트로 탈출'], brief: ['hq2_brief_1', 'hq2_brief_2', 'hq2_brief_3'], start: 'hq2_start' },
};

/** 장비 선택 화면의 비교 막대. good이 -1이면 값이 작을수록 좋다. */
interface Stat { name: string; good: 1 | -1; size: (g: GunDef) => number; value: (g: GunDef) => number; unit: string }
const STATS: Stat[] = [
  // 산탄총의 위력이 다른 무기보다 훨씬 커서 막대 길이는 제곱근으로 줄인다. 숫자는 그대로 보여 준다.
  { name: '위력', good: 1, size: g => Math.sqrt((g.dmg * g.pellets) / 216), value: g => g.dmg * g.pellets, unit: '' },
  { name: '소리', good: -1, size: g => g.noise / 24, value: g => g.noise, unit: '칸' },
  { name: '연사', good: 1, size: g => Math.sqrt(1 / g.cd / 13.4), value: g => Math.round(10 / g.cd) / 10, unit: '발/초' },
  { name: '사거리', good: 1, size: g => g.aimRange / 19, value: g => g.aimRange, unit: '칸' },
  { name: '이동', good: 1, size: g => (g.speed - 0.8) / 0.28, value: g => Math.round(g.speed * 100), unit: '%' },
];

export class Screens {
  private cur: HTMLElement | null = null;
  private timers: number[] = [];
  name = '';
  constructor(private host: HTMLElement, private audio: AudioEngine, private settings: Settings, private onSettings: () => void) {}

  close(): void { this.timers.forEach(t => clearInterval(t)); this.timers.length = 0; this.cur?.remove(); this.cur = null; this.name = ''; }
  private open(name: string, cls: string, html = ''): HTMLElement { this.close(); const s = el('section', 'screen ' + cls, html); this.host.appendChild(s); this.cur = s; this.name = name; return s; }
  /** 누르면 소리를 내고 f를 실행하는 버튼 */
  private tap(label: string, f: () => void, main = false): HTMLElement { return button(label, () => { this.audio.ui(main ? 'ui_confirm' : 'ui_tap'); f(); }, main); }

  loading(): (k: number) => void { const s = this.open('loading', 'load', '<p>불러오는 중</p>'); return k => { (s.querySelector('p') as HTMLElement).textContent = '불러오는 중 ' + Math.round(k * 100) + '%'; }; }

  title(start: () => void, tutorial: () => void): void {
    const s = this.open('title', 'title', '<div class="in"><h1>소<span>등</span></h1><p>불을 끄고, 숨어들고, 빠져나온다.</p><div class="row"></div></div><div class="credit">글꼴 Galmuri (OFL 1.1)</div>');
    (s.querySelector('.row') as HTMLElement).append(this.tap('임무 시작', start, true), this.tap('튜토리얼', tutorial), this.tap('설정', () => this.sheet('설정', [], () => this.title(start, tutorial))));
  }

  missions(p: Progress, pick: (id: MissionId) => void, back: () => void): void {
    const s = this.open('missions', 'missions', '<header><h2>임무 선택</h2></header><div class="cards"></div>');
    (s.querySelector('header') as HTMLElement).append(this.tap('타이틀로', back));
    for (const id of [1, 2] as const) {
      const m = MISSIONS[id], b = p.best[id], open = unlocked(p, id);
      const c = el('button', 'mission' + (open ? '' : ' locked'), '<div class="pic"><canvas></canvas></div><div class="info"><small>임무 ' + id + '</small><strong>' + m.name + '</strong><p>' + (open ? m.line : '임무 1을 완료하면 열려요.') + '</p><div class="best">' + (b ? '<b>' + b.grade + '</b>최고 기록 ' + clock(b.time) : open ? '아직 기록이 없어요' : '잠김') + '</div></div>') as HTMLButtonElement;
      c.disabled = !open;
      drawPlan(c.querySelector('canvas') as HTMLCanvasElement, id, false);
      c.addEventListener('click', () => { this.audio.ui('ui_select'); pick(id); });
      (s.querySelector('.cards') as HTMLElement).appendChild(c);
    }
  }

  brief(id: MissionId, go: () => void, back: () => void): void {
    const m = MISSIONS[id];
    const s = this.open('brief', 'brief', '<div class="map"><canvas></canvas></div><div class="text"><h2>' + m.name + '</h2><div class="place">' + m.place + '</div><div class="say"></div><div class="goals"><b>목표 1</b> ' + m.goals[0] + '<br><b>목표 2</b> ' + m.goals[1] + '</div><div class="row"></div></div>');
    drawPlan(s.querySelector('canvas') as HTMLCanvasElement, id, true);
    const say = s.querySelector('.say') as HTMLElement, ids = m.brief;
    ids.forEach(i => say.appendChild(el('p', '', HQ[i])));
    (s.querySelector('.row') as HTMLElement).append(this.tap('장비 고르기', go, true), this.tap('임무 선택', back));
    ids.forEach(i => this.audio.hq(i));
    // 읽는 속도에 맞춰 한 문장씩 밝히고, 버튼이 아닌 곳을 누르면 다음 문장으로 넘어간다.
    s.addEventListener('pointerdown', e => { if (!(e.target as HTMLElement).closest('button')) this.audio.skipHq(); });
    this.timers.push(window.setInterval(() => {
      const now = this.audio.subs.find(q => q.who === 'hq')?.text;
      const at = ids.findIndex(i => HQ[i] === now);
      if (at >= 0) [...say.children].forEach((c, k) => { c.className = k === at ? 'on' : k < at ? 'past' : ''; });
      else if (!this.audio.speaking) [...say.children].forEach(c => { c.className = 'past'; });
    }, 80));
  }

  /** 장비 선택. 카드를 누르면 고른 무기와 비교해 보여 주고, 선택 버튼이나 같은 카드를 다시 누르면 고른다. */
  loadout(l: Loadout, go: () => void, back: () => void, changed: () => void): void {
    const s = this.open('loadout', 'loadout', '<div class="pick"><h3>주무기</h3><div class="grid four" data-g="primary"></div><h3>보조 무기</h3><div class="grid two" data-g="sidearm"></div><h3>장비 2칸<small>같은 장비를 2칸에 모두 넣을 수 있어요</small></h3><div class="grid five" data-g="gear"></div></div><div class="side"><div class="detail"></div><div class="row"></div></div>');
    const detail = s.querySelector('.detail') as HTMLElement, cards = new Map<string, HTMLElement>();
    let view: GunId | GearId = l.primary;
    const isGun = (id: string): id is GunId => id in GUNS;
    const slotOf = (id: GunId): 'primary' | 'sidearm' => (PRIMARIES.includes(id) ? 'primary' : 'sidearm');
    const choose = (id: GunId): void => { if (l[slotOf(id)] === id) return; l[slotOf(id)] = id; this.audio.ui('ui_confirm'); changed(); };
    const paint = (): void => {
      for (const [id, c] of cards) {
        const on = isGun(id) ? l[slotOf(id)] === id : l.gear.includes(id as GearId);
        c.classList.toggle('on', on); c.classList.toggle('view', id === view); c.setAttribute('aria-pressed', String(on));
        (c.querySelector('em') as HTMLElement).textContent = isGun(id) ? (on ? '선택됨' : '') : l.gear.map((g, i) => (g === id ? String(i + 1) : '')).filter(Boolean).join(' ');
      }
      detail.innerHTML = '';
      if (isGun(view)) this.gunDetail(detail, view, l[slotOf(view)], () => { choose(view as GunId); paint(); });
      else this.gearDetail(detail, view, l, i => { l.gear[i] = view as GearId; this.audio.ui('ui_confirm'); changed(); paint(); });
    };
    const add = (id: GunId | GearId, group: string): void => {
      const gun = isGun(id), c = el('button', 'card', '<img alt="" src="' + (gun ? gunArt(id) : gearArt(id as GearId)) + '" width="' + (gun ? GUN_W : GEAR_ART) + '" height="' + (gun ? GUN_H : GEAR_ART) + '"><span>' + (gun ? GUNS[id].name : GEAR[id as GearId].name) + '</span><em></em>');
      c.addEventListener('click', () => { if (view === id && gun) choose(id); else this.audio.ui('ui_select'); view = id; paint(); });
      cards.set(id, c); (s.querySelector('[data-g=' + group + ']') as HTMLElement).appendChild(c);
    };
    PRIMARIES.forEach(i => add(i, 'primary')); SIDEARMS.forEach(i => add(i, 'sidearm')); GEARS.forEach(i => add(i, 'gear'));
    (s.querySelector('.side .row') as HTMLElement).append(this.tap('출발', go, true), this.tap('뒤로', back));
    paint();
  }
  private gunDetail(box: HTMLElement, id: GunId, chosen: GunId, pick: () => void): void {
    const g = GUNS[id], c = GUNS[chosen], same = id === chosen;
    box.innerHTML = '<div class="art"><img alt="" src="' + gunArt(id) + '" width="' + GUN_W * 3 + '" height="' + GUN_H * 3 + '"></div><div class="name"><strong>' + g.name + '</strong><small>탄창 ' + g.mag + '발, 예비 ' + g.reserve + '발</small></div><p>' + g.note + '</p>' +
      '<div class="bars">' + STATS.map(t => {
        const a = Math.max(0.03, Math.min(1, t.size(g))), b = Math.max(0.03, Math.min(1, t.size(c))), d = Math.round((t.value(g) - t.value(c)) * 10) / 10, better = d * t.good > 0;
        const pct = (k: number): string => (k * 100).toFixed(1) + '%';
        return '<span>' + t.name + '</span><i><b style="width:' + pct(Math.min(a, b)) + '"></b>' + (d === 0 ? '' : '<u class="' + (better ? 'up' : 'down') + (a < b ? ' less' : '') + '" style="left:' + pct(Math.min(a, b)) + ';width:' + pct(Math.abs(a - b)) + '"></u>') + (same ? '' : '<s style="left:' + pct(b) + '"></s>') + '</i><output>' + t.value(g) + t.unit + '</output><output class="' + (d === 0 ? '' : better ? 'up' : 'down') + '">' + (d === 0 ? (same ? '' : '같음') : (d > 0 ? '+' : '') + d) + '</output>';
      }).join('') + '</div>';
    if (same) box.appendChild(el('div', 'state', '지금 고른 ' + (g.slot === 1 ? '주무기' : '보조 무기')));
    else { const r = el('div', 'choose'); const b = el('button', 'act', '이 무기 선택'); b.addEventListener('click', pick); r.append(b, el('small', '', '흰 선은 지금 고른 ' + c.name)); box.appendChild(r); }
  }
  private gearDetail(box: HTMLElement, id: GearId, l: Loadout, put: (i: 0 | 1) => void): void {
    const g = GEAR[id];
    box.innerHTML = '<div class="art"><img alt="" src="' + gearArt(id) + '" width="' + GEAR_ART * 2 + '" height="' + GEAR_ART * 2 + '"></div><div class="name"><strong>' + g.name + '</strong><small>1칸에 ' + g.count + '개</small></div><p>' + g.note + '</p><div class="slots"></div>';
    for (const i of [0, 1] as const) {
      const now = l.gear[i], b = el('button', 'slot' + (now === id ? ' on' : ''), '<small>' + (i + 1) + '번 칸</small><img alt="" src="' + gearArt(now) + '" width="' + GEAR_ART + '" height="' + GEAR_ART + '"><span>' + (now === id ? '넣음' : GEAR[now].name + ' 대신 넣기') + '</span>');
      b.addEventListener('click', () => { if (now !== id) put(i); });
      (box.querySelector('.slots') as HTMLElement).appendChild(b);
    }
  }

  private volumes(box: HTMLElement): void {
    const o = el('div', 'opts'), rows: [keyof Settings & ('music' | 'sfx'), string][] = [['music', '음악'], ['sfx', '효과음']];
    for (const [k, label] of rows) {
      const v = Math.round(this.settings[k] * 100), r = el('input') as HTMLInputElement, out = el('output', '', String(v));
      r.type = 'range'; r.min = '0'; r.max = '100'; r.step = '5'; r.value = String(v); r.setAttribute('aria-label', label + ' 크기'); r.style.setProperty('--v', v + '%');
      r.addEventListener('input', () => { this.settings[k] = Number(r.value) / 100; out.textContent = r.value; r.style.setProperty('--v', r.value + '%'); this.onSettings(); });
      r.addEventListener('change', () => { if (k !== 'music') this.audio.ui('ui_tap'); });
      o.append(el('label', '', label), r, out);
    }
    box.appendChild(o);
    const sw = el('div', 'checks');
    for (const [k, label] of [['lefty', '왼손잡이 배치'], ['calm', '번쩍임 줄이기']] as ['lefty' | 'calm', string][]) {
      const c = el('button', 'check', '<i></i>' + label); c.setAttribute('role', 'switch'); c.setAttribute('aria-checked', String(this.settings[k]));
      c.addEventListener('click', () => { this.settings[k] = !this.settings[k]; c.setAttribute('aria-checked', String(this.settings[k])); this.audio.ui('ui_tap'); this.onSettings(); });
      sw.appendChild(c);
    }
    box.appendChild(sw);
  }
  /** 큰 지도. 아무 곳이나 누르면 닫힌다. */
  map(todo: string, paint: (c: HTMLCanvasElement) => void, rooms: boolean, touch: boolean, close: () => void): void {
    const keys: [string, string][] = [['me', '내 위치'], ['way', '가는 길'], ['aim', '목표'], ['exit', '탈출 지점'], ['door', '문']]; if (rooms) keys.push(['seen', '확인한 방']);
    const s = this.open('map', 'bigmap', '<header><b>지금 할 일</b>' + todo + '</header><div class="map"><canvas></canvas></div><aside><ul>' + keys.map(k => '<li><i class="' + k[0] + '"></i>' + k[1] + '</li>').join('') + '</ul><p>' + (touch ? '아무 곳이나 누르면 닫혀요.' : 'M이나 Esc를 누르거나 아무 곳이나 클릭하면 닫혀요.') + '</p></aside>');
    paint(s.querySelector('canvas') as HTMLCanvasElement);
    s.addEventListener('pointerdown', e => { e.preventDefault(); close(); });
  }
  sheet(title: string, extra: HTMLElement[], back: () => void): void {
    const s = this.open(title === '설정' ? 'settings' : 'pause', 'sheet', '<div class="box"><h2>' + title + '</h2></div>'), b = s.firstElementChild as HTMLElement;
    this.volumes(b); const r = el('div', 'row'); r.append(button(title === '설정' ? '닫기' : '계속하기', () => { this.audio.ui('ui_tap'); back(); }, true), ...extra); b.appendChild(r);
  }
  pause(resume: () => void, restart: () => void, quit: () => void, training = false): void {
    this.sheet('일시정지', [button(training ? '연습 다시 시작' : '임무 다시 시작', () => { this.audio.ui('ui_tap'); restart(); }), button(training ? '튜토리얼 건너뛰기' : '임무 선택으로', () => { this.audio.ui('ui_tap'); quit(); })], resume);
  }
  fail(st: State, retry: () => void, quit: () => void): void {
    const vip = st.failed === 'vip', saved = st.objective === 2;
    const from = !saved ? '침투 지점부터 다시 시작해요.' : st.mission === 1 ? '기폭 장치를 해제한 지점부터 다시 시작해요.' : '기술자를 구한 지점부터 다시 시작해요.';
    const s = this.open('dead', 'fail', '<div><h2>임무 실패</h2><p>' + (vip ? '기술자가 총에 맞아 숨졌어요.<br>' : '') + from + '</p><div class="row"></div></div>');
    (s.querySelector('.row') as HTMLElement).append(this.tap('다시 시작', retry, true), this.tap('임무 선택', quit));
  }
  result(st: State, best: boolean, again: () => void, next: (() => void) | null, home: () => void): void {
    const g = grade(st), q = st.stats, vip = st.vip;
    const note = g === '유령' ? '아무도 침입을 알아채지 못했어요.' : g === '그림자' ? '흔적을 조금 남겼지만 무사히 빠져나왔어요.' : '총격전을 뚫고 임무를 끝냈어요.';
    const rows: [string, string][] = [['걸린 시간', clock(q.time)], ['발각', q.spotted + '회'], ['암살', q.knifed + '명'], ['제압', q.takedowns - q.knifed + '명'], ['사살', q.kills + '명']];
    if (vip) rows.push(['기술자 체력', Math.ceil(vip.hp) + '%']);
    rows.push(['다시 시작한 횟수', q.deaths + '회']);
    const s = this.open('result', 'result', '<div><div class="grade"><small>임무 등급</small><strong>' + g + '</strong></div><p class="note">' + (best ? '<b>최고 기록을 새로 세웠어요.</b><br>' : '') + note + (g === '유령' ? '' : '<br>발각되지 않고 소음 무기만 쓰면 유령 등급을 받아요.') + '</p></div><div><h2>' + MISSIONS[st.mission as MissionId].name + ' 완료</h2><dl>' + rows.map(r => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('') + '</dl><div class="row"></div></div>');
    const r = s.querySelector('.row') as HTMLElement;
    if (next) r.append(this.tap('다음 임무', next, true));
    r.append(this.tap('다시 하기', again, !next), this.tap('임무 선택', home));
  }
}
