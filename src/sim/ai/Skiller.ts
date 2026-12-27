import type { Hero } from '../units/Hero';

const KEYS = ['q', 'w', 'e', 'r'] as const;

/** Spends skill points along the hero's skill order, then on talents. */
export class Skiller {
  private readonly pick: 0 | 1;
  constructor(private readonly hero: Hero) { this.pick = hero.game.rng.chance(0.65) ? 0 : 1; }
  update(): void {
    const h = this.hero;
    if (h.abilityPoints <= 0) return;
    if (h.canUpgrade(3)) { h.upgrade(3); return; }
    for (const t of h.def.talents) if (h.canPickTalent(t.level) && h.pickTalent(t.level, this.pick)) return;
    const spent = [0, 0, 0, 0];
    for (const k of h.def.skillOrder) {
      const i = KEYS.indexOf(k); spent[i]++;
      if (h.abilities[i].level < spent[i]) { if (h.canUpgrade(i)) { h.upgrade(i); return; } if (i !== 3) break; }
    }
    for (let i = 0; i < 4; i++) if (h.canUpgrade(i)) { h.upgrade(i); return; }
    h.upgradeAttributes();
  }
}
