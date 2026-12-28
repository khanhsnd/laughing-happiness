/** How fast a match grows. Every rule that depends on speed asks the pace, so a new mode is one more entry here. */
export interface Pace {
  id: 'normal' | 'turbo'; name: string; description: string;
  gold: number; xp: number;
  /** Share of the usual time spent dead. */
  respawn: number;
  /** Share of the usual wait between two Waystones. */
  waystone: number;
  /** How much faster couriers fly. */
  courier: number;
  /** How fast the match ages: stronger waves, crumbling walls and bots leaving their lanes. */
  aging: number;
}
export const PACES: Record<Pace['id'], Pace> = {
  normal: { id: 'normal', name: 'Thường', description: 'Trận đầy đủ, khoảng 30 đến 40 phút.', gold: 1, xp: 1, respawn: 1, waystone: 1, courier: 1, aging: 1 },
  turbo: { id: 'turbo', name: 'Turbo', description: 'Vàng và kinh nghiệm gấp đôi. Hồi sinh, cuộn Waystone và thú đưa đồ đều nhanh hơn.', gold: 2, xp: 2, respawn: 0.6, waystone: 0.5, courier: 2.2, aging: 1.8 },
};
