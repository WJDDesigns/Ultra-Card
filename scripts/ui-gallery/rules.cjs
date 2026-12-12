/**
 * UI checker rules. Each rule catches one kind of visual mistake; add a rule
 * whenever a new kind turns up (a screenshot from a phone, a Discord report),
 * so it is caught everywhere from then on.
 *
 * Two kinds of rule:
 *  - CELL rules run in the page on one rendered card and return findings
 *    with a box (relative to the gallery cell) so the report can crop them.
 *  - DESIGN rules run in Node after every card is measured and compare the
 *    cards with each other: they keep modules consistent (titles, spacing,
 *    corners), flagging the ones that drift from what most modules do.
 *
 * Every finding: { rule, text, x, y, w, h }. Keep rules cheap: they run on
 * every card in every theme, light and dark.
 */

/** Short description per rule, shown in the report. */
const RULES = {
  contrast: 'Text too faint against what is actually painted behind it (pixels, not CSS).',
  clip: 'Icon, chip, badge or its glow cut off by a box edge.',
  'corner-clip': 'Text or an icon cut by a rounded corner (first letter of a title, a chip at the edge).',
  'edge-hug': 'Content touching the card edge with no breathing room.',
  concentric: 'Inner box corners not concentric with the box around them (inner radius should be outer radius minus the gap).',
  overlap: 'Two pieces of text drawn on top of each other.',
  'word-split': 'A word split across two lines without a hyphen ("Ceilin / g Fan").',
  wording: 'Raw or broken text: entity ids, undefined/null/NaN, untranslated keys, lone lowercase states.',
  'ghost-surface': 'A see-through box frosted by the theme with nothing painted in it (a pale strip).',
  'title-style': 'Card title styled differently from the other modules (size or weight).',
};

/**
 * In the page. Must be self-contained (it is serialised into the page).
 * Returns { findings, metrics } for the cell at index `i`.
 */
function cellRules(i) {
  const cell = document.querySelectorAll('.cell')[i];
  const card = cell && cell.querySelector('ultra-card');
  if (!card) return { findings: [], metrics: null };
  const cb = cell.getBoundingClientRect();
  const findings = [];
  const add = (rule, text, r) =>
    findings.push({ rule, text, x: r.left - cb.left, y: r.top - cb.top, w: r.width, h: r.height });
  const up = e => e.parentElement || (e.getRootNode() && e.getRootNode().host) || null;
  const SKIP = new Set(['STYLE', 'SCRIPT', 'TITLE', 'TEMPLATE']);
  const SVG_PARTS = new Set(['path', 'g', 'circle', 'line', 'rect', 'polyline', 'polygon', 'stop', 'defs', 'linearGradient', 'radialGradient', 'ellipse', 'mask', 'clipPath', 'use', 'filter']);
  const els = [];
  const texts = [];
  const walk = root => {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = tw.currentNode; n; n = tw.nextNode()) {
      if (n.nodeType === 1) {
        if (n.shadowRoot) walk(n.shadowRoot);
        if (!SKIP.has(n.tagName) && !SVG_PARTS.has(n.tagName)) els.push(n);
      } else if (n.nodeType === 3 && n.textContent.trim() && n.parentElement && !SKIP.has(n.parentElement.tagName)) {
        texts.push(n);
      }
    }
  };
  walk(card.shadowRoot || card);
  const cs = new Map();
  const style = el => { let s = cs.get(el); if (!s) { s = getComputedStyle(el); cs.set(el, s); } return s; };
  const visible = el => {
    for (let e = el; e && e.nodeType === 1; e = up(e)) {
      const s = style(e);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.15) return false;
      if (e === card) break;
    }
    return true;
  };
  const shell = (card.shadowRoot || card).querySelector('.card-container') || card;
  const sb = shell.getBoundingClientRect();

  // ---- clip, corner-clip ----
  const clipAncestor = el => {
    for (let a = up(el); a && a !== document.body; a = up(a)) {
      if (a.nodeType !== 1) continue;
      const s = style(a);
      const o = s.overflowX + s.overflowY;
      if (/auto|scroll/.test(o)) return { a, s, scroller: true };
      if (/hidden|clip/.test(o)) return { a, s, scroller: false };
    }
    return null;
  };
  const cornerCut = (r, ar, rad) => {
    // How far a box corner pokes outside a rounded corner of radius `rad`.
    rad = Math.min(rad, ar.width / 2, ar.height / 2);
    if (rad < 2) return 0;
    let worst = 0;
    const corners = [
      [ar.left + rad, ar.top + rad, r.left, r.top, -1, -1],
      [ar.right - rad, ar.top + rad, r.right, r.top, 1, -1],
      [ar.left + rad, ar.bottom - rad, r.left, r.bottom, -1, 1],
      [ar.right - rad, ar.bottom - rad, r.right, r.bottom, 1, 1],
    ];
    for (const [cx, cy, px, py, sx, sy] of corners) {
      if ((px - cx) * sx <= 0 || (py - cy) * sy <= 0) continue; // not in that corner zone
      worst = Math.max(worst, Math.hypot(px - cx, py - cy) - rad);
    }
    return worst;
  };
  const seen = new Set();
  for (const el of els) {
    const r0 = el.getBoundingClientRect();
    if (r0.width < 6 || r0.height < 6 || r0.width > 160 || r0.height > 160) continue;
    const s = style(el);
    if (s.position === 'fixed' || s.display === 'contents' || !visible(el)) continue;
    const glow = s.boxShadow && s.boxShadow !== 'none' && !/inset/.test(s.boxShadow)
      ? Math.max(0, ...(s.boxShadow.match(/-?[\d.]+px/g) || []).map(v => Math.abs(parseFloat(v)))) * 0.6 : 0;
    const r = { left: r0.left - glow, top: r0.top - glow, right: r0.right + glow, bottom: r0.bottom + glow,
                width: r0.width + 2 * glow, height: r0.height + 2 * glow };
    const c = clipAncestor(el);
    if (!c) continue;
    const { a, s: as, scroller } = c;
    if (scroller && !glow) continue;
    if (as.textOverflow === 'ellipsis') continue;
    const ar = a.getBoundingClientRect();
    if (ar.width < 2 || ar.height < 2) continue;
    const L = ar.left + (parseFloat(as.borderLeftWidth) || 0), T = ar.top + (parseFloat(as.borderTopWidth) || 0);
    const R = ar.right - (parseFloat(as.borderRightWidth) || 0), B = ar.bottom - (parseFloat(as.borderBottomWidth) || 0);
    if (scroller && (r0.left < L || r0.right > R || r0.top < T || r0.bottom > B)) continue;
    const inside = r.right > L + 2 && r.left < R - 2 && r.bottom > T + 2 && r.top < B - 2;
    if (!inside) continue;
    const cut = Math.max(L - r.left, r.right - R, T - r.top, r.bottom - B);
    const key = Math.round(r0.left) + ',' + Math.round(r0.top);
    if (cut >= 1.5 && !seen.has(key)) {
      seen.add(key);
      const cls = typeof el.className === 'string' ? el.className.split(' ')[0] : '';
      add('clip', `${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}${glow ? ' (glow)' : ''} cut by ${Math.round(cut)}px`, r0);
      continue;
    }
    // Pictures and tiles that fill their rounded box are meant to be rounded by it.
    if (['IMG', 'VIDEO', 'CANVAS', 'HA-CAMERA-STREAM'].includes(el.tagName)) continue;
    if (r0.width >= 0.8 * ar.width || r0.height >= 0.8 * ar.height) continue;
    const rad = parseFloat(as.borderTopLeftRadius) || 0;
    const cc = cornerCut(r0, ar, rad);
    if (cc >= 2 && !seen.has(key)) {
      seen.add(key);
      add('corner-clip', `${el.tagName.toLowerCase()} cut by a ${Math.round(rad)}px corner`, r0);
    }
  }

  // ---- text: corner-clip, edge-hug, overlap, wording ----
  const runs = [];
  const RAW_STATE = /^(on|off|unavailable|unknown|open|closed|home|not_home|idle|playing|paused)$/;
  for (const n of texts) {
    const el = n.parentElement;
    if (!visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    let r = range.getBoundingClientRect();
    // What is actually shown: cut to every clipping box, its own included (ellipsis, line clamp, scrollers).
    for (let a = el; a && a !== document.body; a = up(a)) {
      if (a.nodeType !== 1) continue;
      const s = style(a);
      if (!/hidden|clip|auto|scroll/.test(s.overflowX + s.overflowY)) continue;
      const ar = a.getBoundingClientRect();
      const L = Math.max(r.left, ar.left), T = Math.max(r.top, ar.top), R = Math.min(r.right, ar.right), B = Math.min(r.bottom, ar.bottom);
      r = { left: L, top: T, right: R, bottom: B, width: Math.max(0, R - L), height: Math.max(0, B - T) };
    }
    if (r.width < 3 || r.height < 6) continue;
    const t = n.textContent.trim();
    const tt = style(el).textTransform;
    runs.push({ t, r, el });
    // Wording
    if (/^(undefined|null|NaN|\[object Object\])$/.test(t) || /\b(undefined|NaN)\b/.test(t)) add('wording', `broken value: "${t.slice(0, 40)}"`, r);
    else if (/^[a-z_]+\.[a-z0-9_]{3,}$/.test(t) && !/^(www|mdi)\./.test(t)) add('wording', `raw entity id shown: "${t}"`, r);
    else if (/^(editor|card|common|modules?|ui)\.[a-z0-9_.]+$/.test(t)) add('wording', `untranslated key: "${t}"`, r);
    else if (RAW_STATE.test(t) && !/capitalize|uppercase/.test(tt)) add('wording', `raw state "${t}" (show "${t[0].toUpperCase() + t.slice(1).replace('_', ' ')}")`, r);
    // A word broken over two lines with no hyphen.
    if (r.height > parseFloat(style(el).fontSize) * 1.8 && t.length < 80 && !/auto/.test(style(el).hyphens)) {
      const raw = n.textContent;
      const re = /[\p{L}\p{N}]{4,}/gu;
      let m;
      while ((m = re.exec(raw))) {
        const wr = document.createRange();
        wr.setStart(n, m.index); wr.setEnd(n, m.index + m[0].length);
        const lines = new Set([...wr.getClientRects()].filter(q => q.width > 0).map(q => Math.round(q.top)));
        if (lines.size > 1) { add('word-split', `"${m[0]}" split across lines`, r); break; }
      }
    }
    if (/ {2,}/.test(n.textContent.replace(/\n/g, '')) && style(el).whiteSpace.startsWith('pre')) add('wording', 'double space in text', r);
    // Corner clip on text (the "ιiving" / "Αlert" case)
    const c = clipAncestor(el);
    if (c && !c.scroller && c.s.textOverflow !== 'ellipsis') {
      const ar = c.a.getBoundingClientRect();
      const cc = cornerCut(r, ar, parseFloat(c.s.borderTopLeftRadius) || 0);
      if (cc >= 2) add('corner-clip', `text "${t.slice(0, 24)}" cut by a rounded corner`, r);
    }
    // Edge hug: text closer than 4px to the card's own edge.
    const gap = Math.min(r.left - sb.left, sb.right - r.right, r.top - sb.top, sb.bottom - r.bottom);
    if (gap < 4 && gap > -50) add('edge-hug', `text "${t.slice(0, 24)}" ${Math.max(0, Math.round(gap))}px from the card edge`, r);
  }
  for (let a = 0; a < runs.length; a++) {
    for (let b = a + 1; b < runs.length; b++) {
      const p = runs[a].r, q = runs[b].r;
      const ix = Math.min(p.right, q.right) - Math.max(p.left, q.left);
      const iy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (ix > 4 && iy > 4 && ix * iy > 0.3 * Math.min(p.width * p.height, q.width * q.height)) {
        if (runs[a].el.contains(runs[b].el) || runs[b].el.contains(runs[a].el)) continue;
        add('overlap', `"${runs[a].t.slice(0, 16)}" overlaps "${runs[b].t.slice(0, 16)}"`, p);
      }
    }
  }

  // ---- concentric corners, ghost surfaces ----
  const painted = s => (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) > 0);
  for (const el of els) {
    const s = style(el);
    const r = el.getBoundingClientRect();
    if (r.width < 60 || r.height < 30) continue;
    if ((el.getAttribute('style') || '').includes('--uc-design-surface') && !painted(s) && s.backdropFilter && s.backdropFilter !== 'none' && visible(el)) {
      add('ghost-surface', `${typeof el.className === 'string' ? el.className.split(' ')[0] : el.tagName} is frosted but empty`, r);
    }
    const rIn = parseFloat(s.borderTopLeftRadius) || 0;
    if (!painted(s) || rIn < 2 || !visible(el)) continue;
    if (rIn >= Math.min(r.width, r.height) / 2 - 1) continue; // pills and circles have no corner to match
    // Nearest painted, rounded ancestor.
    for (let a = up(el); a && a !== document.body; a = up(a)) {
      if (a.nodeType !== 1) continue;
      const as = style(a);
      if (!painted(as) && a !== shell) continue;
      const rOut = parseFloat(as.borderTopLeftRadius) || 0;
      if (rOut < 4) break;
      const ar = a.getBoundingClientRect();
      const gx = r.left - ar.left, gy = r.top - ar.top;
      if (gx < 0 || gy < 0 || gx > 32 || gy > 32 || Math.abs(gx - gy) > 8) break; // only boxes tucked into the outer corner
      const gap = Math.min(gx, gy);
      const ideal = Math.max(Math.min(6, rOut / 2), rOut - gap);
      if (rIn > ideal + 8 || rIn < ideal - 10) {
        add('concentric', `inner ${Math.round(rIn)}px in outer ${Math.round(rOut)}px with a ${Math.round(gap)}px gap (about ${Math.round(ideal)}px matches)`, r);
      }
      break;
    }
  }

  // ---- metrics for design rules ----
  const big = runs.filter(x => x.r.top - sb.top < 60).sort((p, q) => parseFloat(style(q.el).fontSize) - parseFloat(style(p.el).fontSize))[0];
  const metrics = {
    title: big ? { text: big.t.slice(0, 30), size: Math.round(parseFloat(style(big.el).fontSize)), weight: Number(style(big.el).fontWeight) || 400, x: big.r.left - cb.left, y: big.r.top - cb.top, w: big.r.width, h: big.r.height } : null,
  };
  return { findings: findings.slice(0, 20), metrics };
}

/**
 * In Node, after all cards of one theme+mode: compare cards with each other.
 * `cards` = [{ meta: {module, variant}, metrics }]. Returns findings with the
 * card they belong to (`cardIndex`).
 */
function designRules(cards) {
  const out = [];
  const mode = arr => {
    const c = new Map();
    for (const v of arr) c.set(v, (c.get(v) || 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1])[0];
  };
  const titled = cards.filter(c => c.metrics && c.metrics.title && c.meta.variant.endsWith('default'));
  if (titled.length >= 8) {
    const [size, n] = mode(titled.map(c => c.metrics.title.size));
    if (n >= titled.length * 0.3) {
      for (const c of titled) {
        const t = c.metrics.title;
        // Only text that is plainly a title (short) and clearly off the house size.
        if (t.text.length <= 24 && t.size >= 13 && t.size <= 22 && Math.abs(t.size - size) >= 3) {
          out.push({ cardIndex: c.index, rule: 'title-style', text: `title "${t.text}" is ${t.size}px; most modules use ${size}px`, x: t.x, y: t.y, w: t.w, h: t.h });
        }
      }
    }
  }
  return out;
}

module.exports = { RULES, cellRules, designRules };
