import { Match } from '../src/sim/Match';
import { heroesOf } from '../src/sim/heroes';
export const match = (seed = 1, player?: string, team: 0 | 1 = 0): Match => new Match({ mountain: heroesOf(0), deep: heroesOf(1), seed, playerHero: player, playerTeam: team, difficulty: ['hard', 'hard'] });
export const run = (m: Match, seconds: number): void => { for (let i = 0; i < seconds * 30 && m.game.winner === null; i++) m.step(); };
