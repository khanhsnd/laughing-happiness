import { RigBuilder, humanoidBones, capeWeight } from './rig.js';
import { Shape as S } from './geometry.js';

const H = Math.PI / 2;
const bones = (b) => humanoidBones(b);

/** Each builder draws one silhouette; the zone palette p = {flesh, hide, metal, glow} recolours it. */
export const MonsterModels = {
  skeleton(p) {
    const b = bones(new RigBuilder()), k = { color: p.flesh, rough: 0.6 }, m = { color: p.metal, metal: 0.8, rough: 0.5 };
    b.add('hips', S.tube(0.15, 0.1, 0.14, 8), k).add('hips', S.cloth(0.26, 0.3, 0.55, 6, 5, 0.4), { color: p.hide, pos: [0, 0.05, 0.16] });
    b.add('spine', S.tube(0.04, 0.05, 0.6, 6), { ...k, pos: [0, 0.27, -0.04] });
    for (let i = 0; i < 4; i++) b.add('spine', S.ring(0.2 - i * 0.018, 0.022, 14, 5), { ...k, pos: [0, 0.46 - i * 0.1, 0], rot: [H, 0, 2.2], scale: [1, 0.7, 1] });
    b.add('spine', S.gem(0.07), { color: p.glow, glow: 3, pos: [0, 0.34, 0.03] });
    b.add('head', S.ball(0.15, 10), { ...k, pos: [0, 0.14, 0], scale: [0.88, 1, 1.05] }).add('head', S.box(0.14, 0.09, 0.12), { ...k, pos: [0, 0.01, 0.06] });
    b.pair('head', S.ball(0.034, 6), { color: p.glow, glow: 6, pos: [0.052, 0.13, 0.125] });
    b.add('head', S.dome(0.17, 8), { ...m, pos: [0, 0.17, -0.01] }).add('head', S.cone(0.04, 0.22, 5), { ...m, pos: [0, 0.4, 0] });
    b.pair('arm*', S.tube(0.04, 0.035, 0.34, 6), { ...k, pos: [0, -0.16, 0] }).pair('fore*', S.tube(0.035, 0.03, 0.34, 6), { ...k, pos: [0, -0.17, 0] });
    b.add('armL', S.dome(0.17, 7), { ...m, pos: [0.03, -0.02, 0], rot: [0, 0, -0.4] });
    b.pair('leg*', S.tube(0.05, 0.04, 0.46, 6), { ...k, pos: [0, -0.23, 0] }).pair('shin*', S.tube(0.045, 0.03, 0.46, 6), { ...k, pos: [0, -0.23, 0] }).pair('shin*', S.box(0.09, 0.06, 0.24), { ...k, pos: [0, -0.47, 0.06] });
    b.add('weapon', S.plate([[-0.1, 0.03], [0.1, 0.03], [0.14, 0.12], [0.2, 0.05], [0.8, 0.09], [1.05, 0.16], [0.95, -0.02], [0.2, -0.05], [0.14, -0.1], [0.1, -0.03], [-0.1, -0.03]], 0.02), m);
    b.add('offhand', S.tube(0.3, 0.3, 0.05, 8), { ...m, pos: [0.06, 0.05, 0], rot: [0, 0, H] }).add('offhand', S.gem(0.07), { color: p.glow, glow: 1.6, pos: [0.1, 0.05, 0] });
    return b.compile();
  },
  caster(p) {
    const b = bones(new RigBuilder());
    b.add('hips', S.tube(0.2, 0.46, 1.0, 10), { color: p.hide, pos: [0, -0.42, 0] }).add('spine', S.tube(0.26, 0.2, 0.55, 9), { color: p.hide, pos: [0, 0.26, 0], scale: [1, 1, 0.7] });
    b.add('spine', S.ring(0.17, 0.035, 14), { color: p.metal, metal: 0.8, rough: 0.4, pos: [0, 0.52, 0], rot: [H, 0, 0] }).add('spine', S.gem(0.08), { color: p.glow, glow: 4, pos: [0, 0.35, 0.2] });
    b.add('head', S.cone(0.21, 0.6, 9), { color: p.hide, pos: [0, 0.27, -0.05], rot: [-0.35, 0, 0] }).add('head', S.ball(0.13, 8), { color: 0x050505, pos: [0, 0.1, 0.03] });
    b.pair('head', S.ball(0.032, 6), { color: p.glow, glow: 8, pos: [0.05, 0.11, 0.15] });
    b.pair('arm*', S.tube(0.08, 0.1, 0.36, 7), { color: p.hide, pos: [0, -0.16, 0] }).pair('fore*', S.tube(0.1, 0.17, 0.32, 8), { color: p.hide, pos: [0, -0.15, 0] }).pair('fore*', S.ball(0.06, 6), { color: p.flesh, pos: [0, -0.34, 0] });
    b.add('weapon', S.tube(0.025, 0.03, 1.7, 6), { color: p.metal, rough: 0.7, pos: [0, 0, 0.1], rot: [H, 0, 0] }).add('weapon', S.gem(0.14), { color: p.glow, glow: 4, pos: [0, 0, 1.05] });
    b.add('cape1', S.cloth(0.4, 0.8, 1.25, 10, 7, 0.3), { color: p.hide, weight: capeWeight });
    return b.compile();
  },
  brute(p) {
    const b = humanoidBones(new RigBuilder(), { wide: 1.65 }), f = { color: p.flesh, rough: 0.7 }, m = { color: p.metal, metal: 0.85, rough: 0.42 };
    b.add('hips', S.tube(0.32, 0.3, 0.3, 9), { color: p.hide }).add('spine', S.ball(0.46, 12), { ...f, pos: [0, 0.3, 0], scale: [1.12, 0.95, 0.86] }).add('spine', S.ball(0.36, 10), { ...f, pos: [0, 0.03, 0.08] });
    b.add('spine', S.rock(0.3), { ...m, pos: [0, 0.6, -0.22], scale: [1.5, 0.8, 1] });
    for (let i = 0; i < 5; i++) b.add('spine', S.cone(0.075, 0.42, 5), { color: p.glow, glow: 0.7, pos: [(i - 2) * 0.17, 0.72 - Math.abs(i - 2) * 0.09, -0.3], rot: [-0.7, 0, -(i - 2) * 0.22] });
    b.add('spine', S.gem(0.12), { color: p.glow, glow: 3, pos: [0, 0.32, 0.38] });
    b.add('head', S.ball(0.19, 10), { ...f, pos: [0, 0.02, 0.14] }).add('head', S.box(0.26, 0.12, 0.18), { ...f, pos: [0, -0.07, 0.24] }).pair('head', S.ball(0.034, 6), { color: p.glow, glow: 7, pos: [0.075, 0.06, 0.31] });
    b.pair('head', S.cone(0.055, 0.42, 6), { color: 0xd9cdb0, rough: 0.5, pos: [0.22, 0.13, 0.16], rot: [0.5, 0, -0.9] });
    b.pair('arm*', S.ball(0.25, 9), { ...m, pos: [0.06, 0, 0] }).pair('arm*', S.tube(0.16, 0.15, 0.4, 8), { ...f, pos: [0, -0.18, 0] }).pair('fore*', S.tube(0.17, 0.2, 0.4, 8), { ...f, pos: [0, -0.18, 0] }).pair('fore*', S.rock(0.2), { ...m, pos: [0, -0.4, 0] });
    b.pair('leg*', S.tube(0.2, 0.15, 0.46, 8), { ...f, pos: [0, -0.22, 0] }).pair('shin*', S.tube(0.16, 0.15, 0.44, 8), { ...m, pos: [0, -0.22, 0] }).pair('shin*', S.box(0.24, 0.12, 0.36), { ...m, pos: [0, -0.45, 0.06] });
    return b.compile();
  },
  /** Four legs: arms become the front pair. */
  hound(p) {
    const b = new RigBuilder().bone('root', null, 0, 0, 0).bone('hips', 'root', 0, 0.78, -0.35).bone('spine', 'hips', 0, 0, 0.1).bone('head', 'spine', 0, 0.22, 0.85)
      .bone('armL', 'spine', 0.2, 0, 0.62).bone('foreL', 'armL', 0, -0.38, 0).bone('armR', 'spine', -0.2, 0, 0.62).bone('foreR', 'armR', 0, -0.38, 0)
      .bone('legL', 'hips', 0.18, 0, -0.05).bone('shinL', 'legL', 0, -0.38, 0).bone('legR', 'hips', -0.18, 0, -0.05).bone('shinR', 'legR', 0, -0.38, 0).bone('tail', 'hips', 0, 0.12, -0.2);
    const f = { color: p.flesh, rough: 0.75 }, h = { color: p.hide, rough: 0.7 };
    b.add('spine', S.ball(0.3, 10), { ...h, pos: [0, 0.06, 0.52], scale: [0.95, 1.05, 1.3] }).add('hips', S.ball(0.23, 10), { ...h, scale: [0.95, 1, 1.3] }).add('spine', S.tube(0.22, 0.2, 0.6, 8), { ...f, pos: [0, 0.03, 0.15], rot: [H, 0, 0] });
    for (let i = 0; i < 6; i++) b.add('spine', S.cone(0.05, 0.36 - i * 0.02, 4), { color: p.glow, glow: 1.2, pos: [0, 0.36 - i * 0.03, 0.72 - i * 0.17], rot: [-0.6, 0, 0] });
    b.add('head', S.ball(0.19, 9), { ...h, scale: [0.9, 0.9, 1.1] }).add('head', S.box(0.17, 0.1, 0.34), { ...f, pos: [0, 0.02, 0.26] }).add('head', S.box(0.14, 0.06, 0.3), { ...f, pos: [0, -0.1, 0.22], rot: [0.25, 0, 0] });
    b.pair('head', S.ball(0.034, 6), { color: p.glow, glow: 8, pos: [0.09, 0.07, 0.15] }).pair('head', S.cone(0.05, 0.3, 5), { ...h, pos: [0.12, 0.2, -0.06], rot: [-0.7, 0, -0.3] });
    for (const k of ['arm*', 'leg*']) b.pair(k, S.tube(0.11, 0.065, 0.42, 7), { ...h, pos: [0, -0.17, 0] });
    for (const k of ['fore*', 'shin*']) b.pair(k, S.tube(0.06, 0.04, 0.4, 6), { ...f, pos: [0, -0.18, 0] }).pair(k, S.box(0.1, 0.06, 0.18), { ...f, pos: [0, -0.37, 0.05] });
    b.add('tail', S.cone(0.07, 0.8, 6), { ...h, pos: [0, 0.12, -0.35], rot: [-1.9, 0, 0] });
    return b.compile();
  },
  wraith(p) {
    const b = bones(new RigBuilder()), c = { color: p.hide, rough: 0.9 };
    b.add('cape1', S.cloth(0.5, 0.9, 1.6, 14, 10, 0.35, 0.2), { ...c, weight: capeWeight }).add('hips', S.cloth(0.45, 0.62, 1.05, 8, 8, 0.4, -0.16), { ...c, pos: [0, 0.3, 0.05] });
    b.add('spine', S.tube(0.3, 0.12, 0.6, 9), { ...c, pos: [0, 0.27, 0], scale: [1, 1, 0.7] }).add('spine', S.gem(0.13), { color: p.glow, glow: 5, pos: [0, 0.3, 0.12] });
    b.add('head', S.ball(0.14, 9), { color: p.flesh, pos: [0, 0.1, 0.03] }).add('head', S.dome(0.21, 10), { ...c, pos: [0, 0.1, -0.03], scale: [1, 1.3, 1.1], rot: [-0.2, 0, 0] }).pair('head', S.ball(0.035, 6), { color: p.glow, glow: 9, pos: [0.05, 0.11, 0.155] });
    b.pair('arm*', S.tube(0.09, 0.06, 0.38, 6), { ...c, pos: [0, -0.16, 0] }).pair('fore*', S.tube(0.06, 0.03, 0.36, 6), { color: p.flesh, pos: [0, -0.17, 0] });
    for (let i = -1; i < 2; i++) b.pair('fore*', S.cone(0.022, 0.4, 4), { color: p.glow, glow: 1.4, pos: [i * 0.045, -0.5, 0.02], rot: [Math.PI, 0, i * 0.12] });
    return b.compile();
  },
  imp(p) {
    const b = bones(new RigBuilder()), f = { color: p.flesh, rough: 0.65 };
    b.add('spine', S.ball(0.42, 12), { ...f, pos: [0, 0.2, 0] });
    for (let i = 0; i < 9; i++) b.add('spine', S.ball(0.1 + (i % 3) * 0.04, 7), { color: p.glow, glow: 1.8, pos: [Math.sin(i * 2.4) * 0.34, 0.2 + Math.cos(i * 1.7) * 0.28, Math.cos(i * 2.4) * 0.34] });
    b.add('head', S.ball(0.17, 8), { ...f, pos: [0, 0.03, 0.12] }).pair('head', S.ball(0.045, 6), { color: 0xffffff, glow: 4, pos: [0.07, 0.06, 0.26] }).pair('head', S.cone(0.04, 0.24, 5), { color: p.hide, pos: [0.1, 0.2, 0.08], rot: [0, 0, -0.4] });
    b.pair('arm*', S.tube(0.06, 0.045, 0.34, 6), { ...f, pos: [0, -0.15, 0] }).pair('fore*', S.tube(0.05, 0.07, 0.3, 6), { ...f, pos: [0, -0.15, 0] });
    b.pair('leg*', S.tube(0.1, 0.06, 0.46, 6), { ...f, pos: [0, -0.22, 0] }).pair('shin*', S.tube(0.06, 0.05, 0.42, 6), { ...f, pos: [0, -0.22, 0] }).pair('shin*', S.box(0.14, 0.07, 0.26), { ...f, pos: [0, -0.46, 0.06] });
    return b.compile();
  },
  gravelord(p) {
    const b = humanoidBones(new RigBuilder(), { wide: 1.45 }), k = { color: p.flesh, rough: 0.55 }, m = { color: p.metal, metal: 0.95, rough: 0.35 }, g = { color: p.glow, glow: 3 };
    b.add('hips', S.tube(0.27, 0.36, 0.3, 10), m).add('hips', S.cloth(0.5, 0.75, 0.9, 9, 8, 0.3, -0.12), { color: p.hide, pos: [0, 0.05, 0.16] });
    b.add('spine', S.tube(0.46, 0.25, 0.56, 10), { ...m, pos: [0, 0.32, 0], scale: [1, 1, 0.68] });
    for (let i = 0; i < 4; i++) b.pair('spine', S.ring(0.3 - i * 0.03, 0.03, 12, 2.3), { ...k, pos: [0.03, 0.5 - i * 0.12, 0.06], rot: [H, 0, 0.35] });
    b.add('spine', S.gem(0.13, 1), { ...g, glow: 5, pos: [0, 0.36, 0.3] });
    b.add('head', S.ball(0.19, 12), { ...k, pos: [0, 0.18, 0] }).add('head', S.box(0.19, 0.13, 0.17), { ...k, pos: [0, 0.02, 0.07] }).pair('head', S.ball(0.045, 8), { ...g, glow: 9, pos: [0.07, 0.18, 0.165] });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add('head', S.cone(0.035, 0.34 + (i % 2) * 0.16, 4), { ...m, color: p.trim ?? 0xc89a4a, pos: [Math.sin(a) * 0.17, 0.42 + (i % 2) * 0.05, Math.cos(a) * 0.17], rot: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3] }); }
    b.pair('arm*', S.dome(0.3, 10), { ...m, pos: [0.08, -0.03, 0], rot: [0, 0, -0.4] });
    for (let i = 0; i < 3; i++) b.pair('arm*', S.cone(0.07, 0.5 - i * 0.08, 5), { ...k, pos: [0.14 + i * 0.09, 0.32 - i * 0.12, 0], rot: [0, 0, -0.25 - i * 0.45] });
    b.pair('arm*', S.tube(0.1, 0.09, 0.36, 7), { ...k, pos: [0, -0.17, 0] }).pair('fore*', S.tube(0.15, 0.1, 0.34, 8), { ...m, pos: [0, -0.16, 0] });
    b.pair('leg*', S.tube(0.15, 0.11, 0.48, 8), { ...m, pos: [0, -0.22, 0] }).pair('shin*', S.tube(0.14, 0.1, 0.46, 8), { ...m, pos: [0, -0.22, 0] }).pair('shin*', S.box(0.18, 0.12, 0.36), { ...m, pos: [0, -0.46, 0.06] });
    b.add('cape1', S.cloth(0.85, 1.6, 1.42, 14, 12, 0.3, 0.2), { color: p.hide, weight: capeWeight, scale: [1, 1, 1] });
    b.add('weapon', S.tube(0.035, 0.035, 2.0, 7), { color: 0x2b2320, pos: [0, 0, 0.35], rot: [H, 0, 0] });
    b.add('weapon', S.plate([[0.95, 0.06], [1.02, 0.5], [1.3, 0.66], [1.62, 0.5], [1.5, 0.1], [1.5, -0.1], [1.62, -0.5], [1.3, -0.66], [1.02, -0.5], [0.95, -0.06]], 0.05, 0.03), m).add('weapon', S.gem(0.13), { ...g, pos: [0, 0, 1.3] });
    return b.compile();
  },
  crystalQueen(p) {
    const b = bones(new RigBuilder()), k = { color: p.flesh, metal: 0.3, rough: 0.15, glow: 0.18 }, g = { color: p.glow, glow: 1.6, rough: 0.1 };
    b.add('spine', S.tube(0.26, 0.13, 0.52, 9), { ...k, pos: [0, 0.29, 0], scale: [1, 1, 0.7] }).add('spine', S.gem(0.12), { ...g, glow: 6, pos: [0, 0.36, 0.17] });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = 0.28 + (i % 2) * 0.14; b.add('hips', S.gem(0.13), { ...(i % 3 ? k : g), pos: [Math.sin(a) * r, -0.42 - (i % 2) * 0.12, Math.cos(a) * r], scale: [0.8, 4.2, 0.8], rot: [-Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32] }); }
    b.add('head', S.ball(0.14, 10), { ...k, pos: [0, 0.14, 0], scale: [0.88, 1.15, 0.95] }).pair('head', S.ball(0.026, 6), { ...g, glow: 9, pos: [0.05, 0.15, 0.12] });
    for (let i = -4; i < 5; i++) b.add('head', S.gem(0.055), { ...g, pos: [i * 0.075, 0.42 - Math.abs(i) * 0.055, -0.04], scale: [0.7, 4.6 - Math.abs(i) * 0.55, 0.7], rot: [-0.15, 0, -i * 0.21] });
    b.pair('arm*', S.tube(0.065, 0.05, 0.36, 7), { ...k, pos: [0, -0.16, 0] }).pair('fore*', S.tube(0.06, 0.04, 0.36, 7), { ...k, pos: [0, -0.16, 0] }).pair('fore*', S.gem(0.08), { ...g, pos: [0, -0.5, 0], scale: [0.6, 3.6, 0.6] });
    b.pair('arm*', S.gem(0.12), { ...g, pos: [0.12, 0.16, 0], scale: [0.7, 2.6, 0.7], rot: [0, 0, -0.5] });
    for (let i = 0; i < 6; i++) b.pair('wing*', S.gem(0.11), { ...(i % 2 ? k : g), pos: [0.4 + i * 0.17, 0.72 - i * 0.24, -0.1], scale: [0.6, 6 - i * 0.6, 0.35], rot: [0, 0, -0.5 - i * 0.28] });
    return b.compile();
  },
  infernal(p) {
    const b = humanoidBones(new RigBuilder(), { wide: 1.8 }), r = { color: p.flesh, rough: 0.85 }, g = { color: p.glow, glow: 2.6 }, m = { color: p.metal, metal: 0.7, rough: 0.5 };
    const slab = (bone, n, sx, y0, s) => { for (let i = 0; i < n; i++) { const a = i * 2.4; b.add(bone, S.rock(s * (0.8 + (i % 3) * 0.2)), { ...(i % 4 ? r : m), pos: [Math.sin(a) * sx, y0 + ((i * 0.37) % 0.6) - 0.3, Math.cos(a) * sx * 0.6], rot: [i, i * 2, i * 3] }); } };
    b.add('spine', S.ball(0.44, 12), { ...g, pos: [0, 0.3, 0], scale: [1.1, 1, 0.8] }); slab('spine', 18, 0.42, 0.34, 0.2);
    b.add('hips', S.ball(0.3, 10), g); slab('hips', 9, 0.27, 0, 0.15);
    b.add('head', S.rock(0.22), { ...r, pos: [0, 0.12, 0.08] }).pair('head', S.ball(0.045, 6), { ...g, glow: 10, pos: [0.08, 0.15, 0.27] }).add('head', S.box(0.2, 0.05, 0.08), { ...g, glow: 5, pos: [0, 0.03, 0.27] });
    b.pair('head', S.plate([[0, 0], [0.16, 0.06], [0.3, 0.3], [0.24, 0.66], [0.18, 0.34], [0, 0.16]], 0.09, 0.03), { color: 0x1c1512, rough: 0.4, pos: [0.2, 0.18, 0.02], rot: [0, 0.7, -0.75] });
    for (const k of ['armL', 'armR', 'foreL', 'foreR', 'legL', 'legR', 'shinL', 'shinR']) { const big = k.startsWith('fore'); b.add(k, S.tube(0.13, 0.13, 0.4, 8), { ...g, pos: [0, -0.18, 0] }); slab(k, 6, 0.12, -0.18, big ? 0.17 : 0.14); }
    b.pair('arm*', S.rock(0.32), { ...m, pos: [0.08, 0.06, 0] }).pair('fore*', S.rock(0.25), { ...m, pos: [0, -0.44, 0] }).pair('shin*', S.rock(0.2), { ...m, pos: [0, -0.4, 0.06] });
    for (let i = 0; i < 5; i++) b.add('spine', S.cone(0.1, 0.62, 5), { ...m, glow: 0.1, pos: [(i - 2) * 0.22, 0.75 - Math.abs(i - 2) * 0.1, -0.28], rot: [-0.55, 0, -(i - 2) * 0.24] });
    return b.compile();
  },
};
