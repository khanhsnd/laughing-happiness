import type { Game } from '../Game';
import { Hero } from '../units/Hero';
import { WandBurst } from '../items/actives';
import { dist } from '../core/math';
import type { System } from './System';

/** Enemy spells cast nearby leave a charge in every Warding Wand that sees them. */
export class Echoes implements System {
  constructor(game: Game) {
    game.events.on('abilityCast', ({ unit, ability }) => {
      if (!(unit instanceof Hero) || !unit.abilities.includes(ability)) return;
      for (const h of game.heroes) if (h.team !== unit.team && h.alive && dist(h.pos, unit.pos) < 1200 && game.vision.canSee(h.team, unit)) for (const i of h.inventory.slots) if (i?.ability instanceof WandBurst) i.ability.gain();
    });
  }
  update(): void { /* Only reacts to events. */ }
}
