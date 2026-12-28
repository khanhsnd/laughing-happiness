import type { Match } from '../sim/Match';
import type { MatchView } from '../view/MatchView';
import type { Vec2 } from '../sim/core/math';
import type { Unit } from '../sim/units/Unit';
import { ALIAS, BEDS, SHOTS, SOUNDS } from './soundbook';
import { RATE, render } from './synth';

type Bed = keyof typeof BEDS;
const BED_SECONDS = 8;

/** Listens to the match like any other view. Sounds come from the soundbook and fade with distance from the camera. */
export class Sound {
  private ctx: AudioContext | null = null; private out!: GainNode; private readonly data = new Map<string, AudioBuffer>(); private readonly last = new Map<string, number>();
  private music: HTMLAudioElement | null = null; private readonly beds = new Map<Bed, GainNode>(); private view: MatchView | null = null; private voices = 0;
  volume = 0.6; musicVolume = 0.2;
  constructor(private readonly base = `${import.meta.env.BASE_URL}assets/audio/`) {}

  /** Browsers only allow sound after a click, so this is called from one. */
  async start(): Promise<void> {
    if (this.ctx) { void this.ctx.resume(); return; }
    try {
      const c = (this.ctx = new AudioContext()), squash = c.createDynamicsCompressor(); this.out = c.createGain(); squash.threshold.value = -16; squash.ratio.value = 5; this.out.connect(squash).connect(c.destination); this.setVolume(this.volume, this.musicVolume);
      this.music = new Audio(`${this.base}theme.mp3`); this.music.loop = true; this.music.volume = this.musicVolume; void this.music.play().catch(() => {});
      // A short batch between frames: the picture keeps moving, and a slow computer still has its sounds before the first wave.
      let since = performance.now(); for (const id of Object.keys(SOUNDS)) { await this.prepare(id); if (performance.now() - since > 25) { await new Promise((r) => setTimeout(r, 0)); since = performance.now(); } }
      for (const b of Object.keys(BEDS) as Bed[]) { this.lay(b); await new Promise((r) => setTimeout(r, 0)); }
    } catch { /* The game is fully playable in silence. */ }
  }
  private async prepare(id: string): Promise<void> {
    const s = SOUNDS[id], c = this.ctx!; if (this.data.has(id)) return;
    if (s.file) { this.data.set(id, await c.decodeAudioData(await (await fetch(this.base + s.file)).arrayBuffer())); return; }
    this.data.set(id, this.buffer(render(s.make!(), s.seconds ?? 1)));
  }
  private buffer(d: Float32Array<ArrayBuffer>): AudioBuffer { const b = this.ctx!.createBuffer(1, d.length, RATE); b.copyToChannel(d, 0); return b; }
  /** A loop whose end melts into its start. */
  private lay(id: Bed): void {
    const c = this.ctx!, raw = render(BEDS[id](), BED_SECONDS + 1), n = BED_SECONDS * RATE, d = raw.slice(0, n); for (let i = 0; i < RATE; i++) { const k = i / RATE; d[i] = raw[i] * k + raw[n + i] * (1 - k); }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buffer(d); s.loop = true; g.gain.value = 0; s.connect(g).connect(this.out); s.start(); this.beds.set(id, g);
  }
  /** Stops every sound where it is, and picks up from there. */
  hush(on: boolean): void { if (on) { void this.ctx?.suspend(); this.music?.pause(); } else { void this.ctx?.resume(); void this.music?.play().catch(() => {}); } }
  setVolume(v: number, m: number): void { this.volume = v; this.musicVolume = m; if (this.ctx) this.out.gain.value = v; if (this.music) this.music.volume = m; }

  play(name: string, pos?: Vec2, gain = 1, rate = 1): void {
    const c = this.ctx, id = name in SOUNDS ? name : ALIAS[name] ?? '', b = this.data.get(id); if (!c || c.state !== 'running' || !b || this.voices > 40) return; let pan = 0; gain *= SOUNDS[id].gain;
    if (pos) { if (!this.view) return; const cam = this.view.camera, dx = pos.x / 80 - cam.x, d = Math.hypot(dx, pos.y / 80 - cam.z); gain *= Math.max(0, 1 - d / 36) ** 1.3; pan = Math.max(-0.7, Math.min(0.7, dx / 28)); }
    if (gain < 0.012 || c.currentTime - (this.last.get(id) ?? -9) < 0.045) return; this.last.set(id, c.currentTime);
    const n = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); n.buffer = b; n.playbackRate.value = (SOUNDS[id].rate ?? 1) * rate * (pos ? 0.93 + Math.random() * 0.14 : 1); g.gain.value = gain; p.pan.value = pan; n.connect(g).connect(p).connect(this.out); this.voices++; n.onended = () => { this.voices--; }; n.start();
  }
  /** Crossfades the background as the camera travels between the two lands. */
  update(): void {
    const c = this.ctx, v = this.view; if (!c || !v || !this.beds.size) return; const side = Math.max(-1, Math.min(1, (v.camera.x - v.camera.z) / 30)), river = Math.max(0, 1 - Math.abs(v.camera.x - v.camera.z) / 22);
    for (const [k, g] of this.beds) g.gain.setTargetAtTime(k === 'river' ? river * 0.12 : Math.max(0, k === 'deep' ? side : -side) * 0.16, c.currentTime, 0.6);
  }

  follow(match: Match, view: MatchView): void {
    this.view = view; const ev = match.game.events, me = match.player!, heard = (u?: Unit): boolean => !u || view.canSee(u), mine = (u: Unit | null): number => (u === me ? 1 : u?.kind === 'hero' ? 0.6 : 0.22);
    ev.on('fx', (e) => { if (heard(e.unit)) this.play(e.name, e.pos); });
    ev.on('zoneSpawned', ({ zone: z }) => { if (z.spec.visual) this.play(z.spec.visual, z.pos); });
    ev.on('projectileSpawned', ({ projectile: p }) => { const s = p.spec; if (heard(s.source)) this.play(s.isAttack ? SHOTS.find(([r]) => r.test(s.visual))![1] : s.visual, p.pos, s.isAttack ? mine(s.source) : 1); });
    ev.on('abilityCast', ({ unit, ability }) => { if (heard(unit) && ability.def.id === 'stonefather.skin') this.play('bronzeStart', unit.pos); });
    ev.on('attackStart', ({ unit }) => { if (!unit.isRanged && heard(unit)) this.play('swing', unit.pos, mine(unit)); });
    ev.on('attackLanded', ({ unit, target }) => this.play(target.isStructure ? 'hitStone' : target.stats.armor > 8 ? 'hitMetal' : 'hitFlesh', target.pos, mine(unit)));
    ev.on('damage', ({ target, source, amount, crit }) => { if (crit && (source === me || target === me)) this.play('crit', target.pos); if (target === me && amount > 50) this.play('hurt', undefined, Math.min(1.4, amount / 160)); });
    ev.on('gold', ({ hero, reason }) => { if (hero === me) this.play(reason === 'kill' ? 'killGold' : 'lastHit'); }); ev.on('deny', ({ unit, by }) => { if (by === me) this.play('deny', unit.pos); });
    ev.on('levelUp', ({ hero }) => { if (hero === me) this.play('levelUp'); }); ev.on('runeTaken', ({ hero }) => this.play('rune', hero.pos)); ev.on('unitDied', ({ unit }) => { if (unit.kind === 'creep' && heard(unit)) this.play('creepDeath', unit.pos); });
    ev.on('heroKilled', ({ victim, killer }) => { if (victim === me) this.play('death'); else if (killer === me && me.score.streak >= 3) this.play('multi'); else this.play(victim.team === me.team ? 'bad' : 'kill', undefined, killer === me ? 1.2 : 0.6); });
    ev.on('buildingDestroyed', ({ unit }) => { this.play('collapse', unit.pos); this.play(unit.team === me.team ? 'bad' : 'kill', undefined, 0.8); }); ev.on('gameOver', ({ winner }) => this.play(winner === me.team ? 'victory' : 'defeat'));
    let horn = false; ev.on('unitSpawned', ({ unit }) => { if (!horn && unit.kind === 'creep') { horn = true; this.play('warHorn'); } if (unit.kind === 'boss') this.play('boss.roar', undefined, 0.6); });
  }
}
