/** Bot-only matches at full speed. Usage: npm run sim -- [matches] [difficultyA] [difficultyB] [firstSeed] [turbo] */
import { Match } from '../src/sim/Match';
import { Rng } from '../src/sim/core/math';
import { lineup } from '../src/sim/heroes';
import { Team } from '../src/sim/core/types';
import type { Difficulty } from '../src/sim/ai/Difficulty';

const args = process.argv.slice(2).filter((a) => a !== '--');
const pace = args.includes('turbo') ? 'turbo' : 'normal';
const [n, a, b, first] = [Number(args[0] ?? 4), (args[1] ?? 'hard') as Difficulty['id'], (args[2] ?? 'hard') as Difficulty['id'], Number(args[3] ?? 1)];
const verbose = args.includes('-v');
const record: Record<string, number[]> = {};
const lengths: number[] = [], wins = [0, 0];
for (let seed = first; seed < first + n; seed++) {
  const draw = new Rng(seed ^ 0x5bd1), m = new Match({ mountain: lineup(Team.Mountain, draw), deep: lineup(Team.Deep, draw), seed, pace, difficulty: [a, b] }), g = m.game, t0 = Date.now();
  const log: string[] = [], stamp = () => `${(g.time / 60).toFixed(1)}`;
  g.events.on('buildingDestroyed', ({ unit }) => log.push(`${stamp()} ${unit.team ? 'D' : 'M'}-${unit.name.replace('Trụ ', 'T')}${'lane' in unit ? '/' + String(unit.lane) : ''}`));
  g.events.on('announce', ({ text }) => { if (/hạ |nhận/.test(text)) log.push(`${stamp()} ${text}`); });
  const slain: Record<string, number> = {}; g.events.on('unitDied', ({ unit }) => { if (unit.kind === 'boss' || /jaw|horn$/.test(unit.visual)) slain[unit.name] = (slain[unit.name] ?? 0) + 1; });
  let early = ''; const nw: string[] = [], modes: Record<string, number> = {};
  let next = 300;
  while (g.winner === null && g.time < 80 * 60) {
    m.step();
    if (!early && g.age > 900) early = m.brains.map((b) => b.raids.started).join('+');
    if (g.time > next) {
      const s = (t: Team) => g.heroesOf(t).reduce((x, h) => x + h.netWorth, 0), k = (t: Team) => g.heroesOf(t).reduce((x, h) => x + h.score.kills, 0);
      nw.push(`${next / 60}m ${(s(0) / 1000).toFixed(1)}k/${(s(1) / 1000).toFixed(1)}k k${k(0)}-${k(1)} L${Math.max(...g.heroes.map((h) => h.level))} lh${Math.max(...g.heroes.map((h) => h.score.lastHits))}`); next += 300;
    }
    if (verbose && Math.floor(g.time * 30) % 60 === 0) for (const h of g.heroes) { const id = (h.controller as unknown as { mode?: { id: string } })?.mode?.id ?? '-'; modes[id] = (modes[id] ?? 0) + 1; }
  }
  lengths.push(g.time / 60); if (g.winner !== null) wins[g.winner]++;
  console.log(`#${seed} ${g.winner === null ? 'TIMEOUT' : g.winner ? 'Deep' : 'Mountain'} ${(g.time / 60).toFixed(1)}min  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  console.log('  ' + nw.join(' | '));
  if (verbose) { console.log('  ' + log.join(', ')); console.log('  ' + JSON.stringify(modes)); }
  console.log('  gank ' + m.brains.map((b) => `${b.raids.started}/${b.raids.won}`).join(' ') + `, by 15 min ${early}`, JSON.stringify(slain));
  for (const h of g.heroes) { const r = (record[h.def.id] ??= [0, 0, 0, 0, 0, 0]); r[0]++; if (g.winner === h.team) r[1]++; r[2] += h.score.kills; r[3] += h.score.deaths; r[4] += h.score.assists; r[5] += h.score.heroDamage; }
  if (verbose) for (const h of g.heroes) console.log(`  ${h.name.padEnd(13)} L${h.level} ${h.score.kills}/${h.score.deaths}/${h.score.assists} lh${h.score.lastHits} dn${h.score.denies} nw${h.netWorth} dmg${Math.round(h.score.heroDamage)} [${h.inventory.slots.map((i) => i?.def.id ?? '-').join(' ')}] scr${h.inventory.scrolls}`);
}
console.log(`avg ${(lengths.reduce((x, y) => x + y, 0) / lengths.length).toFixed(1)}min, Mountain ${wins[0]} - ${wins[1]} Deep`);
for (const [id, [n, w, k, d, a, dmg]] of Object.entries(record).sort()) console.log(`${id.padEnd(13)} ${w}/${n}  ${(k / n).toFixed(1)}/${(d / n).toFixed(1)}/${(a / n).toFixed(1)}  ${Math.round(dmg / n / 100) / 10}k`);
