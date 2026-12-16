#!/usr/bin/env node
/**
 * Builds the Studio loop dashboard: one self-contained HTML page with the round
 * charts and the whole catalog.
 *
 *   node scripts/studio-loop/report.mjs [--out .harness-output/studio-loop/report]
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const arg = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};
const c = JSON.parse(fs.readFileSync(new URL('./catalog.json', import.meta.url), 'utf8'));
const out = path.resolve(arg('out', '.harness-output/studio-loop/report'));
fs.mkdirSync(out, { recursive: true });

const esc = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const rounds = c.rounds || [];
const items = c.items || [];
const real = i => i.status !== 'idea' && i.status !== 'wontfix';
const openItems = items.filter(i => i.status === 'open');
const fixedItems = items.filter(i => i.status === 'fixed');
const ideas = items.filter(i => i.status === 'idea');
const TYPES = ['bug', 'error', 'ux', 'ui', 'a11y', 'perf'];
const TYPE_LABEL = { bug: 'Bug', error: 'Error', ux: 'UX', ui: 'Visual (UI)', a11y: 'Accessibility', perf: 'Speed' };
const DEVICES = ['desktop', 'laptop', 'tablet', 'tablet-portrait', 'phone'];
const DEV_LABEL = { desktop: 'Desktop', laptop: 'Laptop', tablet: 'Tablet', 'tablet-portrait': 'Tablet portrait', phone: 'Phone', all: 'All sizes' };

// ---- charts (inline SVG, roles from CSS variables) ---------------------------
function roundsChart() {
  if (!rounds.length) return '<p class="muted">No rounds yet.</p>';
  const W = 640;
  const H = 200;
  const L = 36;
  const B = 34;
  const T = 14;
  const max = Math.max(1, ...rounds.flatMap(r => [r.found, r.fixed, r.open]));
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const tickStep = [1, 2, 5, 10].map(m => m * mag).find(v => v >= raw) || mag * 10;
  const top = Math.max(tickStep, Math.ceil(max / tickStep) * tickStep);
  const y = v => T + (H - T - B) * (1 - v / top);
  const slot = (W - L - 8) / rounds.length;
  const bw = Math.min(26, slot / 3.4);
  let g = '';
  for (let v = 0; v <= top + 1e-9; v += tickStep) {
    g += `<line x1="${L}" x2="${W - 4}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="tick" text-anchor="end">${v}</text>`;
  }
  const pts = [];
  rounds.forEach((r, i) => {
    const cx = L + slot * i + slot / 2;
    const bar = (v, x, cls, name) => {
      const h = Math.max(0, y(0) - y(v));
      const r4 = Math.min(4, h / 2);
      return `<g class="hit"><title>Round ${r.round}: ${v} ${name}</title><rect x="${x - 6}" y="${T}" width="${bw + 12}" height="${H - T - B}" fill="transparent"/>${h > 0 ? `<path class="${cls}" d="M${x},${y(0)} V${y(v) + r4} q0,-${r4} ${r4},-${r4} h${bw - 2 * r4} q${r4},0 ${r4},${r4} V${y(0)} Z"/>` : ''}</g>`;
    };
    g += bar(r.found, cx - bw - 1, 's1', 'found');
    g += bar(r.fixed, cx + 1, 's2', 'fixed');
    g += `<text x="${cx}" y="${H - B + 18}" class="tick" text-anchor="middle">Round ${r.round}</text>`;
    pts.push([cx, y(r.open), r]);
  });
  g += `<line x1="${L}" x2="${W - 4}" y1="${y(0)}" y2="${y(0)}" class="axis"/>`;
  if (pts.length > 1) g += `<polyline class="line s3l" points="${pts.map(p => p.slice(0, 2).join(',')).join(' ')}"/>`;
  for (const [x, yy, r] of pts) g += `<g class="hit"><title>Round ${r.round}: ${r.open} still open</title><circle cx="${x}" cy="${yy}" r="12" fill="transparent"/><circle cx="${x}" cy="${yy}" r="5" class="dot s3d"/></g>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Issues found, fixed and still open per round">${g}</svg>
  <div class="legend"><span><i class="k s1"></i>Found</span><span><i class="k s2"></i>Fixed</span><span><i class="k s3 dotk"></i>Still open after the round</span></div>`;
}

function hbars(rows, aria) {
  // rows: [{label, a (open), b (fixed)}]
  if (!rows.length) return '<p class="muted">Nothing yet.</p>';
  const W = 640;
  const rowH = 30;
  const L = 130;
  const H = rows.length * rowH + 8;
  const max = Math.max(1, ...rows.map(r => r.a + r.b));
  const x = v => ((W - L - 40) * v) / max;
  let g = '';
  rows.forEach((r, i) => {
    const yy = 4 + i * rowH;
    const wa = x(r.a);
    const wb = x(r.b);
    g += `<text x="${L - 8}" y="${yy + 17}" class="lab" text-anchor="end">${esc(r.label)}</text>`;
    g += `<g class="hit"><title>${esc(r.label)}: ${r.a} open, ${r.b} fixed</title><rect x="${L}" y="${yy}" width="${W - L}" height="${rowH - 4}" fill="transparent"/>`;
    if (wa > 0) g += `<rect class="s1" x="${L}" y="${yy + 4}" width="${wa}" height="16" rx="3"/>`;
    if (wb > 0) g += `<rect class="s2" x="${L + wa + (wa > 0 ? 2 : 0)}" y="${yy + 4}" width="${Math.max(0, wb - (wa > 0 ? 2 : 0))}" height="16" rx="3"/>`;
    g += `<text x="${L + wa + wb + 6}" y="${yy + 17}" class="tick">${r.a} / ${r.b}</text></g>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">${g}</svg>`;
}

const byType = TYPES.map(t => ({
  label: TYPE_LABEL[t],
  a: openItems.filter(i => i.type === t).length,
  b: fixedItems.filter(i => i.type === t).length,
})).filter(r => r.a + r.b);
const devOf = i => (i.devices?.includes('all') ? DEVICES : i.devices || []);
const byDevice = DEVICES.map(d => ({
  label: DEV_LABEL[d],
  a: openItems.filter(i => devOf(i).includes(d)).length,
  b: fixedItems.filter(i => devOf(i).includes(d)).length,
}));
const areas = [...new Set(items.filter(real).map(i => i.area))].sort();
const byArea = areas
  .map(a => ({ label: a, a: openItems.filter(i => i.area === a).length, b: fixedItems.filter(i => i.area === a).length }))
  .sort((p, q) => q.a + q.b - (p.a + p.b));

const last = rounds[rounds.length - 1];
const regress = items.reduce((n, i) => n + (i.regressions || 0), 0);
const lessonsNow = last?.lessons ?? 0;

const row = i => `<tr class="st-${i.status}">
  <td>${i.id}</td><td><span class="pill ${i.status}">${esc(i.status === 'idea' ? 'idea' : i.status)}</span></td>
  <td>${esc(TYPE_LABEL[i.type] || i.type)}</td><td><span class="sev ${i.severity}">${esc(i.severity)}</span></td>
  <td>${esc(i.area)}</td><td>${esc((i.devices || []).map(d => DEV_LABEL[d] || d).join(', '))}</td>
  <td><b>${esc(i.title)}</b>${i.detail ? `<div class="muted">${esc(i.detail)}</div>` : ''}${i.fix ? `<div class="fix">Fix: ${esc(i.fix)}</div>` : ''}${i.lesson ? `<div class="lesson">Lesson: ${esc(i.lesson)}</div>` : ''}</td>
  <td>${i.round_found ?? ''}${i.round_fixed ? ` → ${i.round_fixed}` : ''}${i.regressions ? ` <span class="sev high">came back ×${i.regressions}</span>` : ''}</td></tr>`;

const order = (p, q) => ({ open: 0, idea: 1, fixed: 2, wontfix: 3 })[p.status] - ({ open: 0, idea: 1, fixed: 2, wontfix: 3 })[q.status] || ({ high: 0, medium: 1, low: 2 })[p.severity] - ({ high: 0, medium: 1, low: 2 })[q.severity];

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>UC Studio polish loop</title>
<meta name="claude:search" content="Progress dashboard for the UC Studio polish loop. Shows issues found, fixed and still open per round as bar charts, split by kind, screen size and part of the editor, plus a filterable catalog of every finding and feature idea. Like a QA burndown report.">
<style>
.viz-root{color-scheme:light;--surface-1:#fff;--surface-2:#f6f6f6;--text-primary:#191919;--text-secondary:#666;--grid:#e6e6e6;--axis:#bdbdbd;
--series-1:#257de0;--series-2:#f47230;--series-3:#00a37f;--good:#0a7d1f;--warn:#b26b00;--bad:#c62828;}
@media (prefers-color-scheme:dark){:root:where(:not([data-theme="light"])) .viz-root{color-scheme:dark;--surface-1:#191919;--surface-2:#222;--text-primary:#efefef;--text-secondary:#9c9c9c;--grid:#2e2e2e;--axis:#555;--series-1:#338ced;--series-2:#e76624;--series-3:#00a888;--good:#3ccf5a;--warn:#e0a030;--bad:#ff6b6b;}}
body{margin:0;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.viz-root{background:var(--surface-2);color:var(--text-primary);min-height:100vh;padding:20px 16px 40px;box-sizing:border-box}
.wrap{max-width:1040px;margin:0 auto}
h1{font-size:22px;margin:0 0 2px}h2{font-size:16px;margin:0 0 10px}
.muted{color:var(--text-secondary);font-size:13px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0}
.tile,.box{background:var(--surface-1);border-radius:12px;padding:14px 16px;box-shadow:0 1px 2px rgba(0,0,0,.06)}
.tile b{display:block;font-size:28px;line-height:1.1}.tile span{color:var(--text-secondary);font-size:13px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}@media(max-width:760px){.grid2{grid-template-columns:1fr}}
.box{margin-bottom:12px}svg{width:100%;height:auto;display:block;max-height:320px}
.grid{stroke:var(--grid);stroke-width:1}.axis{stroke:var(--axis);stroke-width:1}
.tick,.lab{fill:var(--text-secondary);font-size:12px}.lab{fill:var(--text-primary)}
.s1{fill:var(--series-1)}.s2{fill:var(--series-2)}.s3{background:var(--series-3)}
.line{fill:none;stroke-width:2}.s3l{stroke:var(--series-3)}.dot{stroke:var(--surface-1);stroke-width:2}.s3d{fill:var(--series-3)}
.hit:hover rect.s1,.hit:hover rect.s2,.hit:hover path{opacity:.8}
.legend{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--text-primary);margin-top:6px}
.k{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}.k.s1{background:var(--series-1)}.k.s2{background:var(--series-2)}.k.s3{background:var(--series-3)}.dotk{border-radius:50%}
.loop{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:13px}.loop span{background:var(--surface-2);border-radius:8px;padding:6px 10px}.loop i{color:var(--text-secondary);font-style:normal}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:8px 6px;border-top:1px solid var(--grid);vertical-align:top}th{color:var(--text-secondary);font-weight:600}
.pill{border-radius:99px;padding:1px 8px;font-size:12px;white-space:nowrap}.pill.open{background:rgba(198,40,40,.12);color:var(--bad)}.pill.fixed{background:rgba(10,125,31,.12);color:var(--good)}.pill.idea{background:rgba(37,125,224,.12);color:var(--series-1)}.pill.wontfix{background:var(--surface-2);color:var(--text-secondary)}
.sev{font-size:12px}.sev.high{color:var(--bad);font-weight:600}.sev.medium{color:var(--warn)}.sev.low{color:var(--text-secondary)}
.fix{color:var(--good);font-size:12px;margin-top:2px}.lesson{color:var(--series-1);font-size:12px}
.filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.filters button{border:1px solid var(--grid);background:var(--surface-1);color:var(--text-primary);border-radius:99px;padding:5px 12px;font:inherit;cursor:pointer;min-height:32px}.filters button.on{background:var(--series-1);border-color:var(--series-1);color:#fff}
.tablewrap{overflow-x:auto}
@media(max-width:600px){td:nth-child(5),th:nth-child(5),td:nth-child(6),th:nth-child(6){display:none}}
</style></head><body><div class="viz-root"><div class="wrap">
<h1>UC Studio polish loop</h1>
<div class="muted">Updated ${esc(new Date().toISOString().slice(0, 16).replace('T', ' '))} UTC · ${rounds.length} round${rounds.length === 1 ? '' : 's'}${last?.note ? ` · last: ${esc(last.note)}` : ''}</div>

<div class="tiles">
<div class="tile"><b>${openItems.length}</b><span>open now</span></div>
<div class="tile"><b>${fixedItems.length}</b><span>fixed so far</span></div>
<div class="tile"><b>${regress}</b><span>came back after a fix</span></div>
<div class="tile"><b>${lessonsNow}</b><span>lessons the checks know</span></div>
<div class="tile"><b>${ideas.length}</b><span>feature ideas waiting for you</span></div>
</div>

<div class="box"><h2>Each round</h2>${roundsChart()}</div>
<div class="grid2">
<div class="box"><h2>By kind <span class="muted">(open / fixed)</span></h2>${hbars(byType, 'Open and fixed issues by kind')}<div class="legend"><span><i class="k s1"></i>Open</span><span><i class="k s2"></i>Fixed</span></div></div>
<div class="box"><h2>By screen size <span class="muted">(open / fixed)</span></h2>${hbars(byDevice, 'Open and fixed issues by screen size')}<div class="legend"><span><i class="k s1"></i>Open</span><span><i class="k s2"></i>Fixed</span></div></div>
</div>
<div class="box"><h2>By part of Studio <span class="muted">(open / fixed)</span></h2>${hbars(byArea, 'Open and fixed issues by part of Studio')}<div class="legend"><span><i class="k s1"></i>Open</span><span><i class="k s2"></i>Fixed</span></div></div>

<div class="box"><h2>How a round works</h2><div class="loop">
<span>1 Use Studio on 5 screen sizes</span><i>→</i><span>2 Checks after every step</span><i>→</i><span>3 Catalog</span><i>→</i><span>4 Fix</span><i>→</i><span>5 Verify on every size</span><i>→</i><span>6 Learn: new check or task</span><i>↺</i></div>
<p class="muted">Every fix leaves a lesson behind, so the same mistake fails the next round instead of reaching you.</p></div>

<div class="box"><h2>Catalog</h2>
<div class="filters" role="group" aria-label="Filter">
<button class="on" data-f="all">All ${items.length}</button><button data-f="open">Open ${openItems.length}</button><button data-f="fixed">Fixed ${fixedItems.length}</button><button data-f="idea">Ideas ${ideas.length}</button></div>
<div class="tablewrap"><table><thead><tr><th>ID</th><th>Status</th><th>Kind</th><th>How bad</th><th>Where</th><th>Screens</th><th>What</th><th>Round</th></tr></thead>
<tbody>${[...items].sort(order).map(row).join('')}</tbody></table></div></div>
</div></div>
<script>
document.querySelectorAll('.filters button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('.filters button').forEach(x=>x.classList.toggle('on',x===b));
  const f=b.dataset.f;document.querySelectorAll('tbody tr').forEach(tr=>tr.style.display=f==='all'||tr.classList.contains('st-'+f)?'':'none');
});
</script></body></html>`;
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(`Written ${path.join(out, 'index.html')}`);
