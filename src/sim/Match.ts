import { Game, type MatchConfig } from './Game';
import { BotController } from './ai/BotController';
import { DIFFICULTIES, type Difficulty } from './ai/Difficulty';
import { TeamBrain } from './ai/TeamBrain';
import { Team } from './core/types';
import type { Hero } from './units/Hero';

export interface MatchOptions extends MatchConfig {
  /** Hero id controlled by a person. Omit to watch bots play. */
  playerHero?: string; playerTeam?: Team;
  allyDifficulty?: Difficulty['id']; enemyDifficulty?: Difficulty['id'];
  difficulty?: [Difficulty['id'], Difficulty['id']];
}

/** A game with someone behind every hero. The one place that assigns controllers. */
export class Match {
  readonly game: Game;
  readonly brains: [TeamBrain, TeamBrain];
  readonly player: Hero | null;

  constructor(o: MatchOptions) {
    this.game = new Game(o);
    this.brains = [new TeamBrain(this.game, Team.Mountain), new TeamBrain(this.game, Team.Deep)];
    this.player = this.game.heroes.find((h) => h.def.id === o.playerHero && (o.playerTeam === undefined || h.team === o.playerTeam)) ?? null;
    for (const h of this.game.heroes) {
      if (h === this.player) { h.isPlayer = true; continue; }
      const ally = this.player && h.team === this.player.team;
      const d = DIFFICULTIES[o.difficulty ? o.difficulty[h.team as 0 | 1] : (ally ? o.allyDifficulty : o.enemyDifficulty) ?? 'hard'];
      h.incomeScale = d.income;
      h.controller = new BotController(h, this.brains[h.team as 0 | 1], d);
    }
  }
  step(): void { for (const b of this.brains) b.update(this.game.dt); this.game.step(); }
}
