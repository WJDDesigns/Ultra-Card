#!/usr/bin/env node
/**
 * UI checker over the UI gallery. Renders every module (+ style variants) per
 * theme in HA light and dark and runs the rules in rules.cjs on each card:
 * contrast (from real pixels), things cut off by edges or rounded corners,
 * content hugging the card edge, corners that aren't concentric, overlapping
 * text, raw/broken wording, empty frosted strips, plus design-consistency
 * rules that compare modules with each other (title size, inner padding).
 *
 *   npm run build:ui-gallery
 *   npm run test:ui-scan -- [--themes a,b] [--modules x,y] [--modes light,dark]
 *                           [--rules contrast,clip,...] [--wall theme|photo|plain]
 *                           [--no-variants] [--min 3] [--update-baseline]
 *
 * Findings already listed in baseline.json (accepted on purpose) are shown but
 * don't fail the run; anything new exits 1. Report: <out>/report.html.
 * To teach it a new kind of mistake, add a rule in rules.cjs.
 */
const { chromium } = require('playwright');
const sharp = require('sharp');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const flag = n => args.includes(`--${n}`);
const DIR = path.resolve(__dirname, '../../.harness-output/ui-gallery');
const OUT = path.resolve(opt('out', path.join(__dirname, '../../.harness-output/ui-scan')));
const MIN = Number(opt('min', '3'));
const WALL = opt('wall', 'theme');
const MODES = opt('modes', 'light,dark').split(',');
const VARIANTS = !flag('no-variants');
const ONLY = opt('rules') ? new Set(opt('rules').split(',')) : null;
const on = rule => !ONLY || ONLY.has(rule);
const BASELINE_FILE = path.join(__dirname, 'baseline.json');
const { RULES, cellRules, designRules } = require('./rules.cjs');
if (!fs.existsSync(path.join(DIR, 'frame.html'))) {
  console.error('Missing gallery: run `npm run build:ui-gallery` first.');
  process.exit(2);
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'crops'), { recursive: true });

const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  const f = path.join(DIR, u === '/' ? 'index.html' : u);
  if (!f.startsWith(DIR) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/javascript' });
  r.end(fs.readFileSync(f));
}).listen(0);

const lum = ([r, g, b]) => {
  const c = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// In the page: every visible text run in cell `i`, with its box and colour.
function textRuns(i) {
  const cell = document.querySelectorAll('.cell')[i];
  const card = cell.querySelector('ultra-card');
  if (!card) return null;
  const out = [];
  const parse = c => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
  const visible = el => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement || (e.getRootNode() && e.getRootNode().host)) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.15) return false;
    }
    return true;
  };
  const walk = root => {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = tw.currentNode; n; n = tw.nextNode()) {
      if (n.nodeType === 1 && n.shadowRoot) walk(n.shadowRoot);
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const el = n.parentElement;
      if (!el || ['STYLE', 'SCRIPT', 'TITLE'].includes(el.tagName)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width < 4 || r.height < 6) continue;
      const cs = getComputedStyle(el);
      const isSvg = el instanceof SVGElement;
      const col = parse(isSvg ? cs.fill : cs.color);
      if (!col || col.a < 0.2 || !visible(el)) continue;
      const cb = cell.getBoundingClientRect();
      out.push({ text: n.textContent.trim().slice(0, 40), x: r.left - cb.left, y: r.top - cb.top, w: r.width, h: r.height,
                 color: col.rgb, alpha: col.a, size: parseFloat(cs.fontSize) || 12,
                 glow: !!cs.textShadow && cs.textShadow !== 'none' && Math.max(...(cs.textShadow.match(/[\d.]+px/g) || ['0']).map(parseFloat)) >= 5 });
    }
  };
  walk(card.shadowRoot || card);
  return out;
}

(async () => {
  const browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  const port = server.address().port;
  await page.goto(`http://localhost:${port}/frame.html?theme=ha_native&module=text&eager=1`);
  await page.waitForFunction(() => window.__galleryReady, null, { timeout: 120000 });
  const allThemes = (await page.evaluate(() => window.UCHarness.themeList())).map(t => t.id);
  const themes = opt('themes') ? opt('themes').split(',') : allThemes;
  const modules = opt('modules') || 'all';
  const findings = [];
  let checked = 0, n = 0;
  const crop = async (png, width, height, scale, f, pad = 20) => {
    const id = `f${++n}`;
    const x0 = Math.min(width - 1, Math.max(0, Math.floor(f.x * scale) - pad));
    const y0 = Math.min(height - 1, Math.max(0, Math.floor(f.y * scale) - pad));
    const w = Math.max(1, Math.min(width - x0, Math.ceil(f.w * scale) + 2 * pad));
    const h = Math.max(1, Math.min(height - y0, Math.ceil(f.h * scale) + 2 * pad));
    await sharp(png).extract({ left: x0, top: y0, width: w, height: h }).png()
      .toFile(path.join(OUT, 'crops', `${id}.png`)).catch(() => {});
    return id;
  };
  for (const theme of themes) {
    for (const mode of MODES) {
      const url = `http://localhost:${port}/frame.html?${new URLSearchParams({ theme, module: modules, mode, wall: WALL, variants: VARIANTS ? '1' : '0', eager: '1' })}`;
      await page.goto(url);
      await page.waitForFunction(() => window.__galleryReady, null, { timeout: 600000 });
      const count = await page.locator('.cell').count();
      const cards = [];
      const shots = new Map();
      for (let i = 0; i < count; i++) {
        const cellLoc = page.locator('.cell').nth(i);
        const meta = await cellLoc.evaluate(c => ({ module: c.dataset.module, variant: c.dataset.variant }));
        const runs = on('contrast') ? (await page.evaluate(textRuns, i)) || [] : [];
        const { findings: cellFindings, metrics } = await page.evaluate(cellRules, i);
        const own = cellFindings.filter(f => on(f.rule));
        cards.push({ index: i, meta, metrics });
        if (!runs.length && !own.length) continue;
        // A clip of the page, not an element shot: element shots wait for
        // animations (clocks, spinners) to settle, which can take forever.
        const box = await cellLoc.evaluate(c => { const r = c.getBoundingClientRect();
          return { x: r.left + scrollX, y: r.top + scrollY, width: Math.max(1, r.width), height: Math.max(1, r.height) }; });
        let png;
        try { png = await page.screenshot({ clip: box, fullPage: true, animations: 'disabled', caret: 'hide', timeout: 20000 }); } catch { continue; }
        const img = sharp(png);
        const { width, height } = await img.metadata();
        const raw = await img.removeAlpha().raw().toBuffer();
        const scale = width / box.width;
        shots.set(i, { png, width, height, scale });
        for (const f of own) {
          const id = await crop(png, width, height, scale, f, 24);
          findings.push({ id, rule: f.rule, theme, mode, ...meta, text: f.text });
        }
        for (const t of runs) {
          checked++;
          const x0 = Math.max(0, Math.floor(t.x * scale)), y0 = Math.max(0, Math.floor(t.y * scale));
          const x1 = Math.min(width, Math.ceil((t.x + t.w) * scale)), y1 = Math.min(height, Math.ceil((t.y + t.h) * scale));
          if (x1 - x0 < 3 || y1 - y0 < 3) continue;
          // Pixels clearly unlike the text colour are the background behind it.
          // Glowing text (neon, LED) has a halo of its own colour: look further out.
          const far = t.glow ? 140 : 60;
          const bg = [];
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
            const o = (y * width + x) * 3, p = [raw[o], raw[o + 1], raw[o + 2]];
            if (dist(p, t.color) > far) bg.push(p);
          }
          if (bg.length < 8) continue;
          const med = k => bg.map(p => p[k]).sort((a, b) => a - b)[bg.length >> 1];
          const back = [med(0), med(1), med(2)];
          // Worst 10% of the background (busy wallpapers vary under one word),
          // leaving out anti-aliased glyph edges (blends of ink and background).
          const span = dist(back, t.color);
          const solid = bg.filter(p => dist(p, t.color) >= 0.7 * span);
          const sorted = (solid.length >= 8 ? solid : bg).map(p => ratio(p, t.color)).sort((a, b) => a - b);
          const worst = sorted[Math.floor(sorted.length * 0.1)];
          const r = Math.min(ratio(back, t.color), worst + 0.5);
          if (r >= MIN) continue;
          const id = await crop(png, width, height, scale, t, 14);
          findings.push({ id, rule: 'contrast', theme, mode, ...meta, text: `"${t.text}" ${Math.round(r * 100) / 100}:1`,
            ratio: Math.round(r * 100) / 100, text_rgb: t.color.join(','), bg_rgb: back.join(','), size: t.size });
        }
      }
      for (const f of designRules(cards).filter(f => on(f.rule))) {
        const c = cards[f.cardIndex];
        let shot = shots.get(f.cardIndex);
        if (!shot) {
          const cellLoc = page.locator('.cell').nth(f.cardIndex);
          const box = await cellLoc.evaluate(el => { const r = el.getBoundingClientRect();
            return { x: r.left + scrollX, y: r.top + scrollY, width: Math.max(1, r.width), height: Math.max(1, r.height) }; });
          try {
            const png = await page.screenshot({ clip: box, fullPage: true, animations: 'disabled', caret: 'hide', timeout: 20000 });
            const { width, height } = await sharp(png).metadata();
            shot = { png, width, height, scale: width / box.width };
          } catch { continue; }
        }
        const id = await crop(shot.png, shot.width, shot.height, shot.scale, f, 24);
        findings.push({ id, rule: f.rule, theme, mode, ...c.meta, text: f.text });
      }
      fs.writeFileSync(path.join(OUT, 'findings.json'), JSON.stringify(findings, null, 1));
      console.log(`${theme} / ${mode}: ${count} cards, ${findings.length} findings so far`);
    }
  }
  await browser.close();
  server.close();

  const key = f => [f.rule, f.theme, f.mode, f.variant, f.text.replace(/\d+(\.\d+)?/g, '#')].join(' | ');
  let baseline = [];
  try { baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')); } catch { /* none yet */ }
  const accepted = new Set(baseline);
  for (const f of findings) f.accepted = accepted.has(key(f));
  if (flag('update-baseline')) {
    fs.writeFileSync(BASELINE_FILE, JSON.stringify([...new Set(findings.map(key))].sort(), null, 1) + '\n');
    console.log(`Baseline updated: ${findings.length} findings accepted.`);
  }
  const fresh = findings.filter(f => !f.accepted);
  const order = Object.keys(RULES);
  findings.sort((a, b) => order.indexOf(a.rule) - order.indexOf(b.rule) || (a.ratio ?? 0) - (b.ratio ?? 0));
  fs.writeFileSync(path.join(OUT, 'findings.json'), JSON.stringify(findings, null, 2));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const byRule = order.map(r => [r, findings.filter(f => f.rule === r)]).filter(([, l]) => l.length);
  fs.writeFileSync(path.join(OUT, 'report.html'), `<!doctype html><meta charset="utf-8"><title>Ultra Card UI check</title>
<style>body{font:13px system-ui;background:#1b1d22;color:#eee;margin:16px}table{border-collapse:collapse;margin-bottom:24px}td,th{padding:4px 8px;border-bottom:1px solid #333;text-align:left;vertical-align:middle}img{max-height:80px;max-width:320px;background:#fff}h2{margin:24px 0 4px}p.why{color:#aaa;margin:0 0 8px}.ok{opacity:.45}</style>
<h1>Ultra Card UI check</h1><p>${findings.length} findings, ${fresh.length} new (not in the baseline). ${checked} text runs checked for contrast (min ${MIN}:1, wallpaper: ${WALL}).</p>
<p>${byRule.map(([r, l]) => `<a href="#${r}" style="color:#8ab4ff">${r}</a> ${l.length}`).join(' · ')}</p>
${byRule.map(([r, l]) => `<h2 id="${r}">${r} (${l.length})</h2><p class="why">${esc(RULES[r])}</p>
<table><tr><th>theme</th><th>mode</th><th>module / variant</th><th>what</th><th>crop</th></tr>
${l.map(f => `<tr class="${f.accepted ? 'ok' : ''}"><td>${esc(f.theme)}</td><td>${f.mode}</td><td>${esc(f.variant)}</td><td>${esc(f.text)}${f.accepted ? ' (accepted)' : ''}</td><td><img src="crops/${f.id}.png"></td></tr>`).join('\n')}
</table>`).join('\n')}`);
  console.log(`${findings.length} findings (${fresh.length} new): ${byRule.map(([r, l]) => `${r} ${l.length}`).join(', ')}. Report: ${path.join(OUT, 'report.html')}`);
  process.exit(fresh.length ? 1 : 0);
})();
