#!/usr/bin/env node
/**
 * Visual scan: renders every module in a real <ultra-card> at phone width and
 * looks for things a person would call broken: cut-off shapes and text, corners
 * that don't match, odd spacing, raw wording, missing icons, unreadable text.
 * See README.md for how to teach it something new.
 *
 *   npm run scan:visual                 build the test bundle, then scan
 *   node scripts/visual-scan/run.cjs [options]
 *     --self-test           only prove the checks against examples.js
 *     --quick               default styles in Liquid Glass only
 *     --themes a,b          themes to scan (default: all)
 *     --modules x,y         modules to scan (default: all)
 *     --checks a,b          keep only these checks in the results
 *     --jobs 8              pages to run side by side
 *     --width 390           screen width
 *     --css fix.css         add these styles to every card, to try out a fix
 *     --baseline            record everything found now as known
 *     --update              drop fixed entries from the known list
 *     --ignore "<key>" --why "<reason>"   mark a finding as intended
 *
 * Exit code 1 when something new turns up, or a check fails its own examples.
 */
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { wording, houseStyle, offStyle } = require('./checks.js');
const examples = require('./examples.js');
const variants = require('./variants.cjs');

const ROOT = path.resolve(__dirname, '../..');
const BUNDLE = path.join(ROOT, '.harness-output/theme-bundle');
const OUT = path.join(ROOT, '.harness-output/visual-scan');
const KNOWN = path.join(__dirname, 'known.json');
const IGNORE = path.join(__dirname, 'ignore.json');
const HOUSE = path.join(__dirname, 'house-style.json');

const args = process.argv.slice(2);
const flag = n => args.includes(`--${n}`);
const opt = (n, d) => (flag(n) ? args[args.indexOf(`--${n}`) + 1] : d);
const list = n => opt(n, '').split(',').filter(Boolean);
const readJson = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const writeJson = (f, v) => fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`);
const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

if (opt('ignore')) {
  if (!opt('why')) {
    console.error('Say why it is intended: --ignore "<key>" --why "<reason>"');
    process.exit(2);
  }
  writeJson(IGNORE, { ...readJson(IGNORE, {}), [opt('ignore')]: opt('why') });
  console.log(`Ignoring ${opt('ignore')}`);
  process.exit(0);
}
if (!fs.existsSync(path.join(BUNDLE, 'theme-harness.js'))) {
  console.error('Missing bundle: run `npm run build:theme-harness` first.');
  process.exit(2);
}

// Every Material icon by name, so icons are drawn for real and bad names show up.
const icons = {};
for (const [k, d] of Object.entries(require('@mdi/js'))) {
  icons[k.slice(3).replace(/([a-z])([A-Z0-9])/g, '$1-$2').replace(/([0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])(?=[A-Z])/g, '$1-').toLowerCase()] = d;
}

const WIDTH = +opt('width', 390);
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0}body{min-height:100vh;font-family:system-ui,sans-serif}
body.light{--error-color:#db4437;--warning-color:#ffa600;--success-color:#43a047;--info-color:#039be5;--rgb-error-color:219,68,55;--rgb-warning-color:255,166,0;--rgb-success-color:67,160,71;--disabled-color:#bdbdbd;--primary-text-color:#212121;--secondary-text-color:#727272;--card-background-color:#fff;--ha-card-background:#fff;--primary-background-color:#fafafa;--secondary-background-color:#e5e5e5;--divider-color:rgba(0,0,0,.12);--primary-color:#03a9f4;--text-primary-color:#fff;background:linear-gradient(160deg,#a9c6ff,#7fa2ee);color:#212121}
body.dark{--error-color:#db4437;--warning-color:#ffa600;--success-color:#43a047;--info-color:#039be5;--rgb-error-color:219,68,55;--rgb-warning-color:255,166,0;--rgb-success-color:67,160,71;--disabled-color:#464646;--primary-text-color:#e1e1e1;--secondary-text-color:#9b9b9b;--card-background-color:#1c1c1c;--ha-card-background:#1c1c1c;--primary-background-color:#111;--secondary-background-color:#202020;--divider-color:rgba(225,225,225,.12);--primary-color:#03a9f4;--text-primary-color:#fff;background:linear-gradient(160deg,#1b2a4a,#0c1222);color:#e1e1e1}
body.plain{background:var(--primary-background-color)}#s{padding:12px}ultra-card{display:block}</style></head><body class="light"><div id="s"></div>
<script src="/icons.js"></script><script>
customElements.define('ha-icon', class extends HTMLElement{
  static get observedAttributes(){return ['icon']}
  set icon(v){this.setAttribute('icon',v||'')} get icon(){return this.getAttribute('icon')||''}
  connectedCallback(){this.draw()} attributeChangedCallback(){this.draw()}
  draw(){const r=this.shadowRoot||this.attachShadow({mode:'open'});const d=window.UCScanIcons[this.icon.replace(/^mdi:/,'')]||'';
  r.innerHTML='<style>:host{display:inline-flex;vertical-align:middle;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentcolor}svg{width:100%;height:100%;display:block}</style><svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>'}});
</script><script src="/checks.js"></script><script src="/theme-harness.js"></script></body></html>`;

const server = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  const js = body => (r.writeHead(200, { 'Content-Type': 'text/javascript' }), r.end(body));
  if (u === '/icons.js') return js(`window.UCScanIcons=${JSON.stringify(icons)}`);
  if (u === '/checks.js') return js(fs.readFileSync(path.join(__dirname, 'checks.js')));
  const f = path.join(BUNDLE, u);
  if (u !== '/' && f.startsWith(BUNDLE) && fs.existsSync(f)) return js(fs.readFileSync(f));
  r.writeHead(u === '/' ? 200 : 404, { 'Content-Type': 'text/html' });
  r.end(u === '/' ? PAGE : '');
});

async function launch() {
  const cloud = '/opt/pw-browsers/chromium';
  if (fs.existsSync(cloud)) return chromium.launch({ executablePath: cloud });
  return chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
}

async function openPage(browser) {
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 1400 } });
  const page = await ctx.newPage();
  // Nothing leaves this machine.
  // Remote photos get a stand-in picture.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r =>
    r.request().resourceType() === 'image'
      ? r.fulfill({ contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' }, body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#6f8f7a"/><circle cx="320" cy="170" r="80" fill="#d9c7a3"/></svg>' })
      : r.abort()
  );
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => !!window.UCHarness, null, { timeout: 120000 });
  await page.evaluate(() => window.UCHarness.ready);
  return page;
}

/** Scan what is on the page. Takes one picture without text to judge contrast. */
async function scan(page, only) {
  const toggle = on =>
    page.evaluate(hide => {
      const set = (root, id, css) => {
        root.querySelector(`style[data-scan="${id}"]`)?.remove();
        if (!css) return;
        const s = document.createElement('style');
        s.dataset.scan = id;
        s.textContent = css;
        (root.head || root).appendChild(s);
      };
      const roots = [];
      const visit = root => {
        roots.push(root);
        // Entrance animations finish at once, so the text and the picture without it match.
        set(root, 'still', '*,*::before,*::after{transition:none!important;animation-delay:0s!important;animation-duration:0s!important;animation-iteration-count:1!important}');
        // Hide glyphs only: changing color would also blank backgrounds and borders drawn in currentColor.
        set(root, 'hide', hide && '*,*::before,*::after{-webkit-text-fill-color:transparent!important;text-shadow:none!important}text,tspan,textPath{fill:transparent!important;stroke:transparent!important}');
        root.querySelectorAll('*').forEach(e => e.shadowRoot && visit(e.shadowRoot));
      };
      visit(document);
      document.body.offsetWidth;
      // A module's own `transition: ... !important` outranks the rule above: end those at once too.
      for (const root of roots) {
        root.querySelectorAll('*').forEach(e => {
          getComputedStyle(e).color;
          for (const a of e.getAnimations?.() || []) if (a instanceof CSSTransition) a.finish();
        });
      }
    }, on);
  let shot = null;
  if (!only || only === 'hard-to-read' || only === 'unreadable') {
    await toggle(true);
    shot = (await page.screenshot({ type: 'png' })).toString('base64');
    await toggle(false);
  }
  return page.evaluate(
    async ({ shot, only }) => {
      let backdrop;
      if (shot) {
        const img = new Image();
        img.src = `data:image/png;base64,${shot}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0);
        backdrop = r => {
          const x = Math.max(0, Math.round(r.left));
          const y = Math.max(0, Math.round(r.top));
          const w = Math.min(c.width - x, Math.round(r.width));
          const h = Math.min(c.height - y, Math.round(r.height));
          if (w < 2 || h < 2) return null;
          const d = g.getImageData(x, y, w, h).data;
          const sum = [0, 0, 0];
          for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k];
          return sum.map(v => v / (d.length / 4));
        };
      }
      return window.UCScan(document.getElementById('s'), { backdrop, only });
    },
    { shot, only }
  );
}

async function shootCard(page, file) {
  const bottom = await page.evaluate(() => document.getElementById('s').getBoundingClientRect().bottom);
  await page.screenshot({ path: file, clip: { x: 0, y: 0, width: WIDTH, height: Math.max(40, Math.min(1400, bottom)) } });
}

async function selfTest(page) {
  const checks = await page.evaluate(() => window.UCScanChecks.map(c => c.id));
  const wrong = [];
  for (const x of examples) {
    await page.evaluate(html => {
      document.body.className = 'light';
      document.getElementById('s').innerHTML = `<div class="card-container" style="width:340px;box-sizing:border-box;padding:18px;border-radius:32px;background:#eef2ff;color:#222">${html}</div>`;
    }, x.html);
    const caught = (await scan(page, x.check)).length > 0;
    if (caught !== x.bad) wrong.push(`${x.check}: ${x.bad ? 'missed' : 'false alarm on'} ${x.from || x.html.slice(0, 90)}`);
  }
  for (const h of examples.house) {
    const off = offStyle(h.all[h.module], houseStyle(h.all)).map(o => o.what);
    if (off.join() !== h.off.join()) wrong.push(`house style: expected "${h.off}" off, got "${off}"`);
  }
  for (const id of checks) {
    for (const bad of [true, false]) if (!examples.some(x => x.check === id && x.bad === bad)) wrong.push(`${id}: no ${bad ? 'bad' : 'good'} example in examples.js`);
  }
  console.log(`Self-test: ${examples.length + examples.house.length} examples, ${checks.length} checks, ${wrong.length} wrong`);
  wrong.forEach(w => console.log(`  ${w}`));
  return wrong.length === 0;
}

const TRIAL = opt('css') ? fs.readFileSync(opt('css'), 'utf8') : '';
const mount = ({ type, key, value, theme, dark }) => `(async () => {
  const H = window.UCHarness, s = document.getElementById('s');
  s.innerHTML = '';
  // Liquid Glass is judged on a wallpaper, the rest on Home Assistant's plain page.
  document.body.className = '${dark ? 'dark' : 'light'}${theme === 'liquid_glass' ? '' : ' plain'}';
  H.hass.themes = { ...(H.hass.themes || {}), darkMode: ${dark} };
  const m = H.defaultModule(${JSON.stringify(type)});
  if (!m) return false;
  ${key ? `m[${JSON.stringify(key)}] = ${JSON.stringify(value)};` : ''}
  const card = await H.mount(s, { uc_theme: ${JSON.stringify(theme)}, layout: { rows: [{ id: 'r', columns: [{ id: 'c', modules: [m] }] }] } });  await new Promise(r => setTimeout(r, 100));
  ${TRIAL ? `card.shadowRoot.appendChild(document.createElement('style')).textContent = ${JSON.stringify(TRIAL)};` : ''}
  await new Promise(r => setTimeout(r, 650));
  // Pictures that arrive late move what sits on them (Bambu's hotspots): wait for them.
  const imgs = [];
  const look = root => root.querySelectorAll('*').forEach(e => (e.localName === 'img' && imgs.push(e), e.shadowRoot && look(e.shadowRoot)));
  look(s);
  await Promise.race([Promise.all(imgs.map(i => (i.complete ? 0 : i.decode().catch(() => 0)))), new Promise(r => setTimeout(r, 1500))]);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return true;
})()`;

const keyOf = (f, type) => `${f.check} | ${type} | ${f.el}`;

/** The same wording rules over the English text of the editor and cards. */
function scanTranslations() {
  const out = [];
  const walk = (o, p) => {
    for (const [k, v] of Object.entries(o)) {
      if (v && typeof v === 'object') walk(v, `${p}${k}.`);
      else if (typeof v === 'string') {
        const why = wording(v);
        // Placeholders and code samples belong in this file.
        if (why && /repeated|spelling|double space|punctuation/.test(why)) {
          out.push({ check: 'wording', level: 'medium', el: p + k, detail: `"${v.slice(0, 60)}": ${why}`, size: 1, count: 1, type: 'translations', where: ['en.json'] });
        }
      }
    }
  };
  walk(readJson(path.join(ROOT, 'src/translations/en.json'), {}), '');
  return out;
}

function report(results, titles, stats) {
  const shown = results.filter(r => r.state !== 'ignored');
  const groups = titles.map(t => [t, shown.filter(r => r.check === t.id)]).filter(([, r]) => r.length);
  const card = r => `<article><h3>${esc(r.type)} <small class="${r.state}">${r.state}</small></h3>${r.shot ? `<img loading="lazy" src="${esc(r.shot)}" alt="${esc(r.type)}">` : ''}<p>${esc(r.detail)}</p><p class="w">Worst in ${esc(r.worst || r.where[0])}. Seen in ${r.where.length}: ${esc(r.where.slice(0, 4).join('; '))}${r.where.length > 4 ? '...' : ''}</p><code>${esc(r.key)}</code></article>`;
  fs.writeFileSync(
    path.join(OUT, 'index.html'),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Visual scan</title><style>
body{font:16px/1.45 system-ui,sans-serif;margin:0;padding:16px;color:#1b1d22;background:#fff}h1{font-size:26px;margin:0}h2{margin:28px 0 10px;font-size:19px}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:14px}article{border:1px solid #d5d8de;border-radius:10px;padding:12px;overflow-wrap:anywhere}h3{margin:0 0 8px;font-size:16px}img{max-width:100%;max-height:420px;border-radius:6px;display:block}p{margin:8px 0}.w{color:#555;font-size:14px}code{font-size:12px;color:#555}small{font-weight:600;padding:1px 7px;border-radius:9px;background:#e8eaee}small.new{background:#c62828;color:#fff}nav a{margin-right:14px}</style>
<h1>Visual scan</h1><p>${esc(stats)}</p><nav>${groups.map(([t, r]) => `<a href="#${t.id}">${esc(t.title)} (${r.length})</a>`).join(' ')}</nav>
${groups.map(([t, r]) => `<h2 id="${t.id}">${esc(t.title)} (${r.length})</h2><section>${r.map(card).join('')}</section>`).join('')}</html>`
  );
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await launch();
  const first = await openPage(browser);
  const ok = await selfTest(first);
  if (flag('self-test') || !ok) {
    await browser.close();
    server.close();
    process.exit(ok ? 0 : 1);
  }

  const meta = await first.evaluate(() => ({ types: window.UCHarness.moduleTypes(), themes: window.UCHarness.themes, checks: window.UCScanChecks }));
  const types = list('modules').length ? list('modules') : meta.types;
  const quick = flag('quick');
  const themes = list('themes').length ? list('themes') : quick ? ['liquid_glass'] : meta.themes;
  const full = !quick && !list('modules').length && !list('themes').length && !list('checks').length && !TRIAL;

  // Every style in Liquid Glass, the default style in every theme; light and dark.
  const jobs = [];
  const styles = quick ? [] : variants();
  for (const dark of [false, true]) {
    for (const theme of themes) for (const type of types) jobs.push({ type, theme, dark });
    if (themes.includes('liquid_glass')) for (const v of styles) if (types.includes(v.type)) jobs.push({ ...v, theme: 'liquid_glass', dark });
  }

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
  const found = new Map();
  const measures = {};
  const errors = [];
  let empty = 0;
  let done = 0;
  const t0 = Date.now();
  const work = async page => {
    for (let job; (job = jobs.shift()); ) {
      const where = [job.theme, job.dark ? 'dark' : 'light', job.value && `${job.key}: ${job.value}`].filter(Boolean).join(', ');
      try {
        if (!(await page.evaluate(mount(job)))) empty++;
        else {
          const hits = await scan(page);
          // Compare modules like for like: default style, one theme, light.
          if (job.theme === 'liquid_glass' && !job.dark && !job.key) {
            const m = await page.evaluate(() => window.UCScanMeasure(document.getElementById('s')));
            if (m) measures[job.type] = m;
            if (m) await shootCard(page, path.join(OUT, `shots/house_${job.type}.png`));
          }
          if (!hits) empty++;
          for (const h of hits || []) {
            if (list('checks').length && !list('checks').includes(h.check)) continue;
            const key = keyOf(h, job.type);
            const old = found.get(key);
            if (old) {
              old.where.push(where);
              if (h.size <= old.size) continue;
            }
            // The picture and the wording follow the worst case seen.
            const r = { ...h, key, type: job.type, where: old ? old.where : [where], worst: where };
            if (!r.shot) {
              r.shot = `shots/${key.replace(/[^\w-]+/g, '_').slice(0, 120)}.png`;
              await page.evaluate(([x, y, w, hh]) => {
                const d = document.createElement('div');
                d.id = 'mark';
                d.style.cssText = `position:absolute;z-index:99999;pointer-events:none;left:${x + scrollX - 3}px;top:${y + scrollY - 3}px;width:${w + 2}px;height:${hh + 2}px;outline:2px dashed #e00`;
                document.body.append(d);
              }, h.box);
              await shootCard(page, path.join(OUT, r.shot));
              await page.evaluate(() => document.getElementById('mark')?.remove());
            }
            found.set(key, r);
          }
        }
      } catch (e) {
        errors.push(`${job.type} (${where}): ${String(e.message || e).split('\n')[0].slice(0, 160)}`);
      }
      if (++done % 250 === 0) console.log(`  ${done} cards, ${found.size} findings, ${Math.round((Date.now() - t0) / 1000)}s`);
    }
  };
  const total = jobs.length;
  const pages = [first];
  const n = Math.min(+opt('jobs', Math.max(2, Math.min(8, os.cpus().length - 2))), total);
  while (pages.length < n) pages.push(await openPage(browser));
  await Promise.all(pages.map(work));
  await browser.close();
  server.close();

  if (!list('modules').length && (!list('checks').length || list('checks').includes('wording'))) {
    for (const r of scanTranslations()) found.set(keyOf(r, r.type), { ...r, key: keyOf(r, r.type) });
  }

  // The house style is what most modules do. It is kept in a file so that a change
  // of style shows up in review; --baseline and --update refresh it.
  const refresh = full && (flag('baseline') || flag('update'));
  const style = refresh ? houseStyle(measures) : readJson(HOUSE, {});
  if (refresh) writeJson(HOUSE, style);
  if (!list('checks').length || list('checks').includes('house-style')) {
    for (const [type, m] of Object.entries(measures)) {
      for (const o of offStyle(m, style)) {
        const r = { check: 'house-style', level: 'medium', el: o.what, detail: o.detail + (/title/.test(o.what) ? ` ("${m.titleText}")` : ''), size: 1, count: 1, type, where: ['liquid_glass, light'], shot: `shots/house_${type}.png` };
        found.set(keyOf(r, type), { ...r, key: keyOf(r, type) });
      }
    }
  }
  meta.checks.push({ id: 'house-style', title: "Doesn't match the other modules" });

  const known = readJson(KNOWN, []);
  const ignored = readJson(IGNORE, {});
  const order = { high: 0, medium: 1, low: 2 };
  // Demo values and animations shift contrast a little between runs, so a
  // borderline case only counts when it is already on the list.
  for (const [k, f] of found) if (f.borderline && !known.includes(k) && !flag('baseline')) found.delete(k);
  const results = [...found.values()]
    .map(r => ({ ...r, state: ignored[r.key] ? 'ignored' : known.includes(r.key) ? 'known' : 'new' }))
    .sort((a, b) => order[a.level] - order[b.level] || (a.state > b.state ? -1 : 1) || b.where.length - a.where.length);
  // Advisory checks vary a little from run to run: listed, but never a failure.
  const advisory = key => meta.checks.some(c => c.advisory && key.startsWith(`${c.id} |`));
  const fresh = results.filter(r => r.state === 'new' && !advisory(r.key));
  const gone = full ? known.filter(k => !found.has(k) && !advisory(k)) : [];
  const stats = `${total} cards scanned (${types.length} modules, ${themes.length} themes, light and dark), ${empty} with no card to check, ${errors.length} errors. ${fresh.length} new, ${results.filter(r => r.state === 'known').length} known, ${results.filter(r => r.state === 'ignored').length} ignored, ${gone.length} fixed.`;
  writeJson(path.join(OUT, 'report.json'), { stats, errors, fixed: gone, results });
  report(results, meta.checks, stats);

  for (const c of meta.checks) {
    const r = results.filter(x => x.check === c.id && x.state !== 'ignored');
    if (r.length) console.log(`${String(r.length).padStart(4)}  ${c.title} (${r.filter(x => x.state === 'new').length} new)`);
  }
  console.log(`\n${stats}\nReport: ${path.join(OUT, 'index.html')}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const md = t => String(t).replace(/[|\n<>]/g, ' ');
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Visual scan\n\n${stats}\n\n${fresh.length ? `| Module | Problem | Detail | Where |\n| --- | --- | --- | --- |\n${fresh.slice(0, 60).map(r => `| ${md(r.type)} | ${md(meta.checks.find(c => c.id === r.check).title)} | ${md(r.detail)} | ${md(r.where[0])} |`).join('\n')}\n` : 'Nothing new.\n'}`);
  }
  fresh.slice(0, 40).forEach(r => console.log(`  new: ${r.key}: ${r.detail}`));
  errors.slice(0, 10).forEach(e => console.log(`  error: ${e}`));
  if (flag('baseline') || flag('update')) {
    if (!full) console.log('Known list not changed: that needs a full scan.');
    else {
      const keep = flag('baseline') ? results.filter(r => r.state !== 'ignored').map(r => r.key) : known.filter(k => found.has(k) || advisory(k));
      writeJson(KNOWN, keep.sort());
      console.log(`Known list: ${known.length} -> ${keep.length}`);
      if (flag('baseline')) process.exit(errors.length ? 1 : 0);
    }
  }
  process.exit(fresh.length || errors.length ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(2);
});
