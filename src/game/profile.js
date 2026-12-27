import { itemScore, growth } from './items.js';
import { runeById } from './runes.js';
import { PassiveTree } from './passiveTree.js';

/** Everything the player owns between zones, with the rules for moving it around. */
export class Profile {
  constructor(data = {}) { this.capacity = 30; this.bag = data.bag ?? []; this.runes = data.runes ?? { multi: 1, fire: 1, leech: 1 }; this.zone = data.zone ?? 0; this.saved = data; }
  applyTo(hero) {
    const d = this.saved; hero.level = d.level ?? 1; hero.xp = d.xp ?? 0; hero.points = d.points ?? 2; hero.equipment = d.equipment ?? {}; hero.tree = new PassiveTree(d.tree ?? []);
    d.sockets?.forEach((row, i) => { hero.skills[i].runes = row.map(runeById); }); hero.refresh(); hero.life = hero.maxLife; hero.mana = hero.maxMana;
  }
  export(hero) { return { skin: hero.skin.id, level: hero.level, xp: hero.xp, points: hero.points, equipment: hero.equipment, tree: [...hero.tree.taken], sockets: hero.skills.map((s) => s.runes.map((r) => r?.id ?? null)), bag: this.bag, runes: this.runes, zone: this.zone }; }
  #score(hero, item) { return itemScore(item, hero.def.skills[0].element); }
  receive(hero, item) { this.bag.push(item); if (this.bag.length > this.capacity) this.salvage(hero, this.bag.reduce((a, b) => (this.#score(hero, a) <= this.#score(hero, b) ? a : b))); }
  equip(hero, item) { if (!item) return; const old = hero.equipment[item.slot]; this.bag = this.bag.filter((i) => i !== item); if (old) this.bag.push(old); hero.equipment[item.slot] = item; hero.refresh(); }
  equipBest(hero) { for (const slot of new Set(this.bag.map((i) => i.slot))) { const best = this.bag.filter((i) => i.slot === slot).reduce((a, b) => (this.#score(hero, a) >= this.#score(hero, b) ? a : b)); if (this.#score(hero, best) > this.#score(hero, hero.equipment[slot])) this.equip(hero, best); } }
  /** Broken-down gear turns into experience. */
  salvage(hero, item) { if (!item) return; this.bag = this.bag.filter((i) => i !== item); hero.xp += 5 * growth(item.level, 1.15) * (1 + { common: 0, magic: 1, rare: 3, unique: 8 }[item.rarity]); }
  salvageJunk(hero) { for (const i of [...this.bag]) if (i.rarity !== 'unique' && this.#score(hero, i) <= this.#score(hero, hero.equipment[i.slot])) this.salvage(hero, i); }
  socket(hero, s, i, rune) { const skill = hero.skills[s], old = skill.runes[i]; if (rune && (!(this.runes[rune.id] > 0) || !rune.fits(skill.def))) return; if (old) this.runes[old.id] = (this.runes[old.id] ?? 0) + 1; if (rune) this.runes[rune.id]--; skill.runes[i] = rune; }
}
