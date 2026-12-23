import manifest from 'virtual:audio-manifest';
import { los } from '../sim/geom';
import { indoorAt, mission } from '../sim/map';
import { clamp } from '../sim/math';
import type { GameEvent } from '../sim/types';
import type { World } from '../sim/world';
import { ENG, HQ } from './lines';
import { synth } from './synth';

export interface Volumes { music: number; sfx: number }
export type Mood = 'title' | 'stealth' | 'tension' | 'combat' | 'result' | 'none';
export interface Subtitle { who: 'hq' | 'eng'; text: string; until: number }
const files = new Set<string>(manifest);
/** 자막 한 줄을 읽는 데 걸리는 시간(초). 글자 수로 정하고, 짧은 글도 1.8초는 보여 준다. */
const readTime = (text: string): number => Math.max(1.8, 1 + text.length * 0.11);
/** 밀린 교신보다 먼저 내보내는 교신 */
const URGENT = new Set(['hq_fail', 'hq_extract', 'hq_defuse_done', 'hq_spotted', 'hq2_fail', 'hq2_extract', 'hq2_found', 'hq2_hostage_hit']);
const MAX_VOICES = 26;
/** 맞는 순간에는 반드시 소리가 나야 하므로 동시 재생 수가 꽉 차도 재생한다. */
const HITS = new Set(['sfx/hit_flesh', 'sfx/armor_hit']);
const LOOP_FADE = 0.25;

/** WebAudio로 효과음과 배경음악을 재생하고, 대사를 자막으로 내보낸다. 소리 파일이 없으면 합성음을 쓴다. */
export class AudioEngine {
  ctx: AudioContext;
  private music: GainNode; private sfx: GainNode; private master: GainNode;
  private buf = new Map<string, AudioBuffer>(); private loading = new Map<string, Promise<AudioBuffer>>();
  private live = 0; private byId = new Map<string, number>();
  private tracks = new Map<string, { src: AudioBufferSourceNode; gain: GainNode; t0: number }>();
  private loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  private mood: Mood = 'none';
  private hqQueue: string[] = []; private hqBusy = false; private hqToken = 0;
  subs: Subtitle[] = [];
  /** 검증용 재생 기록 */
  stats = { played: 0, fallback: 0, dropped: 0, loaded: 0, fallbackIds: [] as string[] };

  constructor(public vol: Volumes) {
    this.ctx = new AudioContext({ latencyHint: 'interactive' });
    const g = (to: AudioNode): GainNode => { const n = this.ctx.createGain(); n.connect(to); return n; };
    const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6;
    // 큰 소리가 겹치면 리미터가 먼저 음량을 낮추고, 남은 짧은 최고점은 마지막 곡선이 0.89 아래로 막는다.
    const lim = this.ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08; comp.connect(lim);
    const half = g(this.soft()); half.gain.value = 0.5; lim.connect(half);
    this.master = g(comp); this.music = g(this.master); this.sfx = g(this.master);
    this.setVolumes(vol);
    const wake = (): void => { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); };
    for (const t of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(t, wake, { capture: true, passive: true });
    wake();
  }
  /** 입력을 절반으로 줄여 받는다. 곡선이 -1에서 1까지만 다루므로 원래 크기 2까지 처리하기 위해서다. */
  private soft(): WaveShaperNode {
    const n = this.ctx.createWaveShaper(), c = new Float32Array(4097);
    for (let i = 0; i < c.length; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a <= 0.75 ? a : 0.75 + 0.14 * Math.tanh((a - 0.75) / 0.14)); }
    n.curve = c; n.connect(this.ctx.destination); return n;
  }
  setVolumes(v: Volumes): void { this.vol = v; const t = this.ctx.currentTime; this.music.gain.setTargetAtTime(v.music * 0.8, t, 0.05); this.sfx.gain.setTargetAtTime(v.sfx, t, 0.05); }
  suspend(): void { void this.ctx.suspend(); }
  resume(): void { void this.ctx.resume(); }

  private path(id: string): string {
    for (const ext of ['.ogg', '.mp3', '.m4a', '.wav']) if (files.has(id + ext)) return id + ext;
    return '';
  }
  has(id: string): boolean { return this.path(id) !== ''; }
  /** id는 public/audio 아래 경로다. 예: sfx/ui_tap */
  load(id: string): Promise<AudioBuffer> {
    const done = this.buf.get(id); if (done) return Promise.resolve(done);
    let p = this.loading.get(id);
    if (!p) {
      const f = this.path(id), name = id.slice(id.lastIndexOf('/') + 1);
      p = (async (): Promise<AudioBuffer> => {
        if (f) {
          try {
            const raw = await (await fetch('audio/' + f)).arrayBuffer();
            // 배경음악은 32kHz로 풀어 메모리를 줄인다.
            const dec: BaseAudioContext = id.startsWith('bgm/') ? new OfflineAudioContext(2, 1, 32000) : this.ctx;
            const b = await dec.decodeAudioData(raw);
            this.buf.set(id, b); this.stats.loaded++; return b;
          } catch (e) { console.warn('소리 파일을 읽지 못해 합성음을 씁니다: ' + f, e); }
        }
        this.stats.fallback++; this.stats.fallbackIds.push(id);
        const b = synth(this.ctx, name); this.buf.set(id, b); return b;
      })();
      this.loading.set(id, p);
    }
    return p;
  }
  drop(id: string): void { this.buf.delete(id); this.loading.delete(id); }
  /** 임무에 쓰는 소리를 미리 푼다. */
  async preload(onProgress?: (k: number) => void): Promise<void> {
    const list = [...files].filter(f => f.startsWith('sfx/')).map(f => f.replace(/\.\w+$/, ''));
    let n = 0;
    const next = async (): Promise<void> => { for (;;) { const id = list.shift(); if (!id) return; await this.load(id); n++; onProgress?.(n / (n + list.length)); } };
    await Promise.all([next(), next(), next(), next()]);
  }

  ui(name: string, vol = 1): void { this.play('sfx/' + name, { vol }); }
  private play(id: string, o: { vol?: number; pan?: number; cut?: number; rate?: number }): void {
    if (this.ctx.state !== 'running') return;
    const b = this.buf.get(id);
    if (!b) { void this.load(id); this.stats.dropped++; return; }
    const same = this.byId.get(id) ?? 0;
    if (!HITS.has(id) && (this.live >= MAX_VOICES || same >= (id.includes('shot') ? 6 : 3))) { this.stats.dropped++; return; }
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
    src.buffer = b; src.playbackRate.value = o.rate ?? 1; g.gain.value = o.vol ?? 1;
    let tail: AudioNode = src;
    if (o.cut && o.cut < 16000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut; tail.connect(f); tail = f; }
    if (o.pan) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -0.9, 0.9); tail.connect(p); tail = p; }
    tail.connect(g); g.connect(this.sfx);
    this.live++; this.byId.set(id, same + 1); this.stats.played++;
    src.onended = () => { this.live--; this.byId.set(id, (this.byId.get(id) ?? 1) - 1); g.disconnect(); };
    src.start();
  }

  /** 게임 이벤트의 소리를 위치와 벽을 감안해 재생한다. 기술자의 대사는 들릴 거리일 때만 자막으로 보여 준다. */
  handle(w: World, e: GameEvent): void {
    if (e.t === 'sfx') {
      if (e.id === 'defuse_loop') return;
      if (e.ui) { this.play('sfx/' + e.id, { vol: e.vol ?? 1 }); return; }
      const s = this.place(w, e.x, e.y, e.id.startsWith('shot') || e.id === 'flash_bang' ? 34 : 22);
      if (s.vol > 0.01) this.play('sfx/' + e.id, { vol: (e.vol ?? 1) * s.vol, pan: s.pan, cut: s.cut, rate: 0.96 + Math.random() * 0.08 });
    } else if (e.t === 'voice') {
      if (e.who === 'hq') this.hq(e.id);
      else if (e.who === 'eng') {
        const text = ENG[e.id] ?? '';
        if (this.place(w, e.x, e.y, 26).vol > 0.04) this.subtitle('eng', text, readTime(text));
      }
    } else if (e.t === 'restore') { this.clearVoice(); }
  }
  private place(w: World, x: number, y: number, reach: number): { vol: number; pan: number; cut: number } {
    const p = w.s.player, straight = Math.hypot(x - p.x, y - p.y), d = Math.max(straight, Math.min(w.hear.at(x, y), straight + 14));
    const open = straight < 0.6 || los(p.x, p.y, x, y, false);
    return { vol: Math.pow(clamp(1 - d / reach, 0, 1), 1.5) * (open ? 1 : 0.62), pan: clamp((x - p.x) / 9, -0.85, 0.85), cut: open ? 20000 : clamp(2200 - (d - straight) * 90, 480, 2200) };
  }

  hq(id: string): void {
    // 급한 교신과 튜토리얼 안내는 밀린 교신을 지우고 바로 내보낸다.
    if (URGENT.has(id) || id.startsWith('tut_')) { this.hqQueue.length = 0; if (this.hqBusy) this.stopHq(); }
    if (this.hqQueue.length > 2) return;
    this.hqQueue.push(id); this.nextHq(true);
  }
  /** 지금 뜬 교신을 넘기고 밀린 교신을 바로 보여 준다. */
  skipHq(): void { if (this.hqBusy) { this.stopHq(); this.nextHq(false); } }
  private stopHq(): void { this.hqToken++; this.hqBusy = false; this.subs = this.subs.filter(s => s.who !== 'hq'); }
  clearVoice(): void { this.hqQueue.length = 0; this.stopHq(); this.subs.length = 0; }
  /** open이면 무전 시작음을 작게 낸다. 이어지는 교신에서는 내지 않는다. */
  private nextHq(open: boolean): void {
    if (this.hqBusy) return;
    const id = this.hqQueue.shift(); if (!id) return;
    this.hqBusy = true;
    const tk = ++this.hqToken, text = HQ[id] ?? '', sec = readTime(text);
    if (open) this.ui('radio_open', 0.25);
    this.subtitle('hq', text, sec);
    window.setTimeout(() => { if (tk !== this.hqToken) return; this.hqBusy = false; this.nextHq(false); }, sec * 1000);
  }
  /** 교신 하나를 읽는 시간(초) */
  hqLength(id: string): number { return readTime(HQ[id] ?? ''); }
  get speaking(): boolean { return this.hqBusy || this.hqQueue.length > 0; }
  private subtitle(who: Subtitle['who'], text: string, sec: number): void {
    const now = performance.now();
    this.subs = this.subs.filter(s => s.until > now && !(who === 'hq' && s.who === 'hq') && s.text !== text);
    this.subs.push({ who, text, until: now + sec * 1000 });
    // 자막은 모두 합쳐 2개까지만 보인다. 오래된 기술자 대사부터 지운다.
    while (this.subs.length > 2) this.subs.splice(Math.max(0, this.subs.findIndex(s => s.who === 'eng')), 1);
  }

  /** 배경음악을 2초에 걸쳐 섞어 바꾼다. */
  setMood(m: Mood): void {
    if (m === this.mood) return;
    this.mood = m;
    const game = m === 'stealth' || m === 'tension' || m === 'combat';
    const want = game ? ['bgm_stealth', 'bgm_tension', 'bgm_combat'] : m === 'none' ? [] : ['bgm_' + m];
    for (const id of want) void this.track(id);
    this.mix(2);
    window.setTimeout(() => {
      // 다 줄어든 곡은 멈추고 메모리에서 지운다.
      for (const [id, t] of [...this.tracks]) if (!this.wanted(id)) { try { t.src.stop(); } catch { /* 이미 끝난 소리 */ } t.gain.disconnect(); this.tracks.delete(id); this.drop('bgm/' + id); }
    }, 2600);
  }
  private wanted(id: string): boolean { return this.mood === 'stealth' || this.mood === 'tension' || this.mood === 'combat' ? id === 'bgm_stealth' || id === 'bgm_tension' || id === 'bgm_combat' : id === 'bgm_' + this.mood; }
  private async track(id: string): Promise<void> {
    if (this.tracks.has(id)) return;
    const b = await this.load('bgm/' + id);
    if (this.tracks.has(id) || !this.wanted(id)) return;
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = b; src.loop = true; gain.gain.value = 0; src.connect(gain); gain.connect(this.music);
    // 임무 음악 3곡은 빠르기와 길이가 같다. 늦게 불러온 곡은 먼저 시작한 곡의 재생 위치에서 시작해 박자를 맞춘다.
    const now = this.ctx.currentTime, lead = [...this.tracks].find(([k]) => this.wanted(k)), t0 = lead ? lead[1].t0 : now;
    src.start(now, (now - t0) % b.duration);
    this.tracks.set(id, { src, gain, t0 }); this.mix(1.6);
  }
  private mix(sec: number): void {
    const t = this.ctx.currentTime;
    for (const [id, k] of this.tracks) { const on = id === 'bgm_' + this.mood ? 1 : 0, g = k.gain.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(on, t + sec); }
  }
  /** 반복음을 켜고 끈다. 같은 값이면 아무 일도 하지 않는다. */
  loop(name: string, vol: number): void {
    const cur = this.loops.get(name);
    if (!cur) {
      if (vol <= 0) return;
      const b = this.buf.get('sfx/' + name); if (!b) { void this.load('sfx/' + name); return; }
      const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
      src.buffer = b; src.loop = true; gain.gain.value = 0; src.connect(gain); gain.connect(this.sfx); src.start();
      gain.gain.setTargetAtTime(vol, this.ctx.currentTime, LOOP_FADE); this.loops.set(name, { src, gain });
    } else cur.gain.gain.setTargetAtTime(vol, this.ctx.currentTime, LOOP_FADE);
  }
  /** 매 프레임 상태에 맞춰 환경음과 음악을 고른다. */
  frame(w: World | null, playing: boolean): void {
    if (!w || !playing) { for (const n of this.loops.keys()) this.loop(n, 0); return; }
    const p = w.s.player, inside = indoorAt(p.x, p.y);
    const rain = mission.rain;
    this.loop('amb_yard_loop', rain ? 0 : inside ? 0.08 : 0.5); this.loop('amb_indoor_loop', rain ? 0 : inside ? 0.5 : 0.04);
    this.loop('amb_rain_loop', !rain ? 0 : inside ? 0.16 : 0.62); this.loop('amb_house_loop', rain && inside ? 0.45 : 0);
    this.loop('heartbeat_loop', p.hp > 0 && p.hp <= 34 ? 0.7 : 0);
    this.loop('defuse_loop', p.act && p.act.kind === 'defuse' ? 0.7 : 0);
    let m: Mood = 'stealth';
    for (const e of w.s.enemies) { if (e.dead) continue; if (e.mode === 'combat') { m = 'combat'; break; } if (e.mode !== 'patrol' && e.mode !== 'return' && e.mode !== 'repair') m = 'tension'; }
    this.setMood(m);
  }
}
