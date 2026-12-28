import type { Match } from '../sim/Match';
import type { MatchView } from '../view/MatchView';
import type { Vec2 } from '../sim/core/math';

const FILES = ['big_kill', 'boss', 'coin', 'confirm', 'dash', 'downed', 'gem', 'hit', 'hurt', 'impact', 'kill', 'land', 'level_up', 'revive', 'shoot', 'ui'] as const;
type Sample = (typeof FILES)[number];
/** Which recording, pitch and loudness each cue uses. Unlisted spells fall back to a quiet dash. */
const CUES: Record<string, [Sample, number, number]> = {
  rockSpike: ['impact', 0.8, 0.35], bronzeBurst: ['gem', 0.55, 0.6], mountainSlam: ['boss', 0.7, 1], chargeStart: ['dash', 0.6, 0.6], impact: ['impact', 1, 0.6], bellow: ['boss', 1.2, 0.7], graveSpin: ['dash', 1.3, 0.35], openGrave: ['big_kill', 0.6, 0.9], burn: ['hurt', 1.4, 0.2],
  pillarBlast: ['impact', 0.6, 0.8], lob: ['shoot', 0.6, 0.4], rootsErupt: ['land', 0.7, 0.5], sporeBurst: ['downed', 0.8, 0.5], groveWrath: ['boss', 0.85, 0.9], splash: ['land', 1.2, 0.4], chainPull: ['dash', 0.8, 0.5], shockDash: ['dash', 1.5, 0.5], discharge: ['hit', 1.7, 0.4], bite: ['kill', 1.2, 0.5],
  chain: ['hit', 1.9, 0.5], overcharge: ['impact', 1.5, 0.5], skyBolt: ['impact', 1.3, 0.8], moonbeam: ['gem', 0.8, 0.5], moonStep: ['dash', 1.8, 0.3], bubble: ['gem', 0.6, 0.4], geyserBurst: ['land', 0.6, 0.7], 'boss.slam': ['boss', 0.6, 0.9], secondLife: ['revive', 0.7, 0.9], teleport: ['revive', 0.6, 0.4], teleportArrive: ['revive', 1.1, 0.6],
  heal: ['gem', 1, 0.3], blink: ['dash', 1.9, 0.4], frostNova: ['gem', 0.45, 0.7], starLance: ['big_kill', 1.3, 0.7], hex: ['downed', 1.5, 0.4], cleave: ['hit', 0.8, 0.15],
};

/** Listens to the match like any other view. Sounds fade with distance from the camera. */
export class Sound {
  private ctx: AudioContext | null = null; private out: GainNode | null = null; private readonly data = new Map<Sample, AudioBuffer>(); private readonly last = new Map<string, number>(); private music: HTMLAudioElement | null = null;
  volume = 0.6; musicVolume = 0.25; private view: MatchView | null = null;
  constructor(private readonly base = `${import.meta.env.BASE_URL}assets/audio/`) {}

  /** Browsers only allow sound after a click, so this is called from one. */
  async start(): Promise<void> {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      this.ctx = new AudioContext(); this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination); this.setVolume(this.volume, this.musicVolume);
      this.music = new Audio(`${this.base}theme.mp3`); this.music.loop = true; this.music.volume = this.musicVolume; void this.music.play().catch(() => {});
      await Promise.all(FILES.map(async (f) => this.data.set(f, await this.ctx!.decodeAudioData(await (await fetch(`${this.base}${f}.mp3`)).arrayBuffer()))));
    } catch { /* The game is fully playable in silence. */ }
  }
  setVolume(v: number, m: number): void { this.volume = v; this.musicVolume = m; if (this.out) this.out.gain.value = v; if (this.music) this.music.volume = m; }

  play(s: Sample, rate = 1, gain = 1, pos?: Vec2): void {
    const c = this.ctx, b = this.data.get(s); if (!c || !b || !this.out) return; let pan = 0;
    if (pos && this.view) { const cam = this.view.camera, dx = pos.x / 80 - cam.x, d = Math.hypot(dx, pos.y / 80 - cam.z); gain *= Math.max(0, 1 - d / 24); pan = Math.max(-0.7, Math.min(0.7, dx / 18)); }
    const key = s + Math.round(rate * 4); if (gain < 0.02 || c.currentTime - (this.last.get(key) ?? -9) < 0.05) return; this.last.set(key, c.currentTime);
    const n = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); n.buffer = b; n.playbackRate.value = rate * (0.94 + Math.random() * 0.12); g.gain.value = gain; p.pan.value = pan; n.connect(g).connect(p).connect(this.out); n.start();
  }
  follow(match: Match, view: MatchView): void {
    this.view = view; const ev = match.game.events, me = match.player;
    ev.on('fx', (e) => { const c = CUES[e.name] ?? ['dash', 1.1, 0.2]; if (view.canSee(e.unit ?? me!)) this.play(c[0], c[1], c[2], e.pos); });
    ev.on('attackLanded', ({ unit, target }) => this.play('hit', target.isStructure ? 0.55 : 1, unit === me ? 0.5 : unit.kind === 'hero' ? 0.22 : 0.07, target.pos)); ev.on('projectileSpawned', ({ projectile: p }) => this.play('shoot', p.spec.source.isStructure ? 0.55 : p.spec.isAttack ? 1.3 : 0.7, p.spec.source === me ? 0.35 : p.spec.isAttack ? 0.08 : 0.4, p.pos));
    ev.on('gold', ({ hero, reason }) => { if (hero === me) this.play('coin', reason === 'kill' ? 0.8 : 1.1, reason === 'kill' ? 0.8 : 0.35); }); ev.on('levelUp', ({ hero }) => { if (hero === me) this.play('level_up', 1, 0.7); });
    ev.on('heroKilled', ({ victim, killer }) => { if (victim === me) this.play('downed', 0.6, 1); else if (killer === me) this.play('big_kill', 1, 0.9); else this.play('kill', 0.7, 0.5); });
    ev.on('buildingDestroyed', () => this.play('boss', 0.5, 0.8)); ev.on('damage', ({ target, amount }) => { if (target === me && amount > 60) this.play('hurt', 1, 0.4); });
  }
}
