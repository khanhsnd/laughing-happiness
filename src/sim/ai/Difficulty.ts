export interface Difficulty {
  id: 'normal' | 'hard' | 'brutal'; name: string; description: string;
  /** Seconds between decisions, and the delay before reacting to a threat. */
  think: number; reaction: number;
  aimError: number;
  /** Chance to see and sidestep a skillshot or a marked area. */
  dodge: number;
  lastHitError: number;
  income: number;
}
export const DIFFICULTIES: Record<Difficulty['id'], Difficulty> = {
  normal: { id: 'normal', name: 'Khó', description: 'Chơi có bài bản, nhưng vẫn mắc lỗi như người.', think: 0.3, reaction: 0.45, aimError: 90, dodge: 0.25, lastHitError: 0.3, income: 0.85 },
  hard: { id: 'hard', name: 'Rất khó', description: 'Nhanh, chính xác, phối hợp tốt. Không được cộng thêm gì.', think: 0.16, reaction: 0.22, aimError: 35, dodge: 0.65, lastHitError: 0.1, income: 1 },
  brutal: { id: 'brutal', name: 'Ác mộng', description: 'Phản xạ gần như hoàn hảo, thêm 20% vàng và kinh nghiệm.', think: 0.1, reaction: 0.12, aimError: 10, dodge: 0.9, lastHitError: 0.03, income: 1.2 },
};
