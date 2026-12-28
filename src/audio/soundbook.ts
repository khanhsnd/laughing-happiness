import { at, crackle, crunch, fall, mix, mul, noise, notes, pluck, sine, square, swell, type Voice } from './synth';

/** How a cue sounds: a file from assets/audio, or a voice made in code. Swap an entry to change a sound; nothing else refers to it. */
export interface SoundSpec { make?: () => Voice; file?: string; seconds?: number; gain: number; /** Playback speed; also shifts pitch. */ rate?: number }
const S = (seconds: number, gain: number, make: () => Voice): SoundSpec => ({ seconds, gain, make });

// Materials. Each hero is built from one or two of them, so a kit sounds like it belongs to one body.
const thud = (f = 70, d = 0.16) => mul(sine(fall(f * 3, f, 0.03)), pluck(0.002, d));
const rock = (d = 0.25, tone = 900) => mul(mix([1, noise(60, tone)], [0.7, crackle(160, 0.006)]), pluck(0.004, d));
const bronze = (f = 220, d = 0.7) => mul(mix([0.5, sine(f)], [0.35, sine(f * 2.76)], [0.22, sine(f * 5.4)], [0.12, sine(f * 8.93)]), pluck(0.002, d));
const fire = (d = 0.4) => mul(mix([1, noise(200, fall(3200, 500, d))], [0.6, crackle(90, 0.003)]), pluck(0.03, d));
const water = (d = 0.4, up = false) => mul(mix([1, noise(250, up ? (t) => 700 + t * 3800 : fall(4200, 600, d))], [0.35, sine((t) => 420 + 160 * Math.sin(t * 47) + 90 * Math.sin(t * 113))]), pluck(0.02, d));
const bolt = (d = 0.3) => mul(mix([1, crunch((t) => 2 + t * 40)], [0.5, square((t) => 90 + 1800 * Math.exp(-t * 26), 0.2)]), pluck(0.001, d));
const moon = (f = 660, d = 0.8) => mul(mix([0.5, sine(f)], [0.35, sine(f * 1.5)], [0.25, sine(f * 2.01)], [0.12, sine(f * 3.02)]), pluck(0.012, d));
const wood = (d = 0.2) => mul(mix([1, crackle(320, 0.012)], [0.6, noise(120, 700)]), pluck(0.01, d));
const whoosh = (low: number, high: number) => mul(noise((t) => low * (1 + t), (t) => high * (1 + t * 1.5)), swell(0.35));
const horn = (f: number) => mul(mix([0.6, square((t) => f * (1 + 0.012 * Math.sin(t * 34)), 0.35)], [0.6, sine(f / 2)]), swell(0.25));

export const SOUNDS: Record<string, SoundSpec> = {
  // Stonefather
  rockSpike: S(0.4, 0.4, () => mix([1, rock(0.13)], [0.8, thud(58, 0.12)])), bronzeStart: S(0.9, 0.5, () => bronze(196, 0.5)), bronzeBurst: S(1.1, 0.7, () => mix([1, bronze(131, 0.5)], [0.9, rock(0.2, 2200)], [0.7, thud(50, 0.25)])), lavaField: S(1.4, 0.6, () => mix([0.9, fire(0.6)], [0.8, rock(0.35, 500)], [0.5, thud(42, 0.5)])),
  leap: S(0.6, 0.5, () => whoosh(120, 900)), mountainSlam: S(1.9, 1.3, () => mix([1.3, thud(34, 0.7)], [1, rock(0.6, 1300)], [0.5, at(0.09, rock(0.8, 500))], [0.3, bronze(98, 0.8)])),
  // Gravetusk
  chargeStart: S(0.8, 0.8, () => mix([1, horn(155)], [0.5, rock(0.4, 400)])), impact: S(0.45, 0.8, () => mix([1, thud(55, 0.16)], [0.8, rock(0.14, 1800)])), bellow: S(1.2, 1, () => mix([1, horn(98)], [0.6, horn(147)], [0.3, noise(80, 500)])), graveSpin: S(0.4, 0.4, () => mix([1, whoosh(300, 2200)], [0.4, bronze(520, 0.12)])), openGrave: S(1.7, 1.2, () => mix([1.1, thud(30, 0.8)], [0.9, rock(0.7, 600)], [0.6, horn(58)])),
  // Emberwing
  fireWave: S(0.9, 0.6, () => mul(noise(180, (t) => 900 + 2600 * Math.sin(Math.min(1, t * 1.4) * 3.1)), swell(0.3))), burn: S(0.35, 0.22, () => fire(0.12)), pillarBlast: S(0.9, 0.85, () => mix([1, fire(0.35)], [0.9, thud(48, 0.3)])), phoenix: S(1.8, 1.1, () => mix([0.8, mul(noise(260, 2600), swell(0.3))], [0.5, mul(sine((t) => 980 + 420 * Math.sin(t * 5) + 30 * Math.sin(t * 60)), swell(0.2))], [0.4, crackle(120, 0.004)])),
  // Thornshot
  greatArrow: S(0.7, 0.8, () => mix([1, mul(square(fall(620, 110, 0.05), 0.3), pluck(0.001, 0.08))], [0.9, at(0.03, whoosh(600, 4200))])), lob: S(0.4, 0.4, () => whoosh(200, 1300)), rootsErupt: S(0.6, 0.6, () => mix([1, wood(0.25)], [0.6, thud(75, 0.12)])), thornStorm: S(1.1, 0.7, () => mix([0.7, crackle(55, 0.012)], [0.8, whoosh(500, 3800)])),
  // Rootcaller
  bark: S(0.7, 0.45, () => mix([0.9, wood(0.3)], [0.4, moon(330, 0.4)])), sporeBurst: S(0.6, 0.6, () => mix([1, mul(noise(90, 900), pluck(0.004, 0.2))], [0.5, mul(sine(fall(500, 120, 0.09)), pluck(0.002, 0.2))])), groveWrath: S(1.9, 1.1, () => mix([1, wood(0.9)], [1, thud(36, 0.8)], [0.5, horn(73)])),
  // Drowned King
  trident: S(0.55, 0.6, () => mix([1, whoosh(500, 3600)], [0.4, bronze(440, 0.2)])), chainPull: S(0.5, 0.6, () => mix([0.8, crackle(110, 0.01)], [0.6, bronze(330, 0.2)])), tidalWave: S(1.3, 0.8, () => mul(noise(150, (t) => 700 + 2400 * Math.min(1, t)), swell(0.4))), splash: S(0.6, 0.45, () => water(0.2)), whirlpool: S(1.6, 0.6, () => mul(noise((t) => 200 + 150 * Math.sin(t * 9), (t) => 1100 + 800 * Math.sin(t * 9)), swell(0.25))), leviathan: S(2, 1.3, () => mix([1, horn(65)], [0.7, horn(97)], [1, mul(noise(120, 2400), swell(0.45))])),
  // Eelfang
  shockDash: S(0.4, 0.6, () => mix([1, bolt(0.1)], [0.5, whoosh(700, 5000)])), vanish: S(0.6, 0.35, () => mul(noise(100, fall(2400, 200, 0.2)), pluck(0.03, 0.25))), discharge: S(0.35, 0.45, () => bolt(0.09)), bite: S(0.22, 0.6, () => mix([1, bolt(0.05)], [0.7, thud(120, 0.05)])),
  // Stormhex
  chain: S(0.55, 0.6, () => mix([1, bolt(0.1)], [0.6, at(0.09, bolt(0.08))], [0.4, at(0.19, bolt(0.07))])), stormCage: S(0.9, 0.7, () => mix([0.8, bolt(0.2)], [0.6, mul(square((t) => 110 + 14 * Math.sin(t * 180), 0.3), pluck(0.05, 0.5))])), overcharge: S(0.5, 0.6, () => mix([1, bolt(0.12)], [0.8, thud(80, 0.12)])), tempest: S(1.8, 0.9, () => mul(mix([1, noise(50, 380)], [0.3, crackle(40, 0.02)]), swell(0.2))), skyBolt: S(1, 0.95, () => mix([1, bolt(0.12)], [1, thud(44, 0.35)], [0.5, at(0.08, mul(noise(40, 500), pluck(0.05, 0.4)))])),
  // Palemoon
  moonbeam: S(0.9, 0.55, () => mix([1, moon(740, 0.4)], [0.5, mul(noise(1500, 6000), pluck(0.002, 0.08))])), moonStep: S(0.7, 0.4, () => mix([0.6, moon(990, 0.3)], [0.6, whoosh(900, 5200)])), eclipse: S(2.2, 1, () => mix([0.8, mul(mix([0.6, sine(110)], [0.5, sine(165.5)], [0.4, sine(220.7)], [0.3, sine(331)]), swell(0.25))], [0.4, at(0.4, moon(880, 0.9))])),
  // Shellmaiden
  pearl: S(0.5, 0.4, () => mix([1, moon(1050, 0.18)], [0.4, at(0.07, moon(1400, 0.15))])), bubble: S(0.5, 0.45, () => mul(sine((t) => 300 + 900 * t + 70 * Math.sin(t * 70)), pluck(0.02, 0.2))), geyserBurst: S(1, 0.85, () => mix([1, water(0.4, true)], [0.8, thud(60, 0.2)])), sanctuary: S(1.7, 0.8, () => mix([0.8, bronze(262, 0.9)], [0.6, at(0.12, moon(392, 0.9))], [0.5, at(0.24, moon(523, 0.9))])),
  // shared by items and the map
  heal: S(0.8, 0.35, () => notes(0.07, 523, 659, 784)), mana: S(0.8, 0.35, () => notes(0.07, 440, 587, 880)), blink: S(0.4, 0.5, () => mix([1, mul(sine((t) => 300 + 3600 * t), pluck(0.004, 0.09))], [0.6, whoosh(900, 6000)])), teleport: S(1.4, 0.5, () => mul(mix([0.7, sine((t) => 160 + 260 * t)], [0.5, noise(300, 1800)]), swell(0.8))), teleportArrive: S(0.9, 0.7, () => mix([1, thud(70, 0.2)], [0.7, moon(523, 0.5)])),
  frostNova: S(1, 0.7, () => mix([0.8, moon(1318, 0.3)], [1, mul(noise(2000, 8000), pluck(0.004, 0.3))], [0.6, thud(80, 0.2)])), starLance: S(0.9, 0.9, () => mix([1, mul(square(fall(2200, 90, 0.13), 0.3), pluck(0.002, 0.3))], [0.9, thud(50, 0.3)])), hex: S(0.6, 0.5, () => notes(0.08, 622, 440, 311)), cleave: S(0.2, 0.15, () => whoosh(700, 3500)), secondLife: S(1.8, 1, () => mix([1, bronze(110, 1)], [0.7, at(0.3, notes(0.14, 262, 330, 392, 523))])), 'boss.slam': S(1.3, 1, () => mix([1.2, thud(32, 0.6)], [0.8, rock(0.4, 700)])), 'boss.roar': S(1.6, 1, () => mix([1, horn(52)], [0.8, horn(78)], [0.5, noise(60, 420)])),
  // combat
  swing: S(0.25, 0.1, () => whoosh(500, 2400)), hitFlesh: S(0.22, 0.45, () => mix([1, thud(105, 0.05)], [0.8, mul(noise(300, 2600), pluck(0.001, 0.035))])), hitMetal: S(0.35, 0.45, () => mix([0.8, bronze(610, 0.1)], [0.8, thud(110, 0.05)])), hitStone: S(0.4, 0.5, () => mix([1, rock(0.1, 1500)], [0.8, thud(62, 0.12)])), crit: S(0.5, 0.75, () => mix([1, bronze(880, 0.18)], [1, thud(80, 0.12)], [0.6, mul(noise(800, 6000), pluck(0.001, 0.06))])),
  'shot.arrow': S(0.3, 0.32, () => mix([0.9, mul(square(fall(780, 180, 0.03), 0.3), pluck(0.001, 0.04))], [0.6, whoosh(900, 4800)])), 'shot.fire': S(0.35, 0.3, () => fire(0.1)), 'shot.bolt': S(0.25, 0.28, () => bolt(0.06)), 'shot.moon': S(0.4, 0.28, () => moon(880, 0.12)), 'shot.water': S(0.35, 0.28, () => water(0.1)), 'shot.tower': S(0.6, 0.45, () => mix([1, thud(68, 0.16)], [0.7, fire(0.18)])),
  collapse: S(2.6, 1.2, () => mix([1, rock(1.1, 900)], [1, thud(30, 0.9)], [0.7, at(0.35, rock(0.9, 500))], [0.6, at(0.8, thud(36, 0.6))])), creepDeath: S(0.3, 0.14, () => mix([1, mul(square(fall(300, 70, 0.07), 0.4), pluck(0.002, 0.08))], [0.6, rock(0.07)])),
  // the player and the team
  lastHit: S(0.35, 0.42, () => notes(0.05, 1175, 1568)), deny: S(0.35, 0.4, () => notes(0.06, 392, 294)), killGold: S(0.8, 0.7, () => notes(0.06, 784, 988, 1175, 1568)), hurt: S(0.25, 0.4, () => mix([1, thud(95, 0.07)], [0.5, mul(square(140, 0.3), pluck(0.002, 0.06))])), levelUp: S(1.2, 0.7, () => notes(0.09, 392, 523, 659, 784, 1047)), skillUp: S(0.5, 0.5, () => notes(0.06, 659, 988)),
  death: S(1.8, 0.9, () => mix([0.9, notes(0.2, 294, 262, 220, 147)], [0.8, thud(40, 0.8)])), kill: S(1.2, 0.8, () => mix([1, bronze(147, 0.6)], [0.8, thud(52, 0.3)], [0.6, notes(0.1, 294, 440)])), bad: S(1.1, 0.6, () => mix([0.9, horn(73)], [0.7, thud(44, 0.4)])), multi: S(1.8, 1, () => mix([1, bronze(98, 0.9)], [0.9, notes(0.12, 294, 370, 440, 587)], [0.8, thud(40, 0.5)])),
  warHorn: S(2.2, 0.8, () => mix([1, mul(square((t) => 146.8 * (1 + 0.006 * Math.sin(t * 30)), 0.35), swell(0.3))], [0.7, mul(sine(73.4), swell(0.3))], [0.4, mul(square(220, 0.25), swell(0.5))])), victory: S(3, 1, () => mix([1, notes(0.2, 294, 370, 440, 587, 740, 880)], [0.8, at(0.8, bronze(147, 1.4))])), defeat: S(3, 0.9, () => mix([1, notes(0.35, 294, 277, 220, 175, 147)], [0.8, bronze(73, 1.6)])), rune: S(0.9, 0.7, () => notes(0.06, 523, 784, 1047, 1318)),
  // interface
  ui: S(0.08, 0.35, () => mul(square(740, 0.25), pluck(0.001, 0.02))), confirm: S(0.2, 0.4, () => notes(0.04, 659, 880)), deniedClick: S(0.2, 0.4, () => notes(0.06, 220, 175)), buy: S(0.5, 0.6, () => notes(0.05, 988, 1319, 1976)), move: S(0.07, 0.12, () => mul(sine(fall(620, 380, 0.02)), pluck(0.002, 0.02))), ping: S(0.8, 0.7, () => notes(0.12, 1047, 1047)),
};
/** Long, quiet beds that loop. Which one you hear depends on whose land the camera is over. */
export const BEDS: Record<'mountain' | 'deep' | 'river', () => Voice> = {
  mountain: () => mix([0.32, mul(noise(120, 700), (t) => 0.6 + 0.4 * Math.sin((t * Math.PI * 2) / 4))], [0.5, mul(crackle(7, 0.002), () => 0.5)], ...[1.1, 2.9, 3.3, 5.7, 6.1].map((s, i): [number, Voice] => [0.09, at(s, mul(sine((t) => 2300 + i * 210 + 500 * Math.sin(t * 60)), pluck(0.01, 0.07)))])),
  deep: () => mix([0.5, mul(noise(30, 260), (t) => 0.6 + 0.4 * Math.sin((t * Math.PI * 2) / 8))], [0.2, mul(sine((t) => 55 + 1.2 * Math.sin((t * Math.PI) / 2)), (t) => 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 8))], ...[2.2, 5.4].map((s, i): [number, Voice] => [0.12, at(s, mul(sine((t) => 330 - i * 90 - 60 * t), pluck(0.2, 0.5)))])),
  river: () => mix([0.5, noise((t) => 420 + 120 * Math.sin(t * Math.PI), (t) => 1500 + 400 * Math.sin(t * Math.PI * 1.5))], [0.12, crackle(22, 0.008)]),
};
/** Which shot an attack makes, by the skin key of its projectile. Tried like skins: longest match first. */
export const SHOTS: [RegExp, string][] = [[/tower|fountain/, 'shot.tower'], [/thornshot/, 'shot.arrow'], [/emberwing|mountain/, 'shot.fire'], [/stormhex/, 'shot.bolt'], [/palemoon/, 'shot.moon'], [/./, 'shot.water']];
/** Cues that share a sound with another. */
export const ALIAS: Record<string, string> = { barrier: 'bronzeStart', dust: 'vanish', gale: 'blink', groveHeal: 'bark', inkVeil: 'vanish', leapWarning: 'leap', refresh: 'mana', spellBlock: 'hitMetal', teleportCancel: 'deniedClick', thornAura: 'swing', bubblePop: 'bubble', coin: 'buy', geyser: 'bubble', sunPillar: 'fireWave', burningGround: 'burn', sporePod: 'bubble', briars: 'bark', whirl: 'whirlpool' };
