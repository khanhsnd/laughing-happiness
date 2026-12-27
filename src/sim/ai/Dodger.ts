import type { Vec2 } from '../core/math';
import { dist, distToSegment } from '../core/math';
import type { BotContext } from './BotContext';

/** Spots skillshots and marked ground about to hit, and finds the way out. */
export class Dodger {
  private readonly judged = new Map<string, { dodge: boolean; from: number }>();

  /** A point to run to, or null when nothing threatens. */
  escape(c: BotContext): Vec2 | null {
    const me = c.me, g = c.game;
    if (this.judged.size > 80) this.judged.clear();
    for (const p of g.projectiles) {
      const s = p.spec;
      if (!p.linear || s.source.team === me.team || !s.dir) continue;
      const left = (s.distance ?? 1000) - p.travelled, d = dist(p.pos, me.pos), r = (s.radius ?? 100) + me.radius + 25;
      if (d > left + r || d / s.speed > 1.1) continue;
      const ahead = (me.pos.x - p.pos.x) * s.dir.x + (me.pos.y - p.pos.y) * s.dir.y;
      if (ahead < 0) continue;
      if (distToSegment(me.pos, p.pos, { x: p.pos.x + s.dir.x * left, y: p.pos.y + s.dir.y * left }) > r) continue;
      if (!this.worthIt(`p${p.id}`, c)) continue;
      const side = (me.pos.x - p.pos.x) * -s.dir.y + (me.pos.y - p.pos.y) * s.dir.x >= 0 ? 1 : -1;
      return { x: me.pos.x - s.dir.y * side * (r + 60), y: me.pos.y + s.dir.x * side * (r + 60) };
    }
    for (const z of g.zones) {
      if (!z.spec.dangerous || z.spec.source.team === me.team || z.spec.follow === me) continue;
      const d = dist(z.pos, me.pos), r = z.spec.radius + me.radius;
      if (d > r || (z.age > z.delay && !z.spec.interval)) continue;
      if (z.spec.interval && c.fighting && c.hp > 0.5 && z.age > z.delay + 0.3 && z.spec.radius > 400) continue;
      if (!this.worthIt(`z${z.id}`, c)) continue;
      const a = d < 5 ? Math.atan2(c.home.y - me.pos.y, c.home.x - me.pos.x) : Math.atan2(me.pos.y - z.pos.y, me.pos.x - z.pos.x);
      return { x: z.pos.x + Math.cos(a) * (r + 60), y: z.pos.y + Math.sin(a) * (r + 60) };
    }
    return null;
  }
  /** One roll per threat, and nobody reacts before their reaction time. */
  private worthIt(key: string, c: BotContext): boolean {
    let j = this.judged.get(key);
    if (!j) this.judged.set(key, (j = { dodge: c.game.rng.chance(c.difficulty.dodge), from: c.game.time + c.difficulty.reaction }));
    return j.dodge && c.game.time >= j.from;
  }
}
