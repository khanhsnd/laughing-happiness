import type { Skin } from '../types';
import { effects, preload, statuses, zones } from './effects';
import { map } from './map';
import { projectiles } from './projectiles';
import { runes, units } from './units';

/** The house look: a world built of layers, rock on one side and shell on the other. */
export const ancient: Skin = { id: 'ancient', name: 'World of Strata', units, runes, projectiles, effects, zones, statuses, map, preload };
