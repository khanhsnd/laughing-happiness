import type { Vec2 } from '../core/math';
import type { LaneId, Team } from '../core/types';

export type CampTier = 'small' | 'medium' | 'large' | 'ancient' | 'guardian';
export interface CampDef { pos: Vec2; tier: CampTier; side: Team }
export interface TowerDef { pos: Vec2; team: Team; lane: LaneId | 'base'; tier: 1 | 2 | 3 | 4 }
export interface BarracksDef { pos: Vec2; team: Team; lane: LaneId; ranged: boolean }

/** Everything the rules need to know about a map. How it looks lives in the skins. */
export interface MapDefinition {
  readonly id: string;
  /** Half the side length, in game units. */
  readonly half: number;
  /** Waypoints for each lane, from Mountain to Deep. */
  readonly lanes: Record<LaneId, Vec2[]>;
  readonly river: Vec2[];
  readonly paths: Vec2[][];
  readonly camps: CampDef[];
  readonly towers: TowerDef[];
  readonly barracks: BarracksDef[];
  readonly ancients: [Vec2, Vec2];
  readonly fountains: [Vec2, Vec2];
  readonly bossPits: [Vec2, Vec2];
  readonly powerRunes: Vec2[];
  readonly bountyRunes: Vec2[];
  readonly wardSpots: Vec2[];
  readonly baseRadius: number;
  isWalkable(p: Vec2): boolean;
  /** 0 river, 1 ground, 2 base high ground. */
  elevation(p: Vec2): number;
}
