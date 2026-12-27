/** Everything that makes a zone look and fight differently lives here; ZoneBuilder just reads it. */
export const ZONES = [
  {
    id: 'grave', name: 'Nghĩa Địa Trăng Máu', tagline: 'Nơi người chết vẫn còn nghe trống trận',
    fog: 0x10191b, fogDensity: 0.021, sky: 0x7fa9b4, bounce: 0x2a1714, ambient: 0.85, moon: 0xffb8a4, moonPower: 2.6, accent: 0xd8323c, tint: 0xfff0ea,
    ground: { stone: 0x5d6a69, dirt: 0x3a3230, crack: 0xd8323c, stoneCells: 13, cover: 0.47, crackGlow: 0 },
    grass: { color: 0x5d2a28, tip: 0xb4483e, count: 3800, height: 0.55 },
    props: { tomb: 74, obelisk: 14, deadTree: 26, arch: 7, brazier: 16, rubble: 60 }, lamp: 0xff6a3c,
    motes: { color: 0xff5a48, size: 0.13, up: 0.5 },
    monsters: { palette: { flesh: 0xcabf9f, hide: 0x3b2226, metal: 0x565c62, glow: 0xff4238 }, packs: ['skeleton', 'skeleton', 'caster', 'hound', 'wraith', 'brute'] },
    boss: 'gravelord',
  },
  {
    id: 'crystal', name: 'Rừng Pha Lê Vỡ', tagline: 'Thời gian đóng băng, và nó đang nứt ra',
    fog: 0x0b2229, fogDensity: 0.02, sky: 0x86dcea, bounce: 0x12252c, ambient: 0.6, moon: 0xc4ecff, moonPower: 1.6, accent: 0x46e6f0, tint: 0xe8fbff,
    ground: { stone: 0x4a636b, dirt: 0x1f3238, crack: 0x37dfe8, stoneCells: 11, cover: 0.46, crackGlow: 0.4 },
    grass: { color: 0x1f5b63, tip: 0x7df0ee, count: 3400, height: 0.5 },
    props: { crystal: 84, crystalTree: 26, obelisk: 10, arch: 6, brazier: 12, rubble: 46 }, lamp: 0x4ff0ff,
    motes: { color: 0xa8f6ff, size: 0.11, up: -0.35 },
    monsters: { palette: { flesh: 0x9ccfd6, hide: 0x1d4650, metal: 0x4d7480, glow: 0x5ffbff }, packs: ['wraith', 'caster', 'hound', 'skeleton', 'brute', 'imp'] },
    boss: 'crystalQueen',
  },
  {
    id: 'forge', name: 'Lò Luyện Địa Tâm', tagline: 'Trái tim của mặt trăng đang tan chảy',
    fog: 0x1d0f0b, fogDensity: 0.022, sky: 0xb98468, bounce: 0x5a1a08, ambient: 0.75, moon: 0xffc794, moonPower: 2.0, accent: 0xff6a1a, tint: 0xffeedd,
    ground: { stone: 0x3c3634, dirt: 0x2a201d, crack: 0xff5a14, stoneCells: 11, cover: 0.34, crackGlow: 1 },
    grass: { color: 0x2a1712, tip: 0xff6a24, count: 1500, height: 0.4 },
    props: { lavaRock: 78, obelisk: 16, forgeSpire: 24, arch: 8, brazier: 18, rubble: 56 }, lamp: 0xff7a22,
    motes: { color: 0xff8a30, size: 0.16, up: 1.3 },
    monsters: { palette: { flesh: 0x5a3a30, hide: 0x3a1712, metal: 0x3a3330, glow: 0xff7a1e }, packs: ['imp', 'brute', 'hound', 'caster', 'skeleton', 'imp'] },
    boss: 'infernal',
  },
];
