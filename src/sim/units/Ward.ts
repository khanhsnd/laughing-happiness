import type { Game } from '../Game';
import type { Team } from '../core/types';
import { Flag, SIDE } from '../core/types';
import type { Vec2 } from '../core/math';
import { CREEP_BASE } from './Creep';
import { Unit } from './Unit';

/** Placed vision. Seers also uncover the unseen. */
export class Ward extends Unit {
  readonly kind = 'ward' as const;
  private life: number;
  constructor(game: Game, team: Team, pos: Vec2, readonly seer: boolean) {
    super(game, { team, pos, name: seer ? 'Mắt soi tàng hình' : 'Mắt canh', visual: `ward.${SIDE[team]}.${seer ? 'seer' : 'watcher'}`, radius: 15,
      base: { ...CREEP_BASE, maxHp: 200, armor: 0, hpRegen: 0, moveSpeed: 0, dayVision: seer ? 200 : 1600, nightVision: seer ? 200 : 1600 } });
    this.life = seer ? 420 : 360;
    this.addModifier({ id: 'ward', flags: Flag.Invisible | Flag.Phased, dispellable: false }, true);
  }
  override update(dt: number): void { super.update(dt); this.life -= dt; if (this.alive && this.life <= 0) this.die(null); }
  protected override act(): void {}
}
