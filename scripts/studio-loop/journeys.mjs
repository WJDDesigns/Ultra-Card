/**
 * What a person does in Studio, as small tasks. Each journey starts from a fresh
 * browser on the test dashboard (see rig/setup_dash.py). After every step the
 * runner runs all checks and takes a picture.
 *
 * Add a journey (or a step) whenever a round finds a problem that only shows up
 * after doing something: that is how the loop remembers.
 *
 * ctx API:
 *   ctx.q(sel)            locator inside Studio (pierces shadow roots)
 *   ctx.text(t, sel?)     first visible element in Studio containing text t
 *   ctx.card(t)           a card on the canvas that shows text t
 *   ctx.press(loc)        tap on touch screens, click otherwise
 *   ctx.menu(loc)         open the right-click menu (long-press menu on touch)
 *   ctx.expect(ok, why)   fail the step with a reason
 *   ctx.dirty()           true when Studio shows "Draft"
 *   ctx.device            { name, touch, width, height }
 */

const open = (ctx, view = 'home') => ctx.goto(`/uc-studio?studio=loop-test&view=${view}`);

// On narrow screens the right panel is a sheet behind the bottom bar's "Settings"/"Page".
async function showPanel(ctx) {
  const btn = ctx.q('.bottom .rail-btn:has(ha-icon[icon="mdi:tune-variant"])');
  if (!(await btn.isVisible().catch(() => false))) return; // panel is always shown on wide screens
  if (!(await btn.evaluate(b => b.classList.contains('on')))) await ctx.press(btn);
}

// The rail on wide screens, the bottom bar on phones.
async function railButton(ctx, icon) {
  const all = ctx.q(`.rail-btn:has(ha-icon[icon="${icon}"])`);
  for (let i = 0; i < (await all.count()); i++) if (await all.nth(i).isVisible()) return all.nth(i);
  return all.first();
}

export const JOURNEYS = [
  {
    id: 'open',
    what: 'Open Studio on a Sections page',
    async run(ctx) {
      await ctx.step('load', async () => {
        await open(ctx);
        ctx.expect(await ctx.q('.canvas').isVisible(), 'canvas not shown');
      });
    },
  },
  {
    id: 'select-card',
    what: 'Pick a card on the canvas and go through every panel tab',
    async run(ctx) {
      await open(ctx);
      await ctx.step('pick card', async () => {
        await ctx.press(ctx.card('Welcome home'));
        await showPanel(ctx);
        ctx.expect(await ctx.q('.p-body').isVisible(), 'settings panel did not show');
      });
      const tabs = ctx.q('.p-tabs [role=tab], .p-tabs button');
      const n = await tabs.count();
      ctx.expect(n > 0, 'panel has no tabs');
      for (let i = 0; i < n; i++) {
        const t = tabs.nth(i);
        const name = ((await t.getAttribute('title')) || (await t.innerText()) || `tab ${i + 1}`).trim();
        await ctx.step(`tab ${name}`, async () => {
          await ctx.press(t);
        });
      }
    },
  },
  {
    id: 'page-settings',
    what: 'Change the page background from the page panel',
    async run(ctx) {
      await open(ctx);
      await showPanel(ctx);
      for (const kind of ['Colour', 'Gradient', 'Picture', 'None']) {
        await ctx.step(`background ${kind}`, async () => {
          const b = ctx.q(`.p-body button:has-text("${kind}")`);
          ctx.expect(await b.isVisible().catch(() => false), `no "${kind}" background button`);
          await ctx.press(b);
        });
      }
    },
  },
  {
    id: 'rail',
    what: 'Open every side tool (Layers, Add, History, Background, Settings)',
    async run(ctx) {
      await open(ctx);
      const btns = ctx.q('.rail .rail-btn, .bottom .rail-btn');
      const n = await btns.count();
      for (let i = 0; i < n; i++) {
        const b = btns.nth(i);
        if (!(await b.isVisible())) continue;
        const name = (await b.innerText()).trim() || `button ${i + 1}`;
        await ctx.step(`open ${name}`, async () => {
          await ctx.press(b);
        });
        await ctx.step(`close ${name}`, async () => {
          const close = ctx.q('.fly-head button[title], .fly .fly-head .ib');
          if (await close.first().isVisible().catch(() => false)) await ctx.press(close.first());
          else if (await b.isVisible()) await ctx.press(b);
        });
      }
    },
  },
  {
    id: 'add-module',
    what: 'Add a Text module from the Add list, then undo it',
    async run(ctx) {
      await open(ctx);
      await ctx.step('open Add', async () => {
        await ctx.press(await railButton(ctx, 'mdi:plus-box'));
        ctx.expect(await ctx.q('.add-tile').first().isVisible(), 'Add list shows no tiles');
      });
      await ctx.step('search Text', async () => {
        const s = ctx.q('.fly:not(.closed) input').first();
        if (await s.isVisible().catch(() => false)) await s.fill('Text');
      });
      await ctx.step('add Text', async () => {
        const tile = ctx.q('.add-tile:has-text("Text")').first();
        ctx.expect(await tile.isVisible().catch(() => false), 'no Text tile');
        await ctx.press(tile);
        await ctx.page.waitForTimeout(800);
        ctx.expect(await ctx.dirty(), 'adding did not change the draft');
      });
      await ctx.step('undo', async () => {
        const u = ctx.q('.top button[title^="Undo"]');
        ctx.expect(await u.isEnabled(), 'Undo is disabled after adding');
        await ctx.press(u);
      });
    },
  },
  {
    id: 'card-menu',
    what: 'Open the card menu and duplicate a card',
    async run(ctx) {
      await open(ctx);
      await ctx.step('open menu', async () => {
        await ctx.menu(ctx.card('Welcome home'));
        ctx.expect(await ctx.q('.menu').isVisible().catch(() => false), 'no menu opened');
      });
      await ctx.step('duplicate', async () => {
        const d = ctx.q('.menu .menu-item:has-text("Duplicate")').first();
        ctx.expect(await d.isVisible().catch(() => false), 'menu has no Duplicate');
        await ctx.press(d);
        ctx.expect(await ctx.dirty(), 'Duplicate did not change the draft');
      });
    },
  },
  {
    id: 'pages',
    what: 'Switch between a Sections, a Masonry and a FreeSpace page',
    async run(ctx) {
      await open(ctx);
      for (const p of ['Classic', 'Free', 'Home']) {
        await ctx.step(`go ${p}`, async () => {
          const t = ctx.q(`.page-tab:has-text("${p}")`);
          ctx.expect(await t.isVisible().catch(() => false), `no "${p}" page tab`);
          await ctx.press(t);
          await ctx.page.waitForTimeout(1200);
        });
      }
    },
  },
  {
    id: 'freespace',
    what: 'Pick and nudge a card on a FreeSpace page',
    async run(ctx) {
      await open(ctx, 'free');
      await ctx.page.waitForTimeout(1500);
      await ctx.step('pick card', async () => {
        // FreeSpace lays its own selection layer over each card, so click the spot, not the text.
        const box = await ctx.card('FreeSpace card').boundingBox();
        ctx.expect(!!box, 'card not on the page');
        if (ctx.device.touch) await ctx.page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        else await ctx.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await ctx.page.waitForTimeout(350);
        await showPanel(ctx);
        ctx.expect(await ctx.q('.p-body').isVisible(), 'settings panel did not show');
      });
      await ctx.step('Layout tab', async () => {
        const t = ctx.q('.p-tabs button:has-text("Layout"), .p-tabs [title="Layout"]').first();
        if (await t.isVisible().catch(() => false)) await ctx.press(t);
      });
      if (!ctx.device.touch) {
        await ctx.step('nudge with arrow key', async () => {
          await ctx.page.keyboard.press('ArrowRight');
          await ctx.page.waitForTimeout(400);
          ctx.expect(await ctx.dirty(), 'arrow key did not move the card');
        });
      }
    },
  },
  {
    id: 'preview',
    what: 'Preview the page, then go back to editing',
    async run(ctx) {
      await open(ctx);
      await ctx.step('preview on', async () => {
        await ctx.press(ctx.q('button[title^="Preview"]'));
      });
      await ctx.step('preview off', async () => {
        const b = ctx.q('button[title="Back to editing"]');
        ctx.expect(await b.isVisible().catch(() => false), 'no way back from preview');
        await ctx.press(b);
      });
    },
  },
  {
    id: 'code',
    what: 'Open the code view for a card',
    async run(ctx) {
      await open(ctx);
      await ctx.press(ctx.card('Two modules'));
      await showPanel(ctx);
      await ctx.step('code', async () => {
        const c = ctx.q('.p-tabs button[title*="Code"], .p-tabs button:has-text("Code"), button:has-text("Code")').first();
        ctx.expect(await c.isVisible().catch(() => false), 'no Code button');
        await ctx.press(c);
      });
    },
  },
  {
    id: 'publish',
    what: 'Change something and publish it',
    async run(ctx) {
      await open(ctx);
      await ctx.menu(ctx.card('Welcome home'));
      const d = ctx.q('.menu .menu-item:has-text("Duplicate")').first();
      if (await d.isVisible().catch(() => false)) await ctx.press(d);
      await ctx.step('publish', async () => {
        const p = ctx.q('.top .btn.primary:has-text("Publish")').first();
        ctx.expect(await p.isEnabled(), 'Publish is disabled after a change');
        await ctx.press(p);
        await ctx.page.waitForTimeout(600);
        // Publish first shows "What changed"; its own Publish button makes it live.
        const go = ctx.q('.review-foot .btn.primary').first();
        if (await go.isVisible().catch(() => false)) await ctx.press(go);
        await ctx.page.waitForTimeout(1500);
        ctx.expect(!(await ctx.dirty()), 'still a draft after publishing');
      });
      await ctx.step('put back', async () => {
        await ctx.press(ctx.q('.top button[title^="Undo"]'));
        const p = ctx.q('.top .btn.primary:has-text("Publish")').first();
        if (await p.isEnabled()) {
          await ctx.press(p);
          const go = ctx.q('.review-foot .btn.primary').first();
          if (await go.isVisible().catch(() => false)) await ctx.press(go);
        }
        await ctx.page.waitForTimeout(1000);
      });
    },
  },
];
