import type { Skin } from '../types';
import { effects, preload, statuses, zones } from './effects';
import { legendEffects, legendShots, legendStacks, legendStatuses, legendZones } from './legends';
import { map } from './map';
import { projectiles } from './projectiles';
import { runes, units } from './units';
import { wildEffects, wildShots, wildStacks, wildStatuses, wildUnits, wildZones } from './wilds';

/** The house look: a world built of layers, rock on one side and shell on the other. */
export const ancient: Skin = { id: 'ancient', name: 'World of Strata', units: { ...units, ...wildUnits }, runes, projectiles: { ...projectiles, ...legendShots, ...wildShots }, effects: { ...effects, ...legendEffects, ...wildEffects }, zones: { ...zones, ...legendZones, ...wildZones }, statuses: { ...statuses, ...legendStatuses, ...wildStatuses }, map, preload: [...preload, ...legendStacks, ...wildStacks] };
