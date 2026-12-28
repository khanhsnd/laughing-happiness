import { vec, type Vec2 } from '../../sim/core/math';
import type { FxKit } from '../../view/fx/FxKit';
import type { StackSource, ZoneSkin } from '../types';
import * as P from './props';

export const rockSpikes = [1, 2, 3].map((s) => P.spike(s)), lavaSpikes = [4, 5].map((s) => P.spike(s, ['2b1d14', '3d0f10', '4a2f1c'], 'ff9a3c')), iceSpikes = [6, 7].map((s) => P.spike(s, ['56759a', '8ea9bd', 'c0dfc8', '8fd0ff'])), reefSpikes = [8, 9].map((s) => P.spike(s, ['2e6660', '4f8f80', '86bda6', 'c0dfc8']));
export const chunk = P.pebbles(9, ['6e4526', '94623a', '55504e']);
export const any = <V>(l: V[]): V => l[Math.floor(Math.random() * l.length)];
export const polar = (p: Vec2, a: number, r: number): Vec2 => vec(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
/** Slices of the ground thrown up around a point, then falling apart again. */
export const crown = (k: FxKit, pos: Vec2, src: StackSource[], n: number, r: number, scale: number, life: number, delay = 0): void => { for (let i = 0; i < n; i++) k.stack({ source: any(src), pos: polar(pos, (i / n) * 6.283 + Math.random() * 0.3, r), life, grow: 0.13, fall: 0.45, delay: delay + Math.random() * 0.05, scale: scale * (0.75 + Math.random() * 0.5) }); };
export const ring = (k: FxKit, pos: Vec2, radius: number, a: string, b: string, life = 0.45): void => { k.decal({ pos, radius, kind: 'ring', a, b, life }); };
export const VIOLET = [0.85, 0.5, 1.2] as const, RED = [1.2, 0.5, 0.18] as const, SEA = [0.25, 1, 0.85] as const, BLUE = [0.6, 0.85, 1.4] as const, GREEN = [0.6, 1, 0.35] as const, GOLD = [1.1, 0.8, 0.3] as const;

/** Repeats something at a steady rate while a zone lasts. */
export const every = (s: number, fn: () => void): ((dt: number) => void) => { let t = 0; return (dt) => { t += dt; while (t >= s) { t -= s; fn(); } }; };
export const floor = (k: FxKit, z: Parameters<ZoneSkin>[1], kind: 'cracks' | 'swirl' | 'runes' | 'roots' | 'net' | 'pool' | 'warn' | 'select' | 'scorch' | 'sun' | 'frost' | 'ink' | 'rays', a: string, b: string, spin = 0, scale = 1) => k.decal({ pos: () => z.pos, radius: z.spec.radius * scale, kind, a, b, life: z.life, spin });
