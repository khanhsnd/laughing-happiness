export enum Team { Mountain = 0, Deep = 1, Neutral = 2 }
export const enemyOf = (t: Team): Team => (t === Team.Mountain ? Team.Deep : t === Team.Deep ? Team.Mountain : Team.Neutral);
export const LANE_NAMES = { top: 'đường trên', mid: 'đường giữa', bot: 'đường dưới' } as const;
export const TEAM_NAMES = ['Phe Núi', 'Phe Biển', 'Quái rừng'] as const;

/** Names used inside skin keys. */
export const SIDE = ['mountain', 'deep', 'neutral'] as const;

export type LaneId = 'top' | 'mid' | 'bot';
export const LANES: readonly LaneId[] = ['top', 'mid', 'bot'];

export type DamageType = 'physical' | 'magical' | 'pure';
export type Attribute = 'str' | 'agi' | 'int';
export type UnitKind = 'hero' | 'creep' | 'neutral' | 'boss' | 'tower' | 'barracks' | 'ancient' | 'fountain' | 'ward' | 'courier';

/** Bit flags, OR-ed together from every active modifier on a unit. */
export const Flag = {
  Stunned: 1, Rooted: 2, Silenced: 4, Disarmed: 8, Invisible: 16, MagicImmune: 32,
  Invulnerable: 64, Hexed: 128, Revealed: 256, Phased: 512, Muted: 1024, TrueStrike: 2048, Unseen: 4096,
} as const;
