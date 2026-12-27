export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Frame-rate independent smoothing. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const chance = (p) => Math.random() < p;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const polar = (o, yaw, d) => ({ x: o.x + Math.sin(yaw) * d, z: o.z + Math.cos(yaw) * d });

export function weighted(entries) {
  let roll = Math.random() * entries.reduce((s, e) => s + e.weight, 0);
  for (const e of entries) if ((roll -= e.weight) <= 0) return e;
  return entries[entries.length - 1];
}

/** Small seeded generator, used where output has to be repeatable. */
export class Rng {
  constructor(seed = 1) { this.s = seed >>> 0; }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + this.next() * (b - a); }
}
