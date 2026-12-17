/**
 * UC Studio – a full-page dashboard editor inside the Ultra Card sidebar page.
 *
 * The page on the canvas is drawn by Home Assistant's own view element, so it
 * looks exactly like the live dashboard. Studio adds selection, a settings
 * panel that follows what is selected, and a draft that only reaches the real
 * dashboard on Publish.
 */
import { LitElement, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import yaml from 'js-yaml';
import type { HomeAssistant } from '../ha/types';
import { localize, onLocaleLoaded } from '../localize/localize';
import { studioStyles } from './studio-styles';
import { ucCloudAuthService } from '../services/uc-cloud-auth-service';
import { CORE_MANIFESTS, MODULE_CATEGORIES } from '../modules/module-manifest-data';
import { styleMap } from 'lit/directives/style-map.js';
import {
  cardLabel as fsCardLabel,
  effectiveCanvasWidth,
  flattenSectionsToCards,
  readFreeSpaceOptions,
} from '../freespace/uc-freespace-config';
import {
  StudioHistory,
  cardIcon,
  cardLabel,
  cardTypeLabel,
  defaultInsertList,
  getAt,
  insertAt,
  isUltraCardType,
  listViewCards,
  moveBy,
  removeAt,
  setAt,
  type ConfigPath,
  type Loose,
  type StudioCardRef,
  backgroundKind,
  ultraCardName,
  hexToRgb,
  moveTo,
  parseGradient,
  rgbToHex,
  sectionName,
  type BackgroundKind,
  groupModulesForAdd,
  type AddModuleItem,
  containerModule,
  groupLabel,
  moduleAsCard,
  moveCardIntoContainer,
  moveModule,
  moduleAt,
  moduleSlots,
  firstSlot,
  singleModule,
  soloCard,
  withSoloModule,
  CARD_ROOT,
  cardModules,
  ultraCardsAmong,
  GROUP_LOOK_KEYS,
  sharedCardValue,
  patchUltraCards,
  addToSlot,
  cardAsModules,
  countInside,
  removeIndices,
  takeChildOut,
  uniqueGroupName,
} from './studio-config';
import { diffDashboards, type StudioChange } from './studio-diff';
import {
  addCardColumn,
  addCardRow,
  columnWeights,
  duplicateCardColumn,
  duplicateCardRow,
  layoutsFor,
  moveCardColumn,
  moveCardRow,
  partKey,
  removeCardColumn,
  removeCardRow,
  setRowLayout,
  MAX_COLUMNS,
  type CardPart,
} from './studio-parts';
import { loadedCardInfo, studioMismatch } from './studio-protocol';
import {
  convertPage,
  pageKind,
  screenQuery,
  screenSizesOf,
  SCREEN_SIZES,
  type PageKind,
  type ScreenSize,
} from './studio-page-type';
import {
  createCardEditor,
  ensureCodeEditor,
  ensureLovelaceLoaded,
  listDashboards,
  loadDashboardConfig,
  loadDashboardResources,
  saveDashboardConfig,
  stubCardConfig,
  type StudioDashboard,
  loadRestorePoints,
  saveRestorePoints,
  createDashboard,
  deleteDashboard,
  newDashboardPath,
  readGeneratedConfig,
  updateDashboard,
  type DashboardFields,
} from './studio-ha';

type Layout = 'wide' | 'mid' | 'narrow';
type Device = 'desktop' | 'tablet' | 'phone';
type Fly = 'layers' | 'add' | 'history' | 'settings';

/** Preferences kept in this browser. The canvas ones are shared with FreeSpace. */
const PREF_KEYS = {
  smartGuides: 'ultra-card:freespace:smart-guides',
  snap: 'ultra-card:freespace:snap',
  canvasLook: 'ultra-card:freespace:canvas-look',
  hoverOutline: 'uc-studio:pref:hover-outline',
  selectOnAdd: 'uc-studio:pref:select-on-add',
} as const;

const readPref = (key: string): boolean => {
  try {
    return window.localStorage?.getItem(key) !== 'off';
  } catch {
    return true;
  }
};

const writePref = (key: string, on: boolean): void => {
  try {
    window.localStorage?.setItem(key, on ? 'on' : 'off');
  } catch {
    /* blocked storage: the setting holds for this visit */
  }
};

const readGridLook = (): 'dots' | 'lines' | 'none' => {
  try {
    const style = JSON.parse(window.localStorage?.getItem(PREF_KEYS.canvasLook) || 'null')?.style;
    return style === 'lines' || style === 'none' ? style : 'dots';
  } catch {
    return 'dots';
  }
};
type Rebuild = 'none' | 'soon' | 'now';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface RestorePoint {
  at: number;
  config: unknown;
}

interface Toast {
  text: string;
  icon?: string;
  action?: string;
  run?: () => void;
}

const DEVICE_WIDTH: Record<Device, string> = { desktop: '100%', tablet: '834px', phone: '390px' };
const FREESPACE_TYPE = 'custom:ultra-freespace-view';

type FsBreakpoint = 'desktop' | 'laptop' | 'tablet' | 'phone';
interface FsLayer {
  index: number;
  name: string;
  type: string;
  hidden: boolean;
  locked: boolean;
  grouped: boolean;
  group?: string;
  off: boolean;
}
/** Where a row dragged in Layers would land. */
type LayerDrop =
  | { kind: 'card'; index: number; inside: boolean }
  | { kind: 'group'; id: string }
  | { kind: 'child'; card: number; rel: ConfigPath; inside: boolean }
  | { kind: 'slot'; card: number; slot: ConfigPath };
/** What a FreeSpace page tells Studio about itself (event `uc-fs-state`). */
interface FsState {
  editing: boolean;
  breakpoint: FsBreakpoint;
  custom: boolean;
  selection: number[];
  count: number;
  sel: FsSel | null;
  pinsActive: boolean;
  grouped: boolean;
  canPaste: boolean;
  layers: FsLayer[];
  /** Canvas tools (cards from Studio protocol 2 on). */
  tools?: FsTools;
}
interface FsTools {
  hand: boolean;
  multi: boolean;
  canvas: boolean;
  shortcuts: boolean;
  stacked: boolean;
  zoom: number;
  canZoom: boolean;
  canZoomOut: boolean;
  canZoomIn: boolean;
  grid: boolean;
  copyFrom: FsBreakpoint[];
}
/** Place and size of the one selected FreeSpace card. */
interface FsSel {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  auto_h: boolean;
  keep_ratio: boolean;
  locked: boolean;
  hidden: boolean;
  pin: 'left' | 'center' | 'right' | 'stretch';
}
interface DropTarget {
  list: ConfigPath;
  index: number;
  rect: Rect;
}
const FS_SIZES: Array<{ id: FsBreakpoint; icon: string; label: string }> = [
  { id: 'desktop', icon: 'mdi:monitor', label: 'Desktop' },
  { id: 'laptop', icon: 'mdi:laptop', label: 'Laptop' },
  { id: 'tablet', icon: 'mdi:tablet', label: 'Tablet' },
  { id: 'phone', icon: 'mdi:cellphone', label: 'Phone' },
];
type Rect4 = { x: number; y: number; w: number; h: number };
const BG_KINDS: Array<{ id: BackgroundKind; icon: string; label: string }> = [
  { id: 'none', icon: 'mdi:cancel', label: 'None' },
  { id: 'color', icon: 'mdi:palette', label: 'Colour' },
  { id: 'gradient', icon: 'mdi:gradient-vertical', label: 'Gradient' },
  { id: 'image', icon: 'mdi:image-outline', label: 'Picture' },
  { id: 'css', icon: 'mdi:code-braces', label: 'Custom' },
];
const GRADIENT_DIRECTIONS = ['to bottom', 'to right', 'to bottom right', 'to top right'];
const IMAGE_SELECTOR = { media: { accept: ['image/*'], image_upload: true, clearable: true } };
type MenuItem = (
  icon: string,
  label: string,
  fn: () => void,
  opts?: { hint?: string; disabled?: boolean; danger?: boolean }
) => TemplateResult;
const OPEN_KEY = 'uc-studio:open';
const PANEL_W_KEY = 'uc-studio:panel-width';
const draftKey = (urlPath: string | null): string => `uc-studio:draft:${urlPath ?? '_default'}`;
const restoreKey = (urlPath: string | null): string => `uc-studio:restore:${urlPath ?? '_default'}`;
const MAX_RESTORE_POINTS = 5;

const ADD_TYPES: Array<{ type: string; icon: string; label: string }> = [
  { type: 'tile', icon: 'mdi:square-rounded', label: 'Tile' },
  { type: 'button', icon: 'mdi:gesture-tap-button', label: 'Button' },
  { type: 'entities', icon: 'mdi:format-list-bulleted', label: 'Entities' },
  { type: 'heading', icon: 'mdi:format-header-1', label: 'Heading' },
  { type: 'markdown', icon: 'mdi:language-markdown', label: 'Markdown' },
  { type: 'gauge', icon: 'mdi:gauge', label: 'Gauge' },
  { type: 'sensor', icon: 'mdi:chart-bell-curve', label: 'Sensor' },
  { type: 'weather-forecast', icon: 'mdi:weather-partly-cloudy', label: 'Weather' },
  { type: 'thermostat', icon: 'mdi:thermostat', label: 'Thermostat' },
  { type: 'media-control', icon: 'mdi:play-circle', label: 'Media' },
  { type: 'picture', icon: 'mdi:image', label: 'Picture' },
  { type: 'map', icon: 'mdi:map', label: 'Map' },
  { type: 'history-graph', icon: 'mdi:chart-line', label: 'History graph' },
  { type: 'area', icon: 'mdi:texture-box', label: 'Area' },
  { type: 'vertical-stack', icon: 'mdi:view-agenda', label: 'Vertical stack' },
  { type: 'horizontal-stack', icon: 'mdi:view-column', label: 'Horizontal stack' },
  { type: 'grid', icon: 'mdi:view-grid', label: 'Grid' },
];

const samePath = (a: ConfigPath | null, b: ConfigPath | null): boolean =>
  !!a && !!b && a.length === b.length && a.every((seg, i) => seg === b[i]);

const pathKey = (p: ConfigPath): string => p.join('/');

function hashString(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return String(h);
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value) ?? '';
  } catch {
    return '';
  }
}

/** Every `hui-card` under `root`, through shadow roots, in page order. */
function collectCardElements(root: Node, out: HTMLElement[], budget = { left: 40000 }): void {
  const kids: Element[] = [];
  if (root instanceof Element && root.shadowRoot)
    kids.push(...Array.from(root.shadowRoot.children));
  if ('children' in root) kids.push(...Array.from((root as Element).children));
  for (const el of kids) {
    if (budget.left-- <= 0) return;
    if (el.localName === 'hui-card') out.push(el as HTMLElement);
    if (el.localName === 'svg' || el.localName === 'style') continue;
    collectCardElements(el, out, budget);
  }
}

export class UcStudio extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ reflect: true }) public layout: Layout = 'wide';
  /** A touch screen: controls grow to finger size. */
  @property({ type: Boolean, reflect: true }) public touch =
    typeof window !== 'undefined' &&
    ((window.matchMedia?.('(any-pointer: coarse)').matches ?? false) ||
      navigator.maxTouchPoints > 0);

  @state() private _dashboards: StudioDashboard[] | null = null;
  @state() private _dash: StudioDashboard | null = null;
  @state() private _load: 'loading' | 'ready' | 'generated' | 'error' = 'loading';
  @state() private _loadError = '';
  @state() private _draft: Loose = null;
  @state() private _published: Loose = null;
  /** The "What changed" list before publishing is open. */
  @state() private _review = false;
  @state() private _view = 0;
  /** Right-click menu: where it opens and what it acts on. */
  @state() private _menu: {
    x: number;
    y: number;
    path: ConfigPath | null;
    section?: number;
    /** A group row in Layers. */
    group?: string;
    /** Where the pointer was, in window coordinates. */
    cx?: number;
    cy?: number;
  } | null = null;
  @state() private _arrangeOpen = true;
  @state() private _fsStale = false;
  @state() private _copyFromOpen = false;
  private _fsAutoPhone = '';
  private _draftSaveFailed = false;
  private _placeAmendUntil = 0;
  @state() private _keysOpen = false;
  /** A section whose visibility is being edited (in a small window). */
  @state() private _visSection: number | null = null;
  /** New dashboard, or the settings of one, in a small window on the home screen. */
  @state() private _dashEdit: {
    dash: StudioDashboard | null;
    title: string;
    icon: string;
    show_in_sidebar: boolean;
    require_admin: boolean;
    sure: boolean;
    busy: boolean;
    error: string;
  } | null = null;
  /** Copying the layout Home Assistant made for an automatic dashboard. */
  @state() private _copying = false;
  /** People who can sign in, for "Only for these people" (admins only). */
  @state() private _users: Array<{ id: string; name: string }> | null = null;
  /** Card and Studio come from releases that don't fit together. */
  @state() private _mismatch: ReturnType<typeof studioMismatch> = null;
  private _fsWatch: number | undefined;
  private _fsWatchFor = '';
  @state() private _bgKind: BackgroundKind | null = null;
  @state() private _drop: DropTarget | null = null;
  @state() private _ghost: { x: number; y: number; label: string } | null = null;
  @state() private _rowDrop: { key: string; after: boolean } | null = null;
  private _cardDrag: {
    path: ConfigPath;
    x: number;
    y: number;
    active: boolean;
    slots: Array<{ path: ConfigPath; el: HTMLElement }>;
  } | null = null;
  private _rowDrag: ConfigPath | null = null;
  /** A tile being dragged out of the Add list. */
  private _addDrag: {
    make: () => Promise<Record<string, Loose>>;
    label: string;
    x: number;
    y: number;
    active: boolean;
    slots: Array<{ path: ConfigPath; el: HTMLElement }>;
    /** Container cards on a FreeSpace page the tile can be dropped into. */
    boxes: Array<{ index: number; el: HTMLElement }>;
  } | null = null;
  /** The container card an Add tile is hovering over. */
  @state() private _dropIn: { index: number; rect: Rect; name: string } | null = null;
  private _skipClick = false;
  /** media-source wallpapers, resolved to a real address. */
  @state() private _bgResolved: Record<string, string> = {};
  private _bgPending = new Set<string>();
  private _fsEditFor: boolean | undefined;
  /** Live layers, size and selection of the open FreeSpace page. */
  @state() private _fs: FsState | null = null;
  @state() private _layerDrag: {
    card: number;
    child?: ConfigPath;
    drop: LayerDrop | null;
  } | null = null;
  /** Folded rows in Layers: `g:<group>` and `c:<card index>`. */
  @state() private _folded = new Set<string>();
  /** The group whose name is being typed. */
  @state() private _renaming: string | null = null;
  /** The pointer is over the left flyout (Layers, Add…). */
  private _inFly = false;
  /** The child picked inside the selected container card. */
  @state() private _childSel: ConfigPath | null = null;
  /** The old row and column builder, asked for by name on a card with several modules. */
  @state() private _oldBuilder = false;
  /** Layers lives at the top of the right sidebar (not on phones): open or folded, and how tall. */
  @state() private _layersOpen = (() => {
    try {
      return localStorage.getItem('uc-studio:layers-open') !== '0';
    } catch {
      return true;
    }
  })();
  @state() private _layersH: number | null = (() => {
    try {
      const v = Number(localStorage.getItem('uc-studio:layers-h'));
      return v > 0 ? v : null;
    } catch {
      return null;
    }
  })();
  /** The card the next pick in Add goes into, as one more module (null: a card of its own). */
  @state() private _addToCard: number | null = null;
  /** With `_addToCard`: the column (a module list of the card) the next pick goes into. */
  private _addToSlot: ConfigPath | null = null;
  /** The row or column picked in the card map (`key` names the card it belongs to). */
  @state() private _partSel: (CardPart & { key: string }) | null = null;
  @state() private _partHover: CardPart | null = null;
  @state() private _partRect: Rect | null = null;
  @state() private _partHoverRect: Rect | null = null;
  /** A module chip being dragged in the card map. */
  @state() private _mapDrag: {
    rel: ConfigPath;
    x: number;
    y: number;
    label: string;
    icon: string;
    drop: { slot: ConfigPath; index: number } | null;
  } | null = null;
  private _mapMoved = false;
  /** A row or column being dragged in the card map; `to` is where it would be put. */
  @state() private _partDrag: {
    part: CardPart;
    x: number;
    y: number;
    label: string;
    to: number | null;
  } | null = null;
  private _partHost: { key: string; el: HTMLElement } | null = null;
  @state() private _clip: Record<string, Loose> | null = null;
  @state() private _sel: ConfigPath | null = null;
  @state() private _hover: ConfigPath | null = null;
  @state() private _device: Device = 'desktop';
  @state() private _preview = false;
  /** Home Assistant's sidebar is tucked away for more room. */
  @state() private _roomy = false;
  @state() private _fly: Fly | null = null;
  @state() private _sheet = false;
  /** Phone drawer height in px, set by dragging its handle (null = default). */
  @state() private _sheetH: number | null = (() => {
    const v = Number(localStorage.getItem('uc-studio:sheet-h'));
    return v > 0 ? v : null;
  })();
  @state() private _sheetDrag = false;
  @state() private _code = false;
  /** The tab open in the right panel. 'main' is the card's own settings. */
  @state() private _ptab = 'main';
  /** What the Ultra Card editor says about the selected card: one module, and its tabs. */
  @state() private _modInfo: { single: boolean; tabs: string[] } = { single: false, tabs: [] };
  @state() private _codeText = '';
  @state() private _codeError = '';
  /** HA's own code editor is loaded (else the plain box is used). */
  @state() private _haCode = !!customElements.get('ha-code-editor');
  @state() private _toast: Toast | null = null;
  @state() private _publishing = false;
  @state() private _conflict = false;
  @state() private _selRect: Rect | null = null;
  @state() private _hoverRect: Rect | null = null;
  @state() private _addQuery = '';
  @state() private _prefs = {
    smartGuides: readPref(PREF_KEYS.smartGuides),
    snap: readPref(PREF_KEYS.snap),
    hoverOutline: readPref(PREF_KEYS.hoverOutline),
    selectOnAdd: readPref(PREF_KEYS.selectOnAdd),
    grid: readGridLook(),
  };
  @state() private _addFilter: 'all' | 'free' | 'pro' = 'all';
  @state() private _editor: 'loading' | 'ready' | 'none' = 'loading';
  @state() private _panelWidth = 440;
  @state() private _tight = false;
  /** The person set the panel width themselves (dragged it, or it was remembered). */
  private _panelUser = false;
  @state() private _dragging = false;
  @state() private _restorePoints: RestorePoint[] = [];

  private _history = new StudioHistory<Loose>(null);
  private _publishedJson = '';
  private _cardRefs: StudioCardRef[] = [];
  private _cardRefsFor: unknown = undefined;
  private _cardRefsView = -1;
  /** Configs a rendered card may still hold after an edit, mapped to their path. */
  private _aliases = new WeakMap<object, string>();
  private _viewEl: Loose = null;
  private _containerEl: Loose = null;
  private _lovelaceFor: unknown = undefined;
  /** The draft the page was last built from (for small, section-only updates). */
  private _handed: Loose = null;
  private _viewFor = -1;
  private _rebuildTimer: number | undefined;
  private _selEl: HTMLElement | null = null;
  private _hoverEl: HTMLElement | null = null;
  private _ringTimer: number | undefined;
  private _toastTimer: number | undefined;
  private _persistTimer: number | undefined;
  private _lastCommitKey = '';
  private _lastCommitAt = 0;
  private _editorEl: Loose = null;
  private _editorKey = '';
  private _editorToken = 0;
  private _editorDraft: unknown = undefined;
  private _editorMountedAt = 0;
  private _lastPanelGesture = 0;
  private _codeFor: unknown = undefined;
  private _codeKey = '';
  private _resizeObs: ResizeObserver | undefined;
  private _localeUnsub: (() => void) | undefined;
  private _openToken = 0;
  private _booted = false;

  static override styles = studioStyles;

  // ───────────────────────── lifecycle ─────────────────────────

  override connectedCallback(): void {
    super.connectedCallback();
    this._localeUnsub = onLocaleLoaded(() => this.requestUpdate());
    this._resizeObs = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width ?? this.offsetWidth;
      if (!w) return;
      const next: Layout = w < 720 ? 'narrow' : w < 1180 ? 'mid' : 'wide';
      // Not much room for three columns: slimmer side panels leave more for the page.
      this.toggleAttribute('tight', w >= 1180 && w < 1400);
      this._tight = w >= 1180 && w < 1400;
      if (next !== this.layout) {
        this.layout = next;
        if (next !== 'narrow' && this._fly === 'layers') this._fly = null;
      }
      this._placeRings();
    });
    this._resizeObs.observe(this);
    window.addEventListener('keydown', this._onKeydown, true);
    try {
      const w = Number(localStorage.getItem(PANEL_W_KEY));
      if (w >= 320 && w <= 900) {
        this._panelWidth = w;
        this._panelUser = true;
      }
    } catch {
      /* ignore */
    }
    this._ringTimer = window.setInterval(() => this._placeRings(), 400);
    try {
      this._roomy = !!sessionStorage.getItem(UcStudio._ROOM_KEY);
    } catch {
      /* ignore */
    }
    window.addEventListener('pagehide', this._restoreSidebar);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._cancelLongPress();
    this._localeUnsub?.();
    this._resizeObs?.disconnect();
    window.removeEventListener('keydown', this._onKeydown, true);
    window.clearInterval(this._ringTimer);
    window.clearTimeout(this._toastTimer);
    window.clearTimeout(this._rebuildTimer);
    window.removeEventListener('pagehide', this._restoreSidebar);
    if (this._roomy) this._restoreSidebar();
    this._flushPersist();
  }

  protected override willUpdate(changed: PropertyValues): void {
    // Away from phones Layers is part of the right sidebar, never a flyout.
    if (this._fly === 'layers' && this.layout !== 'narrow') {
      this._fly = null;
      this._layersOpen = true;
    }
    if (changed.has('hass') && this.hass && !this._booted) {
      this._booted = true;
      void this._boot();
    }
    if (this._code && this._draft) {
      const key = this._sel ? `c:${pathKey(this._sel)}` : `v:${this._view}`;
      if (this._codeFor !== this._draft || this._codeKey !== key) {
        this._codeFor = this._draft;
        this._codeKey = key;
        this._codeText = this._dumpYaml(this._codeTarget());
        this._codeError = '';
      }
    }
  }

  /** Measure the open menu and pull it back inside Studio if any side sticks out. */
  private _keepMenuOnScreen(): void {
    const menu = this._menu;
    const el = this.renderRoot.querySelector('.menu') as HTMLElement | null;
    if (!menu || !el) return;
    // Where the menu really is on screen. Its top-left corner is right even mid pop-in
    // animation; its size is not, so that comes from offsetWidth/Height.
    const r = el.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const margin = 8;
    const wantX = Math.max(margin, Math.min(menu.cx ?? r.left, window.innerWidth - w - margin));
    const wantY = Math.max(margin, Math.min(menu.cy ?? r.top, window.innerHeight - h - margin));
    const dx = Math.round(wantX - r.left);
    const dy = Math.round(wantY - r.top);
    if (dx || dy) this._menu = { ...menu, x: menu.x + dx, y: menu.y + dy };
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has('_menu') && this._menu) this._keepMenuOnScreen();
    if (this._dash && this._load === 'ready') {
      this._syncView(changed.has('hass'));
      void this._syncEditor(changed.has('hass'));
    }
    if (
      changed.has('_sel') ||
      changed.has('_draft') ||
      changed.has('_view') ||
      changed.has('_device')
    ) {
      requestAnimationFrame(() => this._placeRings());
    }
    const watch = `${this._dash?.urlPath}|${this._view}|${this._fsEdit()}|${this._load}`;
    if (watch !== this._fsWatchFor) {
      this._fsWatchFor = watch;
      this._watchFreeSpace();
    }
    if (changed.has('_view') || changed.has('_draft') || changed.has('layout')) {
      if (changed.has('_view'))
        this.renderRoot
          .querySelector('.page-tab.active')
          ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      this._fadePages();
    }
  }

  private _t(key: string, fallback: string): string {
    return localize(`studio.${key}`, this.hass?.locale?.language ?? 'en', fallback);
  }

  /** A card's name for people: its own title, else the entity's name, else its type. */
  private _label(card: Record<string, Loose> | undefined | null): string {
    if (!card) return '';
    if (isUltraCardType(card.type)) {
      const box = containerModule(card);
      if (box) return this._moduleLabel(box);
      return ultraCardName(card) || fsCardLabel(card, this.hass?.states).name;
    }
    const label = cardLabel(card);
    if (typeof card.entity === 'string' && label === card.entity) {
      const name = this.hass?.states?.[card.entity]?.attributes?.friendly_name;
      if (typeof name === 'string' && name) return name;
    }
    return label;
  }

  private _fire(open: boolean): void {
    this.dispatchEvent(
      new CustomEvent('studio-open-changed', { detail: { open }, bubbles: true, composed: true })
    );
  }

  // ───────────────────────── home ─────────────────────────

  private async _boot(): Promise<void> {
    const list = await listDashboards(this.hass);
    this._dashboards = list;
    let wanted: string | null | undefined;
    let wantedView: string | null = null;
    try {
      const params = new URLSearchParams(location.search);
      const fromUrl = params.get('studio');
      wantedView = params.get('view');
      const stored = sessionStorage.getItem(OPEN_KEY);
      const raw = fromUrl ?? stored;
      if (raw !== null) wanted = raw === '_default' ? null : raw;
      if (fromUrl !== null) {
        // The link did its job; a reload should not jump back to it.
        params.delete('studio');
        params.delete('view');
        const rest = params.toString();
        history.replaceState(history.state, '', `${location.pathname}${rest ? `?${rest}` : ''}`);
      }
    } catch {
      /* ignore */
    }
    if (wanted !== undefined) {
      const dash = list.find(d => d.urlPath === wanted);
      if (dash) void this._open(dash, wantedView);
    }
  }

  private _hasLocalDraft(d: StudioDashboard): boolean {
    try {
      return !!localStorage.getItem(draftKey(d.urlPath));
    } catch {
      return false;
    }
  }

  private async _open(dash: StudioDashboard, wantedView: string | null = null): Promise<void> {
    const token = ++this._openToken;
    this._dash = dash;
    this._load = 'loading';
    this._loadError = '';
    this._draft = null;
    this._sel = null;
    this._hover = null;
    this._view = 0;
    this._preview = false;
    this._code = false;
    this._conflict = false;
    this._fly = null;
    this._sheet = false;
    this._fire(true);
    try {
      sessionStorage.setItem(OPEN_KEY, dash.urlPath ?? '_default');
    } catch {
      /* ignore */
    }

    const [ready, , , loaded] = await Promise.all([
      ensureLovelaceLoaded(),
      // The card forms take their labels from the dashboard editor's strings.
      Promise.resolve((this.hass as Loose).loadFragmentTranslation?.('lovelace')).catch(
        () => undefined
      ),
      loadDashboardResources(this.hass),
      loadDashboardConfig(this.hass, dash.urlPath, false),
    ]);
    if (token !== this._openToken) return;

    if (loaded.kind === 'generated') {
      this._load = 'generated';
      return;
    }
    if (loaded.kind === 'error') {
      this._load = 'error';
      this._loadError = loaded.message;
      return;
    }
    if (!ready) {
      this._load = 'error';
      this._loadError = this._t(
        'error_no_view',
        "Home Assistant's dashboard code did not load in this tab. Reload the page and try again."
      );
      return;
    }

    this._published = loaded.config;
    this._publishedJson = safeJson(loaded.config);
    this._history = new StudioHistory<Loose>(loaded.config);
    this._draft = loaded.config;
    this._aliases = new WeakMap();
    this._restorePoints = this._readRestorePoints();
    void this._syncRestorePoints(dash, token);
    if (wantedView) {
      const views: Loose[] = Array.isArray(loaded.config.views) ? loaded.config.views : [];
      const byPath = views.findIndex(v => v?.path === wantedView);
      const byIndex = /^\d+$/.test(wantedView) ? Number(wantedView) : -1;
      const index = byPath >= 0 ? byPath : byIndex;
      if (index >= 0 && index < views.length) this._view = index;
    }
    this._load = 'ready';
    this._restoreLocalDraft();
    this._checkCard();
    // Fetch the card settings while the person looks at the page, so the first
    // click on a card opens its settings without the wait.
    const idle =
      (window as Loose).requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1200));
    idle(() => {
      try {
        void (customElements.get('ultra-card') as Loose)
          ?.getConfigElement?.()
          ?.catch?.(() => undefined);
      } catch {
        /* the settings load on the first click instead */
      }
    });
    // The card can finish loading a moment after the dashboard resources.
    window.setTimeout(() => this._checkCard(), 4000);
  }

  private _checkCard(): void {
    this._mismatch = studioMismatch(loadedCardInfo());
  }

  private _close(): void {
    this._flushPersist();
    this._openToken++;
    this._teardownView();
    this._dash = null;
    this._draft = null;
    this._sel = null;
    this._toast = null;
    try {
      sessionStorage.removeItem(OPEN_KEY);
    } catch {
      /* ignore */
    }
    this._fire(false);
    void listDashboards(this.hass).then(list => {
      this._dashboards = list;
    });
  }

  private _renderHome(): TemplateResult {
    const list = this._dashboards;
    return html`
      <div class="home">
        <div class="home-head">
          <div>
            <h2>${this._t('home_title', 'Your dashboards')}</h2>
            <p>
              ${this._t(
                'home_sub',
                'Pick a dashboard to open it in Studio. You work on a draft, and nothing changes on the real dashboard until you publish.'
              )}
            </p>
          </div>
        </div>
        <div class="gallery">
          ${
            list === null
              ? [0, 1, 2].map(() => html`<div class="skeleton"></div>`)
              : list.map(
                  (d, i) => html`
                    <div class="dash-wrap">
                      ${
                        d.id && d.mode !== 'yaml' && this.hass?.user?.is_admin
                          ? html`<button
                              class="dash-more"
                              title=${this._t('dash_settings', 'Dashboard settings')}
                              aria-label=${`${this._t('dash_settings', 'Dashboard settings')}: ${d.title}`}
                              @click=${() => this._editDash(d)}
                            >
                              <ha-icon icon="mdi:cog-outline"></ha-icon>
                            </button>`
                          : nothing
                      }
                      <button class="dash" style="--i:${i}" @click=${() => this._open(d)}>
                        <span class="dash-open">
                          <ha-icon icon="mdi:pencil-ruler" style="--mdc-icon-size:14px"></ha-icon>
                          ${this._t('open', 'Open')}
                        </span>
                        <div class="dash-art"><ha-icon icon=${d.icon}></ha-icon></div>
                        <div class="dash-body">
                          <div class="dash-title">${d.title}</div>
                          <div class="dash-path">/${d.urlPath ?? 'lovelace'}</div>
                          <div class="chips">
                            ${
                              this._hasLocalDraft(d)
                                ? html`<span class="chip warn"
                                    ><ha-icon icon="mdi:pencil"></ha-icon
                                    >${this._t('chip_draft', 'Draft')}</span
                                  >`
                                : nothing
                            }
                            ${
                              d.urlPath === null
                                ? html`<span class="chip accent"
                                    >${this._t('chip_default', 'Default')}</span
                                  >`
                                : nothing
                            }
                            ${
                              d.mode === 'yaml'
                                ? html`<span class="chip"
                                    >${this._t('chip_yaml', 'YAML file')}</span
                                  >`
                                : nothing
                            }
                            ${
                              d.requireAdmin
                                ? html`<span class="chip"
                                    >${this._t('chip_admin', 'Admins only')}</span
                                  >`
                                : nothing
                            }
                            ${
                              !d.showInSidebar
                                ? html`<span class="chip"
                                    >${this._t('chip_hidden', 'Not in sidebar')}</span
                                  >`
                                : nothing
                            }
                          </div>
                        </div>
                      </button>
                    </div>
                  `
                )
          }
          ${
            list !== null && this.hass?.user?.is_admin
              ? html`<button
                  class="dash dash-new"
                  style="--i:${list.length}"
                  @click=${() => this._editDash(null)}
                >
                  <ha-icon icon="mdi:plus"></ha-icon>
                  <span>${this._t('dash_new', 'New dashboard')}</span>
                </button>`
              : nothing
          }
        </div>
      </div>
      <div class="home-dialog">${this._renderDashEdit()}</div>
    `;
  }

  private _editDash(dash: StudioDashboard | null): void {
    this._dashEdit = {
      dash,
      title: dash?.title ?? '',
      icon: dash ? dash.icon : 'mdi:view-dashboard',
      show_in_sidebar: dash ? dash.showInSidebar : true,
      require_admin: dash ? dash.requireAdmin : false,
      sure: false,
      busy: false,
      error: '',
    };
  }

  private _renderDashEdit(): TemplateResult | typeof nothing {
    const e = this._dashEdit;
    if (!e) return nothing;
    const close = (): void => {
      if (!e.busy) this._dashEdit = null;
    };
    const fields = {
      title: e.title,
      icon: e.icon,
      show_in_sidebar: e.show_in_sidebar,
      require_admin: e.require_admin,
    };
    const labels: Record<string, string> = {
      title: this._t('dash_name', 'Name'),
      icon: this._t('f_icon', 'Icon'),
      show_in_sidebar: this._t('dash_sidebar', 'Show in the sidebar'),
      require_admin: this._t('dash_admin', 'Only admins can see it'),
    };
    return html`
      <div class="review-scrim" @click=${close}></div>
      <div
        class="review"
        role="dialog"
        aria-modal="true"
        aria-label=${e.dash ? e.dash.title : this._t('dash_new', 'New dashboard')}
      >
        <div class="review-head">
          <div class="review-title">
            ${e.dash ? this._t('dash_settings', 'Dashboard settings') : this._t('dash_new', 'New dashboard')}
          </div>
          ${e.dash ? html`<div class="review-sub">/${e.dash.urlPath}</div>` : nothing}
        </div>
        <div class="review-list dash-form">
          <ha-form
            .hass=${this.hass}
            .data=${fields}
            .schema=${[
              { name: 'title', required: true, selector: { text: {} } },
              { name: 'icon', selector: { icon: {} } },
              { name: 'show_in_sidebar', selector: { boolean: {} } },
              { name: 'require_admin', selector: { boolean: {} } },
            ]}
            .computeLabel=${(f: { name: string }) => labels[f.name] ?? f.name}
            @value-changed=${(ev: CustomEvent) => {
              ev.stopPropagation();
              const v = ev.detail.value || {};
              this._dashEdit = {
                ...e,
                title: String(v.title ?? ''),
                icon: String(v.icon ?? ''),
                show_in_sidebar: !!v.show_in_sidebar,
                require_admin: !!v.require_admin,
              };
            }}
          ></ha-form>
          ${e.error ? html`<div class="p-note warn">${e.error}</div>` : nothing}
          ${
            e.dash
              ? html`<div class="dash-danger">
                  ${
                    e.sure
                      ? html`<p>
                            ${this._t(
                              'dash_delete_sure',
                              'This removes the dashboard and all its pages for everyone. It cannot be undone.'
                            )}
                          </p>
                          <button
                            class="btn danger"
                            ?disabled=${e.busy}
                            @click=${() => this._removeDash()}
                          >
                            <ha-icon icon="mdi:delete-forever"></ha-icon
                            >${this._t('dash_delete_yes', 'Yes, remove it')}
                          </button>`
                      : html`<button
                          class="btn"
                          ?disabled=${e.busy}
                          @click=${() => (this._dashEdit = { ...e, sure: true })}
                        >
                          <ha-icon icon="mdi:delete-outline"></ha-icon
                          >${this._t('dash_delete', 'Remove this dashboard')}
                        </button>`
                  }
                </div>`
              : nothing
          }
        </div>
        <div class="review-foot">
          <button class="btn" ?disabled=${e.busy} @click=${close}>
            ${this._t('cancel', 'Cancel')}
          </button>
          <button
            class="btn primary"
            ?disabled=${e.busy || !e.title.trim()}
            @click=${() => this._saveDash()}
          >
            ${e.dash ? this._t('save', 'Save') : this._t('dash_create', 'Create and open')}
          </button>
        </div>
      </div>
    `;
  }

  private async _saveDash(): Promise<void> {
    const e = this._dashEdit;
    if (!e || e.busy || !e.title.trim()) return;
    this._dashEdit = { ...e, busy: true, error: '' };
    const fields: DashboardFields = {
      title: e.title.trim(),
      icon: e.icon || undefined,
      show_in_sidebar: e.show_in_sidebar,
      require_admin: e.require_admin,
    };
    try {
      if (e.dash?.id) {
        await updateDashboard(this.hass, e.dash.id, fields);
        this._dashEdit = null;
        this._dashboards = await listDashboards(this.hass);
        return;
      }
      const taken = (this._dashboards ?? []).map(d => d.urlPath);
      const urlPath = newDashboardPath(fields.title, taken);
      await createDashboard(this.hass, urlPath, fields);
      // A first page, so it opens ready to fill instead of as an automatic dashboard.
      await saveDashboardConfig(this.hass, urlPath, {
        title: fields.title,
        views: [
          {
            title: this._t('home_page', 'Home'),
            type: 'sections',
            sections: [{ type: 'grid', cards: [] }],
          },
        ],
      });
      this._dashEdit = null;
      const list = await listDashboards(this.hass);
      this._dashboards = list;
      const made = list.find(d => d.urlPath === urlPath);
      if (made) void this._open(made);
    } catch (err: Loose) {
      this._dashEdit = { ...e, busy: false, error: String(err?.message || err) };
    }
  }

  private async _removeDash(): Promise<void> {
    const e = this._dashEdit;
    if (!e?.dash?.id || e.busy) return;
    this._dashEdit = { ...e, busy: true, error: '' };
    try {
      await deleteDashboard(this.hass, e.dash.id);
      try {
        localStorage.removeItem(draftKey(e.dash.urlPath));
      } catch {
        /* ignore */
      }
      this._dashEdit = null;
      this._dashboards = await listDashboards(this.hass);
    } catch (err: Loose) {
      this._dashEdit = { ...e, busy: false, error: String(err?.message || err) };
    }
  }

  /** Copy the layout Home Assistant made into a draft; Publish takes control. */
  private async _copyGenerated(blank: boolean): Promise<void> {
    const dash = this._dash;
    if (!dash || this._copying) return;
    this._copying = true;
    const token = this._openToken;
    try {
      const config = blank
        ? {
            views: [
              {
                title: this._t('home_page', 'Home'),
                type: 'sections',
                sections: [{ type: 'grid', cards: [] }],
              },
            ],
          }
        : await readGeneratedConfig(dash.urlPath);
      if (token !== this._openToken) return;
      if (!config) {
        this._showToast({
          icon: 'mdi:alert-circle',
          text: this._t(
            'copy_generated_failed',
            'Studio could not copy that layout. Open it in Home Assistant and choose Take control.'
          ),
        });
        return;
      }
      // Nothing is live yet: the "published" side stays empty until Publish.
      const empty = { views: [] };
      this._published = empty;
      this._publishedJson = safeJson(empty);
      this._history = new StudioHistory<Loose>(empty);
      this._draft = empty;
      this._aliases = new WeakMap();
      this._view = 0;
      this._load = 'ready';
      this._commit(config, 'now');
      this._showToast({
        icon: 'mdi:check-circle',
        text: blank
          ? this._t('blank_ready', 'A blank page is ready. Publish when you want it live.')
          : this._t(
              'copied_ready',
              'Studio copied the layout Home Assistant made. Publish to take control of it.'
            ),
      });
    } finally {
      this._copying = false;
    }
  }

  // ───────────────────────── draft ─────────────────────────

  private get _dirty(): boolean {
    return !!this._dash && this._draft !== this._published;
  }

  private get _readOnly(): boolean {
    return this._dash?.mode === 'yaml';
  }

  private _refs(): StudioCardRef[] {
    if (this._cardRefsFor !== this._draft || this._cardRefsView !== this._view) {
      this._cardRefs = this._draft ? listViewCards(this._draft, this._view) : [];
      this._cardRefsFor = this._draft;
      this._cardRefsView = this._view;
    }
    return this._cardRefs;
  }

  /**
   * Make `next` the draft. `key` groups quick repeats (typing in one field)
   * into a single undo step.
   */
  private _commit(next: Loose, rebuild: Rebuild, key = '', amend = false): void {
    if (!next || next === this._draft) return;
    const now = Date.now();
    if (
      (amend && this._history.canUndo) ||
      (key &&
        key === this._lastCommitKey &&
        now - this._lastCommitAt < 900 &&
        this._history.canUndo)
    ) {
      this._history.amend(next);
    } else {
      this._history.push(next);
    }
    this._lastCommitKey = key;
    this._lastCommitAt = now;
    this._draft = next;
    this._conflict = false;
    if (rebuild === 'now') {
      window.clearTimeout(this._rebuildTimer);
      this._lovelaceFor = undefined;
    } else if (rebuild === 'soon') {
      window.clearTimeout(this._rebuildTimer);
      this._rebuildTimer = window.setTimeout(() => {
        this._lovelaceFor = undefined;
        this.requestUpdate();
      }, 280);
    }
    // The page keeps the lovelace object it was given until the next rebuild.
    // Anything on it that saves (FreeSpace does, on every drag) must save on
    // top of this draft, not on top of the copy from before this change.
    // It gets a copy, never `next` itself: HA rebuilds the page only when the new
    // lovelace object carries a different config object than the old one, so
    // handing over `next` here would make the coming rebuild look like no change.
    const live = this._viewEl?.lovelace;
    if (rebuild !== 'now' && live && typeof live === 'object') {
      const copy = {
        ...next,
        views: Array.isArray(next.views) ? next.views.map((v: Loose) => ({ ...v })) : next.views,
      };
      live.config = copy;
      live.rawConfig = copy;
    }
    this._schedulePersist();
  }

  private _undo(): void {
    if (!this._history.canUndo) return;
    this._applyHistory(this._history.undo());
  }

  private _redo(): void {
    if (!this._history.canRedo) return;
    this._applyHistory(this._history.redo());
  }

  private _applyHistory(config: Loose): void {
    this._bgKind = null;
    this._toast = null;
    this._draft = config;
    this._lastCommitKey = '';
    this._lovelaceFor = undefined;
    this._editorDraft = undefined;
    const views = Array.isArray(config?.views) ? config.views.length : 0;
    if (this._view >= views) this._view = Math.max(0, views - 1);
    if (this._sel && !getAt(config, this._sel)?.type) this._sel = null;
    this._schedulePersist();
  }

  private _schedulePersist(): void {
    window.clearTimeout(this._persistTimer);
    this._persistTimer = window.setTimeout(() => this._flushPersist(), 500);
  }

  private _flushPersist(): void {
    window.clearTimeout(this._persistTimer);
    this._persistTimer = undefined;
    const dash = this._dash;
    if (!dash || this._load !== 'ready') return;
    try {
      if (this._draft === this._published) {
        localStorage.removeItem(draftKey(dash.urlPath));
      } else {
        localStorage.setItem(
          draftKey(dash.urlPath),
          JSON.stringify({
            base: hashString(this._publishedJson),
            at: Date.now(),
            config: this._draft,
          })
        );
      }
      this._draftSaveFailed = false;
    } catch {
      // Storage full or blocked: the draft still lives in this tab, but say so once.
      if (!this._draftSaveFailed) {
        this._draftSaveFailed = true;
        this._showToast({
          icon: 'mdi:alert-circle',
          text: this._t(
            'draft_not_saved',
            "This browser's storage is full, so your draft is only kept while this tab stays open. Publish to keep your changes."
          ),
        });
      }
    }
  }

  private _restoreLocalDraft(): void {
    const dash = this._dash;
    if (!dash) return;
    let saved: { base?: string; config?: unknown } | null;
    try {
      const raw = localStorage.getItem(draftKey(dash.urlPath));
      saved = raw ? JSON.parse(raw) : null;
    } catch {
      saved = null;
    }
    if (!saved?.config || typeof saved.config !== 'object') return;
    if (saved.base !== hashString(this._publishedJson)) {
      try {
        localStorage.removeItem(draftKey(dash.urlPath));
      } catch {
        /* ignore */
      }
      this._showToast({
        icon: 'mdi:information-outline',
        text: this._t(
          'draft_stale',
          'This dashboard changed since your last draft, so Studio opened the current version.'
        ),
      });
      return;
    }
    if (safeJson(saved.config) === this._publishedJson) return;
    this._history.push(saved.config);
    this._draft = saved.config;
    this._lovelaceFor = undefined;
    this._showToast({
      icon: 'mdi:pencil',
      text: this._t('draft_back', 'Your unpublished draft is back.'),
      action: this._t('discard', 'Discard'),
      run: () => this._discardDraft(),
    });
  }

  private _discardDraft(): void {
    if (!this._dirty) return;
    this._history.push(this._published);
    this._applyHistory(this._published);
    this._showToast({
      icon: 'mdi:undo',
      text: this._t('draft_discarded', 'Draft discarded.'),
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  private _readRestorePoints(): RestorePoint[] {
    try {
      const raw = localStorage.getItem(restoreKey(this._dash?.urlPath ?? null));
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter(p => p && typeof p.at === 'number' && p.config) : [];
    } catch {
      return [];
    }
  }

  /** Merge the restore points kept in Home Assistant with this browser's copy. */
  private async _syncRestorePoints(dash: StudioDashboard, token: number): Promise<void> {
    const remote = await loadRestorePoints(this.hass, dash.urlPath);
    if (!remote || token !== this._openToken) return;
    const seen = new Set<number>();
    const merged = [...remote, ...this._restorePoints]
      .filter(p => !seen.has(p.at) && seen.add(p.at))
      .sort((a, b) => b.at - a.at)
      .slice(0, MAX_RESTORE_POINTS);
    this._restorePoints = merged as RestorePoint[];
  }

  private _addRestorePoint(config: unknown): void {
    let points = [{ at: Date.now(), config }, ...this._restorePoints].slice(0, MAX_RESTORE_POINTS);
    // Drop the oldest until the list fits in storage.
    while (points.length) {
      try {
        localStorage.setItem(restoreKey(this._dash?.urlPath ?? null), JSON.stringify(points));
        break;
      } catch {
        points = points.slice(0, -1);
      }
    }
    this._restorePoints = points;
    void saveRestorePoints(this.hass, this._dash?.urlPath ?? null, points);
  }

  private async _publish(overwrite = false): Promise<void> {
    const dash = this._dash;
    if (!dash || !this._dirty || this._publishing || this._readOnly) return;
    this._publishing = true;
    try {
      const remote = await loadDashboardConfig(this.hass, dash.urlPath, true);
      const remoteJson = remote.kind === 'config' ? safeJson(remote.config) : '';
      if (!overwrite && remote.kind === 'config' && remoteJson !== this._publishedJson) {
        this._conflict = true;
        return;
      }
      if (remote.kind === 'config') this._addRestorePoint(remote.config);
      const saved = this._draft;
      await saveDashboardConfig(this.hass, dash.urlPath, saved);
      this._published = saved;
      this._publishedJson = safeJson(saved);
      this._conflict = false;
      this._flushPersist();
      this._showToast({
        icon: 'mdi:check-circle',
        text: this._t('published', 'Published. Your dashboard is live.'),
      });
    } catch (err: Loose) {
      this._showToast({
        icon: 'mdi:alert-circle',
        text: `${this._t('publish_failed', 'Could not publish')}: ${err?.message || err}`,
      });
    } finally {
      this._publishing = false;
    }
  }

  private async _reloadRemote(): Promise<void> {
    const dash = this._dash;
    if (!dash) return;
    const remote = await loadDashboardConfig(this.hass, dash.urlPath, true);
    if (remote.kind !== 'config') return;
    this._published = remote.config;
    this._publishedJson = safeJson(remote.config);
    this._history.push(remote.config);
    this._applyHistory(remote.config);
    this._conflict = false;
    this._showToast({
      icon: 'mdi:refresh',
      text: this._t('reloaded', 'Loaded the current dashboard. Undo brings your draft back.'),
    });
  }

  private async _copyYaml(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this._dumpYaml(this._draft));
      this._showToast({
        icon: 'mdi:content-copy',
        text: this._t('yaml_copied', 'Dashboard YAML copied.'),
      });
    } catch {
      this._showToast({
        icon: 'mdi:alert-circle',
        text: this._t('copy_failed', 'Could not copy.'),
      });
    }
  }

  private _showToast(toast: Toast): void {
    this._toast = toast;
    window.clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(
      () => {
        this._toast = null;
      },
      toast.action ? 9000 : 4000
    );
  }

  // ───────────────────────── canvas ─────────────────────────

  /** The open page is a FreeSpace page (cards placed freely). */
  private _isFreeSpace(): boolean {
    return this._draft?.views?.[this._view]?.type === FREESPACE_TYPE;
  }

  /** FreeSpace's own drag, resize and layout tools run the canvas. */
  private _fsEdit(): boolean {
    return this._isFreeSpace() && !this._preview;
  }

  private _fsCmd(detail: Record<string, unknown>): void {
    window.dispatchEvent(new CustomEvent('uc-studio-command', { detail }));
  }

  private _onFsState = (e: Event): void => {
    e.stopPropagation();
    const before = this._fs;
    const next = (e as CustomEvent).detail as FsState;
    this._fs = next;
    this._fsStale = false;
    // On a phone, edit the phone layout: the desktop canvas is far too small to work on.
    const autoKey = `${this._dash?.urlPath}|${this._view}`;
    if (this.layout === 'narrow' && next.editing && this._fsAutoPhone !== autoKey) {
      this._fsAutoPhone = autoKey;
      if (next.breakpoint !== 'phone') this._fsCmd({ type: 'breakpoint', breakpoint: 'phone' });
    }
    if (next.selection.length > 1) this._arrangeOpen = true;
    if (!this._fsEdit() || !before) return;
    // The panel follows what is picked on the page, also when nothing is.
    const last = next.selection[next.selection.length - 1];
    const mine = this._sel?.length === 4 && this._sel[2] === 'cards' ? this._sel[3] : undefined;
    if (last === undefined) {
      if (before.selection.length && mine !== undefined) this._select(null, false);
    } else if (
      !next.selection.includes(mine as number) &&
      before.selection.join() !== next.selection.join()
    ) {
      this._select(['views', this._view, 'cards', last], false);
    }
  };

  /** A FreeSpace page that never reports in is running card code from before this Studio. */
  private _watchFreeSpace(): void {
    window.clearTimeout(this._fsWatch);
    this._fsStale = false;
    if (!this._fsEdit()) return;
    const view = this._view;
    this._fsWatch = window.setTimeout(() => {
      if (this._view === view && this._fsEdit() && !this._fs && this._viewEl?.isConnected) {
        this._fsCmd({ type: 'state' });
        window.setTimeout(() => {
          if (this._view === view && this._fsEdit() && !this._fs) this._fsStale = true;
        }, 1500);
      }
    }, 6000);
  }

  /** Container cards on this page that card `index` could go into. */
  private _containersFor(index: number): Array<{ index: number; name: string }> {
    const cards = (getAt(this._draft, this._cardsPath()) as Loose[]) || [];
    return cards
      .flatMap((c, i) =>
        i !== index && containerModule(c) ? [{ index: i, name: this._label(c) }] : []
      )
      .slice(0, 6);
  }

  /** The group id when the selection is exactly one whole group. */
  private _oneGroup(fs: FsState | null | undefined): string {
    if (!fs || fs.selection.length < 2) return '';
    const picked = fs.layers.filter(l => fs.selection.includes(l.index));
    const id = picked[0]?.group || '';
    if (!id || picked.some(l => l.group !== id)) return '';
    return fs.layers.filter(l => l.group === id).length === picked.length ? id : '';
  }

  private _deleteMany(indices: number[]): void {
    if (!indices.length) return;
    this._commit(removeIndices(this._draft, this._cardsPath(), indices), 'now');
    this._sel = null;
    this._showToast({
      icon: 'mdi:delete',
      text: `${this._t('deleted', 'Removed')} ${indices.length} ${this._t('cards_word', 'cards')}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  /** The right panel while several cards (or a whole group) are selected. */
  private _renderManyPanel(path: ConfigPath, fs: FsState): TemplateResult {
    const indices = [...fs.selection];
    const picked = fs.layers.filter(l => indices.includes(l.index));
    const group = this._oneGroup(fs);
    const anyGrouped = picked.some(l => l.group);
    const allHidden = picked.every(l => l.hidden);
    const allLocked = picked.every(l => l.locked);
    const word = this._t('group', 'Group');
    const view = this._draft.views[this._view];
    const act = (icon: string, label: string, run: () => void, danger = false): TemplateResult =>
      html`<button
        class="many-act ${danger ? 'danger' : ''}"
        ?disabled=${!fs.editing}
        @click=${run}
      >
        <ha-icon icon=${icon}></ha-icon><span>${label}</span>
      </button>`;
    return html`
      <div class="p-head">
        <div class="p-icon">
          <ha-icon icon=${group ? 'mdi:group' : 'mdi:select-multiple'}></ha-icon>
        </div>
        <div class="p-titles">
          <div class="p-name">
            ${group ? groupLabel(group, word) : `${indices.length} ${this._t('cards_selected', 'cards selected')}`}
          </div>
          <div class="crumbs">
            <button @click=${() => this._select(null)}>
              ${view?.title || `${this._t('page', 'Page')} ${this._view + 1}`}
            </button>
            <ha-icon icon="mdi:chevron-right"></ha-icon>
            <span>
              ${group ? `${word} · ${indices.length} ${this._t('cards_word', 'cards')}` : this._t('selection', 'Selection')}
            </span>
          </div>
        </div>
        <button
          class="ib"
          title=${this._t('close', 'Close')}
          @click=${() => {
            this._fsCmd({ type: 'deselect' });
            this._select(null);
          }}
        >
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
      <div class="p-body">
        ${
          group
            ? html`<label class="many-name">
                <span>${this._t('g_name', 'Group name')}</span>
                <input
                  .value=${groupLabel(group, word)}
                  ?disabled=${!fs.editing}
                  @keydown=${(e: KeyboardEvent) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                  }}
                  @change=${(e: Event) => this._renameGroup(group, (e.target as HTMLInputElement).value)}
                />
              </label>`
            : nothing
        }
        <div class="many-acts">
          ${
            group
              ? act('mdi:ungroup', this._t('m_ungroup', 'Ungroup'), () =>
                  this._fsCmd({ type: 'group-set', indices, group: null })
                )
              : act(
                  'mdi:group',
                  anyGrouped ? this._t('regroup', 'Make one group') : this._t('group_btn', 'Group'),
                  () => this._fsCmd({ type: 'group', grouped: true })
                )
          }
          ${act('mdi:content-duplicate', this._t('duplicate', 'Duplicate'), () => this._fsCmd({ type: 'duplicate', indices }))}
          ${act(
            allHidden ? 'mdi:eye-outline' : 'mdi:eye-off-outline',
            allHidden ? this._t('l_show', 'Show') : this._t('hide', 'Hide'),
            () => this._fsCmd({ type: 'toggle-flag', flag: 'hidden', indices })
          )}
          ${act(
            allLocked ? 'mdi:lock-open-variant-outline' : 'mdi:lock-outline',
            allLocked ? this._t('l_unlock', 'Unlock') : this._t('lock', 'Lock'),
            () => this._fsCmd({ type: 'toggle-flag', flag: 'locked', indices })
          )}
          ${act('mdi:delete-outline', this._t('delete', 'Remove'), () => this._deleteMany(indices), true)}
        </div>
        ${this._renderArrange(path)} ${this._renderManyLook(indices, !fs.editing)}
        <div class="p-note">
          <ha-icon icon="mdi:information-outline"></ha-icon>
          <div>
            ${this._t(
              'many_note',
              'Moving, aligning, hiding and locking here apply to every selected card. Click one card to edit its own settings.'
            )}
          </div>
        </div>
      </div>
    `;
  }

  private _manyLookLabel = (schema: { name: string }): string => {
    const labels: Record<string, string> = {
      card_transparent: this._t('ml_clear', 'No card behind the content'),
      card_background: this._t('ml_bg', 'Card colour'),
      card_border_radius: this._t('ml_radius', 'Rounded corners'),
      card_padding: this._t('ml_padding', 'Space inside'),
      card_border_width: this._t('ml_border', 'Outline thickness'),
      card_border_color: this._t('ml_border_color', 'Outline colour'),
      card_shadow_enabled: this._t('ml_shadow', 'Shadow'),
    };
    return labels[schema.name] ?? schema.name;
  };

  /** The look shared by every selected Ultra Card: change it once, all of them follow. */
  private _renderManyLook(indices: number[], disabled: boolean): TemplateResult | typeof nothing {
    const list = this._cardsPath();
    const ultra = ultraCardsAmong(this._draft, list, indices);
    if (!ultra.length) return nothing;
    const shared = (key: string): unknown => sharedCardValue(this._draft, list, ultra, key);
    const colour = (key: string): [number, number, number] | undefined => {
      const v = shared(key);
      return typeof v === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v.trim())
        ? hexToRgb(v)
        : undefined;
    };
    const clear = shared('card_transparent') === true;
    const border = Number(shared('card_border_width')) > 0;
    const data: Record<string, unknown> = {
      card_transparent: clear,
      card_background: colour('card_background'),
      card_border_radius: shared('card_border_radius'),
      card_padding: shared('card_padding'),
      card_border_width: shared('card_border_width') ?? 0,
      card_border_color: colour('card_border_color'),
      card_shadow_enabled: shared('card_shadow_enabled') === true,
    };
    const slider = (max: number): unknown => ({
      number: { min: 0, max, step: 1, mode: 'slider', unit_of_measurement: 'px' },
    });
    // Ultra Card's own colour picker can show "no colour" (HA's paints black).
    const ucPicker = !!customElements.get('ultra-color-picker');
    const colourField = (key: 'card_background' | 'card_border_color'): unknown =>
      ucPicker ? null : { name: key, selector: { color_rgb: {} } };
    const schema = [
      { name: 'card_transparent', selector: { boolean: {} } },
      ...(clear
        ? []
        : [
            colourField('card_background'),
            { name: 'card_border_radius', selector: slider(48) },
            { name: 'card_border_width', selector: slider(8) },
            ...(border ? [colourField('card_border_color')] : []),
            { name: 'card_shadow_enabled', selector: { boolean: {} } },
          ]),
      { name: 'card_padding', selector: slider(48) },
    ].filter(Boolean);
    const rawColour = (key: string): string | undefined => {
      const v = shared(key);
      return typeof v === 'string' && v.trim() ? v : undefined;
    };
    const setColour = (key: string, v: unknown): void => {
      const value = typeof v === 'string' && v.trim() ? v.trim() : undefined;
      if (value === rawColour(key)) return;
      this._commit(
        patchUltraCards(this._draft, list, ultra, { [key]: value }),
        'soon',
        `many-look:${key}`
      );
    };
    const pickers =
      ucPicker && !clear
        ? html`<div class="many-colours">
            <ultra-color-picker
              .hass=${this.hass}
              .label=${this._manyLookLabel({ name: 'card_background' })}
              .value=${rawColour('card_background')}
              no-state
              ?disabled=${disabled}
              @value-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                setColour('card_background', e.detail?.value);
              }}
            ></ultra-color-picker>
            ${
              border
                ? html`<ultra-color-picker
                    .hass=${this.hass}
                    .label=${this._manyLookLabel({ name: 'card_border_color' })}
                    .value=${rawColour('card_border_color')}
                    no-state
                    no-gradients
                    ?disabled=${disabled}
                    @value-changed=${(e: CustomEvent) => {
                      e.stopPropagation();
                      setColour('card_border_color', e.detail?.value);
                    }}
                  ></ultra-color-picker>`
                : nothing
            }
          </div>`
        : nothing;
    const used = GROUP_LOOK_KEYS.filter(k =>
      ultra.some(i => getAt(this._draft, [...list, i])?.[k] !== undefined)
    );
    return html`
      <div class="many-look">
        <div class="many-look-head">
          <span>${this._t('ml_title', 'Look for all of them')}</span>
          ${
            used.length
              ? html`<button
                  class="link"
                  ?disabled=${disabled}
                  @click=${() =>
                    this._commit(
                      patchUltraCards(
                        this._draft,
                        list,
                        ultra,
                        Object.fromEntries(GROUP_LOOK_KEYS.map(k => [k, undefined]))
                      ),
                      'now'
                    )}
                >
                  ${this._t('ml_reset', 'Reset')}
                </button>`
              : nothing
          }
        </div>
        <ha-form
          .hass=${this.hass}
          .data=${data}
          .schema=${schema}
          .disabled=${disabled}
          .computeLabel=${this._manyLookLabel}
          @value-changed=${(e: CustomEvent) => {
            e.stopPropagation();
            const value = (e.detail.value ?? {}) as Record<string, unknown>;
            const patch: Record<string, unknown> = {};
            for (const k of Object.keys(value)) {
              const now = value[k];
              if (JSON.stringify(now) === JSON.stringify(data[k])) continue;
              if (k === 'card_background' || k === 'card_border_color')
                patch[k] = Array.isArray(now) ? rgbToHex(now) : undefined;
              else if (k === 'card_transparent' || k === 'card_shadow_enabled')
                patch[k] = now ? true : undefined;
              else patch[k] = typeof now === 'number' ? now : undefined;
            }
            if (!Object.keys(patch).length) return;
            this._commit(patchUltraCards(this._draft, list, ultra, patch), 'soon', 'many-look');
          }}
        ></ha-form>
        ${pickers}
        ${
          ultra.length < indices.length
            ? html`<div class="hint">
                ${this._t(
                  'ml_some',
                  'This changes the Ultra Cards in the selection. Other cards keep the look their own settings give them.'
                )}
              </div>`
            : nothing
        }
      </div>
    `;
  }

  private _cardsPath(): ConfigPath {
    return ['views', this._view, 'cards'];
  }

  private _groupIndices(id: string): number[] {
    return (this._fs?.layers ?? []).filter(l => l.group === id).map(l => l.index);
  }

  private _toggleFold(key: string): void {
    const next = new Set(this._folded);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this._folded = next;
  }

  private _dropLayer(): void {
    const drag = this._layerDrag;
    this._layerDrag = null;
    const fs = this._fs;
    const drop = drag?.drop;
    if (!drag || !fs || !drop) return;
    const list = this._cardsPath();
    const cards = (getAt(this._draft, list) as Loose[]) || [];
    // Where inside a container the drop points: a list, and a place in it.
    let slot: ConfigPath | null = null;
    let at: number | undefined;
    let toCard = -1;
    if (drop.kind === 'slot') {
      toCard = drop.card;
      slot = drop.slot;
    } else if (drop.kind === 'child') {
      toCard = drop.card;
      if (drop.inside) slot = firstSlot(cards[toCard], drop.rel);
      if (!slot) {
        slot = drop.rel.slice(0, -1);
        at = drop.rel[drop.rel.length - 1] as number;
      }
    } else if (drop.kind === 'card' && (drop.inside || drag.child)) {
      toCard = drop.index;
      slot = containerModule(cards[toCard]) ? firstSlot(cards[toCard]) : null;
    }
    if (drag.child) {
      // A module inside a container is being moved.
      if (slot && toCard >= 0) {
        const moved = moveModule(this._draft, list, drag.card, drag.child, toCard, slot, at);
        if (moved && moved.config !== this._draft) {
          this._commit(moved.config, 'now');
          this._pickChild(toCard, moved.child);
        }
      } else if (drop.kind !== 'card' || drop.index !== drag.card) {
        this._childOut(drag.card, drag.child);
      }
      return;
    }
    const from = drag.card;
    if (drop.kind === 'group') {
      this._fsCmd({ type: 'group-set', indices: [from], group: drop.id });
      return;
    }
    if (slot && toCard >= 0) {
      if (toCard !== from) this._putInside(from, toCard, slot, at);
      return;
    }
    if (drop.kind !== 'card' || drop.index === from) return;
    const target = drop.index;
    const order = fs.layers.map(l => l.index);
    const a = order.indexOf(from);
    const b = order.indexOf(target);
    if (a < 0 || b < 0) return;
    order.splice(a, 1);
    order.splice(b, 0, from);
    this._fsCmd({ type: 'reorder', order });
    // Dropped next to a grouped card: join its group. Next to a loose one: leave the group.
    const mine = fs.layers.find(l => l.index === from)?.group || '';
    const theirs = fs.layers.find(l => l.index === target)?.group || '';
    if (mine !== theirs) this._fsCmd({ type: 'group-set', indices: [from], group: theirs || null });
  }

  /** Move card `from` inside the container card `to` (both on this page). */
  private _putInside(from: number, to: number, slot?: ConfigPath, at?: number): void {
    const list = this._cardsPath();
    const cards = (getAt(this._draft, list) as Loose[]) || [];
    const name = this._label(cards[from]);
    const owner = slot ? slot.slice(0, slot.lastIndexOf('modules')) : [];
    const ownerMod = owner[owner.length - 2] === 'sections' ? owner.slice(0, -2) : owner;
    const into =
      (ownerMod.length ? this._moduleLabel(moduleAt(cards[to], ownerMod)) : '') ||
      this._label(cards[to]);
    let moved = moveCardIntoContainer(this._draft, list, from, to, slot);
    if (!moved) return;
    if (at !== undefined) {
      // Asked for a certain place in the list: it went to the end, so move it up.
      const again = moveModule(
        moved.config,
        list,
        moved.container,
        moved.child,
        moved.container,
        moved.child.slice(0, -1),
        at
      );
      if (again) moved = { ...moved, config: again.config, child: again.child };
    }
    this._commit(moved.config, 'now');
    this._pickChild(moved.container, moved.child);
    this._showToast({
      icon: 'mdi:subdirectory-arrow-right',
      text: `${name} ${this._t('now_inside', 'is now inside')} ${into}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  /** Take a module out of its container and make it a card of its own again. */
  private _childOut(card: number, rel: ConfigPath): void {
    const list = this._cardsPath();
    const taken = takeChildOut(this._draft, [...list, card], rel);
    if (!taken) return;
    const next = insertAt(taken.config, list, moduleAsCard(taken.module));
    const index = (getAt(next, list) as unknown[]).length - 1;
    this._commit(next, 'now');
    this._childSel = null;
    this._select([...list, index]);
    if (this._fsEdit()) this._placeWhenReady(index, undefined, undefined, 0);
  }

  private _deleteChild(card: number, rel: ConfigPath): void {
    const taken = takeChildOut(this._draft, [...this._cardsPath(), card], rel);
    if (!taken) return;
    this._commit(taken.config, 'now');
    this._pickChild(card, null);
    this._showToast({
      icon: 'mdi:delete',
      text: `${this._t('deleted', 'Removed')} ${this._moduleLabel(taken.module)}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  /** Select a container card and, inside it, one module (null: the container itself). */
  private _pickChild(card: number, rel: ConfigPath | null): void {
    const path = [...this._cardsPath(), card];
    if (this._fsEdit()) this._fsCmd({ type: 'select', index: card });
    this._select(path, false);
    this._childSel = rel;
    this._partSel = null;
    this._partHover = null;
    this._oldBuilder = false;
    this._code = false;
    const wasCard = this._ptab === 'card';
    if (rel !== null && (this._ptab === 'layout' || wasCard)) this._ptab = 'main';
    const el = this._editorEl as Loose;
    if (el && rel !== null) {
      if (wasCard) el.studioTab = 'general';
      el.studioBuilder = false;
    }
  }

  private _moduleLabel(module: Loose): string {
    if (!module) return '';
    const own = module.name || module.title || module.module_name;
    if (typeof own === 'string' && own.trim()) return own.trim();
    if (module.type === 'external_card')
      return cardTypeLabel(module.card_config?.type ?? module.card_type);
    return CORE_MANIFESTS.find(m => m.type === module.type)?.title ?? String(module.type ?? '');
  }

  private _moduleIcon(module: Loose): string {
    if (module?.type === 'accordion') return 'mdi:view-agenda-outline';
    return CORE_MANIFESTS.find(m => m.type === module?.type)?.icon ?? 'mdi:puzzle-outline';
  }

  private _deleteGroup(id: string): void {
    const indices = this._groupIndices(id);
    if (!indices.length) return;
    this._commit(removeIndices(this._draft, this._cardsPath(), indices), 'now');
    this._sel = null;
    this._showToast({
      icon: 'mdi:delete',
      text: `${this._t('deleted', 'Removed')} ${groupLabel(id, this._t('group', 'Group'))}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  private _renameGroup(id: string, wanted: string): void {
    this._renaming = null;
    const groups = (this._fs?.layers ?? []).map(l => l.group || '');
    const name = uniqueGroupName(wanted, groups, id);
    if (!wanted.trim() || name === id) return;
    if (this._folded.has(`g:${id}`)) this._toggleFold(`g:${id}`);
    this._fsCmd({ type: 'group-set', indices: this._groupIndices(id), group: name });
  }

  /** A card was let go on top of another one on the canvas. */
  private _onFsDropOn = (e: Event): void => {
    e.stopPropagation();
    const d = (e as CustomEvent).detail as { index: number; target: number };
    const cards = (getAt(this._draft, this._cardsPath()) as Loose[]) || [];
    if (!d || !cards[d.index] || !containerModule(cards[d.target])) return;
    this._showToast({
      icon: 'mdi:subdirectory-arrow-right',
      text: `${this._t('put_q', 'Put')} ${this._label(cards[d.index])} ${this._t('inside', 'inside')} ${this._label(cards[d.target])}?`,
      action: this._t('put_inside', 'Put inside'),
      run: () => this._putInside(d.index, d.target),
    });
  };

  private _setBackground(value: Record<string, Loose>): void {
    const view = this._draft?.views?.[this._view];
    if (!view) return;
    const clean: Record<string, Loose> = {};
    for (const [k, v] of Object.entries(value || {})) {
      if (v === undefined || v === null || v === '') continue;
      clean[k] = v;
    }
    const kind = this._bgKind ?? backgroundKind(view.background);
    let next: Loose;
    if (kind === 'none') next = undefined;
    else if (kind === 'color') next = rgbToHex(clean.color);
    else if (kind === 'gradient')
      next = `linear-gradient(${clean.direction || 'to bottom'}, ${rgbToHex(clean.from)}, ${rgbToHex(clean.to)})`;
    else if (kind === 'css') next = typeof clean.css === 'string' ? clean.css : undefined;
    else {
      delete clean.css;
      next = clean.image ? clean : undefined;
    }
    if (safeJson(next) === safeJson(view.background)) return;
    const updated = { ...view };
    if (next === undefined) delete updated.background;
    else updated.background = next;
    this._commit(setAt(this._draft, ['views', this._view], updated), 'none', 'bg');
  }

  /** A card straight inside a section of a Sections page. */
  private _inSection(path: ConfigPath): boolean {
    return path.length === 6 && path[2] === 'sections' && path[4] === 'cards';
  }

  /** Size and Visibility tabs: Home Assistant cards in a section. */
  private _haTabs(path: ConfigPath): boolean {
    if (this._childSel !== null || !this._inSection(path)) return false;
    const card = getAt(this._draft, path);
    return !!card && !isUltraCardType(card.type);
  }

  /** Width and height of a card on a Sections page (Home Assistant's grid_options). */
  private _renderSize(path: ConfigPath): TemplateResult {
    const card = getAt(this._draft, path) ?? {};
    const go: Loose = card.grid_options ?? {};
    const cols = go.columns;
    const rows = go.rows;
    const widths: Array<[Loose, string]> = [
      [undefined, this._t('size_auto', 'Automatic')],
      [3, '¼'],
      [4, '⅓'],
      [6, '½'],
      [8, '⅔'],
      [9, '¾'],
      ['full', this._t('size_full', 'Full')],
    ];
    const rowNum = typeof rows === 'number' ? rows : 2;
    return html`
      <div class="size-pane">
        <div class="group-title">${this._t('size_width', 'Width in the section')}</div>
        <div class="chips">
          ${widths.map(
            ([value, label]) =>
              html`<button
                class=${cols === value || (value === 'full' && cols === 12) ? 'on' : ''}
                ?disabled=${this._readOnly}
                @click=${() => this._setGrid(path, { columns: value })}
              >
                ${label}
              </button>`
          )}
        </div>
        <div class="group-title">${this._t('size_height', 'Height')}</div>
        <div class="chips">
          <button
            class=${rows === undefined || rows === 'auto' ? 'on' : ''}
            ?disabled=${this._readOnly}
            @click=${() => this._setGrid(path, { rows: undefined })}
          >
            ${this._t('size_auto', 'Automatic')}
          </button>
          <button
            class=${typeof rows === 'number' ? 'on' : ''}
            ?disabled=${this._readOnly}
            @click=${() => this._setGrid(path, { rows: rowNum })}
          >
            ${this._t('size_fixed', 'Fixed')}
          </button>
        </div>
        ${
          typeof rows === 'number'
            ? html`<label class="size-rows">
                <input
                  type="range"
                  min="1"
                  max="12"
                  .value=${String(rows)}
                  ?disabled=${this._readOnly}
                  @change=${(e: Event) =>
                    this._setGrid(path, { rows: Number((e.target as HTMLInputElement).value) })}
                />
                <span>${rows} ${this._t('size_rows', 'rows')}</span>
              </label>`
            : nothing
        }
        <div class="hint">
          ${this._t(
            'size_hint',
            'A section is 12 columns wide. Automatic uses the size the card asks for.'
          )}
        </div>
      </div>
    `;
  }

  private _setGrid(path: ConfigPath, patch: Record<string, Loose>): void {
    const card = getAt(this._draft, path);
    if (!card) return;
    const go: Record<string, Loose> = { ...(card.grid_options ?? {}), ...patch };
    for (const k of Object.keys(go)) if (go[k] === undefined) delete go[k];
    const next: Record<string, Loose> = { ...card };
    delete next.layout_options;
    if (Object.keys(go).length) next.grid_options = go;
    else delete next.grid_options;
    this._commit(setAt(this._draft, path, next), 'now', `grid:${pathKey(path)}`);
  }

  private async _loadUsers(): Promise<void> {
    if (this._users || !this.hass?.user?.is_admin) return;
    try {
      const list = (await this.hass.callWS({ type: 'config/auth/list' })) as Array<Loose>;
      this._users = list
        .filter(u => !u.system_generated && u.is_active !== false)
        .map(u => ({ id: String(u.id), name: String(u.name || u.username || u.id) }));
    } catch {
      this._users = [];
    }
  }

  /** "Show this card when…": screen sizes, people and one entity state. */
  private _renderVisibility(path: ConfigPath): TemplateResult {
    void this._loadUsers();
    const target = getAt(this._draft, path) ?? {};
    const conds: Loose[] = Array.isArray(target.visibility) ? target.visibility : [];
    const screen = conds.find(c => c?.condition === 'screen');
    const user = conds.find(c => c?.condition === 'user');
    const state = conds.find(c => c?.condition === 'state' && !c.state_not);
    const others = conds.filter(c => c !== screen && c !== user && c !== state);
    const sizes = screenSizesOf(screen?.media_query);
    const write = (next: { screen?: Loose; user?: Loose; state?: Loose }): void => {
      const list = [
        ...('screen' in next ? [next.screen] : [screen]),
        ...('user' in next ? [next.user] : [user]),
        ...('state' in next ? [next.state] : [state]),
        ...others,
      ].filter(Boolean);
      const updated: Record<string, Loose> = { ...target };
      if (list.length) updated.visibility = list;
      else delete updated.visibility;
      this._commit(setAt(this._draft, path, updated), 'now', `vis:${pathKey(path)}`);
    };
    const sizeNames: Array<[ScreenSize, string]> = [
      ['mobile', this._t('vis_phone', 'Phone')],
      ['tablet', this._t('vis_tablet', 'Tablet')],
      ['desktop', this._t('vis_desktop', 'Desktop')],
      ['wide', this._t('vis_wide', 'Wide screen')],
    ];
    const toggleSize = (size: ScreenSize): void => {
      const now = sizes ?? SCREEN_SIZES;
      const set = now.includes(size) ? now.filter(s => s !== size) : [...now, size];
      if (!set.length) return;
      write({
        screen:
          set.length === SCREEN_SIZES.length
            ? undefined
            : { condition: 'screen', media_query: screenQuery(set) },
      });
    };
    const users: string[] = Array.isArray(user?.users) ? user.users : [];
    const toggleUser = (id: string): void => {
      const all = this._users ?? [];
      const now = users.length ? users : all.map(u => u.id);
      const set = now.includes(id) ? now.filter(u => u !== id) : [...now, id];
      if (!set.length) return;
      write({
        user: set.length >= all.length ? undefined : { condition: 'user', users: set },
      });
    };
    const ro = this._readOnly;
    return html`
      <div class="size-pane">
        <div class="group-title">${this._t('vis_screens', 'Show on these screens')}</div>
        <div class="chips">
          ${sizeNames.map(
            ([id, label]) =>
              html`<button
                class=${!sizes || sizes.includes(id) ? 'on' : ''}
                aria-pressed=${!sizes || sizes.includes(id) ? 'true' : 'false'}
                ?disabled=${ro}
                @click=${() => toggleSize(id)}
              >
                ${label}
              </button>`
          )}
        </div>
        ${
          this._users?.length
            ? html`<div class="group-title">${this._t('vis_people', 'Show to these people')}</div>
                <div class="chips">
                  ${this._users.map(
                    u =>
                      html`<button
                        class=${!users.length || users.includes(u.id) ? 'on' : ''}
                        aria-pressed=${!users.length || users.includes(u.id) ? 'true' : 'false'}
                        ?disabled=${ro}
                        @click=${() => toggleUser(u.id)}
                      >
                        ${u.name}
                      </button>`
                  )}
                </div>`
            : nothing
        }
        <div class="group-title">${this._t('vis_state', 'Only when')}</div>
        <ha-form
          .hass=${this.hass}
          .data=${{ entity: state?.entity ?? '', state: state?.state ?? '' }}
          .schema=${[
            { name: 'entity', selector: { entity: {} } },
            ...(state?.entity
              ? [{ name: 'state', selector: { state: { entity_id: state.entity } } }]
              : []),
          ]}
          .computeLabel=${(f: { name: string }) =>
            f.name === 'entity'
              ? this._t('vis_entity', 'This entity')
              : this._t('vis_is', 'Is in this state')}
          .disabled=${ro}
          @value-changed=${(e: CustomEvent) => {
            e.stopPropagation();
            const v = e.detail.value || {};
            write({
              state: v.entity
                ? {
                    condition: 'state',
                    entity: v.entity,
                    state: v.entity === state?.entity ? v.state || '' : '',
                  }
                : undefined,
            });
          }}
        ></ha-form>
        ${
          others.length
            ? html`<div class="p-note">
                <ha-icon icon="mdi:information-outline"></ha-icon>
                <div>
                  ${others.length}
                  ${this._t('vis_more', 'more rules are kept. Switch to Code to change them.')}
                </div>
              </div>`
            : nothing
        }
        <div class="hint">
          ${this._t('vis_hint', 'While you edit, Studio shows every card. The rules work on the dashboard.')}
        </div>
      </div>
    `;
  }

  /** Section visibility, in a small window from the section menu. */
  private _renderSectionVis(): TemplateResult | typeof nothing {
    const index = this._visSection;
    if (index === null) return nothing;
    const path: ConfigPath = ['views', this._view, 'sections', index];
    if (!getAt(this._draft, path)) return nothing;
    return html`
      <div class="review-scrim" @click=${() => (this._visSection = null)}></div>
      <div
        class="review"
        role="dialog"
        aria-modal="true"
        aria-label=${this._t('sec_visibility', 'When this section shows')}
      >
        <div class="review-head">
          <div class="review-title">${this._t('sec_visibility', 'When this section shows')}</div>
          <div class="review-sub">${this._sectionLabel(index)}</div>
        </div>
        <div class="review-list">${this._renderVisibility(path)}</div>
        <div class="review-foot">
          <button class="btn primary" @click=${() => (this._visSection = null)}>
            ${this._t('done', 'Done')}
          </button>
        </div>
      </div>
    `;
  }

  /** Page layout picker: Home Assistant's layouts plus FreeSpace. */
  private _renderPageKinds(view: Loose): TemplateResult {
    const now = pageKind(view);
    const kinds: Array<[PageKind, string, string, string]> = [
      [
        'sections',
        'mdi:view-grid-outline',
        this._t('kind_sections', 'Sections'),
        this._t(
          'kind_sections_hint',
          "Cards sit in sections on a grid. Home Assistant's newest layout."
        ),
      ],
      [
        'masonry',
        'mdi:view-dashboard-variant-outline',
        this._t('kind_masonry', 'Masonry'),
        this._t('kind_masonry_hint', 'Cards fill columns from top to bottom.'),
      ],
      [
        'sidebar',
        'mdi:page-layout-sidebar-right',
        this._t('kind_sidebar', 'Sidebar'),
        this._t('kind_sidebar_hint', 'A wide column with a narrow one beside it.'),
      ],
      [
        'panel',
        'mdi:card-outline',
        this._t('kind_panel', 'Panel'),
        this._t('kind_panel_hint', 'One card fills the whole page. Only the first card shows.'),
      ],
      [
        'freespace',
        'mdi:cursor-move',
        'FreeSpace',
        this._t(
          'fs_switch_hint',
          'FreeSpace lets you drag and resize cards anywhere. Every card is kept, and Undo brings the old layout back.'
        ),
      ],
    ];
    const hint = kinds.find(k => k[0] === now)?.[3] ?? '';
    return html`
      <div class="page-kinds" role="radiogroup" aria-label=${this._t('layout', 'Layout')}>
        ${kinds.map(
          ([kind, icon, label]) =>
            html`<button
              role="radio"
              aria-checked=${kind === now ? 'true' : 'false'}
              class=${kind === now ? 'on' : ''}
              ?disabled=${this._readOnly}
              @click=${() => this._setPageKind(kind)}
            >
              <ha-icon icon=${icon}></ha-icon><span>${label}</span>
            </button>`
        )}
      </div>
      <div class="hint">${hint}</div>
    `;
  }

  /** Change the open page's layout. Every card is kept; Undo puts it back. */
  private _setPageKind(kind: PageKind): void {
    const view = this._draft?.views?.[this._view];
    if (!view || pageKind(view) === kind) return;
    if (kind === 'freespace') {
      this._switchToFreeSpace();
      return;
    }
    this._sel = null;
    this._commit(setAt(this._draft, ['views', this._view], convertPage(view, kind)), 'now');
    this._showToast({
      text: this._t('kind_switched', 'Layout changed. Every card was kept.'),
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  /** Turn the open page into a FreeSpace page, keeping every card. */
  private _switchToFreeSpace(): void {
    const view = this._draft?.views?.[this._view];
    if (!view || this._isFreeSpace()) return;
    const flat = flattenSectionsToCards(view, undefined, this._measureForFreeSpace(view)) as Record<
      string,
      Loose
    >;
    for (const key of ['max_columns', 'dense_section_placement', 'top_margin', 'badges', 'header'])
      delete flat[key];
    flat.type = FREESPACE_TYPE;
    this._sel = null;
    this._commit(setAt(this._draft, ['views', this._view], flat), 'now');
    this._showToast({
      text: this._t('fs_switched', 'This page is now a FreeSpace page. Drag cards anywhere.'),
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  /**
   * Where every card of this page sits on screen right now, in the order
   * FreeSpace will list them, scaled to FreeSpace's canvas width. The page
   * then looks the same after the switch instead of a pile of small boxes.
   */
  private _measureForFreeSpace(view: Loose): Array<Rect4 | null> | undefined {
    const host = this._viewEl as HTMLElement | null;
    if (!host?.isConnected) return undefined;
    const base = host.getBoundingClientRect();
    if (base.width < 200) return undefined;
    const paths: ConfigPath[] = [];
    (Array.isArray(view.cards) ? view.cards : []).forEach((_: unknown, i: number) =>
      paths.push(['views', this._view, 'cards', i])
    );
    (Array.isArray(view.sections) ? view.sections : []).forEach((s: Loose, si: number) => {
      if (!s || typeof s !== 'object') return;
      (Array.isArray(s.cards) ? s.cards : []).forEach((_: unknown, i: number) =>
        paths.push(['views', this._view, 'sections', si, 'cards', i])
      );
    });
    const all: HTMLElement[] = [];
    collectCardElements(this._containerEl, all);
    const byPath = new Map<string, HTMLElement>();
    for (const el of all) {
      const path = this._pathOfElement(el);
      if (path && !byPath.has(pathKey(path))) byPath.set(pathKey(path), el);
    }
    const canvas = effectiveCanvasWidth(readFreeSpaceOptions(view), 'desktop');
    const scale = canvas / base.width;
    return paths.map(path => {
      const r = byPath.get(pathKey(path))?.getBoundingClientRect();
      if (!r || r.width < 4 || r.height < 4) return null;
      return {
        x: (r.left - base.left) * scale,
        y: Math.max(0, r.top - base.top),
        w: r.width * scale,
        h: r.height,
      };
    });
  }

  /** The page wallpaper, as Home Assistant would paint it behind the cards. */
  private _bgStyle(): Record<string, string> {
    const view = this._draft?.views?.[this._view] ?? {};
    const bg = view.background ?? this._draft?.background;
    const resolve = (src: string): string | null => {
      if (!src.startsWith('media-source://')) return src;
      const hit = this._bgResolved[src];
      if (hit) return hit;
      if (!this._bgPending.has(src)) {
        this._bgPending.add(src);
        this.hass
          .callWS<{ url: string }>({ type: 'media_source/resolve_media', media_content_id: src })
          .then(r => {
            if (r?.url) this._bgResolved = { ...this._bgResolved, [src]: r.url };
          })
          .catch(() => undefined);
      }
      return null;
    };
    if (typeof bg === 'string' && bg) {
      const value = resolve(bg);
      if (!value) return {};
      return {
        background: value.startsWith('media-source') ? '' : value.replace(/\bfixed\b/g, ''),
      };
    }
    if (bg && typeof bg === 'object' && bg.image) {
      const raw = typeof bg.image === 'object' ? bg.image.media_content_id : bg.image;
      const url = typeof raw === 'string' ? resolve(raw) : null;
      if (!url) return {};
      const out: Record<string, string> = {
        background: `${bg.alignment ?? 'center'} / ${bg.size ?? 'cover'} ${bg.repeat ?? 'no-repeat'} url('${String(url).replace(/'/g, '%27')}')`,
      };
      if (bg.opacity) out.opacity = `${Number(bg.opacity) / 100}`;
      return out;
    }
    return {};
  }

  private _makeLovelace(): Loose {
    const noop = (): void => undefined;
    return {
      config: this._draft,
      rawConfig: this._draft,
      editMode: this._fsEdit(),
      // FreeSpace hides its own layers, size switch and undo: Studio's replace them.
      ucStudio: true,
      urlPath: this._dash?.urlPath ?? null,
      mode: this._dash?.mode ?? 'storage',
      locale: this.hass?.locale,
      enableFullEditMode: noop,
      setEditMode: noop,
      saveConfig: async (config: Loose): Promise<void> => {
        if (Date.now() < this._placeAmendUntil && this._history.canUndo) {
          this._placeAmendUntil = 0;
          this._commit(config, 'now', '__place__', true);
          return;
        }
        this._commit(config, 'now');
      },
      deleteConfig: async (): Promise<void> => undefined,
      showToast: noop,
    };
  }

  private _teardownView(): void {
    this._containerEl?.remove();
    this._viewEl = null;
    this._containerEl = null;
    this._lovelaceFor = undefined;
    this._handed = null;
    this._viewFor = -1;
    this._selEl = null;
    this._hoverEl = null;
    this._editorEl?.remove();
    this._editorEl = null;
    this._editorKey = '';
  }

  private _syncView(hassChanged: boolean): void {
    const frame = this.renderRoot.querySelector('#frame');
    if (!frame || !this._draft || !Array.isArray(this._draft.views) || !this._draft.views.length)
      return;
    if (!customElements.get('hui-view')) return;

    if (!this._viewEl) {
      const view = document.createElement('hui-view') as Loose;
      const container = customElements.get('hui-view-container')
        ? (document.createElement('hui-view-container') as Loose)
        : document.createElement('div');
      container.appendChild(view);
      this._viewEl = view;
      this._containerEl = container;
      this._lovelaceFor = undefined;
    }
    const view = this._viewEl;
    const container = this._containerEl;
    const narrow = this.layout === 'narrow' || this._device === 'phone';

    if (hassChanged || view.hass !== this.hass) {
      view.hass = this.hass;
      container.hass = this.hass;
    }
    if (view.narrow !== narrow) view.narrow = narrow;

    const fsEdit = this._fsEdit();
    let modeChanged = false;
    if (this._fsEditFor !== fsEdit) {
      this._fsEditFor = fsEdit;
      this._lovelaceFor = undefined;
      modeChanged = true;
    }
    if (
      this._lovelaceFor !== this._draft &&
      this._lovelaceFor === undefined &&
      !modeChanged &&
      this._patchSections()
    ) {
      // Only cards inside a section or two changed: those sections redraw, the rest stay.
      this._lovelaceFor = this._draft;
      this._handed = this._draft;
      this._selEl = null;
      this._hoverEl = null;
    }
    if (this._lovelaceFor !== this._draft && this._lovelaceFor === undefined) {
      // A structural change (or the first render): hand the whole draft over.
      this._lovelaceFor = this._draft;
      this._handed = this._draft;
      this._aliases = new WeakMap();
      this._selEl = null;
      this._hoverEl = null;
      view.lovelace = this._makeLovelace();
    }
    if (this._viewFor !== this._view) {
      this._viewFor = this._view;
      view.index = this._view;
      this._selEl = null;
    }
    const viewConfig = this._draft.views[this._view] ?? {};
    container.background = viewConfig.background ?? this._draft.background;
    container.theme = viewConfig.theme;
    if (container.parentNode !== frame) frame.appendChild(container);
  }

  /**
   * When the change since the page was built is only inside one or two
   * sections of the open page, give those sections their new config instead
   * of rebuilding the whole page. Home Assistant redraws just those sections.
   * Returns false (and changes nothing) whenever that is not clearly safe.
   */
  private _patchSections(): boolean {
    const prev = this._handed;
    const next = this._draft;
    const view = this._viewEl;
    const live = view?.lovelace;
    const v = this._view;
    if (!prev || !next || prev === next || !view || !live || this._viewFor !== v) return false;
    if (this._isFreeSpace()) return false;
    const pv: Loose[] = prev.views;
    const nv: Loose[] = next.views;
    if (!Array.isArray(pv) || !Array.isArray(nv) || pv.length !== nv.length) return false;
    for (const key of new Set([...Object.keys(prev), ...Object.keys(next)]))
      if (key !== 'views' && prev[key] !== next[key]) return false;
    for (let i = 0; i < nv.length; i++) if (i !== v && pv[i] !== nv[i]) return false;
    const a = pv[v];
    const b = nv[v];
    if (!a || !b || a === b) return false;
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)]))
      if (key !== 'sections' && a[key] !== b[key]) return false;
    const as: Loose[] = a.sections;
    const bs: Loose[] = b.sections;
    if (!Array.isArray(as) || !Array.isArray(bs) || as.length !== bs.length) return false;
    const changed: number[] = [];
    for (let k = 0; k < bs.length; k++) if (as[k] !== bs[k]) changed.push(k);
    if (!changed.length || changed.length > 2) return false;
    const els: Loose[] = view._sections;
    if (!Array.isArray(els) || els.length !== bs.length) return false;
    if (changed.some(k => els[k]?.localName !== 'hui-section' || !bs[k] || bs[k].strategy))
      return false;
    // Home Assistant's own way to swap one section for a fresh one.
    if (typeof view._rebuildSection !== 'function') return false;
    // Saves from the page (and the next full rebuild) start from this draft.
    const copy = { ...next, views: nv.map((x: Loose) => ({ ...x })) };
    live.config = copy;
    live.rawConfig = copy;
    for (const k of changed) view._rebuildSection(els[k], bs[k]);
    return true;
  }

  private _pathOfElement(el: Loose): ConfigPath | null {
    const cfg = el?.config;
    if (!cfg || typeof cfg !== 'object') return null;
    const refs = this._refs();
    const same = refs.find(r => r.config === cfg);
    if (same) return same.path;
    const alias = this._aliases.get(cfg);
    if (alias !== undefined) {
      const hit = refs.find(r => pathKey(r.path) === alias);
      if (hit) return hit.path;
    }
    const wanted = safeJson(cfg);
    return refs.find(r => safeJson(r.config) === wanted)?.path ?? null;
  }

  private _elementForPath(path: ConfigPath | null): HTMLElement | null {
    if (!path || !this._containerEl) return null;
    const all: HTMLElement[] = [];
    collectCardElements(this._containerEl, all);
    return all.find(el => samePath(this._pathOfElement(el), path)) ?? null;
  }

  /** The card a click or hover at this event would pick, outermost first. */
  private _pick(e: Event): { path: ConfigPath; el: HTMLElement } | null {
    const chain: Array<{ path: ConfigPath; el: HTMLElement }> = [];
    for (const node of e.composedPath()) {
      if (node === this._containerEl) break;
      if (node instanceof HTMLElement && node.localName === 'hui-card') {
        const path = this._pathOfElement(node);
        if (path) chain.unshift({ path, el: node });
      }
    }
    if (!chain.length) return null;
    const at = chain.findIndex(c => samePath(c.path, this._sel));
    if (at >= 0 && at < chain.length - 1) return chain[at + 1];
    if (at === chain.length - 1) return chain[at];
    return chain[0];
  }

  private _onCanvasClick = (e: Event): void => {
    if (this._preview) return;
    this._menu = null;
    if (this._skipClick) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const fs = this._fsEdit();
    if (!fs) {
      e.preventDefault();
      e.stopPropagation();
    }
    const hit = this._pick(e);
    // On a FreeSpace page a click on the empty canvas or its tools is FreeSpace's.
    if (fs && !hit) return;
    if (!hit) {
      this._select(null);
      return;
    }
    this._selEl = hit.el;
    this._select(hit.path, false);
    if (this.layout === 'narrow') requestAnimationFrame(() => this._reveal(hit.el));
  };

  /** In select mode the page must not react: no toggles, no more-info. */
  private _swallow = (e: Event): void => {
    if (this._preview || this._fsEdit()) return;
    e.stopPropagation();
  };

  /** Right-click on the canvas: Studio's menu for the card under the pointer. */
  private _onCanvasMenu = (e: MouseEvent): void => {
    if (this._preview) return;
    this._cancelLongPress();
    const nodes = e.composedPath().filter((n): n is HTMLElement => n instanceof HTMLElement);
    if (this._fsEdit()) {
      // One menu everywhere: Studio's, also on a FreeSpace page. FreeSpace's
      // own tool bars keep the browser's menu (their number boxes need it).
      if (nodes.some(n => /(^|\s)(tb-|toolbar|zoom|canvas-pop|fs-pop)/.test(n.className || '')))
        return;
      e.preventDefault();
      e.stopPropagation();
      const item = nodes.find(n => n.localName === 'uc-freespace-item') as Loose;
      const index = item?.cardIndex;
      if (typeof index !== 'number') {
        this._openMenu(e, null);
        return;
      }
      const path: ConfigPath = ['views', this._view, 'cards', index];
      if (!this._fs?.selection.includes(index)) this._fsCmd({ type: 'select', index });
      this._select(path, false);
      this._openMenu(e, path);
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const hit = this._pick(e);
    if (hit) {
      this._selEl = hit.el;
      this._select(hit.path, false);
      this._openMenu(e, hit.path);
      return;
    }
    this._openMenu(e, null, this._sectionAt(e, nodes));
  };

  /** Which section a point on a Sections page belongs to (its column, even below its last card). */
  private _sectionAt(e: MouseEvent, nodes: HTMLElement[]): number | undefined {
    const sections = this._draft?.views?.[this._view]?.sections;
    if (!Array.isArray(sections) || !sections.length) return undefined;
    const indexOf = (el: Loose, all: HTMLElement[]): number => {
      if (typeof el?.index === 'number') return el.index;
      const byConfig = sections.indexOf(el?.config);
      return byConfig >= 0 ? byConfig : all.indexOf(el);
    };
    const all: HTMLElement[] = [];
    const walk = (root: Loose): void => {
      for (const el of root?.querySelectorAll?.('*') ?? []) {
        if (el.localName === 'hui-section') all.push(el);
        else if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    walk(this._containerEl?.shadowRoot ?? this._containerEl);
    walk(this._containerEl);
    const list = [...new Set(all)];
    const hit = nodes.find(n => n.localName === 'hui-section');
    const el =
      hit ??
      list.find(s => {
        const r = s.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top;
      });
    if (!el) return undefined;
    const index = indexOf(el, list);
    return index >= 0 && index < sections.length ? index : undefined;
  }

  private _openMenu(e: MouseEvent, path: ConfigPath | null, section?: number): void {
    e.preventDefault();
    const box = this.getBoundingClientRect();
    const tall = path ? (this._fsEdit() ? 520 : 330) : section !== undefined ? 250 : 230;
    const x = Math.max(8, Math.min(e.clientX - box.left, box.width - 246));
    const y = Math.max(8, Math.min(e.clientY - box.top, box.height - tall));
    const at = { x, y, path, cx: e.clientX, cy: e.clientY };
    this._menu = section === undefined ? at : { ...at, section };
  }

  private _openGroupMenu(e: MouseEvent, group: string): void {
    e.preventDefault();
    e.stopPropagation();
    const box = this.getBoundingClientRect();
    this._menu = {
      x: Math.max(8, Math.min(e.clientX - box.left, box.width - 246)),
      y: Math.max(8, Math.min(e.clientY - box.top, box.height - 280)),
      path: null,
      group,
      cx: e.clientX,
      cy: e.clientY,
    };
  }

  // ───────────────────────── drag to reorder ─────────────────────────

  /** Cards that can be dragged to a new spot: the ones placed straight on the page or in a section. */
  private _dragSlots(): Array<{ path: ConfigPath; el: HTMLElement }> {
    const all: HTMLElement[] = [];
    collectCardElements(this._containerEl, all);
    const top = new Set(
      this._refs()
        .filter(r => r.depth === 0)
        .map(r => pathKey(r.path))
    );
    const out: Array<{ path: ConfigPath; el: HTMLElement }> = [];
    const seen = new Set<string>();
    for (const el of all) {
      const path = this._pathOfElement(el);
      if (!path) continue;
      const key = pathKey(path);
      if (!top.has(key) || seen.has(key)) continue;
      seen.add(key);
      out.push({ path, el });
    }
    return out;
  }

  /** Touch: holding a finger still on a card opens the same menu as a right-click. */
  private _press: { timer: number; x: number; y: number; id: number } | null = null;

  private _startLongPress(e: PointerEvent): void {
    this._cancelLongPress();
    if (this._preview || e.pointerType !== 'touch' || !e.isPrimary) return;
    const nodes = e.composedPath();
    const x = e.clientX;
    const y = e.clientY;
    const timer = window.setTimeout(() => {
      this._press = null;
      const fake = {
        composedPath: () => nodes,
        clientX: x,
        clientY: y,
        target: nodes[0] ?? null,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
      } as unknown as MouseEvent;
      this._onCanvasMenu(fake);
      if (this._menu) {
        navigator.vibrate?.(10);
        // The finger lifts after the menu opens: that lift must not select or toggle anything.
        this._skipClick = true;
        window.setTimeout(() => (this._skipClick = false), 700);
      }
    }, 520);
    this._press = { timer, x, y, id: e.pointerId };
    window.addEventListener('pointermove', this._onPressMove, true);
    window.addEventListener('pointerup', this._cancelLongPress, true);
    window.addEventListener('pointercancel', this._cancelLongPress, true);
  }

  private _onPressMove = (e: PointerEvent): void => {
    const p = this._press;
    if (!p || e.pointerId !== p.id) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) this._cancelLongPress();
  };

  private _cancelLongPress = (): void => {
    if (this._press) window.clearTimeout(this._press.timer);
    this._press = null;
    window.removeEventListener('pointermove', this._onPressMove, true);
    window.removeEventListener('pointerup', this._cancelLongPress, true);
    window.removeEventListener('pointercancel', this._cancelLongPress, true);
  };

  /** Tallest a phone drawer may get: up to just under the top bar. */
  private _sheetMax(): number {
    const host = this.getBoundingClientRect();
    const top = (this.renderRoot as ShadowRoot).querySelector('.top')?.getBoundingClientRect();
    const bottom = (this.renderRoot as ShadowRoot)
      .querySelector('.bottom')
      ?.getBoundingClientRect();
    const below = bottom && bottom.height ? host.bottom - bottom.top : 0;
    return Math.max(200, host.height - (top ? top.bottom - host.top : 0) - below - 8);
  }

  private _renderSheetHandle(which: 'fly' | 'panel'): TemplateResult {
    return html`<div
      class="sheet-handle"
      role="separator"
      aria-orientation="horizontal"
      aria-label=${this._t('sheet_resize', 'Drag to resize')}
      @pointerdown=${(e: PointerEvent) => this._onSheetDown(e, which)}
    ></div>`;
  }

  private _onSheetDown(e: PointerEvent, which: 'fly' | 'panel'): void {
    if (this.layout !== 'narrow' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    e.stopPropagation();
    const sheet = (e.currentTarget as HTMLElement).parentElement;
    if (!sheet) return;
    const start = sheet.getBoundingClientRect();
    const startY = e.clientY;
    const max = this._sheetMax();
    let moved = false;
    let h = start.height;
    this._sheetDrag = true;
    const move = (ev: PointerEvent): void => {
      const dy = ev.clientY - startY;
      if (Math.abs(dy) > 4) moved = true;
      h = Math.max(80, Math.min(max, start.height - dy));
      this._sheetH = Math.round(h);
    };
    const up = (): void => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      this._sheetDrag = false;
      if (!moved) {
        // A tap on the handle switches between full height and the usual height.
        this._sheetH = start.height >= max - 4 ? null : Math.round(max);
      } else if (h < 150) {
        // Pulled down past the bottom: close it, keep the last useful height.
        this._sheetH = Math.round(start.height);
        if (which === 'fly') this._fly = null;
        else this._sheet = false;
      } else if (h > max - 48) {
        this._sheetH = Math.round(max);
      }
      try {
        if (this._sheetH) localStorage.setItem('uc-studio:sheet-h', String(this._sheetH));
        else localStorage.removeItem('uc-studio:sheet-h');
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  }

  private _onCanvasDown = (e: PointerEvent): void => {
    this._startLongPress(e);
    if (this._preview || this._fsEdit() || e.button !== 0 || e.pointerType === 'touch') return;
    const slots = this._dragSlots();
    const nodes = e.composedPath();
    const hit = slots.find(s => nodes.includes(s.el));
    if (!hit) return;
    this._cardDrag = { path: hit.path, x: e.clientX, y: e.clientY, active: false, slots };
    window.addEventListener('pointermove', this._onDragMove, true);
    window.addEventListener('pointerup', this._onDragEnd, true);
    window.addEventListener('pointercancel', this._onDragEnd, true);
  };

  private _onDragMove = (e: PointerEvent): void => {
    const drag = this._cardDrag;
    if (!drag) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      drag.active = true;
      this._hover = null;
      this._hoverRect = null;
    }
    e.preventDefault();
    const box = this.getBoundingClientRect();
    this._ghost = {
      x: e.clientX - box.left,
      y: e.clientY - box.top,
      label: this._label(getAt(this._draft, drag.path)),
    };
    this._drop = this._dropAt(e.clientX, e.clientY);
    const canvas = this.renderRoot.querySelector('.canvas');
    if (canvas) {
      const c = canvas.getBoundingClientRect();
      if (e.clientY < c.top + 48) canvas.scrollBy({ top: -14 });
      else if (e.clientY > c.bottom - 48) canvas.scrollBy({ top: 14 });
    }
  };

  /** The gap the pointer is nearest to, as a place in a card list plus the bar to draw. */
  private _dropAt(
    x: number,
    y: number,
    drag: {
      slots: Array<{ path: ConfigPath; el: HTMLElement }>;
      path: ConfigPath | null;
    } | null = this._cardDrag
  ): DropTarget | null {
    const inner = this.renderRoot.querySelector('.canvas-inner');
    if (!drag || !inner) return null;
    const base = inner.getBoundingClientRect();
    let best: { path: ConfigPath; r: DOMRect; d: number } | null = null;
    for (const slot of drag.slots) {
      if (samePath(slot.path, drag.path) || !slot.el.isConnected) continue;
      const r = slot.el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const d = Math.hypot(dx, dy);
      if (!best || d < best.d) best = { path: slot.path, r, d };
    }
    if (!best) return null;
    const { r, path } = best;
    const list = path.slice(0, -1);
    const index = path[path.length - 1] as number;
    // Side by side with a neighbour: drop left or right of it. Otherwise above or below.
    const beside = drag.slots.some(s => {
      if (s.path === path || samePath(s.path, drag.path)) return false;
      if (pathKey(s.path.slice(0, -1)) !== pathKey(list)) return false;
      const o = s.el.getBoundingClientRect();
      return (
        Math.min(o.bottom, r.bottom) - Math.max(o.top, r.top) > Math.min(o.height, r.height) / 2
      );
    });
    const after = beside ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
    const rect: Rect = beside
      ? {
          top: r.top - base.top,
          left: (after ? r.right + 2 : r.left - 6) - base.left,
          width: 4,
          height: r.height,
        }
      : {
          top: (after ? r.bottom + 2 : r.top - 6) - base.top,
          left: r.left - base.left,
          width: r.width,
          height: 4,
        };
    return { list, index: index + (after ? 1 : 0), rect };
  }

  private _onDragEnd = (): void => {
    window.removeEventListener('pointermove', this._onDragMove, true);
    window.removeEventListener('pointerup', this._onDragEnd, true);
    window.removeEventListener('pointercancel', this._onDragEnd, true);
    const drag = this._cardDrag;
    const drop = this._drop;
    this._cardDrag = null;
    this._drop = null;
    this._ghost = null;
    if (!drag?.active) return;
    // The click that follows a drag must not pick another card.
    this._skipClick = true;
    window.setTimeout(() => (this._skipClick = false), 0);
    if (drop) this._moveCardTo(drag.path, drop.list, drop.index);
  };

  private _moveCardTo(from: ConfigPath, list: ConfigPath, index: number): void {
    let draft = this._draft;
    if (!Array.isArray(getAt(draft, list))) draft = setAt(draft, list, []);
    const moved = moveTo(draft, from, list, index);
    if (moved.config === draft) return;
    this._commit(moved.config, 'now');
    this._select(moved.path);
  }

  // ───────────────────────── drag out of the Add list ─────────────────────────

  private _onAddDown(
    e: PointerEvent,
    label: string,
    make: () => Promise<Record<string, Loose>>
  ): void {
    if (e.button !== 0 || e.pointerType === 'touch' || !this._draft) return;
    this._addDrag = {
      make,
      label,
      x: e.clientX,
      y: e.clientY,
      active: false,
      slots: this._fsEdit() ? [] : this._dragSlots(),
      boxes: this._fsEdit() ? this._fsContainerEls() : [],
    };
    window.addEventListener('pointermove', this._onAddMove, true);
    window.addEventListener('pointerup', this._onAddEnd, true);
    window.addEventListener('pointercancel', this._onAddCancel, true);
  }

  /** The FreeSpace items on this page whose card is a container, top-most last. */
  private _fsContainerEls(): Array<{ index: number; el: HTMLElement }> {
    const cards = (getAt(this._draft, this._cardsPath()) as Loose[]) || [];
    const out: Array<{ index: number; el: HTMLElement }> = [];
    let left = 40000;
    const walk = (root: Loose): void => {
      for (const el of root?.querySelectorAll?.('*') ?? []) {
        if (left-- <= 0) return;
        if (el.localName === 'uc-freespace-item') {
          const index = (el as Loose).cardIndex;
          if (typeof index === 'number' && containerModule(cards[index])) out.push({ index, el });
        } else if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    walk(this._containerEl?.shadowRoot ?? this._containerEl);
    walk(this._containerEl);
    return [...new Map(out.map(o => [o.el, o])).values()];
  }

  private _boxUnder(
    boxes: Array<{ index: number; el: HTMLElement }>,
    x: number,
    y: number
  ): { index: number; rect: Rect; name: string } | null {
    const inner = this.renderRoot.querySelector('.canvas-inner');
    if (!inner) return null;
    const hidden = new Set((this._fs?.layers ?? []).filter(l => l.hidden).map(l => l.index));
    for (let i = boxes.length - 1; i >= 0; i--) {
      const { index, el } = boxes[i];
      if (hidden.has(index) || !el.isConnected) continue;
      const r = el.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      const rect = this._rectOf(el, inner.getBoundingClientRect());
      const card = getAt(this._draft, [...this._cardsPath(), index]);
      if (rect) return { index, rect, name: this._label(card) };
    }
    return null;
  }

  /** While editing, a FreeSpace page fills the canvas; its own size switch narrows the artboard. */
  private _fsFull(): boolean {
    return this._isFreeSpace() && !this._preview;
  }

  // ───────────────────────── more room ─────────────────────────

  private static readonly _ROOM_KEY = 'uc-studio:sidebar-before';

  /** Hide Home Assistant's sidebar for more canvas, and put it back as it was. */
  private _toggleRoom = (): void => {
    if (this._roomy) {
      this._restoreSidebar();
      return;
    }
    const before = (this.hass as Loose)?.dockedSidebar ?? 'docked';
    if (before === 'always_hidden') return;
    try {
      sessionStorage.setItem(UcStudio._ROOM_KEY, String(before));
    } catch {
      /* ignore */
    }
    this._dock('always_hidden');
    this._roomy = true;
  };

  private _dock(dock: string): void {
    this.dispatchEvent(
      new CustomEvent('hass-dock-sidebar', { detail: { dock }, bubbles: true, composed: true })
    );
  }

  private _restoreSidebar = (): void => {
    let before: string | null = null;
    try {
      before = sessionStorage.getItem(UcStudio._ROOM_KEY);
      sessionStorage.removeItem(UcStudio._ROOM_KEY);
    } catch {
      /* ignore */
    }
    if (before && this.isConnected === false) {
      // Already off the page: the event must start from something still attached.
      document.querySelector('home-assistant')?.dispatchEvent(
        new CustomEvent('hass-dock-sidebar', {
          detail: { dock: before },
          bubbles: true,
          composed: true,
        })
      );
    } else if (before) this._dock(before);
    this._roomy = false;
  };

  private _overCanvas(x: number, y: number): boolean {
    const c = this.renderRoot.querySelector('.canvas')?.getBoundingClientRect();
    return !!c && x >= c.left && x <= c.right && y >= c.top && y <= c.bottom;
  }

  private _onAddMove = (e: PointerEvent): void => {
    const drag = this._addDrag;
    if (!drag) return;
    if (!drag.active) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      drag.active = true;
    }
    e.preventDefault();
    const box = this.getBoundingClientRect();
    this._ghost = { x: e.clientX - box.left, y: e.clientY - box.top, label: drag.label };
    this._drop =
      !this._fsEdit() && this._overCanvas(e.clientX, e.clientY)
        ? this._dropAt(e.clientX, e.clientY, { slots: drag.slots, path: null })
        : null;
    const over =
      drag.boxes.length && this._overCanvas(e.clientX, e.clientY)
        ? this._boxUnder(drag.boxes, e.clientX, e.clientY)
        : null;
    if (over?.index !== this._dropIn?.index) this._dropIn = over;
  };

  private _stopAddDrag(): void {
    window.removeEventListener('pointermove', this._onAddMove, true);
    window.removeEventListener('pointerup', this._onAddEnd, true);
    window.removeEventListener('pointercancel', this._onAddCancel, true);
    this._addDrag = null;
    this._drop = null;
    this._dropIn = null;
    this._ghost = null;
  }

  private _onAddCancel = (): void => this._stopAddDrag();

  private _onAddEnd = (e: PointerEvent): void => {
    const drag = this._addDrag;
    const drop = this._drop;
    const into = this._dropIn;
    this._stopAddDrag();
    if (!drag?.active) return;
    // The click that follows the drag must not add the card a second time.
    this._skipClick = true;
    window.setTimeout(() => (this._skipClick = false), 0);
    if (!this._overCanvas(e.clientX, e.clientY)) return;
    const { clientX, clientY } = e;
    void drag.make().then(config => {
      if (!this._draft) return;
      if (into && this._addInside(config, into.index)) return;
      if (this._fsEdit()) {
        this._addInto = null;
        const list = defaultInsertList(this._draft, this._view);
        this._insertCard(config, list);
        const cards = getAt(this._draft, list);
        if (Array.isArray(cards)) this._placeAt = { index: cards.length - 1, clientX, clientY };
      } else if (drop) {
        this._insertCard(config, drop.list, drop.index);
      } else {
        this._insertCard(config);
      }
    });
  };

  /** Put a brand new card straight inside the container card `index`. */
  private _addInside(config: Loose, index: number): boolean {
    const path = [...this._cardsPath(), index];
    const box = getAt(this._draft, path);
    const slot = firstSlot(box);
    const modules = cardAsModules(config);
    if (!slot || !modules.length) return false;
    const before = (getAt(box, [...CARD_ROOT, ...slot]) as unknown[] | undefined)?.length ?? 0;
    this._commit(addToSlot(this._draft, path, slot, modules), 'now');
    this._folded = new Set([...this._folded].filter(k => k !== `c:${index}`));
    this._pickChild(index, [...slot, before]);
    this._showToast({
      icon: 'mdi:subdirectory-arrow-right',
      text: `${this._moduleLabel(modules[0])} ${this._t('now_inside', 'is now inside')} ${this._label(box)}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
    return true;
  }

  /** FreeSpace needs a moment to take the new card in; then put it under the pointer. */
  private _placeAt: { index: number; clientX: number; clientY: number } | null = null;

  private _placeWhenReady(
    index: number,
    clientX: number | undefined,
    clientY: number | undefined,
    tries: number
  ): void {
    if (this._fs?.layers.some(l => l.index === index)) {
      const at = this._placeAt?.index === index ? this._placeAt : null;
      this._placeAt = null;
      if (this._prefs.selectOnAdd) this._fsCmd({ type: 'select', index });
      // FreeSpace saves the placement right away: that save belongs to the same
      // undo step as the add or take-out that made the card.
      this._placeAmendUntil = Date.now() + 1500;
      this._fsCmd({
        type: 'place-at',
        index,
        clientX: at?.clientX ?? clientX,
        clientY: at?.clientY ?? clientY,
      });
      return;
    }
    if (tries > 30) return;
    window.setTimeout(() => this._placeWhenReady(index, clientX, clientY, tries + 1), 80);
  }

  private _dropRow(target: ConfigPath, after: boolean): void {
    const from = this._rowDrag;
    this._rowDrag = null;
    this._rowDrop = null;
    if (!from || samePath(from, target)) return;
    const index = target[target.length - 1];
    if (typeof index !== 'number') return;
    this._moveCardTo(from, target.slice(0, -1), index + (after ? 1 : 0));
  }

  private _sectionLabel(index: number): string {
    const name = sectionName(this._draft?.views?.[this._view]?.sections?.[index]);
    return name || `${this._t('section', 'Section')} ${index + 1}`;
  }

  private _moveSection(index: number, delta: number): void {
    const moved = moveBy(this._draft, ['views', this._view, 'sections', index], delta);
    if (moved.config !== this._draft) this._commit(moved.config, 'now');
  }

  private _deleteSection(index: number): void {
    const label = this._sectionLabel(index);
    this._sel = null;
    this._commit(removeAt(this._draft, ['views', this._view, 'sections', index]), 'now');
    this._showToast({
      icon: 'mdi:delete',
      text: `${this._t('deleted', 'Removed')} ${label}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  private _openBackground(): void {
    this._code = false;
    this._select(null);
    this._fly = null;
    if (this.layout === 'narrow') this._sheet = true;
    void this.updateComplete.then(() =>
      this.renderRoot
        .querySelector('.bg-group')
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    );
  }

  /** Duplicate, the right way for the page type. */
  private _dup(path: ConfigPath): void {
    const index = path[path.length - 1];
    if (this._fsEdit() && typeof index === 'number') this._fsCmd({ type: 'duplicate', index });
    else this._duplicateCard(path);
  }

  /** FreeSpace asks to edit or remove a card: Studio does it. */
  private _onLlEdit = (e: Event): void => {
    e.stopPropagation();
    const path = (e as CustomEvent).detail?.path;
    if (!Array.isArray(path) || path.length < 2) return;
    this._select(['views', path[0] as number, 'cards', path[1] as number]);
    if (this.layout === 'narrow') this._sheet = true;
  };

  /** A card picked on a FreeSpace page: the side panel follows it. */
  private _onFsSelect = (e: Event): void => {
    const index = (e as CustomEvent).detail?.cardIndex;
    if (typeof index !== 'number' || !this._fsEdit()) return;
    const path: ConfigPath = ['views', this._view, 'cards', index];
    if (!samePath(path, this._sel)) this._select(path, false);
  };

  private _onLlDelete = (e: Event): void => {
    e.stopPropagation();
    const path = (e as CustomEvent).detail?.path;
    if (!Array.isArray(path) || path.length < 2) return;
    this._deleteCard(['views', path[0] as number, 'cards', path[1] as number]);
  };

  private _onCanvasMove = (e: PointerEvent): void => {
    if (this._preview || e.pointerType === 'touch' || this._fsEdit() || this._cardDrag?.active)
      return;
    if (!this._prefs.hoverOutline) return;
    const hit = this._pick(e);
    if (samePath(hit?.path ?? null, this._hover)) return;
    this._hoverEl = hit?.el ?? null;
    this._hover = hit?.path ?? null;
    this._placeRings();
  };

  private _onCanvasLeave = (): void => {
    this._hover = null;
    this._hoverEl = null;
    this._hoverRect = null;
  };

  private _select(path: ConfigPath | null, reveal = true): void {
    if (!samePath(path, this._sel)) {
      this._selEl = reveal ? null : this._selEl;
      this._childSel = null;
      this._oldBuilder = false;
      this._addToCard = null;
      this._addToSlot = null;
      this._partHover = null;
      if (this._ptab === 'card') this._ptab = 'main';
    }
    this._sel = path;
    this._hover = null;
    this._hoverRect = null;
    if (path && this.layout === 'narrow') {
      this._sheet = true;
      this._fly = null;
    }
    if (!path && this.layout === 'narrow') this._sheet = false;
    // Picking from Layers keeps Layers open; picking on the page gives the page its room back.
    if (path && this.layout === 'mid' && !this._inFly) this._fly = null;
    if (path && reveal) {
      requestAnimationFrame(() => {
        const el = this._elementForPath(path);
        this._selEl = el;
        this._reveal(el);
        this._placeRings();
      });
    }
  }

  /** Bring a card into the part of the canvas that is not covered by a sheet. */
  private _reveal(el: HTMLElement | null): void {
    const canvas = this.renderRoot.querySelector('.canvas');
    if (!el || !canvas) return;
    if (this.layout !== 'narrow') {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    const c = canvas.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    canvas.scrollBy({ top: r.top - c.top - 64, behavior: 'smooth' });
  }

  private _rectOf(el: HTMLElement | null, base: DOMRect): Rect | null {
    if (!el || !el.isConnected) return null;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    return { top: r.top - base.top, left: r.left - base.left, width: r.width, height: r.height };
  }

  private _placeRings(): void {
    if (!this._dash || this._load !== 'ready') return;
    const inner = this.renderRoot.querySelector('.canvas-inner');
    if (!inner) return;
    const base = inner.getBoundingClientRect();
    let sel: Rect | null = null;
    if (this._sel && !this._preview && !this._fsEdit()) {
      if (!this._selEl?.isConnected || !samePath(this._pathOfElement(this._selEl), this._sel)) {
        this._selEl = this._elementForPath(this._sel);
      }
      sel = this._rectOf(this._selEl, base);
    }
    const hover =
      this._hover && !this._preview && !samePath(this._hover, this._sel)
        ? this._rectOf(
            this._hoverEl?.isConnected ? this._hoverEl : this._elementForPath(this._hover),
            base
          )
        : null;
    const diff = (a: Rect | null, b: Rect | null): boolean =>
      !a || !b
        ? a !== b
        : Math.abs(a.top - b.top) > 0.5 ||
          Math.abs(a.left - b.left) > 0.5 ||
          Math.abs(a.width - b.width) > 0.5 ||
          Math.abs(a.height - b.height) > 0.5;
    if (diff(sel, this._selRect)) this._selRect = sel;
    if (diff(hover, this._hoverRect)) this._hoverRect = hover;
    const part = this._preview ? null : this._part();
    const partHover = this._preview || !this._sel ? null : this._partHover;
    const pr = part ? this._rectOf(this._partEl(part), base) : null;
    const ph =
      partHover && partKey(partHover) !== partKey(part)
        ? this._rectOf(this._partEl(partHover), base)
        : null;
    if (diff(pr, this._partRect)) this._partRect = pr;
    if (diff(ph, this._partHoverRect)) this._partHoverRect = ph;
  }

  // ───────────────────────── edits ─────────────────────────

  /** Change one card's settings without redrawing the page around it. */
  private _setCard(path: ConfigPath, config: Loose, source: 'editor' | 'code'): void {
    const old = getAt(this._draft, path);
    if (!old || !config || typeof config !== 'object') return;
    const key = pathKey(path);
    // Cards above this one keep their old config object on screen; remember
    // which path those objects stand for.
    for (const ref of this._refs()) {
      const refKey = pathKey(ref.path);
      if (key === refKey || key.startsWith(`${refKey}/`)) this._aliases.set(ref.config, refKey);
    }
    const el =
      samePath(path, this._sel) && this._selEl?.isConnected
        ? this._selEl
        : this._elementForPath(path);
    const next = setAt(this._draft, path, config);
    if (source === 'editor') this._editorDraft = next;
    if (el) {
      this._commit(next, 'none', `card:${key}`);
      try {
        (el as Loose).config = config;
      } catch {
        this._lovelaceFor = undefined;
      }
    } else {
      this._commit(next, 'now', `card:${key}`);
    }
  }

  private _parentList(path: ConfigPath): { list: ConfigPath; index: number } | null {
    const index = path[path.length - 1];
    if (typeof index !== 'number') return null;
    return { list: path.slice(0, -1), index };
  }

  private _deleteCard(path: ConfigPath): void {
    if (!this._parentList(path)) return;
    const index = path[path.length - 1] as number;
    const fs = this._fsEdit() ? this._fs : null;
    // Several cards (or a group) are picked: they all go, in one step.
    if (fs && fs.selection.length > 1 && fs.selection.includes(index)) {
      this._deleteMany([...fs.selection]);
      return;
    }
    // A child of a container is being edited: remove the child, not the container.
    if (this._childSel !== null && samePath(path, this._sel)) {
      this._deleteChild(index, this._childSel);
      return;
    }
    const label = this._label(getAt(this._draft, path));
    this._commit(removeAt(this._draft, path), 'now');
    this._sel = null;
    this._showToast({
      icon: 'mdi:delete',
      text: `${this._t('deleted', 'Removed')} ${label}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  private _duplicateCard(path: ConfigPath): void {
    const at = this._parentList(path);
    const card = getAt(this._draft, path);
    if (!at || !card) return;
    const copy = JSON.parse(JSON.stringify(card));
    this._commit(insertAt(this._draft, at.list, copy, at.index + 1), 'now');
    this._select([...at.list, at.index + 1]);
  }

  private _moveCard(path: ConfigPath, delta: number): void {
    const moved = moveBy(this._draft, path, delta);
    if (moved.config === this._draft) return;
    this._commit(moved.config, 'now');
    this._select(moved.path);
  }

  private _addInto: ConfigPath | null = null;

  /** A new Ultra Card that holds one module, built by the card itself so it gets real defaults. */
  private async _moduleCardConfig(type: string): Promise<Record<string, Loose>> {
    await stubCardConfig(this.hass, 'custom:ultra-card');
    const cls = customElements.get('ultra-card') as Loose;
    try {
      if (cls?.getStubConfigForModule) return await cls.getStubConfigForModule(type, this.hass);
    } catch {
      /* fall through */
    }
    const id = `${type}-${Date.now().toString(36)}`;
    return {
      type: 'custom:ultra-card',
      _config_version: 2,
      card_padding: 16,
      layout: { rows: [{ id: 'row1', columns: [{ id: 'col1', modules: [{ id, type }] }] }] },
    };
  }

  private async _addModule(type: string): Promise<void> {
    if (!this._draft || this._skipClick) return;
    const into = this._addInto;
    this._addInto = null;
    const config = await this._moduleCardConfig(type);
    if (this._addIntoCard(config)) return;
    if (into && getAt(this._draft, into.slice(0, -1))) this._insertCard(config, into);
    else this._insertCard(config);
  }

  /** Add what was just picked to the card named by `_addToCard`, as one more module. */
  private _addIntoCard(config: Loose): boolean {
    const index = this._addToCard;
    this._addToCard = null;
    if (index === null || !this._draft) return false;
    const path = [...this._cardsPath(), index];
    const card = getAt(this._draft, path);
    const modules = cardAsModules(config);
    const rows = card?.layout?.rows;
    if (
      !card ||
      !isUltraCardType(card.type) ||
      !Array.isArray(rows) ||
      !rows.length ||
      !modules.length
    )
      return false;
    const wanted = this._addToSlot;
    this._addToSlot = null;
    const row = rows.length - 1;
    const cols = rows[row]?.columns;
    if (!Array.isArray(cols) || !cols.length) return false;
    const column = cols.length - 1;
    const listPath: ConfigPath =
      wanted && getAt(card, wanted.slice(0, -1))
        ? wanted
        : ['layout', 'rows', row, 'columns', column, 'modules'];
    const before = Array.isArray(getAt(card, listPath))
      ? (getAt(card, listPath) as unknown[]).length
      : 0;
    let next = this._draft;
    if (!Array.isArray(getAt(card, listPath))) next = setAt(next, [...path, ...listPath], []);
    modules.forEach((m, i) => (next = insertAt(next, [...path, ...listPath], m, before + i)));
    this._commit(next, 'now');
    this._fly = null;
    if (wanted) this._select(path, false);
    else this._pickChild(index, [...listPath, before]);
    this._showToast({
      icon: 'mdi:plus',
      text: `${this._moduleLabel(modules[0])} ${this._t('added_to_card', 'added to the card')}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
    return true;
  }

  private _hasPro(): boolean {
    try {
      const u = ucCloudAuthService.checkIntegrationAuth(this.hass);
      return u?.subscription?.tier === 'pro' && u?.subscription?.status === 'active';
    } catch {
      return false;
    }
  }

  private async _addCard(type: string): Promise<void> {
    if (!this._draft || this._skipClick) return;
    const into = this._addInto;
    this._addInto = null;
    const config = await stubCardConfig(this.hass, type);
    if (this._addIntoCard(config)) return;
    if (into && getAt(this._draft, into.slice(0, -1))) this._insertCard(config, into);
    else this._insertCard(config);
  }

  private _insertCard(config: Record<string, Loose>, into?: ConfigPath, intoIndex?: number): void {
    if (!this._draft) return;
    let draft = this._draft;
    let list: ConfigPath;
    let index: number | undefined = into ? intoIndex : undefined;
    const at = this._sel && !into ? this._parentList(this._sel) : null;
    if (into) {
      list = into;
      if (!Array.isArray(getAt(draft, list))) draft = setAt(draft, list, []);
    } else if (at) {
      list = at.list;
      index = at.index + 1;
    } else {
      const view = draft.views?.[this._view] ?? {};
      const usesSections = view.type === 'sections' || Array.isArray(view.sections);
      if (usesSections && !(Array.isArray(view.sections) && view.sections.length)) {
        draft = setAt(draft, ['views', this._view, 'sections'], [{ type: 'grid', cards: [] }]);
      }
      list = defaultInsertList(draft, this._view);
      if (!Array.isArray(getAt(draft, list))) draft = setAt(draft, list, []);
    }
    const next = insertAt(draft, list, config, index);
    const finalIndex = index ?? (getAt(next, list) as unknown[]).length - 1;
    this._commit(next, 'now');
    this._fly = null;
    if (this._prefs.selectOnAdd) this._select([...list, finalIndex]);
    // On FreeSpace a new card takes the height its content needs.
    if (this._fsEdit() && list.length === 3 && list[2] === 'cards')
      this._placeWhenReady(finalIndex, undefined, undefined, 0);
  }

  private _addSection(): void {
    const path: ConfigPath = ['views', this._view, 'sections'];
    const sections = getAt(this._draft, path);
    const base = Array.isArray(sections) ? this._draft : setAt(this._draft, path, []);
    this._commit(insertAt(base, path, { type: 'grid', cards: [] }), 'now');
  }

  private _setView(value: Record<string, Loose>): void {
    const clean: Record<string, Loose> = {};
    for (const [k, v] of Object.entries(value || {})) {
      if (v === undefined || v === null || v === '') continue;
      if (k === 'subview' && v === false) continue;
      if (k === 'dense_section_placement' && v === false) continue;
      clean[k] = v;
    }
    // Only the fields this form owns change. Everything else on the page
    // (background, cards, layout) stays as the draft has it right now.
    const current = this._draft.views[this._view] ?? {};
    const merged: Record<string, Loose> = { ...current };
    for (const field of this._viewSchema(current) as Array<{ name: string }>) {
      if (field.name in clean) merged[field.name] = clean[field.name];
      else delete merged[field.name];
    }
    if (safeJson(merged) === safeJson(current)) return;
    this._commit(setAt(this._draft, ['views', this._view], merged), 'soon', `view:${this._view}`);
  }

  private _addPage(): void {
    const views = Array.isArray(this._draft?.views) ? this._draft.views : [];
    const page = {
      title: `${this._t('page', 'Page')} ${views.length + 1}`,
      type: 'sections',
      sections: [{ type: 'grid', cards: [] }],
    };
    this._commit(insertAt(this._draft, ['views'], page), 'now');
    this._sel = null;
    this._view = views.length;
  }

  private _duplicatePage(): void {
    const view = this._draft.views[this._view];
    const copy = JSON.parse(JSON.stringify(view));
    delete copy.path;
    if (copy.title) copy.title = `${copy.title} 2`;
    this._commit(insertAt(this._draft, ['views'], copy, this._view + 1), 'now');
    this._sel = null;
    this._view += 1;
  }

  private _movePage(delta: number): void {
    const moved = moveBy(this._draft, ['views', this._view], delta);
    if (moved.config === this._draft) return;
    this._commit(moved.config, 'now');
    this._sel = null;
    this._view = moved.path[1] as number;
  }

  private _deletePage(): void {
    if ((this._draft.views?.length ?? 0) < 2) return;
    this._commit(removeAt(this._draft, ['views', this._view]), 'now');
    this._sel = null;
    this._view = Math.max(0, this._view - 1);
    this._showToast({
      icon: 'mdi:delete',
      text: this._t('page_deleted', 'Page removed.'),
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  /** Fade the edge of the page tabs where more of them are out of sight. */
  private _fadePages = (): void => {
    const el = this.renderRoot.querySelector('.pages') as HTMLElement | null;
    if (!el) return;
    el.classList.toggle('more-left', el.scrollLeft > 4);
    el.classList.toggle('more-right', el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  private _goView(index: number): void {
    if (index === this._view) return;
    this._view = index;
    this._bgKind = null;
    this._menu = null;
    this._fs = null;
    this._sel = null;
    this._hover = null;
    this._selRect = null;
    this._hoverRect = null;
  }

  // ───────────────────────── settings panel ─────────────────────────

  private async _syncEditor(hassChanged: boolean): Promise<void> {
    const host = this.renderRoot.querySelector('#editor-host');
    const real = this._sel ? getAt(this._draft, this._sel) : null;
    // A module inside a container (at any depth) is edited as if it were a card
    // of its own: the form gets a stand-in card holding just that module.
    const child = this._childSel;
    const card = real && child ? soloCard(real, child) : real;
    if (real && child && !card) {
      // It is gone (undo, a delete somewhere else): back to the container.
      this._childSel = null;
      return;
    }
    if (!host || !card || this._code) {
      if (!host && this._editorEl) {
        this._editorEl.remove();
        this._editorEl = null;
        this._editorKey = '';
      }
      return;
    }
    const sel = this._sel;
    if (!sel) return;
    const key = `${pathKey(sel)}|${card.type}|${child ? child.join('.') : ''}`;
    if (key !== this._editorKey) {
      this._editorKey = key;
      const token = ++this._editorToken;
      this._editorEl?.remove();
      this._editorEl = null;
      this._editor = 'loading';
      this._editorDraft = this._draft;
      const el = (await createCardEditor(this.hass, card)) as Loose;
      if (token !== this._editorToken) return;
      if (!el) {
        this._editor = 'none';
        return;
      }
      el.lovelace = this._draft;
      el.studio = true;
      el.studioPart = partKey(this._part());
      this._modInfo = { single: false, tabs: [] };
      // Stay on the same tab from card to card (and coming back from Code).
      if (!['main', 'layout'].includes(this._ptab)) el.studioTab = this._ptab;
      el.addEventListener('uc-studio-module-info', (ev: Event) => {
        ev.stopPropagation();
        const d = (ev as CustomEvent).detail || {};
        this._modInfo = { single: !!d.single, tabs: Array.isArray(d.tabs) ? d.tabs : [] };
        if (this._part()) return;
        const known = this._modInfo.single && this._modInfo.tabs.includes(this._ptab);
        const card =
          this._ptab === 'card' &&
          this._childSel === null &&
          (this._modInfo.single || this._manyModules(getAt(this._draft, sel)));
        if (!known && !card && !['main', 'layout'].includes(this._ptab)) this._ptab = 'main';
        if (this._childSel !== null && this._ptab === 'layout') this._ptab = 'main';
      });
      el.addEventListener('uc-studio-expand', (ev: Event) => {
        ev.stopPropagation();
        // Wide, but the page keeps enough room to stay readable.
        const roomy = Math.round(
          Math.max(360, Math.min(this.offsetWidth * 0.62, this.offsetWidth - 440))
        );
        const widen = this._panelWidth < roomy - 8;
        this._panelWidth = widen ? roomy : 440;
        if (widen && this._fly === 'layers') this._fly = null;
        this._placeRings();
      });
      el.addEventListener('config-changed', (ev: Event) => {
        ev.stopPropagation();
        const next = (ev as CustomEvent).detail?.config;
        if (!next || !this._sel || key !== this._editorKey) return;
        // Some forms announce their defaults the moment they open. Nobody
        // touched anything yet, so that is not an edit and makes no draft.
        if (this._lastPanelGesture < this._editorMountedAt) return;
        if (child) {
          const now = getAt(this._draft, this._sel);
          const merged = now ? withSoloModule(now, child, next) : null;
          if (merged) this._setCard(this._sel, merged, 'editor');
          return;
        }
        this._setCard(this._sel, next, 'editor');
      });
      this._editorEl = el;
      this._editorMountedAt = Date.now();
      this._editor = 'ready';
      await this.updateComplete;
      const fresh = this.renderRoot.querySelector('#editor-host');
      if (token === this._editorToken && fresh && el.parentNode !== fresh) fresh.appendChild(el);
      return;
    }
    const el = this._editorEl;
    if (!el) return;
    if (el.parentNode !== host) host.appendChild(el);
    const partNow = partKey(this._part());
    if ((el as Loose).studioPart !== partNow) (el as Loose).studioPart = partNow;
    if (hassChanged) el.hass = this.hass;
    if (this._editorDraft !== this._draft) {
      // The card changed somewhere else (undo, code view): show that.
      this._editorDraft = this._draft;
      try {
        this._editorMountedAt = Date.now();
        el.lovelace = this._draft;
        el.setConfig?.(card);
      } catch {
        /* the form keeps its last valid state */
      }
    }
  }

  private _dumpYaml(value: unknown): string {
    try {
      return yaml.dump(value ?? {}, { lineWidth: -1, noRefs: true });
    } catch {
      return '';
    }
  }

  private _codeTarget(): unknown {
    return this._sel ? getAt(this._draft, this._sel) : this._draft?.views?.[this._view];
  }

  private _onCodeInput = (e: Event): void => {
    const detail = (e as CustomEvent).detail;
    e.stopPropagation();
    const text =
      detail && typeof detail.value === 'string'
        ? detail.value
        : (e.target as HTMLTextAreaElement).value;
    if (typeof text !== 'string' || text === this._codeText) return;
    this._codeText = text;
    let parsed: Loose;
    try {
      parsed = yaml.load(text);
    } catch (err: Loose) {
      this._codeError = err?.message || String(err);
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      this._codeError = this._t(
        'code_need_object',
        'This needs to be a list of settings, like "type: tile".'
      );
      return;
    }
    if (this._sel && typeof parsed.type !== 'string') {
      this._codeError = this._t('code_need_type', 'A card needs a "type" line.');
      return;
    }
    this._codeError = '';
    if (this._sel) {
      this._setCard(this._sel, parsed, 'code');
    } else {
      this._commit(
        setAt(this._draft, ['views', this._view], parsed),
        'soon',
        `view-code:${this._view}`
      );
    }
    // Keep what was typed (comments, spacing) while it still matches the draft.
    this._codeFor = this._draft;
  };

  private _viewSchema(view: Loose): unknown[] {
    const sections = view?.type === 'sections' || Array.isArray(view?.sections);
    return [
      { name: 'title', selector: { text: {} } },
      { name: 'icon', selector: { icon: {} } },
      { name: 'path', selector: { text: {} } },
      { name: 'theme', selector: { theme: {} } },
      ...(sections
        ? [
            { name: 'max_columns', selector: { number: { min: 1, max: 10, mode: 'slider' } } },
            { name: 'dense_section_placement', selector: { boolean: {} } },
          ]
        : []),
      { name: 'subview', selector: { boolean: {} } },
    ];
  }

  private _bgSchema(kind: BackgroundKind, view: Loose): unknown[] {
    const select = (options: string[]): unknown => ({ select: { mode: 'dropdown', options } });
    if (kind === 'css') return [{ name: 'css', selector: { text: {} } }];
    if (kind === 'color') return [{ name: 'color', selector: { color_rgb: {} } }];
    if (kind === 'gradient')
      return [
        { name: 'from', selector: { color_rgb: {} } },
        { name: 'to', selector: { color_rgb: {} } },
        { name: 'direction', selector: select(GRADIENT_DIRECTIONS) },
      ];
    return [
      { name: 'image', selector: IMAGE_SELECTOR },
      ...(view?.background?.image
        ? [
            {
              name: 'opacity',
              selector: { number: { min: 5, max: 100, step: 5, mode: 'slider' } },
            },
            { name: 'size', selector: select(['cover', 'contain', 'auto']) },
            {
              name: 'alignment',
              selector: select(['center', 'top center', 'bottom center', 'top left', 'top right']),
            },
            { name: 'repeat', selector: select(['no-repeat', 'repeat']) },
          ]
        : []),
    ];
  }

  private _bgLabel = (schema: { name: string }): string => {
    const labels: Record<string, string> = {
      image: this._t('bg_image', 'Picture behind the cards'),
      css: this._t('bg_css', 'Background (CSS)'),
      color: this._t('bg_color', 'Colour'),
      from: this._t('bg_from', 'Starts with'),
      to: this._t('bg_to', 'Ends with'),
      direction: this._t('bg_direction', 'Direction'),
      opacity: this._t('bg_opacity', 'How strong the picture shows'),
      size: this._t('bg_size', 'Fit'),
      alignment: this._t('bg_align', 'Position'),
      repeat: this._t('bg_repeat', 'Repeat'),
    };
    return labels[schema.name] ?? schema.name;
  };

  private _viewLabel = (schema: { name: string }): string => {
    const labels: Record<string, string> = {
      title: this._t('f_title', 'Page name'),
      icon: this._t('f_icon', 'Icon'),
      path: this._t('f_path', 'Web address (optional)'),
      theme: this._t('f_theme', 'Theme'),
      max_columns: this._t('f_columns', 'Most columns side by side'),
      dense_section_placement: this._t('f_dense', 'Fill gaps between sections'),
      subview: this._t('f_subview', 'Hide from the page tabs (sub page)'),
    };
    return labels[schema.name] ?? schema.name;
  };

  private _onPanelGesture = (): void => {
    this._lastPanelGesture = Date.now();
  };

  private _onGripDown = (e: PointerEvent): void => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = this._panelWidth;
    this._dragging = true;
    const move = (ev: PointerEvent): void => {
      const max = Math.max(360, this.offsetWidth * 0.7);
      this._panelWidth = Math.round(Math.min(max, Math.max(320, startW + (startX - ev.clientX))));
      this._panelUser = true;
    };
    const up = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      this._dragging = false;
      try {
        localStorage.setItem(PANEL_W_KEY, String(this._panelWidth));
      } catch {
        /* ignore */
      }
      this._placeRings();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  private _onKeydown = (e: KeyboardEvent): void => {
    if (!this._dash || this._load !== 'ready' || !this.isConnected) return;
    const path = e.composedPath();
    // A plain button in the panel (like a tab) still lets the keys reach the canvas.
    const onButton = path[0] instanceof HTMLButtonElement;
    const typing = path.some(n => {
      if (!(n instanceof HTMLElement)) return false;
      const tag = n.localName;
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        n.isContentEditable ||
        n.classList?.contains('panel') ||
        tag.endsWith('-dialog') ||
        tag === 'ha-dialog'
      );
    });
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      // Same as the Publish button: first show what will go live.
      if (this._dirty && !this._readOnly) this._review = true;
      return;
    }
    if (e.key === 'Escape' && this._review) {
      this._review = false;
      return;
    }
    const nudgeKey = e.key.startsWith('Arrow') || e.key === '[' || e.key === ']';
    const inField = path.some(
      n =>
        n instanceof HTMLElement &&
        (/^(input|textarea|select)$/.test(n.localName) || n.isContentEditable)
    );
    if (typing && !(onButton && nudgeKey && !inField)) return;
    if (e.key === 'Escape' && this._menu) {
      this._menu = null;
      return;
    }
    // FreeSpace has its own shortcuts while the pointer is working its canvas.
    if (this._fsEdit() && this._containerEl && path.includes(this._containerEl)) return;
    // Picked in Studio, the card still moves with the arrow keys and [ ].
    if (
      this._fsEdit() &&
      this._fs?.selection.length &&
      !mod &&
      (e.key.startsWith('Arrow') || e.key === '[' || e.key === ']')
    ) {
      e.preventDefault();
      this._fsCmd({ type: 'key', key: e.key, shiftKey: e.shiftKey, altKey: e.altKey });
      return;
    }
    const key = e.key.toLowerCase();
    if (mod && key === 'z') {
      e.preventDefault();
      if (e.shiftKey) this._redo();
      else this._undo();
    } else if (mod && key === 'y') {
      e.preventDefault();
      this._redo();
    } else if (mod && key === 'd' && this._sel) {
      e.preventDefault();
      this._dup(this._sel);
    } else if (mod && key === 'c' && this._sel && !window.getSelection()?.toString()) {
      e.preventDefault();
      this._copyCard(this._sel);
    } else if (mod && key === 'v' && (this._clip || this._fs?.canPaste)) {
      e.preventDefault();
      this._pasteCard();
    } else if (e.key === 'Tab' && !mod && !e.altKey) {
      // Walk through the cards on the page.
      const refs = this._refs();
      if (!refs.length) return;
      e.preventDefault();
      const at = this._sel ? refs.findIndex(r => samePath(r.path, this._sel)) : -1;
      const next =
        at < 0
          ? e.shiftKey
            ? refs.length - 1
            : 0
          : (at + (e.shiftKey ? -1 : 1) + refs.length) % refs.length;
      this._select(refs[next].path);
    } else if (e.key === '?' && !mod) {
      e.preventDefault();
      this._keysOpen = !this._keysOpen;
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && this._sel) {
      e.preventDefault();
      this._deleteCard(this._sel);
    } else if (e.key === 'Escape' && this._keysOpen) {
      this._keysOpen = false;
    } else if (e.key === 'Escape') {
      if (this._fly) this._fly = null;
      else if (this._sel) this._select(null);
    }
  };

  // ───────────────────────── render ─────────────────────────

  protected override render(): TemplateResult {
    if (!this._dash) return this._renderHome();
    return this._renderWorkspace();
  }

  private _renderWorkspace(): TemplateResult {
    const dash = this._dash;
    if (!dash) return html``;
    const ready = this._load === 'ready';
    const views: Loose[] = ready && Array.isArray(this._draft?.views) ? this._draft.views : [];
    const narrow = this.layout === 'narrow';
    const panelOpen = ready && !this._preview && (narrow ? this._sheet : true);
    const flyOpen = ready && !this._preview && !!this._fly;
    // Away from phones the flyout is a drop-down under the top bar: a click beside it closes it.
    const showScrim = ready && ((narrow && (panelOpen || flyOpen)) || flyOpen);

    return html`
      <div class="ws">
        <div class="head">
          <div class="top">
            <button class="ib" title=${this._t('back', 'All dashboards')} @click=${this._close}>
              <ha-icon icon="mdi:arrow-left"></ha-icon>
            </button>
            <div class="top-title">
              <ha-icon icon=${dash.icon}></ha-icon>
              <span>${dash.title}</span>
            </div>
            ${
              ready
                ? html`
                    <span class="brk"></span>
                    <div
                      class="pages"
                      role="tablist"
                      @scroll=${this._fadePages}
                      @wheel=${(e: WheelEvent) => {
                        const el = e.currentTarget as HTMLElement;
                        if (
                          el.scrollWidth <= el.clientWidth ||
                          Math.abs(e.deltaX) > Math.abs(e.deltaY)
                        )
                          return;
                        e.preventDefault();
                        el.scrollLeft += e.deltaY;
                      }}
                    >
                      ${views.map(
                        (v, i) => html`
                          <button
                            class="page-tab ${i === this._view ? 'active' : ''}"
                            role="tab"
                            aria-selected=${i === this._view ? 'true' : 'false'}
                            @click=${() => this._goView(i)}
                          >
                            ${v?.icon ? html`<ha-icon icon=${v.icon}></ha-icon>` : nothing}
                            ${v?.title || (v?.icon ? '' : `${this._t('page', 'Page')} ${i + 1}`)}
                          </button>
                        `
                      )}
                      <button
                        class="ib"
                        title=${this._t('add_page', 'Add a page')}
                        @click=${this._addPage}
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                      </button>
                    </div>
                    <div class="top-tools">
                      <span
                        class="draft ${this._dirty ? 'dirty' : ''}"
                        title=${
                          this._dirty
                            ? this._t('draft_tip', 'Only you see these changes until you publish.')
                            : this._t('live_tip', 'Studio matches the live dashboard.')
                        }
                      >
                        <i></i>
                        <span class="wide-only"
                          >${this._dirty ? this._t('draft', 'Draft') : this._t('live', 'Up to date')}</span
                        >
                      </span>
                      ${narrow ? this._renderUndoRedo() : nothing}
                      <button
                        class="ib ${this._preview ? 'on' : ''}"
                        title=${
                          this._preview
                            ? this._t('preview_off', 'Back to editing')
                            : this._t('preview_on', 'Preview: use the page like it is live')
                        }
                        @click=${() => {
                          // A FreeSpace page previews at the size that was being edited.
                          if (!this._preview && this._isFreeSpace()) {
                            const bp = this._fs?.breakpoint;
                            this._device = bp === 'phone' || bp === 'tablet' ? bp : 'desktop';
                          }
                          this._preview = !this._preview;
                        }}
                      >
                        <ha-icon icon=${this._preview ? 'mdi:pencil' : 'mdi:play'}></ha-icon>
                      </button>
                      ${
                        this._readOnly
                          ? html`<button class="btn" @click=${this._copyYaml}>
                              <ha-icon icon="mdi:content-copy"></ha-icon>
                              <span class="wide-only">${this._t('copy_yaml', 'Copy YAML')}</span>
                            </button>`
                          : html`<button
                              class="btn primary"
                              ?disabled=${!this._dirty || this._publishing}
                              @click=${() => (this._review = true)}
                            >
                              <ha-icon
                                class=${this._publishing ? 'spin' : ''}
                                icon=${this._publishing ? 'mdi:loading' : 'mdi:rocket-launch'}
                              ></ha-icon>
                              ${this._t('publish', 'Publish')}
                            </button>`
                      }
                    </div>
                  `
                : html`<div style="flex:1"></div>`
            }
          </div>
          ${ready && !narrow && !this._preview ? this._renderToolStrip() : nothing}
        </div>

        <div class="body">
          ${ready ? this._renderBody(views, panelOpen, flyOpen, showScrim) : this._renderLoadState()}
          ${
            this._toast
              ? html`<div class="toast" role="status">
                  ${this._toast.icon ? html`<ha-icon icon=${this._toast.icon}></ha-icon>` : nothing}
                  <span>${this._toast.text}</span>
                  ${
                    this._toast.action
                      ? html`<button
                          @click=${() => {
                            const run = this._toast?.run;
                            this._toast = null;
                            run?.();
                          }}
                        >
                          ${this._toast.action}
                        </button>`
                      : nothing
                  }
                </div>`
              : nothing
          }
        </div>

        ${
          ready && !this._preview
            ? html`<div class="bottom">
                ${this._railButton('layers', 'mdi:layers-triple', this._t('layers', 'Layers'))}
                ${this._railButton('add', 'mdi:plus-box', this._t('add', 'Add'))}
                <button
                  class="rail-btn ${this._sheet ? 'on' : ''}"
                  @click=${() => {
                    this._fly = null;
                    this._sheet = !this._sheet;
                  }}
                >
                  <ha-icon icon="mdi:tune-variant"></ha-icon>${
                    this._sel ? this._t('settings', 'Settings') : this._t('page', 'Page')
                  }
                </button>
                ${this._railButton('history', 'mdi:history', this._t('history', 'History'))}
              </div>`
            : nothing
        }
      </div>
    `;
  }

  private _renderLoadState(): TemplateResult {
    const dash = this._dash;
    if (!dash) return html``;
    const href = `/${dash.urlPath ?? 'lovelace'}`;
    if (this._load === 'loading') {
      return html`<div class="canvas full">
        <div class="canvas-msg">
          <ha-icon class="spin" icon="mdi:loading"></ha-icon>
          <p>${this._t('opening', 'Opening your dashboard…')}</p>
        </div>
      </div>`;
    }
    if (this._load === 'generated') {
      return html`<div class="canvas full">
        <div class="canvas-msg">
          <ha-icon icon="mdi:auto-fix"></ha-icon>
          <h3>${this._t('generated_title', 'Home Assistant builds this dashboard for you')}</h3>
          <p>
            ${this._t(
              'generated_body',
              'It has no saved layout yet. Copy the layout Home Assistant made into Studio, or start from a blank page. Nothing changes until you publish.'
            )}
          </p>
          ${
            this._readOnly
              ? nothing
              : html`<div class="msg-actions">
                  <button
                    class="btn primary"
                    ?disabled=${this._copying}
                    @click=${() => this._copyGenerated(false)}
                  >
                    <ha-icon
                      class=${this._copying ? 'spin' : ''}
                      icon=${this._copying ? 'mdi:loading' : 'mdi:content-copy'}
                    ></ha-icon
                    >${
                      this._copying
                        ? this._t('copying', 'Copying the layout…')
                        : this._t('copy_generated', 'Copy this layout into Studio')
                    }
                  </button>
                  <button
                    class="btn"
                    ?disabled=${this._copying}
                    @click=${() => this._copyGenerated(true)}
                  >
                    <ha-icon icon="mdi:file-outline"></ha-icon
                    >${this._t('start_blank', 'Start from a blank page')}
                  </button>
                </div>`
          }
          <a class="link" href=${href}> ${this._t('open_in_ha', 'Open in Home Assistant')} </a>
        </div>
      </div>`;
    }
    return html`<div class="canvas full">
      <div class="canvas-msg">
        <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
        <h3>${this._t('error_title', 'This dashboard could not be opened')}</h3>
        <p>${this._loadError}</p>
        <button class="btn" @click=${() => this._open(dash)}>
          <ha-icon icon="mdi:refresh"></ha-icon>${this._t('retry', 'Try again')}
        </button>
      </div>
    </div>`;
  }

  private _setPref(
    key: 'smartGuides' | 'snap' | 'hoverOutline' | 'selectOnAdd',
    on: boolean
  ): void {
    writePref(PREF_KEYS[key], on);
    this._prefs = { ...this._prefs, [key]: on };
    if (key === 'hoverOutline' && !on) {
      this._hover = null;
      this._hoverRect = null;
    }
    this._fsCmd({ type: 'prefs-changed' });
  }

  /** FreeSpace's canvas tools, in a row above the page instead of floating over the cards. */
  private _renderFsBar(strip = false): TemplateResult | typeof nothing {
    const t = this._fs?.tools;
    if (!t || !this._fs || !this._fsEdit() || this._preview) return nothing;
    const bp = this._fs.breakpoint ?? 'desktop';
    const tool = (
      icon: string,
      label: string,
      run: () => void,
      opts: { on?: boolean; disabled?: boolean; text?: string } = {}
    ): TemplateResult =>
      html`<button
        class="ft ${opts.on ? 'on' : ''}"
        title=${label}
        aria-label=${label}
        aria-pressed=${opts.on === undefined ? nothing : opts.on ? 'true' : 'false'}
        ?disabled=${opts.disabled}
        @click=${run}
      >
        <ha-icon icon=${icon}></ha-icon>${opts.text ? html`<span>${opts.text}</span>` : nothing}
      </button>`;
    const modeSeg =
      bp !== 'desktop'
        ? html`<span class="ft-sep"></span>
            <div
              class="ft-seg"
              role="radiogroup"
              aria-label=${this._t('fs_bp_mode', 'Layout for this size')}
            >
              ${tool(
                'mdi:monitor',
                this._t('fs_use_desktop', 'Use the Desktop layout, shrunk to fit'),
                () => this._fsCmd({ type: 'bp-mode', value: 'desktop' }),
                {
                  on: !this._fs.custom,
                  text: this._t('fs_use_desktop_short', 'Desktop'),
                }
              )}
              ${tool(
                'mdi:pencil',
                this._t('fs_custom', 'Arrange this size on its own'),
                () => this._fsCmd({ type: 'bp-mode', value: 'custom' }),
                {
                  on: this._fs.custom,
                  text: this._t('fs_custom_short', 'Own layout'),
                }
              )}
            </div>`
        : nothing;
    const view = html`
      ${tool(
        'mdi:grid',
        this._t('fs_canvas', 'Canvas: guides, grid and wallpaper'),
        () => this._fsCmd({ type: 'canvas-panel' }),
        { on: t.canvas }
      )}
      ${tool(
        'mdi:keyboard-outline',
        this._t('fs_shortcuts', 'Keyboard shortcuts'),
        () => this._fsCmd({ type: 'shortcuts' }),
        { on: t.shortcuts }
      )}
    `;
    const wrap = (inner: TemplateResult): TemplateResult =>
      strip
        ? html`<span class="tl">${this._t('tools_canvas', 'Canvas')}</span>
            <div class="tg" role="group" aria-label=${this._t('fs_tools', 'Canvas tools')}>
              ${inner}
            </div>`
        : html`<div class="fs-bar" role="toolbar" aria-label=${this._t('fs_tools', 'Canvas tools')}>
            ${inner}
          </div>`;
    return wrap(html`
      ${
        !strip
          ? html`<div
                class="ft-seg"
                role="radiogroup"
                aria-label=${this._t('device', 'Screen size')}
              >
                ${FS_SIZES.map(z =>
                  tool(
                    z.icon,
                    this._t(`fs_${z.id}`, z.label),
                    () => this._fsCmd({ type: 'breakpoint', breakpoint: z.id }),
                    {
                      on: bp === z.id,
                    }
                  )
                )}
              </div>
              ${modeSeg}
              <span class="ft-sep"></span>`
          : nothing
      }
      ${
        t.stacked
          ? nothing
          : tool(
              'mdi:hand-back-right-outline',
              this._t('fs_hand', 'Hand: drag to move around (H or Space)'),
              () => this._fsCmd({ type: 'hand' }),
              { on: t.hand }
            )
      }
      ${tool(
        'mdi:checkbox-multiple-marked-outline',
        this._t('fs_multi', 'Select several: tap cards or drag a box'),
        () => this._fsCmd({ type: 'multi' }),
        { on: t.multi, disabled: !this._fs.editing }
      )}
      ${
        t.canZoom
          ? html`<span class="ft-sep"></span>
              ${tool(
                'mdi:magnify-minus-outline',
                this._t('fs_zoom_out', 'Zoom out'),
                () => this._fsCmd({ type: 'zoom', value: 'out' }),
                { disabled: !t.canZoomOut }
              )}
              <button
                class="ft zoom"
                title=${this._t('fs_zoom_fit', 'Fit to the window')}
                @click=${() => this._fsCmd({ type: 'zoom', value: 'fit' })}
              >
                ${t.zoom}%
              </button>
              ${tool(
                'mdi:magnify-plus-outline',
                this._t('fs_zoom_in', 'Zoom in'),
                () => this._fsCmd({ type: 'zoom', value: 'in' }),
                { disabled: !t.canZoomIn }
              )}`
          : nothing
      }
      ${
        t.grid
          ? html`<span class="ft-sep"></span> ${tool(
                'mdi:magnet',
                this._t('fs_snap', 'Snap to grid'),
                () => this._fsCmd({ type: 'snap' }),
                {
                  on: !!(this._fs as Loose)?.prefs?.snap,
                }
              )}`
          : nothing
      }
      ${this.layout === 'narrow' ? nothing : modeSeg}
      ${
        t.copyFrom.length
          ? html`${tool(
              'mdi:content-copy',
              this._t('fs_copy_from', 'Copy the layout from another size'),
              () => (this._copyFromOpen = !this._copyFromOpen),
              { on: this._copyFromOpen, text: this._t('fs_copy_from_short', 'Copy layout') }
            )}
            ${
              this._copyFromOpen
                ? t.copyFrom.map(b => {
                    const size = FS_SIZES.find(z => z.id === b);
                    return tool(
                      size?.icon ?? 'mdi:monitor',
                      this._t('fs_copy_from_one', 'Copy the {from} layout here').replace(
                        '{from}',
                        this._t(`fs_${b}`, size?.label ?? b)
                      ),
                      () => {
                        this._copyFromOpen = false;
                        this._fsCmd({ type: 'copy-from', breakpoint: b });
                      },
                      { text: this._t(`fs_${b}`, size?.label ?? b) }
                    );
                  })
                : nothing
            }`
          : nothing
      }
      ${
        !strip && bp !== 'desktop' && !this._fs.custom
          ? html`<span class="ft-hint"
              >${this._t(
                'fs_phone_hint',
                'Shows the Desktop layout. Pick Own layout to arrange this size.'
              )}</span
            >`
          : nothing
      }
      ${strip ? html`<span class="ft-sep"></span>` : html`<span class="ft-grow"></span>`} ${view}
    `);
  }

  private _renderMismatch(): TemplateResult {
    const card = loadedCardInfo();
    const text =
      this._mismatch === 'card-missing'
        ? this._t(
            'mismatch_card_missing',
            'Ultra Card is not loaded on this dashboard, so Studio can only show and move cards. Install Ultra Card (HACS or Marketplace), then refresh.'
          )
        : this._mismatch === 'card-old'
          ? this._t(
              'mismatch_card_old',
              'Your Ultra Card ({version}) is older than this UC Studio. Update Ultra Card, then refresh, so every Studio tool works.'
            ).replace('{version}', card.version || '?')
          : this._t(
              'mismatch_studio_old',
              'Your Ultra Card ({version}) is newer than this UC Studio. Update Ultra Card Connect, then restart Home Assistant, so every Studio tool works.'
            ).replace('{version}', card.version || '?');
    return html`<div class="banner warn" role="status">
      <ha-icon icon="mdi:update"></ha-icon>
      <span>${text}</span>
      <button class="btn small primary" @click=${() => window.location.reload()}>
        ${this._t('refresh', 'Refresh')}
      </button>
    </div>`;
  }

  private _setGridLook(style: 'dots' | 'lines' | 'none'): void {
    try {
      const raw = JSON.parse(window.localStorage?.getItem(PREF_KEYS.canvasLook) || 'null') || {};
      window.localStorage?.setItem(PREF_KEYS.canvasLook, JSON.stringify({ ...raw, style }));
    } catch {
      /* blocked storage */
    }
    this._prefs = { ...this._prefs, grid: style };
    this._fsCmd({ type: 'prefs-changed' });
  }

  private _renderSettings(close: TemplateResult): TemplateResult {
    const p = this._prefs;
    const row = (
      key: 'smartGuides' | 'snap' | 'hoverOutline' | 'selectOnAdd',
      icon: string,
      title: string,
      hint: string
    ): TemplateResult =>
      html`<label class="pref">
        <ha-icon icon=${icon}></ha-icon>
        <span class="pref-text"><b>${title}</b><small>${hint}</small></span>
        <ha-switch
          .checked=${p[key]}
          @change=${(e: Event) => this._setPref(key, (e.target as HTMLInputElement).checked)}
        ></ha-switch>
      </label>`;
    const looks: Array<['dots' | 'lines' | 'none', string]> = [
      ['dots', this._t('grid_dots', 'Dots')],
      ['lines', this._t('grid_lines', 'Lines')],
      ['none', this._t('grid_none', 'None')],
    ];
    return html`
      <div class="fly-head"><span>${this._t('settings', 'Settings')}</span>${close}</div>
      <div class="fly-scroll">
        <div class="add-title">
          <ha-icon icon="mdi:vector-square"></ha-icon
          ><span>${this._t('settings_canvas', 'Moving and sizing')}</span>
        </div>
        ${row(
          'smartGuides',
          'mdi:arrow-collapse-horizontal',
          this._t('pref_guides', 'Alignment guides'),
          this._t(
            'pref_guides_hint',
            'Lines appear and cards click into place when an edge or centre lines up with another card or the canvas.'
          )
        )}
        ${row(
          'snap',
          'mdi:magnet',
          this._t('pref_snap', 'Snap to grid'),
          this._t('pref_snap_hint', 'Cards move and resize in grid steps.')
        )}
        <div class="pref">
          <ha-icon icon="mdi:dots-grid"></ha-icon>
          <span class="pref-text"
            ><b>${this._t('pref_grid', 'Grid on the canvas')}</b
            ><small>${this._t('pref_grid_hint', 'What the editing grid looks like.')}</small></span
          >
        </div>
        <div class="add-filter">
          ${looks.map(
            ([id, label]) =>
              html`<button class=${p.grid === id ? 'on' : ''} @click=${() => this._setGridLook(id)}>
                ${label}
              </button>`
          )}
        </div>
        <div class="add-title">
          <ha-icon icon="mdi:tune-variant"></ha-icon
          ><span>${this._t('settings_studio', 'Studio')}</span>
        </div>
        ${row(
          'hoverOutline',
          'mdi:select',
          this._t('pref_hover', 'Outline cards under the pointer'),
          this._t('pref_hover_hint', 'Shows which card a click will pick.')
        )}
        ${row(
          'selectOnAdd',
          'mdi:cursor-default-click-outline',
          this._t('pref_select_add', 'Open settings for new cards'),
          this._t('pref_select_add_hint', 'A card you add is selected straight away.')
        )}
        <button class="keys-link" @click=${() => (this._keysOpen = true)}>
          <ha-icon icon="mdi:keyboard-outline"></ha-icon>
          ${this._t('keys_title', 'Keyboard shortcuts')}
        </button>
        <div class="empty" style="padding:12px 4px;text-align:left">
          ${this._t(
            'settings_note',
            'These are your preferences in this browser. They do not change the dashboard. Guides, snapping and the grid apply to FreeSpace pages.'
          )}
        </div>
      </div>
    `;
  }

  private _setLayersOpen(open: boolean): void {
    this._layersOpen = open;
    try {
      localStorage.setItem('uc-studio:layers-open', open ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  /** Layers at the top of the right sidebar: a heading that folds it, the tree, and a bar to size it. */
  private _renderDockLayers(): TemplateResult {
    const open = this._layersOpen;
    const count = this._fsEdit() && this._fs ? this._fs.layers.length : this._refs().length;
    return html`<div
      class="dock ${open ? '' : 'folded'}"
      style=${this._layersH ? `--layers-h:${this._layersH}px` : ''}
      @pointerenter=${() => (this._inFly = true)}
      @pointerleave=${() => (this._inFly = false)}
    >
      <button
        class="dock-head"
        aria-expanded=${open ? 'true' : 'false'}
        @click=${() => this._setLayersOpen(!open)}
      >
        <ha-icon class="dock-ic" icon="mdi:layers-triple-outline"></ha-icon>
        <span class="dock-name">${this._t('layers', 'Layers')}</span>
        <span class="dock-count">${count}</span>
        <ha-icon class="dock-caret" icon="mdi:chevron-down"></ha-icon>
      </button>
      ${
        open
          ? html`<div class="dock-body">${this._renderFly('layers', true)}</div>
              <div
                class="dock-size"
                role="separator"
                aria-orientation="horizontal"
                title=${this._t('layers_resize', 'Drag to make Layers taller or shorter')}
                @pointerdown=${this._onDockSizeDown}
              ></div>`
          : nothing
      }
    </div>`;
  }

  private _onDockSizeDown = (e: PointerEvent): void => {
    e.preventDefault();
    const body = (e.currentTarget as HTMLElement).previousElementSibling as HTMLElement | null;
    const panel = (e.currentTarget as HTMLElement).closest('.panel') as HTMLElement | null;
    if (!body || !panel) return;
    const startY = e.clientY;
    const startH = body.getBoundingClientRect().height;
    const max = Math.max(160, panel.getBoundingClientRect().height - 260);
    const move = (ev: PointerEvent): void => {
      this._layersH = Math.round(Math.max(72, Math.min(max, startH + ev.clientY - startY)));
    };
    const up = (): void => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
      try {
        if (this._layersH) localStorage.setItem('uc-studio:layers-h', String(this._layersH));
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  };

  private _toggleFly(fly: Fly): void {
    this._fly = this._fly === fly ? null : fly;
  }

  private _renderUndoRedo(): TemplateResult {
    return html`<button
        class="ib"
        title="${this._t('undo', 'Undo')} (Ctrl+Z)"
        ?disabled=${!this._history.canUndo}
        @click=${this._undo}
      >
        <ha-icon icon="mdi:undo"></ha-icon>
      </button>
      <button
        class="ib"
        title="${this._t('redo', 'Redo')} (Ctrl+Shift+Z)"
        ?disabled=${!this._history.canRedo}
        @click=${this._redo}
      >
        <ha-icon icon="mdi:redo"></ha-icon>
      </button>`;
  }

  /** Screen size: the page's own sizes on FreeSpace, a preview width elsewhere. */
  private _renderScreenSeg(): TemplateResult {
    return html` <div class="seg" role="group" aria-label=${this._t('device', 'Screen size')}>
      ${
        this._isFreeSpace() && !this._preview
          ? FS_SIZES.map(
              b => html`
                <button
                  class=${(this._fs?.breakpoint ?? 'desktop') === b.id ? 'on' : ''}
                  title=${this._t(`fs_${b.id}`, b.label)}
                  @click=${() => this._fsCmd({ type: 'breakpoint', breakpoint: b.id })}
                >
                  <ha-icon icon=${b.icon}></ha-icon>
                </button>
              `
            )
          : (['desktop', 'tablet', 'phone'] as Device[]).map(
              d => html`
                <button
                  class=${this._device === d ? 'on' : ''}
                  title=${
                    d === 'desktop'
                      ? this._t('dev_desktop', 'Desktop')
                      : d === 'tablet'
                        ? this._t('dev_tablet', 'Tablet')
                        : this._t('dev_phone', 'Phone')
                  }
                  @click=${() => {
                    this._device = d;
                  }}
                >
                  <ha-icon
                    icon=${
                      d === 'desktop'
                        ? 'mdi:monitor'
                        : d === 'tablet'
                          ? 'mdi:tablet'
                          : 'mdi:cellphone'
                    }
                  ></ha-icon>
                </button>
              `
            )
      }
    </div>`;
  }

  /**
   * The tool strip under the top bar (not on phones): the top bar says where you are
   * and whether it is saved, this row holds everything you work with.
   */
  private _renderToolStrip(): TemplateResult {
    const ib = (
      id: string,
      icon: string,
      label: string,
      run: () => void,
      on = false
    ): TemplateResult =>
      html`<button
        class="ft ${on ? 'on' : ''}"
        data-tool=${id}
        title=${label}
        aria-label=${label}
        @click=${run}
      >
        <ha-icon icon=${icon}></ha-icon>
      </button>`;
    return html`<div class="tools" role="toolbar" aria-label=${this._t('tools', 'Tools')}>
      <button
        class="btn top-add ${this._fly === 'add' ? 'on' : ''}"
        title=${this._t('add', 'Add')}
        aria-expanded=${this._fly === 'add' ? 'true' : 'false'}
        @click=${() => this._toggleFly('add')}
      >
        <ha-icon icon="mdi:plus"></ha-icon><span>${this._t('add', 'Add')}</span>
      </button>
      <span class="tl">${this._t('tools_edit', 'Edit')}</span>
      <div class="tg" role="group" aria-label=${this._t('tools_edit', 'Edit')}>
        ${this._renderUndoRedo()}
        ${ib(
          'history',
          'mdi:history',
          this._t('history', 'History'),
          () => this._toggleFly('history'),
          this._fly === 'history'
        )}
      </div>
      <span class="tl">${this._t('tools_screen', 'Screen')}</span>
      <div class="tg bare">${this._renderScreenSeg()}</div>
      ${this._renderFsBar(true)}
      <span class="ft-grow"></span>
      <div class="tg" role="group" aria-label=${this._t('settings', 'Settings')}>
        ${ib('background', 'mdi:image-outline', this._t('background', 'Background'), () =>
          this._openBackground()
        )}
        ${ib(
          'room',
          this._roomy ? 'mdi:arrow-collapse-horizontal' : 'mdi:arrow-expand-horizontal',
          this._roomy
            ? this._t('room_off', "Show Home Assistant's sidebar again")
            : this._t('room_on', "More room: hide Home Assistant's sidebar"),
          this._toggleRoom,
          this._roomy
        )}
        ${ib(
          'settings',
          'mdi:cog-outline',
          this._t('settings', 'Settings'),
          () => this._toggleFly('settings'),
          this._fly === 'settings'
        )}
      </div>
    </div>`;
  }

  private _railButton(fly: Fly, icon: string, label: string): TemplateResult {
    if (fly === 'layers' && this.layout !== 'narrow')
      return html`<button
        class="rail-btn ${this._layersOpen ? 'on' : ''}"
        @click=${() => this._setLayersOpen(!this._layersOpen)}
      >
        <ha-icon icon=${icon}></ha-icon>${label}
      </button>`;
    return html`<button
      class="rail-btn ${this._fly === fly ? 'on' : ''}"
      @click=${() => {
        this._fly = this._fly === fly ? null : fly;
        if (this.layout === 'narrow') this._sheet = false;
      }}
    >
      <ha-icon icon=${icon}></ha-icon>${label}
    </button>`;
  }

  private _renderBody(
    views: Loose[],
    panelOpen: boolean,
    flyOpen: boolean,
    showScrim: boolean
  ): TemplateResult {
    const hasViews = views.length > 0;
    const selCard = this._sel ? getAt(this._draft, this._sel) : null;
    const below = (r: Rect): boolean => r.top < 30;
    const slim = (r: Rect): boolean => r.width < 300;
    return html`
      <div
        class="fly ${flyOpen ? '' : 'closed'} ${this._sheetDrag ? 'sheet-drag' : ''} ${
          this._fly === 'add' || this._fly === 'layers' ? '' : 'at-end'
        } ${this._ghost ? 'drag-away' : ''}"
        style=${this._sheetH ? `--sheet-h:${this._sheetH}px` : ''}
        aria-hidden=${flyOpen ? 'false' : 'true'}
        @pointerenter=${() => (this._inFly = true)}
        @pointerleave=${() => (this._inFly = false)}
      >
        ${this._renderSheetHandle('fly')}
        <div class="fly-inner">${this._fly ? this._renderFly(this._fly) : nothing}</div>
      </div>

      <div style="flex:1;min-width:0;min-height:0;display:flex;flex-direction:column">
        ${
          this._conflict
            ? html`<div class="banner">
                <ha-icon icon="mdi:alert"></ha-icon>
                <span
                  >${this._t(
                    'conflict',
                    'This dashboard was changed somewhere else after you opened it.'
                  )}</span
                >
                <button class="btn small" @click=${this._reloadRemote}>
                  ${this._t('conflict_reload', 'Load that version')}
                </button>
                <button class="btn small primary" @click=${() => this._publish(true)}>
                  ${this._t('conflict_overwrite', 'Publish mine anyway')}
                </button>
              </div>`
            : nothing
        }
        ${this._mismatch ? this._renderMismatch() : nothing}
        ${
          this._fsStale && !this._mismatch
            ? html`<div class="banner">
                <ha-icon icon="mdi:refresh"></ha-icon>
                <span
                  >${this._t(
                    'fs_stale',
                    'This page is still running the Ultra Card version from before the update, so some Studio tools are missing here. Refresh the browser to finish updating.'
                  )}</span
                >
                <button class="btn small primary" @click=${() => window.location.reload()}>
                  ${this._t('refresh', 'Refresh')}
                </button>
              </div>`
            : nothing
        }
        ${
          this._readOnly
            ? html`<div class="banner">
                <ha-icon icon="mdi:file-code-outline"></ha-icon>
                <span
                  >${this._t(
                    'yaml_banner',
                    'This dashboard lives in a YAML file, so Studio cannot save it. Edit here, then copy the YAML into your file.'
                  )}</span
                >
              </div>`
            : nothing
        }
        ${this.layout === 'narrow' ? this._renderFsBar() : nothing}
        <div
          class="canvas ${this._device === 'desktop' || this._fsFull() ? 'full' : ''}"
          @contextmenu=${(e: MouseEvent) => {
            // Empty space around the page: the page's own menu.
            if (e.defaultPrevented || this._preview || !hasViews) return;
            this._openMenu(e, null, this._fsEdit() ? undefined : this._sectionAt(e, []));
          }}
        >
          <div
            class="canvas-inner"
            style="position:relative;min-height:100%;${
              this.layout === 'narrow' && (panelOpen || flyOpen) ? 'padding-bottom:70vh' : ''
            }"
          >
            <div
              class="frame-wrap"
              style="--frame-w:${this._fsFull() ? '100%' : DEVICE_WIDTH[this._device]}"
            >
              <div class="frame-bg" style=${styleMap(this._bgStyle())}></div>
              ${
                hasViews
                  ? html`<div
                      id="frame"
                      class=${this._preview ? '' : 'select'}
                      @click=${{ handleEvent: this._onCanvasClick, capture: true }}
                      @pointerdown=${{
                        handleEvent: (e: PointerEvent) => {
                          this._onCanvasDown(e);
                          this._swallow(e);
                        },
                        capture: true,
                      }}
                      @pointerup=${{ handleEvent: this._swallow, capture: true }}
                      @mousedown=${{ handleEvent: this._swallow, capture: true }}
                      @mouseup=${{ handleEvent: this._swallow, capture: true }}
                      @touchstart=${{ handleEvent: this._swallow, capture: true, passive: true }}
                      @touchend=${{ handleEvent: this._swallow, capture: true }}
                      @dblclick=${{ handleEvent: this._swallow, capture: true }}
                      @contextmenu=${{ handleEvent: this._onCanvasMenu, capture: true }}
                      @dragstart=${(e: Event) => {
                        if (!this._fsEdit() && !this._preview) e.preventDefault();
                      }}
                      @uc-fs-state=${this._onFsState}
                      @uc-fs-drop-on=${this._onFsDropOn}
                      @fs-select-card=${this._onFsSelect}
                      @fs-interaction-start=${this._onFsSelect}
                      @ll-edit-card=${this._onLlEdit}
                      @ll-delete-card=${this._onLlDelete}
                      @keydown=${{ handleEvent: this._swallow, capture: true }}
                      @pointermove=${{ handleEvent: this._onCanvasMove, capture: true }}
                      @pointerleave=${this._onCanvasLeave}
                    ></div>`
                  : html`<div class="canvas-msg">
                      <ha-icon icon="mdi:view-dashboard-outline"></ha-icon>
                      <h3>${this._t('no_pages', 'This dashboard has no pages yet')}</h3>
                      <button class="btn primary" @click=${this._addPage}>
                        <ha-icon icon="mdi:plus"></ha-icon>${this._t('add_page', 'Add a page')}
                      </button>
                    </div>`
              }
            </div>
            ${
              this._drop
                ? html`<div
                    class="drop-bar"
                    style="top:${this._drop.rect.top}px;left:${this._drop.rect.left}px;width:${
                      this._drop.rect.width
                    }px;height:${this._drop.rect.height}px"
                  ></div>`
                : nothing
            }
            ${
              this._dropIn
                ? html`<div
                    class="ring drop-in"
                    style="top:${this._dropIn.rect.top}px;left:${this._dropIn.rect.left}px;width:${
                      this._dropIn.rect.width
                    }px;height:${this._dropIn.rect.height}px"
                  >
                    <span class="ring-label"
                      ><ha-icon icon="mdi:subdirectory-arrow-right"></ha-icon>${this._t(
                        'drop_inside',
                        'Drop inside'
                      )}
                      ${this._dropIn.name}</span
                    >
                  </div>`
                : nothing
            }
            ${[
              [this._partHoverRect, this._partHover, 'hover'] as const,
              [this._partRect, this._part(), 'sel'] as const,
            ].map(([rect, part, kind]) =>
              rect && part
                ? html`<div
                    class="ring part ${part.column === null ? 'row' : 'col'} ${kind}"
                    style="top:${rect.top}px;left:${rect.left}px;width:${rect.width}px;height:${rect.height}px"
                  >
                    <span class="ring-tag">${this._partLabel(part)}</span>
                  </div>`
                : nothing
            )}
            ${
              this._hoverRect
                ? html`<div
                    class="ring hover"
                    style="top:${this._hoverRect.top}px;left:${this._hoverRect.left}px;width:${
                      this._hoverRect.width
                    }px;height:${this._hoverRect.height}px"
                  ></div>`
                : nothing
            }
            ${
              this._selRect && this._sel && selCard
                ? html`<div
                    class="ring sel"
                    style="top:${this._selRect.top}px;left:${this._selRect.left}px;width:${
                      this._selRect.width
                    }px;height:${this._selRect.height}px"
                  >
                    ${
                      below(this._selRect) && slim(this._selRect)
                        ? nothing
                        : html`<div
                            class="ring-label ${slim(this._selRect) ? 'below' : below(this._selRect) ? 'inside' : ''}"
                          >
                            ${this._label(selCard)}
                          </div>`
                    }
                    <div class="ring-tools ${below(this._selRect) ? 'below' : ''}">
                      ${this._cardActions(this._sel)}
                    </div>
                  </div>`
                : nothing
            }
          </div>
        </div>
      </div>

      ${
        showScrim
          ? html`<div
              class="scrim"
              style="background:transparent"
              @click=${() => {
                this._fly = null;
                if (this.layout === 'narrow') this._sheet = false;
              }}
            ></div>`
          : nothing
      }
      ${this._renderMenu()} ${this._renderReview()} ${this._renderKeys()}
      ${this._renderSectionVis()}
      ${
        this._ghost
          ? html`<div class="ghost" style="left:${this._ghost.x}px;top:${this._ghost.y}px">
              <ha-icon icon="mdi:cursor-move"></ha-icon>${this._ghost.label}
            </div>`
          : nothing
      }

      <div
        class="panel ${panelOpen ? '' : 'closed'} ${this._dragging ? 'dragging' : ''} ${this._sheetDrag ? 'sheet-drag' : ''}"
        style="--panel-w:${this._panelUser ? this._panelWidth : Math.min(this._panelWidth, this.layout === 'mid' ? 340 : this._tight ? 372 : this._panelWidth)}px;${this._sheetH ? `--sheet-h:${this._sheetH}px` : ''}"
        @pointerdown=${{ handleEvent: this._onPanelGesture, capture: true }}
        @keydown=${{ handleEvent: this._onPanelGesture, capture: true }}
      >
        <div class="grip" @pointerdown=${this._onGripDown}></div>
        ${this._renderSheetHandle('panel')}
        ${this.layout !== 'narrow' && hasViews ? this._renderDockLayers() : nothing}
        ${selCard ? this._renderCardPanel(selCard) : hasViews ? this._renderPagePanel(views) : nothing}
      </div>
    `;
  }

  // ───────────────────────── layers tree (FreeSpace) ─────────────────────────

  /** Layers as a tree: groups hold cards, container cards hold their children. */
  private _renderFsTree(fs: FsState): TemplateResult[] {
    const seen = new Set<string>();
    const rows: TemplateResult[] = [];
    for (const l of fs.layers) {
      const g = l.group || '';
      if (!g) {
        rows.push(...this._fsCardRows(fs, l, 0));
        continue;
      }
      if (seen.has(g)) continue;
      seen.add(g);
      const members = fs.layers.filter(m => m.group === g);
      rows.push(this._fsGroupRow(fs, g, members));
      if (!this._folded.has(`g:${g}`))
        for (const m of members) rows.push(...this._fsCardRows(fs, m, 1));
    }
    return rows;
  }

  private _fsGroupRow(fs: FsState, id: string, members: FsLayer[]): TemplateResult {
    const indices = members.map(m => m.index);
    const folded = this._folded.has(`g:${id}`);
    const drop = this._layerDrag?.drop;
    const allSel = indices.length > 0 && indices.every(i => fs.selection.includes(i));
    const allHidden = members.every(m => m.hidden);
    const allLocked = members.every(m => m.locked);
    const pick = (): void => {
      const last = indices[indices.length - 1];
      this._fsCmd({ type: 'select-set', indices });
      if (last !== undefined) this._select([...this._cardsPath(), last], false);
    };
    return html`<div
      class="layer fs group ${allSel ? 'sel' : ''} ${drop?.kind === 'group' && drop.id === id ? 'drop-in' : ''}"
      @click=${pick}
      @contextmenu=${(e: MouseEvent) => {
        pick();
        this._openGroupMenu(e, id);
      }}
      data-drop="group"
      data-group=${id}
      @dragover=${(e: DragEvent) => {
        const drag = this._layerDrag;
        if (!drag || drag.child) return;
        e.preventDefault();
        this._layerOver(e.currentTarget as HTMLElement, e.clientY);
      }}
      @drop=${(e: DragEvent) => {
        e.preventDefault();
        this._dropLayer();
      }}
    >
      <button
        class="ib small caret"
        title=${folded ? this._t('expand', 'Expand') : this._t('collapse', 'Collapse')}
        @click=${(e: Event) => {
          e.stopPropagation();
          this._toggleFold(`g:${id}`);
        }}
      >
        <ha-icon icon=${folded ? 'mdi:chevron-right' : 'mdi:chevron-down'}></ha-icon>
      </button>
      <ha-icon class="kind-ic" icon="mdi:group"></ha-icon>
      <span class="l-text">
        ${
          this._renaming === id
            ? html`<input
                class="l-rename"
                .value=${groupLabel(id, this._t('group', 'Group'))}
                @click=${(e: Event) => e.stopPropagation()}
                @keydown=${(e: KeyboardEvent) => {
                  e.stopPropagation();
                  if (e.key === 'Enter')
                    this._renameGroup(id, (e.target as HTMLInputElement).value);
                  if (e.key === 'Escape') this._renaming = null;
                }}
                @blur=${(e: Event) => {
                  if (this._renaming === id)
                    this._renameGroup(id, (e.target as HTMLInputElement).value);
                }}
              />`
            : html`<span
                class="l-name"
                @dblclick=${(e: Event) => {
                  e.stopPropagation();
                  if (fs.editing) this._renaming = id;
                }}
                >${groupLabel(id, this._t('group', 'Group'))}</span
              >`
        }
        <span class="l-type">${members.length} ${this._t('cards_word', 'cards')}</span>
      </span>
      <button
        class="ib small ${allHidden ? 'on' : ''}"
        title=${allHidden ? this._t('g_show', 'Show all on this screen size') : this._t('g_hide', 'Hide all on this screen size')}
        ?disabled=${!fs.editing}
        @click=${(e: Event) => {
          e.stopPropagation();
          this._fsCmd({ type: 'toggle-flag', flag: 'hidden', indices });
        }}
      >
        <ha-icon icon=${allHidden ? 'mdi:eye-off-outline' : 'mdi:eye-outline'}></ha-icon>
      </button>
      <button
        class="ib small ${allLocked ? 'on' : ''}"
        title=${allLocked ? this._t('g_unlock', 'Unlock all') : this._t('g_lock', 'Lock all in place')}
        ?disabled=${!fs.editing}
        @click=${(e: Event) => {
          e.stopPropagation();
          this._fsCmd({ type: 'toggle-flag', flag: 'locked', indices });
        }}
      >
        <ha-icon icon=${allLocked ? 'mdi:lock' : 'mdi:lock-open-variant-outline'}></ha-icon>
      </button>
      <button
        class="ib small"
        title=${this._t('more', 'More')}
        @click=${(e: MouseEvent) => this._openGroupMenu(e, id)}
      >
        <ha-icon icon="mdi:dots-vertical"></ha-icon>
      </button>
    </div>`;
  }

  private _fsCardRows(fs: FsState, l: FsLayer, depth: number): TemplateResult[] {
    const path: ConfigPath = [...this._cardsPath(), l.index];
    const card = getAt(this._draft, path);
    const box = containerModule(card);
    // A card with several modules lists them too, so each can be picked from Layers.
    const many = box ? [] : cardModules(card);
    const folded = this._folded.has(`c:${l.index}`);
    const drag = this._layerDrag;
    const drop = drag?.drop;
    const over = drop?.kind === 'card' && drop.index === l.index;
    const selected = fs.selection.includes(l.index);
    const tags = [
      l.hidden ? this._t('l_hidden', 'Hidden') : '',
      l.off ? this._t('l_off', 'Off canvas') : '',
      box ? `${countInside(box)} ${this._t('inside_word', 'inside')}` : '',
      many.length ? `${many.length} ${this._t('modules_word', 'modules')}` : '',
    ].filter(Boolean);
    const row = html`<div
      class="layer fs ${selected && (this._childSel === null || !samePath(path, this._sel)) ? 'sel' : ''} ${
        l.hidden ? 'faded' : ''
      } ${over && (drop.inside || (drag?.child && box)) ? 'drop-in' : over && drag?.card !== l.index ? 'drop' : ''}"
      style="--depth:${depth}"
      data-drop="card"
      data-card=${l.index}
      data-box=${box ? '1' : ''}
      draggable=${fs.editing ? 'true' : 'false'}
      @pointerdown=${(e: PointerEvent) => this._layerTouchDown(e, { card: l.index })}
      @dragstart=${(e: DragEvent) => {
        e.dataTransfer?.setData('text/plain', String(l.index));
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        this._layerDrag = { card: l.index, drop: null };
      }}
      @dragover=${(e: DragEvent) => {
        if (!this._layerDrag) return;
        e.preventDefault();
        this._layerOver(e.currentTarget as HTMLElement, e.clientY);
      }}
      @drop=${(e: DragEvent) => {
        e.preventDefault();
        this._dropLayer();
      }}
      @dragend=${() => (this._layerDrag = null)}
      @click=${(e: MouseEvent) => {
        this._fsCmd({
          type: 'select',
          index: l.index,
          additive: e.shiftKey || e.metaKey || e.ctrlKey,
        });
        this._select(path, false);
        this._childSel = null;
        const el = this._editorEl as Loose;
        if (el) el.studioChild = '';
      }}
      @contextmenu=${(e: MouseEvent) => {
        if (!selected) this._fsCmd({ type: 'select', index: l.index });
        this._select(path, false);
        this._openMenu(e, path);
      }}
    >
      ${
        box || many.length
          ? html`<button
              class="ib small caret"
              title=${folded ? this._t('expand', 'Expand') : this._t('collapse', 'Collapse')}
              @click=${(e: Event) => {
                e.stopPropagation();
                this._toggleFold(`c:${l.index}`);
              }}
            >
              <ha-icon icon=${folded ? 'mdi:chevron-right' : 'mdi:chevron-down'}></ha-icon>
            </button>`
          : html`<ha-icon class="grip-ic" icon="mdi:drag-vertical"></ha-icon>`
      }
      ${box ? html`<ha-icon class="kind-ic" icon=${this._moduleIcon(box)}></ha-icon>` : nothing}
      <span class="l-text">
        <span class="l-name">${box ? this._label(card) : l.name}</span>
        <span class="l-type">${[l.type, ...tags].filter(Boolean).join(' · ')}</span>
      </span>
      ${
        l.off
          ? html`<button
              class="ib small"
              title=${this._t('l_bring', 'Move onto the canvas')}
              @click=${(e: Event) => {
                e.stopPropagation();
                this._fsCmd({ type: 'bring', index: l.index });
              }}
            >
              <ha-icon icon="mdi:image-filter-center-focus"></ha-icon>
            </button>`
          : nothing
      }
      <button
        class="ib small ${l.hidden ? 'on' : ''}"
        title=${l.hidden ? this._t('l_show', 'Show') : this._t('l_hide', 'Hide on this screen size')}
        ?disabled=${!fs.editing}
        @click=${(e: Event) => {
          e.stopPropagation();
          this._fsCmd({ type: 'toggle-hidden', index: l.index });
        }}
      >
        <ha-icon icon=${l.hidden ? 'mdi:eye-off-outline' : 'mdi:eye-outline'}></ha-icon>
      </button>
      <button
        class="ib small ${l.locked ? 'on' : ''}"
        title=${l.locked ? this._t('l_unlock', 'Unlock') : this._t('l_lock', 'Lock in place')}
        ?disabled=${!fs.editing}
        @click=${(e: Event) => {
          e.stopPropagation();
          this._fsCmd({ type: 'toggle-locked', index: l.index });
        }}
      >
        <ha-icon icon=${l.locked ? 'mdi:lock' : 'mdi:lock-open-variant-outline'}></ha-icon>
      </button>
    </div>`;
    if (folded) return [row];
    if (!box && many.length && this._manyModules(card))
      return [row, ...this._fsPartRows(fs, l.index, card, depth + 1)];
    if (many.length)
      return [
        row,
        ...many.flatMap(m => [
          this._fsChildRow(fs, l.index, m.module, m.rel, depth + 1),
          ...(moduleSlots(m.module).length && !this._folded.has(`m:${l.index}:${m.rel.join('.')}`)
            ? this._fsInsideRows(fs, l.index, m.module, m.rel, depth + 2)
            : []),
        ]),
      ];
    if (!box) return [row];
    return [row, ...this._fsInsideRows(fs, l.index, box, [], depth + 1)];
  }

  /** Rows, columns and their modules for a card built from several of them. */
  private _fsPartRows(fs: FsState, card: number, config: Loose, depth: number): TemplateResult[] {
    const rows: Loose[] = config.layout?.rows ?? [];
    const out: TemplateResult[] = [];
    const drop = this._layerDrag?.drop;
    const path = [...this._cardsPath(), card];
    const part = samePath(path, this._sel) ? this._part() : null;
    const showRows = rows.length > 1;
    rows.forEach((row, r) => {
      const cols: Loose[] = Array.isArray(row?.columns) ? row.columns : [];
      const showCols = cols.length > 1;
      if (showRows || showCols)
        out.push(
          html`<div
            class="layer-part ${part?.row === r && part.column === null ? 'sel' : ''}"
            style="--depth:${depth}"
            @click=${() => this._pickPart({ row: r, column: null }, card)}
          >
            <em class="pt row">${this._partLabel({ row: r, column: null }, config)}</em>
            <span class="pt-sub"
              >${cols.length}
              ${cols.length === 1 ? this._t('column_word', 'column') : this._t('columns_word', 'columns')}</span
            >
          </div>`
        );
      const colDepth = depth + (showRows || showCols ? 1 : 0);
      cols.forEach((col, c) => {
        const slot: ConfigPath = ['layout', 'rows', r, 'columns', c, 'modules'];
        const mods: Loose[] = Array.isArray(col?.modules) ? col.modules : [];
        const overSlot = drop?.kind === 'slot' && drop.card === card && samePath(drop.slot, slot);
        if (showCols || !mods.length)
          out.push(
            html`<div
              class="layer-part ${part?.row === r && part.column === c ? 'sel' : ''} ${overSlot ? 'drop-in' : ''}"
              style="--depth:${colDepth}"
              data-drop="slot"
              data-card=${card}
              data-slot=${JSON.stringify(slot)}
              @click=${() => this._pickPart({ row: r, column: c }, card)}
              @dragover=${(e: DragEvent) => {
                if (!this._layerDrag) return;
                e.preventDefault();
                this._layerOver(e.currentTarget as HTMLElement, e.clientY);
              }}
              @drop=${(e: DragEvent) => {
                e.preventDefault();
                this._dropLayer();
              }}
            >
              <em class="pt col">${this._partLabel({ row: r, column: c }, config)}</em>
              <span class="pt-sub"
                >${mods.length ? mods.length : this._t('empty_word', 'empty')}</span
              >
            </div>`
          );
        const modDepth = colDepth + (showCols ? 1 : 0);
        mods.forEach((m, i) => {
          if (!m) return;
          const rel = [...slot, i];
          out.push(this._fsChildRow(fs, card, m, rel, modDepth));
          if (moduleSlots(m).length && !this._folded.has(`m:${card}:${rel.join('.')}`))
            out.push(...this._fsInsideRows(fs, card, m, rel, modDepth + 1));
        });
      });
    });
    return out;
  }

  /** The rows for everything inside the module at `rel` of a container card. */
  private _fsInsideRows(
    fs: FsState,
    card: number,
    module: Loose,
    rel: ConfigPath,
    depth: number
  ): TemplateResult[] {
    const slots = moduleSlots(module);
    const rows: TemplateResult[] = [];
    const drop = this._layerDrag?.drop;
    for (const slot of slots) {
      const slotRel = [...rel, ...slot.path];
      const list = (getAt(module, slot.path) as Loose[]) || [];
      const overSlot = drop?.kind === 'slot' && drop.card === card && samePath(drop.slot, slotRel);
      let inner = depth;
      if (slots.length > 1 || slot.label) {
        // Tabs: one heading row per tab, which also takes drops.
        rows.push(
          html`<div
            class="layer-slot ${overSlot ? 'drop-in' : ''}"
            style="--depth:${depth}"
            data-drop="slot"
            data-card=${card}
            data-slot=${JSON.stringify(slotRel)}
            @dragover=${(e: DragEvent) => {
              if (!this._layerDrag) return;
              e.preventDefault();
              this._layerOver(e.currentTarget as HTMLElement, e.clientY);
            }}
            @drop=${(e: DragEvent) => {
              e.preventDefault();
              this._dropLayer();
            }}
          >
            <ha-icon icon="mdi:tab"></ha-icon>${slot.label}
            <span class="slot-count">${list.length}</span>
          </div>`
        );
        inner = depth + 1;
      }
      if (!list.length) {
        rows.push(
          html`<div
            class="layer-empty ${overSlot ? 'drop-in' : ''}"
            style="--depth:${inner}"
            data-drop="slot"
            data-card=${card}
            data-slot=${JSON.stringify(slotRel)}
            @dragover=${(e: DragEvent) => {
              if (!this._layerDrag) return;
              e.preventDefault();
              this._layerOver(e.currentTarget as HTMLElement, e.clientY);
            }}
            @drop=${(e: DragEvent) => {
              e.preventDefault();
              this._dropLayer();
            }}
          >
            ${this._t('container_empty2', 'Empty. Drag a card here to put it inside.')}
          </div>`
        );
        continue;
      }
      list.forEach((m, i) => {
        const childRel = [...slotRel, i];
        rows.push(this._fsChildRow(fs, card, m, childRel, inner));
        if (moduleSlots(m).length && !this._folded.has(`m:${card}:${childRel.join('.')}`))
          rows.push(...this._fsInsideRows(fs, card, m, childRel, inner + 1));
      });
    }
    return rows;
  }

  private _fsChildRow(
    fs: FsState,
    card: number,
    module: Loose,
    rel: ConfigPath,
    depth: number
  ): TemplateResult {
    const drag = this._layerDrag;
    const drop = drag?.drop;
    const over = drop?.kind === 'child' && drop.card === card && samePath(drop.rel, rel);
    const path = [...this._cardsPath(), card];
    const selected = !!this._childSel && samePath(this._childSel, rel) && samePath(path, this._sel);
    const box = moduleSlots(module).length > 0;
    const foldKey = `m:${card}:${rel.join('.')}`;
    const folded = this._folded.has(foldKey);
    return html`<div
      class="layer fs child ${selected ? 'sel' : ''} ${over ? (drop.inside ? 'drop-in' : 'drop') : ''}"
      style="--depth:${depth}"
      data-drop="child"
      data-card=${card}
      data-rel=${JSON.stringify(rel)}
      data-box=${box ? '1' : ''}
      draggable=${fs.editing ? 'true' : 'false'}
      @pointerdown=${(e: PointerEvent) => this._layerTouchDown(e, { card, child: rel })}
      @dragstart=${(e: DragEvent) => {
        e.dataTransfer?.setData('text/plain', `${card}:${rel.join('.')}`);
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
        this._layerDrag = { card, child: rel, drop: null };
      }}
      @dragover=${(e: DragEvent) => {
        if (!this._layerDrag) return;
        e.preventDefault();
        this._layerOver(e.currentTarget as HTMLElement, e.clientY);
      }}
      @drop=${(e: DragEvent) => {
        e.preventDefault();
        this._dropLayer();
      }}
      @dragend=${() => (this._layerDrag = null)}
      @click=${() => this._pickChild(card, rel)}
    >
      ${
        box
          ? html`<button
              class="ib small caret"
              title=${folded ? this._t('expand', 'Expand') : this._t('collapse', 'Collapse')}
              @click=${(e: Event) => {
                e.stopPropagation();
                this._toggleFold(foldKey);
              }}
            >
              <ha-icon icon=${folded ? 'mdi:chevron-right' : 'mdi:chevron-down'}></ha-icon>
            </button>`
          : html`<ha-icon class="grip-ic" icon="mdi:drag-vertical"></ha-icon>`
      }
      <ha-icon class="kind-ic" icon=${this._moduleIcon(module)}></ha-icon>
      <span class="l-text">
        <span class="l-name">${this._moduleLabel(module)}</span>
      </span>
      <button
        class="ib small"
        title=${this._t('child_out', 'Take out: make it a card of its own')}
        ?disabled=${!fs.editing}
        @click=${(e: Event) => {
          e.stopPropagation();
          this._childOut(card, rel);
        }}
      >
        <ha-icon icon="mdi:arrow-top-left"></ha-icon>
      </button>
      <button
        class="ib small"
        title=${this._t('delete', 'Remove')}
        ?disabled=${!fs.editing}
        @click=${(e: Event) => {
          e.stopPropagation();
          this._deleteChild(card, rel);
        }}
      >
        <ha-icon icon="mdi:delete-outline"></ha-icon>
      </button>
    </div>`;
  }

  /** Work out where a row dragged in Layers would land, from the row under the pointer. */
  private _layerOver(row: HTMLElement, clientY: number): void {
    const d = this._layerDrag;
    if (!d) return;
    const kind = row.dataset.drop;
    const card = Number(row.dataset.card);
    const r = row.getBoundingClientRect();
    const middle = clientY > r.top + r.height * 0.3 && clientY < r.bottom - r.height * 0.2;
    const isBox = row.dataset.box === '1';
    let next: LayerDrop | null = null;
    if (kind === 'group' && !d.child) next = { kind: 'group', id: row.dataset.group || '' };
    else if (kind === 'slot')
      next = { kind: 'slot', card, slot: JSON.parse(row.dataset.slot || '[]') };
    else if (kind === 'child') {
      const rel = JSON.parse(row.dataset.rel || '[]') as ConfigPath;
      // A card cannot land inside itself.
      if (!d.child && d.card === card) return;
      next = { kind: 'child', card, rel, inside: isBox && middle };
    } else if (kind === 'card') {
      const inside = isBox && d.card !== card ? !!d.child || middle : isBox && !!d.child;
      next = { kind: 'card', index: card, inside };
    }
    if (next && JSON.stringify(next) !== JSON.stringify(d.drop))
      this._layerDrag = { ...d, drop: next };
  }

  /** Touch and pen: drag a Layers row by holding its handle (HTML drag and drop is mouse only). */
  private _layerTouchDown(e: PointerEvent, what: { card: number; child?: ConfigPath }): void {
    if (e.pointerType === 'mouse' || !this._fs?.editing) return;
    if (!(e.target as HTMLElement).closest?.('.grip-ic, .kind-ic')) return;
    e.preventDefault();
    const startY = e.clientY;
    let active = false;
    const move = (ev: PointerEvent): void => {
      if (!active && Math.abs(ev.clientY - startY) < 8) return;
      if (!active) {
        active = true;
        this._layerDrag = { ...what, drop: null };
      }
      ev.preventDefault();
      const hit = (this.renderRoot as ShadowRoot).elementFromPoint?.(
        ev.clientX,
        ev.clientY
      ) as HTMLElement | null;
      const row = hit?.closest?.('[data-drop]') as HTMLElement | null;
      if (row) this._layerOver(row, ev.clientY);
    };
    const end = (ev: PointerEvent): void => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      if (!active) return;
      if (ev.type === 'pointerup') this._dropLayer();
      else this._layerDrag = null;
    };
    window.addEventListener('pointermove', move, { capture: true, passive: false });
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
  }

  /** One line of the "What changed" list: what, where, and its undo. */
  private _changeText(c: StudioChange): { icon: string; text: string; where: string } {
    const views: Loose[] = this._draft?.views ?? [];
    const pubViews: Loose[] = this._published?.views ?? [];
    const view = views[c.view] ?? pubViews[c.view];
    const page =
      c.view < 0
        ? ''
        : (typeof view?.title === 'string' && view.title.trim()) ||
          (typeof view?.path === 'string' && view.path) ||
          this._t('page_n', 'Page {n}').replace('{n}', String(c.view + 1));
    const section =
      c.section !== undefined && c.what !== 'section'
        ? this._t('section_n', 'Section {n}').replace('{n}', String(c.section + 1))
        : '';
    const where = [page, section].filter(Boolean).join(' · ');
    const name =
      c.what === 'card'
        ? this._label(c.subject)
        : c.what === 'section'
          ? sectionName(c.subject) ||
            this._t('section_n', 'Section {n}').replace('{n}', String((c.section ?? 0) + 1))
          : c.what === 'page'
            ? page
            : this._t('dashboard', 'Dashboard');
    const icon = {
      added: 'mdi:plus-circle-outline',
      removed: 'mdi:minus-circle-outline',
      changed: 'mdi:pencil-circle-outline',
      moved: 'mdi:swap-vertical-circle-outline',
      settings: 'mdi:cog-outline',
    }[c.kind];
    let text: string;
    if (c.kind === 'moved')
      text =
        c.what === 'section'
          ? this._t('chg_sections_moved', 'Sections put in a new order')
          : this._t('chg_cards_moved', 'Cards put in a new order');
    else if (c.kind === 'settings')
      text =
        c.what === 'dashboard'
          ? this._t('chg_dash_settings', 'Dashboard settings changed')
          : c.what === 'page'
            ? this._t('chg_page_settings', 'Page settings changed')
            : this._t('chg_section_settings', '{name}: settings changed').replace('{name}', name);
    else text = this._t(`chg_${c.kind}`, `{name} ${c.kind}`).replace('{name}', name);
    return { icon, text, where: c.what === 'page' ? '' : where };
  }

  private _undoChange(c: StudioChange): void {
    if (!this._draft) return;
    const next = c.revert(this._draft);
    this._select(null);
    // Nothing left: go back to the live object itself, so the draft reads as clean.
    this._commit(diffDashboards(this._published, next).length ? next : this._published, 'now');
    if (!this._dirty) {
      this._review = false;
      this._showToast({
        icon: 'mdi:check',
        text: this._t('review_none_left', 'Everything is back to the live version.'),
      });
    }
  }

  private _renderKeys(): TemplateResult | typeof nothing {
    if (!this._keysOpen) return nothing;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    const m = mac ? '⌘' : 'Ctrl';
    const rows: Array<[string, string]> = [
      [`${m} Z`, this._t('k_undo', 'Undo')],
      [`${m} Shift Z · ${m} Y`, this._t('k_redo', 'Redo')],
      [`${m} C`, this._t('k_copy', 'Copy the picked card')],
      [`${m} V`, this._t('k_paste', 'Paste')],
      [`${m} D`, this._t('k_dup', 'Duplicate the picked card')],
      [mac ? '⌫' : 'Delete', this._t('k_delete', 'Delete the picked card')],
      ['Tab · Shift Tab', this._t('k_tab', 'Pick the next or previous card')],
      ['← ↑ → ↓', this._t('k_nudge', 'Move the picked card (FreeSpace pages)')],
      ['[  ]', this._t('k_layer', 'Send back or bring forward (FreeSpace pages)')],
      [`${m} S`, this._t('k_save', 'Review and publish')],
      ['Esc', this._t('k_esc', 'Close or let go of the card')],
      ['?', this._t('k_help', 'Show or hide this list')],
    ];
    return html`
      <div class="review-scrim" @click=${() => (this._keysOpen = false)}></div>
      <div
        class="review keys"
        role="dialog"
        aria-modal="true"
        aria-label=${this._t('keys_title', 'Keyboard shortcuts')}
      >
        <div class="review-head">
          <div class="review-title">${this._t('keys_title', 'Keyboard shortcuts')}</div>
        </div>
        <div class="review-list">
          ${rows.map(
            ([k, label]) => html`<div class="key-row"><span>${label}</span><kbd>${k}</kbd></div>`
          )}
        </div>
        <div class="review-foot">
          <button class="btn primary" @click=${() => (this._keysOpen = false)}>
            ${this._t('done', 'Done')}
          </button>
        </div>
      </div>
    `;
  }

  private _renderReview(): TemplateResult | typeof nothing {
    if (!this._review || !this._dirty) return nothing;
    const changes = diffDashboards(this._published, this._draft);
    const count = changes.length;
    return html`
      <div class="review-scrim" @click=${() => (this._review = false)}></div>
      <div
        class="review"
        role="dialog"
        aria-modal="true"
        aria-label=${this._t('review_title', 'What changed')}
      >
        <div class="review-head">
          <div class="review-title">${this._t('review_title', 'What changed')}</div>
          <div class="review-sub">
            ${
              count === 1
                ? this._t('review_one', '1 change will go live.')
                : this._t('review_many', '{n} changes will go live.').replace('{n}', String(count))
            }
          </div>
        </div>
        <div class="review-list">
          ${
            count
              ? nothing
              : html`<div class="review-row">
                  <ha-icon icon="mdi:check"></ha-icon>
                  <div class="review-text">
                    ${this._t('review_same', 'Same as the live version.')}
                  </div>
                </div>`
          }
          ${changes.map(c => {
            const t = this._changeText(c);
            return html`<div class="review-row ${c.kind}">
              <ha-icon icon=${t.icon}></ha-icon>
              <div class="review-text">
                <div>${t.text}</div>
                ${t.where ? html`<div class="review-where">${t.where}</div>` : nothing}
              </div>
              <button
                class="btn small"
                title=${this._t('review_undo_hint', 'Put this back the way it is live')}
                @click=${() => this._undoChange(c)}
              >
                <ha-icon icon="mdi:undo"></ha-icon>
                ${this._t('undo', 'Undo')}
              </button>
            </div>`;
          })}
        </div>
        <div class="review-foot">
          <button class="btn" @click=${() => (this._review = false)}>
            ${this._t('keep_editing', 'Keep editing')}
          </button>
          <button
            class="btn primary"
            ?disabled=${this._publishing}
            @click=${() => {
              this._review = false;
              void this._publish();
            }}
          >
            <ha-icon icon="mdi:rocket-launch"></ha-icon>
            ${this._t('publish', 'Publish')}
          </button>
        </div>
      </div>
    `;
  }

  private _renderMenu(): TemplateResult | typeof nothing {
    const menu = this._menu;
    if (!menu) return nothing;
    const path = menu.path;
    const run = (fn: () => void) => (): void => {
      this._menu = null;
      fn();
    };
    const item: MenuItem = (icon, label, fn, opts = {}) =>
      html`<button
        class="menu-item ${opts.danger ? 'danger' : ''}"
        role="menuitem"
        ?disabled=${!!opts.disabled}
        @click=${run(fn)}
      >
        <ha-icon icon=${icon}></ha-icon><span>${label}</span>
        ${opts.hint ? html`<kbd>${opts.hint}</kbd>` : nothing}
      </button>`;
    const sep = html`<div class="menu-sep"></div>`;
    return html`
      <div
        class="menu-scrim"
        @click=${() => (this._menu = null)}
        @contextmenu=${(e: Event) => {
          e.preventDefault();
          this._menu = null;
        }}
      ></div>
      <div class="menu" role="menu" style="left:${menu.x}px;top:${menu.y}px">
        ${
          menu.group
            ? this._menuForGroup(menu.group, item, sep)
            : path
              ? this._menuForCard(path, item, sep)
              : menu.section !== undefined
                ? this._menuForSection(menu.section, item, sep)
                : this._menuForPage(item, sep)
        }
      </div>
    `;
  }

  private _menuForGroup(id: string, item: MenuItem, sep: TemplateResult): TemplateResult {
    const indices = this._groupIndices(id);
    const members = (this._fs?.layers ?? []).filter(l => l.group === id);
    const allHidden = members.length > 0 && members.every(l => l.hidden);
    const allLocked = members.length > 0 && members.every(l => l.locked);
    const last = indices[indices.length - 1];
    return html`
      ${item('mdi:rename-outline', this._t('g_rename', 'Rename group'), () => (this._renaming = id))}
      ${item('mdi:content-duplicate', this._t('g_duplicate', 'Duplicate group'), () => this._fsCmd({ type: 'duplicate', indices }))}
      ${sep}
      ${item('mdi:arrange-bring-to-front', this._t('z_front', 'Bring to front'), () => this._fsCmd({ type: 'z-order', index: last, action: 'front' }))}
      ${item('mdi:arrange-send-to-back', this._t('z_back', 'Send to back'), () => this._fsCmd({ type: 'z-order', index: last, action: 'back' }))}
      ${sep}
      ${item(
        allLocked ? 'mdi:lock-open-variant-outline' : 'mdi:lock-outline',
        allLocked ? this._t('g_unlock', 'Unlock all') : this._t('g_lock', 'Lock all in place'),
        () => this._fsCmd({ type: 'toggle-flag', flag: 'locked', indices })
      )}
      ${item(
        allHidden ? 'mdi:eye-outline' : 'mdi:eye-off-outline',
        allHidden
          ? this._t('g_show', 'Show all on this screen size')
          : this._t('g_hide', 'Hide all on this screen size'),
        () => this._fsCmd({ type: 'toggle-flag', flag: 'hidden', indices })
      )}
      ${item('mdi:ungroup', this._t('m_ungroup', 'Ungroup'), () => this._fsCmd({ type: 'group-set', indices, group: null }))}
      ${sep}
      ${item('mdi:delete-outline', this._t('g_delete', 'Remove group and its cards'), () => this._deleteGroup(id), { danger: true })}
    `;
  }

  private _menuForCard(path: ConfigPath, item: MenuItem, sep: TemplateResult): TemplateResult {
    const at = this._parentList(path);
    const count = at ? ((getAt(this._draft, at.list) as unknown[]) || []).length : 0;
    const fs = this._fsEdit() ? this._fs : null;
    const index = path[path.length - 1] as number;
    const layer = fs?.layers.find(l => l.index === index);
    const many = (fs?.count ?? 0) > 1 && !!fs?.selection.includes(index);
    const cmd = (detail: Record<string, unknown>) => (): void => this._fsCmd({ index, ...detail });
    return html`
      ${item('mdi:pencil-outline', this._t('m_edit', 'Edit settings'), () => {
        this._code = false;
        this._select(path);
        if (this.layout === 'narrow') this._sheet = true;
      })}
      ${item('mdi:code-braces', this._t('m_code', 'Edit as code'), () => {
        this._select(path);
        this._code = true;
        if (this.layout === 'narrow') this._sheet = true;
      })}
      ${sep}
      ${item('mdi:content-duplicate', this._t('duplicate', 'Duplicate'), () => this._dup(path), { hint: 'Ctrl D', disabled: !at })}
      ${item('mdi:content-copy', this._t('m_copy', 'Copy'), () => this._copyCard(path))}
      ${item('mdi:content-paste', this._t('m_paste', 'Paste'), () => this._pasteCard(), { disabled: !this._canPaste() })}
      ${sep}
      ${
        fs
          ? html`
              ${item('mdi:arrange-bring-to-front', this._t('z_front', 'Bring to front'), cmd({ type: 'z-order', action: 'front' }))}
              ${item('mdi:arrange-bring-forward', this._t('z_forward', 'Bring forward'), cmd({ type: 'z-order', action: 'forward' }))}
              ${item('mdi:arrange-send-backward', this._t('z_backward', 'Send backward'), cmd({ type: 'z-order', action: 'backward' }))}
              ${item('mdi:arrange-send-to-back', this._t('z_back', 'Send to back'), cmd({ type: 'z-order', action: 'back' }))}
              ${sep}
              ${item(
                layer?.locked ? 'mdi:lock-open-variant-outline' : 'mdi:lock-outline',
                layer?.locked ? this._t('l_unlock', 'Unlock') : this._t('l_lock', 'Lock in place'),
                cmd({ type: 'toggle-flag', flag: 'locked' })
              )}
              ${item(
                layer?.hidden ? 'mdi:eye-outline' : 'mdi:eye-off-outline',
                layer?.hidden
                  ? this._t('l_show_size', 'Show on this screen size')
                  : this._t('l_hide', 'Hide on this screen size'),
                cmd({ type: 'toggle-flag', flag: 'hidden' })
              )}
              ${many && !this._oneGroup(fs) ? item('mdi:group', this._t('m_group', 'Group these cards'), cmd({ type: 'group', grouped: true })) : nothing}
              ${layer?.grouped ? item('mdi:ungroup', this._t('m_ungroup', 'Ungroup'), cmd({ type: 'group', grouped: false })) : nothing}
              ${layer?.group ? item('mdi:arrow-top-left', this._t('m_leave_group', 'Take out of the group'), () => this._fsCmd({ type: 'group-set', indices: [index], group: null })) : nothing}
              ${this._containersFor(index).map(c =>
                item(
                  'mdi:subdirectory-arrow-right',
                  `${this._t('m_put_in', 'Put inside')} ${c.name}`,
                  () => this._putInside(index, c.index)
                )
              )}
            `
          : html`
              ${item('mdi:arrow-up', this._t('move_up', 'Move earlier'), () => this._moveCard(path, -1), { disabled: !at || at.index === 0 })}
              ${item('mdi:arrow-down', this._t('move_down', 'Move later'), () => this._moveCard(path, 1), { disabled: !at || at.index >= count - 1 })}
            `
      }
      ${sep}
      ${item('mdi:delete-outline', this._t('delete', 'Remove'), () => this._deleteCard(path), { hint: 'Del', disabled: !at, danger: true })}
    `;
  }

  private _menuForSection(index: number, item: MenuItem, sep: TemplateResult): TemplateResult {
    const sections = this._draft?.views?.[this._view]?.sections;
    const count = Array.isArray(sections) ? sections.length : 0;
    return html`
      <div class="menu-title">${this._sectionLabel(index)}</div>
      ${item('mdi:plus', this._t('m_add_here', 'Add a card to this section'), () => {
        this._addInto = ['views', this._view, 'sections', index, 'cards'];
        this._fly = 'add';
      })}
      ${item(
        'mdi:content-paste',
        this._t('m_paste_here', 'Paste here'),
        () => {
          if (this._clip)
            this._insertCard(JSON.parse(JSON.stringify(this._clip)), [
              'views',
              this._view,
              'sections',
              index,
              'cards',
            ]);
        },
        { disabled: !this._clip }
      )}
      ${item('mdi:eye-outline', this._t('sec_visibility', 'When this section shows'), () => {
        this._visSection = index;
        void this._loadUsers();
      })}
      ${sep}
      ${item('mdi:arrow-left', this._t('sec_earlier', 'Move section earlier'), () => this._moveSection(index, -1), { disabled: index === 0 })}
      ${item('mdi:arrow-right', this._t('sec_later', 'Move section later'), () => this._moveSection(index, 1), { disabled: index >= count - 1 })}
      ${sep}
      ${item('mdi:delete-outline', this._t('sec_delete', 'Remove section'), () => this._deleteSection(index), { danger: true })}
    `;
  }

  private _menuForPage(item: MenuItem, sep: TemplateResult): TemplateResult {
    return html`
      ${item('mdi:plus', this._t('add_card', 'Add a card'), () => (this._fly = 'add'))}
      ${item('mdi:content-paste', this._t('m_paste', 'Paste'), () => this._pasteCard(), { disabled: !this._canPaste() })}
      ${sep}
      ${item('mdi:image-outline', this._t('m_background', 'Change background'), () => this._openBackground())}
      ${item('mdi:cog-outline', this._t('page_settings', 'Page settings'), () => {
        this._select(null);
        if (this.layout === 'narrow') this._sheet = true;
      })}
      ${
        this._isFreeSpace()
          ? nothing
          : item('mdi:cursor-move', this._t('fs_switch', 'Switch this page to FreeSpace'), () =>
              this._switchToFreeSpace()
            )
      }
      ${sep}
      ${item('mdi:undo', this._t('undo', 'Undo'), () => this._undo(), { hint: 'Ctrl Z', disabled: !this._history.canUndo })}
    `;
  }

  private _canPaste(): boolean {
    return !!this._clip || (this._fsEdit() && !!this._fs?.canPaste);
  }

  private _copyCard(path: ConfigPath): void {
    const card = getAt(this._draft, path);
    if (!card) return;
    this._clip = JSON.parse(JSON.stringify(card));
    const index = path[path.length - 1];
    // FreeSpace keeps its own clipboard too, so a paste lands beside the original.
    if (this._fsEdit() && typeof index === 'number') this._fsCmd({ type: 'copy', index });
    this._showToast({ text: this._t('copied', 'Card copied.') });
  }

  private _pasteCard(): void {
    if (this._fsEdit() && this._fs?.canPaste) {
      this._fsCmd({ type: 'paste' });
      return;
    }
    if (!this._clip) return;
    this._insertCard(JSON.parse(JSON.stringify(this._clip)));
  }

  private _cardActions(path: ConfigPath): TemplateResult {
    const at = this._parentList(path);
    const count = at ? ((getAt(this._draft, at.list) as unknown[]) || []).length : 0;
    return html`
      ${
        this._fsEdit()
          ? nothing
          : html`<button
                class="ib"
                title=${this._t('move_up', 'Move earlier')}
                ?disabled=${!at || at.index === 0}
                @click=${() => this._moveCard(path, -1)}
              >
                <ha-icon icon="mdi:arrow-up"></ha-icon>
              </button>
              <button
                class="ib"
                title=${this._t('move_down', 'Move later')}
                ?disabled=${!at || at.index >= count - 1}
                @click=${() => this._moveCard(path, 1)}
              >
                <ha-icon icon="mdi:arrow-down"></ha-icon>
              </button>`
      }
      <button
        class="ib"
        title="${this._t('duplicate', 'Duplicate')} (Ctrl+D)"
        ?disabled=${!at}
        @click=${() => this._dup(path)}
      >
        <ha-icon icon="mdi:content-duplicate"></ha-icon>
      </button>
      <button
        class="ib danger"
        title="${this._t('delete', 'Remove')} (Del)"
        ?disabled=${!at}
        @click=${() => this._deleteCard(path)}
      >
        <ha-icon icon="mdi:delete-outline"></ha-icon>
      </button>
    `;
  }

  private _hasPosition(path: ConfigPath): boolean {
    const index = path[path.length - 1];
    return (
      this._fsEdit() &&
      !!this._fs &&
      typeof index === 'number' &&
      this._fs.selection.includes(index)
    );
  }

  /** One tab bar for everything about the selected card. */
  private _renderPanelTabs(path: ConfigPath): TemplateResult {
    const picked = this._part();
    if (picked) return this._renderPartTabs(path, picked);
    const info = this._modInfo;
    const many = this._childSel === null && this._manyModules(getAt(this._draft, path));
    const hasPosition = this._hasPosition(path);
    const names: Record<string, [string, string]> = {
      general: ['mdi:tune-variant', this._t('tab_content', 'Content')],
      design: ['mdi:palette-outline', this._t('tab_design', 'Design')],
      actions: ['mdi:gesture-tap', this._t('tab_actions', 'Actions')],
      logic: ['mdi:eye-check-outline', this._t('tab_logic', 'Logic')],
      yaml: ['mdi:code-braces-box', 'YAML'],
      layout: ['mdi:vector-arrange-above', this._t('tab_layout', 'Layout')],
      card: ['mdi:card-outline', this._t('tab_card', 'Card')],
    };
    const tabs: Array<{ id: string; icon: string; label: string }> = info.single
      ? info.tabs
          .filter(t => names[t] && !(t === 'layout' && this._childSel !== null))
          .map(t => ({ id: t, icon: names[t][0], label: names[t][1] }))
      : many
        ? [{ id: 'main', icon: 'mdi:view-list-outline', label: this._t('tab_modules', 'Modules') }]
        : [{ id: 'main', icon: 'mdi:tune-variant', label: this._t('tab_settings', 'Settings') }];
    if (hasPosition && !info.single)
      tabs.push({ id: 'layout', icon: names.layout[0], label: names.layout[1] });
    // The card around a single module (its padding, background, border) gets a tab too.
    const cardTab = (info.single || many) && this._childSel === null;
    if (cardTab) tabs.push({ id: 'card', icon: names.card[0], label: names.card[1] });
    // Home Assistant cards in a section: their size and when they show.
    const haTabs = this._haTabs(path);
    if (haTabs) {
      tabs.push({
        id: 'size',
        icon: 'mdi:arrow-expand-horizontal',
        label: this._t('tab_size', 'Size'),
      });
      tabs.push({ id: 'show', icon: 'mdi:eye-outline', label: this._t('tab_show', 'Visibility') });
    }
    const current = this._code
      ? 'code'
      : haTabs && (this._ptab === 'size' || this._ptab === 'show')
        ? this._ptab
        : this._ptab === 'card' && cardTab
          ? 'card'
          : this._ptab === 'layout' && (hasPosition || info.single)
            ? 'layout'
            : info.single
              ? this._ptab === 'main' || !info.tabs.includes(this._ptab)
                ? 'general'
                : this._ptab
              : 'main';
    const pick = (id: string): void => {
      this._code = id === 'code';
      if (id === 'code') return;
      this._ptab = id === 'general' ? 'main' : id;
      if (id === 'layout') this._arrangeOpen = true;
      if (id === 'size' || id === 'show') return;
      const el = this._editorEl as Loose;
      if (el) el.studioTab = id === 'main' ? 'general' : id;
    };
    return html`
      <div class="p-tabs" role="tablist">
        ${tabs.map(
          t =>
            html`<button
              role="tab"
              aria-selected=${current === t.id ? 'true' : 'false'}
              class=${current === t.id ? 'on' : ''}
              @click=${() => pick(t.id)}
            >
              <ha-icon icon=${t.icon}></ha-icon><span>${t.label}</span>
            </button>`
        )}
        <button
          role="tab"
          aria-selected=${current === 'code' ? 'true' : 'false'}
          class="icon-only ${current === 'code' ? 'on' : ''}"
          title=${this._t('code', 'Code')}
          @click=${() => pick('code')}
        >
          <ha-icon icon="mdi:code-braces"></ha-icon>
        </button>
      </div>
      ${this._childSel !== null ? this._childBar(path) : nothing}
      <div class="p-bar slim" ?hidden=${this._childSel !== null}>
        <span class="p-hint">
          ${
            info.single
              ? html`<button
                  class="link"
                  @click=${() => {
                    this._addToCard = path[path.length - 1] as number;
                    this._fly = 'add';
                    if (this.layout === 'narrow') this._sheet = false;
                  }}
                >
                  <ha-icon icon="mdi:view-grid-plus-outline"></ha-icon>${this._t(
                    'combine_modules',
                    'Add another module to this card'
                  )}
                </button>`
              : nothing
          }
        </span>
        <div class="p-actions">${this._cardActions(path)}</div>
      </div>
    `;
  }

  /** An Ultra Card that holds several modules (so it has no single settings form). */
  private _manyModules(card: Loose): boolean {
    return (
      !!card &&
      isUltraCardType(card.type) &&
      !singleModule(card) &&
      Array.isArray(card.layout?.rows) &&
      card.layout.rows.length > 0
    );
  }

  // ───────────────────────── rows and columns (card map) ─────────────────────────

  /** The picked row or column of the selected card, while it still exists. */
  private _part(): CardPart | null {
    const p = this._partSel;
    if (!p || !this._sel || this._childSel !== null || p.key !== pathKey(this._sel)) return null;
    const row = getAt(this._draft, this._sel)?.layout?.rows?.[p.row];
    if (!row) return null;
    if (p.column !== null && !row.columns?.[p.column]) return null;
    return p;
  }

  /** "Row 2", "Column 1", or the name the person gave it. */
  private _partLabel(part: CardPart, card?: Loose): string {
    const row = card?.layout?.rows?.[part.row];
    const own = part.column === null ? row?.name : row?.columns?.[part.column]?.name;
    if (typeof own === 'string' && own.trim()) return own.trim();
    return part.column === null
      ? `${this._t('row', 'Row')} ${part.row + 1}`
      : `${this._t('column', 'Column')} ${part.column + 1}`;
  }

  /** Pick a row or column of the selected card (null: back to the card map alone). */
  private _pickPart(part: CardPart | null, cardIndex?: number): void {
    if (cardIndex !== undefined) {
      const path = [...this._cardsPath(), cardIndex];
      if (this._fsEdit()) this._fsCmd({ type: 'select', index: cardIndex });
      this._select(path, false);
    }
    if (!this._sel) return;
    this._childSel = null;
    this._oldBuilder = false;
    this._code = false;
    this._partSel = part ? { ...part, key: pathKey(this._sel) } : null;
    if (!part || !['main', 'design', 'actions', 'logic'].includes(this._ptab)) this._ptab = 'main';
    const el = this._editorEl as Loose;
    if (el) {
      el.studioPart = partKey(part);
      el.studioTab = this._ptab === 'main' ? 'general' : this._ptab;
    }
    requestAnimationFrame(() => this._placeRings());
  }

  /** Change the selected card through one of the row and column helpers. */
  private _editCard(change: (card: Loose) => Loose | null): boolean {
    const path = this._sel;
    const card = path ? getAt(this._draft, path) : null;
    const next = card ? change(card) : null;
    if (!path || !next) return false;
    this._setCard(path, next, 'code');
    return true;
  }

  /** The element on the canvas that draws this row or column of the selected card. */
  private _partEl(part: CardPart): HTMLElement | null {
    const path = this._sel;
    if (!path) return null;
    const key = pathKey(path);
    if (!this._partHost?.el.isConnected || this._partHost.key !== key) {
      this._partHost = null;
      let host: HTMLElement | null = null;
      if (this._fsEdit()) {
        const index = path[path.length - 1];
        let left = 40000;
        const walk = (root: Loose): void => {
          for (const el of root?.querySelectorAll?.('*') ?? []) {
            if (host || left-- <= 0) return;
            if (el.localName === 'uc-freespace-item') {
              if ((el as Loose).cardIndex === index) host = el;
            } else if (el.shadowRoot) walk(el.shadowRoot);
          }
        };
        walk(this._containerEl?.shadowRoot ?? this._containerEl);
        if (!host) walk(this._containerEl);
      } else {
        host = this._selEl?.isConnected ? this._selEl : this._elementForPath(path);
      }
      let card: HTMLElement | null = null;
      let left = 4000;
      const find = (root: Loose): void => {
        for (const el of root?.querySelectorAll?.('*') ?? []) {
          if (card || left-- <= 0) return;
          if (el.localName === 'ultra-card') card = el;
          else if (el.shadowRoot) find(el.shadowRoot);
        }
      };
      if (host) {
        find(host);
        if (!card && (host as HTMLElement).shadowRoot) find((host as HTMLElement).shadowRoot);
      }
      if (card) this._partHost = { key, el: card };
    }
    const root = this._partHost?.el.shadowRoot;
    if (!root) return null;
    const rows = getAt(this._draft, path)?.layout?.rows;
    const rowId = rows?.[part.row]?.id;
    const all = Array.from(root.querySelectorAll('.card-row')) as HTMLElement[];
    const rowEl =
      (rowId ? all.find(el => el.classList.contains(`responsive-row-${rowId}`)) : undefined) ??
      (all.length === rows?.length ? all[part.row] : undefined);
    if (!rowEl) return null;
    if (part.column === null) return rowEl;
    const cols = Array.from(rowEl.querySelectorAll(':scope > .card-column')) as HTMLElement[];
    const wide = cols.length
      ? cols
      : (Array.from(rowEl.querySelectorAll('.card-column')) as HTMLElement[]);
    return wide[part.column] ?? null;
  }

  private _partDelete(part: CardPart): void {
    const card = this._sel ? getAt(this._draft, this._sel) : null;
    const label = this._partLabel(part, card);
    const done = this._editCard(c =>
      part.column === null ? removeCardRow(c, part.row) : removeCardColumn(c, part.row, part.column)
    );
    if (!done) {
      this._showToast({
        icon: 'mdi:information-outline',
        text:
          part.column === null
            ? this._t('row_last', 'A card keeps at least one row.')
            : this._t('column_last', 'A row keeps at least one column.'),
      });
      return;
    }
    this._pickPart(null);
    this._showToast({
      icon: 'mdi:delete',
      text: `${this._t('deleted', 'Removed')} ${label}`,
      action: this._t('undo', 'Undo'),
      run: () => this._undo(),
    });
  }

  /** Tabs and actions while a row or column is picked. */
  private _renderPartTabs(path: ConfigPath, part: CardPart): TemplateResult {
    const card = getAt(this._draft, path);
    const rows: Loose[] = card?.layout?.rows ?? [];
    const cols: Loose[] = rows[part.row]?.columns ?? [];
    const isRow = part.column === null;
    const tabs: Array<[string, string, string]> = [
      ['general', 'mdi:tune-variant', this._t('tab_settings', 'Settings')],
      ['design', 'mdi:palette-outline', this._t('tab_design', 'Design')],
      ['actions', 'mdi:gesture-tap', this._t('tab_actions', 'Actions')],
      ['logic', 'mdi:eye-check-outline', this._t('tab_logic', 'Logic')],
    ];
    const current = this._code
      ? 'code'
      : tabs.some(t => t[0] === this._ptab)
        ? this._ptab
        : 'general';
    const pick = (id: string): void => {
      this._code = id === 'code';
      if (id === 'code') return;
      this._ptab = id === 'general' ? 'main' : id;
      const el = this._editorEl as Loose;
      if (el) el.studioTab = id;
    };
    const move = (by: number): void => {
      const done = this._editCard(c =>
        isRow
          ? moveCardRow(c, part.row, by)
          : moveCardColumn(c, part.row, part.column as number, by)
      );
      if (done)
        this._pickPart(
          isRow
            ? { row: part.row + by, column: null }
            : { row: part.row, column: (part.column as number) + by }
        );
    };
    const at = isRow ? part.row : (part.column as number);
    const count = isRow ? rows.length : cols.length;
    return html`
      <div class="p-tabs" role="tablist">
        ${tabs.map(
          ([id, icon, label]) =>
            html`<button
              role="tab"
              aria-selected=${current === id ? 'true' : 'false'}
              class=${current === id ? 'on' : ''}
              @click=${() => pick(id)}
            >
              <ha-icon icon=${icon}></ha-icon><span>${label}</span>
            </button>`
        )}
        <button
          role="tab"
          aria-selected=${current === 'code' ? 'true' : 'false'}
          class="icon-only ${current === 'code' ? 'on' : ''}"
          title=${this._t('code', 'Code')}
          @click=${() => pick('code')}
        >
          <ha-icon icon="mdi:code-braces"></ha-icon>
        </button>
      </div>
      <div class="p-bar slim">
        <span class="p-hint">
          <button class="link" @click=${() => this._pickPart(null)}>
            <ha-icon icon="mdi:arrow-left"></ha-icon>${this._t('back_to', 'Back to')}
            ${this._label(card)}
          </button>
        </span>
        <div class="p-actions">
          <button
            class="ib"
            title=${isRow ? this._t('move_up', 'Move earlier') : this._t('move_left', 'Move left')}
            ?disabled=${at === 0}
            @click=${() => move(-1)}
          >
            <ha-icon icon=${isRow ? 'mdi:arrow-up' : 'mdi:arrow-left'}></ha-icon>
          </button>
          <button
            class="ib"
            title=${isRow ? this._t('move_down', 'Move later') : this._t('move_right', 'Move right')}
            ?disabled=${at >= count - 1}
            @click=${() => move(1)}
          >
            <ha-icon icon=${isRow ? 'mdi:arrow-down' : 'mdi:arrow-right'}></ha-icon>
          </button>
          <button
            class="ib"
            title=${this._t('duplicate', 'Duplicate')}
            ?disabled=${!isRow && cols.length >= MAX_COLUMNS}
            @click=${() => {
              const done = this._editCard(c =>
                isRow
                  ? duplicateCardRow(c, part.row)
                  : duplicateCardColumn(c, part.row, part.column as number)
              );
              if (done)
                this._pickPart(
                  isRow
                    ? { row: part.row + 1, column: null }
                    : { row: part.row, column: (part.column as number) + 1 }
                );
            }}
          >
            <ha-icon icon="mdi:content-duplicate"></ha-icon>
          </button>
          <button
            class="ib"
            title=${this._t('delete', 'Remove')}
            ?disabled=${count <= 1}
            @click=${() => this._partDelete(part)}
          >
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </button>
        </div>
      </div>
    `;
  }

  /** A small picture of the card: its rows, their columns and the modules in each. */
  private _renderCardMap(card: Loose, cardIndex: number): TemplateResult {
    const rows: Loose[] = Array.isArray(card.layout?.rows) ? card.layout.rows : [];
    const part = this._part();
    const drag = this._mapDrag;
    const stop = (e: Event, run: () => void): void => {
      e.stopPropagation();
      run();
    };
    const pd = this._partDrag;
    const rowIns = (r: number): string =>
      !pd || pd.part.column !== null || pd.to === null
        ? ''
        : pd.to === r
          ? 'ins-before'
          : pd.to === rows.length && r === rows.length - 1
            ? 'ins-after'
            : '';
    const colIns = (r: number, c: number, count: number): string =>
      !pd || pd.part.column === null || pd.part.row !== r || pd.to === null
        ? ''
        : pd.to === c
          ? 'ins-before'
          : pd.to === count && c === count - 1
            ? 'ins-after'
            : '';
    const picked = part ? rows[part.row] : null;
    const layouts =
      part && part.column === null && this._ptab === 'main' && !this._code
        ? layoutsFor(picked?.columns?.length ?? 0)
        : [];
    return html`<div
      class="cmap ${drag || pd ? 'dragging' : ''}"
      @pointerleave=${() => (this._partHover = null)}
    >
      ${
        part
          ? nothing
          : html`<div class="cm-intro">
              ${this._t(
                'map_intro',
                'This is how the card is built. Tap a row, a column or a module to change it, and drag modules to move them.'
              )}
            </div>`
      }
      ${rows.map((row, r) => {
        const cols: Loose[] = Array.isArray(row?.columns) ? row.columns : [];
        const weights = columnWeights(row);
        const rowSel = part?.row === r && part.column === null;
        return html`<div
          class="cm-row ${rowSel ? 'sel' : ''} ${rowIns(r)}"
          data-row=${r}
          @click=${() => {
            if (!this._mapMoved) this._pickPart({ row: r, column: null });
          }}
          @pointerenter=${() => (this._partHover = { row: r, column: null })}
        >
          <div
            class="cm-rh"
            @pointerdown=${(e: PointerEvent) => this._partDown(e, { row: r, column: null }, card)}
          >
            <ha-icon class="cm-grip" icon="mdi:drag-vertical"></ha-icon>
            <span class="cm-tag">${this._partLabel({ row: r, column: null }, card)}</span>
            <span class="cm-sub"
              >${cols.length}
              ${cols.length === 1 ? this._t('column_word', 'column') : this._t('columns_word', 'columns')}</span
            >
            <button
              class="cm-mini"
              title=${this._t('add_column', 'Add a column')}
              ?disabled=${cols.length >= MAX_COLUMNS}
              @click=${(e: Event) =>
                stop(e, () => {
                  let at = -1;
                  const done = this._editCard(c => {
                    const res = addCardColumn(c, r);
                    at = res?.column ?? -1;
                    return res?.card ?? null;
                  });
                  if (done) this._pickPart({ row: r, column: at });
                })}
            >
              <ha-icon icon="mdi:table-column-plus-after"></ha-icon>
            </button>
          </div>
          <div class="cm-cols">
            ${cols.map((col, c) => {
              const mods: Loose[] = Array.isArray(col?.modules) ? col.modules : [];
              const slot: ConfigPath = ['layout', 'rows', r, 'columns', c, 'modules'];
              const colSel = part?.row === r && part.column === c;
              const dropAt = drag?.drop && samePath(drag.drop.slot, slot) ? drag.drop.index : -1;
              return html`<div
                class="cm-col ${colSel ? 'sel' : ''} ${dropAt >= 0 ? 'drop' : ''} ${colIns(r, c, cols.length)}"
                data-col=${c}
                style="flex:${weights[c] ?? 1} 1 0"
                data-slot=${JSON.stringify(slot)}
                @click=${(e: Event) =>
                  stop(e, () => {
                    if (!this._mapMoved) this._pickPart({ row: r, column: c });
                  })}
                @pointerenter=${() => (this._partHover = { row: r, column: c })}
                @pointerleave=${() => (this._partHover = { row: r, column: null })}
              >
                <div
                  class="cm-ch"
                  title=${this._t('column_hint', 'Tap to open this column. Drag to move it.')}
                  @pointerdown=${(e: PointerEvent) => this._partDown(e, { row: r, column: c }, card)}
                >
                  <ha-icon class="cm-grip" icon="mdi:drag-vertical"></ha-icon>
                  <span>${this._partLabel({ row: r, column: c }, card)}</span>
                  <ha-icon class="cm-open" icon="mdi:tune-variant"></ha-icon>
                </div>
                ${mods.map((m, i) => {
                  if (!m) return nothing;
                  const rel = [...slot, i];
                  const label = this._moduleLabel(m);
                  return html`${dropAt === i ? html`<div class="cm-line"></div>` : nothing}<button
                      class="cm-chip ${drag && samePath(drag.rel, rel) ? 'lifted' : ''}"
                      title=${label}
                      @pointerdown=${(e: PointerEvent) => this._mapDown(e, rel, m)}
                      @click=${(e: Event) =>
                        stop(e, () => {
                          if (!this._mapMoved) this._pickChild(cardIndex, rel);
                        })}
                    >
                      <ha-icon icon=${this._moduleIcon(m)}></ha-icon><span>${label}</span>
                    </button>`;
                })}
                ${dropAt === mods.length ? html`<div class="cm-line"></div>` : nothing}
                <button
                  class="cm-plus"
                  title=${this._t('add_module_col', 'Add a module to this column')}
                  @click=${(e: Event) =>
                    stop(e, () => {
                      this._addToCard = cardIndex;
                      this._addToSlot = slot;
                      this._fly = 'add';
                      if (this.layout === 'narrow') this._sheet = false;
                    })}
                >
                  <ha-icon icon="mdi:plus"></ha-icon>
                </button>
              </div>`;
            })}
          </div>
        </div>`;
      })}
      <button
        class="cm-addrow"
        @click=${() => {
          let at = -1;
          const done = this._editCard(c => {
            const res = addCardRow(c, part ? part.row : undefined);
            at = res?.row ?? -1;
            return res?.card ?? null;
          });
          if (done) this._pickPart({ row: at, column: null });
        }}
      >
        <ha-icon icon="mdi:plus"></ha-icon>${this._t('add_row', 'Add a row')}
      </button>
      ${
        layouts.length > 1 && part
          ? html`<div class="cm-lays">
              <span class="cm-lab">${this._t('column_widths', 'Column widths')}</span>
              <div class="cm-lay-list">
                ${layouts.map(
                  l =>
                    html`<button
                      class="cm-lay ${picked?.column_layout === l.id ? 'on' : ''}"
                      title=${l.name}
                      @click=${() => this._editCard(c => setRowLayout(c, part.row, l.id))}
                    >
                      ${l.proportions.map(n => html`<i style="flex:${n}"></i>`)}
                    </button>`
                )}
              </div>
            </div>`
          : nothing
      }
      ${
        pd
          ? html`<div
              class="cm-ghost part ${pd.part.column === null ? 'row' : 'col'}"
              style="left:${pd.x}px;top:${pd.y}px"
            >
              <ha-icon icon="mdi:drag-vertical"></ha-icon><span>${pd.label}</span>
            </div>`
          : nothing
      }
      ${
        drag
          ? html`<div class="cm-ghost" style="left:${drag.x}px;top:${drag.y}px">
              <ha-icon icon=${drag.icon}></ha-icon><span>${drag.label}</span>
            </div>`
          : nothing
      }
    </div>`;
  }

  /** Drag a row (up and down) or a column (inside its row) by its heading. */
  private _partDown(e: PointerEvent, part: CardPart, card: Loose): void {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement)?.closest?.('.cm-mini')) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const isRow = part.column === null;
    const from = isRow ? part.row : (part.column as number);
    let on = false;
    this._mapMoved = false;
    const target = (x: number, y: number): number | null => {
      const root = this.renderRoot as ShadowRoot;
      const sel = isRow ? '.cm-row' : `.cm-row[data-row="${part.row}"] .cm-col`;
      const items = Array.from(root.querySelectorAll(sel)) as HTMLElement[];
      if (!items.length) return null;
      let to = items.length;
      for (let i = 0; i < items.length; i++) {
        const r = items[i].getBoundingClientRect();
        if (isRow ? y < r.top + r.height / 2 : x < r.left + r.width / 2) {
          to = i;
          break;
        }
      }
      return to === from || to === from + 1 ? null : to;
    };
    const move = (ev: PointerEvent): void => {
      if (!on) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        on = true;
        this._mapMoved = true;
      }
      ev.preventDefault();
      this._partDrag = {
        part,
        x: ev.clientX,
        y: ev.clientY,
        label: this._partLabel(part, card),
        to: target(ev.clientX, ev.clientY),
      };
    };
    const end = (ev: PointerEvent): void => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      const drag = this._partDrag;
      this._partDrag = null;
      if (on && drag && drag.to !== null && ev.type === 'pointerup') {
        const landed = drag.to > from ? drag.to - 1 : drag.to;
        const by = landed - from;
        const done = this._editCard(c =>
          isRow ? moveCardRow(c, part.row, by) : moveCardColumn(c, part.row, from, by)
        );
        if (done)
          this._pickPart(isRow ? { row: landed, column: null } : { row: part.row, column: landed });
      }
      window.setTimeout(() => (this._mapMoved = false), 0);
    };
    window.addEventListener('pointermove', move, { capture: true, passive: false });
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
  }

  /** Where a dragged chip would land: the column under the pointer and the place in it. */
  private _mapDropAt(x: number, y: number): { slot: ConfigPath; index: number } | null {
    const root = this.renderRoot as ShadowRoot;
    const col = (root.elementsFromPoint?.(x, y) ?? []).find(el =>
      el.classList?.contains('cm-col')
    ) as HTMLElement | undefined;
    if (!col?.dataset.slot) return null;
    let slot: ConfigPath;
    try {
      slot = JSON.parse(col.dataset.slot);
    } catch {
      return null;
    }
    const chips = Array.from(col.querySelectorAll('.cm-chip')) as HTMLElement[];
    let index = chips.length;
    for (let i = 0; i < chips.length; i++) {
      const r = chips[i].getBoundingClientRect();
      if (y < r.top + r.height / 2) {
        index = i;
        break;
      }
    }
    return { slot, index };
  }

  /** Start dragging a module chip of the card map (mouse, pen or finger). */
  private _mapDown(e: PointerEvent, rel: ConfigPath, module: Loose): void {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const sx = e.clientX;
    const sy = e.clientY;
    let on = false;
    this._mapMoved = false;
    const move = (ev: PointerEvent): void => {
      if (!on) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        on = true;
        this._mapMoved = true;
      }
      ev.preventDefault();
      this._mapDrag = {
        rel,
        x: ev.clientX,
        y: ev.clientY,
        label: this._moduleLabel(module),
        icon: this._moduleIcon(module),
        drop: this._mapDropAt(ev.clientX, ev.clientY),
      };
    };
    const end = (ev: PointerEvent): void => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', end, true);
      window.removeEventListener('pointercancel', end, true);
      const drag = this._mapDrag;
      this._mapDrag = null;
      if (on && drag?.drop && ev.type === 'pointerup' && this._sel) {
        const list = this._sel.slice(0, -1);
        const index = this._sel[this._sel.length - 1] as number;
        const moved = moveModule(
          this._draft,
          list,
          index,
          rel,
          index,
          drag.drop.slot,
          drag.drop.index
        );
        if (moved && moved.config !== this._draft)
          this._setCard(this._sel, getAt(moved.config, this._sel), 'code');
      }
      window.setTimeout(() => (this._mapMoved = false), 0);
    };
    window.addEventListener('pointermove', move, { capture: true, passive: false });
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);
  }

  /** The modules a child sits inside, outermost first (the card's own module is not listed). */
  private _childParents(rel: ConfigPath): ConfigPath[] {
    const out: ConfigPath[] = [];
    for (let i = 1; i < rel.length - 1; i++)
      if (rel[i - 1] === 'modules' && typeof rel[i] === 'number') out.push(rel.slice(0, i + 1));
    return out;
  }

  /** The bar under the tabs while a child of a container is being edited. */
  private _childBar(path: ConfigPath): TemplateResult {
    const card = path[path.length - 1] as number;
    const child = this._childSel ?? [];
    const up = this._childParents(child).pop() ?? null;
    return html` <div class="p-bar slim">
      <span class="p-hint">
        <button class="link" @click=${() => this._pickChild(card, up)}>
          <ha-icon icon="mdi:arrow-left"></ha-icon>${this._t('back_to', 'Back to')}
          ${up ? this._moduleLabel(moduleAt(getAt(this._draft, path), up)) : this._label(getAt(this._draft, path))}
        </button>
      </span>
      <div class="p-actions">
        <button
          class="ib"
          title=${this._t('child_out', 'Take out: make it a card of its own')}
          @click=${() => this._childOut(card, child)}
        >
          <ha-icon icon="mdi:arrow-top-left"></ha-icon>
        </button>
        <button
          class="ib"
          title=${this._t('delete', 'Remove')}
          @click=${() => this._deleteChild(card, child)}
        >
          <ha-icon icon="mdi:delete-outline"></ha-icon>
        </button>
      </div>
    </div>`;
  }

  private _modeSwitch(): TemplateResult {
    return html`<div class="seg">
      <button
        class=${this._code ? '' : 'on'}
        @click=${() => {
          this._code = false;
        }}
      >
        <ha-icon icon="mdi:tune-variant"></ha-icon>${this._t('visual', 'Visual')}
      </button>
      <button
        class=${this._code ? 'on' : ''}
        @click=${() => {
          this._code = true;
        }}
      >
        <ha-icon icon="mdi:code-braces"></ha-icon>${this._t('code', 'Code')}
      </button>
    </div>`;
  }

  private _renderCode(): TemplateResult {
    if (!this._haCode && this.hass) {
      void ensureCodeEditor(this.hass).then(ok => (this._haCode = ok));
    }
    if (this._haCode) {
      return html`
        <div class="code-box ${this._codeError ? 'bad' : ''}">
          <ha-code-editor
            mode="yaml"
            .hass=${this.hass}
            .value=${this._codeText}
            autocomplete-entities
            autocomplete-icons
            dir="ltr"
            aria-label=${this._t('code', 'Code')}
            @value-changed=${this._onCodeInput}
          ></ha-code-editor>
        </div>
        ${this._codeError ? html`<div class="code-err">${this._codeError}</div>` : nothing}
      `;
    }
    return html`
      <textarea
        class="code ${this._codeError ? 'bad' : ''}"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        aria-label=${this._t('code', 'Code')}
        .value=${this._codeText}
        @input=${this._onCodeInput}
      ></textarea>
      ${this._codeError ? html`<div class="code-err">${this._codeError}</div>` : nothing}
    `;
  }

  private _renderCardPanel(card: Loose): TemplateResult {
    const path = this._sel;
    if (!path) return html``;
    const refs = this._refs();
    const key = pathKey(path);
    const parents = refs.filter(r => key.startsWith(`${pathKey(r.path)}/`));
    const view = this._draft.views[this._view];
    const child =
      this._childSel !== null ? (moduleAt(card, this._childSel) ?? undefined) : undefined;
    const cardIndex = path[path.length - 1] as number;
    const fsMany = this._fsEdit() ? this._fs : null;
    const part = this._part();
    const showMap =
      !this._code &&
      this._childSel === null &&
      (this._ptab === 'main' || !!part) &&
      this._manyModules(card);
    const listModules = showMap && !part;
    if (fsMany && fsMany.selection.length > 1 && fsMany.selection.includes(cardIndex))
      return this._renderManyPanel(path, fsMany);
    const haPane =
      this._haTabs(path) && (this._ptab === 'size' || this._ptab === 'show') ? this._ptab : null;
    return html`
      <div class="p-head">
        <div class="p-icon">
          <ha-icon
            icon=${
              part
                ? part.column === null
                  ? 'mdi:view-agenda-outline'
                  : 'mdi:view-column-outline'
                : child
                  ? this._moduleIcon(child)
                  : cardIcon(card.type)
            }
          ></ha-icon>
        </div>
        <div class="p-titles">
          <div class="p-name">
            ${part ? this._partLabel(part, card) : child ? this._moduleLabel(child) : this._label(card)}
          </div>
          <div class="crumbs">
            <button @click=${() => this._select(null)}>
              ${view?.title || `${this._t('page', 'Page')} ${this._view + 1}`}
            </button>
            ${parents.map(
              p =>
                html`<ha-icon icon="mdi:chevron-right"></ha-icon>
                  <button @click=${() => this._select(p.path)}>${this._label(p.config)}</button>`
            )}
            <ha-icon icon="mdi:chevron-right"></ha-icon>
            ${
              part
                ? html`<button @click=${() => this._pickPart(null)}>${this._label(card)}</button> ${
                      part.column !== null
                        ? html`<ha-icon icon="mdi:chevron-right"></ha-icon>
                            <button @click=${() => this._pickPart({ row: part.row, column: null })}>
                              ${this._partLabel({ row: part.row, column: null }, card)}
                            </button>`
                        : nothing
                    }`
                : child
                  ? html`<button @click=${() => this._pickChild(cardIndex, null)}>
                        ${this._label(card)}
                      </button>
                      ${this._childParents(this._childSel ?? []).map(
                        rel =>
                          html`<ha-icon icon="mdi:chevron-right"></ha-icon>
                            <button @click=${() => this._pickChild(cardIndex, rel)}>
                              ${this._moduleLabel(moduleAt(card, rel))}
                            </button>`
                      )}`
                  : html`<span>${cardTypeLabel(card.type)}</span>`
            }
          </div>
        </div>
        <button class="ib" title=${this._t('close', 'Close')} @click=${() => this._select(null)}>
          <ha-icon icon="mdi:close"></ha-icon>
        </button>
      </div>
      ${this._renderPanelTabs(path)}
      <div class="p-body ${!this._code && isUltraCardType(card.type) ? 'flush' : ''}">
        ${!this._code && this._ptab === 'layout' && this._hasPosition(path) ? this._renderArrange(path) : nothing}
        ${!this._code && haPane === 'size' ? this._renderSize(path) : nothing}
        ${!this._code && haPane === 'show' ? this._renderVisibility(path) : nothing}
        ${
          !this._code &&
          this._ptab === 'card' &&
          isUltraCardType(card.type) &&
          this._inSection(path)
            ? this._renderSize(path)
            : nothing
        }
        ${
          this._code
            ? this._renderCode()
            : html`
                ${
                  this._editor === 'loading'
                    ? html`<div class="empty">
                        <ha-icon class="spin" icon="mdi:loading"></ha-icon
                        >${this._t('loading_settings', 'Loading settings…')}
                      </div>`
                    : nothing
                }
                ${
                  this._editor === 'none'
                    ? html`<div class="p-note">
                        <ha-icon icon="mdi:information-outline"></ha-icon>
                        <div>
                          ${this._t(
                            'no_form',
                            'This card has no settings form of its own. Switch to Code to edit it.'
                          )}
                        </div>
                      </div>`
                    : nothing
                }
                ${showMap ? this._renderCardMap(card, cardIndex) : nothing}
                <div
                  id="editor-host"
                  ?hidden=${
                    listModules ||
                    !!haPane ||
                    (this._ptab === 'layout' && !this._modInfo.single && this._hasPosition(path))
                  }
                ></div>
              `
        }
      </div>
    `;
  }

  private _renderBackground(view: Loose): TemplateResult {
    const kind = this._bgKind ?? backgroundKind(view.background);
    const bg = view.background;
    const gradient = parseGradient(bg);
    const data: Record<string, Loose> =
      kind === 'color'
        ? {
            color: hexToRgb(
              typeof bg === 'string' && backgroundKind(bg) === 'color' ? bg : '#1f2a44'
            ),
          }
        : kind === 'gradient'
          ? {
              from: hexToRgb(gradient?.from ?? '#1f2a44'),
              to: hexToRgb(gradient?.to ?? '#0b1020'),
              direction: gradient?.direction ?? 'to bottom',
            }
          : kind === 'css'
            ? { css: typeof bg === 'string' ? bg : '' }
            : kind === 'image' && bg && typeof bg === 'object'
              ? bg
              : {};
    return html`
      <div class="group-title bg-group">${this._t('background', 'Background')}</div>
      <div class="bg-kinds" role="radiogroup" aria-label=${this._t('background', 'Background')}>
        ${BG_KINDS.map(
          k =>
            html`<button
              class="bg-kind ${kind === k.id ? 'on' : ''}"
              role="radio"
              aria-checked=${kind === k.id ? 'true' : 'false'}
              @click=${() => this._pickBgKind(k.id)}
            >
              <ha-icon icon=${k.icon}></ha-icon>${this._t(`bg_kind_${k.id}`, k.label)}
            </button>`
        )}
      </div>
      ${
        kind === 'none'
          ? nothing
          : html`<ha-form
              .hass=${this.hass}
              .data=${data}
              .schema=${this._bgSchema(kind, view)}
              .computeLabel=${this._bgLabel}
              @value-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                this._setBackground(e.detail.value);
              }}
            ></ha-form>`
      }
      ${
        !view.background && this._draft?.background
          ? html`<div class="hint">
              ${this._t('bg_inherit', "This page shows the dashboard's own background until you pick one here.")}
            </div>`
          : nothing
      }
      ${
        this._isFreeSpace()
          ? html`<div class="hint">
              ${this._t(
                'bg_fs_hint',
                'A FreeSpace page can also have its own canvas colour, in the canvas tool above the page. This background sits behind it.'
              )}
            </div>`
          : nothing
      }
    `;
  }

  private _pickBgKind(kind: BackgroundKind): void {
    this._bgKind = kind;
    const view = this._draft?.views?.[this._view];
    if (!view) return;
    // Picking a kind shows something straight away, so the choice is visible.
    if (kind === 'none') this._setBackground({});
    else if (kind === 'color' && backgroundKind(view.background) !== 'color')
      this._setBackground({ color: hexToRgb('#1f2a44') });
    else if (kind === 'gradient' && backgroundKind(view.background) !== 'gradient')
      this._setBackground({
        from: hexToRgb('#1f2a44'),
        to: hexToRgb('#0b1020'),
        direction: 'to bottom',
      });
  }

  /** Place, size and order of the picked FreeSpace card (FreeSpace's own bar, moved here). */
  private _renderArrange(path: ConfigPath): TemplateResult | typeof nothing {
    const fs = this._fsEdit() ? this._fs : null;
    const index = path[path.length - 1];
    if (!fs || typeof index !== 'number' || !fs.selection.includes(index)) return nothing;
    const many = fs.count > 1;
    const s = !many && fs.sel?.index === index ? fs.sel : null;
    if (!many && !s) return nothing;
    const locked = !!s?.locked;
    const off = !fs.editing;
    const tool = (
      icon: string,
      label: string,
      detail: Record<string, unknown>,
      opts: { on?: boolean; disabled?: boolean } = {}
    ): TemplateResult =>
      html`<button
        class="ib ar-btn ${opts.on ? 'on' : ''}"
        title=${label}
        aria-label=${label}
        aria-pressed=${opts.on ? 'true' : 'false'}
        ?disabled=${off || !!opts.disabled}
        @click=${() => this._fsCmd({ index, ...detail })}
      >
        <ha-icon icon=${icon}></ha-icon>
      </button>`;
    const num = (key: string, label: string, value: number, disabled = false): TemplateResult =>
      html`<label class="ar-num">
        <span>${label}</span>
        <input
          type="number"
          inputmode="numeric"
          .value=${String(value)}
          ?disabled=${off || disabled}
          @change=${(e: Event) =>
            this._fsCmd({
              type: 'set-field',
              index,
              key,
              value: (e.target as HTMLInputElement).value,
            })}
        />
      </label>`;
    const align = (a: string, icon: string, label: string): TemplateResult =>
      tool(icon, label, { type: 'align', align: a, target: 'selection' }, { disabled: locked });
    const size = FS_SIZES.find(b => b.id === fs.breakpoint)?.label ?? '';
    return html`
      <div class="arrange ${this._arrangeOpen ? 'open' : ''}">
        <button
          class="ar-head"
          aria-expanded=${this._arrangeOpen ? 'true' : 'false'}
          @click=${() => (this._arrangeOpen = !this._arrangeOpen)}
        >
          <ha-icon icon="mdi:move-resize"></ha-icon>
          <span class="ar-title"
            >${
              many
                ? `${fs.count} ${this._t('ar_many', 'cards picked')}`
                : this._t('ar_title', 'Position and size')
            }</span
          >
          <span class="ar-sum">${s ? `${s.w} × ${s.h}` : ''}${size ? ` · ${size}` : ''}</span>
          <ha-icon class="ar-caret" icon="mdi:chevron-down"></ha-icon>
        </button>
        ${
          !this._arrangeOpen
            ? nothing
            : html`<div class="ar-body">
                ${
                  !fs.editing
                    ? html`<div class="hint" style="margin:0 0 8px">
                        ${this._t(
                          'ar_follow',
                          'This screen size follows the Desktop layout. Pick Custom on the page to arrange it on its own.'
                        )}
                      </div>`
                    : nothing
                }
                ${
                  s
                    ? html`<div class="ar-grid">
                          ${num('x', this._t('ar_x', 'Left'), s.x, locked)}
                          ${num('y', this._t('ar_y', 'Top'), s.y, locked)}
                          ${num('w', this._t('ar_w', 'Width'), s.w, locked)}
                          ${num('h', this._t('ar_h', 'Height'), s.h, locked || s.auto_h)}
                          ${num('r', this._t('ar_r', 'Turn °'), s.r, locked)}
                        </div>
                        <div class="ar-row">
                          <span class="ar-label">${this._t('ar_size', 'Size')}</span>
                          ${tool('mdi:arrow-collapse-vertical', this._t('ar_auto_h', 'Height follows what is in the card'), { type: 'toggle-flag', flag: 'auto_h' }, { on: s.auto_h, disabled: locked })}
                          ${tool('mdi:aspect-ratio', this._t('ar_ratio', 'Keep the shape when resizing'), { type: 'toggle-flag', flag: 'keep_ratio' }, { on: s.keep_ratio, disabled: locked })}
                        </div>`
                    : nothing
                }
                <div class="ar-row">
                  <span class="ar-label"
                    >${many ? this._t('ar_line_up', 'Line up') : this._t('ar_on_page', 'On the page')}</span
                  >
                  ${align('left', 'mdi:align-horizontal-left', this._t('al_left', 'Left'))}
                  ${align('center', 'mdi:align-horizontal-center', this._t('al_center', 'Center'))}
                  ${align('right', 'mdi:align-horizontal-right', this._t('al_right', 'Right'))}
                  ${align('top', 'mdi:align-vertical-top', this._t('al_top', 'Top'))}
                  ${
                    many
                      ? html`${align('middle', 'mdi:align-vertical-center', this._t('al_middle', 'Middle'))}
                        ${align('bottom', 'mdi:align-vertical-bottom', this._t('al_bottom', 'Bottom'))}`
                      : nothing
                  }
                </div>
                ${
                  many && fs.count > 2
                    ? html`<div class="ar-row">
                        <span class="ar-label">${this._t('ar_space', 'Space evenly')}</span>
                        ${tool('mdi:distribute-horizontal-center', this._t('ar_space_h', 'Across'), { type: 'distribute', axis: 'horizontal' })}
                        ${tool('mdi:distribute-vertical-center', this._t('ar_space_v', 'Down'), { type: 'distribute', axis: 'vertical' })}
                      </div>`
                    : nothing
                }
                ${
                  s
                    ? html`<div class="ar-row">
                        <span class="ar-label">${this._t('ar_order', 'In front or behind')}</span>
                        ${tool('mdi:arrange-bring-to-front', this._t('z_front', 'Bring to front'), { type: 'z-order', action: 'front' })}
                        ${tool('mdi:arrange-bring-forward', this._t('z_forward', 'Bring forward'), { type: 'z-order', action: 'forward' })}
                        ${tool('mdi:arrange-send-backward', this._t('z_backward', 'Send backward'), { type: 'z-order', action: 'backward' })}
                        ${tool('mdi:arrange-send-to-back', this._t('z_back', 'Send to back'), { type: 'z-order', action: 'back' })}
                      </div>`
                    : nothing
                }
                <div class="ar-row ${fs.pinsActive ? '' : 'muted'}">
                  <span class="ar-label">${this._t('ar_pin', 'On wider screens')}</span>
                  ${tool('mdi:format-horizontal-align-left', this._t('pin_left', 'Stay on the left'), { type: 'pin', pin: 'left' }, { on: s?.pin === 'left' })}
                  ${tool('mdi:format-horizontal-align-center', this._t('pin_center', 'Stay in the middle'), { type: 'pin', pin: 'center' }, { on: s?.pin === 'center' })}
                  ${tool('mdi:format-horizontal-align-right', this._t('pin_right', 'Stay on the right'), { type: 'pin', pin: 'right' }, { on: s?.pin === 'right' })}
                  ${tool('mdi:arrow-expand-horizontal', this._t('pin_stretch', 'Stretch with the screen'), { type: 'pin', pin: 'stretch' }, { on: s?.pin === 'stretch' })}
                </div>
                ${
                  fs.pinsActive
                    ? nothing
                    : html`<div class="hint" style="margin:-2px 0 8px">
                        ${this._t('ar_pin_off', 'Works when Full width is on (Ultra Card Hub, Home).')}
                      </div>`
                }
                <div class="ar-row">
                  <span class="ar-label">${this._t('ar_more', 'More')}</span>
                  ${tool(s?.locked ? 'mdi:lock' : 'mdi:lock-open-variant-outline', s?.locked ? this._t('l_unlock', 'Unlock') : this._t('l_lock', 'Lock in place'), { type: 'toggle-flag', flag: 'locked' }, { on: !!s?.locked })}
                  ${tool(s?.hidden ? 'mdi:eye-off-outline' : 'mdi:eye-outline', s?.hidden ? this._t('l_show_size', 'Show on this screen size') : this._t('l_hide', 'Hide on this screen size'), { type: 'toggle-flag', flag: 'hidden' }, { on: !!s?.hidden })}
                  ${many ? tool('mdi:group', this._t('m_group', 'Group these cards'), { type: 'group', grouped: true }) : nothing}
                  ${fs.grouped ? tool('mdi:ungroup', this._t('m_ungroup', 'Ungroup'), { type: 'group', grouped: false }) : nothing}
                  ${
                    fs.breakpoint !== 'desktop'
                      ? tool('mdi:restore', this._t('ar_reset', 'Put back where Desktop has it'), {
                          type: 'reset-desktop',
                        })
                      : nothing
                  }
                </div>
              </div>`
        }
      </div>
    `;
  }

  private _renderPagePanel(views: Loose[]): TemplateResult {
    const view = views[this._view] ?? {};
    const hasForm = !!customElements.get('ha-form');
    return html`
      <div class="p-head">
        <div class="p-icon"><ha-icon icon=${view.icon || 'mdi:file-outline'}></ha-icon></div>
        <div class="p-titles">
          <div class="p-name">${view.title || `${this._t('page', 'Page')} ${this._view + 1}`}</div>
          <div class="crumbs">
            <span
              >${this._t('page_settings', 'Page settings')} ·
              ${this._t('page_hint', 'click a card to edit it')}</span
            >
          </div>
        </div>
        ${
          this.layout === 'narrow'
            ? html`<button
                class="ib"
                title=${this._t('close', 'Close')}
                @click=${() => {
                  this._sheet = false;
                }}
              >
                <ha-icon icon="mdi:close"></ha-icon>
              </button>`
            : nothing
        }
      </div>
      <div class="p-bar">
        ${this._modeSwitch()}
        <div class="p-actions">
          <button
            class="ib"
            title=${this._t('page_left', 'Move page left')}
            ?disabled=${this._view === 0}
            @click=${() => this._movePage(-1)}
          >
            <ha-icon icon="mdi:arrow-left"></ha-icon>
          </button>
          <button
            class="ib"
            title=${this._t('page_right', 'Move page right')}
            ?disabled=${this._view >= views.length - 1}
            @click=${() => this._movePage(1)}
          >
            <ha-icon icon="mdi:arrow-right"></ha-icon>
          </button>
          <button
            class="ib"
            title=${this._t('duplicate', 'Duplicate')}
            @click=${this._duplicatePage}
          >
            <ha-icon icon="mdi:content-duplicate"></ha-icon>
          </button>
          <button
            class="ib danger"
            title=${this._t('delete_page', 'Remove this page')}
            ?disabled=${views.length < 2}
            @click=${this._deletePage}
          >
            <ha-icon icon="mdi:delete-outline"></ha-icon>
          </button>
        </div>
      </div>
      <div class="p-body">
        ${
          this._code
            ? this._renderCode()
            : hasForm
              ? html`
                  <ha-form
                    .hass=${this.hass}
                    .data=${view}
                    .schema=${this._viewSchema(view)}
                    .computeLabel=${this._viewLabel}
                    @value-changed=${(e: CustomEvent) => {
                      e.stopPropagation();
                      this._setView(e.detail.value);
                    }}
                  ></ha-form>
                  ${this._renderBackground(view)}
                  <div class="group-title">${this._t('layout', 'Layout')}</div>
                  ${view.strategy ? nothing : this._renderPageKinds(view)}
                `
              : html`<div class="p-note">
                  <ha-icon icon="mdi:information-outline"></ha-icon>
                  <div>${this._t('no_page_form', 'Switch to Code to edit this page.')}</div>
                </div>`
        }
      </div>
    `;
  }

  private _renderFly(fly: Fly, bare = false): TemplateResult {
    const close = html`<button
      class="ib"
      title=${this._t('close', 'Close')}
      @click=${() => {
        this._fly = null;
      }}
    >
      <ha-icon icon="mdi:close"></ha-icon>
    </button>`;

    if (fly === 'layers' && this._fsEdit() && this._fs) {
      const fs = this._fs;
      return html`
        ${bare ? nothing : html`<div class="fly-head"><span>${this._t('layers', 'Layers')}</span>${close}</div>`}
        <div class="fly-scroll">
          <div class="fly-note">
            ${this._t(
              'layers_fs_hint2',
              'Top of the list sits in front. Drag a row to reorder it, onto a group to join it, or onto a container to put it inside.'
            )}
          </div>
          ${
            fs.selection.length > 1 && !this._oneGroup(fs)
              ? html`<button
                  class="btn small layers-group"
                  ?disabled=${!fs.editing}
                  @click=${() => this._fsCmd({ type: 'group', grouped: true })}
                >
                  <ha-icon icon="mdi:group"></ha-icon>
                  ${this._t('group_sel', 'Group')} ${fs.selection.length}
                  ${this._t('cards_word', 'cards')}
                </button>`
              : nothing
          }
          ${
            fs.layers.length === 0
              ? html`<div class="empty">
                  <ha-icon icon="mdi:layers-outline"></ha-icon>
                  ${this._t('layers_empty', 'This page is empty. Add your first card.')}
                </div>`
              : this._renderFsTree(fs)
          }
        </div>
      `;
    }

    if (fly === 'layers') {
      const refs = this._refs();
      let lastSection: number | undefined = -1;
      return html`
        ${bare ? nothing : html`<div class="fly-head"><span>${this._t('layers', 'Layers')}</span>${close}</div>`}
        <div class="fly-scroll">
          ${
            refs.length === 0
              ? html`<div class="empty">
                  <ha-icon icon="mdi:layers-outline"></ha-icon>
                  ${this._t('layers_empty', 'This page is empty. Add your first card.')}
                  <div style="margin-top:12px">
                    <button
                      class="btn primary small"
                      @click=${() => {
                        this._fly = 'add';
                      }}
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>${this._t('add_card', 'Add a card')}
                    </button>
                  </div>
                </div>`
              : refs.map(ref => {
                  const sec = ref.section;
                  const head =
                    ref.depth === 0 && sec !== lastSection && sec !== undefined
                      ? html`<div
                          class="sec-label"
                          @contextmenu=${(e: MouseEvent) => this._openMenu(e, null, sec)}
                          @dragover=${(e: DragEvent) => {
                            if (this._rowDrag) e.preventDefault();
                          }}
                          @drop=${(e: DragEvent) => {
                            e.preventDefault();
                            const from = this._rowDrag;
                            this._rowDrag = null;
                            this._rowDrop = null;
                            if (from)
                              this._moveCardTo(
                                from,
                                ['views', this._view, 'sections', sec, 'cards'],
                                0
                              );
                          }}
                        >
                          ${this._sectionLabel(sec)}
                        </div>`
                      : nothing;
                  const key = pathKey(ref.path);
                  const movable = typeof ref.path[ref.path.length - 1] === 'number';
                  if (ref.depth === 0) lastSection = ref.section;
                  return html`${head}
                    <button
                      class="layer ${samePath(ref.path, this._sel) ? 'sel' : ''} ${
                        samePath(ref.path, this._hover) ? 'hover' : ''
                      } ${
                        this._rowDrop?.key === key
                          ? this._rowDrop.after
                            ? 'drop-after'
                            : 'drop-before'
                          : ''
                      }"
                      style="--depth:${ref.depth}"
                      draggable=${movable ? 'true' : 'false'}
                      @dragstart=${(e: DragEvent) => {
                        e.dataTransfer?.setData('text/plain', key);
                        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
                        this._rowDrag = ref.path;
                      }}
                      @dragover=${(e: DragEvent) => {
                        const from = this._rowDrag;
                        if (!from || !movable || `${key}/`.startsWith(`${pathKey(from)}/`)) return;
                        e.preventDefault();
                        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        const after = e.clientY > r.top + r.height / 2;
                        if (this._rowDrop?.key !== key || this._rowDrop.after !== after)
                          this._rowDrop = { key, after };
                      }}
                      @drop=${(e: DragEvent) => {
                        e.preventDefault();
                        this._dropRow(ref.path, !!this._rowDrop?.after);
                      }}
                      @dragend=${() => {
                        this._rowDrag = null;
                        this._rowDrop = null;
                      }}
                      @click=${() => this._select(ref.path)}
                      @contextmenu=${(e: MouseEvent) => {
                        this._select(ref.path);
                        this._openMenu(e, ref.path);
                      }}
                      @pointerenter=${() => {
                        this._hoverEl = null;
                        this._hover = ref.path;
                        this._placeRings();
                      }}
                      @pointerleave=${this._onCanvasLeave}
                    >
                      <ha-icon icon=${cardIcon(ref.config.type)}></ha-icon>
                      <span class="l-text">
                        <span class="l-name">${this._label(ref.config)}</span>
                        <span class="l-type">${cardTypeLabel(ref.config.type)}</span>
                      </span>
                    </button>`;
                })
          }
        </div>
      `;
    }

    if (fly === 'settings') return this._renderSettings(close);

    if (fly === 'add') {
      const q = this._addQuery.trim().toLowerCase();
      const types =
        this._addFilter === 'pro'
          ? []
          : ADD_TYPES.filter(t => !q || t.label.toLowerCase().includes(q) || t.type.includes(q));
      const hasUltra = !!customElements.get('ultra-card');
      const view = this._draft?.views?.[this._view] ?? {};
      const usesSections = view.type === 'sections' || Array.isArray(view.sections);
      const filter = this._addFilter;
      const sections = (hasUltra ? groupModulesForAdd(CORE_MANIFESTS, MODULE_CATEGORIES, q) : [])
        .map(sec => ({
          ...sec,
          free: filter === 'pro' ? [] : sec.free,
          pro: filter === 'free' ? [] : sec.pro,
        }))
        .filter(sec => sec.free.length + sec.pro.length > 0);
      const hasPro = this._hasPro();
      const custom = q && !types.length && !sections.length ? q : '';
      const moduleTile = (m: AddModuleItem): TemplateResult =>
        html`<button
          class="add-tile ${m.pro ? 'pro' : 'free'}"
          title=${
            m.pro && !hasPro
              ? this._t('add_pro_hint', 'Needs Ultra Card Pro to show on your dashboard')
              : m.title
          }
          @pointerdown=${(e: PointerEvent) =>
            this._onAddDown(e, m.title, () => this._moduleCardConfig(m.type))}
          @click=${() => this._addModule(m.type)}
        >
          <span class="add-tag ${m.pro ? 'pro' : 'free'}"
            >${
              m.pro
                ? html`${
                    hasPro ? nothing : html`<ha-icon icon="mdi:lock"></ha-icon>`
                  }${this._t('tag_pro', 'Pro')}`
                : this._t('tag_free', 'Free')
            }</span
          >
          <ha-icon icon=${m.icon}></ha-icon>${m.title}
        </button>`;
      return html`
        <div class="fly-head"><span>${this._t('add', 'Add')}</span>${close}</div>
        ${
          this._addToCard !== null
            ? html`<div class="add-target">
                <ha-icon icon="mdi:subdirectory-arrow-right"></ha-icon>
                <span>
                  ${this._t('adding_to', 'Your pick goes into')}
                  <b>${this._label(getAt(this._draft, [...this._cardsPath(), this._addToCard]))}</b>
                </span>
                <button
                  class="ib small"
                  title=${this._t('add_as_card', 'Add as its own card instead')}
                  @click=${() => (this._addToCard = null)}
                >
                  <ha-icon icon="mdi:close"></ha-icon>
                </button>
              </div>`
            : nothing
        }
        <label class="search">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <input
            type="search"
            .value=${this._addQuery}
            placeholder=${this._t('add_search', 'Search cards')}
            @input=${(e: Event) => {
              this._addQuery = (e.target as HTMLInputElement).value;
            }}
          />
        </label>
        ${
          hasUltra
            ? html`<div class="add-filter" role="tablist">
                ${(['all', 'free', 'pro'] as const).map(
                  f =>
                    html`<button
                      role="tab"
                      aria-selected=${filter === f}
                      class=${filter === f ? 'on' : ''}
                      @click=${() => (this._addFilter = f)}
                    >
                      ${this._t(`add_filter_${f}`, f === 'all' ? 'All' : f === 'free' ? 'Free' : 'Pro')}
                    </button>`
                )}
              </div>`
            : nothing
        }
        <div class="fly-scroll">
          <div class="add-grid">
            ${
              hasUltra && filter !== 'pro' && (!q || 'ultra card'.includes(q))
                ? html`<button
                    class="add-tile wide"
                    @pointerdown=${(e: PointerEvent) =>
                      this._onAddDown(e, 'Ultra Card', () =>
                        stubCardConfig(this.hass, 'custom:ultra-card')
                      )}
                    @click=${() => this._addCard('custom:ultra-card')}
                  >
                    <ha-icon icon="mdi:cards"></ha-icon>Ultra Card
                  </button>`
                : nothing
            }
          </div>
          ${sections.map(
            sec => html`
              <div class="add-title">
                <ha-icon icon=${sec.icon}></ha-icon>
                <span>Ultra Card · ${this._t(`cat_${sec.id}`, sec.label)}</span>
                <span class="add-count">${sec.free.length + sec.pro.length}</span>
              </div>
              <div class="add-grid">${[...sec.free, ...sec.pro].map(moduleTile)}</div>
            `
          )}
          ${
            types.length
              ? html`<div class="add-title">
                  <ha-icon icon="mdi:home-assistant"></ha-icon>
                  <span>${this._t('add_ha_cards', 'Home Assistant cards')}</span>
                  <span class="add-count">${types.length}</span>
                </div>`
              : nothing
          }
          <div class="add-grid">
            ${types.map(
              t =>
                html`<button
                  class="add-tile"
                  @pointerdown=${(e: PointerEvent) =>
                    this._onAddDown(e, t.label, () => stubCardConfig(this.hass, t.type))}
                  @click=${() => this._addCard(t.type)}
                >
                  <ha-icon icon=${t.icon}></ha-icon>${t.label}
                </button>`
            )}
            ${
              custom
                ? html`<button class="add-tile wide" @click=${() => this._addCard(custom)}>
                    <ha-icon icon="mdi:card-plus-outline"></ha-icon
                    >${this._t('add_by_type', 'Add card type')} "${custom}"
                  </button>`
                : nothing
            }
          </div>
          ${
            usesSections && !q
              ? html`<button class="btn block" @click=${this._addSection}>
                  <ha-icon icon="mdi:table-column-plus-after"></ha-icon
                  >${this._t('add_section', 'Add a section')}
                </button>`
              : nothing
          }
          <div class="empty" style="padding:12px 4px;text-align:left">
            ${
              this._sel
                ? this._t(
                    'add_hint_sel',
                    'Click to add right after the card you have selected, or drag a tile onto the page.'
                  )
                : this._t(
                    'add_hint',
                    'Click a tile to add it at the end of the page, or drag it to where you want it.'
                  )
            }
          </div>
        </div>
      `;
    }

    const fmt = (at: number): string => {
      try {
        return new Date(at).toLocaleString(this.hass?.locale?.language, {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
      } catch {
        return new Date(at).toLocaleString();
      }
    };
    return html`
      <div class="fly-head"><span>${this._t('history', 'History')}</span>${close}</div>
      <div class="fly-scroll">
        <div class="hist">
          <div>
            ${this._dirty ? this._t('draft', 'Draft') : this._t('live', 'Up to date')}
            <small>${this._history.steps} ${this._t('undo_steps', 'steps you can undo')}</small>
          </div>
          <button class="btn small" ?disabled=${!this._dirty} @click=${this._discardDraft}>
            ${this._t('discard', 'Discard')}
          </button>
        </div>
        <div class="sec-label">${this._t('restore_points', 'Before each publish')}</div>
        ${
          this._restorePoints.length === 0
            ? html`<div class="empty">
                <ha-icon icon="mdi:history"></ha-icon>
                ${this._t(
                  'restore_empty',
                  'Each time you publish, Studio keeps the version it replaced here so you can go back.'
                )}
              </div>`
            : this._restorePoints.map(
                p =>
                  html`<div class="hist">
                    <div>${fmt(p.at)}</div>
                    <button
                      class="btn small"
                      @click=${() => {
                        this._history.push(p.config);
                        this._applyHistory(p.config);
                        this._showToast({
                          icon: 'mdi:history',
                          text: this._t(
                            'restored',
                            'That version is now your draft. Publish to make it live.'
                          ),
                          action: this._t('undo', 'Undo'),
                          run: () => this._undo(),
                        });
                      }}
                    >
                      ${this._t('restore', 'Restore')}
                    </button>
                  </div>`
              )
        }
      </div>
    `;
  }
}

if (!customElements.get('uc-studio')) {
  customElements.define('uc-studio', UcStudio);
}

declare global {
  interface HTMLElementTagNameMap {
    'uc-studio': UcStudio;
  }
}
