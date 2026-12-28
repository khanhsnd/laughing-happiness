import type { Match } from '../sim/Match';
import type { Hero } from '../sim/units/Hero';
import type { Unit } from '../sim/units/Unit';
import type { Ability } from '../sim/abilities/Ability';
import { MAX_LEVEL, XP_TABLE } from '../sim/units/Hero';
import { ITEMS } from '../sim/items/catalog';
import { totalCost, type Item } from '../sim/items/Item';
import { Team } from '../sim/core/types';
import type { Plan } from '../sim/ai/TeamBrain';
import type { MatchView } from '../view/MatchView';
import type { StackLibrary } from '../view/stacks/StackLibrary';
import type { SkinRegistry } from '../skins/SkinRegistry';
import { KEYS, label } from '../input/bindings';
import type { Raid } from '../sim/ai/Raid';
import type { Modifier } from '../sim/combat/Modifier';
import { MAX_SCROLLS } from '../sim/items/Inventory';
import { isControl, isTimed, statuses, statusIcon, statusText } from './status';
import { abilityText, clock, esc, itemText } from './describe';
import { cssVar, flag, h, pic, text } from './dom';
import { icon } from './icons';
import { Minimap } from './Minimap';
import { paintStack } from './portrait';
import { ShopPanel } from './ShopPanel';
import { Tooltip } from './Tooltip';

export interface HudHost { cast(a: Ability, self: boolean): void; waystone(): void; plan(p: Plan['type']): void; allMid(): void; sound(n: string): void; menu(): void; watch(u: Unit): void }
const face = (skins: SkinRegistry, lib: StackLibrary, visual: string, w: number, ht: number): HTMLCanvasElement => { const c = h('canvas.face', { width: w, height: ht }), s = lib.get(skins.unit(visual).stack); paintStack(c, s, { rot: Math.PI / 2 - 0.35, scale: (w / 40) * (30 / Math.max(26, s.layers * 0.5 + 8)), dy: ht * 0.42 }); return c; };

interface Slot { el: HTMLButtonElement; img: HTMLImageElement; cd: HTMLElement; num: HTMLElement; mana: HTMLElement }
const slot = (cls: string, key: string): Slot => { const img = h('img', { alt: '', draggable: false }), cd = h('div.cd'), num = h('b.num'), mana = h('small.mana'), el = h(`button.${cls}` as 'button', {}, img, cd, num, h('kbd', {}, key), mana); return { el, img, cd, num, mana }; };

/** Everything around the battlefield. Reads the match; acts only through its host. */
export class Hud {
  readonly el = h('div.hud'); readonly shop: ShopPanel; readonly map: Minimap; private readonly tip: Tooltip;
  private readonly me: Hero; private readonly top: { h: Hero; el: HTMLElement; hp: HTMLElement; dead: HTMLElement }[] = [];
  private readonly time = h('b.time'); private readonly sun = h('span.sun'); private readonly kills = [h('b'), h('b')]; private readonly feed = h('div.feed', { 'aria-live': 'polite' }); private readonly shout = h('div.shout', { 'aria-live': 'polite' }); private readonly toast = h('div.toast', { 'aria-live': 'polite' });
  private readonly hp = h('div.bar.hp', {}, h('i'), h('span')); private readonly mp = h('div.bar.mp', {}, h('i'), h('span')); private readonly xp = h('div.xp', {}, h('i')); private readonly level = h('b.level'); private readonly nums = h('div.stats'); private readonly buffs = h('div.buffs');
  private readonly skills: (Slot & { up: HTMLButtonElement; pips: HTMLElement })[] = []; private readonly items: Slot[] = []; private readonly stone = slot('slot.stone', 'T'); private readonly goldEl = h('b.gold'); private readonly score = h('span.kda'); private readonly stash = h('div.stash'); private readonly goal = h('button.goal'); private readonly pet = h('button.pet'); private readonly petText = h('span'); private packed = 0; private lastRaid: Raid | null = null; private readonly scroll = h('button.scrolls'); private readonly scrollText = h('span'); private readonly talentBtn = h('button.talent', {}, 'Thiên phú ', h('kbd', {}, 'U')); private readonly talents = h('div.talents.panel'); private readonly attr = h('button.up.attr', {}, '+2 mọi chỉ số'); private readonly points = h('div.points');
  private readonly death = h('div.death'); private readonly board = h('div.board.panel'); private readonly target = h('div.target'); private readonly planEl = h('span.plan');
  private slow = 0; private t = 0; private pinned: string | null = null; private dragged = -1; private toastFor = 0; private boardOn = false;

  constructor(private readonly match: Match, private readonly view: MatchView, private readonly skins: SkinRegistry, private readonly lib: StackLibrary, private readonly host: HudHost) {
    this.me = match.player!; this.tip = new Tooltip(this.el); this.map = new Minimap(view, skins.map);
    this.shop = new ShopPanel(this.me, this.tip, { say: (t) => this.say(t), sound: (n) => host.sound(n), pin: (id) => this.pin(id), sell: (it) => this.sellItem(it), tip: (it) => this.itemTip(it) });
    this.build(); this.listen(); this.pin(this.me.def.itemOrder[0], true);
  }
  private build(): void {
    const g = this.match.game, me = this.me, side = (t: Team) => h(`div.side.${t === Team.Mountain ? 'mountain' : 'deep'}` as 'div', {}, ...g.heroesOf(t).map((x) => { const hp = h('i'), dead = h('b'), el = h('button.who', { onclick: () => this.host.watch(x) }, face(this.skins, this.lib, x.visual, 40, 30), dead, h('div.life', {}, hp)); flag(el, 'me', x === me); this.top.push({ h: x, el, hp, dead }); this.tip.on(el, () => `<h4>${x.name}</h4><small>${esc(x.def.title)}</small><p>Cấp ${x.level}<br>${x.score.kills} / ${x.score.deaths} / ${x.score.assists}</p>`); return el; }));
    this.el.append(h('header.top', {}, side(Team.Mountain), h('div.clock', {}, h('div.tally.mountain', {}, this.kills[0]), h('div', {}, this.time, this.sun), h('div.tally.deep', {}, this.kills[1])), side(Team.Deep)));
    this.el.append(h('div.corner', {}, h('button', { onclick: () => this.host.menu() }, 'Menu ', h('kbd', {}, 'Esc')), h('button', { onclick: () => this.scores(!this.boardOn) }, 'Điểm số ', h('kbd', {}, 'Tab')), ...this.fullscreen()), this.feed, this.shout, this.toast, this.target);
    // left: the map and the orders the team listens to
    const order = (n: string, p: Plan['type'], why: string) => { const b = h('button', { onclick: () => this.host.plan(p) }, n); this.tip.on(b, () => `<h4>${n}</h4><p>${why}</p>`); return b; };
    this.el.append(h('div.left', {}, h('div.orders', {}, order('Tập hợp', 'gather', 'Cả đội tới chỗ bạn.'), order('Đẩy', 'push', 'Cả đội đẩy đường gần bạn nhất.'), order('Thủ', 'defend', 'Cả đội giữ công trình gần bạn nhất.'), h('button', { onclick: () => this.host.allMid() }, 'All mid'), order('Rùa', 'boss', 'Cả đội đi đánh Hollow Turtle, nếu nó còn sống.')), h('div.planline', {}, 'Đội đang ', this.planEl), this.map.el));
    // middle: the hero
    const pf = face(this.skins, this.lib, me.visual, 84, 84), you = h('div.you', {}, pf, this.level, this.xp); this.tip.on(you, () => { const s = me.stats, a = me.def.attributes; return `<h4>${me.name}</h4><small>${esc(me.def.title)} · Cấp ${me.level}</small><p>${Math.floor(s.str)} Strength${a.primary === 'str' ? ' (chính)' : ''}<br>${Math.floor(s.agi)} Agility${a.primary === 'agi' ? ' (chính)' : ''}<br>${Math.floor(s.int)} Intelligence${a.primary === 'int' ? ' (chính)' : ''}</p><p>${Math.round(s.magicResist * 100)}% kháng phép<br>${Math.round(s.spellAmp * 100)}% sát thương chiêu<br>${s.attackInterval.toFixed(2)} giây mỗi đòn đánh</p><p>${me.level < MAX_LEVEL ? `${Math.floor(me.xp)} / ${XP_TABLE[me.level]} kinh nghiệm` : 'Đã đạt cấp cao nhất'}</p>`; });
    const sk = h('div.skills'); me.abilities.forEach((a, i) => { const s = slot('slot.skill', label(KEYS.skills[i])), up = h('button.up', { onclick: () => { if (me.upgrade(i)) this.host.sound('skillUp'); }, 'aria-label': `Học ${a.def.name}` }, '+'), pips = h('div.pips', {}, ...Array.from({ length: a.maxLevel }, () => h('i'))); s.img.src = icon(a.def.icon.glyph, a.def.icon.color); s.el.setAttribute('aria-label', a.def.name); s.el.onclick = (e) => this.host.cast(a, e.altKey); this.tip.on(s.el, () => abilityText(a, label(KEYS.skills[i]))); flag(s.el, 'passive', a.isPassive); this.skills.push({ ...s, up, pips }); sk.append(h('div.skillbox', {}, up, s.el, pips)); });
    this.attr.onclick = () => { if (me.upgradeAttributes()) this.host.sound('skillUp'); }; this.talentBtn.onclick = () => this.toggleTalents();
    const inv = h('div.items'); KEYS.items.forEach((k, i) => { const s = slot('slot.item', label(k)); s.el.draggable = true; s.el.onclick = (e) => { const it = me.inventory.slots[i]; if (it?.ability) this.host.cast(it.ability, e.altKey); }; s.el.oncontextmenu = (e) => { e.preventDefault(); this.sell(i); }; s.el.ondragstart = () => (this.dragged = i); s.el.ondragover = (e) => e.preventDefault(); s.el.ondrop = (e) => { e.preventDefault(); if (this.dragged >= 0) me.inventory.swap(this.dragged, i); this.dragged = -1; }; this.tip.on(s.el, () => { const it = me.inventory.slots[i]; return it ? this.itemTip(it) : ''; }); this.items.push(s); inv.append(s.el); });
    this.stone.img.src = icon('scroll', '#8ea9bd'); this.stone.el.onclick = () => this.host.waystone(); this.tip.on(this.stone.el, () => itemText(ITEMS.waystone, 100, me.inventory.waystone)); this.goal.onclick = () => { if (this.pinned) this.shop.buy(this.pinned); }; this.tip.on(this.goal, () => (this.pinned ? `<h4>Để dành mua ${ITEMS[this.pinned].name}</h4><p>Bấm để mua món này, hoặc phần tiếp theo của nó.</p>` : ''));
    this.el.append(h('footer.console', {}, you, h('div.mid', {}, this.buffs, h('div.learn', {}, this.points, this.attr, this.talentBtn), sk, this.hp, this.mp), h('div.side-stats', {}, this.nums), h('div.bag', {}, inv, this.stone.el)));
    this.el.append(h('div.right', {}, h('div.purse', {}, this.scroll, this.pet), this.stash, this.score, h('div.purse', {}, this.goal, h('button.shopbtn', { onclick: () => this.shop.toggle() }, this.goldEl, h('span', {}, 'Cửa hàng ', h('kbd', {}, label(KEYS.shop)))))), this.shop.el, this.talents, this.death, this.board);
    this.pet.append(this.petFace(), this.petText); this.pet.onclick = () => this.host.watch(me.courier);
    this.tip.on(this.pet, () => '<h4>Thú đưa đồ</h4><p>Mua đồ ở bất cứ đâu, nó tự bay từ nhà mang tới cho bạn. Địch bắn hạ được nó, nên đừng gọi hàng khi đang bị áp sát.</p><p>Bấm để xem nó đang ở đâu.</p>');
    this.buildTalents(); this.buildBuffs();
    const buy = () => { if (me.inventory.buy('waystone')) this.host.sound('coin'); else this.say(me.inventory.scrolls >= MAX_SCROLLS ? 'Đã mang đủ cuộn Waystone' : `Cần ${ITEMS.waystone.cost} vàng để mua Waystone Scroll`); }; this.scroll.onclick = buy; this.stone.el.oncontextmenu = (e) => { e.preventDefault(); buy(); };
    this.scroll.append(h('img', { src: icon('scroll', '#8ea9bd'), alt: '' }), this.scrollText); this.tip.on(this.scroll, () => `<h4>Mua Waystone Scroll</h4><p>Cuộn dịch chuyển về công trình phe mình. Bấm là có ngay, không cần thú đưa đồ. Nhấn T để dùng.</p><p>Mỗi lần chết bạn được tặng một cuộn.</p>`);
  }
  private petFace(): HTMLCanvasElement { const c = h('canvas.face', { width: 48, height: 40 }), k = this.skins.unit(this.me.courier.visual), st = this.lib.get(k.stack); paintStack(c, st, { rot: Math.PI / 2 - 0.5, scale: 1.5, frame: Math.min(st.frames - 1, 3), dy: 6, tint: k.tint, wash: k.wash }); return c; }
  /** Offered only where the browser allows it. */
  private fullscreen(): HTMLElement[] { return document.fullscreenEnabled ? [h('button', { onclick: () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => this.say('Trình duyệt không cho mở toàn màn hình ở đây')) }, 'Toàn màn hình')] : []; }
  private itemTip(it: Item): string { return itemText(it.def, totalCost(it.def.id), it.ability) + (it.def.cost || it.def.recipe ? `<small>Bán được ${Math.round(it.worth / 2)} vàng: về nhà, mở cửa hàng rồi bấm chuột phải</small>` : ''); }
  private sell(i: number): void { const it = this.me.inventory.slots[i]; if (it) this.sellItem(it); }
  /** Selling is a shop matter: a stray right click during a fight must never cost an item. */
  private sellItem(it: Item): void { if (!this.shop.open) { this.say(`Mở cửa hàng (${label(KEYS.shop)}) rồi mới bán được`); return; } if (!this.me.inFountain && !this.me.inventory.stash.includes(it)) { this.say('Phải về nhà mới bán được'); return; } this.me.inventory.sell(it); this.host.sound('coin'); this.say(`Đã bán ${it.def.name}`); }
  private pin(id: string, quiet = false): void { this.pinned = id; if (!quiet) this.say(`Đang để dành mua ${ITEMS[id].name}`); }
  private buildTalents(): void { this.talents.replaceChildren(h('h3', {}, 'Thiên phú'), h('p.hint', {}, 'Chọn một trong hai ở cấp 10, 15, 20 và 25. Mỗi lần tốn một điểm kỹ năng.'), ...[...this.me.def.talents].reverse().map((t) => h('div.tier', {}, this.pickBtn(t.level, 0, t.options[0].text), h('b', {}, String(t.level)), this.pickBtn(t.level, 1, t.options[1].text)))); }
  private pickBtn(level: number, o: 0 | 1, s: string): HTMLElement { return h('button', { onclick: () => { if (this.me.pickTalent(level, o)) this.host.sound('skillUp'); this.refreshTalents(); }, 'data-l': level, 'data-o': o }, s); }
  private refreshTalents(): void { for (const b of this.talents.querySelectorAll<HTMLButtonElement>('button')) { const l = Number(b.dataset.l), got = this.me.talents.get(l); flag(b, 'got', got === Number(b.dataset.o)); b.disabled = !this.me.canPickTalent(l) && got === undefined ? true : got !== undefined; } }
  toggleTalents(): void { this.refreshTalents(); this.talents.classList.toggle('on'); }
  scores(on: boolean): void { this.boardOn = on; flag(this.board, 'on', on); if (on) this.board.replaceChildren(this.table()); }
  /** Closes the topmost open panel. */
  back(): boolean { if (this.shop.open) this.shop.toggle(false); else if (this.talents.classList.contains('on')) this.talents.classList.remove('on'); else if (this.boardOn) this.scores(false); else return false; return true; }
  say(t: string): void { text(this.toast, t); this.toastFor = 2.2; flag(this.toast, 'on', true); }
  announce(t: string, tone: string): void { const e = h(`div.${tone}` as 'div', {}, t); this.shout.append(e); while (this.shout.children.length > 3) this.shout.firstChild!.remove(); setTimeout(() => e.remove(), 4200); }

  table(): HTMLElement {
    const g = this.match.game, all = [0, 1].map((t) => h(`table.${t ? 'deep' : 'mountain'}` as 'table', {}, h('thead', { html: `<tr><th>${t ? 'Phe Biển' : 'Phe Núi'}</th><th>Cấp</th><th>Hạ</th><th>Chết</th><th>Trợ</th><th>Lính / Từ chối</th><th>Tài sản</th><th>Sát thương</th><th>Đồ</th></tr>` }), h('tbody', {}, ...g.heroesOf(t).map((x) => { const s = x.score, seen = this.me.team === t || g.winner !== null, r = h('tr', {}, h('td', {}, x.name), ...[x.level, s.kills, s.deaths, s.assists, `${s.lastHits} / ${s.denies}`, seen ? x.netWorth : '?', Math.round(s.heroDamage)].map((v) => h('td', {}, String(v))), h('td.gear', {}, ...x.inventory.slots.filter((i): i is Item => !!i).map((i) => h('img', { src: icon(i.def.icon.glyph, i.def.icon.color), alt: i.def.name, title: i.def.name })))); flag(r, 'me', x === this.me); return r; })))); return h('div', {}, ...all);
  }
  private listen(): void {
    const ev = this.match.game.events, me = this.me, name = (u: Unit | null) => (u ? (u === me ? 'Bạn' : u.kind === 'hero' ? u.name : u.isStructure ? 'trụ' : u.kind === 'boss' ? 'Hollow Turtle' : 'lính') : 'thiên nhiên');
    ev.on('heroKilled', ({ victim, killer, gold, firstBlood, streakEnded }) => {
      const row = h('div.kill', {}, h('b', { style: `color:${killer?.team === Team.Mountain ? '#ff9a3c' : killer?.team === Team.Deep ? '#5ff0d0' : '#b98a54'}` }, name(killer)), h('img', { src: icon('sword', '#aca491', false), alt: 'hạ' }), h('b', { style: `color:${victim.team === Team.Mountain ? '#ff9a3c' : '#5ff0d0'}` }, victim === me ? 'bạn' : victim.name), h('span.gold', {}, gold ? `+${Math.round(gold)}` : '')); this.feed.append(row); while (this.feed.children.length > 5) this.feed.firstChild!.remove(); setTimeout(() => row.remove(), 7000);
      if (firstBlood) this.announce(`Mạng đầu tiên: ${name(killer)} hạ ${victim === me ? 'bạn' : victim.name}`, 'epic'); else if (streakEnded >= 3) this.announce(`${name(killer)} chặn chuỗi ${streakEnded} mạng`, 'neutral'); const k = killer as Hero | null; if (killer?.kind === 'hero' && k && k.score.streak >= 3) this.announce(`${name(killer)} hạ ${k.score.streak} mạng chưa chết`, killer.team === me.team ? 'good' : 'bad');
    });
    ev.on('announce', ({ text: t, team, tone }) => this.announce(t, team === undefined || tone === 'epic' || tone === 'neutral' ? tone : team === me.team ? 'good' : 'bad')); ev.on('buildingDestroyed', ({ unit }) => this.announce(`${unit.name} ${unit.team === me.team ? 'phe mình' : 'phe địch'} đã sập`, unit.team === me.team ? 'bad' : 'good')); ev.on('levelUp', ({ hero }) => { if (hero === me && [10, 15, 20, 25].includes(hero.level)) this.announce('Có thiên phú mới. Nhấn U', 'good'); });
  }

  private cool(s: Slot, a: Ability | null, usable: boolean): void { const left = a?.cooldownLeft ?? 0, share = a && a.cooldownTotal > 0 ? left / a.cooldownTotal : 0; cssVar(s.cd, '--k', String(Math.ceil(share * 8) / 8)); text(s.num, left > 0 ? (left < 1 ? left.toFixed(1) : Math.ceil(left)) : ''); flag(s.el, 'dry', !!a && !usable && a.level > 0 && left <= 0); }
  update(dt: number): void {
    this.t += dt; this.slow -= dt; const me = this.me, g = this.match.game, s = me.stats, inv = me.inventory; this.map.draw(dt); this.drawBuffs(); this.tip.update(this.t); if (this.toastFor > 0 && (this.toastFor -= dt) <= 0) flag(this.toast, 'on', false);
    const bar = (e: HTMLElement, v: number, max: number, regen: number) => { cssVar(e.firstChild as HTMLElement, '--v', (max ? Math.max(0, Math.min(1, v / max)) : 0).toFixed(3)); text(e.lastChild as HTMLElement, `${Math.max(0, Math.ceil(v))} / ${Math.round(max)}   +${regen.toFixed(1)}`); }; bar(this.hp, me.hp, s.maxHp, s.hpRegen); cssVar(this.hp, '--n', String(s.maxHp / 250)); bar(this.mp, me.mana, s.maxMana, s.manaRegen);
    me.abilities.forEach((a, i) => { const k = this.skills[i]; this.cool(k, a, me.mana >= a.manaCost && me.alive); flag(k.el, 'raw', a.level === 0); text(k.mana, a.level && a.manaCost ? a.manaCost : ''); flag(k.up, 'on', me.canUpgrade(i)); flag(k.el, 'toggled', a.toggled); });
    inv.slots.forEach((it, i) => { const k = this.items[i]; if (it) pic(k.img, icon(it.def.icon.glyph, it.def.icon.color)); flag(k.el, 'empty', !it); this.cool(k, it?.ability ?? null, !it?.ability || it.ability.ready()); text(k.mana, it && it.charges > 0 ? it.charges : ''); flag(k.el, 'use', !!it?.ability); }); this.cool(this.stone, inv.waystone, inv.scrolls > 0); text(this.stone.mana, inv.scrolls);
    if (this.slow > 0) return; this.slow = 0.2;
    text(this.time, clock(g.time)); flag(this.sun, 'night', !g.isDay); for (const t of [0, 1] as const) text(this.kills[t], g.heroesOf(t).reduce((n, x) => n + x.score.kills, 0));
    for (const o of this.top) { flag(o.el, 'dead', !o.h.alive); text(o.dead, o.h.alive ? '' : Math.ceil(o.h.respawnIn)); cssVar(o.hp, '--v', o.h.team === me.team ? (o.h.hp / o.h.stats.maxHp).toFixed(2) : o.h.alive ? '1' : '0'); }
    text(this.level, me.level); cssVar(this.xp.firstChild as HTMLElement, '--v', me.level >= MAX_LEVEL ? '1' : ((me.xp - XP_TABLE[me.level - 1]) / (XP_TABLE[me.level] - XP_TABLE[me.level - 1])).toFixed(3));
    const main = me.def.attributes.primary, attrs = (['str', 'agi', 'int'] as const).map((k) => `<em class="${k}${main === k ? ' main' : ''}">${k.toUpperCase()} ${Math.floor(s[k])}</em>`).join(''); const stat = `<div class="attrs">${attrs}</div><i>Sát thương</i><b>${Math.round((s.damageMin + s.damageMax) / 2)}</b><i>Giáp</i><b>${s.armor.toFixed(1)}</b><i>Tốc chạy</i><b>${Math.round(s.moveSpeed)}</b><i>Tốc đánh</i><b>${Math.round(s.attackSpeed)}</b>`; if (this.nums.innerHTML !== stat) this.nums.innerHTML = stat;
    me.abilities.forEach((a, i) => [...this.skills[i].pips.children].forEach((p, j) => flag(p as HTMLElement, 'on', j < a.level))); flag(this.attr, 'on', me.abilityPoints > 0 && me.level >= 10 && me.attributeLevels < 7); const tal = me.def.talents.some((t) => me.canPickTalent(t.level)); flag(this.talentBtn, 'glow', tal); text(this.points, me.abilityPoints > 0 && (tal || me.abilities.some((_a, i) => me.canUpgrade(i))) ? `Còn ${me.abilityPoints} điểm kỹ năng` : ''); if (this.talents.classList.contains('on')) this.refreshTalents();
    text(this.scrollText, `Mua ${ITEMS.waystone.cost}`); flag(this.scroll, 'none', inv.scrolls === 0); text(this.goldEl, Math.floor(me.gold)); text(this.score, `${me.score.kills} / ${me.score.deaths} / ${me.score.assists}   ${me.score.lastHits} lính, ${me.score.denies} từ chối`);
    const st = inv.stash.length ? `<span>Trong kho</span>${inv.stash.map((i) => `<img src="${icon(i.def.icon.glyph, i.def.icon.color)}" alt="${esc(i.def.name)}">`).join('')}` : ''; if (this.stash.innerHTML !== st && this.stash.dataset.k !== st) { this.stash.innerHTML = st; this.stash.dataset.k = st; }
    if (this.pinned && inv.owns(this.pinned)) this.pinned = me.def.itemOrder.find((id) => !inv.owns(id) && !inv.all().some((i) => i.def.recipe?.parts.includes(id))) ?? null; const need = this.pinned ? inv.quote(this.pinned).cost : 0; const gk = this.pinned ? `<img src="${icon(ITEMS[this.pinned].icon.glyph, ITEMS[this.pinned].icon.color)}" alt=""><span>${ITEMS[this.pinned].name}<br><em>${me.gold >= need ? 'Mua được rồi' : `Còn thiếu ${Math.ceil(need - me.gold)}`}</em></span>` : ''; if (this.goal.dataset.k !== gk) { this.goal.innerHTML = gk; this.goal.dataset.k = gk; } flag(this.goal, 'ready', me.gold >= need && !!this.pinned);
    const c = me.courier, left = Math.ceil(Math.hypot(c.pos.x - me.pos.x, c.pos.y - me.pos.y) / Math.max(1, c.speed)); text(this.petText, !c.alive ? `Sống lại sau ${Math.ceil(c.deadFor)} giây` : c.carrying ? `Đang mang đồ tới, ${left} giây` : c.returning ? 'Đang bay về nhà' : 'Đang chờ ở nhà'); flag(this.pet, 'busy', c.carrying); flag(this.pet, 'dead', !c.alive);
    if (c.returning && this.packed > inv.stash.length) { this.say('Thú đưa đồ đã giao hàng'); this.host.sound('coin'); } this.packed = inv.stash.length;
    this.shop.update(); if (this.boardOn) this.board.replaceChildren(this.table());
    const brain = this.match.brains[me.team as 0 | 1], p = brain.plan, raid = brain.raids.raid; if (raid !== this.lastRaid) { this.lastRaid = raid; if (raid) { this.map.ping(raid.pos, '#ff5a3c'); this.say(`Đồng đội rủ nhau đi gank ${raid.target.name}`); } }
    text(this.planEl, raid ? `gank ${raid.target.name}, ${raid.crew.size} người` : { lane: 'đi đường', farm: 'kiếm vàng', push: `đẩy ${'lane' in p ? { top: 'đường trên', mid: 'đường giữa', bot: 'đường dưới' }[p.lane] : ''}`, defend: 'thủ', boss: 'đánh Rùa', gather: 'tập hợp' }[p.type]);
    flag(this.death, 'on', !me.alive); if (!me.alive) { const k = `${Math.ceil(me.respawnIn)}|${me.gold >= me.buybackCost && me.buybackIn <= 0}`; if (this.death.dataset.k !== k) { this.death.dataset.k = k; const can = k.endsWith('true'); this.death.replaceChildren(h('b', {}, `Hồi sinh sau ${Math.ceil(me.respawnIn)}`), h('span.gift', {}, 'Được tặng 1 cuộn Waystone. Nhấn T khi sống lại.'), h('button', { disabled: !can, onclick: () => { if (me.buyback()) this.host.watch(me); } }, me.buybackIn > 0 ? `Chuộc mạng được sau ${Math.ceil(me.buybackIn)} giây` : `Chuộc mạng, ${me.buybackCost} vàng`)); } }
    this.drawTarget();
  }
  private readonly effects: { el: HTMLElement; img: HTMLImageElement; left: HTMLElement; time: HTMLElement; stacks: HTMLElement; name: HTMLElement; mod: Modifier | null }[] = [];
  private buildBuffs(): void {
    for (let i = 0; i < 12; i++) { const img = h('img', { alt: '' }), left = h('div.cd'), time = h('b'), stacks = h('small'), name = h('span'), el = h('div.effect', {}, h('div.pic', {}, img, left, time, stacks), name), o = { el, img, left, time, stacks, name, mod: null as Modifier | null }; this.tip.on(el, () => (o.mod ? statusText(o.mod) : '')); this.effects.push(o); this.buffs.append(el); }
  }
  private drawBuffs(): void {
    const list = this.me.alive ? statuses(this.me, this.effects.length) : [];
    this.effects.forEach((o, i) => { const m = (o.mod = list[i] ?? null); flag(o.el, 'on', !!m); if (!m) return; const timed = isTimed(m); pic(o.img, statusIcon(m)); text(o.name, m.spec.name!); flag(o.el, 'bad', m.isDebuff); flag(o.el, 'held', isControl(m)); text(o.stacks, m.stacks > 1 ? `×${m.stacks}` : ''); text(o.time, timed ? (m.remaining < 3 ? m.remaining.toFixed(1) : Math.ceil(m.remaining)) : ''); cssVar(o.left, '--k', timed ? (1 - Math.min(1, m.remaining / m.duration)).toFixed(2) : '0'); });
  }
  private drawTarget(): void {
    const u = this.view.selected ?? this.view.hovered, on = !!u && u !== this.me && u.alive && this.view.canSee(u); flag(this.target, 'on', on); if (this.view.selected && !on) this.view.selected = null; if (!on || !u) return; const s = u.stats, he = u.kind === 'hero' ? (u as Hero) : null;
    const k = `<h4>${esc(u.name)}${he ? ` <em>${he.level}</em>` : ''}</h4><div class="bar ${u.team === this.me.team ? 'hp' : 'foe'}"><i style="--v:${(u.hp / s.maxHp).toFixed(3)}"></i><span>${Math.ceil(u.hp)} / ${Math.round(s.maxHp)}</span></div>${s.maxMana && he ? `<div class="bar mp"><i style="--v:${(u.mana / s.maxMana).toFixed(3)}"></i><span>${Math.ceil(u.mana)} / ${Math.round(s.maxMana)}</span></div>` : ''}<p>${Math.round((s.damageMin + s.damageMax) / 2)} sát thương, ${s.armor.toFixed(1)} giáp${he ? `, ${Math.round(s.moveSpeed)} tốc chạy` : ''}</p>${he ? `<div class="gear">${he.inventory.slots.filter((i): i is Item => !!i).map((i) => `<img src="${icon(i.def.icon.glyph, i.def.icon.color)}" alt="${esc(i.def.name)}">`).join('')}</div>` : ''}`; if (this.target.dataset.k !== k) { this.target.innerHTML = k; this.target.dataset.k = k; }
  }
}
