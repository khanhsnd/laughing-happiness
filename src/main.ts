import { Match } from './sim/Match'; import { heroesOf } from './sim/heroes'; import { SKINS } from './skins'; import { SkinRegistry } from './skins/SkinRegistry'; import { StackLibrary } from './view/stacks/StackLibrary'; import { MatchView } from './view/MatchView';
const q = new URLSearchParams(location.search), c = document.createElement('canvas'); document.body.style.margin = '0'; document.body.append(c);
const reg = new SkinRegistry(SKINS[q.get('skin') ?? 'ancient']), lib = new StackLibrary();
await lib.loadAll(reg, () => {});
const m = new Match({ mountain: heroesOf(0), deep: heroesOf(1), seed: 5 }), v = new MatchView(c, m, reg, lib, null);
v.pipeline.resize(innerWidth, innerHeight, 360);
(window as any).G = { m, v, run(s: number) { for (let i = 0; i < s * 30; i++) { m.step(); v.capture(); } }, look(x: number, y: number, z = 2) { v.camera.lookAt({ x, y }); v.camera.zoom = z; }, frames(n: number) { for (let i = 0; i < n; i++) { m.step(); v.capture(); v.render(1, 1 / 30); } } };
