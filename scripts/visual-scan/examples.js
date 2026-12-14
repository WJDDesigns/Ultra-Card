/**
 * The scanner's lessons. Every check has at least one "bad" example it must
 * catch and one "good" look-alike it must leave alone. When someone spots a
 * defect the scanner missed, add a small copy of it here first, then change
 * checks.js until `--self-test` passes.
 *
 * `html` goes inside a 340px card with 32px corners and 18px padding.
 */
const row = (style, extra = '') =>
  `<div class="item" style="background:#fff;padding:10px;${style}">Row${extra}</div>`;

module.exports = [
  // Area Summary: the ring around the active badge lost its side.
  {
    check: 'cut-off-shape',
    from: 'area_summary badge ring',
    bad: true,
    html: '<div style="overflow:hidden"><div class="badge" style="width:40px;height:40px;border-radius:50%;background:#fc0;box-shadow:0 0 0 2px #333"></div></div>',
  },
  {
    check: 'cut-off-shape',
    bad: false,
    html: '<div style="overflow:hidden;padding:4px"><div class="badge" style="width:40px;height:40px;border-radius:50%;background:#fc0;box-shadow:0 0 0 2px #333"></div></div>',
  },
  // Bin Collection: the soft glow stopped in a straight line.
  {
    check: 'cut-off-shape',
    from: 'bin_collection glow',
    bad: true,
    html: '<div style="overflow:hidden"><div class="bin" style="width:60px;height:60px;border-radius:14px;background:#3a3;box-shadow:0 0 14px rgba(40,160,40,.8)"></div></div>',
  },
  {
    check: 'cut-off-shape',
    bad: false,
    html: '<div style="overflow:hidden"><div class="bin" style="width:60px;height:60px;border-radius:14px;background:#3a3;box-shadow:0 8px 20px rgba(0,0,0,.2)"></div></div>',
  },
  // Family Board: tilted notes lost their edges, the last one a corner.
  {
    check: 'cut-off-shape',
    from: 'family_board note',
    bad: true,
    html: '<div style="overflow:hidden;border-radius:20px"><div class="note" style="height:90px;width:160px;border-radius:4px;background:#f48fb1;transform:rotate(-.6deg)"></div></div>',
  },
  // Alert Center: the last row's corners were trimmed by a rounder parent.
  {
    check: 'cut-off-shape',
    from: 'alert_center last row',
    bad: true,
    html:
      '<div style="overflow:hidden;border-radius:20px">' +
      row('border-radius:10px;border:1px solid orange;width:60%') +
      '</div>',
  },
  {
    check: 'cut-off-shape',
    bad: false,
    html:
      '<div style="overflow:hidden;border-radius:10px">' +
      row('border-radius:14px;border:1px solid orange;width:60%') +
      '</div>',
  },
  // Alert Center: the "A" of the title was sliced by a rounded corner.
  {
    check: 'cut-off-text',
    from: 'alert_center title',
    bad: true,
    html: '<div style="overflow:hidden;border-radius:20px;font:800 16px/20px sans-serif">Alert Center</div>',
  },
  {
    check: 'cut-off-text',
    bad: false,
    html: '<div style="overflow:hidden;border-radius:20px;padding:12px;font:800 16px/20px sans-serif">Alert Center</div>',
  },
  // Animated Clock: the digits' glow was cut by a scroll box.
  {
    check: 'cut-off-text',
    from: 'animated_clock glow',
    bad: true,
    html: '<div style="overflow-x:auto;font:700 40px/44px sans-serif;text-shadow:0 0 20px rgba(0,120,255,.9)">12:45</div>',
  },
  {
    check: 'cut-off-text',
    bad: false,
    html: '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:80px">A long name here</div>',
  },
  // Battery Fleet in Gummy: the sparkline ran past the card's right edge.
  {
    check: 'past-card-edge',
    from: 'battery_fleet sparkline',
    bad: true,
    html: '<div style="display:flex;gap:10px"><div style="flex:0 0 200px">Door Lock</div><svg class="spark" width="200" height="20" style="flex:0 0 200px"><polyline points="0,2 100,18 200,2" stroke="red" fill="none"/></svg></div>',
  },
  {
    check: 'past-card-edge',
    bad: false,
    html: '<div style="display:flex;gap:10px;overflow:hidden"><div style="flex:0 0 200px">Door Lock</div><svg class="spark" width="200" height="20" style="flex:0 0 200px"><polyline points="0,2 100,18 200,2" stroke="red" fill="none"/></svg></div>',
  },
  // External card: the inner box copied the outer card's corners.
  {
    check: 'corner-mismatch',
    from: 'external_card',
    bad: true,
    html: '<div class="inner" style="height:120px;border-radius:32px;background:#fff"></div>',
  },
  {
    check: 'corner-mismatch',
    bad: false,
    html: '<div class="inner" style="height:120px;border-radius:15px;background:#fff"></div>',
  },
  {
    check: 'corner-mismatch',
    bad: false,
    html: '<div class="pill" style="height:40px;border-radius:999px;background:#fff"></div>',
  },
  // Status Summary header and Auto Entity List slim rows: square boxes in a rounded card.
  {
    check: 'square-box',
    from: 'status_summary',
    bad: true,
    html: '<div class="head" style="height:30px;background:rgba(0,0,0,.08)">Entity</div>',
  },
  {
    check: 'square-box',
    bad: false,
    html: '<div class="head" style="height:30px;border-radius:12px;background:rgba(0,0,0,.08)">Entity</div>',
  },
  // Auto Entity List slim rows: no fill, but the glass blur and rim light still draw a square box.
  {
    check: 'square-box',
    from: 'auto_entity_list slim',
    bad: true,
    html: '<div class="row" style="height:28px;backdrop-filter:blur(5px);box-shadow:inset 0 1px 0 rgba(255,255,255,.5)">Desk Lamp</div>',
  },
  // A segment of a rounded control takes the control's corners.
  {
    check: 'square-box',
    bad: false,
    html: '<div class="seg" style="display:flex;border-radius:12px;overflow:hidden"><div class="b" style="flex:1;height:30px;background:#ddd">A</div><div class="b" style="flex:1;height:30px;background:#ccc">B</div><div class="b" style="flex:1;height:30px;background:#bbb">C</div></div>',
  },
  // Badge of Honor: a square gradient layer turning inside a round, clipping ring.
  {
    check: 'square-box',
    bad: false,
    html: '<div style="width:120px;height:120px;border-radius:50%;overflow:hidden;position:relative"><div class="layer" style="position:absolute;left:-20px;top:-20px;width:160px;height:160px;background:conic-gradient(red,blue,red)"></div></div>',
  },
  // A style that is square on purpose.
  {
    check: 'square-box',
    bad: false,
    html: '<div data-uc-square class="row" style="height:30px;background:rgba(0,0,0,.08)">Row</div>',
  },
  // Helper Slider: a theme rule beat the module's track, so only the knob showed.
  {
    check: 'missing-track',
    from: 'slider_input',
    bad: true,
    html: '<input type="range" style="-webkit-appearance:none;appearance:none;width:100%;height:6px;background:transparent">',
  },
  {
    check: 'missing-track',
    bad: false,
    html: '<input type="range" style="-webkit-appearance:none;appearance:none;width:100%;height:6px;background:#ccc;border-radius:3px">',
  },
  {
    check: 'missing-track',
    bad: false,
    html: '<div style="position:relative;height:8px;border-radius:4px;background:#ccc"><input type="range" style="-webkit-appearance:none;appearance:none;position:absolute;inset:0;width:100%;background:transparent"></div>',
  },
  {
    check: 'missing-track',
    bad: false,
    html: '<style>.t::-webkit-slider-runnable-track{background:#ccc;height:6px}</style><input class="t" type="range" style="-webkit-appearance:none;appearance:none;width:100%;background:transparent">',
  },
  // Button: a blurred strip behind a button with no background.
  {
    check: 'ghost-box',
    from: 'button strip',
    bad: true,
    html: '<div class="wrap" style="height:50px;backdrop-filter:blur(10px)">Button</div>',
  },
  {
    check: 'ghost-box',
    bad: false,
    html: '<div class="pane" style="height:50px;backdrop-filter:blur(10px);background:rgba(255,255,255,.3)">Button</div>',
  },
  {
    check: 'uneven-gaps',
    bad: true,
    html: row('margin-bottom:8px') + row('margin-bottom:16px') + row(''),
  },
  {
    check: 'uneven-gaps',
    bad: false,
    html: row('margin-bottom:8px') + row('margin-bottom:8px') + row(''),
  },
  { check: 'lopsided-space', bad: true, html: '<div style="padding-bottom:50px">Vacation</div>' },
  { check: 'lopsided-space', bad: false, html: '<div>Vacation</div>' },
  // Timer: the Start label sat on the left and the button ran past the right padding.
  {
    check: 'off-centre-button',
    from: 'timer start',
    bad: true,
    html: '<button style="font:inherit;width:100%;border:0;background:#26c;color:#fff;padding:8px 16px;text-align:left">Start</button>',
  },
  {
    check: 'off-centre-button',
    from: 'timer start',
    bad: true,
    html: '<button style="font:inherit;width:100%;border:0;background:#26c;color:#fff;padding:8px 16px;box-sizing:content-box">Start</button>',
  },
  {
    check: 'off-centre-button',
    bad: false,
    html: '<button style="font:inherit;width:100%;border:0;background:#26c;color:#fff;padding:8px 16px;box-sizing:border-box">Start</button>',
  },
  {
    check: 'off-centre-button',
    bad: false,
    html: '<button style="font:inherit;border:0;background:#26c;color:#fff;padding:8px 16px">5m</button>',
  },
  {
    check: 'off-centre-button',
    from: 'printer status pill',
    bad: false,
    html: '<button style="font:inherit;border:0;background:#26c;color:#fff;padding:4px 10px;display:inline-flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:50%;background:#fff"></span>Printing</button>',
  },
  // Grid style 18: "Living Room Blinds" wrapped centred in a left-aligned tile.
  {
    check: 'mixed-alignment',
    from: 'grid style_18',
    bad: true,
    html: '<div style="width:90px;display:flex;flex-direction:column;align-items:flex-start"><div class="n" style="text-align:center">Living Room Blinds</div><div class="st">Open</div></div>',
  },
  {
    check: 'mixed-alignment',
    bad: false,
    html: '<div style="width:90px;display:flex;flex-direction:column;align-items:center"><div class="n" style="text-align:center">Living Room Blinds</div><div class="st">Open</div></div>',
  },
  {
    check: 'text-overlap',
    bad: true,
    html: '<div style="position:relative;height:30px"><span class="a" style="position:absolute;left:0">Kitchen lights</span><span class="b" style="position:absolute;left:30px">72 degrees</span></div>',
  },
  {
    check: 'text-overlap',
    bad: false,
    html: '<div><span class="a">Kitchen lights</span> <span class="b">72 degrees</span></div>',
  },
  {
    check: 'text-overlap',
    bad: false,
    html: '<div class="n" style="width:70px;height:20px;line-height:20px;overflow:hidden">Living Room Blinds</div><div class="st" style="line-height:20px">Open</div>',
  },
  {
    check: 'text-shortened',
    bad: true,
    html: '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:80px">A long name here</div>',
  },
  {
    check: 'text-shortened',
    bad: false,
    html: '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Short</div>',
  },
  ...[
    'undefined °C',
    'editor.gauge.title_label',
    'sensor.living_room',
    'input_select',
    'Open the the door',
    'Done by {name}',
    'Recieve alerts',
  ].map(t => ({ check: 'wording', bad: true, html: `<div>${t}</div>` })),
  ...['Living Room', 'On', '72.4 °F', 'www.example.com', 'Null Island', "What's for dinner?"].map(
    t => ({ check: 'wording', bad: false, html: `<div>${t}</div>` })
  ),
  { check: 'stray-font', bad: true, html: '<button>Open</button>' },
  { check: 'stray-font', bad: false, html: '<button style="font:inherit">Open</button>' },
  { check: 'tiny-text', bad: true, html: '<div style="font-size:8px">Kitchen</div>' },
  { check: 'tiny-text', bad: false, html: '<div style="font-size:11px">Kitchen</div>' },
  { check: 'missing-icon', bad: true, html: '<ha-icon icon="mdi:not-a-real-icon"></ha-icon>' },
  { check: 'missing-icon', bad: false, html: '<ha-icon icon="mdi:lightbulb"></ha-icon>' },
  // Button: white label on a pale see-through button.
  { check: 'unreadable', from: 'button label', bad: true, html: '<div style="color:#fff">Press me</div>' },
  { check: 'unreadable', bad: false, html: '<div style="color:#222">Press me</div>' },
  // Flip Card in a dark theme on HA light: page text colour on a dark card (Dec 13 2026).
  { check: 'unreadable', from: 'svg label painted white', bad: true, html: '<svg width="200" height="40" style="color:#222"><text x="4" y="28" fill="#fff" font-size="20">54.5°</text></svg>' },
  { check: 'unreadable', bad: false, html: '<svg width="200" height="40" style="color:#fff"><text x="4" y="28" fill="#222" font-size="20">54.5°</text></svg>' },
  { check: 'unreadable', from: 'slide scrolled out of view', bad: false, html: '<div style="overflow:hidden;width:200px;white-space:nowrap"><span style="display:inline-block;width:200px">Moon age</span><span style="display:inline-block;width:200px;color:#eef2ff">Position</span></div>' },
  { check: 'unreadable', from: 'grey text turned green by a theme filter, on green', bad: true, html: '<div style="filter:grayscale(1) sepia(1) hue-rotate(80deg) saturate(2.5)"><div style="background:#57c95f;padding:12px;color:#c8c8c8">Garage · Model S</div></div>' },
  { check: 'unreadable', bad: false, from: 'filter turns dark text white on a dark panel', html: '<div style="background:#111;padding:12px"><span style="filter:invert(1);color:#000">Garage · Model S</span></div>' },
  { check: 'unreadable', from: 'white value with a dark halo over a pale bar', bad: false, html: '<div style="background:#dfe9f5;padding:12px;color:#fff;text-shadow:0 0 3px rgba(0,0,0,0.75), 0 1px 2px rgba(0,0,0,0.5)">82%</div>' },
  { check: 'unreadable', from: 'LED text with a glow in its own colour', bad: false, html: '<div style="background:#0e0f12;padding:12px;color:#f59e0b;text-shadow:0 0 4px currentColor">Delayed 6 min</div>' },
  { check: 'unreadable', from: 'pink value with a light emboss line on a dark pill', bad: false, html: '<div style="background:#14161c;padding:12px;color:#e91e63;text-shadow:0 1px 0 rgba(255,255,255,0.7)">60°</div>' },
  { check: 'unreadable', from: 'dark text on a dark card', bad: true, html: '<div style="background:#2a2e35;padding:12px"><p style="color:#212121">Living Room · 72.4°</p></div>' },
  // Faint but readable: listed, never fails.
  { check: 'hard-to-read', from: 'pale grey label', bad: true, html: '<div style="color:#a3a8b8">Press me</div>' },
  { check: 'hard-to-read', bad: false, html: '<div style="color:#fff">Press me</div>' },
];

// House style: five modules agree, so the sixth stands out.
const same = Object.fromEntries(
  'abcde'.split('').map(k => [k, { titleSize: 16, titleWeight: 700, rowRadius: 16 }])
);
module.exports.house = [
  {
    all: { ...same, f: { titleSize: 20, titleWeight: 700, rowRadius: 10 } },
    module: 'f',
    off: ['titleSize', 'rowRadius'],
  },
  { all: { ...same, f: { titleSize: 15, titleWeight: 600 } }, module: 'f', off: [] },
  { all: { a: { titleSize: 16 }, f: { titleSize: 20 } }, module: 'f', off: [] },
];
