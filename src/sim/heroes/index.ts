import type { HeroDef } from '../units/Hero';
import { Team } from '../core/types';
import { stonefather } from './stonefather';
import { gravetusk } from './gravetusk';
import { emberwing } from './emberwing';
import { thornshot } from './thornshot';
import { rootcaller } from './rootcaller';
import { drownedKing } from './drownedKing';
import { eelfang } from './eelfang';
import { stormhex } from './stormhex';
import { palemoon } from './palemoon';
import { shellmaiden } from './shellmaiden';

export const HEROES: readonly HeroDef[] = [thornshot, emberwing, stonefather, gravetusk, rootcaller, palemoon, stormhex, drownedKing, eelfang, shellmaiden];
export const heroesOf = (team: Team): HeroDef[] => HEROES.filter((h) => h.team === team);
export const heroById = (id: string): HeroDef => HEROES.find((h) => h.id === id)!;
