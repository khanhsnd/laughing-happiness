/** Small building blocks for making sounds out of nothing. Every sound is computed once, then replayed. */
export const RATE = 22050;
export type Voice = (t: number, d: number) => number;
const TAU = Math.PI * 2;
let seed = 7; const white = (): number => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };

export const sine = (f: number | ((t: number) => number)): Voice => { let p = 0; return (t) => { p += (typeof f === 'number' ? f : f(t)) / RATE; return Math.sin(TAU * p); }; };
export const square = (f: number | ((t: number) => number), duty = 0.5): Voice => { let p = 0; return (t) => { p += (typeof f === 'number' ? f : f(t)) / RATE; return p % 1 < duty ? 0.6 : -0.6; }; };
/** Noise kept between two frequencies; both may move with time. */
export const noise = (low: number | ((t: number) => number), high: number | ((t: number) => number)): Voice => { let a = 0, b = 0; return (t) => { const h = typeof high === 'number' ? high : high(t), l = typeof low === 'number' ? low : low(t), n = white(); a += (n - a) * Math.min(1, (TAU * h) / RATE); b += (a - b) * Math.min(1, (TAU * l) / RATE); return (a - b) * 2.2; }; };
/** Noise that jumps in steps, like old sound chips. */
export const crunch = (hold: number | ((t: number) => number)): Voice => { let v = 0, n = 0; return (t) => { if (--n <= 0) { v = white(); n = typeof hold === 'number' ? hold : hold(t); } return v * 0.8; }; };
/** Random clicks, for fire, breaking stone and rain. */
export const crackle = (perSecond: number, ring = 0.004): Voice => { let v = 0; return () => { if (Math.abs(white()) < perSecond / RATE) v = white() > 0 ? 1 : -1; v *= Math.exp(-1 / (RATE * ring)); return v; }; };
export const pluck = (attack: number, decay: number): Voice => (t) => Math.min(1, t / attack) * Math.exp(-Math.max(0, t - attack) / decay);
export const swell = (peak: number): Voice => (t, d) => (t < peak * d ? (t / (peak * d)) ** 2 : ((d - t) / (d * (1 - peak))) ** 1.5);
export const at = (start: number, v: Voice): Voice => (t, d) => (t < start ? 0 : v(t - start, d - start));
export const mul = (...v: Voice[]): Voice => (t, d) => v.reduce((x, f) => x * f(t, d), 1);
export const mix = (...v: [number, Voice][]): Voice => (t, d) => v.reduce((x, [g, f]) => x + g * f(t, d), 0);
export const fall = (from: number, to: number, time: number) => (t: number): number => to + (from - to) * Math.exp(-t / time);
export const notes = (step: number, ...f: number[]): Voice => mix(...f.map((x, i): [number, Voice] => [0.5, at(i * step, mul(mix([0.6, square(x, 0.25)], [0.5, sine(x)]), pluck(0.004, step * 1.8)))]));

/** Renders, softens clipping, levels the loudness and fades the end so nothing clicks. */
export function render(v: Voice, seconds: number): Float32Array<ArrayBuffer> {
  const n = Math.floor(seconds * RATE), o = new Float32Array(n); let peak = 0.001;
  for (let i = 0; i < n; i++) { const t = i / RATE; o[i] = Math.tanh(v(t, seconds) * 1.3) * Math.min(1, (n - i) / (RATE * 0.02)); peak = Math.max(peak, Math.abs(o[i])); }
  for (let i = 0; i < n; i++) o[i] = (o[i] / peak) * 0.8; return o;
}
