import { pick } from '../core/math.js';

/** A rune decorates the numbers of any skill whose tags it understands. New runes need no skill changes. */
class Rune {
  constructor(id, name, text, tags, color, glyph, apply) { Object.assign(this, { id, name, text, tags, color, glyph, apply }); Object.freeze(this); }
  fits(skillDef) { return !this.tags || this.tags.some((t) => skillDef.tags.includes(t)); }
}
export const RUNES = [
  new Rune('multi', 'Phân Thân', 'Thêm 2 đạn hoặc 2 lần rơi, giảm 20% sát thương', ['projectile', 'summon', 'ultimate'], 0x6fdcff, 'III', (s) => { s.count += 2; s.mult *= 0.8; }),
  new Rune('wide', 'Bành Trướng', 'Phạm vi rộng hơn 40%', ['area', 'melee', 'projectile'], 0x63ffb0, 'O', (s) => { s.radius *= 1.4; s.scale = (s.scale ?? 1) * 1.3; s.size = (s.size ?? 0.5) * 1.35; if (s.splash) s.splash *= 1.4; }),
  new Rune('repeat', 'Vang Vọng', 'Thi triển lặp lại thêm một lần, giảm 25% sát thương', null, 0xa9b8ff, 'II', (s) => { s.repeat += 1; s.mult *= 0.75; }),
  new Rune('chain', 'Liên Hoàn', 'Nảy sang thêm 3 mục tiêu', ['projectile', 'chain'], 0x9fb4ff, 'Z', (s) => { s.chain += 3; }),
  new Rune('fire', 'Hoả Ấn', 'Đổi thành lửa, thiêu đốt, thêm 25% sát thương', null, 0xff8126, 'V', (s) => { s.element = 'fire'; s.status = 'burn'; s.mult *= 1.25; s.color = 0xff7a20; }),
  new Rune('ice', 'Băng Ấn', 'Đổi thành băng, làm chậm, thêm 15% sát thương', null, 0x8fe8ff, 'X', (s) => { s.element = 'cold'; s.status = 'chill'; s.mult *= 1.15; s.color = 0x6fdcff; }),
  new Rune('leech', 'Huyết Khế', 'Hút 5% sát thương thành máu', null, 0xff4a5a, 'U', (s) => { s.leech = (s.leech ?? 0) + 5; }),
  new Rune('burst', 'Tử Bạo', 'Kẻ địch chết vì chiêu này sẽ phát nổ', null, 0xffb347, 'W', (s) => { s.explode = true; }),
  new Rune('swift', 'Thần Tốc', 'Hồi chiêu nhanh hơn 35%', ['melee', 'area', 'summon', 'chain', 'projectile'], 0xffe27a, 'N', (s) => { s.cooldown *= 0.65; }),
  new Rune('deadly', 'Sát Ý', 'Thêm 25% tỉ lệ chí mạng', null, 0xff6b9a, 'A', (s) => { s.critBonus = (s.critBonus ?? 0) + 25; }),
];
export const runeById = (id) => RUNES.find((r) => r.id === id) ?? null;
export const randomRune = () => pick(RUNES);
