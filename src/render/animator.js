import { damp, clamp, TAU, smooth } from '../core/math.js';

/** Base animator: collects target angles each frame and eases bones towards them. */
class Animator {
  constructor(bones) { this.b = bones; this.t = Math.random() * 10; this.phase = 0; this.action = null; this.side = 1; this.keys = Object.keys(bones); this.target = {}; for (const k of this.keys) this.target[k] = [0, 0, 0]; this.lift = 0; }
  play(kind, dur) { this.action = { kind, dur, t: 0 }; this.side *= -1; }
  set(k, x = 0, y = 0, z = 0) { const t = this.target[k]; if (t) { t[0] = x; t[1] = y; t[2] = z; } }
  add(k, x = 0, y = 0, z = 0) { const t = this.target[k]; if (t) { t[0] += x; t[1] += y; t[2] += z; } }
  update(dt, speed, dirZ = 1) {
    this.t += dt; this.phase += dt * speed * 2.1;
    for (const k of this.keys) this.set(k);
    this.lift = 0; this.rate = 16;
    this.base(speed, dirZ);
    if (this.action) { const a = this.action; a.t += dt; if (a.t >= a.dur) this.action = null; else this.act(a.kind, a.t / a.dur); }
    for (const k of this.keys) { const r = this.b[k].rotation, t = this.target[k], h = this.b[k].userData.home; r.x = damp(r.x, t[0], this.rate, dt); r.y = damp(r.y, t[1], this.rate, dt); r.z = damp(r.z, t[2], this.rate, dt); if (k === 'hips') this.b.hips.position.y = damp(this.b.hips.position.y, h.y + this.lift, 18, dt); }
    if (this.spin !== undefined) { this.b.root.rotation.y = this.spin; this.spin = undefined; } else if (Math.abs(this.b.root.rotation.y) > 4) this.b.root.rotation.y = 0;
  }
  cloth(speed) { const w = Math.sin(this.t * 3.1) * 0.05 + Math.sin(this.phase * 2) * 0.07 * Math.min(1, speed / 4), f = Math.min(1.1, speed * 0.11); this.set('cape1', 0.12 + f * 0.75 + w); this.set('cape2', f * 0.25 + w * 1.6, 0, Math.sin(this.t * 2.2) * 0.04); this.set('cape3', -f * 0.15 + w * 2.6, 0, Math.sin(this.t * 2.7) * 0.07); }
  wings(open = 0) { const f = Math.sin(this.t * 2.4) * 0.14 + open; this.set('wingL', 0, -0.35 - f, 0); this.set('wingR', 0, 0.35 + f, 0); }
}

export class HumanoidAnimator extends Animator {
  base(speed, dirZ) {
    const run = clamp(speed / 5), s = Math.sin(this.phase), c = Math.cos(this.phase), br = Math.sin(this.t * 1.8) * 0.03, d = dirZ < -0.3 ? -1 : 1;
    this.set('spine', 0.05 + run * 0.2 * d + br, s * 0.14 * run); this.set('head', -run * 0.14 * d - br, -s * 0.1 * run);
    this.set('armL', -0.12 + s * 0.75 * run, 0, 0.16); this.set('foreL', -0.35 - run * 0.6);
    this.set('armR', -0.25 - s * 0.55 * run, 0, -0.18); this.set('foreR', -0.95 - run * 0.25);
    this.set('legL', -s * 0.85 * run * d - 0.04, 0, 0.05); this.set('legR', s * 0.85 * run * d - 0.04, 0, -0.05);
    this.set('shinL', Math.max(0.06, c * d) * 1.15 * run + 0.06); this.set('shinR', Math.max(0.06, -c * d) * 1.15 * run + 0.06);
    this.lift = Math.abs(c) * 0.07 * run - run * 0.05 + br * 0.3; this.cloth(speed); this.wings(run * 0.25);
  }
  act(kind, p) {
    this.rate = 30; const wind = smooth(0, 0.35, p), hit = smooth(0.35, 0.58, p), out = 1 - smooth(0.75, 1, p), s = this.side;
    switch (kind) {
      case 'swing': { const y = (s * 1.05 * wind - s * 2.1 * hit) * out; this.add('spine', 0.18 * hit * out, y); this.add('head', 0, -y * 0.6); this.set('armR', -1.45 * out - 0.2, 0, -0.18 + (s * 0.5 - s * 1.0 * hit) * out); this.set('foreR', -0.3); this.add('armL', 0.4 * out, 0, 0.5 * out); break; }
      case 'slam': { const a = -2.9 * wind + 2.3 * hit; this.set('armR', a * out, 0, 0.15); this.set('armL', a * out, 0, -0.15); this.set('foreR', -0.5); this.set('foreL', -0.5); this.add('spine', (-0.35 * wind + 0.95 * hit) * out); this.lift += (0.12 * wind - 0.32 * hit) * out; break; }
      case 'cast': { const a = (-1.1 * wind - 0.55 * hit) * out; this.set('armR', a - 0.2, 0, -0.1); this.set('foreR', -0.55 + hit * 0.3); this.set('armL', a - 0.15, 0, 0.35); this.set('foreL', -0.3); this.add('spine', (-0.18 * wind + 0.32 * hit) * out); break; }
      case 'raise': { this.set('armR', -2.7 * out, 0, -0.2); this.set('armL', -2.6 * out, 0, 0.35); this.set('foreR', -0.1); this.set('foreL', -0.1); this.add('spine', -0.22 * out); this.add('head', -0.35 * out); this.wings(0.9); break; }
      case 'shoot': { this.add('spine', 0, -0.75 * out); this.add('head', 0, 0.7 * out); this.set('armL', -1.55 * out, 0.65 * out, 0.1); this.set('foreL', 0); this.set('armR', -1.5 * out, -0.35 * out - 0.4 * wind * (1 - hit), 0); this.set('foreR', (-1.9 * wind + 1.2 * hit) * out - 0.3); break; }
      case 'spin': { this.spin = p * TAU * 3; this.set('armR', -1.5, 0, -0.7); this.set('foreR', 0.05); this.set('armL', -1.2, 0, 0.9); this.add('spine', 0.2); break; }
      case 'roll': { this.rate = 60; this.set('root', 0); this.b.hips.rotation.x = p * TAU * (p < 1 ? 1 : 0); this.target.hips[0] = p * TAU; this.set('spine', 0.9); this.set('legL', -1.6); this.set('legR', -1.6); this.set('shinL', 1.9); this.set('shinR', 1.9); this.set('armL', -1.1); this.set('armR', -1.1); this.lift = -0.42; if (p > 0.92) { this.b.hips.rotation.x = 0; this.target.hips[0] = 0; } break; }
      case 'leap': { this.lift = 0; this.set('armR', -2.8 * (1 - smooth(0.7, 0.95, p)), 0, 0.1); this.set('armL', -2.6 * (1 - smooth(0.7, 0.95, p)), 0, -0.1); this.add('spine', -0.3 + 1.1 * smooth(0.7, 0.95, p)); this.set('legL', -0.9); this.set('legR', 0.4); this.set('shinL', 1.2); this.set('shinR', 0.9); this.wings(1); break; }
      case 'hit': this.add('spine', -0.4 * (1 - p), 0.3 * s * (1 - p)); break;
      case 'die': this.rate = 9; this.set('hips', -1.45 * smooth(0, 0.35, p)); this.lift = -0.78 * smooth(0.05, 0.4, p); this.set('armL', -0.4, 0, 1.3); this.set('armR', -0.4, 0, -1.3); this.set('legL', -0.3, 0, 0.3); this.set('legR', 0.1, 0, -0.2); this.set('head', -0.3, 0.5); break;
      default:
    }
  }
}

export class FloatAnimator extends HumanoidAnimator {
  base(speed) {
    super.base(0, 1); this.lift = 0.38 + Math.sin(this.t * 2) * 0.12; const f = clamp(speed / 5);
    this.add('spine', f * 0.35); this.set('armL', -0.5 - f * 0.5, 0, 0.5 + Math.sin(this.t * 1.7) * 0.1); this.set('armR', -0.5 - f * 0.5, 0, -0.5 - Math.sin(this.t * 1.9) * 0.1);
    this.set('foreL', -0.7); this.set('foreR', -0.7); this.cloth(speed + 1.5); this.wings(0.1);
  }
}

export class BeastAnimator extends Animator {
  base(speed) {
    const r = clamp(speed / 6), s = Math.sin(this.phase * 1.1), c = Math.cos(this.phase * 1.1), br = Math.sin(this.t * 2.5) * 0.03;
    this.set('armL', -s * r); this.set('armR', -(s * 0.7 + c * 0.5) * r); this.set('foreL', 0.2 + Math.max(0, c) * r); this.set('foreR', 0.2 + Math.max(0, -s) * r);
    this.set('legL', s * r * 0.9 + 0.15); this.set('legR', (s * 0.7 - c * 0.5) * r + 0.15); this.set('shinL', -0.3 - Math.max(0, s) * r); this.set('shinR', -0.3 - Math.max(0, c) * r);
    this.set('spine', s * 0.14 * r + br); this.set('head', 0.12 - s * 0.14 * r, Math.sin(this.t * 0.9) * 0.2 * (1 - r)); this.set('tail', 0.2 + br * 4, Math.sin(this.t * 4) * 0.4); this.lift = Math.abs(c) * 0.13 * r;
  }
  act(kind, p) {
    this.rate = 26; const w = smooth(0, 0.35, p), h = smooth(0.35, 0.55, p), o = 1 - smooth(0.7, 1, p);
    if (kind === 'die') { this.set('hips', 0, 0, 1.5 * smooth(0, 0.3, p)); this.lift = -0.5 * smooth(0, 0.35, p); this.set('head', -0.5); return; }
    this.add('spine', (-0.5 * w + 0.65 * h) * o); this.add('head', (-0.4 * w + 0.7 * h) * o); this.add('armL', (-1.1 * w + 0.5 * h) * o); this.add('armR', (-1.1 * w + 0.5 * h) * o);
  }
}
export const Animators = { humanoid: HumanoidAnimator, float: FloatAnimator, beast: BeastAnimator };
