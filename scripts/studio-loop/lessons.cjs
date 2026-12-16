/**
 * What the Studio loop has learned. Every check has at least one "bad" example
 * it must catch and one "good" look-alike it must leave alone. When a round
 * finds a problem the checks missed, add a small copy of it here (with `from`
 * naming the catalog id), then change checks.cjs until `--self-test` passes.
 *
 * Each example renders alone in an 800x600 page. `touch: true` runs it as a
 * touch screen.
 */
module.exports = [
  // Studio menus near the right edge opened half outside the window (Dec 15 2026).
  {
    check: 'off-screen',
    from: 'studio menu at the window edge (round 0)',
    bad: true,
    html: '<div class="menu" role="menu" style="position:fixed;left:700px;top:20px;width:220px;height:120px;background:#eee">Menu</div>',
  },
  {
    check: 'off-screen',
    bad: false,
    html: '<div class="menu" role="menu" style="position:fixed;left:560px;top:20px;width:220px;height:120px;background:#eee">Menu</div>',
  },
  // A toolbar button half hidden by a toolbar that hides overflow.
  {
    check: 'clipped-control',
    bad: true,
    html: '<div style="width:200px;overflow:hidden;white-space:nowrap"><span style="display:inline-block;width:180px"></span><button title="Publish" style="width:80px">Publish</button></div>',
  },
  {
    check: 'clipped-control',
    bad: false,
    html: '<div style="width:200px;overflow:auto;white-space:nowrap"><span style="display:inline-block;width:180px"></span><button title="Publish" style="width:80px">Publish</button></div>',
  },
  // Layers row buttons were 24px on a phone.
  {
    check: 'small-target',
    touch: true,
    bad: true,
    html: '<button title="Hide" style="width:24px;height:24px;padding:0">x</button>',
  },
  {
    check: 'small-target',
    touch: true,
    bad: false,
    html: '<button title="Hide" style="width:44px;height:44px">x</button>',
  },
  {
    check: 'small-target',
    touch: false,
    bad: false,
    html: '<button title="Hide" style="width:24px;height:24px;padding:0">x</button>',
  },
  // Icon-only buttons with no tooltip.
  {
    check: 'no-label',
    bad: true,
    html: '<button style="width:40px;height:40px"><svg width="20" height="20"></svg></button>',
  },
  {
    check: 'no-label',
    bad: false,
    html: '<button aria-label="Close" style="width:40px;height:40px"><svg width="20" height="20"></svg></button>',
  },
  // The right panel scrolled sideways when a module's settings were wider than it.
  {
    check: 'sideways-scroll',
    bad: true,
    html: '<div class="panel" style="width:300px;height:200px;overflow:auto"><div style="width:420px;height:20px"></div></div>',
  },
  {
    check: 'sideways-scroll',
    bad: false,
    html: '<div class="panel" style="width:300px;height:200px;overflow:auto"><div style="width:280px;height:400px"></div></div>',
  },
  // A toast sat on top of the bottom bar's buttons.
  {
    check: 'covered-control',
    bad: true,
    html: '<button title="Layers" style="position:absolute;left:20px;top:20px;width:80px;height:40px">Layers</button><div style="position:absolute;left:0;top:0;width:200px;height:80px;background:rgba(0,0,0,.6)"></div>',
  },
  {
    check: 'covered-control',
    bad: false,
    html: '<button title="Layers" style="position:absolute;left:20px;top:20px;width:80px;height:40px">Layers</button><div style="position:absolute;left:0;top:100px;width:200px;height:80px;background:rgba(0,0,0,.6)"></div>',
  },
  {
    check: 'tiny-text',
    bad: true,
    html: '<span style="font-size:9px">Ultra Card</span>',
  },
  {
    check: 'tiny-text',
    bad: false,
    html: '<span style="font-size:12px">Ultra Card</span>',
  },
  {
    check: 'hard-clipped-text',
    bad: true,
    html: '<div style="width:80px;overflow:hidden;white-space:nowrap">A very long layer name</div>',
  },
  {
    check: 'hard-clipped-text',
    bad: false,
    html: '<div style="width:80px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">A very long layer name</div>',
  },
  // "Visual is not showing": the right panel opened empty (Wayne, Dec 15 2026).
  {
    check: 'blank-panel',
    from: 'empty Visual panel (Wayne, round 0)',
    bad: true,
    html: '<div class="p-body" style="width:300px;height:300px"><div style="height:10px"></div></div>',
  },
  {
    check: 'blank-panel',
    bad: false,
    html: '<div class="p-body" style="width:300px;height:300px"><label>Page name</label><input></div>',
  },
];
