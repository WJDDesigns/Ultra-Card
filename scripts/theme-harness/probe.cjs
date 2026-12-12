// Quick probe: render given module types under one theme, screenshot.
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const DIR = path.resolve(__dirname, '../../.harness-output/theme-bundle');
const page0 = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#1b1f2a}#stage{display:flex;flex-wrap:wrap;gap:24px;padding:24px;align-items:flex-start}#stage>div{width:420px}ultra-card{display:block}</style></head><body><div id="stage"></div><script src="/theme-harness.js"></script></body></html>`;
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  const f = path.join(DIR, u);
  if (u !== '/' && fs.existsSync(f)) { r.writeHead(200, { 'Content-Type': 'text/javascript' }); return r.end(fs.readFileSync(f)); }
  r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(page0);
}).listen(8794);
(async () => {
  const [theme, types, out] = [process.argv[2], process.argv[3].split(','), process.argv[4]];
  const b = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.goto('http://localhost:8794/');
  await p.waitForFunction(() => !!window.UCHarness, null, { timeout: 60000 });
  await p.evaluate(async ({ theme, types }) => {
    await window.UCHarness.ready;
    const stage = document.getElementById('stage');
    for (const t of types) {
      const box = document.createElement('div'); stage.appendChild(box);
      const m = window.UCHarness.defaultModule(t);
      await window.UCHarness.mount(box, { uc_theme: theme, layout: { rows: [{ id: 'r', columns: [{ id: 'c', modules: [m] }] }] } });
    }
  }, { theme, types });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: out, fullPage: true });
  await b.close(); srv.close();
})();
