// Turns 3D models in art/ into slice sheets in public/assets/stacks/.  npm run bake -- [id ...]
import { createServer } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { crc32, deflateSync } from 'node:zlib';
const { chromium } = createRequire(import.meta.url)('playwright');
/** An indexed PNG: one byte per voxel, so a detailed hero stays a small download. */
function png({ atlas, width, height, palette }) {
  const px = Buffer.from(atlas, 'base64'), rows = Buffer.alloc((width + 1) * height); for (let y = 0; y < height; y++) px.copy(rows, y * (width + 1) + 1, y * width, (y + 1) * width);
  const part = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 3, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('PLTE', Buffer.concat([Buffer.alloc(3), Buffer.from(palette.join(''), 'hex')])), part('tRNS', Buffer.from([0])), part('IDAT', deflateSync(rows, { level: 9 })), part('IEND', Buffer.alloc(0))]);
}
const server = await createServer({ server: { port: 5199, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { entries: ['tools/bake/index.html'] } }); await server.listen();
const browser = await chromium.launch(), want = process.argv.slice(2), jobs = [];
const open = async () => { const p = await browser.newPage(); p.on('pageerror', (e) => console.log('page:', e.message)); await p.goto('http://127.0.0.1:5199/tools/bake/index.html'); await p.waitForFunction(() => document.title === 'ready'); return p; };
const pages = [await open()]; for (const id of await pages[0].evaluate(() => window.recipeIds)) if (!want.length || want.includes(id)) jobs.push(id);
while (pages.length < Math.min(4, jobs.length)) pages.push(await open());
await Promise.all(pages.map(async (p) => { for (let id; (id = jobs.shift()); ) { try { const r = await p.evaluate((i) => window.bake(i), id), f = path.join('public/assets/stacks', id); fs.mkdirSync(path.dirname(f), { recursive: true }); const file = png(r); fs.writeFileSync(f + '.png', file); fs.writeFileSync(f + '.json', JSON.stringify(r.json)); console.log(id, `${r.json.size}x${r.json.layers}, ${r.json.frames} frames, atlas ${r.width}x${r.height}, ${Math.round(file.length / 1024)}KB`); } catch (e) { console.log('FAILED', id, e.message.split('\n')[0]); } } }));
await browser.close(); await server.close();
