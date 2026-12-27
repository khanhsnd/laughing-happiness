const S = (id, name, kind, icon, element, anim, cast, cooldown, cost, tags, spec, text, ai) => ({ id, name, kind, icon, element, anim, cast, cooldown, cost, tags, spec, text, ai });

/** ai: r = distance a bot likes to use it from, n = enemies it wants nearby. */
export const HEROES = [
  {
    id: 'blade', name: 'Huyết Kiếm', title: 'Kẻ chém đôi mặt trăng', role: 'Cận chiến', blurb: 'Lao vào giữa bầy quái, xoay kiếm và hút máu để sống. Dễ chơi nhất.',
    base: { life: 170, mana: 90, damage: 13, armour: 26, move: 5.9, crit: 8, leech: 1.5 }, prefer: 1.9, bars: [5, 4, 2],
    skills: [
      S('cleave', 'Trảm', 'Cleave', 'slash', 'physical', 'swing', 0.42, 0, 0, ['melee', 'area'], { mult: 1.15, radius: 3, knock: 2 }, 'Chém một vòng cung rộng trước mặt.', { r: 2.6, n: 1 }),
      S('bloodmoon', 'Huyết Nguyệt Trảm', 'Volley', 'wave', 'physical', 'swing', 0.45, 2.6, 14, ['projectile'], { mult: 2, visual: 'crescent', speed: 19, range: 13, pierce: 99, size: 1.4, scale: 1.25, trail: 2, spread: 0.45, sound: 'swing' }, 'Phóng lưỡi trăng xuyên qua mọi kẻ địch.', { r: 9, n: 1 }),
      S('quake', 'Địa Chấn', 'LeapSlam', 'slam', 'physical', null, 0.05, 5, 20, ['melee', 'area'], { mult: 3, radius: 3.8, range: 10, stun: 1 }, 'Nhảy tới và giáng xuống, làm choáng cả vùng.', { r: 8, n: 2 }),
      S('whirl', 'Lốc Kiếm', 'Whirl', 'whirl', 'physical', null, 0.05, 7, 26, ['melee', 'area'], { mult: 0.95, radius: 3.5, leech: 3 }, 'Xoay kiếm liên tục, kéo địch vào và hút máu.', { r: 3, n: 3 }),
      S('swordfall', 'Thiên Kiếm Giáng', 'Rain', 'swords', 'physical', 'raise', 0.7, 24, 45, ['area', 'ultimate'], { mult: 3.4, radius: 2.8, range: 11, spreadR: 6.5, drops: 12, gap: 0.16, style: 'sword', stun: 0.6 }, 'Gọi mưa kiếm khổng lồ xuống chiến trường.', { r: 9, n: 4 }),
    ],
    skins: [
      { id: 'crimson', name: 'Trăng Máu', armor: 0x2b2a31, trim: 0xc08a45, cloth: 0x7c1220, cloth2: 0x1d1518, skin: 0xc99a80, glow: 0xff2e3c },
      { id: 'frost', name: 'Sương Vương', armor: 0x9fb6c4, trim: 0xe8f4fa, cloth: 0x1d4a70, cloth2: 0x18232c, skin: 0xc4a898, glow: 0x55d8ff, wings: true },
      { id: 'sun', name: 'Thánh Dương', armor: 0xd9c9a0, trim: 0xffc94a, cloth: 0xe9e1cf, cloth2: 0x5a3b1c, skin: 0xd6a382, glow: 0xffb02e, wings: true, halo: true },
    ],
  },
  {
    id: 'storm', name: 'Lôi Vu', title: 'Người giữ cơn bão cuối', role: 'Phép thuật', blurb: 'Sét nhảy từ con này sang con khác. Yếu máu nhưng dịch chuyển tức thời.',
    base: { life: 115, mana: 160, damage: 13, armour: 8, move: 5.6, crit: 12, manaRegen: 5 }, prefer: 9, bars: [2, 5, 4],
    skills: [
      S('spark', 'Tia Điện', 'Volley', 'bolt', 'lightning', 'cast', 0.42, 0, 0, ['projectile'], { mult: 1, visual: 'orb', speed: 24, range: 15, chain: 1, sound: 'zap' }, 'Bắn cầu điện, nảy thêm một lần.', { r: 11, n: 1 }),
      S('chain', 'Xích Lôi', 'ChainBolt', 'chain', 'lightning', 'cast', 0.4, 2.2, 15, ['chain'], { mult: 1.7, chain: 5, range: 13 }, 'Tia sét nhảy qua sáu mục tiêu.', { r: 11, n: 1 }),
      S('blink', 'Lôi Bộ', 'Blink', 'blink', 'lightning', null, 0.05, 5, 18, ['area'], { mult: 2, radius: 3.2, range: 8, stun: 0.5 }, 'Dịch chuyển, để lại hai vụ nổ điện.', { r: 3, n: 2, escape: true }),
      S('tempest', 'Cầu Bão', 'TempestOrb', 'orb', 'lightning', 'cast', 0.5, 7, 30, ['projectile', 'chain', 'area'], { mult: 0.65, radius: 5, speed: 5, range: 13 }, 'Quả cầu trôi chậm, giật sét mọi thứ quanh nó.', { r: 9, n: 2 }),
      S('thunder', 'Bão Thiên Lôi', 'Rain', 'storm', 'lightning', 'raise', 0.7, 24, 55, ['area', 'ultimate'], { mult: 2.5, radius: 2.7, range: 13, spreadR: 7.5, drops: 24, gap: 0.11, style: 'storm' }, 'Hai mươi bốn tia sét đánh xuống từ bầu trời.', { r: 12, n: 4 }),
    ],
    skins: [
      { id: 'azure', name: 'Bão Lam', armor: 0x39424f, trim: 0xd9b45c, cloth: 0x1c3566, cloth2: 0x3a5a9a, skin: 0xe0b79c, hair: 0xe6ecf5, glow: 0x5c9dff },
      { id: 'rose', name: 'Hồng Lôi', armor: 0x3a2030, trim: 0xf0c0a0, cloth: 0x6d1642, cloth2: 0xb83a6c, skin: 0xe8bfa8, hair: 0x2a0d18, glow: 0xff4f9a, halo: true },
      { id: 'jade', name: 'Long Nữ', armor: 0x123c34, trim: 0xf2cf6a, cloth: 0xe8efe4, cloth2: 0x1c7d68, skin: 0xe2bb9c, hair: 0x101a18, glow: 0x2effc0, wings: true, halo: true },
    ],
  },
  {
    id: 'archer', name: 'Ảnh Cung', title: 'Mũi tên đi trước tiếng gió', role: 'Bắn xa', blurb: 'Đứng xa, bắn nhanh, nhảy lùi để lại bẫy băng. Chí mạng rất cao.',
    base: { life: 130, mana: 110, damage: 13, armour: 14, move: 6.2, crit: 18, critMulti: 25 }, prefer: 10, bars: [3, 3, 5],
    skills: [
      S('arrow', 'Tiễn', 'Volley', 'arrow', 'cold', 'shoot', 0.36, 0, 0, ['projectile'], { mult: 0.95, visual: 'arrow', speed: 34, range: 18, pierce: 1 }, 'Mũi tên nhanh, xuyên một mục tiêu.', { r: 13, n: 1 }),
      S('fan', 'Vũ Tiễn', 'Volley', 'fan', 'cold', 'shoot', 0.42, 2.8, 15, ['projectile'], { mult: 1.05, count: 7, visual: 'arrow', speed: 30, range: 15, pierce: 2, spread: 0.13 }, 'Bắn bảy mũi tên hình quạt.', { r: 9, n: 1 }),
      S('vault', 'Băng Bộ', 'Vault', 'vault', 'cold', null, 0.05, 5, 16, ['area'], { mult: 2.6, radius: 3.8, range: 6.5, stun: 1.2 }, 'Nhảy lùi, để lại bẫy băng phát nổ.', { r: 3.5, n: 1, escape: true }),
      S('arrowrain', 'Tiễn Vũ', 'Rain', 'rain', 'cold', 'shoot', 0.5, 7, 28, ['area'], { mult: 0.95, radius: 2, range: 14, spreadR: 4.6, drops: 24, gap: 0.08, style: 'arrow' }, 'Mưa tên phủ kín một vùng.', { r: 12, n: 2 }),
      S('phoenix', 'Phượng Hoàng Tiễn', 'Volley', 'phoenix', 'fire', 'shoot', 0.75, 22, 45, ['projectile', 'ultimate'], { mult: 9, visual: 'phoenix', speed: 17, range: 26, pierce: 99, size: 2.6, scale: 1.25, trail: 6, spread: 0.5, fireTrail: true, ghostly: true, sound: 'roar' }, 'Phượng hoàng lửa bay xuyên chiến trường, để lại vệt cháy.', { r: 13, n: 4 }),
    ],
    skins: [
      { id: 'shade', name: 'Lam Ảnh', armor: 0x2a3b3c, trim: 0xb9a66a, cloth: 0x14474a, cloth2: 0x17211f, skin: 0xd0a184, glow: 0x3ff0e0 },
      { id: 'ember', name: 'Hoả Vũ', armor: 0x3c211a, trim: 0xe0a04c, cloth: 0x9c3412, cloth2: 0x2a1511, skin: 0xc8957a, glow: 0xff7424, wings: true },
      { id: 'moon', name: 'Nguyệt Thần', armor: 0xcfd6e2, trim: 0xf3e3b0, cloth: 0xf1f2f6, cloth2: 0x51607a, skin: 0xe2bda4, glow: 0xcfe2ff, wings: true, halo: true },
    ],
  },
  {
    id: 'soul', name: 'Hồn Sư', title: 'Bạn cũ của tử thần', role: 'Triệu hồi & hồi máu', blurb: 'Gọi xương cốt đánh thuê, hồi máu cho cả đội, mở hố đen nuốt quái.',
    base: { life: 135, mana: 140, damage: 12.5, armour: 12, move: 5.5, crit: 7, manaRegen: 3, lifeRegen: 2 }, prefer: 8, bars: [3, 4, 3],
    skills: [
      S('wisp', 'Hồn Hoả', 'Volley', 'wisp', 'void', 'cast', 0.46, 0, 0, ['projectile'], { mult: 1.05, visual: 'skull', speed: 15, range: 17, homing: 5, splash: 1.8, sound: 'cast' }, 'Đầu lâu lửa tự tìm mục tiêu.', { r: 11, n: 1 }),
      S('spear', 'Cốt Thương', 'Volley', 'spear', 'void', 'cast', 0.42, 2.8, 16, ['projectile'], { mult: 1.35, count: 3, visual: 'shard', speed: 25, range: 15, pierce: 4, scale: 1.5, spread: 0.2 }, 'Ba ngọn thương xương xuyên hàng.', { r: 10, n: 1 }),
      S('spring', 'Suối Hồn', 'Sanctuary', 'spring', 'void', 'raise', 0.5, 10, 28, ['area'], { mult: 0.5, radius: 4.2, range: 9 }, 'Vùng đất hồi máu cho đồng đội và thiêu đốt quái.', { r: 8, n: 1, heal: true }),
      S('raise', 'Gọi Hồn', 'RaiseDead', 'skull', 'void', 'raise', 0.55, 13, 32, ['summon'], { mult: 0.9, count: 3, life: 16 }, 'Dựng ba chiến binh xương đánh thay bạn.', { r: 11, n: 1 }),
      S('hole', 'Hố Đen', 'Singularity', 'hole', 'void', 'raise', 0.7, 24, 55, ['area', 'ultimate'], { mult: 1, radius: 5.8, range: 12 }, 'Hút mọi thứ vào tâm rồi phát nổ.', { r: 11, n: 4 }),
    ],
    skins: [
      { id: 'grave', name: 'U Hồn', armor: 0x2c302c, trim: 0x8f8a63, cloth: 0x17241f, cloth2: 0x27382f, skin: 0xd8cfb4, glow: 0x4dff9c },
      { id: 'blood', name: 'Huyết Tế', armor: 0x271517, trim: 0xb8843e, cloth: 0x4a0d14, cloth2: 0x2a0a0e, skin: 0xd8cfb4, glow: 0xff3d2a, halo: true },
      { id: 'gold', name: 'Minh Đế', armor: 0x1f1c18, trim: 0xffcf5a, cloth: 0x211d2a, cloth2: 0x6b4f1d, skin: 0xd8cfb4, glow: 0xffd23f, wings: true, halo: true },
    ],
  },
];
export const heroDef = (id) => HEROES.find((h) => h.id === id);
export const BOT_NAMES = ['Tí Sét', 'Mèo Ú', 'Lão Hạc', 'Bánh Mì', 'Gió Mùa', 'Cú Đêm', 'Trà Đá', 'Sóng Thần', 'Chú Cuội', 'Kẹo Kéo', 'Rồng Con', 'Phở Bò'];
