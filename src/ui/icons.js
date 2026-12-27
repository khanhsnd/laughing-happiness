/** Hand-drawn glyphs in a 48 px box. f = filled shape, s = stroked line. */
const G = {
  slash: { f: 'M6 40C24 38 38 24 42 5c4 20-9 38-36 35z', s: 'M5 30C16 28 26 19 29 8' }, wave: { f: 'M12 6c22 6 26 28 6 38 10-12 8-28-6-38z', s: 'M28 9c10 8 10 24 0 32M36 14c5 6 5 15 0 21' },
  slam: { f: 'M21 3h6v20h7L24 37 14 23h7z', s: 'M4 42l8-5 5 6 7-4 7 4 5-6 8 5' }, whirl: { f: 'M24 18l5 6-5 6-5-6z', s: 'M24 6a18 18 0 1 1-17 12M24 13a11 11 0 1 0 11 11M6 8l1 10 10-1' },
  swords: { f: 'M22 4h4v24l-2 8-2-8zM10 10h3v18l-1.5 6-1.5-6zM35 10h3v18l-1.5 6-1.5-6z', s: 'M17 26h14M7 26h9M32 26h9M12 43h24' }, bolt: { f: 'M28 3L10 27h11l-4 18 21-27H26z' },
  chain: { f: 'M20 2L8 18h8l-3 12 14-17h-8z', s: 'M22 26l6 6 4-8 5 12 6-3M43 33l-4 10' }, blink: { f: 'M31 8l9 16-9 16-9-16z', s: 'M14 10L6 24l8 14M20 14l-5 10 5 10' },
  orb: { f: 'M24 14a10 10 0 1 0 .1 0z', s: 'M24 4v5M24 39v5M4 24h5M39 24h5M9 9l5 6M39 39l-5-6M39 9l-5 6M9 39l5-6' }, storm: { f: 'M12 22a8 8 0 0 1 3-15 11 11 0 0 1 20 3 6.5 6.5 0 0 1 1 12zM20 25l-6 9h5l-2 10 10-13h-5l3-6zM35 25l-4 6h4l-2 8 7-10h-4l2-4z' },
  arrow: { f: 'M42 6L26 11l11 11z', s: 'M34 14L8 40M8 32v8h8M13 28v7h7' }, fan: { f: 'M24 2l5 9H19zM7 9l9 4-7 7zM41 9l-9 4 7 7z', s: 'M24 11v32M13 16l9 26M35 16l-9 26' },
  vault: { f: 'M24 20l4 4-4 4-4-4z', s: 'M24 4v40M7 14l34 20M41 14L7 34M19 7l5 5 5-5M19 41l5-5 5 5M7 21l7-3-1-7M41 27l-7 3 1 7' }, rain: { f: 'M10 34l-4-9h8zM24 44l-4-9h8zM38 34l-4-9h8z', s: 'M10 25V6M24 35V8M38 25V6' },
  phoenix: { f: 'M24 5c3 5 3 8 2 11 8 0 15-3 19-9-1 13-8 19-17 20l5 5-6-1-3 14-3-14-6 1 5-5C11 26 4 20 3 7c4 6 11 9 19 9-1-3-1-6 2-11z' }, wisp: { f: 'M25 3c2 9 13 13 13 26a14 14 0 0 1-28 0c0-8 6-10 7-17 3 3 4 5 4 8 4-4 5-10 4-17zM19 28a2.5 3 0 1 0 .1 0zM29 28a2.5 3 0 1 0 .1 0z' },
  spear: { f: 'M42 5l-5 16-11-11zM33 26l-3 11-8-8zM17 10l-3 11-8-8z', s: 'M31 16L6 42M26 33L15 44M10 17l-6 7' }, spring: { f: 'M24 5c6 9 10 13 10 19a10 10 0 0 1-20 0c0-6 4-10 10-19z', s: 'M6 38c6-4 10 4 18 0s12 4 18 0M10 44c5-3 8 2 14 0s9 2 14 0' },
  skull: { f: 'M24 4c11 0 17 7 17 16 0 6-3 9-6 11v6H13v-6c-3-2-6-5-6-11C7 11 13 4 24 4zM17 17a4 5 0 1 0 .1 0zM31 17a4 5 0 1 0 .1 0zM16 40h4v5h-4zM22 40h4v5h-4zM28 40h4v5h-4z' }, hole: { f: 'M24 16a8 8 0 1 0 .1 0z', s: 'M5 28C2 14 16 3 29 7M43 20c3 14-11 25-24 21M12 33C6 24 14 11 25 12M36 15c6 9-2 22-13 21' },
  echo: { f: 'M29 9a5 5 0 1 0 .1 0zM22 42V28c0-6 14-6 14 0v14h-4V32h-6v10z', s: 'M17 9a5 5 0 0 0 0 10M13 42V28c0-3 2-4 5-5M8 11a4 4 0 0 0 0 7M5 39V28c0-2 1-3 3-4' }, dodge: { f: 'M31 6a4.5 4.5 0 1 0 .1 0zM18 16l12-1 5 8 7 1-1 4-9-1-3-4-4 6 6 6-2 11h-5l1-9-8-7-5 7H3l1-4h6l6-11-6 1-3 6-3-2 4-8z' },
  potion: { f: 'M19 4h10v4h-2v8l9 14c3 6-1 14-8 14h-8c-7 0-11-8-8-14l9-14V8h-2z' },
  weapon: { f: 'M42 4L20 27l-4-1-2-4zM14 25l9 9-3 2-3-3-7 9-5-5 9-7-3-3z' }, helm: { f: 'M24 5c12 0 17 9 17 19v14l-10 5V29h4v-6H13v6h4v14L7 38V24C7 14 12 5 24 5z' }, armor: { f: 'M15 6l9 5 9-5 10 6-3 11-5-2v22H13V21l-5 2-3-11z' }, boots: { f: 'M15 5h13v22l12 7c3 2 3 8 1 9H13c-2-14 3-20 2-38z' },
  ring: { f: 'M24 3l6 6-6 7-6-7z', s: 'M24 17a12.5 12.5 0 1 0 .1 0' }, amulet: { f: 'M24 26l7 8-7 11-7-11z', s: 'M8 4c0 14 8 20 16 22 8-2 16-8 16-22' }, bag: { f: 'M10 17h28l4 25H6z', s: 'M16 21V13a8 8 0 0 1 16 0v8' }, tree: { f: 'M24 3l3 8h-6zM24 19a5 5 0 1 0 .1 0zM8 8a4 4 0 1 0 .1 0zM40 8a4 4 0 1 0 .1 0zM9 34a4 4 0 1 0 .1 0zM39 34a4 4 0 1 0 .1 0z', s: 'M24 24L8 12M24 24l16-12M24 24L9 38M24 24l15 14M24 24V8' }, rune: { f: 'M24 3l18 11v20L24 45 6 34V14z' }, auto: { f: 'M20 16l14 8-14 8z', s: 'M24 5a19 19 0 1 1-17 11M6 6l1 10 10-1' }, menu: { s: 'M8 13h32M8 24h32M8 35h32' },
};
const hex = (c) => (typeof c === 'number' ? `#${c.toString(16).padStart(6, '0')}` : c);
export function icon(name, color = '#e9dfcf') {
  const g = G[name] ?? G.rune, c = hex(color);
  return `<svg viewBox="0 0 48 48" aria-hidden="true" style="color:${c}">${g.f ? `<path d="${g.f}" fill="currentColor" fill-rule="evenodd"/>` : ''}${g.s ? `<path d="${g.s}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg>`;
}
export const runeIcon = (r) => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3l18 11v20L24 45 6 34V14z" fill="${hex(r.color)}"/><path d="M24 3l18 11-18 10L6 14z" fill="#fff" opacity=".35"/><path d="M24 24v21L6 34V14z" opacity=".22"/><text x="24" y="31" text-anchor="middle" font-size="18" font-weight="800" fill="#12100e" font-family="'Alegreya Sans',sans-serif">${r.glyph}</text></svg>`;
