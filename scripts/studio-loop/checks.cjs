/**
 * Studio loop checks. `inPage` runs inside the browser (it is serialised with
 * toString(), so it must not use anything from this file's scope). It walks the
 * open shadow roots under `opts.root` and returns findings:
 *   { check, severity, key, label, detail, box }
 *
 * Each check is a lesson: it exists because a person (or an agent) once found
 * that kind of problem by hand. `lessons.cjs` holds a bad and a good example for
 * every check; `run.mjs --self-test` proves the checks still catch them.
 */

function inPage(opts) {
  const o = Object.assign(
    {
      root: 'uc-studio',
      touch: false,
      // Don't look inside what the dashboard itself draws: modules have their own scan.
      skipInside: ['hui-view', 'hui-card', 'hui-section', 'ultra-freespace-view', 'uc-freespace-item'],
      only: null,
    },
    opts || {}
  );
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const out = [];
  const want = c => !o.only || o.only.includes(c);

  // ---- finding the elements -------------------------------------------------
  function findDeep(sel, from) {
    const stack = [from || document];
    while (stack.length) {
      const n = stack.pop();
      const hit = n.querySelector && n.querySelector(sel);
      if (hit) return hit;
      const all = n.querySelectorAll ? n.querySelectorAll('*') : [];
      for (const el of all) if (el.shadowRoot) stack.push(el.shadowRoot);
    }
    return null;
  }
  const host = o.root === 'document' ? document.body : findDeep(o.root);
  if (!host) return [{ check: 'not-loaded', severity: 'high', key: 'not-loaded', label: o.root, detail: 'Studio did not render' }];

  const els = [];
  (function walk(node) {
    const kids = node.shadowRoot ? [node.shadowRoot, ...node.children] : node.children || [];
    for (const k of kids) {
      if (k.nodeType === 11) {
        walk(k);
        continue;
      }
      els.push(k);
      if (o.skipInside.includes(k.localName)) continue;
      walk(k);
    }
  })(host);

  const cs = el => getComputedStyle(el);
  function visible(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let n = el; n; n = n.parentNode || n.host) {
      if (n.nodeType !== 1) continue;
      const s = cs(n);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
      if (n.matches && n.matches('.closed,[inert],[aria-hidden=true]')) return false;
    }
    return true;
  }
  const parentOf = n => n.parentNode && n.parentNode.nodeType === 11 ? n.parentNode.host : n.parentElement || (n.parentNode && n.parentNode.host);
  function isSkipped(el) {
    for (let n = parentOf(el); n; n = parentOf(n)) if (o.skipInside.includes(n.localName)) return true;
    return false;
  }

  // ---- naming things so a finding is recognisable across runs -----------------
  function nameOf(el) {
    const aria = el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('label');
    if (aria) return aria.trim();
    if (el.label && typeof el.label === 'string') return el.label.trim();
    const t = deepText(el);
    if (t) return t.slice(0, 40);
    if (el.labels && el.labels.length) {
      const lt = [...el.labels].map(deepText).join(' ').trim();
      if (lt) return lt.slice(0, 40);
    }
    if (el.getAttribute('placeholder')) return el.getAttribute('placeholder').trim();
    // A switch or field inside a labelled row (ha-formfield, <label>, HA's own text field).
    for (let n = parentOf(el), i = 0; n && i < 4; n = parentOf(n), i++) {
      if (n.matches && n.matches('label,ha-formfield,ha-textfield,ha-settings-row,.pref,.ar-row')) {
        const lt = deepText(n) || n.getAttribute('label') || (typeof n.label === 'string' ? n.label : '') || '';
        if (lt.trim()) return lt.trim().slice(0, 40);
      }
    }
    const icon = el.querySelector && (el.querySelector('ha-icon,ha-svg-icon,ha-state-icon') || (el.shadowRoot && el.shadowRoot.querySelector('ha-icon,ha-svg-icon')));
    if (icon) return '[icon ' + (icon.getAttribute('icon') || icon.icon || '?') + ']';
    return '';
  }
  // Text as rendered, through shadow roots and slots.
  function deepText(el) {
    let t = '';
    (function go(n) {
      if (t.length > 80) return;
      if (n.nodeType === 3) {
        const v = n.textContent.trim();
        if (v) t += v + ' ';
        return;
      }
      if (n.nodeType !== 1 && n.nodeType !== 11) return;
      if (n.localName === 'style' || n.localName === 'script') return;
      if (n.nodeType === 1 && n.localName === 'slot') {
        const a = n.assignedNodes({ flatten: true });
        (a.length ? a : [...n.childNodes]).forEach(go);
        return;
      }
      if (n.shadowRoot) [...n.shadowRoot.childNodes].forEach(go);
      else [...n.childNodes].forEach(go);
    })(el);
    return t.replace(/\s+/g, ' ').trim();
  }
  function pathOf(el) {
    const parts = [];
    let n = el;
    for (let i = 0; n && i < 4; i++) {
      const cls = n.classList ? [...n.classList].filter(c => !/^(on|active|open|dirty|selected|hover|focus|spin|drop-in)$/.test(c)).slice(0, 2) : [];
      parts.unshift(n.localName + (cls.length ? '.' + cls.join('.') : ''));
      n = parentOf(n);
    }
    return parts.join(' > ');
  }
  const add = (check, severity, el, detail) => {
    const r = el.getBoundingClientRect();
    const label = nameOf(el);
    out.push({
      check,
      severity,
      key: `${check}|${pathOf(el)}|${label}`,
      label,
      detail,
      box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
    });
  };

  const INTERACTIVE = 'button,a[href],input,select,textarea,[role=button],[role=tab],[role=menuitem],ha-icon-button,ha-button,mwc-button,ha-switch,ha-checkbox,ha-radio';
  const interactive = els.filter(el => el.matches && el.matches(INTERACTIVE) && !el.disabled && !isSkipped(el));
  // Inner native button of a custom button counts as the same control.
  const inSet = new Set(interactive);
  const outer = interactive.filter(el => {
    for (let n = parentOf(el); n; n = parentOf(n)) if (inSet.has(n) && n.shadowRoot) return false;
    return true;
  });

  // ---- check: off-screen ------------------------------------------------------
  // Menus, flyouts, sheets and toasts that open partly outside the window.
  if (want('off-screen')) {
    for (const el of els) {
      if (!el.matches || isSkipped(el)) continue;
      const s = cs(el);
      if (s.position !== 'fixed' && s.position !== 'absolute') continue;
      const pop = el.matches('[role=menu],[role=dialog],[role=listbox],[role=status],.menu,.fly,.sheet,.toast,.popover,.tip,.dropdown') ;
      if (!pop || !visible(el) || el.matches('.closed,[aria-hidden=true],[inert]')) continue;
      const r = el.getBoundingClientRect();
      // A 1px live region for screen readers is not something a person sees.
      if (r.width < 4 && r.height < 4) continue;
      const over = Math.max(-r.left, -r.top, r.right - vw, r.bottom - vh);
      if (over > 2) add('off-screen', 'high', el, `sticks out of the window by ${Math.round(over)}px`);
    }
  }

  // ---- check: clipped-control -------------------------------------------------
  // A control cut by a parent that hides overflow and can't be scrolled.
  if (want('clipped-control')) {
    for (const el of outer) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      for (let p = parentOf(el); p && p !== host; p = parentOf(p)) {
        const s = cs(p);
        if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
        if (/auto|scroll/.test(s.overflowX + s.overflowY)) break; // reachable by scrolling
        const pr = p.getBoundingClientRect();
        const hid = v => v === 'hidden' || v === 'clip';
        const cutX = hid(s.overflowX) && (r.left < pr.left - 1 || r.right > pr.right + 1);
        const cutY = hid(s.overflowY) && (r.top < pr.top - 1 || r.bottom > pr.bottom + 1);
        const inside = r.right > pr.left && r.left < pr.right && r.bottom > pr.top && r.top < pr.bottom;
        if (cutX || cutY) {
          if (inside) add('clipped-control', 'high', el, `cut off by ${p.localName}${p.className ? '.' + String(p.className).split(' ')[0] : ''}`);
          break;
        }
      }
    }
  }

  // ---- check: small-target (touch only) ---------------------------------------
  if (want('small-target') && o.touch) {
    for (const el of outer) {
      if (!visible(el)) continue;
      if (el.localName === 'textarea' || el.localName === 'select') continue;
      if (el.localName === 'input' && !['checkbox', 'radio', 'button', 'submit', 'color'].includes(el.type)) continue;
      let r = el.getBoundingClientRect();
      // A switch or checkbox whose whole row is tappable: the row is the target.
      for (let a = parentOf(el), i = 0; a && i < 4; a = parentOf(a), i++) {
        if (a.matches && a.matches('label,ha-formfield,.pref,ha-settings-row')) {
          const ar = a.getBoundingClientRect();
          if (ar.height >= r.height) r = ar;
          break;
        }
      }
      const m = Math.min(r.width, r.height);
      if (m < 28) add('small-target', 'high', el, `${Math.round(r.width)}x${Math.round(r.height)}px, too small for a finger (aim for 44)`);
      else if (m < 36) add('small-target', 'low', el, `${Math.round(r.width)}x${Math.round(r.height)}px, tight for a finger (aim for 44)`);
    }
  }

  // ---- check: no-label --------------------------------------------------------
  // Icon-only buttons need a name for screen readers and a tooltip for everyone.
  if (want('no-label')) {
    for (const el of outer) {
      if (!visible(el)) continue;
      const n = nameOf(el);
      if (!n || n.startsWith('[icon')) add('no-label', 'medium', el, 'icon-only control without a label or tooltip');
    }
  }

  // ---- check: sideways-scroll -------------------------------------------------
  // The page, or a side panel, scrolls sideways.
  if (want('sideways-scroll')) {
    const se = document.scrollingElement;
    if (se && se.scrollWidth > vw + 1) out.push({ check: 'sideways-scroll', severity: 'high', key: 'sideways-scroll|page', label: 'page', detail: `page is ${se.scrollWidth}px wide in a ${vw}px window` });
    for (const el of els) {
      if (!el.matches || !el.matches('.panel,.fly,.p-body,.fly-scroll,.sheet,.top,.rail,.bottom,.many,.menu') || isSkipped(el)) continue;
      if (!visible(el)) continue;
      const s = cs(el);
      if (s.overflowX === 'hidden' || s.overflowX === 'clip') continue;
      if (el.scrollWidth > el.clientWidth + 2) add('sideways-scroll', 'medium', el, `content is ${el.scrollWidth}px in a ${el.clientWidth}px box`);
    }
  }

  // ---- check: covered-control -------------------------------------------------
  // A control you can see but can't press because something sits on top.
  if (want('covered-control')) {
    const modal = els.some(el => el.matches && el.matches('.scrim,.menu-scrim,.menu,[role=menu]') && visible(el));
    const deepAt = (x, y) => {
      let e = document.elementFromPoint(x, y);
      while (e && e.shadowRoot) {
        const d = e.shadowRoot.elementFromPoint(x, y);
        if (!d || d === e) break;
        e = d;
      }
      return e;
    };
    const within = (a, b) => {
      for (let n = a; n; n = parentOf(n)) if (n === b) return true;
      return false;
    };
    for (const el of outer) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x > vw || y > vh) continue;
      // Partly scrolled out of its list: sliding under a sticky header is fine.
      let scrolledOut = false;
      for (let a = parentOf(el); a && a !== host; a = parentOf(a)) {
        const st = cs(a);
        if (/auto|scroll/.test(st.overflowY + st.overflowX)) {
          const ar = a.getBoundingClientRect();
          if (r.top < ar.top + 1 || r.bottom > ar.bottom - 1 || r.left < ar.left || r.right > ar.right) scrolledOut = true;
          break;
        }
      }
      if (scrolledOut) continue;
      const top = deepAt(x, y);
      if (!top || within(top, el) || within(el, top)) continue;
      // Label text floating over its own field, an icon over its own button: same widget.
      let near = false;
      const area = r.width * r.height;
      for (let a = parentOf(el), i = 0; a && i < 3 && !near; a = parentOf(a), i++) {
        const ar = a.getBoundingClientRect();
        if (a === host || a.localName === "body" || ar.width * ar.height > area * 4) break;
        if (within(top, a)) near = true;
      }
      if (near) continue;
      if (modal) {
        // With a menu open only the menu must be reachable; with a scrim, the sheet or flyout above it.
        const menuOpen = els.some(m => m.matches && m.matches('.menu,[role=menu]') && visible(m));
        let inPop = false;
        for (let n = el; n; n = parentOf(n))
          if (n.matches && n.matches(menuOpen ? '.menu,[role=menu]' : '.menu,.fly,.sheet,.panel,[role=menu],[role=dialog]')) inPop = true;
        if (!inPop) continue;
      }
      // Something scrolled under a sticky header is normal: only count when on screen and inside a visible scroller area.
      if (top.matches && top.matches('.scrim,.menu-scrim')) continue;
      add('covered-control', 'medium', el, `covered by ${top.localName}${top.className && typeof top.className === 'string' ? '.' + top.className.split(' ')[0] : ''}`);
    }
  }

  // ---- check: tiny-text -------------------------------------------------------
  if (want('tiny-text')) {
    const seen = new Set();
    for (const el of els) {
      if (!el.matches || isSkipped(el)) continue;
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (!own || !visible(el)) continue;
      const fs = parseFloat(cs(el).fontSize);
      if (fs < 10.5 && !seen.has(el)) {
        seen.add(el);
        add('tiny-text', fs < 9.5 ? 'medium' : 'low', el, `${fs}px text`);
      }
    }
  }

  // ---- check: hard-clipped-text -----------------------------------------------
  // Text cut mid-letter with no "..." to say there is more.
  if (want('hard-clipped-text')) {
    for (const el of els) {
      if (!el.matches || isSkipped(el) || el.matches('input,textarea,select')) continue;
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (!own || !visible(el)) continue;
      const s = cs(el);
      if (s.overflowX !== 'hidden' && s.overflowX !== 'clip') continue;
      if (s.textOverflow === 'ellipsis') continue;
      if (el.scrollWidth > el.clientWidth + 1) add('hard-clipped-text', 'medium', el, 'text is cut off without "..."');
    }
  }

  // ---- check: blank-panel -----------------------------------------------------
  // A panel or flyout that opened with nothing in it.
  if (want('blank-panel')) {
    for (const el of els) {
      if (!el.matches || !el.matches('.p-body,.fly-scroll') || isSkipped(el) || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 80) continue;
      let content = false;
      (function look(n) {
        if (content) return;
        const kids = n.shadowRoot ? [...n.shadowRoot.children, ...n.children] : [...(n.children || [])];
        for (const k of kids) {
          const kr = k.getBoundingClientRect();
          if (kr.width > 4 && kr.height > 4 && cs(k).visibility !== 'hidden') {
            if ((k.innerText || '').trim() || k.matches('input,textarea,ha-code-editor,ha-icon,svg,img,ha-form,canvas')) {
              content = true;
              return;
            }
          }
          look(k);
        }
      })(el);
      if (!content) add('blank-panel', 'high', el, 'opened empty');
    }
  }

  return out;
}

module.exports = {
  inPage,
  CHECKS: {
    'not-loaded': { type: 'bug', what: 'Studio itself did not render' },
    'js-error': { type: 'error', what: 'an error in the browser console or an uncaught exception' },
    'off-screen': { type: 'ui', what: 'a menu, flyout, sheet or message that opens partly outside the window' },
    'clipped-control': { type: 'ui', what: 'a button cut by a parent that hides overflow' },
    'small-target': { type: 'ux', what: 'a control too small to hit with a finger on touch screens' },
    'no-label': { type: 'a11y', what: 'an icon-only control with no name or tooltip' },
    'sideways-scroll': { type: 'ui', what: 'the page or a side panel scrolls sideways' },
    'covered-control': { type: 'bug', what: 'a visible control that something else sits on top of' },
    'tiny-text': { type: 'ui', what: 'text under 10.5px in Studio chrome' },
    'hard-clipped-text': { type: 'ui', what: 'text cut mid-letter with no "..."' },
    'blank-panel': { type: 'bug', what: 'a panel or flyout that opens empty' },
    'step-failed': { type: 'bug', what: 'a user task could not be done (button missing, nothing happened)' },
    slow: { type: 'perf', what: 'a step that took too long to settle' },
  },
};
