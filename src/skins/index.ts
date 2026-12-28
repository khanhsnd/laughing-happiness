import type { Skin } from './types';
import { ancient } from './ancient';
import { winter } from './winter';

/** Every look the game can wear. Add yours here, then open the game with ?skin=<id>. */
export const SKINS: Record<string, Skin> = { ancient, winter };
export const DEFAULT_SKIN = 'ancient';
