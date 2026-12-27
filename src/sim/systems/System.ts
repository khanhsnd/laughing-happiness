/** A self-contained rule set the game steps once per tick. */
export interface System { update(dt: number): void }
