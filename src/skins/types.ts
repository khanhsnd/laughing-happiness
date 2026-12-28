import type { FxEvent } from '../sim/core/EventBus';
import type { Projectile } from '../sim/combat/Projectile';
import type { Zone } from '../sim/combat/Zone';
import type { StackData } from '../view/stacks/VoxelModel';
import type { FxKit } from '../view/fx/FxKit';

/**
 * Where a picture comes from. Any of these works anywhere a skin asks for one:
 *  - 'heroes/stonefather'  -> public/assets/stacks/heroes/stonefather.png + .json (edit the PNG in any pixel editor)
 *  - 'my-unit.vox'         -> a MagicaVoxel file in the same folder
 *  - () => model.toStack() -> drawn in code
 */
export type StackSource = string | (() => StackData);
export type Rgb = readonly [number, number, number];

export interface UnitSkin {
  stack: StackSource;
  scale?: number;
  /** Raises the unit off the ground, and bobs it. */
  hover?: number; bob?: number;
  /** Buildings lose slices from the top as they are hurt. */
  crumbles?: boolean;
  /** Slow turning, for runes and similar. */
  spin?: number;
  /** Colour washed over the picture: a cheap variant without new art. */
  tint?: Rgb; wash?: number;
  light?: { color: Rgb; radius: number; height: number };
  /** Where the health bar floats, in world units. Defaults to the top of the stack. */
  barHeight?: number;
}
export interface ProjectileSkin {
  stack?: StackSource; scale?: number; height?: number; spin?: number;
  /** Spark colours left behind. */
  trail?: string[]; trailRate?: number;
  light?: { color: Rgb; radius: number };
  /** Runs every frame, for anything special. */
  update?: (kit: FxKit, p: Projectile, dt: number, age: number) => void;
}
export type EffectSkin = (kit: FxKit, e: FxEvent) => void;
/** Called once when the zone appears. The returned function runs every frame until it ends. */
export type ZoneSkin = (kit: FxKit, z: Zone) => ((dt: number, age: number) => void) | void;
/** What a buff or debuff looks like while worn. */
export interface StatusSkin { tint?: Rgb; wash?: number; ghost?: number; stack?: StackSource; stackScale?: number; stackHeight?: number; spin?: number; sparks?: string[]; rate?: number; replace?: StackSource; light?: Rgb }

export interface MapSkin {
  /** Dark to light, for each kind of ground. */
  ground: { mountain: string[]; deep: string[]; road: string[]; bed: string[]; cliff: string[]; base: [string[], string[]] };
  water: string[];
  /** Fills everything units cannot walk on. */
  woods: { mountain: StackSource[]; deep: StackSource[]; river: StackSource[] };
  /** Low things scattered on open ground. */
  litter: { mountain: StackSource[]; deep: StackSource[]; river: StackSource[] };
  ambient: { day: Rgb; night: Rgb };
  /** Light over each half of the map, multiplied with the ambient. */
  mood: { mountain: Rgb; deep: Rgb };
  /** Low mist drifting over the Deep, 0 to 1. */
  haze: number;
}

export interface Skin {
  id: string; name: string;
  units: Record<string, UnitSkin>;
  runes: Record<string, UnitSkin>;
  projectiles: Record<string, ProjectileSkin>;
  effects: Record<string, EffectSkin>;
  zones: Record<string, ZoneSkin>;
  statuses: Record<string, StatusSkin>;
  map: MapSkin;
  /** Pictures effects use, built before the match so nothing hitches. */
  preload?: StackSource[];
}
export type SkinPatch = { id: string; name: string } & { [K in Exclude<keyof Skin, 'id' | 'name' | 'preload'>]?: Partial<Skin[K]> };
