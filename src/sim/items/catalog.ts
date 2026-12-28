import type { ItemDef } from './Item';
import type { AttackContext, Modifier, ModifierSpec } from '../combat/Modifier';
import { Flag } from '../core/types';
import {
  BerserkRush, BlinkStep, ClarityDraught, CycloneLift, ForcePush, FrostNova, GhostForm, GroveHeal, HealingSalve, HexTotem, ManaBurst, PhaseStep, PlaceWard, Refresh, RevealDust,
  RiverPearl, SanctumWard, ShadowWalk, ShieldWall, SilenceSeal, SpellBurst, StunBash, VampiricRage, WandBurst, Waystone,
} from './actives';

const defs: ItemDef[] = [];
const add = (d: ItemDef) => { defs.push(d); };

// --- building blocks shared by passives
const crit = (chance: number, mult: number): ModifierSpec['hooks'] => ({ prepareAttack: (a, m) => { if (!a.target.isStructure && m.owner.game.rng.chance(chance)) a.crit = Math.max(a.crit, mult); } });
const onHit = (fn: (a: AttackContext, m: Modifier) => void): ModifierSpec['hooks'] => ({ attackLanded: (a, m) => { if (a.target.alive && !a.target.isStructure) fn(a, m); } });
const cleave = (share: number): ModifierSpec['hooks'] => onHit((a, m) => {
  const o = m.owner, g = o.game;
  if (o.isRanged) return;
  g.events.emit('fx', { name: 'cleave', pos: { ...a.target.pos }, unit: o, radius: 330 });
  for (const u of g.unitsInRadius(a.target.pos, 330, (x) => x !== a.target && x.isEnemyOf(o) && !x.isStructure && x.targetable)) g.damage({ source: o, target: u, amount: a.damage * share, type: 'physical', spell: false });
});

// --- consumables
add({ id: 'waystone', name: 'Waystone Scroll', cost: 100, category: 'consumables', pocket: true, icon: { glyph: 'scroll', color: '#8ea9bd' }, active: () => new Waystone(), description: 'Dịch chuyển tới công trình phe mình. Có túi riêng (phím T).' });
add({ id: 'salve', name: 'Healing Salve', cost: 100, category: 'consumables', charges: 1, stacks: true, consumable: true, icon: { glyph: 'flask', color: '#717a44' }, active: () => new HealingSalve() });
add({ id: 'clarity', name: 'Clarity Draught', cost: 50, category: 'consumables', charges: 1, stacks: true, consumable: true, icon: { glyph: 'flask', color: '#56759a' }, active: () => new ClarityDraught() });
add({ id: 'watcher', name: 'Watcher Totem', cost: 0, category: 'consumables', charges: 1, stacks: true, consumable: true, stock: { max: 4, every: 120, start: 2 }, icon: { glyph: 'eye', color: '#e6bf55' }, active: () => new PlaceWard(false) });
add({ id: 'seer', name: 'Seer Totem', cost: 50, category: 'consumables', charges: 1, stacks: true, consumable: true, stock: { max: 6, every: 90, start: 3 }, icon: { glyph: 'eye', color: '#4f8f80' }, active: () => new PlaceWard(true) });
add({ id: 'dust', name: 'Dust of Truth', cost: 80, category: 'consumables', charges: 1, stacks: true, consumable: true, icon: { glyph: 'dust', color: '#d8b47c' }, active: () => new RevealDust() });
add({ id: 'river-pearl', name: 'River Pearl', cost: 0, category: 'artifacts', charges: 1, consumable: true, icon: { glyph: 'orb', color: '#c0dfc8' }, active: () => new RiverPearl(), description: 'Rơi ra từ Hollow Turtle, kể từ lần thứ hai nó bị hạ.' });

// --- basics
add({ id: 'twig', name: 'Iron Twig', cost: 50, category: 'attributes', icon: { glyph: 'branch', color: '#94623a' }, stats: { str: 1, agi: 1, int: 1 } });
add({ id: 'gauntlet', name: 'Clay Gauntlet', cost: 140, category: 'attributes', icon: { glyph: 'fist', color: '#a32c1e' }, stats: { str: 3 } });
add({ id: 'slippers', name: 'Reed Slippers', cost: 140, category: 'attributes', icon: { glyph: 'boot', color: '#717a44' }, stats: { agi: 3 } });
add({ id: 'mantle', name: 'Scholar Mantle', cost: 140, category: 'attributes', icon: { glyph: 'robe', color: '#33496f' }, stats: { int: 3 } });
add({ id: 'circlet', name: 'Bronze Circlet', cost: 155, category: 'attributes', icon: { glyph: 'crown', color: '#c0922f' }, stats: { str: 2, agi: 2, int: 2 } });
add({ id: 'ogre-club', name: 'Ogre Club', cost: 1000, category: 'attributes', icon: { glyph: 'hammer', color: '#a32c1e' }, stats: { str: 10 } });
add({ id: 'swift-blade', name: 'Swift Blade', cost: 1000, category: 'attributes', icon: { glyph: 'dagger', color: '#717a44' }, stats: { agi: 10 } });
add({ id: 'sage-staff', name: 'Sage Staff', cost: 1000, category: 'attributes', icon: { glyph: 'staff', color: '#33496f' }, stats: { int: 10 } });
add({ id: 'titan-axe', name: 'Titan Axe', cost: 2800, category: 'attributes', icon: { glyph: 'axe', color: '#cf4a2a' }, stats: { str: 24 } });
add({ id: 'eagle-feather', name: 'Eagle Feather', cost: 2800, category: 'attributes', icon: { glyph: 'feather', color: '#9ba066' }, stats: { agi: 24 } });
add({ id: 'oracle-staff', name: 'Oracle Staff', cost: 2800, category: 'attributes', icon: { glyph: 'staff', color: '#8ea9bd' }, stats: { int: 24 } });
add({ id: 'round-shield', name: 'Round Shield', cost: 200, category: 'equipment', icon: { glyph: 'shield', color: '#6e4526' }, stats: { block: 10 }, description: 'Chặn 10 sát thương từ đòn đánh.' });
add({ id: 'chainmail', name: 'Chainmail', cost: 550, category: 'equipment', icon: { glyph: 'armor', color: '#807a70' }, stats: { armor: 4 } });
add({ id: 'platemail', name: 'Platemail', cost: 1400, category: 'equipment', icon: { glyph: 'armor', color: '#aca491' }, stats: { armor: 10 } });
add({ id: 'broad-blade', name: 'Broad Blade', cost: 1000, category: 'equipment', icon: { glyph: 'sword', color: '#aca491' }, stats: { damage: 15 } });
add({ id: 'claymore', name: 'Claymore', cost: 1350, category: 'equipment', icon: { glyph: 'sword', color: '#d8b47c' }, stats: { damage: 20 } });
add({ id: 'greatsword', name: 'Barrow Greatsword', cost: 2200, category: 'equipment', icon: { glyph: 'sword', color: '#cf4a2a' }, stats: { damage: 40 } });
add({ id: 'relic', name: 'Sunken Relic', cost: 3400, category: 'equipment', icon: { glyph: 'sword', color: '#e6bf55' }, stats: { damage: 60 } });
add({ id: 'gloves', name: 'Gloves of Fervor', cost: 450, category: 'equipment', icon: { glyph: 'fist', color: '#d8b47c' }, stats: { attackSpeed: 20 } });
add({ id: 'hyperstone', name: 'Fever Stone', cost: 2000, category: 'equipment', icon: { glyph: 'gem', color: '#cf4a2a' }, stats: { attackSpeed: 60 } });
add({ id: 'ring', name: 'Ring of Mending', cost: 175, category: 'accessories', icon: { glyph: 'ring', color: '#717a44' }, stats: { hpRegen: 1.3 } });
add({ id: 'robe', name: 'Tide Mask', cost: 175, category: 'accessories', icon: { glyph: 'mask', color: '#56759a' }, stats: { manaRegen: 0.75 } });
add({ id: 'boots', name: 'Worn Boots', cost: 500, category: 'accessories', icon: { glyph: 'boot', color: '#94623a' }, stats: { moveSpeed: 45 } });
add({ id: 'blood-mask', name: 'Blood Mask', cost: 900, category: 'accessories', icon: { glyph: 'mask', color: '#a32c1e' }, stats: { lifesteal: 0.18 } });
add({ id: 'cloak', name: 'Moth Cloak', cost: 800, category: 'accessories', icon: { glyph: 'cloak', color: '#775a7c' }, stats: { magicResist: 0.2 } });
add({ id: 'vigor', name: 'Orb of Vigor', cost: 1000, category: 'accessories', icon: { glyph: 'orb', color: '#a32c1e' }, stats: { maxHp: 250 } });
add({ id: 'talisman', name: 'Mist Talisman', cost: 1300, category: 'accessories', icon: { glyph: 'gem', color: '#86bda6' }, stats: { evasion: 0.15 } });
add({ id: 'ghost-stone', name: 'Ghost Stone', cost: 1500, category: 'accessories', icon: { glyph: 'ghost', color: '#86bda6' }, stats: { str: 5, agi: 5, int: 5 }, active: () => new GhostForm() });
add({ id: 'blink', name: 'Blink Shard', cost: 2250, category: 'accessories', icon: { glyph: 'gem', color: '#8ea9bd' }, active: () => new BlinkStep(), breaksOnDamage: true });
add({ id: 'mystic-orb', name: 'Mystic Orb', cost: 1200, category: 'accessories', icon: { glyph: 'orb', color: '#33496f' }, stats: { maxMana: 300, manaRegen: 1.5 } });

// --- upgrades
add({ id: 'warding-wand', name: 'Warding Wand', cost: 0, category: 'support', recipe: { parts: ['twig', 'twig'], cost: 350 }, icon: { glyph: 'staff', color: '#9ba066' }, stats: { str: 3, agi: 3, int: 3 }, active: () => new WandBurst(20) });
add({ id: 'bracer', name: 'Oathkeeper Bracer', cost: 0, category: 'support', recipe: { parts: ['gauntlet', 'circlet'], cost: 210 }, icon: { glyph: 'fist', color: '#cf4a2a' }, stats: { str: 5, agi: 2, int: 2, hpRegen: 1, damage: 3 } });
add({ id: 'wraith-band', name: 'Hunter Band', cost: 0, category: 'support', recipe: { parts: ['slippers', 'circlet'], cost: 210 }, icon: { glyph: 'ring', color: '#9ba066' }, stats: { agi: 5, str: 2, int: 2, attackSpeed: 6, armor: 1.5 } });
add({ id: 'mind-band', name: 'Seer Band', cost: 0, category: 'support', recipe: { parts: ['mantle', 'circlet'], cost: 210 }, icon: { glyph: 'ring', color: '#56759a' }, stats: { int: 5, str: 2, agi: 2, manaRegen: 0.6, spellAmp: 0.03 } });
add({ id: 'phase-boots', name: 'Phase Greaves', cost: 0, category: 'accessories', recipe: { parts: ['boots', 'chainmail'], cost: 450 }, icon: { glyph: 'boot', color: '#cf4a2a' }, stats: { moveSpeed: 45, damage: 18, armor: 4 }, active: () => new PhaseStep() });
add({ id: 'tread-boots', name: 'Treads of War', cost: 0, category: 'accessories', recipe: { parts: ['boots', 'gloves'], cost: 450 }, icon: { glyph: 'boot', color: '#c0922f' }, stats: { moveSpeed: 45, attackSpeed: 25, str: 4, agi: 6, int: 4 } });
add({ id: 'mana-boots', name: 'Tidal Boots', cost: 0, category: 'accessories', recipe: { parts: ['boots', 'robe'], cost: 725 }, icon: { glyph: 'boot', color: '#56759a' }, stats: { moveSpeed: 50, maxMana: 250 }, active: () => new ManaBurst() });
add({ id: 'pilgrim-boots', name: 'Wayfarer Boots', cost: 0, category: 'accessories', recipe: { parts: ['boots'], cost: 2000 }, icon: { glyph: 'boot', color: '#e6bf55' }, stats: { moveSpeed: 95 } });
add({ id: 'blight-stone', name: 'Blight Stone', cost: 300, category: 'equipment', icon: { glyph: 'gem', color: '#717a44' }, passive: () => ({ id: 'x', hooks: onHit((a, m) => a.target.addModifier({ id: 'corrode', name: 'Mòn giáp', debuff: true, duration: 8, source: m.owner, stats: { armor: -2 } })) }), description: 'Đòn đánh trừ 2 giáp.' });
add({ id: 'ruin-blade', name: 'Ruin Blade', cost: 0, category: 'weapons', recipe: { parts: ['greatsword', 'blight-stone'], cost: 1000 }, icon: { glyph: 'sword', color: '#a32c1e' }, stats: { damage: 50 }, passive: () => ({ id: 'x', hooks: { attackLanded: (a, m) => { a.target.addModifier({ id: 'corrode', name: 'Mòn giáp', debuff: true, duration: 7, source: m.owner, stats: { armor: -6 } }, a.target.isStructure && a.target.alive); } } }), description: 'Đòn đánh trừ 6 giáp, kể cả công trình.' });
add({ id: 'cleaver', name: 'Harvest Cleaver', cost: 0, category: 'weapons', recipe: { parts: ['broad-blade', 'claymore', 'ring', 'robe'], cost: 1000 }, icon: { glyph: 'axe', color: '#d8b47c' }, stats: { damage: 45, hpRegen: 6, manaRegen: 2.5 }, passive: () => ({ id: 'x', hooks: cleave(0.6) }), description: 'Đòn cận chiến gây thêm 60% sát thương cho kẻ địch phía sau mục tiêu.' });
add({ id: 'crystal-edge', name: 'Crystal Edge', cost: 0, category: 'weapons', recipe: { parts: ['broad-blade'], cost: 950 }, icon: { glyph: 'sword', color: '#86bda6' }, stats: { damage: 30 }, passive: () => ({ id: 'x', hooks: crit(0.3, 1.6) }), description: '30% cơ hội chí mạng, gây 160% sát thương.' });
add({ id: 'sunbreaker', name: 'Sunbreaker', cost: 0, category: 'weapons', recipe: { parts: ['crystal-edge', 'greatsword'], cost: 1000 }, icon: { glyph: 'sword', color: '#ec7d3e' }, stats: { damage: 85 }, passive: () => ({ id: 'x', hooks: crit(0.3, 2.25) }), description: '30% cơ hội chí mạng, gây 225% sát thương.' });
add({ id: 'storm-maul', name: 'Storm Maul', cost: 0, category: 'weapons', recipe: { parts: ['gloves', 'claymore'], cost: 1000 }, icon: { glyph: 'bolt', color: '#8ea9bd' }, stats: { damage: 24, attackSpeed: 25 }, passive: () => ({ id: 'x', hooks: chain(0.3, 140, 4) }), description: '30% cơ hội phóng sét trúng 4 kẻ địch, mỗi tên 140 sát thương.' });
add({ id: 'thunderhead', name: 'Thunderhead', cost: 0, category: 'weapons', recipe: { parts: ['storm-maul', 'hyperstone'], cost: 900 }, icon: { glyph: 'bolt', color: '#e6bf55' }, stats: { damage: 30, attackSpeed: 85 }, passive: () => ({ id: 'x', hooks: chain(0.3, 180, 8) }), active: () => new BerserkRush(), description: '30% cơ hội phóng sét trúng 8 kẻ địch, mỗi tên 180 sát thương.' });
add({ id: 'twinblade', name: 'Twinblade', cost: 0, category: 'weapons', recipe: { parts: ['swift-blade', 'ogre-club'], cost: 1100 }, icon: { glyph: 'dagger', color: '#e6bf55' }, stats: { str: 12, agi: 16, attackSpeed: 20, statusResist: 0.2 }, passive: () => ({ id: 'x', hooks: onHit((a, m) => { if (m.owner.game.rng.chance(0.25)) a.target.addModifier({ id: 'maim', name: 'Què chân', debuff: true, duration: 4, source: m.owner, stats: { moveSpeedPct: -0.25, attackSpeed: -25 }, visual: 'slow' }); }) }), description: '25% cơ hội làm mục tiêu chậm 25%.' });
add({ id: 'mirror-wing', name: 'Wind Dancer', cost: 0, category: 'weapons', recipe: { parts: ['eagle-feather', 'talisman', 'broad-blade'], cost: 0 }, icon: { glyph: 'feather', color: '#86bda6' }, stats: { agi: 30, evasion: 0.32, damage: 22, attackSpeed: 25 } });
add({ id: 'kings-ward', name: 'Judgement Bar', cost: 0, category: 'weapons', recipe: { parts: ['greatsword', 'claymore', 'gloves'], cost: 600 }, icon: { glyph: 'hammer', color: '#e6bf55' }, stats: { damage: 45, attackSpeed: 40 }, passive: () => ({ id: 'x', flags: Flag.TrueStrike, hooks: onHit((a, m) => { if (m.owner.game.rng.chance(0.8)) m.owner.game.damage({ source: m.owner, target: a.target, amount: 70, type: 'magical', spell: true, noAmp: true }); }) }), description: 'Đòn đánh không bao giờ trượt và thường gây thêm 70 sát thương phép.' });
add({ id: 'blood-sabre', name: 'Blood Sabre', cost: 0, category: 'weapons', recipe: { parts: ['blood-mask', 'claymore', 'cloak'], cost: 900 }, icon: { glyph: 'sword', color: '#6e1a17' }, stats: { damage: 25, lifesteal: 0.25, statusResist: 0.25 }, active: () => new VampiricRage() });
add({ id: 'skullcracker', name: 'Skullcracker', cost: 0, category: 'weapons', recipe: { parts: ['ogre-club', 'gloves'], cost: 1425 }, icon: { glyph: 'hammer', color: '#807a70' }, stats: { str: 10, damage: 25 }, passive: () => ({ id: 'x', hooks: bash(0.25, 1.4, 100) }), description: 'Đòn đánh có 25% cơ hội làm choáng 1,4 giây. Hồi 2,3 giây.' });
add({ id: 'abyss-hammer', name: 'Titan Manacles', cost: 0, category: 'weapons', recipe: { parts: ['skullcracker', 'titan-axe'], cost: 700 }, icon: { glyph: 'hammer', color: '#cf4a2a' }, stats: { str: 28, damage: 35, maxHp: 250 }, passive: () => ({ id: 'x', hooks: bash(0.25, 1.5, 120) }), active: () => new StunBash() });
add({ id: 'winter-eye', name: 'Eye of Winter', cost: 0, category: 'weapons', recipe: { parts: ['mystic-orb', 'vigor', 'ogre-club', 'swift-blade'], cost: 1000 }, icon: { glyph: 'eye', color: '#8ea9bd' }, stats: { str: 24, agi: 24, int: 24, maxHp: 250 }, passive: () => ({ id: 'x', hooks: onHit((a, m) => a.target.addModifier({ id: 'chill', name: 'Bị lạnh', debuff: true, duration: 3, source: m.owner, stats: { moveSpeedPct: -0.35, attackSpeed: -40, healAmp: -0.4 }, visual: 'chill' })) }), description: 'Đòn đánh làm lạnh: mục tiêu chậm đi và hồi máu ít hơn 40%.' });
add({ id: 'dragon-lance', name: 'Dragon Lance', cost: 0, category: 'weapons', recipe: { parts: ['ogre-club', 'gloves'], cost: 450 }, icon: { glyph: 'spear', color: '#cf4a2a' }, stats: { str: 12, agi: 14 }, passive: (h) => ({ id: 'x', stats: { attackRange: h.isRanged ? 140 : 0 } }), description: '+140 tầm đánh cho tướng đánh xa.' });
add({ id: 'shadow-blade', name: 'Fading Blade', cost: 0, category: 'weapons', recipe: { parts: ['claymore', 'gloves'], cost: 1100 }, icon: { glyph: 'ghost', color: '#775a7c' }, stats: { damage: 25, attackSpeed: 35 }, active: () => new ShadowWalk() });
add({ id: 'orchid-seal', name: 'Orchid Seal', cost: 0, category: 'weapons', recipe: { parts: ['sage-staff', 'gloves', 'broad-blade'], cost: 900 }, icon: { glyph: 'flower', color: '#775a7c' }, stats: { int: 16, attackSpeed: 40, damage: 30, manaRegen: 2.5 }, active: () => new SilenceSeal() });
add({ id: 'sanctum', name: 'Sanctum Rod', cost: 0, category: 'armor', recipe: { parts: ['ogre-club', 'broad-blade'], cost: 2050 }, icon: { glyph: 'staff', color: '#e6bf55' }, stats: { str: 10, damage: 24 }, active: () => new SanctumWard() });
add({ id: 'vanguard', name: 'Vanguard Shield', cost: 0, category: 'armor', recipe: { parts: ['round-shield', 'vigor', 'ring'], cost: 325 }, icon: { glyph: 'shield', color: '#a32c1e' }, stats: { maxHp: 250, hpRegen: 6, block: 40 } });
add({ id: 'hood', name: 'Hood of Defiance', cost: 0, category: 'armor', recipe: { parts: ['cloak', 'ring'], cost: 525 }, icon: { glyph: 'cloak', color: '#4b3455' }, stats: { magicResist: 0.24, hpRegen: 7 } });
add({ id: 'pipe', name: 'Banner of Dawn', cost: 0, category: 'support', recipe: { parts: ['hood'], cost: 1475 }, icon: { glyph: 'banner', color: '#e6bf55' }, stats: { magicResist: 0.28, hpRegen: 8 }, active: () => new ShieldWall(), passive: () => ({ id: 'x', interval: 0.5, aura: { radius: 1200, affects: 'ally', make: () => ({ id: 'aura.pipe', name: 'Banner of Dawn', stats: { magicResist: 0.1, hpRegen: 2 } }) } }) });
add({ id: 'grove-heart', name: 'Grove Heart', cost: 0, category: 'support', recipe: { parts: ['chainmail', 'ring', 'circlet'], cost: 900 }, icon: { glyph: 'heart', color: '#717a44' }, stats: { str: 5, agi: 5, int: 5, armor: 4 }, active: () => new GroveHeal(), passive: () => ({ id: 'x', interval: 0.5, aura: { radius: 1200, affects: 'ally', make: () => ({ id: 'aura.mek', name: 'Grove Heart', stats: { hpRegen: 2.5 } }) } }) });
add({ id: 'force-staff', name: 'Gale Staff', cost: 0, category: 'support', recipe: { parts: ['sage-staff', 'ring'], cost: 1000 }, icon: { glyph: 'staff', color: '#86bda6' }, stats: { int: 10, maxHp: 150, hpRegen: 2 }, active: () => new ForcePush() });
add({ id: 'cyclone-scepter', name: 'Cyclone Scepter', cost: 0, category: 'caster', recipe: { parts: ['sage-staff', 'robe', 'robe'], cost: 1250 }, icon: { glyph: 'staff', color: '#aca491' }, stats: { int: 10, manaRegen: 2.5, moveSpeed: 20 }, active: () => new CycloneLift() });
add({ id: 'farseer-lens', name: 'Farseer Lens', cost: 0, category: 'caster', recipe: { parts: ['mystic-orb', 'robe'], cost: 750 }, icon: { glyph: 'eye', color: '#56759a' }, stats: { maxMana: 300, manaRegen: 2.5, castRange: 225, spellAmp: 0.08 } });
add({ id: 'ember-focus', name: 'Ember Focus', cost: 0, category: 'caster', recipe: { parts: ['sage-staff', 'mantle'], cost: 900 }, icon: { glyph: 'flame', color: '#ec7d3e' }, stats: { int: 16, spellAmp: 0.12, spellLifesteal: 0.1 } });
add({ id: 'dagon', name: 'Star Lance', cost: 0, category: 'caster', recipe: { parts: ['sage-staff', 'mind-band'], cost: 1300 }, icon: { glyph: 'star', color: '#cf4a2a' }, stats: { int: 16, str: 4, agi: 4, spellAmp: 0.05 }, active: () => new SpellBurst() });
add({ id: 'hex', name: 'Frog Idol', cost: 0, category: 'caster', recipe: { parts: ['oracle-staff', 'mystic-orb'], cost: 1200 }, icon: { glyph: 'frog', color: '#717a44' }, stats: { int: 35, str: 8, agi: 8, manaRegen: 5 }, active: () => new HexTotem() });
add({ id: 'eightfold-core', name: 'Core of Tides', cost: 0, category: 'caster', recipe: { parts: ['mystic-orb', 'vigor', 'farseer-lens'], cost: 700 }, icon: { glyph: 'orb', color: '#4b3455' }, stats: { maxHp: 400, maxMana: 500, manaRegen: 4, cooldownReduction: 0.25, castRange: 200, spellLifesteal: 0.15 } });
add({ id: 'renewal-orb', name: 'Orb of Second Dawn', cost: 0, category: 'caster', recipe: { parts: ['mystic-orb', 'ring', 'robe'], cost: 2700 }, icon: { glyph: 'orb', color: '#e6bf55' }, stats: { hpRegen: 12, manaRegen: 7 }, active: () => new Refresh() });
add({ id: 'frost-mantle', name: 'Mantle of Frost', cost: 0, category: 'armor', recipe: { parts: ['platemail', 'oracle-staff'], cost: 600 }, icon: { glyph: 'snow', color: '#8ea9bd' }, stats: { int: 28, armor: 15 }, active: () => new FrostNova(), passive: () => ({ id: 'x', interval: 0.5, aura: { radius: 1200, affects: 'enemy', make: () => ({ id: 'aura.shiva', name: 'Freezing Aura', stats: { attackSpeed: -45 } }) } }) });
add({ id: 'siege-plate', name: 'War Cuirass', cost: 0, category: 'armor', recipe: { parts: ['platemail', 'hyperstone', 'chainmail'], cost: 1200 }, icon: { glyph: 'armor', color: '#ec7d3e' }, stats: { armor: 10, attackSpeed: 35 }, passive: () => ({ id: 'x', interval: 0.5, aura: { radius: 1200, affects: 'ally', make: () => ({ id: 'aura.ac', name: 'War Cuirass', stats: { armor: 5, attackSpeed: 25 } }) }, hooks: { tick: (m) => { const o = m.owner; for (const u of o.game.unitsInRadius(o.pos, 1200, (x) => x.isEnemyOf(o) && x.kind !== 'ward' && x.kind !== 'fountain')) u.addModifier({ id: 'aura.ac.bad', name: 'War Cuirass', duration: 0.9, dispellable: false, stats: { armor: -5 } }, u.alive); } } }), description: 'Đồng đội gần đó thêm 5 giáp và 25 tốc độ đánh. Kẻ địch và công trình địch mất 5 giáp.' });
add({ id: 'thorn-mail', name: 'Thorn Mail', cost: 0, category: 'armor', recipe: { parts: ['chainmail', 'broad-blade'], cost: 600 }, icon: { glyph: 'thorn', color: '#9ba066' }, stats: { damage: 24, armor: 6 }, passive: () => ({ id: 'x', hooks: { damaged: (c, m) => { if (c.source && !c.reflected && c.source.isEnemyOf(m.owner) && !c.source.isStructure) m.owner.game.damage({ source: m.owner, target: c.source, amount: 10 + c.amount * 0.22, type: 'pure', spell: true, reflected: true, noAmp: true }); } } }), description: 'Phản lại 22% sát thương phải chịu, cộng 10.' });
add({ id: 'warding-sphere', name: 'Sphere of Refusal', cost: 0, category: 'armor', recipe: { parts: ['mystic-orb', 'ogre-club', 'swift-blade'], cost: 1200 }, icon: { glyph: 'orb', color: '#86bda6' }, stats: { str: 15, agi: 15, int: 15, hpRegen: 6, manaRegen: 4 }, passive: () => { let readyAt = -99; return { id: 'x', hooks: { blockSpell: (m) => { const t = m.owner.game.time; if (t < readyAt) return false; readyAt = t + 14; return true; } } }; }, description: 'Cứ 14 giây chặn một chiêu nhắm thẳng vào bạn.' });
add({ id: 'heart', name: 'Heart of the Giant', cost: 0, category: 'armor', recipe: { parts: ['titan-axe', 'vigor'], cost: 1200 }, icon: { glyph: 'heart', color: '#cf4a2a' }, stats: { str: 40, maxHp: 250 }, passive: () => ({ id: 'x', stats: (m) => ({ hpRegenPct: m.owner && m.owner.game.time - m.owner.lastHeroDamageAt < 5 ? 0.006 : 0.016 }), interval: 1, hooks: { tick: (m) => m.owner.invalidate() } }), description: 'Hồi 1,6% máu mỗi giây, ít hơn khi đang giao tranh.' });
add({ id: 'rapier', name: 'Oathbound Rapier', cost: 0, category: 'weapons', recipe: { parts: ['relic', 'greatsword'], cost: 0 }, icon: { glyph: 'sword', color: '#f6ecd2' }, stats: { damage: 280 } });

function chain(chance: number, damage: number, jumps: number): ModifierSpec['hooks'] {
  return onHit((a, m) => {
    const o = m.owner, g = o.game;
    if (!g.rng.chance(chance)) return;
    const hit = [a.target], pts = [{ ...o.pos }, { ...a.target.pos }];
    while (hit.length < jumps) {
      const last = hit[hit.length - 1];
      const next = g.unitsInRadius(last.pos, 650, (u) => u.isEnemyOf(o) && !u.isStructure && u.targetable && !hit.includes(u))[0];
      if (!next) break;
      hit.push(next); pts.push({ ...next.pos });
    }
    g.events.emit('fx', { name: 'chain', pos: { ...o.pos }, points: pts, unit: o });
    for (const u of hit) g.damage({ source: o, target: u, amount: damage, type: 'magical', spell: true, noAmp: true });
  });
}
function bash(chance: number, seconds: number, extra: number): ModifierSpec['hooks'] {
  let readyAt = -99;
  return onHit((a, m) => {
    const g = m.owner.game;
    if (g.time < readyAt || !g.rng.chance(m.owner.isRanged ? chance * 0.4 : chance)) return;
    readyAt = g.time + 2.3;
    a.target.addModifier({ id: 'stun', name: 'Choáng', debuff: true, piercesImmunity: true, duration: seconds, source: m.owner, flags: Flag.Stunned, visual: 'stun' });
    g.damage({ source: m.owner, target: a.target, amount: extra, type: 'physical' });
  });
}

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(defs.map((d) => [d.id, d]));
export const ITEM_LIST: readonly ItemDef[] = defs;
