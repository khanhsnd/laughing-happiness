import type { Attribute } from '../core/types';

/** Additive bonuses. The four marked keys combine as 1 - (1-a)(1-b). */
export interface StatMods {
  str?: number; agi?: number; int?: number;
  maxHp?: number; maxMana?: number; hpRegen?: number; hpRegenPct?: number; manaRegen?: number;
  armor?: number; damage?: number; damagePct?: number; attackSpeed?: number; attackRange?: number;
  moveSpeed?: number; moveSpeedPct?: number; castRange?: number; spellAmp?: number;
  lifesteal?: number; spellLifesteal?: number; block?: number; healAmp?: number; vision?: number; damageTakenPct?: number;
  magicResist?: number; evasion?: number; cooldownReduction?: number; statusResist?: number; // multiplicative
}

export interface BaseStats {
  maxHp: number; maxMana: number; hpRegen: number; manaRegen: number;
  armor: number; magicResist: number; damageMin: number; damageMax: number;
  attackRange: number; bat: number; attackPoint: number; attackSpeed: number; projectileSpeed: number;
  moveSpeed: number; turnRate: number; dayVision: number; nightVision: number;
  attributes?: { primary: Attribute; str: number; agi: number; int: number; strGain: number; agiGain: number; intGain: number };
}

export interface Stats {
  str: number; agi: number; int: number; maxHp: number; maxMana: number; hpRegen: number; manaRegen: number;
  armor: number; magicResist: number; damageMin: number; damageMax: number; attackSpeed: number; attackInterval: number;
  attackRange: number; moveSpeed: number; castRange: number; spellAmp: number; lifesteal: number; spellLifesteal: number;
  evasion: number; cooldownReduction: number; statusResist: number; block: number; healAmp: number; visionBonus: number; damageTakenPct: number;
}

export function computeStats(base: BaseStats, level: number, mods: readonly StatMods[]): Stats {
  const s: Required<StatMods> = {
    str: 0, agi: 0, int: 0, maxHp: 0, maxMana: 0, hpRegen: 0, hpRegenPct: 0, manaRegen: 0, armor: 0, damage: 0, damagePct: 0,
    attackSpeed: 0, attackRange: 0, moveSpeed: 0, moveSpeedPct: 0, castRange: 0, spellAmp: 0, lifesteal: 0, spellLifesteal: 0,
    block: 0, healAmp: 0, vision: 0, damageTakenPct: 0, magicResist: 0, evasion: 0, cooldownReduction: 0, statusResist: 0,
  };
  for (const m of mods) {
    for (const key in m) {
      const k = key as keyof StatMods, v = m[k]!;
      if (k === 'magicResist' || k === 'evasion' || k === 'cooldownReduction' || k === 'statusResist') s[k] = 1 - (1 - s[k]) * (1 - v);
      else if (k === 'moveSpeedPct' && v < 0) s[k] += v * (1 + Math.min(0, s[k]) * 0.5);
      else s[k] += v;
    }
  }
  const a = base.attributes;
  const str = a ? a.str + a.strGain * (level - 1) + s.str : 0;
  const agi = a ? a.agi + a.agiGain * (level - 1) + s.agi : 0;
  const int = a ? a.int + a.intGain * (level - 1) + s.int : 0;
  const primary = a ? { str, agi, int }[a.primary] : 0;
  const maxHp = Math.max(1, base.maxHp + str * 22 + s.maxHp);
  const attackSpeed = Math.min(700, Math.max(20, base.attackSpeed + agi + s.attackSpeed));
  const flat = primary + s.damage;
  const baseMul = 1 + s.damagePct;
  return {
    str, agi, int, maxHp, maxMana: base.maxMana > 0 || a ? base.maxMana + int * 12 + s.maxMana : 0,
    hpRegen: base.hpRegen + str * 0.1 + s.hpRegen + maxHp * s.hpRegenPct, manaRegen: base.manaRegen + int * 0.05 + s.manaRegen,
    armor: base.armor + agi / 6 + s.armor,
    magicResist: 1 - (1 - base.magicResist) * (1 - Math.min(0.5, int * 0.001)) * (1 - s.magicResist),
    damageMin: Math.max(1, (base.damageMin + flat) * baseMul), damageMax: Math.max(1, (base.damageMax + flat) * baseMul),
    attackSpeed, attackInterval: base.bat / (attackSpeed / 100),
    attackRange: base.attackRange + s.attackRange,
    moveSpeed: base.moveSpeed <= 0 ? 0 : Math.min(550, Math.max(100, (base.moveSpeed + s.moveSpeed) * (1 + s.moveSpeedPct))),
    castRange: s.castRange, spellAmp: s.spellAmp, lifesteal: s.lifesteal, spellLifesteal: s.spellLifesteal,
    evasion: s.evasion, cooldownReduction: s.cooldownReduction, statusResist: s.statusResist, block: s.block, healAmp: s.healAmp,
    visionBonus: s.vision, damageTakenPct: s.damageTakenPct,
  };
}

export const armorMultiplier = (armor: number): number => 1 - (0.06 * armor) / (1 + 0.06 * Math.abs(armor));
