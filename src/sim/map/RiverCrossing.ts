import { dist, distToPolyline, lerp, vec, type Vec2 } from '../core/math';
import { LANES, Team, type LaneId } from '../core/types';
import type { BarracksDef, CampDef, CampTier, MapDefinition, TowerDef } from './MapDefinition';

const mirror = (p: Vec2): Vec2 => vec(-p.x, -p.y);
const LANE_HALF = 430, RIVER_HALF = 620, PATH_HALF = 235, CAMP_R = 430, PIT_R = 470;

/** Three lanes, a diagonal river and two jungles. Point-symmetric, so neither side has an edge. */
export class RiverCrossing implements MapDefinition {
  readonly id = 'river-crossing';
  readonly half = 7680;
  readonly baseRadius = 2250;
  readonly ancients: [Vec2, Vec2] = [vec(-5850, 5850), vec(5850, -5850)];
  readonly fountains: [Vec2, Vec2] = [vec(-7050, 7050), vec(7050, -7050)];
  readonly lanes: Record<LaneId, Vec2[]> = {
    top: [vec(-6240, 5600), vec(-6240, -4960), vec(-4960, -6240), vec(5600, -6240)],
    mid: [vec(-5600, 5600), vec(5600, -5600)],
    bot: [vec(-5600, 6240), vec(4960, 6240), vec(6240, 4960), vec(6240, -5600)],
  };
  readonly river = [vec(-7000, -7000), vec(7000, 7000)];
  readonly bossPits: [Vec2, Vec2] = [vec(-1000, -2800), vec(1000, 2800)];
  readonly powerRunes = [vec(-2050, -2050), vec(2050, 2050)];
  readonly bountyRunes = [vec(-3200, 500), vec(1500, 4300), vec(3200, -500), vec(-1500, -4300)];
  readonly wardSpots = [
    vec(-1500, -900), vec(1500, 900), vec(900, 1500), vec(-900, -1500), vec(-3700, -3300), vec(3700, 3300),
    vec(-4300, -900), vec(4300, 900), vec(2300, 4300), vec(-2300, -4300), vec(-2200, -300), vec(2200, 300),
  ];
  readonly paths: Vec2[][];
  readonly camps: CampDef[];
  readonly towers: TowerDef[] = [];
  readonly barracks: BarracksDef[] = [];

  constructor() {
    const half: Vec2[][] = [
      [vec(-2500, 2500), vec(-2600, 4300), vec(-2600, 6240)],
      [vec(-2600, 4300), vec(-900, 3300), vec(-600, 1900), vec(-450, 450)],
      [vec(-600, 1900), vec(1300, 1900)],
      [vec(-900, 3300), vec(700, 4300), vec(2300, 4300), vec(3300, 3600)],
      [vec(700, 4300), vec(700, 6240)],
      [vec(2300, 4300), vec(2300, 6240)],
      [vec(-3300, 3300), vec(-4200, 1300), vec(-6240, 1300)],
      [vec(-4200, 1300), vec(-2200, -300), vec(-1200, 1200)],
      [vec(-2200, -300), vec(-1400, -900)],
      [vec(-4200, 1300), vec(-4300, -900), vec(-6240, -900)],
      [vec(-4300, -900), vec(-4600, -2900), vec(-3700, -3300)],
      [vec(-4600, -2900), vec(-6240, -2900)],
      [vec(1000, 2800), vec(1750, 2150)],
      [vec(2300, 4300), vec(3750, 5000)],
      [vec(-4600, -2900), vec(-5350, -1900), vec(-6240, -1900)],
      [vec(-4200, 1300), vec(-5050, 250), vec(-4300, -900)],
    ];
    this.paths = [...half, ...half.map((l) => l.map(mirror))];
    const camp = (x: number, y: number, tier: CampTier): CampDef[] => [
      { pos: vec(x, y), tier, side: Team.Mountain }, { pos: vec(-x, -y), tier, side: Team.Deep }];
    this.camps = [
      ...camp(700, 4300, 'small'), ...camp(-2600, 4300, 'medium'), ...camp(2300, 4300, 'medium'), ...camp(-900, 3300, 'large'),
      ...camp(-600, 1900, 'large'), ...camp(-4200, 1300, 'medium'), ...camp(-2200, -300, 'large'), ...camp(-4300, -900, 'ancient'),
      ...camp(-4600, -2900, 'medium'), ...camp(3750, 5000, 'small'), ...camp(-5350, -1900, 'small'), ...camp(-5050, 250, 'guardian'),
    ];
    this.buildBases();
  }

  private buildBases(): void {
    const side: Record<LaneId, Vec2> = { top: vec(250, 0), mid: vec(180, 180), bot: vec(0, -250) };
    const at: Record<LaneId, number[]> = { top: [0.405, 0.25, 0.085], mid: [0.395, 0.27, 0.125], bot: [0.405, 0.25, 0.085] };
    for (const lane of LANES) {
      at[lane].forEach((t, i) => {
        const p = this.alongLane(lane, t), o = side[lane];
        const pos = vec(p.x + o.x, p.y + o.y);
        this.towers.push({ pos, team: Team.Mountain, lane, tier: (i + 1) as 1 | 2 | 3 });
      });
      const q = this.alongLane(lane, lane === 'mid' ? 0.085 : 0.05), o = lane === 'mid' ? vec(230, 230) : lane === 'top' ? vec(300, 0) : vec(0, 300);
      this.barracks.push({ pos: vec(q.x - o.x, q.y - o.y), team: Team.Mountain, lane, ranged: false });
      this.barracks.push({ pos: vec(q.x + o.x, q.y + o.y), team: Team.Mountain, lane, ranged: true });
    }
    this.towers.push({ pos: vec(-5750, 5350), team: Team.Mountain, lane: 'base', tier: 4 }, { pos: vec(-5350, 5750), team: Team.Mountain, lane: 'base', tier: 4 });
    // The Deep's top lane is the mirror image of the Mountain's bottom lane.
    const swap = { top: 'bot', bot: 'top', mid: 'mid', base: 'base' } as const;
    for (const t of [...this.towers]) this.towers.push({ ...t, pos: mirror(t.pos), team: Team.Deep, lane: swap[t.lane] });
    for (const b of [...this.barracks]) this.barracks.push({ ...b, pos: mirror(b.pos), team: Team.Deep, lane: swap[b.lane] as LaneId });
  }

  private alongLane(lane: LaneId, t: number): Vec2 {
    const line = this.lanes[lane];
    let total = 0;
    for (let i = 0; i + 1 < line.length; i++) total += dist(line[i], line[i + 1]);
    let left = total * t;
    for (let i = 0; i + 1 < line.length; i++) {
      const d = dist(line[i], line[i + 1]);
      if (left <= d) return vec(lerp(line[i].x, line[i + 1].x, left / d), lerp(line[i].y, line[i + 1].y, left / d));
      left -= d;
    }
    return line[line.length - 1];
  }

  private inBase(p: Vec2): boolean {
    return Math.min(dist(p, vec(-6240, 6240)), dist(p, vec(6240, -6240))) < this.baseRadius;
  }

  riverDistance(p: Vec2): number { return Math.abs(p.x - p.y + 280 * Math.sin((p.x + p.y) * 0.00075)) / Math.SQRT2; }

  laneDistance(p: Vec2): number { return Math.min(...LANES.map((l) => distToPolyline(p, this.lanes[l]))); }

  isWalkable(p: Vec2): boolean {
    if (Math.max(Math.abs(p.x), Math.abs(p.y)) > this.half - 330) return false;
    if (this.inBase(p) || this.laneDistance(p) < LANE_HALF || this.riverDistance(p) < RIVER_HALF) return true;
    if (this.camps.some((c) => dist(c.pos, p) < CAMP_R) || this.bossPits.some((c) => dist(c, p) < PIT_R)) return true;
    return this.paths.some((l) => distToPolyline(p, l) < PATH_HALF);
  }

  elevation(p: Vec2): number {
    if (this.inBase(p)) return 2;
    return this.riverDistance(p) < RIVER_HALF - 60 && this.laneDistance(p) > 300 ? 0 : 1;
  }
}
