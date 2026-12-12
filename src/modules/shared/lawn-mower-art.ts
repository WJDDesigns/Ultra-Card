import { TemplateResult, html, nothing, svg } from 'lit';

export type MowerArtState = 'mowing' | 'docked' | 'paused' | 'returning' | 'error' | 'unknown';

export interface MowerArtOptions {
  /** Unique id fragment so gradients don't clash between cards. */
  uid: string;
  state: MowerArtState;
  /** Paint colour of the mower shell. */
  bodyColor: string;
  /** Status colour (LED strip, badges, dock lamp). */
  statusColor: string;
  /** Battery 0-100, or null when unknown. */
  battery: number | null;
  /** Docked and battery below 100. */
  charging: boolean;
  animate: boolean;
}

const SCENE_W = 240;
const SCENE_H = 112;
/** Crop the empty sky above the antenna / badges. */
const VIEW_TOP = 20;
const GROUND_Y = 88;
/** Where the wheels touch the ground. */
const CONTACT_Y = 94;

/** Dark chassis / tyre colours, shared by both themes. */
const CHASSIS = '#1e262a';
const TYRE = '#141a1d';

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function wheel(cx: number, cy: number, r: number, spokes: number, hub: string, cap: string) {
  const inner = r * 0.52;
  return svg`
    <g transform="translate(${cx} ${cy})">
      <circle r="${r}" fill="${TYRE}" />
      <circle r="${r - 1.1}" fill="none" stroke="#2c373c" stroke-width="2.2" stroke-dasharray="1.9 1.7" />
      <g class="uc-mow-wheel">
        <circle r="${inner}" fill="url(#${hub})" />
        ${Array.from({ length: spokes }, (_, i) => {
          const a = (i * 2 * Math.PI) / spokes;
          return svg`<line x1="${Math.cos(a) * inner * 0.32}" y1="${Math.sin(a) * inner * 0.32}" x2="${Math.cos(a) * inner * 0.92}" y2="${Math.sin(a) * inner * 0.92}" stroke="#37474F" stroke-width="${r > 8 ? 1.3 : 0.9}" stroke-linecap="round" />`;
        })}
        <circle r="${inner * 0.3}" fill="${cap}" />
      </g>
    </g>
  `;
}

/** The robot mower, drawn facing right with its origin at the ground contact centre. */
function mowerBody(gid: string, o: MowerArtOptions) {
  const active = o.state === 'mowing' || o.state === 'returning';
  const led = o.state === 'unknown' ? 'var(--divider-color, #666)' : o.statusColor;
  return svg`
    <ellipse cx="2" cy="1" rx="47" ry="3.6" fill="#000" opacity="0.28" />
    ${o.state === 'mowing'
      ? svg`<ellipse class="uc-mow-blade" cx="6" cy="-2.5" rx="24" ry="2.6" fill="${o.statusColor}" opacity="0.38" />`
      : nothing}
    <g class="uc-mow-chassis">
      <!-- Chassis + skirt -->
      <rect x="-44" y="-20" width="90" height="15" rx="7" fill="${CHASSIS}" />
      <!-- Shell -->
      <path d="M -47 -16 C -47 -32 -34 -45 -8 -47 L 16 -47 C 36 -46 48 -34 50 -18 C 50.5 -13 48 -11 44 -11 L -42 -11 C -45.5 -11 -47 -13 -47 -16 Z"
        fill="url(#${gid}-shell)" stroke="color-mix(in srgb, ${o.bodyColor} 55%, #000)" stroke-width="0.8" />
      <!-- Body crease and lower panel -->
      <path d="M -45 -21 C -20 -24 22 -24 48 -21" fill="none" stroke="#000" stroke-opacity="0.18" stroke-width="0.9" />
      <path d="M -45 -15 L 48 -15 C 48 -12.5 46.5 -11 44 -11 L -42 -11 C -44.5 -11 -45.5 -12.8 -45 -15 Z" fill="#000" opacity="0.16" />
      <!-- Shine -->
      <path d="M -37 -29 C -29 -40 -12 -44 8 -44.4" fill="none" stroke="#fff" stroke-opacity="0.5" stroke-width="2.2" stroke-linecap="round" />
      <path d="M 20 -44 C 30 -42.5 38 -38 42 -32" fill="none" stroke="#fff" stroke-opacity="0.22" stroke-width="1.4" stroke-linecap="round" />
      <!-- Front bumper + headlight -->
      <path d="M 44.5 -11.4 C 48.6 -12 50.2 -14.6 50 -18.6 L 48 -18.6 C 48 -15.6 46.8 -13.6 44 -13.2 Z" fill="${CHASSIS}" />
      <ellipse cx="47.2" cy="-25" rx="1.6" ry="2.4" fill="${active ? '#FFF8D6' : '#cfd8dc'}" opacity="${active ? 1 : 0.55}" />
      <!-- LED status strip -->
      <rect x="-14" y="-19" width="42" height="3.4" rx="1.7" fill="${led}" opacity="0.28" class="uc-mow-led-glow" />
      <rect x="-13" y="-18.3" width="40" height="2" rx="1" fill="${led}" class="uc-mow-led" />
      <!-- Top console: display + STOP button -->
      <path d="M -17 -46.4 C -15 -52.5 19 -52.5 21 -46.4 Z" fill="color-mix(in srgb, ${o.bodyColor} 45%, #111)" />
      <rect x="-8" y="-51" width="15" height="3.4" rx="1.2" fill="#0c1114" />
      <rect x="-6.6" y="-50.2" width="${clamp(((o.battery ?? 60) / 100) * 9, 1.2, 9)}" height="1.8" rx="0.6" fill="${led}" opacity="0.9" />
      <circle cx="13" cy="-49.2" r="2.5" fill="#E53935" stroke="#8a1c1c" stroke-width="0.6" />
      <circle cx="12.4" cy="-49.8" r="0.8" fill="#fff" opacity="0.55" />
      <!-- RTK / GPS antenna -->
      <line x1="-27" y1="-43" x2="-27" y2="-54" stroke="#37474F" stroke-width="1.6" stroke-linecap="round" />
      <ellipse cx="-27" cy="-55.6" rx="5.4" ry="2.2" fill="#37474F" />
      <ellipse cx="-27" cy="-56.3" rx="4.2" ry="1.2" fill="#546E7A" />
      <circle cx="-27" cy="-55.8" r="0.9" fill="${led}" class="uc-mow-gps" />
      <!-- Wheel arches -->
      <circle cx="-27" cy="-12" r="14.2" fill="${CHASSIS}" />
      <path d="M 26 -9 A 8 8 0 0 1 41 -9 Z" fill="${CHASSIS}" />
      ${wheel(-27, -12, 12, 5, `${gid}-hub`, o.bodyColor)}
      ${wheel(33.5, -6.8, 6.8, 3, `${gid}-hub`, '#90A4AE')}
    </g>
  `;
}

/** Grass clippings thrown out behind the mower while it cuts. */
function clippings() {
  const bits = [
    { x: -40, y: -6, r: 20, c: '#7CB342' },
    { x: -36, y: -4, r: -35, c: '#558B2F' },
    { x: -43, y: -3, r: 60, c: '#9CCC65' },
    { x: -38, y: -7, r: -10, c: '#689F38' },
    { x: -34, y: -5, r: 45, c: '#8BC34A' },
  ];
  return svg`<g class="uc-mow-clippings">
    ${bits.map(
      (b, i) =>
        svg`<g class="uc-mow-clip uc-mow-clip--${i}"><rect x="${b.x}" y="${b.y}" width="3.2" height="1.3" rx="0.6" fill="${b.c}" transform="rotate(${b.r} ${b.x + 1.6} ${b.y + 0.6})" /></g>`
    )}
  </g>`;
}

function dock(gid: string, o: MowerArtOptions) {
  const level = o.battery === null ? null : clamp(o.battery, 0, 100);
  const lampOn = o.state === 'docked' || o.state === 'returning';
  const barH = 14;
  const fillH = level === null ? 0 : Math.max(1, (level / 100) * barH);
  const barColor = level === null ? 'var(--divider-color, #666)' : level < 20 ? '#F44336' : level < 50 ? '#FFC107' : '#4CAF50';
  return svg`
    <g class="uc-mow-dock">
      <!-- Base plate / ramp -->
      <path d="M 5 96.5 L 5 92 C 5 90.6 6.2 89.6 7.6 89.6 L 108 89.6 L 116 96.5 Z" fill="url(#${gid}-plate)" stroke="color-mix(in srgb, var(--divider-color, #555) 80%, transparent)" stroke-width="0.7" />
      <path d="M 34 91.6 L 106 91.6" stroke="#000" stroke-opacity="0.18" stroke-width="0.8" stroke-dasharray="3 2.2" />
      <!-- Charging tower -->
      <rect x="7" y="42" width="27" height="50" rx="7.5" fill="url(#${gid}-tower)" stroke="color-mix(in srgb, var(--divider-color, #555) 85%, transparent)" stroke-width="0.8" />
      <path d="M 11 46 C 13 44.2 18 43.6 22 43.8" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="1.4" stroke-linecap="round" />
      <!-- Lamp -->
      <rect x="15" y="38.6" width="11" height="4" rx="2" fill="${lampOn ? o.statusColor : 'var(--divider-color, #555)'}" class="${lampOn && o.animate ? 'uc-mow-lamp' : ''}" />
      ${lampOn ? svg`<ellipse cx="20.5" cy="40.4" rx="10" ry="5" fill="${o.statusColor}" opacity="0.18" />` : nothing}
      <!-- Display: bolt + battery -->
      <rect x="11.5" y="50" width="18" height="30" rx="3.2" fill="#0d1215" />
      <path d="M 21.6 52.4 L 17.6 58.6 L 20.4 58.6 L 19.2 63.2 L 23.6 56.6 L 20.8 56.6 Z"
        fill="${o.charging ? '#FFC107' : 'var(--divider-color, #555)'}" class="${o.charging && o.animate ? 'uc-mow-bolt' : ''}" />
      <rect x="16.5" y="64.6" width="8" height="${barH}" rx="1.4" fill="none" stroke="#546E7A" stroke-width="0.9" />
      <rect x="19" y="63.4" width="3" height="1.4" rx="0.4" fill="#546E7A" />
      ${level !== null
        ? svg`<rect x="17.6" y="${64.6 + barH - fillH + 0.6}" width="5.8" height="${Math.max(0.6, fillH - 1.2)}" rx="0.8" fill="${barColor}" class="${o.charging && o.animate ? 'uc-mow-fill' : ''}" />`
        : nothing}
      <!-- Charging contacts -->
      <rect x="33.4" y="81" width="3.4" height="2" rx="0.7" fill="#C9A227" />
      <rect x="33.4" y="85" width="3.4" height="2" rx="0.7" fill="#C9A227" />
      ${o.charging && o.animate
        ? svg`<g class="uc-mow-spark"><circle cx="38.5" cy="84" r="1.3" fill="#FFE082" /><circle cx="38.5" cy="84" r="3.2" fill="#FFE082" opacity="0.25" /></g>`
        : nothing}
    </g>
  `;
}

function badge(o: MowerArtOptions, x: number, y: number) {
  if (o.state === 'paused') {
    return svg`<g class="uc-mow-badge" transform="translate(${x} ${y})">
      <circle r="7.5" fill="${o.statusColor}" />
      <rect x="-3" y="-3.6" width="2.2" height="7.2" rx="0.8" fill="#fff" />
      <rect x="0.8" y="-3.6" width="2.2" height="7.2" rx="0.8" fill="#fff" />
    </g>`;
  }
  if (o.state === 'error') {
    return svg`<g class="uc-mow-badge" transform="translate(${x} ${y})">
      <path d="M 0 -8 L 8.4 6.4 C 8.8 7.1 8.3 7.8 7.5 7.8 L -7.5 7.8 C -8.3 7.8 -8.8 7.1 -8.4 6.4 Z" fill="${o.statusColor}" stroke="#fff" stroke-opacity="0.6" stroke-width="0.6" />
      <rect x="-1.1" y="-3.6" width="2.2" height="6.4" rx="1" fill="#fff" />
      <circle cx="0" cy="5" r="1.2" fill="#fff" />
    </g>`;
  }
  if (o.state === 'docked' && !o.charging && o.battery !== null && o.battery >= 100) {
    return svg`<g transform="translate(${x} ${y})">
      <circle r="7" fill="#4CAF50" />
      <path d="M -3.2 0 L -0.8 2.4 L 3.4 -2.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    </g>`;
  }
  return nothing;
}

/**
 * Side-view robot mower scene: striped lawn, charging station and a detailed mower whose
 * pose and animation follow the lawn_mower state (mowing, returning, docked/charging,
 * paused, error).
 */
export function renderMowerArt(o: MowerArtOptions): TemplateResult {
  const gid = `uc-mow-${o.uid.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const showDock = o.state === 'docked' || o.state === 'returning';
  // Mower position and facing for each state.
  const pose =
    o.state === 'docked'
      ? { x: 86, flip: true }
      : o.state === 'returning'
        ? { x: 166, flip: true }
        : { x: 120, flip: false };
  const cls = ['uc-mow-art', `uc-mow-art--${o.state}`, o.animate ? 'uc-mow-anim' : '', o.charging ? 'uc-mow-art--charging' : '']
    .filter(Boolean)
    .join(' ');

  return html`<svg class="${cls}" viewBox="0 ${VIEW_TOP} ${SCENE_W} ${SCENE_H - VIEW_TOP}" aria-hidden="true">
    <defs>
      <linearGradient id="${gid}-shell" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="color-mix(in srgb, ${o.bodyColor} 62%, #fff)" />
        <stop offset="45%" stop-color="${o.bodyColor}" />
        <stop offset="100%" stop-color="color-mix(in srgb, ${o.bodyColor} 62%, #000)" />
      </linearGradient>
      <radialGradient id="${gid}-hub" cx="40%" cy="35%" r="70%">
        <stop offset="0%" stop-color="#ECEFF1" />
        <stop offset="100%" stop-color="#78909C" />
      </radialGradient>
      <linearGradient id="${gid}-tower" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="color-mix(in srgb, var(--primary-text-color, #fff) 22%, var(--card-background-color, #2b2b2b))" />
        <stop offset="100%" stop-color="color-mix(in srgb, var(--primary-text-color, #fff) 8%, var(--card-background-color, #2b2b2b))" />
      </linearGradient>
      <linearGradient id="${gid}-plate" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="color-mix(in srgb, var(--primary-text-color, #fff) 16%, var(--card-background-color, #2b2b2b))" />
        <stop offset="100%" stop-color="color-mix(in srgb, var(--primary-text-color, #fff) 5%, var(--card-background-color, #2b2b2b))" />
      </linearGradient>
      <linearGradient id="${gid}-soil" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000" stop-opacity="0" />
        <stop offset="100%" stop-color="#000" stop-opacity="0.22" />
      </linearGradient>
      <pattern id="${gid}-stripes" width="32" height="${SCENE_H}" patternUnits="userSpaceOnUse">
        <rect width="16" height="${SCENE_H}" fill="#66BB6A" fill-opacity="0.42" />
        <rect x="16" width="16" height="${SCENE_H}" fill="#43A047" fill-opacity="0.30" />
      </pattern>
      <pattern id="${gid}-tufts" width="16" height="10" patternUnits="userSpaceOnUse">
        <path d="M 2 10 Q 2.6 5 1.4 2 Q 3.6 5.4 3.8 10 Z" fill="#7CB342" />
        <path d="M 5 10 Q 6.4 4 8.4 1 Q 7.4 5.6 7 10 Z" fill="#558B2F" />
        <path d="M 10 10 Q 10.4 6 9.6 3.4 Q 12 6.4 12 10 Z" fill="#8BC34A" />
        <path d="M 13 10 Q 14.2 6.6 15.6 5 Q 15 7.6 15 10 Z" fill="#689F38" />
      </pattern>
      <linearGradient id="${gid}-fade" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#fff" stop-opacity="0" />
        <stop offset="12%" stop-color="#fff" stop-opacity="1" />
        <stop offset="88%" stop-color="#fff" stop-opacity="1" />
        <stop offset="100%" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
      <mask id="${gid}-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="${SCENE_W}" height="${SCENE_H}">
        <rect width="${SCENE_W}" height="${SCENE_H}" fill="url(#${gid}-fade)" />
      </mask>
    </defs>

    <!-- Lawn -->
    <g mask="url(#${gid}-mask)">
      <rect x="0" y="${GROUND_Y}" width="${SCENE_W}" height="${SCENE_H - GROUND_Y}" fill="#2E7D32" fill-opacity="0.16" />
      <g class="uc-mow-ground">
        <rect x="-64" y="${GROUND_Y}" width="${SCENE_W + 128}" height="${SCENE_H - GROUND_Y}" fill="url(#${gid}-stripes)" />
        <rect x="-64" y="${GROUND_Y - 6}" width="${SCENE_W + 128}" height="10" fill="url(#${gid}-tufts)" opacity="0.9" />
      </g>
      <rect x="0" y="${GROUND_Y}" width="${SCENE_W}" height="${SCENE_H - GROUND_Y}" fill="url(#${gid}-soil)" />
    </g>

    ${showDock ? dock(gid, o) : nothing}

    ${o.state === 'returning'
      ? svg`<g class="uc-mow-homing" fill="none" stroke="${o.statusColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          ${[0, 1, 2].map(i => svg`<path class="uc-mow-chev uc-mow-chev--${i}" d="M ${104 - i * 13} 70 L ${99 - i * 13} 74 L ${104 - i * 13} 78" />`)}
        </g>`
      : nothing}

    <!-- Mower -->
    <g transform="translate(${pose.x} ${CONTACT_Y})${pose.flip ? ' scale(-1 1)' : ''}">
      <g class="uc-mow-body">
        ${mowerBody(gid, o)}
        ${o.state === 'mowing' ? clippings() : nothing}
      </g>
    </g>

    <!-- Foreground grass in front of the wheels -->
    <g mask="url(#${gid}-mask)">
      <g class="uc-mow-ground">
        <rect x="-64" y="${CONTACT_Y - 3}" width="${SCENE_W + 128}" height="6" fill="url(#${gid}-tufts)" opacity="0.75" />
      </g>
    </g>

    ${badge(o, pose.x + (pose.flip ? -30 : 30), CONTACT_Y - 64)}
  </svg>`;
}

export const MOWER_ART_STYLES = `
  .uc-mow-art { display:block; width:100%; max-width:340px; height:auto; margin: 2px auto 8px; overflow:visible; }
  .uc-mow-art .uc-mow-wheel { transform-box: fill-box; transform-origin: center; }
  .uc-mow-art .uc-mow-body { transform-box: fill-box; transform-origin: 50% 100%; }
  .uc-mow-art--unknown .uc-mow-body { opacity: .45; filter: grayscale(1); }

  .uc-mow-anim.uc-mow-art--mowing .uc-mow-ground { animation: uc-mow-scroll 1.3s linear infinite; }
  .uc-mow-anim.uc-mow-art--mowing .uc-mow-wheel { animation: uc-mow-spin .9s linear infinite; }
  .uc-mow-anim.uc-mow-art--mowing .uc-mow-body { animation: uc-mow-bob .45s ease-in-out infinite alternate; }
  .uc-mow-anim.uc-mow-art--mowing .uc-mow-blade { animation: uc-mow-blade .25s linear infinite alternate; }
  .uc-mow-anim.uc-mow-art--mowing .uc-mow-led,
  .uc-mow-anim.uc-mow-art--mowing .uc-mow-gps { animation: uc-mow-pulse 1.6s ease-in-out infinite; }
  .uc-mow-anim .uc-mow-clip { opacity: 0; animation: uc-mow-clip 1.1s ease-out infinite; }
  .uc-mow-anim .uc-mow-clip--1 { animation-delay: .22s; }
  .uc-mow-anim .uc-mow-clip--2 { animation-delay: .44s; }
  .uc-mow-anim .uc-mow-clip--3 { animation-delay: .66s; }
  .uc-mow-anim .uc-mow-clip--4 { animation-delay: .88s; }

  .uc-mow-anim.uc-mow-art--returning .uc-mow-wheel { animation: uc-mow-spin 1.1s linear infinite; }
  .uc-mow-anim.uc-mow-art--returning .uc-mow-body { animation: uc-mow-bob .55s ease-in-out infinite alternate; }
  .uc-mow-anim.uc-mow-art--returning .uc-mow-led { animation: uc-mow-pulse 1.2s ease-in-out infinite; }
  .uc-mow-anim .uc-mow-chev { animation: uc-mow-chev 1.2s ease-in-out infinite; opacity: .2; }
  .uc-mow-anim .uc-mow-chev--1 { animation-delay: .2s; }
  .uc-mow-anim .uc-mow-chev--2 { animation-delay: .4s; }

  .uc-mow-anim.uc-mow-art--charging .uc-mow-led,
  .uc-mow-anim.uc-mow-art--charging .uc-mow-led-glow { animation: uc-mow-pulse 2.6s ease-in-out infinite; }
  .uc-mow-anim .uc-mow-bolt { animation: uc-mow-pulse 1.4s ease-in-out infinite; }
  .uc-mow-anim .uc-mow-fill { animation: uc-mow-pulse 2s ease-in-out infinite; }
  .uc-mow-anim .uc-mow-spark { animation: uc-mow-pulse .9s ease-in-out infinite; }
  .uc-mow-anim .uc-mow-lamp { animation: uc-mow-pulse 3s ease-in-out infinite; }

  .uc-mow-anim.uc-mow-art--paused .uc-mow-badge { animation: uc-mow-pulse 1.6s ease-in-out infinite; }
  .uc-mow-anim.uc-mow-art--error .uc-mow-body { animation: uc-mow-shake 2.4s ease-in-out infinite; }
  .uc-mow-anim.uc-mow-art--error .uc-mow-badge,
  .uc-mow-anim.uc-mow-art--error .uc-mow-led { animation: uc-mow-pulse .9s ease-in-out infinite; }

  @keyframes uc-mow-scroll { from { transform: translateX(0); } to { transform: translateX(-32px); } }
  @keyframes uc-mow-spin { to { transform: rotate(360deg); } }
  @keyframes uc-mow-bob { from { transform: translateY(0); } to { transform: translateY(-1.2px); } }
  @keyframes uc-mow-blade { from { opacity: .18; } to { opacity: .5; } }
  @keyframes uc-mow-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
  @keyframes uc-mow-clip {
    0% { opacity: 0; transform: translate(0, 0); }
    15% { opacity: 1; }
    100% { opacity: 0; transform: translate(-16px, -14px); }
  }
  @keyframes uc-mow-chev { 0%, 100% { opacity: .2; } 50% { opacity: 1; } }
  @keyframes uc-mow-shake {
    0%, 70%, 100% { transform: rotate(0); }
    74% { transform: rotate(-2deg); }
    80% { transform: rotate(2deg); }
    86% { transform: rotate(-1.5deg); }
    92% { transform: rotate(1deg); }
  }

  @media (prefers-reduced-motion: reduce) {
    .uc-mow-art * { animation: none !important; }
  }
`;
