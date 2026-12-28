import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALIAS, SOUNDS } from '../src/audio/soundbook';
import { HEROES } from '../src/sim/heroes';
import { SKINS } from '../src/skins';
import { SkinRegistry } from '../src/skins/SkinRegistry';
import { glyphNames } from '../src/ui/icons';
import { PALETTE } from '../src/view/palette';

const read = (dir: string): string => fs.readdirSync(dir, { withFileTypes: true }).map((e) => (e.isDirectory() ? read(`${dir}/${e.name}`) : fs.readFileSync(`${dir}/${e.name}`, 'utf8'))).join('\n');
const found = (text: string, r: RegExp): string[] => [...new Set([...text.matchAll(r)].map((m) => m[1]))];

describe('pictures and sounds', () => {
  it('builds every stack drawn in code, and has a file for every other', () => {
    for (const skin of Object.values(SKINS)) for (const s of new SkinRegistry(skin).allStacks()) {
      if (typeof s === 'function') expect(s().layers).toBeGreaterThan(0); else if (!s.endsWith('.vox')) expect(fs.existsSync(`public/assets/stacks/${s}.png`) && fs.existsSync(`public/assets/stacks/${s}.json`), s).toBe(true);
    }
  });
  it('only paints with colours of the palette', () => { expect(found(read('src/skins/ancient').replace(/export const map[\s\S]*?\n};/g, ''), /'([0-9a-f]{6})'/g).filter((c) => !PALETTE.includes(c))).toEqual([]); });
  it('shows and sounds every effect the rules can raise', () => {
    const names = found(read('src/sim'), /'fx', \{ name: '([^']+)'/g), skin = new SkinRegistry(SKINS.ancient);
    // 'leap' is only heard: the warning on the ground shows it.
    expect(names.filter((n) => n !== 'leap' && !skin.effect(n))).toEqual([]); expect(names.filter((n) => !(n in SOUNDS || n in ALIAS))).toEqual([]);
  });
  it('has a drawing for every skill', () => { for (const h of HEROES) for (const make of h.abilities) expect(glyphNames, `${h.id} ${make().def.name}`).toContain(make().def.icon.glyph); });
});
