// Turns 3D models in art/ into slice sheets in public/assets/stacks/.  npm run bake -- [id ...]
import { createServer } from 'vite'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const server = await createServer({ server: { port: 5199, host: '127.0.0.1' }, logLevel: 'error', optimizeDeps: { entries: ['tools/bake/index.html'] } }); await server.listen();
const browser = await chromium.launch(), want = process.argv.slice(2), jobs = [];
const open = async () => { const p = await browser.newPage(); p.on('pageerror', (e) => console.log('page:', e.message)); await p.goto('http://127.0.0.1:5199/tools/bake/index.html'); await p.waitForFunction(() => document.title === 'ready'); return p; };
const pages = [await open()]; for (const id of await pages[0].evaluate(() => window.recipeIds)) if (!want.length || want.includes(id)) jobs.push(id);
while (pages.length < Math.min(4, jobs.length)) pages.push(await open());
await Promise.all(pages.map(async (p) => { for (let id; (id = jobs.shift()); ) { try { const r = await p.evaluate((i) => window.bake(i), id), f = path.join('public/assets/stacks', id); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.png', Buffer.from(r.png, 'base64')); fs.writeFileSync(f + '.json', JSON.stringify(r.json)); console.log(id, JSON.stringify(r.json), Math.round(r.png.length * 0.75 / 1024) + 'KB'); } catch (e) { console.log('FAILED', id, e.message.split('\n')[0]); } } }));
await browser.close(); await server.close();
