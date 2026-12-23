import './ui/style.css';
import { AudioEngine } from './audio/engine';
import { Controls } from './input/controls';
import { Renderer } from './render/renderer';
import { loadProgress, loadSettings, needsTutorial, record, saveProgress, saveSettings, unlocked } from './settings';
import { Bot } from './sim/bot';
import { DEFAULT_LOADOUT, DT, GEAR } from './sim/config';
import { Guide } from './sim/guide';
import type { Input } from './sim/types';
import { Tutorial } from './sim/tutorial';
import { World, grade } from './sim/world';
import { Hud } from './ui/hud';
import { Intro } from './ui/intro';
import { MapView, todo } from './ui/map';
import { MISSIONS, Screens, type MissionId } from './ui/screens';

type Mode = 'loading' | 'title' | 'missions' | 'brief' | 'loadout' | 'intro' | 'play' | 'pause' | 'map' | 'dead' | 'result';
/** 갈 곳이 아니라 겨눌 곳을 알려 주는 튜토리얼 단계 */
const AIMED = ['aim', 'fire', 'lamp', 'throw'];
const debug = new URLSearchParams(location.search).get('debug') === '1';
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
const canvas = $('view') as HTMLCanvasElement;
const settings = loadSettings(), progress = loadProgress();

async function boot(): Promise<void> {
  const render = new Renderer(canvas), audio = new AudioEngine(settings), pad = $('touch'), ctl = new Controls(pad);
  const apply = (): void => { audio.setVolumes(settings); ctl.leftHanded = settings.lefty; document.body.classList.toggle('lefty', settings.lefty); render.calm = settings.calm; saveSettings(settings); };
  const screens = new Screens($('screens'), audio, settings, apply);
  apply();
  const loaded = screens.loading();
  await Promise.all([document.fonts.load('14px Galmuri11', '소등'), document.fonts.load('700 14px Galmuri11', '소등'), document.fonts.load('24px Galmuri14', '소등'), audio.preload(loaded)]).catch(() => undefined);

  let mode: Mode = 'loading', world = new World(1), mission: MissionId = 1, bot: Bot | null = null, seed = debug ? 1 : Date.now() & 0xffffff;
  let intro: Intro | null = null, tut: Tutorial | null = null;
  const way = new Guide(), maps = new MapView(), hud = new Hud($('hud'), ctl, maps.mini, () => openMap(), () => pause(), () => leaveTutorial(false));
  // 직전 상태의 위치: 플레이어, 적, 기술자 순서
  let prev = new Float64Array(0);
  const fps = { avg: 16.7, worst: 0, frames: 0, work: 0 };
  let forced: Partial<Input> | null = null, freeze = false;

  const fit = (): void => render.resize(innerWidth, innerHeight);
  fit(); window.addEventListener('resize', fit);
  ctl.toWorld = (x, y) => render.toWorld(x / innerWidth, y / innerHeight);
  ctl.playerAt = () => world.s.player; ctl.foes = () => world.aimables(); ctl.gear = i => { const p = world.s.player, d = GEAR[p.gear[i]]; return { n: p.gearN[i], use: d.thrown ? 'throw' : d.id === 'medkit' ? 'tap' : 'none' }; }; ctl.onPause = () => { if (mode === 'pause') resume(); else if (mode === 'map') closeMap(); else pause(); }; ctl.onMap = () => { if (mode === 'map') closeMap(); else openMap(); };

  const snapshot = (): void => { const s = world.s, n = 4 + s.enemies.length * 2; if (prev.length !== n) prev = new Float64Array(n); if (s.vip) { prev[n - 2] = s.vip.x; prev[n - 1] = s.vip.y; } prev[0] = s.player.x; prev[1] = s.player.y; for (const e of s.enemies) { prev[2 + e.id * 2] = e.x; prev[3 + e.id * 2] = e.y; } };
  const native = (window as unknown as { LightsOut?: { ready(): void; keepAwake(on: boolean): void; exit(): void } }).LightsOut;
  const setMode = (m: Mode): void => { mode = m; ctl.enabled = m === 'play'; if (m !== 'play') ctl.release(); hud.show(m === 'play' || m === 'pause' || m === 'map' || m === 'dead'); native?.keepAwake(m === 'play' || m === 'intro'); };

  /** 새 임무를 만들고 지도 그림을 준비한다. */
  function prepare(seedNo: number, id: MissionId | 3): void { world = new World(seedNo, id, id === 3 ? DEFAULT_LOADOUT : progress.loadout); bot = null; intro?.close(); intro = null; tut = hud.tut = null; render.setMap(); render.reset(); render.light.update(world.s); snapshot(); way.reset(); maps.reset(); }
  function toTitle(): void { audio.clearVoice(); prepare(1, 1); setMode('title'); screens.title(() => (needsTutorial(progress) ? toIntro() : toMissions()), toIntro); audio.setMood('title'); }
  function toIntro(): void { audio.clearVoice(); screens.close(); prepare(1, 3); setMode('intro'); intro = new Intro($('screens'), world, audio, snapshot, toPractice, () => leaveTutorial(false)); }
  /** 소개 장면이 끝난 뒤의 연습. 지도를 처음 상태로 되돌리고 시작한다. */
  function toPractice(): void { audio.clearVoice(); screens.close(); prepare(1, 3); tut = hud.tut = new Tutorial(world); snapshot(); hud.reset(world); setMode('play'); drain(); }
  function leaveTutorial(done: boolean): void { if (done) progress.tutorial = 'done'; else if (progress.tutorial === 'none') progress.tutorial = 'seen'; saveProgress(progress); intro?.close(); intro = null; tut = hud.tut = null; toMissions(); }
  function toMissions(): void { audio.clearVoice(); setMode('missions'); audio.setMood('title'); screens.missions(progress, toBrief, toTitle); }
  function toBrief(id: MissionId): void { mission = id; setMode('brief'); screens.brief(id, toLoadout, toMissions); }
  function toLoadout(): void { audio.clearVoice(); audio.setMood('title'); setMode('loadout'); screens.loadout(progress.loadout, begin, () => toBrief(mission), () => saveProgress(progress)); }
  function begin(): void {
    audio.clearVoice(); screens.close(); prepare(debug ? seed : (seed = (seed + 7919) & 0xffffff), mission);
    hud.reset(world, progress.tutorial === 'done'); setMode('play'); audio.hq(MISSIONS[mission].start);
  }
  function pause(): void { if (mode !== 'play') return; setMode('pause'); if (tut) screens.pause(resume, toPractice, () => leaveTutorial(false), true); else screens.pause(resume, begin, toMissions); }
  function resume(): void { if (mode !== 'pause') return; screens.close(); last = performance.now(); setMode('play'); }
  /** 큰 지도를 열고 게임을 멈춘다. */
  function openMap(): void { if (mode !== 'play') return; setMode('map'); audio.ui('ui_select'); hud.opened(); screens.map(tut ? hud.tip || '출구로 이동하세요.' : todo(world, way), c => maps.big(c, world, way), world.s.vip !== null, ctl.usingTouch, closeMap); }
  function closeMap(): void { if (mode !== 'map') return; screens.close(); audio.ui('ui_tap'); last = performance.now(); setMode('play'); }
  function retry(): void { screens.close(); world.restore(); snapshot(); drain(); setMode('play'); }

  function drain(): void {
    for (const e of world.ev) {
      render.handle(world, e); audio.handle(world, e);
      if (e.t === 'hurt') { hud.hurt(e.ang); navigator.vibrate?.(60); }
      else if (e.t === 'spotted') { hud.toast('발각됨', 'bad'); navigator.vibrate?.([30, 40, 30]); }
      else if (e.t === 'checkpoint') hud.toast(world.s.mission === 1 ? '해제 완료. 진행 상황이 저장됐어요' : '기술자 확보. 진행 상황이 저장됐어요', 'good');
      else if (e.t === 'armor') { hud.toast('방탄판이 총알을 막았어요', 'good'); navigator.vibrate?.(60); }
      else if (e.t === 'cam' && e.kind === 'alert') hud.toast('카메라에 잡힘', 'bad');
      else if (e.t === 'bang') navigator.vibrate?.(90);
      else if (e.t === 'dead') { setMode('dead'); screens.fail(world.s, retry, toMissions); }
      else if (e.t === 'win') {
        const best = record(progress, mission, grade(world.s), world.s.stats.time); if (best) saveProgress(progress);
        setMode('result'); audio.setMood('result');
        window.setTimeout(() => { if (mode === 'result') screens.result(world.s, best, toLoadout, mission === 1 ? () => toBrief(2) : null, toMissions); }, 900);
      }
    }
    world.ev.length = 0;
  }

  function coach(t: Tutorial): void { for (const n of t.notes) hud.toast(n.text, n.good ? 'good' : 'bad small'); t.notes.length = 0; if (t.finished) leaveTutorial(true); }

  let last = performance.now(), acc = 0, clock = 0;
  function tick(now: number): void {
    requestAnimationFrame(tick);
    const raw = Math.max(0, now - last); last = now;
    if (document.hidden) return;
    const dt = Math.min(0.1, raw / 1000), t0 = performance.now(); clock += dt;
    if (mode === 'play' && !freeze) {
      acc += dt;
      let n = 0;
      while (acc >= DT && n < 6) {
        snapshot();
        const inp = bot ? bot.next() : ctl.read(); if (forced) Object.assign(inp, forced);
        world.step(inp); tut?.step(); ctl.consume(); acc -= DT; n++;
        drain(); if (tut) coach(tut); if (mode !== 'play') break;
      }
      if (n >= 6) acc = 0;
      if (mode === 'play') { way.update(world, dt, !!tut && AIMED.includes(tut.id)); maps.tick(world, way, dt); }
    }
    if (mode === 'title' || mode === 'missions' || mode === 'brief' || mode === 'loadout' || mode === 'loading') {
      if (mode === 'title') { const f = Math.sin(clock * 23) * Math.sin(clock * 2.1) > 0.82 ? 0.45 : 1; render.frame(world, { alpha: 1, throwAt: null, free: true, camX: 17.5 + Math.sin(clock * 0.07) * 4, camY: 11.4 + Math.sin(clock * 0.05) * 1.6, dt, flickerAll: f }, prev); }
    } else if (mode === 'intro' && intro) {
      const o = intro.update(dt); drain(); if (mode === 'intro') render.frame(world, o, prev);
    } else {
      render.frame(world, { alpha: mode === 'play' ? acc / DT : 1, throwAt: ctl.throwPreview(), free: false, dt: mode === 'play' ? dt : 0, way: way.ang }, prev);
      hud.update(world, audio, dt, mode === 'play');
    }
    audio.frame(mode === 'play' || mode === 'dead' ? world : null, mode === 'play');
    fps.frames++; fps.avg += (raw - fps.avg) * 0.05; fps.work += (performance.now() - t0 - fps.work) * 0.05; fps.worst = Math.max(fps.worst * 0.995, raw);
  }

  const hide = (): void => { pause(); audio.suspend(); }, show = (): void => { last = performance.now(); audio.resume(); };
  document.addEventListener('visibilitychange', () => (document.hidden ? hide() : show()));
  // 안드로이드 껍데기가 호출하는 함수
  Object.assign(window, {
    __app: {
      back: (): void => { if (mode === 'play') pause(); else if (mode === 'pause') resume(); else if (mode === 'map') closeMap(); else if (mode === 'loadout') toBrief(mission); else if (mode === 'brief' || mode === 'result' || mode === 'dead') toMissions(); else if (mode === 'intro') leaveTutorial(false); else if (mode === 'missions' || screens.name === 'settings') toTitle(); else if (mode === 'title') native?.exit(); },
      hide, show,
      /** 카메라 구멍을 피할 여백(CSS px) */
      insets: (l: number, t: number, r: number, b: number): void => { const s = document.documentElement.style; s.setProperty('--il', l + 'px'); s.setProperty('--it', t + 'px'); s.setProperty('--ir', r + 'px'); s.setProperty('--ib', b + 'px'); },
    },
  });
  if (debug) Object.assign(window, {
    __game: {
      get world() { return world; }, get mode() { return mode; }, render, audio, ctl, hud, screens, fps, way, maps,
      progress, unlocked: (id: MissionId) => unlocked(progress, id),
      state: () => ({
        mode, mission: world.s.mission, vip: world.s.vip && { ...world.s.vip }, cams: world.s.cams.map(c => ({ ...c })), camsOff: world.s.camsOff, smokes: world.s.smokes.length, tick: world.s.tick, player: { ...world.s.player }, objective: world.s.objective, power: world.s.power, defused: world.s.defused, stats: { ...world.s.stats },
        enemies: world.s.enemies.map(e => ({ id: e.id, mode: e.mode, meter: Number(e.meter.toFixed(2)), sees: e.sees, dead: e.dead, x: Number(e.x.toFixed(2)), y: Number(e.y.toFixed(2)) })),
        drawn: [...render.drawn], options: world.options, frameMs: Number(fps.avg.toFixed(2)), workMs: Number(fps.work.toFixed(2)), worstMs: Number(fps.worst.toFixed(1)),
      }),
      tutorial: toIntro, practice: toPractice, get tut() { return tut; }, get intro() { return intro; },
      start: (id: MissionId = 1, seedNo = 1) => { seed = seedNo; mission = id; begin(); }, room: (r: number) => world.setRoom(r), title: toTitle, missions: toMissions, brief: toBrief, loadout: toLoadout, pause, resume, retry,
      /** 플레이어를 옮긴다. */
      warp: (x: number, y: number, ang = 0) => { const p = world.s.player; p.x = x; p.y = y; p.ang = ang; render.reset(); snapshot(); world.ev.push({ t: 'lights' }); drain(); },
      input: (i: Partial<Input> | null) => { forced = i; }, freeze: (v: boolean) => { freeze = v; },
      autopilot: (s: 'stealth' | 'assault' | null) => { bot = s ? new Bot(world, s) : null; },
    },
  });
  toTitle();
  native?.ready();
  requestAnimationFrame(tick);
}
void boot();
