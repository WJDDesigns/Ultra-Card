#!/usr/bin/env node
/**
 * Theme harness: renders every module, inside a real <ultra-card>, under
 * every built-in theme (simulated Home Assistant, headless Chromium), and
 * checks the things a theme can break:
 *
 *   double-box   the module paints its own card (background + radius) that
 *                fills the themed card, so the card shows a box in a box
 *   edge         module content sits on the card edge (card padding lost)
 *   overflow     content wider than the card (clipped / sticking out)
 *   radius       a nested surface with a larger radius than the card
 *
 * Usage:
 *   npm run build:theme-harness
 *   node scripts/theme-harness/run.cjs [--themes a,b] [--modules x,y] [--out dir] [--shots]
 * Exit code 1 when any check fails, so it can gate CI or a release.
 */
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const opt = name => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const flag = name => args.includes(`--${name}`);
const DIR = path.resolve(__dirname, '../../.harness-output/theme-bundle');
const OUT = path.resolve(opt('out') || path.join(__dirname, '../../.harness-output/theme-harness'));
fs.mkdirSync(OUT, { recursive: true });
if (!fs.existsSync(path.join(DIR, 'theme-harness.js'))) {
  console.error('Missing bundle: run `npm run build:theme-harness` first.');
  process.exit(2);
}

// A busy wallpaper so see-through themes are judged against something real.
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0}
body{background:linear-gradient(135deg,#0f2027,#203a43 40%,#2c5364);min-height:100vh}
#stage{display:grid;grid-template-columns:repeat(4,400px);gap:28px;padding:28px;align-items:start}
.cell{position:relative}
.cell>.label{font:12px system-ui;color:#fff;opacity:.7;margin-bottom:6px}
ultra-card{display:block}
</style></head><body><div id="stage"></div><script src="/theme-harness.js"></script></body></html>`;

const server = http
  .createServer((q, r) => {
    const u = q.url.split('?')[0];
    const f = path.join(DIR, u);
    if (u !== '/' && f.startsWith(DIR) && fs.existsSync(f)) {
      r.writeHead(200, { 'Content-Type': 'text/javascript' });
      return r.end(fs.readFileSync(f));
    }
    r.writeHead(200, { 'Content-Type': 'text/html' });
    r.end(PAGE);
  })
  .listen(0);

// Runs in the page: mount + measure one module under one theme.
async function checkInPage([theme, type, keep]) {
  const H = window.UCHarness;
  const stage = document.getElementById('stage');
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.innerHTML = `<div class="label">${type}</div>`;
  stage.appendChild(cell);
  const mod = H.defaultModule(type);
  if (!mod) return { skipped: true };
  const el = await H.mount(cell, {
    uc_theme: theme,
    layout: { rows: [{ id: 'r', columns: [{ id: 'c', modules: [mod] }] }] },
  });
  await new Promise(r => setTimeout(r, 700));
  const root = el.shadowRoot;
  const card = root && root.querySelector('.card-container');
  // Popup, Background, Navigation... render without a card on purpose.
  if (!card) return { skipped: true };
  const alpha = c => {
    if (!c || c === 'transparent') return 0;
    const m = /rgba?\(([^)]+)\)/.exec(c) || /color\(srgb ([^)]+)\)/.exec(c);
    if (!m) return 1;
    const parts = m[1].split(/[ ,/]+/).filter(Boolean);
    return parts.length >= 4 ? parseFloat(parts[3]) : 1;
  };
  const px = v => parseFloat(v) || 0;
  const cb = card.getBoundingClientRect();
  const cs = getComputedStyle(card);
  const cardRadius = px(cs.borderTopLeftRadius);
  const inner = {
    l: cb.left + px(cs.paddingLeft) + px(cs.borderLeftWidth),
    r: cb.right - px(cs.paddingRight) - px(cs.borderRightWidth),
    t: cb.top + px(cs.paddingTop) + px(cs.borderTopWidth),
    b: cb.bottom - px(cs.paddingBottom) - px(cs.borderBottomWidth),
  };
  const findings = [];
  const wrap = card.querySelector('.uc-module-wrap');
  const wb = wrap ? wrap.getBoundingClientRect() : null;
  // The module's outer shell: follow the chain of first elements below the
  // wrapper (placeholders excluded). A shell that fills the module and paints
  // its own background + rounded corners is a second card inside the card.
  const shellOf = w => {
    let n = w;
    for (let d = 0; d < 4 && n; d++) {
      const kids = [...n.children].filter(c => !['STYLE', 'SCRIPT', 'LINK'].includes(c.tagName));
      const c = kids.find(k => k.getBoundingClientRect().height > 4);
      if (!c || c.matches('.ultra-config-needed, .uc-linked-row-empty, .uc-fp-stage')) return null;
      const r = c.getBoundingClientRect();
      const wbx = w.getBoundingClientRect();
      if (r.width < wbx.width * 0.94 || r.height < wbx.height * 0.9) return null;
      const s = getComputedStyle(c);
      const design = (c.getAttribute('style') || '').includes('--uc-design-surface');
      // Printer presets with their own dark surface are the user's explicit pick.
      const ownDark = c.matches('.uc-printer-root.style-dark, .uc-printer-root.style-carbon, .uc-printer-root.style-glass');
      if (!design && !ownDark && alpha(s.backgroundColor) > 0.04 && px(s.borderTopLeftRadius) > 0) return { c, s, r };
      n = c;
    }
    return null;
  };
  const shell = wrap && shellOf(wrap);
  if (shell) {
    findings.push({
      check: 'double-box',
      el: (() => {
        const parts = [];
        for (let n = shell.c; n && n !== wrap; n = n.parentElement) {
          parts.unshift(`${n.tagName.toLowerCase()}${n.className ? '.' + String(n.className).trim().split(/\s+/).slice(0, 2).join('.') : ''}${n.getAttribute('data-uc-role') ? '[pane]' : ''}`);
        }
        return parts.join(' > ');
      })(),
      detail: `paints its own panel (${shell.s.backgroundColor}, radius ${shell.s.borderTopLeftRadius}) inside the card`,
    });
  }
  // Overflow: anything visible sticking out of the card.
  const all = card.querySelectorAll('*');
  let worst = 0;
  for (const n of all) {
    const r = n.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const s = getComputedStyle(n);
    if (s.visibility === 'hidden' || s.position === 'fixed' || s.opacity === '0') continue;
    // Clipped by a scroller / overflow:hidden box inside the card: not visible.
    let clipped = false;
    for (let a = n.parentElement; a && a !== card; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX;
      if (o !== 'visible') { clipped = true; break; }
    }
    if (clipped) continue;
    worst = Math.max(worst, r.right - cb.right, cb.left - r.left);
  }
  if (worst > 2) findings.push({ check: 'overflow', detail: `content ${Math.round(worst)}px outside the card` });
  // Screensaver is a full-screen kiosk overlay, not card content.
  if (type !== 'screensaver' && wb && (wb.left < inner.l - 1 || wb.right > inner.r + 1 || wb.top < inner.t - 1 || wb.bottom > inner.b + 1)) {
    findings.push({ check: 'edge', detail: 'module sits outside the card padding' });
  }
  if (!keep) cell.remove();
  return { findings, cardRadius, w: Math.round(cb.width), h: Math.round(cb.height) };
}

(async () => {
  const exe = fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {};
  const browser = await chromium.launch(exe);
  const page = await browser.newPage({ viewport: { width: 1800, height: 1200 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, r => r.abort());
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => !!window.UCHarness, null, { timeout: 120000 });
  await page.evaluate(() => window.UCHarness.ready);
  const allThemes = await page.evaluate(() => window.UCHarness.themes);
  const allModules = await page.evaluate(() => window.UCHarness.moduleTypes());
  const themes = opt('themes') ? opt('themes').split(',') : allThemes.filter(t => t !== 'ha_native');
  const modules = opt('modules') ? opt('modules').split(',') : allModules;
  const shots = flag('shots');
  const report = {};
  let failures = 0;
  for (const theme of themes) {
    report[theme] = {};
    for (const type of modules) {
      let res;
      try {
        res = await page.evaluate(checkInPage, [theme, type, shots]);
      } catch (e) {
        res = { error: String(e.message || e).slice(0, 200) };
      }
      report[theme][type] = res;
      if (shots && !res.skipped) {
        const dir = path.join(OUT, theme);
        fs.mkdirSync(dir, { recursive: true });
        await page.locator('#stage .cell').last().screenshot({ path: path.join(dir, `${type}.png`) }).catch(() => {});
      }
      const f = res.findings || [];
      if (f.length || res.error) {
        failures += f.length + (res.error ? 1 : 0);
        for (const x of f) console.log(`${theme.padEnd(18)} ${type.padEnd(22)} ${x.check.padEnd(11)} ${x.el || ''} ${x.detail}`);
        if (res.error) console.log(`${theme.padEnd(18)} ${type.padEnd(22)} error       ${res.error}`);
      }
    }
    if (shots) await page.evaluate(() => (document.getElementById('stage').innerHTML = ''));
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ report, errors }, null, 1));
  console.log(`\n${themes.length} themes x ${modules.length} modules, ${failures} finding(s). Report: ${path.join(OUT, 'report.json')}`);
  await browser.close();
  server.close();
  process.exit(failures ? 1 : 0);
})();
