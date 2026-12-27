import { RigBuilder, humanoidBones, capeWeight } from './rig.js';
import { Shape as S } from './geometry.js';

const H = Math.PI / 2;

/** Template method: a shared armoured body, with gear() left to each hero. */
class HeroModel {
  constructor(skin) { this.p = skin; }

  build() {
    const b = humanoidBones(new RigBuilder());
    this.body(b); this.gear(b); if (this.p.wings) this.wings(b); if (this.p.halo) this.halo(b);
    return b.compile();
  }

  body(b) {
    const { armor, trim, cloth, cloth2, glow } = this.p;
    const plate = { color: armor, metal: 0.85, rough: 0.34 }, gold = { color: trim, metal: 1, rough: 0.24 }, fab = { color: cloth, rough: 0.9 }, dark = { color: cloth2, rough: 0.85 };
    b.add('hips', S.tube(0.19, 0.24, 0.22, 10), { ...dark, scale: [1, 1, 0.8] });
    b.add('hips', S.ring(0.215, 0.028, 20), { ...gold, pos: [0, 0.08, 0], rot: [H, 0, 0], scale: [1, 0.82, 1] });
    b.add('hips', S.gem(0.07), { color: glow, glow: 3, pos: [0, 0.08, 0.2] });
    // Skirt panels break up the leg line and move with the hips.
    b.add('hips', S.cloth(0.24, 0.34, 0.62, 6, 5), { ...fab, pos: [0, 0.04, 0.26] });
    b.pair('hips', S.plate([[-0.11, 0], [0.11, 0], [0.15, -0.3], [0, -0.42], [-0.15, -0.3]]), { ...plate, pos: [0.23, 0.05, 0], rot: [0, 0, 0.24] });
    b.add('spine', S.tube(0.3, 0.19, 0.42, 10), { ...plate, pos: [0, 0.31, 0], scale: [1, 1, 0.66] });
    b.add('spine', S.tube(0.17, 0.2, 0.18, 10), { ...dark, pos: [0, 0.05, 0], scale: [1, 1, 0.75] });
    b.pair('spine', S.ball(0.15, 10), { ...plate, pos: [0.12, 0.37, 0.1], scale: [1, 0.85, 0.72] });
    b.add('spine', S.plate([[0.2, 0.5], [0.24, 0.3], [0.17, 0.06], [0.14, 0.3]], 0.05), { ...gold });
    b.add('spine', S.gem(0.065), { color: glow, glow: 4, pos: [0, 0.37, 0.235] });
    b.add('spine', S.ring(0.14, 0.035, 16), { ...gold, pos: [0, 0.545, 0], rot: [H + 0.15, 0, 0] });
    b.add('spine', S.tube(0.07, 0.08, 0.14, 8), { color: this.p.skin, pos: [0, 0.6, 0] });
    b.pair('arm*', S.tube(0.085, 0.07, 0.34, 8), { ...dark, pos: [0, -0.15, 0] });
    b.pair('arm*', S.dome(0.19, 10), { ...plate, pos: [0.04, -0.03, 0], rot: [0, 0, -0.4], scale: [1, 0.95, 1.1] });
    b.pair('arm*', S.ring(0.185, 0.02, 16), { ...gold, pos: [0.04, -0.03, 0], rot: [H, 0.4, 0] });
    b.pair('fore*', S.tube(0.095, 0.065, 0.28, 8), { ...plate, pos: [0, -0.13, 0] });
    b.pair('fore*', S.tube(0.1, 0.1, 0.03, 8), { ...gold, pos: [0, -0.02, 0] });
    b.pair('fore*', S.ball(0.065, 8), { ...dark, pos: [0, -0.33, 0.01] });
    b.pair('leg*', S.tube(0.12, 0.085, 0.48, 8), { ...dark, pos: [0, -0.22, 0] });
    b.pair('leg*', S.ball(0.095, 8), { ...plate, pos: [0, -0.46, 0.035], scale: [1, 1.15, 0.9] });
    b.pair('shin*', S.tube(0.1, 0.07, 0.4, 8), { ...plate, pos: [0, -0.21, 0] });
    b.pair('shin*', S.box(0.13, 0.1, 0.29), { ...plate, pos: [0, -0.46, 0.06] });
    b.pair('shin*', S.tube(0.105, 0.105, 0.025, 8), { ...gold, pos: [0, -0.06, 0] });
    b.add('cape1', S.cloth(0.46, 0.95, 1.32, 14, 10, 0.13, 0.13), { ...fab, rough: 0.78, weight: capeWeight, pos: [0, 0.02, 0.03] });
  }
  face(b, eyes = 5) {
    b.add('head', S.ball(0.135, 14), { color: this.p.skin, rough: 0.6, pos: [0, 0.13, 0], scale: [0.92, 1.12, 1] });
    b.pair('head', S.ball(0.02, 6), { color: this.p.glow, glow: eyes, pos: [0.05, 0.145, 0.122] });
  }
  hood(b, color) {
    b.add('head', S.dome(0.2, 14), { color, pos: [0, 0.12, -0.02], scale: [0.95, 1.12, 1.12], rot: [-0.25, 0, 0] });
    b.add('head', S.cone(0.15, 0.34, 10), { color, pos: [0, 0.2, -0.17], rot: [-1.95, 0, 0] });
    b.pair('head', S.box(0.06, 0.24, 0.2), { color, pos: [0.14, 0.06, 0.02], rot: [0, 0.2, 0.12] });
  }
  wings(b) {
    for (let i = 0; i < 6; i++) {
      const a = 0.95 - i * 0.36, l = 1.25 - i * 0.13;
      b.pair('wing*', S.plate([[0, 0], [0.09, 0.3], [0.05, l * 0.8], [0, l], [-0.06, l * 0.75], [-0.06, 0.2]], 0.012, 0.006), {
        color: i % 2 ? this.p.trim : this.p.glow, glow: i % 2 ? 0.15 : 1.1, metal: 0.4, rough: 0.3, pos: [0.08 + i * 0.05, 0.02 - i * 0.06, -0.05 - i * 0.015], rot: [0.1, H, -(H - a)],
      });
    }
  }
  halo(b) {
    b.add('head', S.ring(0.24, 0.012, 36), { color: this.p.glow, glow: 4, pos: [0, 0.27, -0.16] });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add('head', S.cone(0.018, 0.13, 4), { color: this.p.trim, metal: 1, rough: 0.2, glow: 0.4, pos: [Math.sin(a) * 0.32, 0.27 + Math.cos(a) * 0.32, -0.16], rot: [0, 0, -a] }); }
  }
}

class BladeModel extends HeroModel {
  gear(b) {
    const { armor, trim, glow, cloth } = this.p, steel = { color: 0xb9c2cc, metal: 1, rough: 0.16 }, gold = { color: trim, metal: 1, rough: 0.25 };
    b.add('head', S.ball(0.16, 14), { color: armor, metal: 0.9, rough: 0.3, pos: [0, 0.14, 0], scale: [0.9, 1.15, 1.05] });
    b.add('head', S.box(0.2, 0.028, 0.03), { color: glow, glow: 6, pos: [0, 0.15, 0.155] });
    b.add('head', S.plate([[0.19, 0.24], [0.2, 0.02], [0.13, -0.05], [0.12, 0.26]], 0.035), gold);
    b.pair('head', S.plate([[0.04, 0], [0.1, 0.1], [0.03, 0.34], [-0.1, 0.5], [-0.05, 0.28], [-0.05, 0.05]], 0.025), { ...gold, pos: [0.12, 0.2, 0], rot: [0, 0.2, -0.45] });
    b.add('head', S.cloth(0.05, 0.14, 0.6, 6, 3), { color: cloth, pos: [0, 0.32, -0.12], rot: [0.35, 0, 0] });
    b.pair('arm*', S.plate([[-0.16, 0], [0.16, 0], [0.1, 0.12], [0, 0.34], [-0.1, 0.12]], 0.03), { ...gold, pos: [0.13, 0.03, 0], rot: [0, 0, -0.75] });
    // Greatsword, pointing forward out of the grip.
    b.add('weapon', S.tube(0.022, 0.022, 0.44, 6), { color: 0x2a1a16, pos: [0, 0, -0.06], rot: [H, 0, 0] });
    b.add('weapon', S.gem(0.055), { color: glow, glow: 4, pos: [0, 0, -0.3] });
    b.add('weapon', S.plate([[0.14, 0.26], [0.2, 0.24], [0.2, 0.06], [0.26, 0], [0.2, -0.06], [0.2, -0.24], [0.14, -0.26], [0.17, 0]], 0.05), gold);
    b.add('weapon', S.plate([[0.2, 0.1], [0.9, 0.085], [1.45, 0.1], [1.72, 0], [1.45, -0.1], [0.9, -0.085], [0.2, -0.1]], 0.02, 0.014), steel);
    b.add('weapon', S.plate([[0.24, 0.028], [1.4, 0.022], [1.55, 0], [1.4, -0.022], [0.24, -0.028]], 0.062, 0.002), { color: glow, glow: 2.6 });
  }
}

class StormModel extends HeroModel {
  gear(b) {
    const { armor, trim, glow, cloth, cloth2 } = this.p, gold = { color: trim, metal: 1, rough: 0.22 };
    this.face(b);
    b.add('head', S.dome(0.17, 14), { color: this.p.hair, pos: [0, 0.13, -0.02], rot: [-0.3, 0, 0], scale: [1, 1.15, 1.1] });
    b.add('head', S.cloth(0.26, 0.36, 0.8, 8, 7, 0.3, 0.08), { color: this.p.hair, rough: 0.5, pos: [0, 0.2, -0.08], rot: [0.12, 0, 0] });
    b.add('head', S.ring(0.15, 0.014, 20), { ...gold, pos: [0, 0.21, 0], rot: [H - 0.2, 0, 0] });
    for (let i = -2; i < 3; i++) b.add('head', S.cone(0.022, 0.26 - Math.abs(i) * 0.05, 4), { ...gold, pos: [i * 0.05, 0.32 - Math.abs(i) * 0.03, 0.12 - Math.abs(i) * 0.02], rot: [0.1, 0, -i * 0.2] });
    b.add('hips', S.tube(0.24, 0.52, 0.86, 14), { color: cloth, pos: [0, -0.36, -0.02], scale: [1, 1, 0.85] });
    b.add('hips', S.ring(0.5, 0.018, 30), { ...gold, pos: [0, -0.77, -0.02], rot: [H, 0, 0], scale: [1, 0.85, 1] });
    b.pair('fore*', S.tube(0.08, 0.19, 0.34, 10), { color: cloth2, pos: [0, -0.17, 0] });
    b.pair('arm*', S.gem(0.09), { color: glow, glow: 2.5, pos: [0.13, 0.2, 0], scale: [0.6, 1.5, 0.6] });
    b.add('weapon', S.tube(0.024, 0.03, 2.1, 8), { color: armor, metal: 0.7, rough: 0.4, pos: [0, 0, 0.12], rot: [H, 0, 0] });
    b.add('weapon', S.ring(0.2, 0.024, 24, 4.6), { ...gold, pos: [0, 0, 1.33], rot: [0, H, 0.78 + H] });
    b.add('weapon', S.gem(0.12, 0), { color: glow, glow: 5, pos: [0, 0, 1.33], scale: [0.8, 0.8, 1.35] });
    for (let i = 0; i < 3; i++) b.add('weapon', S.ring(0.036, 0.012, 10), { ...gold, pos: [0, 0, 0.95 - i * 0.09] });
  }
}

class ArcherModel extends HeroModel {
  gear(b) {
    const { armor, trim, glow, cloth, cloth2 } = this.p, gold = { color: trim, metal: 1, rough: 0.25 };
    this.face(b, 7); this.hood(b, cloth);
    b.add('head', S.box(0.2, 0.1, 0.1), { color: cloth2, pos: [0, 0.07, 0.09] });
    b.add('head', S.plate([[0.2, 0.36], [0.24, 0.2], [0.17, 0.27]], 0.03), gold);
    b.add('spine', S.tube(0.09, 0.075, 0.62, 10), { color: cloth2, pos: [-0.12, 0.34, -0.25], rot: [0, 0, 0.5] });
    b.add('spine', S.ring(0.09, 0.015, 14), { ...gold, pos: [-0.27, 0.61, -0.25], rot: [H, 0.5, 0] });
    for (let i = 0; i < 5; i++) b.add('spine', S.cone(0.022, 0.2, 4), { color: glow, glow: 1.6, pos: [-0.3 + (i % 3) * 0.035, 0.7 - (i % 2) * 0.04, -0.28 + (i >> 1) * 0.03], rot: [0, 0, 0.5] });
    b.pair('arm*', S.plate([[-0.13, 0], [0.13, 0], [0, 0.24]], 0.02), { color: armor, metal: 0.8, rough: 0.35, pos: [0.13, 0.02, 0], rot: [0, 0, -1] });
    // Recurve bow in the left hand, limbs in the vertical plane once the arm is raised.
    const limb = [[0.02, 0], [0.1, 0.22], [0.1, 0.5], [-0.08, 0.82], [-0.02, 0.86], [0.03, 0.78], [0.17, 0.52], [0.17, 0.2], [0.09, 0]];
    b.add('offhand', S.plate(limb, 0.035), { color: armor, metal: 0.8, rough: 0.3 });
    b.add('offhand', S.plate(limb.map(([x, y]) => [x, -y]), 0.035), { color: armor, metal: 0.8, rough: 0.3 });
    for (const k of [1, -1]) { b.add('offhand', S.gem(0.05), { color: glow, glow: 4, pos: [0, 0.55 * k, 0.14] }); b.add('offhand', S.plate([[0.1, 0.24 * k], [0.24, 0.42 * k], [0.13, 0.46 * k]], 0.02), gold); }
    b.add('offhand', S.tube(0.006, 0.006, 1.66, 4), { color: glow, glow: 3, pos: [0, 0, -0.06] });
  }
}

class SoulModel extends HeroModel {
  gear(b) {
    const { armor, trim, glow, cloth, cloth2 } = this.p, bone = { color: 0xd8cfb4, rough: 0.55 }, gold = { color: trim, metal: 1, rough: 0.28 };
    b.add('head', S.ball(0.15, 12), { ...bone, pos: [0, 0.15, 0], scale: [0.9, 1.05, 1.05] });
    b.add('head', S.box(0.15, 0.1, 0.13), { ...bone, pos: [0, 0.02, 0.06] });
    b.pair('head', S.ball(0.036, 8), { color: glow, glow: 6, pos: [0.055, 0.15, 0.13] });
    this.hood(b, cloth);
    b.pair('head', S.plate([[0, 0], [0.12, 0.08], [0.16, 0.3], [0.04, 0.52], [0.08, 0.3], [0, 0.14], [-0.08, 0.06]], 0.035), { ...bone, pos: [0.14, 0.26, 0], rot: [0, 0.5, -0.5] });
    b.add('hips', S.tube(0.24, 0.48, 0.9, 12), { color: cloth, pos: [0, -0.38, -0.02], scale: [1, 1, 0.85] });
    b.pair('spine', S.ring(0.2, 0.022, 12, 2.4), { ...bone, pos: [0.03, 0.2, 0.02], rot: [H, 0, 0.2] });
    b.pair('spine', S.ring(0.23, 0.022, 12, 2.4), { ...bone, pos: [0.03, 0.31, 0.02], rot: [H, 0, 0.2] });
    b.pair('arm*', S.ball(0.12, 10), { ...bone, pos: [0.08, 0.06, 0], scale: [0.9, 0.95, 1.1] });
    b.pair('arm*', S.ball(0.025, 6), { color: glow, glow: 5, pos: [0.12, 0.07, 0.12] });
    b.pair('fore*', S.tube(0.08, 0.2, 0.34, 10), { color: cloth2, pos: [0, -0.17, 0] });
    b.add('weapon', S.tube(0.024, 0.024, 2.1, 7), { color: armor, rough: 0.6, pos: [0, 0, 0.1], rot: [H, 0, 0] });
    b.add('weapon', S.plate([[1.0, 0.05], [1.18, 0.12], [1.3, 0.4], [1.2, 0.72], [0.9, 1.02], [1.06, 0.7], [1.08, 0.4], [1.0, 0.18]], 0.02, 0.014), { color: 0xaab6b4, metal: 1, rough: 0.18 });
    b.add('weapon', S.plate([[1.2, 0.16], [1.31, 0.4], [1.21, 0.73], [0.91, 1.03], [1.17, 0.7], [1.26, 0.4]], 0.045, 0.002), { color: glow, glow: 2.6 });
    b.add('weapon', S.ball(0.1, 10), { ...bone, pos: [0, 0.02, 1.13] });
    b.add('weapon', S.ring(0.045, 0.014, 10), { ...gold, pos: [0, 0, 0.9] });
  }
}

export const HeroModels = { blade: BladeModel, storm: StormModel, archer: ArcherModel, soul: SoulModel };

const blueprints = new Map();
/** Models are built once per hero and skin, then shared. */
export function heroBlueprint(def, skin) {
  const key = `${def.id}/${skin.id}`; if (!blueprints.has(key)) blueprints.set(key, new HeroModels[def.id](skin).build()); return blueprints.get(key);
}
