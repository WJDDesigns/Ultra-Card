/* eslint-env browser */
/**
 * Visual scan: the checks. Runs inside the page, after a card is rendered.
 *
 * To teach the scanner something new, add one entry to CHECKS and one "bad" and
 * one "good" example to examples.js. `run.cjs --self-test` then proves that the
 * check catches the bad one and stays quiet on the good one.
 *
 * A check gets `ctx` and calls `ctx.add(element, detail, size?, borderline?)` per finding.
 *   ctx.card    the card box (its rounded corners and padding are the reference)
 *   ctx.all     every visible element, shadow roots included: { el, s, q }
 *   ctx.texts   every visible piece of text: { el, s, q, text, lines }
 */
(() => {
  const px = v => parseFloat(v) || 0;
  const parentOf = e => e.assignedSlot || e.parentElement || e.getRootNode().host || null;
  const isPct = v => /%/.test(v);

  const alpha = c => {
    if (!c || c === 'transparent') return 0;
    const m = /^(?:rgba|hsla)\(.*[,/]\s*([\d.]+)\)$/.exec(c) || /\/\s*([\d.]+)\)$/.exec(c);
    return m ? +m[1] : 1;
  };

  const name = e => {
    const cls = String(e.className?.baseVal ?? e.className ?? '')
      .split(/\s+/)
      .filter(c => c && !/\d{3,}|^h-|-h-|^(active|on|off|selected|is-)/.test(c))
      .slice(0, 2);
    return [e.localName, ...cls].join('.');
  };

  /** How far each side of a shadow reaches past its box. */
  const shadowReach = (shadow, isText) => {
    const o = { l: 0, r: 0, t: 0, b: 0, kind: '' };
    if (!shadow || shadow === 'none') return o;
    for (const part of shadow.split(/,(?![^(]*\))/)) {
      if (/inset/.test(part)) continue;
      const color = /(?:rgba?|hsla?|color|oklab|oklch)\([^)]*\)/.exec(part)?.[0] || '';
      const a = alpha(color);
      const [dx = 0, dy = 0, blur = 0, spread = 0] = (
        part.replace(color, '').match(/-?[\d.]+px/g) || []
      ).map(parseFloat);
      // A drop shadow fading out is not a defect; a glow or a ring is part of the shape.
      if (a < 0.05 || (blur > 0 && a < 0.3)) continue;
      if (isText && (dx || dy || blur <= 6)) continue;
      if (!isText && blur > 0 && (dx || dy)) continue;
      const reach = spread + blur * 0.85;
      o.l = Math.max(o.l, reach - dx);
      o.r = Math.max(o.r, reach + dx);
      o.t = Math.max(o.t, reach - dy);
      o.b = Math.max(o.b, reach + dy);
      o.kind = blur ? 'glow' : 'ring';
    }
    return o;
  };

  const radii = (s, w, h) => {
    const one = k => {
      const v = s[`border${k}Radius`].split(' ')[0];
      return Math.min(isPct(v) ? (px(v) / 100) * Math.min(w, h) : px(v), w / 2, h / 2);
    };
    return {
      tl: one('TopLeft'),
      tr: one('TopRight'),
      br: one('BottomRight'),
      bl: one('BottomLeft'),
    };
  };

  /** Rotation and scale of an element on screen, all ancestors included. */
  const linear = (e, stop) => {
    let m = new DOMMatrix();
    for (let n = e; n && n !== stop; n = parentOf(n)) {
      if (!(n instanceof Element)) break;
      const s = getComputedStyle(n);
      if (s.transform !== 'none') m = new DOMMatrix(s.transform).multiply(m);
      if (s.rotate !== 'none') m = new DOMMatrix(`rotate(${s.rotate})`).multiply(m);
      if (s.scale !== 'none')
        m = new DOMMatrix(`scale(${s.scale.split(' ').join(',')})`).multiply(m);
    }
    return m;
  };

  /** Points along the real outline (rounded, rotated, with its ring or glow). */
  const outline = (e, s, q, reach, stop) => {
    const w0 = e.offsetWidth || q.width;
    const h0 = e.offsetHeight || q.height;
    const m = e.offsetWidth ? linear(e, stop) : new DOMMatrix();
    const R = radii(s, w0, h0);
    const L = -w0 / 2 - reach.l;
    const T = -h0 / 2 - reach.t;
    const Rr = w0 / 2 + reach.r;
    const B = h0 / 2 + reach.b;
    const grow = Math.max(reach.l, reach.r, reach.t, reach.b, 0);
    const pts = [];
    const corner = (cx, cy, r, a0) => {
      for (let i = 0; i <= 6; i++) {
        const a = a0 + (i / 6) * (Math.PI / 2);
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
    };
    const g = r => (r > 0 ? r + grow : 0);
    corner(Rr - g(R.br), B - g(R.br), g(R.br), 0);
    corner(L + g(R.bl), B - g(R.bl), g(R.bl), Math.PI / 2);
    corner(L + g(R.tl), T + g(R.tl), g(R.tl), Math.PI);
    corner(Rr - g(R.tr), T + g(R.tr), g(R.tr), 1.5 * Math.PI);
    const cx = q.left + q.width / 2;
    const cy = q.top + q.height / 2;
    return pts.map(([x, y]) => [cx + m.a * x + m.c * y, cy + m.b * x + m.d * y]);
  };

  /** How deep a point lies outside a clipping box with rounded corners. */
  const outside = (x, y, clip) => {
    const { q, R, cx, cy } = clip;
    let d = 0;
    let side = '';
    const take = (v, n) => {
      if (v > d) {
        d = v;
        side = n;
      }
    };
    if (cx) {
      take(q.left - x, 'left');
      take(x - q.right, 'right');
    }
    if (cy) {
      take(q.top - y, 'top');
      take(y - q.bottom, 'bottom');
    }
    if (cx && cy) {
      const at = [
        [R.tl, q.left + R.tl, q.top + R.tl, -1, -1, 'top left corner'],
        [R.tr, q.right - R.tr, q.top + R.tr, 1, -1, 'top right corner'],
        [R.br, q.right - R.br, q.bottom - R.br, 1, 1, 'bottom right corner'],
        [R.bl, q.left + R.bl, q.bottom - R.bl, -1, 1, 'bottom left corner'],
      ];
      for (const [r, ox, oy, sx, sy, n] of at) {
        if (r > 1 && (x - ox) * sx > 0 && (y - oy) * sy > 0)
          take(Math.hypot(x - ox, y - oy) - r, n);
      }
    }
    return [d, side];
  };

  /** Boxes that cut off what sticks out of them, nearest first. */
  const clippers = (e, stop, self) => {
    const out = [];
    for (let a = e; a && a !== stop; a = parentOf(a)) {
      if (!(a instanceof Element)) break;
      const s = getComputedStyle(a);
      const hidden = v => v !== 'visible';
      if ((self || a !== e) && (hidden(s.overflowX) || hidden(s.overflowY))) {
        // Content you can scroll to is not cut off.
        const scroll =
          (/auto|scroll/.test(s.overflowX) && a.scrollWidth > a.clientWidth + 1) ||
          (/auto|scroll/.test(s.overflowY) && a.scrollHeight > a.clientHeight + 1);
        if (scroll) break;
        const q = a.getBoundingClientRect();
        const bw = { l: px(s.borderLeftWidth), t: px(s.borderTopWidth) };
        const R = radii(s, q.width, q.height);
        for (const k in R) R[k] = Math.max(0, R[k] - bw.l);
        out.push({
          a,
          q: {
            left: q.left + bw.l,
            right: q.right - bw.l,
            top: q.top + bw.t,
            bottom: q.bottom - bw.t,
          },
          R,
          cx: hidden(s.overflowX),
          cy: hidden(s.overflowY),
        });
      }
      if (s.position === 'fixed') break;
    }
    return out;
  };

  const worstCut = (points, clips) => {
    let best = { d: 0 };
    for (const c of clips) {
      for (const [x, y] of points) {
        const [d, side] = outside(x, y, c);
        if (d > best.d) best = { d, side, by: c.a };
      }
    }
    return best;
  };

  const paints = s =>
    alpha(s.backgroundColor) > 0.06 ||
    (s.backgroundImage !== 'none' && !/^url/.test(s.backgroundImage)) ||
    (px(s.borderTopWidth) > 0 &&
      px(s.borderLeftWidth) > 0 &&
      s.borderTopStyle !== 'none' &&
      alpha(s.borderTopColor) > 0.1);

  // Effects that are meant to run past their box.
  const DECOR =
    /(^|[.\-_])(glow|shine|ripple|sheen|blobs?|waves?|particles?|stars?|aurora|orbs?|fx|overlay|bg|background|fill|track|progress|clouds?|rain|snow|scene|marquee|ticker)($|[.\-_])/i;

  const fixed1 = n => +n.toFixed(1);
  const quote = t => `"${t.replace(/\s+/g, ' ').trim().slice(0, 28)}"`;

  /** True when the middle of r is cut away by a scrolling or clipping parent (a slide not shown, say). */
  const clippedAway = (el, r) => {
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    for (let n = el.parentNode; n; n = n instanceof ShadowRoot ? n.host : n.parentNode) {
      if (n.nodeType !== 1) continue;
      const s = getComputedStyle(n);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const q = n.getBoundingClientRect();
      if (x < q.left || x > q.right || y < q.top || y > q.bottom) return true;
    }
    return false;
  };

  /**
   * The colour a CSS filter chain turns rgb (0-255) into. Text colours come from computed
   * styles, before any filter on a parent; the backdrop picture is after it.
   */
  const filtered = (rgb, chain) => {
    let v = rgb.map(x => x / 255);
    const mat = m => (v = [0, 1, 2].map(i => m[i * 3] * v[0] + m[i * 3 + 1] * v[1] + m[i * 3 + 2] * v[2]));
    for (const [, fn, arg] of chain.matchAll(/([a-z-]+)\(([^)]*)\)/g)) {
      const n = parseFloat(arg) / (/%/.test(arg) ? 100 : 1);
      const a = 1 - Math.min(1, n);
      if (fn === 'grayscale') mat([0.2126 + 0.7874 * a, 0.7152 - 0.7152 * a, 0.0722 - 0.0722 * a, 0.2126 - 0.2126 * a, 0.7152 + 0.2848 * a, 0.0722 - 0.0722 * a, 0.2126 - 0.2126 * a, 0.7152 - 0.7152 * a, 0.0722 + 0.9278 * a]);
      else if (fn === 'sepia') mat([0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a, 0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a, 0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a]);
      else if (fn === 'saturate') mat([0.213 + 0.787 * n, 0.715 - 0.715 * n, 0.072 - 0.072 * n, 0.213 - 0.213 * n, 0.715 + 0.285 * n, 0.072 - 0.072 * n, 0.213 - 0.213 * n, 0.715 - 0.715 * n, 0.072 + 0.928 * n]);
      else if (fn === 'hue-rotate') {
        const r = parseFloat(arg) * (/turn/.test(arg) ? 2 * Math.PI : /rad/.test(arg) ? 1 : Math.PI / 180);
        const [c, z] = [Math.cos(r), Math.sin(r)];
        mat([0.213 + c * 0.787 - z * 0.213, 0.715 - c * 0.715 - z * 0.715, 0.072 - c * 0.072 + z * 0.928, 0.213 - c * 0.213 + z * 0.143, 0.715 + c * 0.285 + z * 0.14, 0.072 - c * 0.072 - z * 0.283, 0.213 - c * 0.213 - z * 0.787, 0.715 - c * 0.715 + z * 0.715, 0.072 + c * 0.928 + z * 0.072]);
      } else if (fn === 'brightness') v = v.map(x => x * n);
      else if (fn === 'contrast') v = v.map(x => (x - 0.5) * n + 0.5);
      else if (fn === 'invert') v = v.map(x => x + (1 - 2 * x) * Math.min(1, n));
      v = v.map(x => Math.max(0, Math.min(1, x)));
    }
    return v.map(x => x * 255);
  };
  /** Every colour filter on el and its parents, nearest first. */
  const filtersOver = el => {
    const out = [];
    for (let n = el; n; n = n instanceof ShadowRoot ? n.host : n.parentNode) {
      if (n.nodeType !== 1) continue;
      const f = getComputedStyle(n).filter;
      if (f && f !== 'none') out.push(f);
    }
    return out;
  };

  /** Contrast of each text against the pixels really behind it (the card shot without text). */
  const contrasts = ctx => {
    if (!ctx.backdrop) return [];
    if (ctx._contrasts) return ctx._contrasts;
    const out = [];
    const lum = k => {
      const [x, y, z] = k.map(v => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    for (const t of ctx.texts) {
      // SVG text is painted by fill, not color.
      const svg = t.el instanceof SVGElement;
      const c = /^rgba?\(([^)]+)\)/.exec(svg ? t.s.fill : t.s.webkitTextFillColor || t.s.color);
      // Switched-off controls are faint on purpose; lone punctuation is decoration.
      if (!/[\p{L}\p{N}]/u.test(t.text) || t.el.closest(':disabled, [aria-disabled="true"]')) continue;
      if (!c || t.s.backgroundClip === 'text' || t.s.webkitBackgroundClip === 'text') continue;
      const [r, g, b, a = 1] = c[1].split(/[ ,/]+/).map(Number);
      const o = a * t.opacity * (svg ? +t.s.fillOpacity : 1);
      if (o < 0.05) continue;
      if (clippedAway(t.el, t.rects[0])) continue;
      let bg = ctx.backdrop(t.rects[0]);
      if (!bg) continue;
      // A solid halo (text-shadow) is what the text is read against, at least in part.
      // Only a blurred glow around the letters counts: a 1px emboss line doesn't.
      const halo = /rgba?\(([^)]+)\)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/.exec(t.s.textShadow || '');
      if (halo && +halo[4] >= 2 && Math.abs(+halo[2]) <= 1 && Math.abs(+halo[3]) <= 2) {
        const [hr, hg, hb, ha = 1] = halo[1].split(/[ ,/]+/).map(Number);
        // A glow in the text's own colour is decoration, not a halo.
        const [l1, l2] = [lum([hr, hg, hb]), lum([r, g, b])].sort((m, n) => n - m);
        const w = ha >= 0.5 && (l1 + 0.05) / (l2 + 0.05) >= 3 ? Math.min(0.7, ha * 0.7) : 0;
        bg = bg.map((v, i) => v * (1 - w) + [hr, hg, hb][i] * w);
      }
      const ink = filtersOver(t.el).reduce(filtered, [r, g, b]);
      const mix = ink.map((v, i) => v * o + bg[i] * (1 - o));
      const [hi, lo] = [lum(mix), lum(bg)].sort((m, n) => n - m);
      const big = px(t.s.fontSize) >= 24 || (px(t.s.fontSize) >= 18.5 && +t.s.fontWeight >= 700);
      const hex = k => '#' + k.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
      out.push({ el: t.el, text: t.text, ratio: (hi + 0.05) / (lo + 0.05), big, pair: `${hex(mix)} on ${hex(bg)}` });
    }
    ctx._contrasts = out;
    return out;
  };

  const CHECKS = [
    {
      id: 'cut-off-shape',
      title: 'Shape, ring or glow cut off',
      level: 'high',
      run(ctx) {
        for (const { el, s, q } of ctx.all) {
          if (q.width < 12 || q.height < 12 || q.width > ctx.card.q.width * 0.97) continue;
          // Photos and video are cropped to fit on purpose.
          if (
            s.filter.includes('blur') ||
            DECOR.test(name(el)) ||
            /^(img|video|canvas|ha-camera-stream|ha-hls-player)$/.test(el.localName)
          )
            continue;
          const reach = shadowReach(s.boxShadow);
          const icon = el.localName === 'ha-icon';
          const R = radii(s, q.width, q.height);
          const round = Math.max(R.tl, R.tr, R.bl, R.br) >= 4;
          if (!icon && !(round && (paints(s) || reach.kind))) continue;
          const clips = clippers(el, ctx.stage);
          if (!clips.length) continue;
          // A drawn icon leaves a margin and rarely fills the corners of its box.
          const inset = q.width * 0.1;
          const shape = icon
            ? [0, 45, 90, 135, 180, 225, 270, 315].map(a => [
                q.left +
                  q.width / 2 +
                  Math.cos((a * Math.PI) / 180) * (q.width / 2 - inset) * (a % 90 ? 1.15 : 1),
                q.top +
                  q.height / 2 +
                  Math.sin((a * Math.PI) / 180) * (q.height / 2 - inset) * (a % 90 ? 1.15 : 1),
              ])
            : outline(el, s, q, reach, ctx.stage);
          const cut = worstCut(shape, clips);
          // Fully or mostly hidden means it is meant to be (a closed panel, a slide).
          if (
            cut.d < (reach.kind === 'glow' ? 1.5 : 0.8) ||
            cut.d > Math.min(q.width, q.height) * 0.6
          )
            continue;
          ctx.add(
            el,
            `${reach.kind || (icon ? 'icon' : 'shape')} cut ${fixed1(cut.d)}px at the ${cut.side} by ${name(cut.by)}`,
            cut.d
          );
        }
      },
    },
    {
      id: 'cut-off-text',
      title: 'Text cut off',
      level: 'high',
      run(ctx) {
        for (const t of ctx.texts) {
          const clips = clippers(t.el, ctx.stage);
          const own = getComputedStyle(t.el);
          if (own.overflowX !== 'visible') {
            const q = t.el.getBoundingClientRect();
            clips.unshift({
              a: t.el,
              q,
              R: radii(own, q.width, q.height),
              cx: own.textOverflow !== 'ellipsis',
              cy: own.overflowY !== 'visible',
            });
          }
          if (!clips.length || DECOR.test(name(t.el))) continue;
          const glow = shadowReach(t.s.textShadow, true);
          for (const r of t.rects) {
            // Letters fill roughly the middle 64% of a line box.
            const pad = r.height * 0.18;
            const pts = [
              [r.left - glow.l, r.top + pad - glow.t],
              [r.right + glow.r, r.top + pad - glow.t],
              [r.left - glow.l, r.bottom - pad + glow.b],
              [r.right + glow.r, r.bottom - pad + glow.b],
            ];
            const visible = clips.every(
              c =>
                r.left < c.q.right - 2 &&
                r.right > c.q.left + 2 &&
                r.top < c.q.bottom - 2 &&
                r.bottom > c.q.top + 2
            );
            if (!visible) continue;
            const ell = clips.some(c => getComputedStyle(c.a).textOverflow === 'ellipsis');
            const cut = worstCut(pts, clips);
            if (
              cut.d < (glow.kind ? 3 : 1.5) ||
              /ticker|marquee/.test(cut.by.className) ||
              (ell && /left|right/.test(cut.side) && !/corner/.test(cut.side))
            )
              continue;
            ctx.add(
              t.el,
              `${quote(t.text)} ${glow.kind ? 'glow ' : ''}cut ${fixed1(cut.d)}px at the ${cut.side} by ${name(cut.by)}`,
              cut.d
            );
            break;
          }
        }
      },
    },
    {
      // Battery Fleet in Gummy (Wayne, Dec 13 2026): sparklines ran past the
      // card's right edge because the row's fixed columns no longer fitted.
      id: 'past-card-edge',
      title: 'Content hangs off the card',
      level: 'high',
      run(ctx) {
        const card = ctx.card;
        if (card.s.overflowX !== 'visible') return;
        const cq = card.q;
        for (const { el, s, q } of ctx.all) {
          if (el === card.el || (q.width < 4 && q.height < 4)) continue;
          if (DECOR.test(name(el)) || s.filter.includes('blur')) continue;
          // An <svg> box is often bigger than its drawing; its shapes are checked instead.
          // Text on a path reports a loose box.
          if (/^(svg|text|textPath|tspan)$/.test(el.localName)) continue;
          const drawn =
            /^(img|ha-icon|ha-state-icon|canvas|video|path|polyline|polygon|line|rect|circle|ellipse|use|image)$/.test(
              el.localName
            ) ||
            paints(s) ||
            [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
          if (!drawn) continue;
          // Dropdowns, popups and tooltips float above the page on purpose.
          let floating = false;
          for (let a = el; a && a !== card.el; a = parentOf(a)) {
            if (!(a instanceof Element)) break;
            const as = getComputedStyle(a);
            // Fixed or raised layers (popups, overlays) float over the page on
            // purpose, and a scrolling row keeps its overflow within reach.
            const raised = as.position === 'absolute' && parseInt(as.zIndex, 10) > 0;
            const scrolls =
              a !== el && (/auto|scroll/.test(as.overflowX) || /auto|scroll/.test(as.overflowY));
            if (as.position === 'fixed' || raised || scrolls) {
              floating = true;
              break;
            }
          }
          if (floating) continue;
          // What is left once the boxes between it and the card have clipped it.
          const v = { left: q.left, right: q.right, top: q.top, bottom: q.bottom };
          for (const c of clippers(el, card.el)) {
            if (c.cx) {
              v.left = Math.max(v.left, c.q.left);
              v.right = Math.min(v.right, c.q.right);
            }
            if (c.cy) {
              v.top = Math.max(v.top, c.q.top);
              v.bottom = Math.min(v.bottom, c.q.bottom);
            }
          }
          if (v.right - v.left < 2 || v.bottom - v.top < 2) continue;
          const sides = [
            [cq.left - v.left, 'left'],
            [v.right - cq.right, 'right'],
            [cq.top - v.top, 'top'],
            [v.bottom - cq.bottom, 'bottom'],
          ].sort((a, b) => b[0] - a[0]);
          const [over, side] = sides[0];
          if (over > 2)
            ctx.add(el, `runs ${Math.round(over)}px past the card's ${side} edge`, over);
        }
      },
    },
    {
      id: 'corner-mismatch',
      title: "Inner corners don't follow the card's corners",
      level: 'medium',
      run(ctx) {
        const { q: C, s: cs } = ctx.card;
        const R = radii(cs, C.width, C.height).tl;
        if (R < 4) return;
        let n = 0;
        for (const { el, s, q } of ctx.all) {
          if (n >= 2 || el === ctx.card.el) continue;
          if (q.width < C.width * 0.75 || q.height < 24) continue;
          if (!(paints(s) || /^(img|video|canvas)$/.test(el.localName))) continue;
          if (DECOR.test(name(el))) continue;
          const gx = q.left - C.left;
          const gTop = q.top - C.top;
          const gBottom = C.bottom - q.bottom;
          const gy = Math.min(gTop, gBottom);
          if (gx < 1 || gx > R || gy < 1 || gy > R) continue;
          const own = radii(s, q.width, q.height);
          let got = gTop <= gBottom ? own.tl : own.bl;
          // An image inside a rounded box shows that box's corners.
          for (const c of clippers(el, ctx.card.el)) {
            if (Math.abs(c.q.left - q.left) < 2) got = Math.max(got, c.R.tl);
          }
          const full = Math.min(q.width, q.height) / 2;
          if (got >= full - 1) continue;
          n++;
          const want = Math.min(full, Math.max(R - Math.min(gx, gy), R / 2));
          if (Math.abs(got - want) > 4) {
            ctx.add(
              el,
              `${fixed1(got)}px corners, about ${Math.round(want)}px would match the card (${R}px, gap ${Math.round(Math.min(gx, gy))}px)`,
              Math.abs(got - want)
            );
          }
        }
      },
    },
    {
      id: 'square-box',
      title: 'Square box inside a rounded card',
      level: 'medium',
      run(ctx) {
        const { q: C, s: cs } = ctx.card;
        if (radii(cs, C.width, C.height).tl < 8) return;
        const round = r => Math.max(r.tl, r.tr, r.br, r.bl) >= 2;
        for (const { el, s, q } of ctx.all) {
          if (el === ctx.card.el || q.width < 40 || q.height < 18 || q.width > C.width + 1)
            continue;
          if (round(radii(s, q.width, q.height))) continue;
          // Glass panes show as a box through their blur and rim light alone.
          const glass =
            (s.backdropFilter || s.webkitBackdropFilter || 'none') !== 'none' ||
            /inset/.test(s.boxShadow);
          if (!paints(s) && !glass) continue;
          // A line under a tab or a rule is not a box.
          if (
            !glass &&
            alpha(s.backgroundColor) <= 0.06 &&
            s.backgroundImage === 'none' &&
            px(s.borderTopWidth) === 0
          )
            continue;
          if (
            /^(img|video|canvas|svg|input|textarea|select|iframe|ha-camera-stream|ha-hls-player|ha-map)$/.test(
              el.localName
            )
          )
            continue;
          if (DECOR.test(name(el))) continue;
          // Background painted through the letters (dot-matrix text) is not a box.
          if (
            (s.backgroundClip || s.webkitBackgroundClip) === 'text' &&
            alpha(s.backgroundColor) <= 0.06
          )
            continue;
          // Styles that are square on purpose say so.
          if (
            /square|sharp|no-radius/i.test(name(el)) ||
            el.closest('[data-uc-square], [data-uc-shape="square"]')
          )
            continue;
          // A slice of a rounded shape (a segment, a full-width header) takes that shape's corners.
          let part = false;
          for (let a = parentOf(el); a; a = parentOf(a)) {
            if (!(a instanceof Element)) continue;
            const as = getComputedStyle(a);
            const aq = a.getBoundingClientRect();
            if (
              round(radii(as, aq.width, aq.height)) &&
              (paints(as) || as.overflowX !== 'visible' || a === ctx.card.el)
            ) {
              // Reaching past the edge of a box that clips counts too (a spinning layer inside a ring).
              const clip = as.overflowX !== 'visible';
              const touch = [
                q.left - aq.left,
                aq.right - q.right,
                q.top - aq.top,
                aq.bottom - q.bottom,
              ].filter(d => Math.abs(d) < 3 || (clip && d < 0)).length;
              if (touch >= 2) part = true;
              break;
            }
            if (a === ctx.card.el) break;
          }
          if (part) continue;
          ctx.add(
            el,
            `square corners on a ${Math.round(q.width)} x ${Math.round(q.height)}px box; the card has ${Math.round(radii(cs, C.width, C.height).tl)}px corners`,
            q.width * q.height > 4000 ? 2 : 1
          );
        }
      },
    },
    {
      id: 'missing-track',
      title: 'Slider track missing',
      level: 'high',
      run(ctx) {
        const trackRules = new Map();
        const pseudoTrack = el => {
          const root = el.getRootNode();
          if (!trackRules.has(root)) {
            const sel = [];
            const sheets = [...(root.adoptedStyleSheets || []), ...(root.styleSheets || [])];
            const visit = rules => {
              for (const r of rules) {
                if (r.cssRules && !r.selectorText) visit(r.cssRules);
                else if (
                  r.selectorText &&
                  /slider-runnable-track/.test(r.selectorText) &&
                  r.style &&
                  (r.style.background || r.style.backgroundColor || r.style.backgroundImage)
                ) {
                  for (const one of r.selectorText.split(','))
                    if (/slider-runnable-track/.test(one))
                      sel.push(
                        one.replace(/::?-webkit-slider-runnable-track.*$/, '').trim() || '*'
                      );
                }
              }
            };
            for (const sh of sheets) {
              try {
                visit(sh.cssRules);
              } catch (e) {}
            }
            trackRules.set(root, sel);
          }
          return trackRules.get(root).some(x => {
            try {
              return el.matches(x);
            } catch (e) {
              return false;
            }
          });
        };
        for (const { el, s, q } of ctx.all) {
          if (el.localName !== 'input' || el.type !== 'range' || q.width < 30) continue;
          if (s.appearance !== 'none' && s.webkitAppearance !== 'none') continue;
          if (paints(s) || pseudoTrack(el)) continue;
          // A track drawn by a box behind or around the input.
          const mid = q.top + q.height / 2;
          const drawn = ctx.all.some(
            o =>
              o.el !== el &&
              paints(o.s) &&
              o.q.height <= Math.max(q.height * 3, 40) &&
              o.q.top <= mid &&
              o.q.bottom >= mid &&
              Math.min(o.q.right, q.right) - Math.max(o.q.left, q.left) >= q.width * 0.6
          );
          if (!drawn)
            ctx.add(el, `a ${Math.round(q.width)}px slider shows only its knob: no track is drawn`);
        }
      },
    },
    {
      id: 'ghost-box',
      title: 'Invisible box showing a blurred strip',
      level: 'high',
      run(ctx) {
        for (const { el, s, q } of ctx.all) {
          const f = s.backdropFilter || s.webkitBackdropFilter;
          if (!f || f === 'none' || el === ctx.card.el || q.width < 20 || q.height < 12) continue;
          if (
            paints(s) ||
            alpha(s.backgroundColor) > 0 ||
            s.backgroundImage !== 'none' ||
            s.boxShadow !== 'none'
          )
            continue;
          ctx.add(
            el,
            `no background of its own, but still blurs a ${Math.round(q.width)} x ${Math.round(q.height)}px area`
          );
        }
      },
    },
    {
      id: 'uneven-gaps',
      title: 'Uneven gaps in a row or list',
      level: 'medium',
      run(ctx) {
        const seen = new Set();
        for (const { el } of ctx.all) {
          const p = el.parentElement;
          if (!p || seen.has(p) || p.children.length < 3) continue;
          seen.add(p);
          const kids = [...p.children].filter(
            k => k.localName === el.localName && name(k) === name(el)
          );
          if (
            kids.length < 3 ||
            kids.length !== [...p.children].filter(k => k.localName !== 'style').length
          )
            continue;
          const ps = getComputedStyle(p);
          if (
            /absolute|fixed/.test(getComputedStyle(kids[0]).position) ||
            /space/.test(ps.justifyContent)
          )
            continue;
          if (!kids.every(k => paints(getComputedStyle(k)))) continue;
          const qs = kids.map(k => k.getBoundingClientRect());
          const col = qs.every(r => Math.abs(r.left - qs[0].left) < 1);
          const row = qs.every(r => Math.abs(r.top - qs[0].top) < 1);
          if (!col && !row) continue;
          const gaps = qs
            .slice(1)
            .map((r, i) => (col ? r.top - qs[i].bottom : r.left - qs[i].right));
          const spread = Math.max(...gaps) - Math.min(...gaps);
          if (spread > 3)
            ctx.add(
              kids[0],
              `gaps between ${kids.length} items run from ${fixed1(Math.min(...gaps))} to ${fixed1(Math.max(...gaps))}px`,
              spread
            );
        }
      },
    },
    {
      id: 'lopsided-space',
      title: 'Card content sits off centre',
      level: 'medium',
      run(ctx) {
        const { q: C } = ctx.card;
        const b = { l: 1e9, r: -1e9, t: 1e9, b: -1e9 };
        const grow = r => {
          b.l = Math.min(b.l, r.left);
          b.r = Math.max(b.r, r.right);
          b.t = Math.min(b.t, r.top);
          b.b = Math.max(b.b, r.bottom);
        };
        for (const t of ctx.texts) t.rects.forEach(grow);
        for (const { el, s, q } of ctx.all) {
          if (el === ctx.card.el || q.width < 3 || q.height < 3) continue;
          if (
            /^(img|svg|canvas|video|input|ha-icon)$/.test(el.localName) ||
            (paints(s) && q.width < C.width - 2)
          )
            grow(q);
        }
        if (b.r < b.l) return;
        const top = b.t - C.top;
        const bottom = C.bottom - b.b;
        if (top < 0 || bottom < 0) return;
        if (Math.abs(top - bottom) > 14 && Math.max(top, bottom) > 2 * Math.min(top, bottom)) {
          ctx.add(
            ctx.card.el,
            `${Math.round(top)}px empty above the content, ${Math.round(bottom)}px below`,
            Math.abs(top - bottom)
          );
        }
      },
    },
    {
      id: 'off-centre-button',
      title: 'Button, or the word on it, sits off centre',
      level: 'medium',
      run(ctx) {
        const { q: C } = ctx.card;
        for (const t of ctx.texts) {
          if (t.rects.length !== 1) continue;
          let b = t.el;
          for (
            let i = 0;
            b &&
            i < 4 &&
            !(/^(button|ha-button)$/.test(b.localName) || b.getAttribute?.('role') === 'button');
            i++
          )
            b = parentOf(b);
          if (
            !b?.getAttribute ||
            !(/^(button|ha-button)$/.test(b.localName) || b.getAttribute('role') === 'button')
          )
            continue;
          // Only plain word buttons: an icon or a status dot beside the word shifts it on purpose.
          if (
            b.textContent.trim() !== t.text.trim() ||
            [...b.querySelectorAll('*')].some(
              c => !c.textContent.trim() && c.getBoundingClientRect().width > 0
            ) ||
            !paints(getComputedStyle(b))
          )
            continue;
          const q = b.getBoundingClientRect();
          const left = t.rects[0].left - q.left;
          const right = q.right - t.rects[0].right;
          if (Math.abs(left - right) > 12 && Math.max(left, right) > 1.5 * Math.min(left, right)) {
            ctx.add(
              b,
              `${quote(t.text)} is ${Math.round(left)}px from the left and ${Math.round(right)}px from the right`,
              Math.abs(left - right)
            );
          } else if (q.width > C.width * 0.7) {
            const l = q.left - C.left;
            const r = C.right - q.right;
            if (Math.abs(l - r) > 8)
              ctx.add(
                b,
                `${quote(t.text)} button is ${Math.round(l)}px from the left edge and ${Math.round(r)}px from the right`,
                Math.abs(l - r)
              );
          }
        }
      },
    },
    {
      id: 'mixed-alignment',
      title: 'Wrapped text aligned differently from its neighbours',
      level: 'medium',
      run(ctx) {
        for (const t of ctx.texts) {
          if (t.rects.length < 2 || !/center/.test(t.s.textAlign)) continue;
          const box = t.el.getBoundingClientRect();
          const sib = ctx.texts.find(
            o => o.el !== t.el && o.el.parentElement === t.el.parentElement && o.rects.length === 1
          );
          if (!sib) continue;
          const all = document.createRange();
          all.selectNodeContents(sib.el);
          const r = all.getBoundingClientRect();
          const centred = Math.abs((r.left + r.right) / 2 - (box.left + box.right) / 2) < 4;
          if (!centred && Math.abs(r.left - box.left) < 2) {
            ctx.add(t.el, `${quote(t.text)} wraps centred while ${quote(sib.text)} is on the left`);
          }
        }
      },
    },
    {
      id: 'text-overlap',
      title: 'Text on top of other text',
      level: 'high',
      run(ctx) {
        const flips = e => {
          for (let a = e; a && a !== ctx.stage; a = parentOf(a)) {
            if (a instanceof Element && getComputedStyle(a).backfaceVisibility === 'hidden')
              return true;
          }
          return false;
        };
        const R = ctx.texts.filter(t => !flips(t.el)).flatMap(t => t.rects.map(r => ({ t, r })));
        for (let i = 0; i < R.length; i++) {
          for (let j = i + 1; j < R.length; j++) {
            const a = R[i];
            const b = R[j];
            if (a.t.el === b.t.el || a.t.text === b.t.text) continue;
            const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
            const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
            const small = Math.min(a.r.height, b.r.height);
            if (w < 4 || h < small * 0.45) continue;
            // Lines hidden by a clipping box are not on screen.
            const mid = [
              (Math.max(a.r.left, b.r.left) + Math.min(a.r.right, b.r.right)) / 2,
              (Math.max(a.r.top, b.r.top) + Math.min(a.r.bottom, b.r.bottom)) / 2,
            ];
            const painted = [a, b].every(x =>
              clippers(x.t.el, ctx.stage, true).every(c => outside(mid[0], mid[1], c)[0] < 1)
            );
            if (!painted) continue;
            ctx.add(a.t.el, `${quote(a.t.text)} overlaps ${quote(b.t.text)}`, h);
          }
        }
      },
    },
    {
      id: 'text-shortened',
      title: 'Text shortened with "..."',
      level: 'low',
      run(ctx) {
        for (const t of ctx.texts) {
          const e = t.el;
          if (t.s.textOverflow !== 'ellipsis' || t.s.overflowX === 'visible') continue;
          if (e.scrollWidth > e.clientWidth + 1)
            ctx.add(
              e,
              `${quote(t.text)} needs ${e.scrollWidth}px, has ${e.clientWidth}px`,
              e.scrollWidth - e.clientWidth
            );
        }
      },
    },
    {
      id: 'wording',
      title: 'Raw or broken wording',
      level: 'high',
      run(ctx) {
        for (const t of ctx.texts) {
          // Browsers collapse double spaces, so collapse them here too.
          const why = window.UCScanWording(t.text.replace(/\s+/g, ' '), t.s.fontFamily);
          if (why) ctx.add(t.el, `${quote(t.text)}: ${why}`);
        }
      },
    },
    {
      id: 'stray-font',
      title: "Control not using the card's font",
      level: 'medium',
      run(ctx) {
        const first = f => f.split(',')[0].replace(/["']/g, '').trim();
        const card = first(ctx.card.s.fontFamily);
        for (const t of ctx.texts) {
          // Browsers give buttons and fields their own font unless told to inherit.
          const own = first(t.s.fontFamily);
          if (
            own !== card &&
            /^(Arial|system-ui|-webkit-small-control)$/.test(own) &&
            t.el.closest('button, input, select, textarea')
          ) {
            ctx.add(t.el, `${quote(t.text)} is in ${own}, the card uses ${card}`);
          }
        }
      },
    },
    {
      id: 'tiny-text',
      title: 'Text too small to read',
      level: 'medium',
      run(ctx) {
        for (const t of ctx.texts) {
          const size = px(t.s.fontSize);
          if (size < 9.5 && !t.el.closest('svg') && /\p{L}{2}/u.test(t.text))
            ctx.add(t.el, `${quote(t.text)} is ${fixed1(size)}px`, 10 - size);
        }
      },
    },
    {
      id: 'missing-icon',
      title: 'Missing icon or picture',
      level: 'high',
      run(ctx) {
        for (const { el } of ctx.all) {
          if (el.localName === 'ha-icon') {
            const icon = el.getAttribute('icon') || '';
            if (/^mdi:/.test(icon) && window.UCScanIcons && !window.UCScanIcons[icon.slice(4)])
              ctx.add(el, `no such icon: ${icon}`);
          }
          if (
            el.localName === 'img' &&
            el.complete &&
            !el.naturalWidth &&
            !/^https?:/.test(el.getAttribute('src') || '')
          )
            ctx.add(el, 'picture did not load');
        }
      },
    },
    {
      // Needs a picture of the card without its text: run.cjs supplies it.
      id: 'unreadable',
      title: 'Text nearly invisible against what is behind it',
      level: 'high',
      // Under 2:1 nobody can read it, whatever the demo values: this one fails a run.
      run(ctx) {
        for (const t of contrasts(ctx)) {
          if (t.ratio < 2) ctx.add(t.el, `${quote(t.text)} has contrast ${t.ratio.toFixed(1)}:1 (${t.pair})`, 3 - t.ratio, t.ratio > 1.85);
        }
      },
    },
    {
      id: 'hard-to-read',
      title: 'Text too faint against what is behind it',
      level: 'medium',
      // Demo values move between runs, so this one informs but never fails a run.
      advisory: true,
      run(ctx) {
        for (const t of contrasts(ctx)) {
          const floor = t.big ? 1.8 : 2.4;
          if (t.ratio >= 2 && t.ratio < floor) ctx.add(t.el, `${quote(t.text)} has contrast ${t.ratio.toFixed(1)}:1`, 3 - t.ratio, t.ratio > floor - 0.3);
        }
      },
    },
  ];

  /** Wording rules, shared with the translation file check in run.cjs. */
  const wording = (text, font = '') => {
    const t = text.trim();
    if (!t || /mono/i.test(font)) return '';
    if (/\b(undefined|NaN)\b|\[object |^null$|\bInvalid Date\b/.test(t))
      return 'a programming value is showing';
    if (
      !/^www\.|\.(com|net|org|io|local)$/.test(t) &&
      /^[a-z]+(_[a-z]+)*(\.[a-z0-9]+(_[a-z0-9]+)*){2,}$/.test(t)
    )
      return 'an untranslated text key is showing';
    if (
      /^(sensor|light|switch|binary_sensor|climate|cover|lock|fan|person|media_player|input_\w+)\.[a-z0-9_]+$/.test(
        t
      )
    )
      return 'an entity id is showing instead of a name';
    if (/^[a-z]+(_[a-z0-9]+)+$/.test(t)) return 'an internal name is showing';
    if (/\{\{?\s*\w+\s*\}?\}/.test(t)) return 'a placeholder was not filled in';
    if (/\b(the|a|an|to|of|is|in|and|for|with|your|this|on)\s+\1\b/i.test(t))
      return 'a word is repeated';
    if (
      /\b(teh|recieve|seperat\w*|occured|definately|untill|wich|adress|sucess\w*|enviroment|accomodate|begining|succesful\w*|visable|avaliable|postion|lenght|widht|heigth)\b/i.test(
        t
      )
    )
      return 'spelling';
    if (/\S {2,}\S/.test(text) && !/\n/.test(text)) return 'a double space';
    if (/\s[,;!?](\s|$)/.test(t)) return 'a space before punctuation';
    return '';
  };
  /**
   * House style: what most modules do, so a new module can be held to it.
   * `measures` is { module: { titleSize, titleWeight, rowRadius } }.
   */
  const HOUSE = {
    titleSize: { label: 'title size', unit: 'px', slack: 1 },
    titleWeight: { label: 'title weight', unit: '', slack: 100 },
    rowRadius: { label: 'row corners', unit: 'px', slack: 2 },
  };
  const houseStyle = measures => {
    const style = {};
    for (const k of Object.keys(HOUSE)) {
      const count = {};
      for (const m of Object.values(measures))
        if (m[k] != null) count[m[k]] = (count[m[k]] || 0) + 1;
      const top = Object.entries(count).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
      // Fewer than five modules is not a pattern.
      if (top && top[1] >= 5) style[k] = +top[0];
    }
    return style;
  };
  const offStyle = (m, style) =>
    Object.entries(HOUSE)
      .filter(([k, h]) => m[k] != null && style[k] != null && Math.abs(m[k] - style[k]) > h.slack)
      .map(([k, h]) => ({
        what: k,
        detail: `${h.label} ${m[k]}${h.unit}, most modules use ${style[k]}${h.unit}`,
      }));

  if (typeof window === 'undefined') {
    module.exports = { wording, houseStyle, offStyle };
    return;
  }
  window.UCScanWording = wording;

  const collect = root => {
    const all = [];
    const texts = [];
    const walk = (node, opacity) => {
      for (const el of node.children) {
        if (/^(STYLE|SCRIPT|LINK|TEMPLATE)$/i.test(el.tagName)) continue;
        const s = getComputedStyle(el);
        if (s.display === 'none') continue;
        const o = opacity * +s.opacity;
        if (o < 0.1) continue;
        const q = el.getBoundingClientRect();
        if (s.visibility !== 'hidden' && q.width && q.height) all.push({ el, s, q });
        if (s.visibility !== 'hidden' && el.localName !== 'option') {
          for (const n of el.childNodes) {
            if (n.nodeType !== 3 || !n.textContent.trim()) continue;
            const g = document.createRange();
            g.selectNodeContents(n);
            const byLine = [];
            for (const r of g.getClientRects()) {
              if (r.width < 3 || r.height < 5) continue;
              const last = byLine[byLine.length - 1];
              if (!last || Math.abs(last.top - r.top) > r.height / 2) byLine.push(r);
            }
            if (byLine.length)
              texts.push({ el, s, q, text: n.textContent, rects: byLine, opacity: o });
          }
        }
        if (el.shadowRoot) walk(el.shadowRoot, o);
        walk(el, o);
      }
    };
    walk(root, 1);
    return { all, texts };
  };

  /** Scan one rendered card. `only` limits the checks (used by the self-test). */
  window.UCScan = (stage, { only, backdrop } = {}) => {
    const host = stage.querySelector('ultra-card');
    const cardEl = (host?.shadowRoot || stage).querySelector('.card-container');
    if (!cardEl) return null;
    const ctx = { stage, ...collect(stage), backdrop };
    ctx.card = { el: cardEl, s: getComputedStyle(cardEl), q: cardEl.getBoundingClientRect() };
    const found = new Map();
    for (const check of CHECKS) {
      if (only ? check.id !== only : false) continue;
      ctx.add = (el, detail, size = 1, borderline = false) => {
        const q = el.getBoundingClientRect();
        const key = `${check.id}|${name(el)}`;
        const old = found.get(key);
        if (old) {
          old.count++;
          if (size <= old.size) return;
        }
        found.set(key, {
          check: check.id,
          level: check.level,
          el: name(el),
          detail,
          size,
          borderline,
          count: old ? old.count : 1,
          box: [q.left, q.top, q.width, q.height].map(Math.round),
        });
      };
      check.run(ctx);
    }
    return [...found.values()];
  };
  /** The few values that make modules look like one family. */
  window.UCScanMeasure = stage => {
    const cardEl = stage.querySelector('ultra-card')?.shadowRoot?.querySelector('.card-container');
    if (!cardEl) return null;
    const C = cardEl.getBoundingClientRect();
    const { all, texts } = collect(stage);
    const m = {};
    // A module title: the first bold line at the top left, with content below it.
    const t = texts.find(x => x.rects[0].top - C.top < 48);
    if (
      t &&
      C.height > 110 &&
      t.rects[0].left - C.left < 90 &&
      +t.s.fontWeight >= 600 &&
      px(t.s.fontSize) >= 13 &&
      /\p{L}{2}/u.test(t.text) &&
      !t.el.closest('button, svg')
    ) {
      m.titleSize = Math.round(px(t.s.fontSize));
      m.titleWeight = +t.s.fontWeight;
      m.titleText = t.text.trim().slice(0, 30);
    }
    const groups = new Map();
    for (const { el, s, q } of all) {
      if (!paints(s) || q.width < C.width * 0.75 || q.height < 28 || q.height > 120) continue;
      const key = name(el);
      groups.set(key, [
        ...(groups.get(key) || []),
        Math.round(Math.min(radii(s, q.width, q.height).tl, 99)),
      ]);
    }
    const rows = [...groups.values()].find(g => g.length >= 2);
    if (rows) m.rowRadius = rows[0];
    return m;
  };
  window.UCScanChecks = CHECKS.map(({ id, title, advisory }) => ({
    id,
    title,
    advisory: !!advisory,
  }));
})();
