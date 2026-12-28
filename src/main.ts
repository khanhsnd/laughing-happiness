import './ui/style.css';
import { DEFAULT_SKIN, SKINS } from './skins';
import { SkinRegistry } from './skins/SkinRegistry';
import { StackLibrary } from './view/stacks/StackLibrary';
import { GameScreen } from './app/GameScreen';
import { SelectScreen } from './app/SelectScreen';
import { load, save } from './app/Settings';
import { Sound } from './audio/Sound';
import { h } from './ui/dom';

async function boot(root: HTMLElement): Promise<void> {
  const q = new URLSearchParams(location.search), skins = new SkinRegistry(SKINS[q.get('skin') ?? ''] ?? SKINS[DEFAULT_SKIN]), lib = new StackLibrary(), settings = load(), audio = new Sound();
  const layers = h('div.strata'), note = h('p', {}, 'Đang dựng bản đồ'); root.replaceChildren(h('div.loading', {}, h('h1', {}, 'Tide & Stone'), layers, note));
  try { await Promise.all([document.fonts.load('20px VT323', 'aạđếư'), lib.loadAll(skins, (k) => { while (layers.children.length < k * 8) layers.append(h('i', { style: `width:${100 - layers.children.length * 9}%` })); })]); } catch (e) { note.textContent = `Không tải được dữ liệu game. Hãy tải lại trang để thử lần nữa. (${(e as Error).message})`; return; }
  let screen: SelectScreen | null = null;
  const play = (): void => { save(settings); void audio.start(); audio.setVolume(settings.volume, settings.music); screen?.close(); screen = null; const g = new GameScreen(root, settings, skins, lib, audio, choose, q.has('seed') ? Number(q.get('seed')) : undefined); if (import.meta.env.DEV) (window as unknown as { G: unknown }).G = g; };
  const choose = (): void => { screen = new SelectScreen(settings, skins, lib, play); root.replaceChildren(screen.el); };
  choose(); if (import.meta.env.DEV) (window as unknown as { play: unknown }).play = play;
  if (import.meta.env.DEV && q.has('play')) { settings.hero = q.get('play') || settings.hero; play(); }
}
void boot(document.getElementById('app')!);
