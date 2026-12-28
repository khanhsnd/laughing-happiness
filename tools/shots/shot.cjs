// Opens the running dev server, runs a snippet, saves a picture. node tools/shots/shot.cjs <url> <out.png> <script> [w] [h]
const { chromium } = require('playwright');
(async () => { const [, , url, out, js, w = 1600, h = 900] = process.argv, b = await chromium.launch(), p = await b.newPage({ viewport: { width: +w, height: +h } });
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.text().slice(0, 1500))); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 900)));
  await p.goto(url); await p.waitForFunction('window.G', null, { timeout: 90000 }); const list = js.split('@@'); for (let i = 0; i < list.length; i++) { const r = await p.evaluate(`(async()=>{${list[i]}})()`); if (r !== undefined) console.log(JSON.stringify(r)); await p.screenshot({ path: list.length > 1 ? out.replace('.png', i + '.png') : out }); } await b.close(); })().catch((e) => { console.log(e.message); process.exit(1); });
