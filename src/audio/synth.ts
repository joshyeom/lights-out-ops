/** 소리 파일이 없을 때 쓰는 짧은 합성음 */
type Fn = (t: number, n: () => number) => number;
const env = (t: number, a: number, d: number): number => (t < a ? t / a : Math.exp(-(t - a) / d));
const TAU = Math.PI * 2;

function recipe(id: string): { len: number; f: Fn } {
  const s = (hz: number, t: number): number => Math.sin(TAU * hz * t);
  if (id.startsWith('step_metal')) return { len: 0.16, f: (t, n) => (s(420, t) * 0.4 + s(910, t) * 0.25 + n() * 0.3) * env(t, 0.002, 0.03) };
  if (id.startsWith('step_wet')) return { len: 0.17, f: (t, n) => (n() * 0.42 + s(520 - t * 1800, t) * 0.12) * env(t, 0.008, 0.045) };
  if (id.startsWith('step_wood')) return { len: 0.15, f: (t, n) => (s(170, t) * 0.55 + s(330, t) * 0.2 + n() * 0.2) * env(t, 0.002, 0.03) };
  if (id.startsWith('step_dirt')) return { len: 0.14, f: (t, n) => n() * 0.4 * env(t, 0.01, 0.03) };
  if (id.startsWith('step_')) return { len: 0.12, f: (t, n) => (n() * 0.35 + s(110, t) * 0.5) * env(t, 0.002, 0.025) };
  if (id.startsWith('hit_wall')) return { len: 0.2, f: (t, n) => (n() * 0.6 + s(1800 - t * 5000, t) * 0.2) * env(t, 0.001, 0.035) };
  // 무기마다 낮은 울림과 길이를 다르게 해 소리만 듣고도 구분되게 한다.
  const gun = (len: number, low: number, tail: number, hiss: number): { len: number; f: Fn } => ({ len, f: (t, n) => (n() * hiss + s(low - t * low * 0.8, t) * 0.8) * env(t, 0.001, tail) });
  switch (id) {
    case 'shot_smg': return gun(0.14, 210, 0.022, 0.42);
    case 'shot_shotgun': return gun(0.8, 62, 0.14, 1);
    case 'shot_dmr': return gun(0.7, 78, 0.1, 0.95);
    case 'shot_pistol_heavy': return gun(0.5, 105, 0.075, 0.85);
    case 'reload_smg': case 'reload_shotgun': case 'reload_dmr': case 'reload_pistol_heavy': { const hz = id === 'reload_shotgun' ? 620 : id === 'reload_dmr' ? 820 : 1400; return { len: 1, f: (t, n) => { const k = t < 0.3 ? t : t < 0.7 ? t - 0.3 : t - 0.7; return (n() * 0.4 + s(hz, t) * 0.18) * env(k, 0.001, 0.025); } }; }
    case 'smoke_hiss': return { len: 2.4, f: (t, n) => n() * 0.32 * Math.min(1, t * 12) * Math.exp(-t * 1.1) };
    case 'decoy_beep': return { len: 3, f: t => s(t % 0.5 < 0.25 ? 1760 : 1320, t) * 0.3 * env(t % 0.25, 0.004, 0.09) };
    case 'armor_hit': return { len: 0.4, f: (t, n) => (s(520, t) * 0.4 + s(1310, t) * 0.2 + n() * 0.35) * env(t, 0.001, 0.07) };
    case 'ui_select': return { len: 0.1, f: t => s(900, t) * 0.2 * env(t, 0.002, 0.025) };
    case 'ui_confirm': return { len: 0.28, f: t => s(t < 0.09 ? 740 : 1110, t) * 0.2 * env(t % 0.09, 0.002, 0.08) };
    case 'camera_detect': return { len: 0.6, f: t => s(1480, t) * 0.24 * env(t % 0.2, 0.002, 0.06) };
    case 'camera_break': return { len: 0.5, f: (t, n) => (n() * 0.4 + s(2600 + Math.sin(t * 160) * 1200, t) * 0.25) * env(t, 0.001, 0.09) };
    case 'thunder': { let l = 0; return { len: 3.2, f: (t, n) => { l += (n() - l) * 0.035; return l * 3.2 * env(t, 0.12, 0.9) * (1 + 0.5 * Math.sin(t * 13)); } }; }
    case 'amb_rain_loop': { let l = 0; return { len: 4, f: (_t, n) => { l += (n() - l) * 0.35; return l * 0.3 + n() * 0.05; } }; }
    case 'amb_house_loop': { let l = 0; return { len: 4, f: (t, n) => { l += (n() - l) * 0.012; return l * 0.5 + s(60, t) * 0.015; } }; }
    case 'shot_pistol_sup': return { len: 0.22, f: (t, n) => (n() * 0.5 + s(180 - t * 400, t) * 0.4) * env(t, 0.001, 0.03) };
    case 'shot_rifle': case 'shot_enemy': return { len: 0.45, f: (t, n) => (n() * 0.9 + s(90 - t * 90, t) * 0.7) * env(t, 0.001, 0.07) };
    case 'shell_drop': return { len: 0.25, f: t => s(3200, t) * 0.25 * env(t % 0.09, 0.001, 0.012) };
    case 'reload_pistol': case 'reload_rifle': return { len: 0.9, f: (t, n) => { const k = t < 0.3 ? t : t < 0.65 ? t - 0.3 : t - 0.65; return (n() * 0.4 + s(1200, t) * 0.15) * env(k, 0.001, 0.02); } };
    case 'dry_fire': case 'ui_tap': case 'flash_pin': return { len: 0.08, f: (t, n) => (s(1500, t) * 0.25 + n() * 0.2) * env(t, 0.001, 0.012) };
    case 'door_creak': return { len: 0.7, f: t => (((t * (70 + 40 * Math.sin(t * 9))) % 1) - 0.5) * 0.22 * env(t, 0.1, 0.3) };
    case 'door_kick': return { len: 0.5, f: (t, n) => (s(70 - t * 50, t) * 0.9 + n() * 0.5) * env(t, 0.001, 0.09) };
    case 'glass_break': case 'lamp_break': return { len: 0.5, f: (t, n) => (n() * 0.4 + s(3800 + Math.sin(t * 90) * 900, t) * 0.25) * env(t, 0.001, 0.1) };
    case 'flash_bang': return { len: 1.6, f: (t, n) => n() * env(t, 0.001, 0.14) + s(3600, t) * 0.18 * env(t, 0.05, 0.7) };
    case 'takedown': return { len: 0.6, f: (t, n) => n() * 0.25 * env(t % 0.3, 0.04, 0.08) + s(80, t) * 0.4 * env(t, 0.01, 0.1) };
    case 'body_drag': return { len: 0.6, f: (t, n) => n() * 0.14 * Math.sin((t / 0.6) * Math.PI) };
    case 'hit_flesh': return { len: 0.18, f: (t, n) => (s(120 - t * 200, t) * 0.7 + n() * 0.25) * env(t, 0.001, 0.035) };
    case 'nvg_on': return { len: 0.4, f: t => s(900 + t * 5200, t) * 0.14 * env(t, 0.02, 0.14) };
    case 'nvg_off': return { len: 0.25, f: t => s(2400 - t * 6000, t) * 0.14 * env(t, 0.01, 0.07) };
    case 'breaker_off': case 'breaker_on': return { len: 0.8, f: (t, n) => (n() * 0.5 + s(60, t) * 0.8) * env(t, 0.001, 0.05) + s(50, t) * 0.2 * env(t, 0.05, 0.3) };
    case 'defuse_loop': return { len: 1, f: t => s(1100, t) * 0.12 * env(t % 0.5, 0.002, 0.03) };
    case 'defuse_done': return { len: 0.7, f: t => s(t < 0.15 ? 880 : t < 0.3 ? 1100 : 1470, t) * 0.2 * env(t % 0.15, 0.005, 0.2) };
    case 'detect_rise': return { len: 0.5, f: t => s(330 + t * 260, t) * 0.18 * env(t, 0.12, 0.16) };
    case 'detect_alert': return { len: 0.7, f: t => (s(196, t) + s(277, t) + s(415, t)) * 0.16 * env(t, 0.004, 0.25) };
    case 'heartbeat_loop': return { len: 1, f: t => s(52, t) * (env(t, 0.01, 0.06) + 0.7 * env(Math.max(0, t - 0.26), 0.01, 0.06) * (t > 0.26 ? 1 : 0)) * 0.8 };
    case 'radio_open': return { len: 0.16, f: (t, n) => (n() * 0.2 + s(1400, t) * 0.1) * env(t, 0.005, 0.05) };
    case 'amb_yard_loop': { let l = 0; return { len: 4, f: (t, n) => { l += (n() - l) * 0.02; return l * (0.9 + 0.4 * Math.sin((t / 4) * TAU)); } }; }
    case 'amb_indoor_loop': { let l = 0; return { len: 4, f: (_t, n) => { l += (n() - l) * 0.015; return l * 0.5 + Math.sin(_t * TAU * 50) * 0.02; } }; }
    case 'bgm_title': case 'bgm_result': return { len: 8, f: t => (s(55, t) * 0.12 + s(82.5, t) * 0.07 + s(110, t) * 0.04 * (1 + Math.sin((t / 4) * TAU))) };
    case 'bgm_stealth': return { len: 8, f: t => s(46.25, t) * 0.13 + s(69.25, t) * 0.05 * (1 + Math.sin((t / 8) * TAU)) + s(554, t) * 0.03 * env(t % 4, 0.01, 0.5) };
    case 'bgm_tension': return { len: 8, f: t => s(46.25, t) * 0.12 + s(49, t) * 0.09 + s(92.5, t) * 0.16 * env(t % 1, 0.005, 0.12) };
    case 'bgm_combat': return { len: 4, f: (t, n) => s(55, t) * 0.3 * env(t % 0.5, 0.004, 0.12) + n() * 0.09 * env(t % 0.25, 0.001, 0.02) + s(t % 2 < 1 ? 110 : 98, t) * 0.08 };
    default: return { len: 0.1, f: t => s(700, t) * 0.12 * env(t, 0.002, 0.02) };
  }
}
export function synth(ctx: BaseAudioContext, id: string): AudioBuffer {
  const { len, f } = recipe(id), sr = Math.min(ctx.sampleRate, 48000), b = ctx.createBuffer(1, Math.ceil(len * sr), sr), d = b.getChannelData(0);
  let seed = 1; for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) | 0;
  const n = (): number => { seed = (Math.imul(seed, 1103515245) + 12345) | 0; return ((seed >>> 8) & 0xffff) / 32768 - 1; };
  for (let i = 0; i < d.length; i++) d[i] = Math.max(-1, Math.min(1, f(i / sr, n)));
  return b;
}
