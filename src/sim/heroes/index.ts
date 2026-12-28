import type { HeroDef, Role } from '../units/Hero';
import { Team } from '../core/types';
import type { Rng } from '../core/math';
import { stonefather } from './stonefather';
import { gravetusk } from './gravetusk';
import { emberwing } from './emberwing';
import { thornshot } from './thornshot';
import { rootcaller } from './rootcaller';
import { dawnblade } from './dawnblade';
import { galewing } from './galewing';
import { warhowl } from './warhowl';
import { cinderforge } from './cinderforge';
import { sunbell } from './sunbell';
import { drownedKing } from './drownedKing';
import { eelfang } from './eelfang';
import { stormhex } from './stormhex';
import { palemoon } from './palemoon';
import { shellmaiden } from './shellmaiden';
import { razorfin } from './razorfin';
import { inkweaver } from './inkweaver';
import { frostmaw } from './frostmaw';
import { bonehook } from './bonehook';
import { tidesinger } from './tidesinger';

export const HEROES: readonly HeroDef[] = [
  thornshot, dawnblade, emberwing, galewing, stonefather, warhowl, gravetusk, cinderforge, rootcaller, sunbell,
  palemoon, razorfin, stormhex, inkweaver, drownedKing, frostmaw, eelfang, bonehook, shellmaiden, tidesinger,
];
export const ROLES: readonly Role[] = ['carry', 'mid', 'offlane', 'roamer', 'support'];
export const heroesOf = (team: Team): HeroDef[] => HEROES.filter((h) => h.team === team);
export const heroById = (id: string): HeroDef => HEROES.find((h) => h.id === id)!;

/** Five heroes for a side, one for each role. `must` is always among them; the rest are drawn, or simply the first of each role without `rng`. */
export function lineup(team: Team, rng?: Rng, must?: string): HeroDef[] {
  return ROLES.map((role) => { const pool = heroesOf(team).filter((h) => h.role === role); return pool.find((h) => h.id === must) ?? (rng ? rng.pick(pool) : pool[0]); });
}
