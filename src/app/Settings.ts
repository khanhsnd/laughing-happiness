import { DEFAULT_ZOOM } from '../view/Camera';

/** Remembered in this browser only. */
export interface Settings { volume: number; music: number; quickCast: boolean; edgePan: boolean; autoBuy: boolean; autoSkill: boolean; detail: 'auto' | 'high' | 'low'; hero: string; enemy: 'normal' | 'hard' | 'brutal'; ally: 'normal' | 'hard' | 'brutal'; pace: 'normal' | 'turbo'; zoom: number; hud: number }
const DEFAULTS: Settings = { volume: 0.6, music: 0.2, quickCast: false, edgePan: true, autoBuy: false, autoSkill: false, detail: 'auto', hero: 'stonefather', enemy: 'hard', ally: 'hard', pace: 'normal', zoom: DEFAULT_ZOOM, hud: 0.8 };
const KEY = 'tide-and-stone';
export function load(): Settings { try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { return { ...DEFAULTS }; } }
export function save(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* Private windows may refuse. */ } }
