/**
 * FreeSpace view implementation (lazy chunk).
 *
 * Receives pre-built hui-card / hui-badge elements from HA's hui-view and
 * lays them out on a scaled artboard with free drag / resize / rotate / layer.
 */

import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';
import {
  mdiAlignHorizontalCenter,
  mdiHandBackRightOutline,
  mdiGrid,
  mdiAlignHorizontalLeft,
  mdiAlignHorizontalRight,
  mdiAlignVerticalBottom,
  mdiAlignVerticalCenter,
  mdiAlignVerticalTop,
  mdiArrangeBringForward,
  mdiArrangeBringToFront,
  mdiArrangeSendBackward,
  mdiArrangeSendToBack,
  mdiArrowCollapseVertical,
  mdiArrowExpandHorizontal,
  mdiAspectRatio,
  mdiCellphone,
  mdiCellphoneScreenshot,
  mdiCheckboxMultipleMarkedOutline,
  mdiClose,
  mdiContentCopy,
  mdiContentCut,
  mdiContentDuplicate,
  mdiContentPaste,
  mdiDragVertical,
  mdiDelete,
  mdiDistributeHorizontalCenter,
  mdiDistributeVerticalCenter,
  mdiEyeOffOutline,
  mdiEyeOutline,
  mdiFormatHorizontalAlignCenter,
  mdiFormatHorizontalAlignLeft,
  mdiFormatHorizontalAlignRight,
  mdiGroup,
  mdiImageFilterCenterFocus,
  mdiKeyboardOutline,
  mdiLaptop,
  mdiLayersOutline,
  mdiLock,
  mdiLockOpenVariantOutline,
  mdiMagnet,
  mdiMagnifyMinusOutline,
  mdiMagnifyPlusOutline,
  mdiMonitor,
  mdiPencil,
  mdiPlus,
  mdiRedo,
  mdiRestore,
  mdiSelectionDrag,
  mdiTablet,
  mdiTabletDashboard,
  mdiUndo,
  mdiUngroup,
  mdiViewDashboardOutline,
  mdiViewDashboardVariantOutline,
} from '@mdi/js';
import { ucFreeSpaceSettingsService } from '../services/uc-freespace-settings-service';
import { ucSectionsLayoutService } from '../services/uc-sections-layout-service';
import { isConnectInstalled } from '../services/uc-connect-compatibility';
import { ucConfirmService } from '../services/uc-confirm-service';
import { localize } from '../localize/localize';
import {
  FREESPACE_IMPL_TAG,
  FREESPACE_ITEM_TAG,
  FREESPACE_LAYOUT_FLAGS,
  FREESPACE_PINS,
  type FreeSpaceAlign,
  type FreeSpaceBackgroundSize,
  type FreeSpaceCardLayout,
  type FreeSpaceLayoutFlag,
  type FreeSpacePin,
  type FreeSpaceViewOptions,
  type InteractionState,
  type ResizeHandle,
} from './types';
import {
  appendCards,
  canvasGuideStyle,
  normalizeCanvasLook,
  withGridSize,
  type FreeSpaceCanvasLook,
  type FreeSpaceGuideStyle,
  applyLayoutsToView,
  applyZOrder,
  assignDefaultLayouts,
  backgroundImageFor,
  cardLabel,
  clearBreakpointLayouts,
  computeArtboardHeight,
  copyDesktopLayoutsFitted,
  copyLayoutsFrom,
  countSectionCards,
  cssColor,
  fittedDesktopLayouts,
  effectiveCanvasWidth,
  expandToGroups,
  flattenSectionsToCards,
  groupMembers,
  isBreakpointCustom,
  isMediaSourceId,
  newGroupId,
  pasteCardConfigs,
  readFreeSpaceOptions,
  removeCards,
  setCardLayout,
  setFlag,
  setGroup,
  shouldStackPhone,
  type FreeSpaceClipboard,
  type ZOrderAction,
} from './uc-freespace-config';
import {
  BREAKPOINT_SPECS,
  FREESPACE_BREAKPOINTS,
  resolveBreakpoint,
  type FreeSpaceBreakpoint,
} from './uc-freespace-breakpoints';
import {
  alignGroup,
  alignGroupToArtboard,
  alignInArtboard,
  alignmentGuides,
  cardsInRect,
  clampLayout,
  contentBottom,
  distributeGroup,
  fitLayoutsToWidth,
  fitToScreenScale,
  layerOrder,
  neighbourGaps,
  reorderZ,
  resolvePinnedLayout,
  resolvePinnedLayouts,
  snapLayout,
  snapToEqualGaps,
  snapToGuides,
  snapResizeToGuides,
  stackOrder,
  visibleLayouts,
  withPin,
  type SpacingGap,
} from './uc-freespace-geometry';
import { FreeSpaceInteractionEngine } from './uc-freespace-interaction';
import { FreeSpaceHistory } from './uc-freespace-history';
import { buildStarter, STARTER_IDS, type StarterId } from './uc-freespace-starters';
import './uc-freespace-item';

const SNAP_STORAGE_KEY = 'ultra-card:freespace:snap';

function readSnapPreference(): boolean {
  try {
    return window.localStorage?.getItem(SNAP_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function writeSnapPreference(on: boolean): void {
  try {
    window.localStorage?.setItem(SNAP_STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // Private mode or blocked storage: the toggle still works for this session.
  }
}

const SMART_GUIDES_KEY = 'ultra-card:freespace:smart-guides';

function readSmartGuides(): boolean {
  try {
    return window.localStorage?.getItem(SMART_GUIDES_KEY) !== 'off';
  } catch {
    return true;
  }
}

const LAYERS_STORAGE_KEY = 'ultra-card:freespace:layers';
const CANVAS_LOOK_KEY = 'ultra-card:freespace:canvas-look';

function readCanvasLook(): FreeSpaceCanvasLook {
  try {
    return normalizeCanvasLook(JSON.parse(window.localStorage?.getItem(CANVAS_LOOK_KEY) || 'null'));
  } catch {
    return normalizeCanvasLook(null);
  }
}

function writeCanvasLook(look: FreeSpaceCanvasLook): void {
  try {
    window.localStorage?.setItem(CANVAS_LOOK_KEY, JSON.stringify(look));
  } catch {
    // Blocked storage: the look still applies for this session.
  }
}
const CLIPBOARD_STORAGE_KEY = 'ultra-card:freespace:clipboard';

function readFlag(key: string): boolean {
  try {
    return window.localStorage?.getItem(key) === 'on';
  } catch {
    return false;
  }
}

function writeFlag(key: string, on: boolean): void {
  try {
    window.localStorage?.setItem(key, on ? 'on' : 'off');
  } catch {
    // Blocked storage: the setting still applies for this session.
  }
}

/**
 * FreeSpace clipboard, shared by every FreeSpace view in this browser (kept in
 * localStorage so cards can be pasted into another view or dashboard).
 */
let clipboardCache: FreeSpaceClipboard | null | undefined;

function readClipboard(): FreeSpaceClipboard | null {
  if (clipboardCache !== undefined) return clipboardCache;
  let clip: FreeSpaceClipboard | null = null;
  try {
    const raw = window.localStorage?.getItem(CLIPBOARD_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && Array.isArray(parsed.cards) && parsed.cards.length) clip = parsed;
  } catch {
    // Unreadable clipboard: treat as empty.
  }
  clipboardCache = clip;
  return clip;
}

if (typeof window !== 'undefined') {
  // Another tab copied cards: read the clipboard again next time.
  window.addEventListener('storage', ev => {
    if (ev.key === CLIPBOARD_STORAGE_KEY) clipboardCache = undefined;
  });
}

function writeClipboard(clip: FreeSpaceClipboard): void {
  clipboardCache = clip;
  try {
    window.localStorage?.setItem(CLIPBOARD_STORAGE_KEY, JSON.stringify(clip));
  } catch {
    // Too big or blocked: the clipboard still works until the page reloads.
  }
}

/** One place for FreeSpace's console warnings (failed saves and lookups). */
function fsWarn(...args: unknown[]): void {
  // eslint-disable-next-line no-console
  console.warn(...args);
}

/** Zoom steps go up or down by this factor. */
const ZOOM_STEP = 1.25;
const ZOOM_MIN = 0.1;
const ZOOM_MAX = 4;

/** Scroll whatever holds the view (the page, or a scrolling ancestor) by dy. */
function panVertically(from: Element, dy: number): void {
  let node: Node | null = from;
  for (let i = 0; node && i < 60; i++) {
    if (node instanceof HTMLElement && node !== document.body && node !== document.documentElement) {
      const oy = getComputedStyle(node).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight + 1) {
        node.scrollTop += dy;
        return;
      }
    }
    const parent: Node | null = node.parentNode;
    node = parent instanceof ShadowRoot ? parent.host : parent;
  }
  (document.scrollingElement ?? document.documentElement).scrollTop += dy;
}

const BG_SIZE: Record<FreeSpaceBackgroundSize, { size: string; repeat: string }> = {
  fit_width: { size: '100% auto', repeat: 'no-repeat' },
  cover: { size: 'cover', repeat: 'no-repeat' },
  contain: { size: 'contain', repeat: 'no-repeat' },
  stretch: { size: '100% 100%', repeat: 'no-repeat' },
  repeat: { size: 'auto', repeat: 'repeat' },
  original: { size: 'auto', repeat: 'no-repeat' },
};

const STARTER_ICONS: Record<StarterId, string> = {
  wall: mdiTabletDashboard,
  phone: mdiCellphoneScreenshot,
  desktop: mdiViewDashboardVariantOutline,
};

const BP_ICONS: Record<FreeSpaceBreakpoint, string> = {
  desktop: mdiMonitor,
  laptop: mdiLaptop,
  tablet: mdiTablet,
  phone: mdiCellphone,
};

@customElement(FREESPACE_IMPL_TAG)
export class UltraFreeSpaceViewImpl extends LitElement {
  @property({ attribute: false }) public hass: any;
  @property({ attribute: false }) public lovelace: any;
  @property({ type: Number }) public index = 0;
  @property({ type: Boolean }) public narrow = false;
  @property({ type: Boolean }) public isStrategy = false;
  @property({ attribute: false }) public cards: HTMLElement[] = [];
  @property({ attribute: false }) public badges: HTMLElement[] = [];
  @property({ attribute: false }) public sections: HTMLElement[] = [];

  @state() private _config: any;
  @state() private _options: FreeSpaceViewOptions = readFreeSpaceOptions(undefined);
  /** On-screen layouts: pins already applied for the current artboard width. */
  @state() private _layouts: FreeSpaceCardLayout[] = [];
  /** What multi-select Align lines cards up against (toolbar toggle, this session only). */
  @state() private _alignTarget: 'selection' | 'canvas' = 'selection';
  /** Snap to the view's grid while dragging (toolbar toggle, remembered in this browser). */
  @state() private _snapOn = readSnapPreference();
  /** Lines that show when a card lines up with another card or the canvas. */
  @state() private _smartGuides = readSmartGuides();
  /** Spacing to the nearest cards while dragging or resizing one card. */
  @state() private _gaps: SpacingGap[] = [];
  /** Bumped when undo/redo availability changes so the toolbar re-renders. */
  @state() private _historyTick = 0;
  @state() private _scale = 1;
  /** Edit-mode zoom on top of the fitted scale (1 = fit, this session only). */
  @state() private _zoom = 1;
  /** Scale before zoom, so zoom steps can be measured in real size. */
  private _baseScale = 1;
  /** "Select several": taps add cards to the selection (for touch screens). */
  @state() private _multiMode = false;
  /** Hand tool: drag anywhere to move around the canvas (toolbar toggle). */
  @state() private _handMode = false;
  /** Space held down: the hand tool for as long as it is held. */
  @state() private _spaceHeld = false;
  private _pan: { id: number; x: number; y: number; moved: boolean } | null = null;
  private _headerObserver: ResizeObserver | null = null;
  private _observedHeader: Element | null = null;
  /** Layers panel open (remembered in this browser). */
  @state() private _layersOpen = readFlag(LAYERS_STORAGE_KEY);
  /** Card being dragged in the Layers list, and where it would drop. */
  @state() private _layerDrag: {
    card: number;
    pointerId: number;
    startY: number;
    rowH: number;
    from: number;
    over: number;
  } | null = null;
  /** Keyboard shortcuts sheet open. */
  @state() private _shortcutsOpen = false;
  /** "Copy layout from" choices shown in the toolbar. */
  @state() private _copyFromOpen = false;
  /** Editor canvas look: guides, dot size, wallpaper (this browser). */
  @state() private _canvasLook: FreeSpaceCanvasLook = readCanvasLook();
  @state() private _canvasOpen = false;
  /** Artboard top inside the host, so guides line up with the snap grid. */
  @state() private _guideOriginY = 0;
  /** Bumped when the FreeSpace clipboard changes (Paste button). */
  @state() private _clipTick = 0;
  /** Gap lengths an equal-spacing snap matched while dragging (highlighted). */
  @state() private _equalGaps: { x?: number; y?: number } = {};
  /** Media-source background images resolved to URLs. */
  private _mediaUrls: Map<string, string> = new Map();
  private _mediaPending: Set<string> = new Set();
  /** Painted artboard width in design px (may fill the viewport like Sections). */
  @state() private _artboardWidth = 1200;
  @state() private _artboardHeight = 800;
  @state() private _artboardOffsetX = 0;
  /** Edit preview of a narrower breakpoint (Phone/Tablet) on a wider screen. */
  @state() private _devicePreview = false;
  /** Artboard is narrower than the viewport (full width off) — show width bounds. */
  @state() private _showWidthBounds = false;
  /** Laptop/Tablet on "Use Desktop": the Desktop layout shrunk and centred to fit. */
  @state() private _following = false;
  /** Device / canvas frame the dashed width bounds are drawn at (viewport px). */
  @state() private _frameLeft = 0;
  @state() private _frameWidth = 0;
  /** Selected card indices; the last one is the primary (last clicked). */
  @state() private _selection: number[] = [];
  /** Marquee rectangle in artboard units while drag-selecting empty space. */
  @state() private _marquee: { left: number; top: number; right: number; bottom: number } | null =
    null;
  private get _selected(): number | null {
    return this._selection.length ? this._selection[this._selection.length - 1]! : null;
  }
  private set _selected(index: number | null) {
    this._selection = index === null ? [] : [index];
  }
  /** Layouts of the other selected cards at drag start (group move). */
  private _groupOrigins: Map<number, FreeSpaceCardLayout> | null = null;
  private _marqueeStart: {
    x: number;
    y: number;
    additive: boolean;
    /** A modifier key was held (a plain click or tap clears the selection). */
    keys: boolean;
    base: number[];
    pointerId: number;
    moved: boolean;
    clientX: number;
    clientY: number;
  } | null = null;
  @state() private _guides: { vertical: number[]; horizontal: number[] } = {
    vertical: [],
    horizontal: [],
  };
  @state() private _discoverable = false;
  @state() private _connectInstalled = false;
  /** Live breakpoint from container width (used outside edit mode). */
  @state() private _liveBreakpoint: FreeSpaceBreakpoint = 'desktop';
  /** Breakpoint currently being edited (edit mode toolbar). */
  @state() private _editBreakpoint: FreeSpaceBreakpoint = 'desktop';
  @state() private _containerWidth = 1200;

  private _engine: FreeSpaceInteractionEngine;
  /** Undo / redo of this view's config for the current edit session. */
  private _history = new FreeSpaceHistory<unknown>();
  /** This view's config as last seen (to record what each change replaced). */
  private _lastView: unknown = undefined;
  /** View config an undo/redo just saved (not recorded as a new change). */
  private _restoringView: unknown = undefined;
  /** Measured heights of auto-height cards, by card index. */
  private _measuredH: Map<number, number> = new Map();
  private _resizeObserver: ResizeObserver | null = null;
  /**
   * Optimistic layouts keyed by `${breakpoint}:${cardIndex}`, held only until
   * their save lands. Keys are index-based, so they are dropped whenever the
   * card count changes.
   */
  private _optimistic: Map<string, FreeSpaceCardLayout> = new Map();
  private _optimisticCardCount = -1;
  private _saving = false;
  private _pendingSave: {
    cardIndex: number;
    layout: FreeSpaceCardLayout;
    breakpoint: FreeSpaceBreakpoint;
  } | null = null;
  private _savingAll = false;
  private _pendingAll: { layouts: FreeSpaceCardLayout[]; bp: FreeSpaceBreakpoint } | null = null;
  /** Cached fill height in CSS px — must not track our own expanding content. */
  private _fillHeightPx = 0;
  /** Stored layouts (before pins are applied). */
  private _rawLayouts: FreeSpaceCardLayout[] = [];
  /** Artboard width `_layouts` were resolved for; -1 forces a re-resolve, 0 = stacked. */
  private _pinWidth = -1;
  private _unsubSectionsWidth: (() => void) | null = null;
  private _onWindowResize = (): void => {
    this._measureHeader();
    this._fillHeightPx = 0;
    this._updateScale();
  };

  constructor() {
    super();
    this._engine = new FreeSpaceInteractionEngine({
      onMove: state => this._onInteractionMove(state),
      onEnd: (state, cancelled) => this._onInteractionEnd(state, cancelled),
      onClick: (index, additive) => {
        if (!additive) {
          this._selection = groupMembers(this._layouts, index);
          return;
        }
        this._selection = this._selection.includes(index)
          ? this._selection.filter(i => i !== index)
          : [...this._selection, index];
      },
      onDoubleClick: index => this._editCard(index),
    });
  }

  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      position: relative;
      flex: 1 1 auto;
      min-height: 100%;
      height: 100%;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
    }
    /* Hub → Home → Full width: FreeSpace uses the whole content column. */
    :host([data-uc-full-width]) {
      width: 100%;
      max-width: none;
      margin-inline: 0;
    }
    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      justify-content: center;
      padding: 12px 16px 0;
      position: relative;
      z-index: 2;
    }
    .viewport {
      position: relative;
      width: 100%;
      flex: 1 1 auto;
      min-height: 0;
      /* Fixed to the *scaled* artboard size so the unscaled child cannot
         expand the page (transform: scale does not affect layout). */
      overflow: hidden;
      background: transparent;
      z-index: 1;
    }
    /* Full-bleed edit grid: covers the entire FreeSpace host (behind cards),
       not only the artboard / empty gaps. */
    .grid-layer {
      display: none;
      position: absolute;
      inset: 0;
      z-index: 0;
      pointer-events: none;
      /* Guides and wallpaper fade come from canvasGuideStyle() (inline). */
      background-repeat: repeat;
    }
    .canvas-panel {
      position: absolute;
      top: 100%;
      left: 16px;
      margin-top: 8px;
      width: min(300px, calc(100vw - 32px));
      box-sizing: border-box;
      padding: 12px;
      display: grid;
      gap: 12px;
      border-radius: 12px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
      box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0, 0, 0, 0.25));
      color: var(--primary-text-color);
      font-size: 13px;
      z-index: 7;
    }
    .canvas-panel .cp-row {
      display: grid;
      gap: 6px;
    }
    .canvas-panel .cp-label {
      display: flex;
      justify-content: space-between;
      font-weight: 500;
    }
    .canvas-panel .cp-label span:last-child {
      color: var(--secondary-text-color);
      font-variant-numeric: tabular-nums;
    }
    .canvas-panel .cp-seg {
      display: flex;
      gap: 4px;
    }
    .canvas-panel .cp-seg button {
      flex: 1;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid var(--divider-color);
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .canvas-panel .cp-seg button.active {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.18);
      border-color: var(--primary-color);
      color: var(--primary-color);
    }
    .canvas-panel input[type='range'] {
      width: 100%;
      accent-color: var(--primary-color);
    }
    .canvas-panel .cp-help {
      color: var(--secondary-text-color);
      font-size: 12px;
    }
    :host([edit]) .grid-layer {
      display: block;
    }
    .artboard {
      position: absolute;
      top: 0;
      left: 0;
      transform-origin: top left;
      box-sizing: border-box;
      background: transparent;
    }
    /* Outline only — keep the grid layer visible through the frame. */
    .artboard.device-preview {
      box-shadow: 0 0 0 1px var(--divider-color, rgba(127, 127, 127, 0.45));
    }
    /* Full-width off (edit only): left/right edges mark the design canvas. */
    :host([edit]) .artboard.width-bounds {
      box-shadow:
        inset 1px 0 0 var(--primary-color, #03a9f4),
        inset -1px 0 0 var(--primary-color, #03a9f4);
      /* Keep cards that sit past the lines visible & draggable. */
      overflow: visible;
    }
    .width-bound {
      display: none;
      position: absolute;
      top: 0;
      bottom: 0;
      width: 0;
      pointer-events: none;
      z-index: 3;
      border-left: 1px dashed rgba(var(--rgb-primary-color, 3, 169, 244), 0.85);
    }
    :host([edit]) .width-bound.visible {
      display: block;
    }
    /* "Use Desktop" preview in edit mode: look, don't operate the cards. */
    :host([edit]) .artboard.following uc-freespace-item {
      pointer-events: none;
    }
    .artboard.stacked {
      position: relative;
      transform: none !important;
      width: 100% !important;
      height: auto !important;
      min-height: 100%;
      padding: 12px 16px 80px;
      box-sizing: border-box;
      background: none;
    }
    .guides {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 9999;
    }
    .guide-v,
    .guide-h {
      position: absolute;
      background: var(--uc-fs-guide-color, #ff3df2);
      opacity: 0.95;
      box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.5);
    }
    .guide-v {
      top: 0;
      bottom: 0;
      width: 1px;
    }
    .guide-h {
      left: 0;
      right: 0;
      height: 1px;
    }
    .banner {
      margin: 12px 16px 0;
      padding: 12px 16px;
      border-radius: 12px;
      border: 1px solid rgba(var(--rgb-primary-color, 3, 169, 244), 0.3);
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.08);
      color: var(--primary-text-color);
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 14px;
      position: relative;
      z-index: 2;
    }
    .banner button {
      margin-left: auto;
      border: 1px solid var(--primary-color);
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      border-radius: 8px;
      padding: 6px 12px;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    .hint {
      margin: 8px 16px;
      color: var(--secondary-text-color);
      font-size: 13px;
      position: relative;
      z-index: 2;
    }
    .hint a {
      color: var(--primary-color);
      font-weight: 600;
      margin-left: 4px;
    }
    .fab {
      position: fixed;
      right: calc(16px + env(safe-area-inset-right));
      bottom: calc(16px + env(safe-area-inset-bottom));
      z-index: 10;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      border: none;
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .fab svg {
      width: 24px;
      height: 24px;
      fill: currentColor;
    }
    .fab:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 3px;
    }
    .empty {
      padding: 48px 24px;
      text-align: center;
      color: var(--secondary-text-color);
    }
    .toolbar {
      position: relative;
      container-type: inline-size;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
      margin: 8px 16px 0;
      padding: 4px 6px;
      border-radius: 12px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
      box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0, 0, 0, 0.25));
    }
    .tb-group {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }
    .tb-group.muted {
      opacity: 0.55;
    }
    .tb-group[hidden] {
      display: none;
    }
    .tb-sep {
      width: 1px;
      height: 22px;
      margin: 0 4px;
      background: var(--divider-color);
    }
    .tb-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 32px;
      min-width: 32px;
      padding: 0 8px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: var(--primary-text-color);
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      box-sizing: border-box;
    }
    .tb-btn:hover {
      background: rgba(127, 127, 127, 0.14);
    }
    .tb-btn.active {
      color: var(--primary-color);
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.14);
    }
    .tb-btn.danger {
      color: var(--error-color, #db4437);
    }
    .tb-btn:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 1px;
    }
    .tb-btn svg {
      width: 18px;
      height: 18px;
      fill: currentColor;
      flex-shrink: 0;
    }
    .tb-field {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      height: 32px;
      padding: 0 6px;
      border-radius: 8px;
      background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
      color: var(--secondary-text-color);
      font-size: 11px;
      font-weight: 600;
      box-sizing: border-box;
    }
    .tb-field:focus-within {
      outline: 2px solid var(--primary-color);
    }
    .tb-field input {
      width: 48px;
      border: none;
      outline: none;
      background: transparent;
      color: var(--primary-text-color);
      font: inherit;
      font-size: 12px;
      font-variant-numeric: tabular-nums;
      -moz-appearance: textfield;
    }
    .tb-field input:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    .tb-field input::-webkit-outer-spin-button,
    .tb-field input::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    .tb-segment {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: 10px;
      background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
    }
    .tb-count {
      padding: 0 6px;
      font-size: 12px;
      font-weight: 600;
      color: var(--primary-color);
      white-space: nowrap;
    }
    .marquee {
      position: absolute;
      border: 1px solid var(--primary-color);
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
      pointer-events: none;
      z-index: 9997;
    }
    .tb-meta {
      margin-left: auto;
      padding: 0 6px;
      font-size: 12px;
      color: var(--secondary-text-color);
      white-space: nowrap;
    }
    @container (max-width: 1100px) {
      .tb-btn .tb-label {
        display: none;
      }
    }
    .pin-line {
      position: absolute;
      height: 0;
      border-top: 1px dashed var(--primary-color);
      pointer-events: none;
      z-index: 9998;
    }
    .pin-line.vertical {
      width: 0;
      height: auto;
      border-top: none;
      border-left: 1px dashed var(--primary-color);
    }
    .tb-btn:disabled {
      opacity: 0.4;
      cursor: default;
      background: transparent;
    }
    .tb-field input:disabled {
      color: var(--secondary-text-color);
    }
    /* Canvas background: behind every card, moves and scales with them. */
    .canvas-bg,
    .canvas-bg-img {
      position: absolute;
      top: 0;
      left: 0;
      height: 100%;
      pointer-events: none;
      z-index: -100000;
    }
    .gap-line {
      position: absolute;
      pointer-events: none;
      z-index: 9998;
      border-color: var(--accent-color, #ff9800);
      border-style: solid;
      border-width: 0;
    }
    .gap-line.x {
      height: 0;
      border-top-width: 1px;
    }
    .gap-line.y {
      width: 0;
      border-left-width: 1px;
    }
    .gap-label {
      position: absolute;
      transform: translate(-50%, -50%);
      padding: 1px 4px;
      border-radius: 4px;
      background: var(--accent-color, #ff9800);
      color: #000;
      font-weight: 600;
      line-height: 1.3;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .starters {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 12px;
      margin-top: 16px;
    }
    .starter {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      width: 160px;
      padding: 16px 12px;
      border-radius: 12px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
      color: var(--primary-text-color);
      font: inherit;
      cursor: pointer;
    }
    .starter:hover,
    .starter:focus-visible {
      border-color: var(--primary-color);
      outline: none;
    }
    .starter svg {
      width: 32px;
      height: 32px;
      fill: var(--primary-color);
    }
    .starter strong {
      font-size: 14px;
    }
    .starter span {
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    :host(:focus) {
      outline: none;
    }
    /* Select several on touch: drag on empty space draws a selection box. */
    :host([multi-select]) .artboard {
      touch-action: none;
    }
    .gap-line.equal {
      border-color: var(--primary-color);
    }
    .gap-label.equal {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .tb-zoom {
      min-width: 48px;
      font-variant-numeric: tabular-nums;
    }
    .layers {
      position: absolute;
      top: 100%;
      right: 16px;
      margin-top: 8px;
      width: min(300px, calc(100vw - 32px));
      max-height: min(60vh, 520px);
      overflow: auto;
      border-radius: 12px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
      box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0, 0, 0, 0.25));
      color: var(--primary-text-color);
      font-size: 13px;
      z-index: 7;
    }
    .layers-head {
      position: sticky;
      top: 0;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 8px 8px 12px;
      font-weight: 600;
      background: inherit;
      border-bottom: 1px solid var(--divider-color);
      z-index: 1;
    }
    .layers-head span {
      flex: 1;
    }
    .layers ol {
      list-style: none;
      margin: 0;
      padding: 4px;
    }
    .layer {
      display: flex;
      align-items: center;
      gap: 4px;
      min-height: 40px;
      padding: 0 4px;
      border-radius: 8px;
      cursor: pointer;
      user-select: none;
    }
    .layer:hover {
      background: rgba(127, 127, 127, 0.1);
    }
    .layer.selected {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.16);
    }
    .layer.dragging {
      opacity: 0.6;
      outline: 1px dashed var(--primary-color);
    }
    .layer.faded .layer-text {
      opacity: 0.55;
    }
    .layer-grip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 32px;
      color: var(--secondary-text-color);
      cursor: grab;
      touch-action: none;
    }
    .layer-grip svg,
    .layer-btn svg {
      width: 18px;
      height: 18px;
      fill: currentColor;
    }
    .layer-text {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      line-height: 1.25;
    }
    .layer-name,
    .layer-type {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .layer-type {
      font-size: 11px;
      color: var(--secondary-text-color);
    }
    .layer-tag {
      color: var(--warning-color, #ffa600);
    }
    .layer-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: var(--secondary-text-color);
      cursor: pointer;
    }
    .layer-btn:hover {
      background: rgba(127, 127, 127, 0.14);
    }
    .layer-btn.on {
      color: var(--primary-color);
    }
    .layer-btn:disabled {
      opacity: 0.4;
      cursor: default;
    }
    .layer-btn:focus-visible,
    .layer-grip:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .shortcuts-backdrop {
      position: fixed;
      inset: 0;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(0, 0, 0, 0.45);
    }
    .shortcuts {
      width: min(560px, 100%);
      max-height: 85vh;
      overflow: auto;
      border-radius: 16px;
      background: var(--card-background-color, var(--ha-card-background, #1c1c1c));
      color: var(--primary-text-color);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
    }
    .shortcuts-head {
      display: flex;
      align-items: center;
      padding: 12px 12px 12px 20px;
      font-size: 18px;
      font-weight: 600;
      border-bottom: 1px solid var(--divider-color);
    }
    .shortcuts-head span {
      flex: 1;
    }
    .shortcuts dl {
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: 8px 16px;
      margin: 0;
      padding: 16px 20px 20px;
      font-size: 14px;
    }
    .shortcuts dt {
      white-space: nowrap;
    }
    .shortcuts dd {
      margin: 0;
      color: var(--secondary-text-color);
    }
    .shortcuts kbd {
      display: inline-block;
      min-width: 18px;
      padding: 1px 6px;
      border-radius: 6px;
      border: 1px solid var(--divider-color);
      background: var(--secondary-background-color, rgba(127, 127, 127, 0.12));
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      text-align: center;
    }
    .tb-wrap.hosted {
      height: 0;
    }
    .tb-wrap.hosted .canvas-panel {
      top: 8px;
      left: auto;
      right: 16px;
      margin-top: 0;
    }
    .tb-wrap {
      position: sticky;
      /* Below Home Assistant's fixed header and view tabs (measured in JS). */
      top: var(--uc-fs-sticky-top, 0px);
      z-index: 3;
    }
    :host([hand]) .viewport {
      cursor: grab;
      touch-action: none;
    }
    :host([hand]) .viewport * {
      cursor: inherit !important;
    }
    :host([panning]) .viewport {
      cursor: grabbing;
    }
    :host([panning]) {
      user-select: none;
    }
  `;

  setConfig(config: unknown): void {
    this._config = config;
    this._options = readFreeSpaceOptions(config);
    this._rebuildLayouts();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._engine.attachWindowListeners();
    this._unsubSectionsWidth = ucSectionsLayoutService.subscribe(() => {
      this._applyFullWidthAttr();
      this._fillHeightPx = 0;
      this._updateScale();
    });
    this._refreshGating();
    this._applyFullWidthAttr();
    window.addEventListener('resize', this._onWindowResize);
    this.addEventListener('pointermove', this._onPointerMove);
    this.addEventListener('pointerup', this._onPointerUp);
    this.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('uc-studio-command', this._onStudioCommand as EventListener);
    this.addEventListener('fs-interaction-start', this._onFsStart as EventListener);
    this.addEventListener('fs-select-card', this._onFsSelect as EventListener);
    this.addEventListener('fs-edit-card', this._onFsEdit as EventListener);
    this.addEventListener('fs-duplicate-card', this._onFsDuplicate as EventListener);
    this.addEventListener('fs-copy-card', this._onFsCopy as EventListener);
    this.addEventListener('fs-cut-card', this._onFsCut as EventListener);
    this.addEventListener('fs-delete-card', this._onFsDelete as EventListener);
    this.addEventListener('fs-z-order', this._onFsZOrder as EventListener);
    this.addEventListener('fs-reset-rotation', this._onFsResetRotation as EventListener);
    this.addEventListener('fs-set-pin', this._onFsSetPin as EventListener);
    this.addEventListener('fs-toggle-flag', this._onFsToggleFlag as EventListener);
    this.addEventListener('fs-measured', this._onFsMeasured as EventListener);
    this.addEventListener('keydown', this._onKeyDown);
    this.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onWindowBlur);
    requestAnimationFrame(() => this._measureHeader());
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._engine.detachWindowListeners();
    window.removeEventListener('pointermove', this._onMarqueeMove);
    window.removeEventListener('pointerup', this._onMarqueeUp);
    window.removeEventListener('pointercancel', this._onMarqueeUp);
    this._marqueeStart = null;
    this._unsubSectionsWidth?.();
    this._unsubSectionsWidth = null;
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    window.removeEventListener('resize', this._onWindowResize);
    this.removeEventListener('pointermove', this._onPointerMove);
    this.removeEventListener('pointerup', this._onPointerUp);
    this.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('uc-studio-command', this._onStudioCommand as EventListener);
    this.removeEventListener('fs-interaction-start', this._onFsStart as EventListener);
    this.removeEventListener('fs-select-card', this._onFsSelect as EventListener);
    this.removeEventListener('fs-edit-card', this._onFsEdit as EventListener);
    this.removeEventListener('fs-duplicate-card', this._onFsDuplicate as EventListener);
    this.removeEventListener('fs-copy-card', this._onFsCopy as EventListener);
    this.removeEventListener('fs-cut-card', this._onFsCut as EventListener);
    this.removeEventListener('fs-delete-card', this._onFsDelete as EventListener);
    this.removeEventListener('fs-z-order', this._onFsZOrder as EventListener);
    this.removeEventListener('fs-reset-rotation', this._onFsResetRotation as EventListener);
    this.removeEventListener('fs-set-pin', this._onFsSetPin as EventListener);
    this.removeEventListener('fs-toggle-flag', this._onFsToggleFlag as EventListener);
    this.removeEventListener('fs-measured', this._onFsMeasured as EventListener);
    this.removeEventListener('keydown', this._onKeyDown);
    this.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onWindowBlur);
    this._headerObserver?.disconnect();
    this._headerObserver = null;
    this._observedHeader = null;
    this._endPan();
  }

  protected override firstUpdated(): void {
    const viewport = this.renderRoot.querySelector('.viewport') as HTMLElement | null;
    if (viewport && typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this._updateScale());
      this._resizeObserver.observe(viewport);
    }
    this._updateScale();
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('index')) {
      this._history.clear();
      this._lastView = undefined;
      this._historyTick++;
    }
    if (changed.has('cards') || changed.has('_config')) {
      this._rebuildLayouts();
    }
    if (changed.has('hass')) {
      this._refreshGating();
    }
    if (changed.has('lovelace')) {
      const editing = !!this.lovelace?.editMode;
      const toggled = editing !== this.hasAttribute('edit');
      this.toggleAttribute('edit', editing);
      // The header grows when the dashboard enters edit mode.
      if (toggled) requestAnimationFrame(() => this._measureHeader());
      // Focusable while editing, so keyboard shortcuts work after a click on the canvas.
      if (editing) this.setAttribute('tabindex', '-1');
      else this.removeAttribute('tabindex');
      if (!editing) {
        this._selected = null;
        this._guides = { vertical: [], horizontal: [] };
        this._setMultiMode(false);
        this._setHandMode(false);
        this._spaceHeld = false;
        this._shortcutsOpen = false;
        this._copyFromOpen = false;
        this._canvasOpen = false;
        this._zoom = 1;
      }
      // Edit mode shows the toolbar's breakpoint, live shows the screen's.
      if (toggled) this._rebuildLayouts();
      this._trackHistory(editing);
    }
  }

  /** Record what each config change of this view replaced, for undo. */
  private _trackHistory(editing: boolean): void {
    const view = this.lovelace?.config?.views?.[this.index];
    if (!editing) {
      if (this._history.canUndo || this._history.canRedo) {
        this._history.clear();
        this._historyTick++;
      }
      this._restoringView = undefined;
      this._lastView = view;
      return;
    }
    if (this._lastView !== undefined && view !== undefined && view !== this._lastView) {
      // Home Assistant may hand back a copy of what undo saved, so compare contents too.
      if (
        this._restoringView !== undefined &&
        (view === this._restoringView || JSON.stringify(view) === JSON.stringify(this._restoringView))
      ) {
        this._restoringView = undefined;
      } else {
        this._history.record(this._lastView);
        this._historyTick++;
      }
    }
    this._lastView = view;
  }

  private _busy(): boolean {
    return this._saving || this._savingAll || !!this._engine.state;
  }

  private async _undoRedo(direction: 'undo' | 'redo'): Promise<void> {
    if (!this.lovelace?.saveConfig || this._busy()) return;
    const current = this.lovelace.config?.views?.[this.index];
    if (current === undefined) return;
    const target =
      direction === 'undo' ? this._history.undo(current) : this._history.redo(current);
    this._historyTick++;
    if (target === undefined) return;
    const views = [...this.lovelace.config.views];
    views[this.index] = target;
    this._restoringView = target;
    this._selection = [];
    this._optimistic.clear();
    try {
      await this.lovelace.saveConfig({ ...this.lovelace.config, views });
    } catch (err) {
      this._restoringView = undefined;
      throw err;
    } finally {
      this._rebuildLayouts();
    }
  }

  protected override updated(changed: PropertyValues): void {
    if (this._hosted()) this._announceToStudio();
    const hand = this._handActive();
    if (hand !== this.hasAttribute('hand')) {
      this.toggleAttribute('hand', hand);
      if (!hand) this._endPan();
    }
    if (
      changed.has('_options') ||
      changed.has('_layouts') ||
      changed.has('_editBreakpoint') ||
      changed.has('_zoom')
    ) {
      this._updateScale();
    }
  }

  private _lang(): string {
    return this.hass?.locale?.language ?? 'en';
  }

  private _t(key: string, fallback: string): string {
    return localize(`freespace.${key}`, this._lang(), fallback);
  }

  private _refreshGating(): void {
    this._connectInstalled = isConnectInstalled(this.hass);
    this._discoverable = ucFreeSpaceSettingsService.isDiscoverable(this.hass);
  }

  /** Honor Hub → Themes → Sections/FreeSpace view width (full width). */
  private _applyFullWidthAttr(): void {
    const mode = ucSectionsLayoutService.get().mode;
    this.toggleAttribute('data-uc-full-width', mode === 'full');
  }

  /** True when Hub full-width is on — never letterbox the matching breakpoint. */
  private _preferFullWidth(): boolean {
    return ucSectionsLayoutService.get().mode === 'full';
  }

  /** True when any card extends past the design canvas left/right edges. */
  private _cardsOutsideWidthBounds(): boolean {
    if (!this._showWidthBounds || !(this._artboardWidth > 0)) return false;
    const w = this._artboardWidth;
    return this._layouts.some(l => l.x < 0 || l.x + l.w > w);
  }

  private _editMode(): boolean {
    return !!this.lovelace?.editMode && !this.isStrategy;
  }

  private _activeBreakpoint(): FreeSpaceBreakpoint {
    return this._editMode() ? this._editBreakpoint : this._liveBreakpoint;
  }

  private _optKey(cardIndex: number, bp?: FreeSpaceBreakpoint): string {
    return `${bp ?? this._activeBreakpoint()}:${cardIndex}`;
  }

  private _canvasWidth(): number {
    return effectiveCanvasWidth(this._options, this._activeBreakpoint());
  }

  private _editingAllowed(): boolean {
    return this._editMode() && this._discoverable && !this._useStacked() && !this._following;
  }

  private _useStacked(): boolean {
    if (this._activeBreakpoint() !== 'phone') return false;
    const view = this._viewConfig();
    const cardConfigs = Array.isArray(view.cards) ? view.cards : [];
    return shouldStackPhone(cardConfigs, this._options);
  }

  private _viewConfig(): any {
    return this.lovelace?.config?.views?.[this.index] ?? this._config ?? {};
  }

  private _rebuildLayouts(): void {
    this._computeLayouts();
    // Pins and height are finalized in _updateScale.
    this._updateScale();
  }

  /** Laptop and Tablet show the Desktop layout until they have their own. */
  private _followsDesktop(bp: FreeSpaceBreakpoint): boolean {
    return (bp === 'laptop' || bp === 'tablet') && !this._isCustom(bp, { views: [this._viewConfig()] }, 0);
  }

  private _computeLayouts(): void {
    const active = this._activeBreakpoint();
    this._following = this._followsDesktop(active);
    const bp = this._following ? 'desktop' : active;
    const view = this._viewConfig();
    const cardConfigs = Array.isArray(view.cards) ? view.cards : [];
    const count = Math.max(this.cards?.length ?? 0, cardConfigs.length);
    if (count !== this._optimisticCardCount) {
      this._optimistic.clear();
      this._measuredH.clear();
      this._optimisticCardCount = count;
    }
    const configs = Array.from({ length: count }, (_, i) => cardConfigs[i] ?? {});
    const optimistic = Array.from(
      { length: count },
      (_, i) => this._optimistic.get(this._optKey(i, bp)) ?? null
    );
    this._rawLayouts = this._withMeasured(assignDefaultLayouts(configs, this._options, optimistic, bp));
    this._layouts = this._rawLayouts;
    this._pinWidth = -1;
  }

  /** Auto-height cards use their measured content height for geometry. */
  private _withMeasured(layouts: FreeSpaceCardLayout[]): FreeSpaceCardLayout[] {
    if (!this._measuredH.size) return layouts;
    return layouts.map((l, i) => {
      const h = this._measuredH.get(i);
      return l.auto_h && h !== undefined && h !== l.h ? { ...l, h } : l;
    });
  }

  private _onFsMeasured = (ev: Event): void => {
    const { cardIndex, h } = (ev as CustomEvent).detail as { cardIndex: number; h: number };
    if (this._measuredH.get(cardIndex) === h) return;
    this._measuredH.set(cardIndex, h);
    const patch = (arr: FreeSpaceCardLayout[]) =>
      arr.map((l, i) => (i === cardIndex && l.auto_h && l.h !== h ? { ...l, h } : l));
    this._rawLayouts = patch(this._rawLayouts);
    this._layouts = patch(this._layouts);
    this._updateScale();
  };

  /** Indices from `indices` whose card is not locked. */
  private _movable(indices: number[]): number[] {
    return indices.filter(i => {
      const l = this._layouts[i];
      return !!l && !l.locked;
    });
  }

  private _onFsToggleFlag = (ev: Event): void => {
    const { cardIndex, flag } = (ev as CustomEvent).detail as {
      cardIndex: number;
      flag: 'lock' | 'hidden' | 'auto_h';
    };
    const indices = this._selection.includes(cardIndex) ? this._selection : [cardIndex];
    this._toggleFlag(indices, flag === 'lock' ? 'locked' : flag);
  };

  /** Turn a flag on for all `indices` (or off when every one already has it). */
  private _toggleFlag(indices: number[], flag: FreeSpaceLayoutFlag): void {
    if (!this._editingAllowed() || !indices.length) return;
    const on = !indices.every(i => this._layouts[i]?.[flag]);
    void this._persistAllLayouts(setFlag(this._layouts, indices, flag, on));
  }

  private _setGroupFor(indices: number[], grouped: boolean): void {
    if (!this._editingAllowed() || !indices.length) return;
    const ids = grouped ? indices : expandToGroups(this._layouts, indices);
    void this._persistAllLayouts(setGroup(this._layouts, ids, grouped ? newGroupId(this._layouts) : null));
    this._selection = ids;
  }

  /** Replace layouts that are already in current-width coordinates. */
  private _commitLayouts(layouts: FreeSpaceCardLayout[]): void {
    this._rawLayouts = layouts;
    this._pinWidth = this._artboardWidth;
    this._layouts = layouts;
  }

  private _commitLayout(cardIndex: number, layout: FreeSpaceCardLayout): void {
    this._optimistic.set(this._optKey(cardIndex), layout);
    this._commitLayouts(this._layouts.map((l, i) => (i === cardIndex ? layout : l)));
  }

  /** The canvas itself is something to line up with: its two edges and its middle. */
  private _addCanvasGuides(guides: { vertical: number[]; horizontal: number[] }): void {
    const w = this._artboardWidth;
    if (w > 0) guides.vertical.push(0, w / 2, w);
  }

  private _grid(): number {
    return this._snapOn ? this._options.grid : 0;
  }

  /**
   * Target CSS height for the visible FreeSpace area. Cached so ResizeObserver
   * cannot feed on our own height (that was the infinite-scroll bug).
   * Refreshed on window resize or when the cache is cleared.
   */
  private _availableViewportPx(): number {
    if (typeof window === 'undefined') return 0;
    if (this._fillHeightPx > 0) return this._fillHeightPx;
    const top = this.getBoundingClientRect().top;
    // Only trust the measurement when this view is near the top of the window
    // (not mid-scroll from a previous giant artboard).
    const measured =
      top >= -40 && top < window.innerHeight
        ? Math.floor(window.innerHeight - Math.max(0, top) - 8)
        : Math.floor(window.innerHeight * 0.85);
    this._fillHeightPx = Math.max(320, measured);
    return this._fillHeightPx;
  }

  private _artboardRect(): DOMRect | null {
    const artboard = this.renderRoot?.querySelector('.artboard') as HTMLElement | null;
    return artboard?.getBoundingClientRect() ?? null;
  }

  private _onFsStart = (ev: Event): void => {
    const detail = (ev as CustomEvent).detail as {
      cardIndex: number;
      mode: 'move' | 'resize' | 'rotate';
      handle?: ResizeHandle;
      origin: FreeSpaceCardLayout;
      pointerEvent: PointerEvent;
      captureTarget: Element;
    };
    if (!this._editingAllowed()) return;
    // Keyboard shortcuts need focus inside the view (pointer handling blocks the default focus).
    if (!this.matches(':focus-within')) this.focus({ preventScroll: true });
    this._copyFromOpen = false;
    const rect = this._artboardRect();
    if (rect) this._engine.setArtboardOrigin(rect.left, rect.top);
    const pe = detail.pointerEvent;
    const additive = pe.shiftKey || pe.ctrlKey || pe.metaKey || this._multiMode;
    const inSelection = this._selection.includes(detail.cardIndex);
    // Modifier clicks toggle on release; pressing an unselected card selects it
    // alone (with the rest of its group).
    if (!additive && !inSelection) this._selection = groupMembers(this._layouts, detail.cardIndex);
    this._groupOrigins =
      detail.mode === 'move' && this._selection.length > 1 && this._selection.includes(detail.cardIndex)
        ? new Map(
            this._movable(this._selection)
              .filter(i => i !== detail.cardIndex)
              .map(i => [i, this._layouts[i]!] as [number, FreeSpaceCardLayout])
          )
        : null;
    this._engine.pointerDown(detail.pointerEvent, {
      cardIndex: detail.cardIndex,
      mode: detail.mode,
      ...(detail.handle !== undefined ? { handle: detail.handle } : {}),
      origin: this._layouts[detail.cardIndex] ?? detail.origin,
      captureTarget: detail.captureTarget,
    });
  };

  private _onPointerMove = (ev: PointerEvent): void => {
    this._engine.pointerMove(ev);
  };

  private _onPointerUp = (ev: PointerEvent): void => {
    this._engine.pointerUp(ev);
  };

  private _onInteractionMove(state: InteractionState): void {
    // Locked cards still select and open their editor, but never move.
    if (this._layouts[state.cardIndex]?.locked) return;
    let layout = state.current;
    // Dragging the top or bottom edge sets an explicit height.
    if (state.mode === 'resize' && /[ns]/.test(state.handle ?? '') && layout.auto_h) {
      const { auto_h: _a, ...fixed } = layout;
      layout = fixed;
      this._measuredH.delete(state.cardIndex);
    }
    const group = state.mode === 'move' ? this._groupOrigins : null;
    // Axes already lined up with another card keep that position over the grid.
    let lockX = false;
    let lockY = false;
    if (this._smartGuides && state.mode === 'resize' && state.handle) {
      const self = this._layouts[state.cardIndex];
      const others = this._layouts.filter(l => l !== self && !l.hidden);
      const guides = alignmentGuides(others, -1);
      this._addCanvasGuides(guides);
      const snapped = snapResizeToGuides(layout, state.handle, guides);
      layout = snapped.layout;
      lockX = snapped.activeV.length > 0;
      lockY = snapped.activeH.length > 0;
      this._guides = { vertical: snapped.activeV, horizontal: snapped.activeH };
      this._equalGaps = {};
    } else if (this._smartGuides && state.mode === 'move') {
      // Other selected cards move with this one, so they are not snap targets.
      const others = this._layouts.filter((_, i) => i === state.cardIndex || !group?.has(i));
      const self = others.indexOf(this._layouts[state.cardIndex]!);
      const guides = alignmentGuides(others, self);
      this._addCanvasGuides(guides);
      const snapped = snapToGuides(layout, guides);
      layout = snapped.layout;
      lockX = snapped.activeV.length > 0;
      lockY = snapped.activeH.length > 0;
      this._guides = { vertical: snapped.activeV, horizontal: snapped.activeH };
      // Equal spacing: same gap both sides, or a gap used elsewhere.
      const eq = snapToEqualGaps(
        layout,
        others.filter((_, i) => i !== self),
        { x: lockX, y: lockY }
      );
      layout = eq.layout;
      if (eq.x !== undefined) lockX = true;
      if (eq.y !== undefined) lockY = true;
      this._equalGaps = { ...(eq.x !== undefined ? { x: eq.x } : {}), ...(eq.y !== undefined ? { y: eq.y } : {}) };
    } else {
      this._guides = { vertical: [], horizontal: [] };
      this._equalGaps = {};
    }
    if (this._grid() > 0 && state.mode !== 'rotate') {
      const g = snapLayout(layout, this._grid());
      // An edge that sits on a guide keeps it; the grid only places the free axis.
      layout =
        state.mode === 'resize'
          ? {
              ...g,
              ...(lockX ? { x: layout.x, w: layout.w } : {}),
              ...(lockY ? { y: layout.y, h: layout.h } : {}),
            }
          : { ...g, x: lockX ? layout.x : g.x, y: lockY ? layout.y : g.y };
    }
    if (!group) {
      this._commitLayout(state.cardIndex, layout);
      this._gaps = state.mode === 'rotate' ? [] : neighbourGaps(this._layouts, state.cardIndex);
      return;
    }
    this._gaps = [];
    const dx = layout.x - state.origin.x;
    const dy = layout.y - state.origin.y;
    this._commitLayouts(
      this._layouts.map((l, i) => {
        if (i === state.cardIndex) return layout;
        const o = group.get(i);
        return o ? clampLayout({ ...o, x: o.x + dx, y: o.y + dy }) : l;
      })
    );
  }

  private async _onInteractionEnd(state: InteractionState, cancelled: boolean): Promise<void> {
    this._guides = { vertical: [], horizontal: [] };
    this._gaps = [];
    this._equalGaps = {};
    const group = this._groupOrigins;
    this._groupOrigins = null;
    if (this._layouts[state.cardIndex]?.locked) return;
    if (cancelled) {
      this._optimistic.delete(this._optKey(state.cardIndex));
      group?.forEach((_, i) => this._optimistic.delete(this._optKey(i)));
      this._rebuildLayouts();
      return;
    }
    if (group) {
      await this._persistAllLayouts(this._layouts);
      return;
    }
    // The last move already snapped to the grid (except axes lined up with a card).
    const layout = this._layouts[state.cardIndex] ?? state.current;
    this._commitLayout(state.cardIndex, layout);
    await this._persistLayout(state.cardIndex, layout);
    if (state.mode === 'move' && this._hosted()) this._announceDropOn(state.cardIndex, layout);
  }

  /** Studio: a card was let go on top of another one (it may want to go inside it). */
  private _announceDropOn(index: number, layout: FreeSpaceCardLayout): void {
    const cx = layout.x + layout.w / 2;
    const cy = layout.y + layout.h / 2;
    const under = [...layerOrder(this._layouts)].find(i => {
      const o = this._layouts[i];
      return (
        i !== index && !!o && !o.hidden && cx >= o.x && cx <= o.x + o.w && cy >= o.y && cy <= o.y + o.h
      );
    });
    if (under === undefined) return;
    this.dispatchEvent(
      new CustomEvent('uc-fs-drop-on', {
        detail: { index, target: under },
        bubbles: true,
        composed: true,
      })
    );
  }

  // ---------------------------------------------------------------- marquee

  private _artboardPoint(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this._artboardRect();
    if (!rect || !(this._scale > 0)) return null;
    return { x: (clientX - rect.left) / this._scale, y: (clientY - rect.top) / this._scale };
  }

  private _onMarqueeMove = (ev: PointerEvent): void => {
    const s = this._marqueeStart;
    if (!s || ev.pointerId !== s.pointerId) return;
    if (!s.moved && Math.hypot(ev.clientX - s.clientX, ev.clientY - s.clientY) < 4) return;
    s.moved = true;
    const p = this._artboardPoint(ev.clientX, ev.clientY);
    if (!p) return;
    const rect = {
      left: Math.min(s.x, p.x),
      top: Math.min(s.y, p.y),
      right: Math.max(s.x, p.x),
      bottom: Math.max(s.y, p.y),
    };
    this._marquee = rect;
    const hit = expandToGroups(this._layouts, cardsInRect(this._layouts, rect));
    this._selection = s.additive ? [...new Set([...s.base, ...hit])] : hit;
  };

  private _onMarqueeUp = (ev: PointerEvent): void => {
    const s = this._marqueeStart;
    if (!s || ev.pointerId !== s.pointerId) return;
    window.removeEventListener('pointermove', this._onMarqueeMove);
    window.removeEventListener('pointerup', this._onMarqueeUp);
    window.removeEventListener('pointercancel', this._onMarqueeUp);
    this._marqueeStart = null;
    this._marquee = null;
    // A plain click on empty space clears the selection.
    if (!s.moved && !s.keys) this._selection = [];
  };

  private async _persistLayout(cardIndex: number, layout: FreeSpaceCardLayout): Promise<void> {
    if (!this.lovelace?.saveConfig) return;
    let breakpoint = this._activeBreakpoint();
    if (this._saving) {
      this._pendingSave = { cardIndex, layout, breakpoint };
      return;
    }
    this._saving = true;
    try {
      let pending: typeof this._pendingSave = { cardIndex, layout, breakpoint };
      while (pending) {
        cardIndex = pending.cardIndex;
        layout = pending.layout;
        breakpoint = pending.breakpoint;
        this._pendingSave = null;
        const next = setCardLayout(
          this._breakpointBase(this.lovelace.config, breakpoint),
          this.index,
          cardIndex,
          layout,
          0,
          breakpoint
        );
        await this.lovelace.saveConfig(next);
        this._dropOptimistic(this._optKey(cardIndex, breakpoint), layout);
        pending = this._pendingSave;
      }
    } catch (err) {
      fsWarn('[FreeSpace] save failed', err);
      this._optimistic.delete(this._optKey(cardIndex, breakpoint));
      this._rebuildLayouts();
    } finally {
      this._saving = false;
    }
  }

  private async _persistAllLayouts(layouts: FreeSpaceCardLayout[]): Promise<void> {
    if (!this.lovelace?.saveConfig) return;
    const bp = this._activeBreakpoint();
    layouts.forEach((l, i) => this._optimistic.set(this._optKey(i, bp), l));
    this._commitLayouts(layouts);
    if (this._savingAll) {
      this._pendingAll = { layouts, bp };
      return;
    }
    this._savingAll = true;
    let pending: typeof this._pendingAll = { layouts, bp };
    try {
      while (pending) {
        const job: NonNullable<typeof this._pendingAll> = pending;
        this._pendingAll = null;
        try {
          const base = this._breakpointBase(this.lovelace.config, job.bp);
          await this.lovelace.saveConfig(applyLayoutsToView(base, this.index, job.layouts, job.bp));
          job.layouts.forEach((l, i) => this._dropOptimistic(this._optKey(i, job.bp), l));
        } catch (err) {
          fsWarn('[FreeSpace] save failed', err);
          job.layouts.forEach((l, i) => this._dropOptimistic(this._optKey(i, job.bp), l));
          this._rebuildLayouts();
        }
        pending = this._pendingAll;
      }
    } finally {
      this._savingAll = false;
    }
  }

  /** Forget an optimistic layout once saved, unless a newer edit replaced it. */
  private _dropOptimistic(key: string, layout: FreeSpaceCardLayout): void {
    if (this._optimistic.get(key) === layout) this._optimistic.delete(key);
  }

  private _isCustom(
    bp: FreeSpaceBreakpoint,
    config: any = this.lovelace?.config,
    viewIndex = this.index
  ): boolean {
    const cards = config?.views?.[viewIndex]?.cards;
    return isBreakpointCustom(Array.isArray(cards) ? cards : [], bp);
  }

  /**
   * The first edit on a breakpoint that uses Desktop makes it Custom: copy the
   * Desktop layout for every card so the whole breakpoint stops following
   * Desktop, not just the card being moved.
   */
  private _breakpointBase(config: any, bp: FreeSpaceBreakpoint): any {
    if (bp === 'desktop' || this._isCustom(bp, config)) return config;
    return copyDesktopLayoutsFitted(config, this.index, bp);
  }

  private async _setBreakpointMode(mode: 'desktop' | 'custom'): Promise<void> {
    const bp = this._editBreakpoint;
    if (!this.lovelace?.saveConfig || bp === 'desktop') return;
    const isCustom = this._isCustom(bp);
    if ((mode === 'custom') === isCustom) return;
    const label = BREAKPOINT_SPECS[bp].label;
    if (mode === 'desktop') {
      const ok = await ucConfirmService.confirm(
        this._t('reset_to_desktop_title', 'Use the Desktop layout?').replace('{bp}', label),
        this._t(
          'reset_to_desktop_body',
          'Your {bp} positions will be removed and {bp} will follow the Desktop layout again.'
        ).replace(/\{bp\}/g, label),
        { destructive: true, confirmText: this._t('reset_to_desktop_confirm', 'Use Desktop') }
      );
      if (!ok) return;
    }
    try {
      const config = this.lovelace.config;
      const next =
        mode === 'custom'
          ? copyDesktopLayoutsFitted(config, this.index, bp)
          : clearBreakpointLayouts(config, this.index, bp);
      this._selection = [];
      this._optimistic.clear();
      await this.lovelace.saveConfig(next);
      this._rebuildLayouts();
    } catch (err) {
      fsWarn('[FreeSpace] breakpoint layout change failed', err);
    }
  }

  private async _deleteSelection(): Promise<void> {
    const indices = [...this._selection];
    if (!indices.length || !this.lovelace?.saveConfig) return;
    const ok = await ucConfirmService.confirm(
      this._t('delete_selected_title', 'Delete {count} cards?').replace('{count}', String(indices.length)),
      this._t('delete_selected_body', 'The selected cards will be removed from this view.'),
      { destructive: true, confirmText: this._t('tb_delete', 'Delete') }
    );
    if (!ok) return;
    try {
      this._selection = [];
      this._optimistic.clear();
      await this.lovelace.saveConfig(removeCards(this.lovelace.config, this.index, indices));
    } catch (err) {
      fsWarn('[FreeSpace] delete failed', err);
    }
  }

  private _alignSelection(align: FreeSpaceAlign): void {
    const sel = this._movable(this._selection);
    if (!sel.length) return;
    void this._persistAllLayouts(
      this._alignTarget === 'canvas'
        ? alignGroupToArtboard(this._layouts, sel, align, this._artboardWidth)
        : alignGroup(this._layouts, sel, align)
    );
  }

  /** Put the selected cards back where Desktop has them, shrunk to fit this breakpoint. */
  private _resetSelectionToDesktop(): void {
    const bp = this._activeBreakpoint();
    if (bp === 'desktop' || !this._selection.length) return;
    const fitted = fittedDesktopLayouts(this._viewConfig(), bp);
    const sel = new Set(this._movable(this._selection));
    void this._persistAllLayouts(
      this._layouts.map((l, i) =>
        sel.has(i) && fitted[i] ? resolvePinnedLayout(fitted[i]!, this._artboardWidth) : l
      )
    );
  }

  private _resetDesktopButton() {
    if (this._activeBreakpoint() === 'desktop') return nothing;
    const bp = BREAKPOINT_SPECS[this._activeBreakpoint()].label;
    return this._tbButton({
      icon: mdiRestore,
      label: this._t('tb_reset_desktop', 'Reset to Desktop'),
      title: this._t(
        'tb_reset_desktop_hint',
        'Put the selected cards back where Desktop has them, shrunk to fit {bp}'
      ).replace('{bp}', bp),
      onClick: () => this._resetSelectionToDesktop(),
    });
  }

  private _distributeSelection(axis: 'horizontal' | 'vertical'): void {
    const sel = this._movable(this._selection);
    if (sel.length < 3) return;
    void this._persistAllLayouts(distributeGroup(this._layouts, sel, axis));
  }

  private _pinSelection(pin: FreeSpacePin): void {
    const sel = new Set(this._selection);
    void this._persistAllLayouts(
      this._layouts.map((l, i) => (sel.has(i) ? withPin(l, pin, this._artboardWidth) : l))
    );
  }

  // ------------------------------------------------------------ view tools

  /** Zoom so the canvas shows at `scale` (1 = true size). */
  private _zoomTo(scale: number): void {
    const base = this._baseScale > 0 ? this._baseScale : 1;
    const target = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
    this._zoom = Math.abs(target - base) < 0.001 ? 1 : target / base;
    this._fillHeightPx = 0;
  }

  private _zoomBy(factor: number): void {
    this._zoomTo(this._scale * factor);
  }

  /** Ctrl/Cmd + wheel (and trackpad pinch) zooms while editing. */
  private _onViewportWheel = (ev: WheelEvent): void => {
    if (!ev.ctrlKey && !ev.metaKey) return;
    if (!this._editMode() || !this._discoverable || this._useStacked() || this._following) return;
    ev.preventDefault();
    this._zoomBy(Math.exp(-ev.deltaY * 0.01));
  };

  /**
   * Home Assistant's header (toolbar + view tabs) is position: fixed over the
   * page. Keep the sticky toolbar just under it instead of on top of it.
   */
  private _measureHeader = (): void => {
    let node: Node | null = this as Node;
    let header: Element | null = null;
    for (let i = 0; node && i < 40 && !header; i++) {
      const root: Node = node.getRootNode();
      const host: Element | null = root instanceof ShadowRoot ? root.host : null;
      if (host?.localName === 'hui-root') header = host.shadowRoot?.querySelector('.header') ?? null;
      node = host;
    }
    let offset = 0;
    if (header) {
      const pos = getComputedStyle(header).position;
      if (pos === 'fixed' || pos === 'sticky') offset = Math.max(0, Math.round(header.getBoundingClientRect().bottom));
      if (header !== this._observedHeader && typeof ResizeObserver !== 'undefined') {
        this._headerObserver?.disconnect();
        this._headerObserver = new ResizeObserver(() => this._measureHeader());
        this._headerObserver.observe(header);
        this._observedHeader = header;
      }
    }
    this.style.setProperty('--uc-fs-sticky-top', `${offset}px`);
  };

  private _handActive(): boolean {
    return (this._handMode || this._spaceHeld) && this._editMode() && !this._useStacked();
  }

  private _guideStyle(): Record<string, string> {
    return canvasGuideStyle(
      this._canvasLook,
      this._options.grid,
      this._scale,
      this._artboardOffsetX,
      this._guideOriginY
    );
  }

  private _setCanvasLook(patch: Partial<FreeSpaceCanvasLook>): void {
    this._canvasLook = normalizeCanvasLook({ ...this._canvasLook, ...patch });
    writeCanvasLook(this._canvasLook);
  }

  /** Grid size is the view's snap grid, so it is saved with the dashboard. */
  private async _setGridSize(grid: number): Promise<void> {
    if (!this.lovelace?.saveConfig || grid === this._options.grid) return;
    try {
      await this.lovelace.saveConfig(withGridSize(this.lovelace.config, this.index, grid));
    } catch (err) {
      fsWarn('[FreeSpace] grid size save failed', err);
    }
  }

  private _renderCanvasPanel() {
    const look = this._canvasLook;
    const styles: Array<[FreeSpaceGuideStyle, string]> = [
      ['dots', this._t('canvas_dots', 'Dots')],
      ['lines', this._t('canvas_lines', 'Lines')],
      ['none', this._t('canvas_none', 'None')],
    ];
    const canSaveGrid = !!this.lovelace?.saveConfig && this._editingAllowed();
    const grid = this._options.grid;
    const range = (e: Event) => Number((e.target as HTMLInputElement).value);
    return html`<div class="canvas-panel" role="dialog" aria-label=${this._t('tb_canvas', 'Canvas')}>
      <div class="cp-row">
        <div class="cp-label"><span>${this._t('canvas_guides', 'Guides')}</span></div>
        <div class="cp-seg" role="radiogroup">
          ${styles.map(
            ([value, label]) => html`<button
              type="button"
              role="radio"
              aria-checked=${look.style === value ? 'true' : 'false'}
              class=${look.style === value ? 'active' : ''}
              @click=${() => this._setCanvasLook({ style: value })}
            >
              ${label}
            </button>`
          )}
        </div>
      </div>
      ${canSaveGrid
        ? html`<div class="cp-row">
            <div class="cp-label">
              <span>${this._t('canvas_grid_size', 'Grid size')}</span>
              <span>${grid > 0 ? `${grid}px` : this._t('canvas_grid_off', 'Off')}</span>
            </div>
            <input
              type="range"
              min="0"
              max="64"
              step="4"
              .value=${String(grid)}
              aria-label=${this._t('canvas_grid_size', 'Grid size')}
              @change=${(e: Event) => void this._setGridSize(range(e))}
            />
            <div class="cp-help">
              ${this._t('canvas_grid_help', 'Cards snap to this grid when Snap to grid is on. Saved with the view.')}
            </div>
          </div>`
        : nothing}
      ${look.style !== 'none'
        ? html`<div class="cp-row">
            <div class="cp-label">
              <span>${look.style === 'lines'
                ? this._t('canvas_line_width', 'Line width')
                : this._t('canvas_dot_size', 'Dot size')}</span>
              <span>${look.dot}px</span>
            </div>
            <input
              type="range"
              min="1"
              max="4"
              step="1"
              .value=${String(look.dot)}
              aria-label=${look.style === 'lines'
                ? this._t('canvas_line_width', 'Line width')
                : this._t('canvas_dot_size', 'Dot size')}
              @input=${(e: Event) => this._setCanvasLook({ dot: range(e) })}
            />
          </div>`
        : nothing}
      <div class="cp-row">
        <div class="cp-label">
          <span>${this._t('canvas_wallpaper', 'Wallpaper')}</span>
          <span>${look.wallpaper}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          .value=${String(look.wallpaper)}
          aria-label=${this._t('canvas_wallpaper', 'Wallpaper')}
          @input=${(e: Event) => this._setCanvasLook({ wallpaper: range(e) })}
        />
        <div class="cp-help">
          ${this._t('canvas_wallpaper_help', "How much of the view's background shows while editing. Only on this browser.")}
        </div>
      </div>
    </div>`;
  }

  private _setHandMode(on: boolean): void {
    this._handMode = on;
    if (on && this._multiMode) this._setMultiMode(false);
  }

  /** Hand tool: capture-phase so cards never see the drag. */
  private _onViewportPointerDownCapture = (ev: PointerEvent): void => {
    if (!this._handActive() || ev.button > 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    this._pan = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false };
    this.toggleAttribute('panning', true);
    window.addEventListener('pointermove', this._onPanMove);
    window.addEventListener('pointerup', this._onPanEnd);
    window.addEventListener('pointercancel', this._onPanEnd);
  };

  private _onPanMove = (ev: PointerEvent): void => {
    const pan = this._pan;
    if (!pan || ev.pointerId !== pan.id) return;
    ev.preventDefault();
    const dx = ev.clientX - pan.x;
    const dy = ev.clientY - pan.y;
    pan.x = ev.clientX;
    pan.y = ev.clientY;
    if (dx || dy) pan.moved = true;
    const viewport = this.renderRoot.querySelector('.viewport') as HTMLElement | null;
    if (viewport && dx) viewport.scrollLeft -= dx;
    if (dy) panVertically(this, -dy);
  };

  private _onPanEnd = (ev: PointerEvent): void => {
    if (this._pan && ev.pointerId !== this._pan.id) return;
    this._endPan();
  };

  private _endPan(): void {
    this._pan = null;
    this.removeAttribute('panning');
    window.removeEventListener('pointermove', this._onPanMove);
    window.removeEventListener('pointerup', this._onPanEnd);
    window.removeEventListener('pointercancel', this._onPanEnd);
  }

  /** While the hand tool is on, clicks never reach the cards. */
  private _onViewportClickCapture = (ev: Event): void => {
    if (!this._handActive()) return;
    ev.preventDefault();
    ev.stopPropagation();
  };

  private _onKeyUp = (ev: KeyboardEvent): void => {
    if (ev.key === ' ' && this._spaceHeld) {
      this._spaceHeld = false;
      this._endPan();
    }
  };

  private _onWindowBlur = (): void => {
    this._spaceHeld = false;
    this._endPan();
  };

  private _setMultiMode(on: boolean): void {
    if (on && this._handMode) this._handMode = false;
    this._multiMode = on;
    this._engine.setForceAdditive(on);
    this.toggleAttribute('multi-select', on);
  }

  private _toggleLayers(): void {
    this._layersOpen = !this._layersOpen;
    writeFlag(LAYERS_STORAGE_KEY, this._layersOpen);
  }

  /** Breakpoints whose layout can be copied onto the one being edited. */
  private _copySources(): FreeSpaceBreakpoint[] {
    const active = this._editBreakpoint;
    return FREESPACE_BREAKPOINTS.filter(bp => bp !== active && (bp === 'desktop' || this._isCustom(bp)));
  }

  private async _copyLayoutFrom(from: FreeSpaceBreakpoint): Promise<void> {
    this._copyFromOpen = false;
    const to = this._editBreakpoint;
    if (!this.lovelace?.saveConfig || from === to) return;
    const fromLabel = this._t(`bp_${from}`, BREAKPOINT_SPECS[from].label);
    const toLabel = this._t(`bp_${to}`, BREAKPOINT_SPECS[to].label);
    if (this._isCustom(to)) {
      const ok = await ucConfirmService.confirm(
        this._t('copy_from_title', 'Copy the {from} layout to {to}?')
          .replace('{from}', fromLabel)
          .replace('{to}', toLabel),
        this._t(
          'copy_from_body',
          'Every card on {to} moves to where {from} has it, shrunk to fit if {from} is wider. Undo brings your {to} layout back.'
        )
          .replace(/\{from\}/g, fromLabel)
          .replace(/\{to\}/g, toLabel),
        { confirmText: this._t('copy_from_confirm', 'Copy layout') }
      );
      if (!ok) return;
    }
    try {
      this._selection = [];
      this._optimistic.clear();
      await this.lovelace.saveConfig(copyLayoutsFrom(this.lovelace.config, this.index, from, to));
      this._rebuildLayouts();
    } catch (err) {
      fsWarn('[FreeSpace] copy layout failed', err);
    }
  }

  /** Select a card from the Layers list (Shift/Ctrl/Cmd or Select several add to it). */
  // ───────── UC Studio: Studio draws the layers, sizes and history itself ─────────

  /** UC Studio hosts this page: its own chrome replaces the duplicated tools here. */
  private _hosted(): boolean {
    return !!(this.lovelace as { ucStudio?: unknown } | undefined)?.ucStudio;
  }

  private _studioState = '';

  /** Tell Studio what its Layers list and size switch should show. */
  private _announceToStudio(): void {
    const view = this._viewConfig();
    const configs = Array.isArray(view.cards) ? view.cards : [];
    const detail = {
      editing: this._editingAllowed(),
      breakpoint: this._activeBreakpoint(),
      custom: this._isCustom(this._activeBreakpoint()),
      selection: [...this._selection],
      count: this._selection.length,
      sel: this._studioSel(),
      pinsActive: this._preferFullWidth(),
      grouped: this._selection.some(i => !!this._layouts[i]?.group),
      canPaste: (void this._clipTick, !!readClipboard()),
      prefs: { smartGuides: this._smartGuides, snap: this._snapOn, style: this._canvasLook.style },
      tools: {
        hand: this._handMode,
        multi: this._multiMode,
        canvas: this._canvasOpen,
        shortcuts: this._shortcutsOpen,
        stacked: this._useStacked(),
        zoom: Math.round(this._scale * 100),
        canZoom: !this._useStacked() && !this._following,
        canZoomOut: this._scale > ZOOM_MIN + 0.001,
        canZoomIn: this._scale < ZOOM_MAX - 0.001,
        grid: this._options.grid > 0,
        copyFrom: this._discoverable && this.lovelace?.saveConfig ? this._copySources() : [],
      },
      layers: layerOrder(this._layouts).flatMap(i => {
        const l = this._layouts[i];
        if (!l) return [];
        const label = cardLabel(configs[i], this.hass?.states);
        return [
          {
            index: i,
            name: label.name,
            type: label.type,
            hidden: !!l.hidden,
            locked: !!l.locked,
            grouped: !!l.group,
            group: l.group || '',
            off: this._offCanvas(l),
          },
        ];
      }),
    };
    const key = JSON.stringify(detail);
    if (key === this._studioState) return;
    this._studioState = key;
    this.dispatchEvent(new CustomEvent('uc-fs-state', { detail, bubbles: true, composed: true }));
  }

  /** The one selected card's place and size, for Studio's side panel. */
  private _studioSel(): Record<string, unknown> | null {
    const i = this._selection.length === 1 ? this._selected : null;
    const l = i === null ? undefined : this._layouts[i];
    if (i === null || !l) return null;
    return {
      index: i,
      x: Math.round(l.x),
      y: Math.round(l.y),
      w: Math.round(l.w),
      h: Math.round(l.h),
      r: Math.round(l.r),
      auto_h: !!l.auto_h,
      keep_ratio: !!l.keep_ratio,
      locked: !!l.locked,
      hidden: !!l.hidden,
      pin: l.pin ?? 'left',
    };
  }

  private _onStudioCommand = (ev: Event): void => {
    if (!this._hosted() || !this.isConnected) return;
    const d = (ev as CustomEvent).detail as
      | {
          type: string;
          index?: number;
          additive?: boolean;
          order?: number[];
          breakpoint?: FreeSpaceBreakpoint;
          key?: 'x' | 'y' | 'w' | 'h' | 'r';
          value?: number | string;
          flag?: FreeSpaceLayoutFlag;
          pin?: FreeSpacePin;
          align?: FreeSpaceAlign;
          target?: 'selection' | 'canvas';
          axis?: 'horizontal' | 'vertical';
          action?: ZOrderAction;
          shiftKey?: boolean;
          altKey?: boolean;
          grouped?: boolean;
          indices?: number[];
          group?: string | null;
          clientX?: number;
          clientY?: number;
        }
      | undefined;
    if (!d) return;
    const i = d.index;
    const multi = this._selection.length > 1;
    /** The cards a command is for: the whole selection when `i` is part of it. */
    const listed = Array.isArray(d.indices)
      ? d.indices.filter(n => Number.isInteger(n) && !!this._layouts[n])
      : null;
    const targets = (): number[] =>
      listed
        ? listed
        : typeof i === 'number'
        ? this._selection.includes(i)
          ? [...this._selection]
          : [i]
        : [...this._selection];
    switch (d.type) {
      case 'set-field':
        if (typeof i === 'number' && d.key && ['x', 'y', 'w', 'h', 'r'].includes(d.key))
          this._setField(i, d.key, String(d.value ?? ''));
        break;
      case 'toggle-flag':
        if (d.flag && FREESPACE_LAYOUT_FLAGS.includes(d.flag)) this._toggleFlag(targets(), d.flag);
        break;
      case 'pin':
        if (!d.pin || !FREESPACE_PINS.includes(d.pin) || !this._editingAllowed()) break;
        if (multi) this._pinSelection(d.pin);
        else if (typeof i === 'number') this._setPin(i, d.pin);
        break;
      case 'align':
        if (!d.align || !this._editingAllowed()) break;
        if (multi) {
          this._alignTarget = d.target === 'canvas' ? 'canvas' : 'selection';
          this._alignSelection(d.align);
        } else if (typeof i === 'number') this._align(i, d.align);
        break;
      case 'distribute':
        if (d.axis && this._editingAllowed()) this._distributeSelection(d.axis);
        break;
      case 'z-order':
        if (typeof i === 'number' && d.action && this._editingAllowed())
          void this._onFsZOrder(
            new CustomEvent('fs-z-order', { detail: { cardIndex: i, action: d.action } })
          );
        break;
      case 'group':
        this._setGroupFor(targets(), !!d.grouped);
        break;
      case 'group-set':
        // Studio's Layers: put these cards in a named group, or take them out (null).
        if (listed?.length && this._editingAllowed()) {
          const name = typeof d.group === 'string' && d.group.trim() ? d.group.trim().slice(0, 40) : null;
          void this._persistAllLayouts(setGroup(this._layouts, listed, name));
        }
        break;
      case 'select-set':
        if (listed) this._selection = listed;
        break;
      case 'duplicate':
        if (listed?.length) void this._duplicate(listed);
        else if (typeof i === 'number') void this._duplicate(this._targets(i));
        break;
      case 'copy':
        if (typeof i === 'number') this._copy(this._targets(i));
        break;
      case 'paste':
        void this._paste();
        break;
      case 'prefs-changed':
        // Studio's Settings wrote new preferences; pick them up.
        this._smartGuides = readSmartGuides();
        this._snapOn = readSnapPreference();
        this._canvasLook = readCanvasLook();
        break;
      case 'place-at': {
        // Studio dropped a new card on the canvas: centre it under the pointer.
        const current = typeof i === 'number' ? this._layouts[i] : undefined;
        const pt =
          typeof d.clientX === 'number' && typeof d.clientY === 'number'
            ? this._artboardPoint(d.clientX, d.clientY)
            : null;
        if (!current || typeof i !== 'number' || !this._editingAllowed()) break;
        // A new card is as tall as its content needs, wherever it lands.
        void this._updateCardLayout(
          i,
          clampLayout({
            ...current,
            auto_h: true,
            ...(pt
              ? {
                  x: Math.max(0, Math.round(pt.x - current.w / 2)),
                  y: Math.max(0, Math.round(pt.y - 40)),
                }
              : {}),
          })
        );
        break;
      }
      case 'reset-desktop':
        this._resetSelectionToDesktop();
        break;
      case 'hand':
        this._setHandMode(!this._handMode);
        break;
      case 'multi':
        if (this._editingAllowed()) this._setMultiMode(!this._multiMode);
        break;
      case 'canvas-panel':
        this._canvasOpen = !this._canvasOpen;
        break;
      case 'shortcuts':
        this._shortcutsOpen = !this._shortcutsOpen;
        break;
      case 'zoom':
        if (d.value === 'fit') this._zoom = 1;
        else if (d.value === 'in') this._zoomBy(ZOOM_STEP);
        else if (d.value === 'out') this._zoomBy(1 / ZOOM_STEP);
        break;
      case 'snap':
        this._snapOn = !this._snapOn;
        writeSnapPreference(this._snapOn);
        break;
      case 'bp-mode':
        if (d.value === 'desktop' || d.value === 'custom') void this._setBreakpointMode(d.value);
        break;
      case 'copy-from':
        if (d.breakpoint && FREESPACE_BREAKPOINTS.includes(d.breakpoint)) void this._copyLayoutFrom(d.breakpoint);
        break;
      case 'key':
        // Studio passes on keys pressed while the focus is outside this page
        // (arrow nudges, [ and ] for stacking order).
        if (typeof d.key === 'string')
          this._onKeyDown(
            new KeyboardEvent('keydown', { key: d.key, shiftKey: !!d.shiftKey, altKey: !!d.altKey })
          );
        break;
      case 'state':
        this._studioState = '';
        this._announceToStudio();
        break;
      case 'breakpoint':
        if (d.breakpoint && FREESPACE_BREAKPOINTS.includes(d.breakpoint)) this._setEditBreakpoint(d.breakpoint);
        break;
      case 'select':
        if (typeof i === 'number')
          this._selectFromLayers(i, { shiftKey: !!d.additive, ctrlKey: false, metaKey: false } as MouseEvent);
        break;
      case 'deselect':
        this._selection = [];
        break;
      case 'toggle-hidden':
        if (typeof i === 'number') this._toggleFlag([i], 'hidden');
        break;
      case 'toggle-locked':
        if (typeof i === 'number') this._toggleFlag([i], 'locked');
        break;
      case 'bring':
        if (typeof i === 'number') this._bringIntoView(i);
        break;
      case 'reorder':
        if (Array.isArray(d.order) && this._editingAllowed())
          void this._persistAllLayouts(reorderZ(this._layouts, d.order));
        break;
      default:
        break;
    }
  };

  private _selectFromLayers(cardIndex: number, ev: MouseEvent): void {
    const additive = ev.shiftKey || ev.ctrlKey || ev.metaKey || this._multiMode;
    if (additive) {
      this._selection = this._selection.includes(cardIndex)
        ? this._selection.filter(i => i !== cardIndex)
        : [...this._selection, cardIndex];
    } else {
      this._selection = groupMembers(this._layouts, cardIndex);
    }
    const item = [...(this.renderRoot?.querySelectorAll(FREESPACE_ITEM_TAG) ?? [])].find(
      el => (el as unknown as { cardIndex: number }).cardIndex === cardIndex
    ) as HTMLElement | undefined;
    item?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  /** True when no part of the card is on the canvas (it cannot be clicked). */
  private _offCanvas(l: FreeSpaceCardLayout): boolean {
    return l.x + l.w <= 0 || l.x >= this._artboardWidth || l.y >= this._artboardHeight;
  }

  /** Move a card that sits off the canvas back onto it. */
  private _bringIntoView(cardIndex: number): void {
    const l = this._layouts[cardIndex];
    if (!l || !this._editingAllowed()) return;
    const x = Math.min(Math.max(0, l.x), Math.max(0, this._artboardWidth - l.w));
    void this._updateCardLayout(cardIndex, clampLayout({ ...l, x }));
  }

  private _onLayerGripDown(ev: PointerEvent, cardIndex: number, pos: number): void {
    if (!this._editingAllowed() || ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const row = (ev.currentTarget as HTMLElement).closest('.layer') as HTMLElement | null;
    try {
      (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    } catch {
      // ignore
    }
    this._layerDrag = {
      card: cardIndex,
      pointerId: ev.pointerId,
      startY: ev.clientY,
      rowH: row?.getBoundingClientRect().height || 40,
      from: pos,
      over: pos,
    };
  }

  private _onLayerGripMove(ev: PointerEvent): void {
    const d = this._layerDrag;
    if (!d || ev.pointerId !== d.pointerId) return;
    const count = this._layouts.length;
    const over = Math.min(count - 1, Math.max(0, d.from + Math.round((ev.clientY - d.startY) / d.rowH)));
    if (over !== d.over) this._layerDrag = { ...d, over };
  }

  private _onLayerGripUp(ev: PointerEvent): void {
    const d = this._layerDrag;
    if (!d || ev.pointerId !== d.pointerId) return;
    this._layerDrag = null;
    if (ev.type === 'pointercancel' || d.over === d.from) return;
    const order = layerOrder(this._layouts).filter(i => i !== d.card);
    order.splice(d.over, 0, d.card);
    void this._persistAllLayouts(reorderZ(this._layouts, order));
  }

  /** Move a card one step up or down the Layers list (keyboard on the grip). */
  private _onLayerGripKey(ev: KeyboardEvent, cardIndex: number, pos: number): void {
    if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!this._editingAllowed()) return;
    const order = layerOrder(this._layouts).filter(i => i !== cardIndex);
    const to = Math.min(order.length, Math.max(0, pos + (ev.key === 'ArrowUp' ? -1 : 1)));
    if (to === pos) return;
    order.splice(to, 0, cardIndex);
    void this._persistAllLayouts(reorderZ(this._layouts, order));
  }

  private _editCard(cardIndex: number): void {
    this._selected = cardIndex;
    this.dispatchEvent(
      new CustomEvent('ll-edit-card', {
        detail: { path: [this.index, cardIndex] },
        bubbles: true,
        composed: true,
      })
    );
  }

  private _onFsSelect = (ev: Event): void => {
    const { cardIndex } = (ev as CustomEvent).detail;
    if (!this._selection.includes(cardIndex)) this._selection = groupMembers(this._layouts, cardIndex);
  };

  private _setEditBreakpoint(bp: FreeSpaceBreakpoint): void {
    if (bp === this._editBreakpoint) return;
    this._selected = null;
    this._editBreakpoint = bp;
    // Recalc fill/scale for the new canvas width (don't upscale phone on desktop).
    this._fillHeightPx = 0;
    this._rebuildLayouts();
    this._updateScale();
  }

  /**
   * Sections-like sizing (edit and live share the same rules):
   * - Matching breakpoint: artboard fills the viewport at 1:1 (never upscales).
   * - Design canvas wider than the viewport: scale down to fit.
   * - Edit preview of a narrower breakpoint (Phone on desktop): true-size
   *   device frame, centered — same pixel size as that breakpoint live.
   */
  private _updateScale(): void {
    const viewport = this.renderRoot?.querySelector('.viewport') as HTMLElement | null;
    const top = viewport ? Math.round(viewport.offsetTop) : 0;
    if (top !== this._guideOriginY) this._guideOriginY = top;
    if (!viewport) {
      this._scale = 1;
      this._artboardOffsetX = 0;
      this._devicePreview = false;
      this._showWidthBounds = false;
      this._engine.setScale(1);
      return;
    }
    const width = viewport.clientWidth || this._canvasWidth();
    this._containerWidth = width;
    const live = resolveBreakpoint(width);
    if (live !== this._liveBreakpoint) {
      this._liveBreakpoint = live;
      if (!this._editMode()) this._computeLayouts();
    }
    if (this._useStacked()) {
      this._scale = 1;
      this._baseScale = 1;
      viewport.style.overflowX = '';
      this._artboardWidth = width;
      this._artboardOffsetX = 0;
      this._devicePreview = false;
      this._showWidthBounds = false;
      if (this._pinWidth !== 0) {
        this._pinWidth = 0;
        this._layouts = this._rawLayouts;
      }
      this._engine.setScale(1);
      this._artboardHeight = computeArtboardHeight(this._layouts, this._options.min_height);
      viewport.style.height = '';
      viewport.style.minHeight = '';
      return;
    }

    const designCanvas = this._canvasWidth();
    const fullWidth = this._preferFullWidth();
    // Editing a smaller breakpoint on a larger screen (Phone on desktop) uses a
    // centred frame at that device's canvas width with edge guides, so cards
    // are placed within the real device width rather than across the monitor.
    const devicePreview =
      this._editMode() &&
      BREAKPOINT_SPECS[this._editBreakpoint].minWidth < BREAKPOINT_SPECS[live].minWidth;
    // Fit to screen (wall tablets): the whole layout fits without scrolling.
    const fitScreen = this._options.fit === 'screen' && !devicePreview;
    let screenHeightPx = 0;

    if (fitScreen) {
      // Following breakpoints show Desktop coordinates, so fit the Desktop canvas.
      const designW = this._following ? effectiveCanvasWidth(this._options, 'desktop') : designCanvas;
      const pinned = this._following ? this._rawLayouts : resolvePinnedLayouts(this._rawLayouts, designW);
      const shown = this._editMode() ? pinned : visibleLayouts(pinned);
      const contentH = Math.max(contentBottom(shown), 1);
      // Measured from the top of the canvas (below the edit toolbar and hints).
      const above = viewport.getBoundingClientRect().top - this.getBoundingClientRect().top;
      screenHeightPx = Math.max(200, this._availableViewportPx() - Math.max(0, Math.round(above)));
      this._scale = fitToScreenScale(designW, contentH, width, screenHeightPx);
      this._devicePreview = false;
      this._showWidthBounds = false;
      this._artboardWidth = designW;
      this._artboardOffsetX = Math.max(0, Math.round((width - designW * this._scale) / 2));
      if (this._following) {
        this._frameLeft = this._artboardOffsetX;
        this._frameWidth = Math.round(designW * this._scale);
        this._engine.setScale(this._scale);
        this._pinWidth = -2;
        this._layouts = this._rawLayouts;
      }
    } else if (this._following) {
      // Shrink the Desktop cards to the device (or screen) width and centre them.
      const frameWidth = devicePreview ? designCanvas : width;
      const frameLeft = devicePreview ? Math.max(0, Math.round((width - frameWidth) / 2)) : 0;
      const fit = fitLayoutsToWidth(visibleLayouts(this._rawLayouts), frameWidth);
      this._devicePreview = devicePreview;
      this._showWidthBounds = devicePreview;
      this._frameLeft = frameLeft;
      this._frameWidth = frameWidth;
      this._scale = fit.scale;
      this._artboardOffsetX = frameLeft + fit.tx;
      this._artboardWidth = Math.max(fit.right, 1);
      this._engine.setScale(this._scale);
      this._pinWidth = -2;
      this._layouts = this._rawLayouts;
    } else if (devicePreview) {
      this._devicePreview = true;
      this._showWidthBounds = true;
      this._artboardWidth = designCanvas;
      this._scale = 1;
      this._artboardOffsetX = Math.max(0, Math.round((width - designCanvas) / 2));
    } else if (!fullWidth && designCanvas > 0 && designCanvas < width) {
      // Full width off: keep design canvas size, centered, with width bounds.
      this._devicePreview = false;
      this._showWidthBounds = true;
      this._artboardWidth = designCanvas;
      this._scale = 1;
      this._artboardOffsetX = Math.max(0, Math.round((width - designCanvas) / 2));
    } else if (designCanvas > width && width > 0 && !fullWidth) {
      // Canvas larger than the window — scale down only (edit === live).
      this._devicePreview = false;
      this._showWidthBounds = false;
      this._artboardWidth = designCanvas;
      this._scale = width / designCanvas;
      this._artboardOffsetX = 0;
    } else {
      // Full width (or canvas already fills): use the whole viewport at 1:1.
      this._devicePreview = false;
      this._showWidthBounds = false;
      this._artboardWidth = Math.max(width, 1);
      this._scale = 1;
      this._artboardOffsetX = 0;
    }
    this._baseScale = this._scale;
    viewport.style.overflowX = '';
    if (this._editMode() && !this._following && this._zoom !== 1) {
      this._scale = this._baseScale * this._zoom;
      const scaledW = this._artboardWidth * this._scale;
      this._artboardOffsetX = Math.max(0, Math.round((width - scaledW) / 2));
      // Zoomed past the window: scroll sideways inside the view.
      if (scaledW > width + 1) viewport.style.overflowX = 'auto';
    }
    if (!this._following) {
      this._frameLeft = this._artboardOffsetX;
      this._frameWidth = Math.round(this._artboardWidth * this._scale);
      this._engine.setScale(this._scale);
      if (this._pinWidth !== this._artboardWidth) {
        this._pinWidth = this._artboardWidth;
        this._layouts = resolvePinnedLayouts(this._rawLayouts, this._artboardWidth);
      }
    }

    if (fitScreen) {
      this._artboardHeight = Math.max(Math.ceil(screenHeightPx / this._baseScale), 1);
      viewport.style.height = `${Math.round(this._artboardHeight * this._scale)}px`;
      viewport.style.minHeight = '';
      return;
    }

    // Live, hidden cards take no room; in edit mode they stay reachable.
    const sized = this._editMode() ? this._layouts : this._layouts.filter(l => !l.hidden);
    const contentHeight = computeArtboardHeight(sized, this._options.min_height);
    const availablePx = this._availableViewportPx();
    const fillHeight =
      this._scale > 0 && availablePx > 0
        ? Math.ceil(availablePx / this._scale)
        : 0;
    this._artboardHeight = Math.max(contentHeight, fillHeight, 1);

    viewport.style.height = `${this._artboardHeight * this._scale}px`;
    viewport.style.minHeight = '';
  }

  private _onArtboardPointerDown = (ev: PointerEvent): void => {
    if (!this._editMode()) return;
    const path = ev.composedPath();
    const onItem = path.some(
      n => n instanceof HTMLElement && n.tagName.toLowerCase() === FREESPACE_ITEM_TAG
    );
    if (onItem) return;
    const p = this._artboardPoint(ev.clientX, ev.clientY);
    if (
      !this._editingAllowed() ||
      (ev.pointerType === 'touch' && !this._multiMode) ||
      ev.button !== 0 ||
      !p
    ) {
      this._selected = null;
      return;
    }
    ev.preventDefault();
    this.focus({ preventScroll: true });
    this._copyFromOpen = false;
    this._marqueeStart = {
      x: p.x,
      y: p.y,
      additive: ev.shiftKey || ev.ctrlKey || ev.metaKey || this._multiMode,
      keys: ev.shiftKey || ev.ctrlKey || ev.metaKey,
      base: [...this._selection],
      pointerId: ev.pointerId,
      moved: false,
      clientX: ev.clientX,
      clientY: ev.clientY,
    };
    window.addEventListener('pointermove', this._onMarqueeMove);
    window.addEventListener('pointerup', this._onMarqueeUp);
    window.addEventListener('pointercancel', this._onMarqueeUp);
  };

  private _onFsEdit = (ev: Event): void => {
    const { cardIndex } = (ev as CustomEvent).detail;
    this._editCard(cardIndex);
  };

  /** The selection when `cardIndex` is part of it, else just that card. */
  private _targets(cardIndex: number): number[] {
    return this._selection.includes(cardIndex) ? [...this._selection] : groupMembers(this._layouts, cardIndex);
  }

  private _onFsDuplicate = (ev: Event): void => {
    const { cardIndex } = (ev as CustomEvent).detail;
    void this._duplicate(this._targets(cardIndex));
  };

  private _onFsCopy = (ev: Event): void => {
    const { cardIndex } = (ev as CustomEvent).detail;
    this._copy(this._targets(cardIndex));
  };

  private _onFsCut = (ev: Event): void => {
    const { cardIndex } = (ev as CustomEvent).detail;
    void this._cut(this._targets(cardIndex));
  };

  /** Clipboard entries for the cards at `indices`, as they sit on screen now. */
  private _clipFor(indices: number[]): FreeSpaceClipboard {
    const cards = this._viewConfig().cards;
    const list = Array.isArray(cards) ? cards : [];
    return {
      cards: [...new Set(indices)]
        .sort((a, b) => a - b)
        .flatMap(i => {
          const layout = this._layouts[i];
          if (!list[i] || !layout) return [];
          return [
            {
              config: JSON.parse(JSON.stringify(list[i])) as Record<string, unknown>,
              layout: { ...layout },
            },
          ];
        }),
    };
  }

  /** Copy cards to the FreeSpace clipboard (and one card to Home Assistant's too). */
  private _copy(indices: number[]): void {
    const clip = this._clipFor(indices);
    if (!clip.cards.length) return;
    writeClipboard(clip);
    this._clipTick++;
    // Home Assistant's own clipboard keeps working for its Add card → Paste.
    if (indices.length === 1) {
      this.dispatchEvent(
        new CustomEvent('ll-copy-card', {
          detail: { path: [this.index, indices[0]] },
          bubbles: true,
          composed: true,
        })
      );
    }
  }

  private async _cut(indices: number[]): Promise<void> {
    if (!indices.length || !this.lovelace?.saveConfig || !this._editingAllowed()) return;
    this._copy(indices);
    try {
      this._selection = [];
      this._optimistic.clear();
      await this.lovelace.saveConfig(removeCards(this.lovelace.config, this.index, indices));
    } catch (err) {
      fsWarn('[FreeSpace] cut failed', err);
    }
  }

  /** Add the clipboard's cards to this view and select them. */
  private async _pasteClip(clip: FreeSpaceClipboard | null): Promise<void> {
    if (!clip?.cards.length || !this.lovelace?.saveConfig || !this._editingAllowed()) return;
    const config = this._breakpointBase(this.lovelace.config, this._activeBreakpoint());
    const view = config?.views?.[this.index] ?? {};
    const cards = Array.isArray(view.cards) ? view.cards : [];
    const added = pasteCardConfigs(clip, cards, this._activeBreakpoint(), this._layouts);
    if (!added.length) return;
    const first = cards.length;
    try {
      this._optimistic.clear();
      await this.lovelace.saveConfig(appendCards(config, this.index, added));
      this._selection = added.map((_, i) => first + i);
    } catch (err) {
      fsWarn('[FreeSpace] paste failed', err);
    }
  }

  private async _paste(): Promise<void> {
    await this._pasteClip(readClipboard());
  }

  /** Copies of the cards right next to the originals, without touching the clipboard. */
  private async _duplicate(indices: number[]): Promise<void> {
    await this._pasteClip(this._clipFor(indices));
  }

  private _onFsDelete = (ev: Event): void => {
    const { cardIndex } = (ev as CustomEvent).detail;
    this.dispatchEvent(
      new CustomEvent('ll-delete-card', {
        detail: { path: [this.index, cardIndex], silent: false },
        bubbles: true,
        composed: true,
      })
    );
  };

  private _onFsZOrder = async (ev: Event): Promise<void> => {
    const { cardIndex, action } = (ev as CustomEvent).detail as {
      cardIndex: number;
      action: ZOrderAction;
    };
    const next = applyZOrder(this._layouts, cardIndex, action);
    await this._persistAllLayouts(next);
  };

  private _onFsResetRotation = async (ev: Event): Promise<void> => {
    const { cardIndex } = (ev as CustomEvent).detail;
    const current = this._layouts[cardIndex];
    if (!current || current.locked) return;
    await this._updateCardLayout(cardIndex, { ...current, r: 0 });
  };

  private _onFsSetPin = async (ev: Event): Promise<void> => {
    const { cardIndex, pin } = (ev as CustomEvent).detail as {
      cardIndex: number;
      pin: FreeSpacePin;
    };
    this._setPin(cardIndex, pin);
  };

  private async _updateCardLayout(cardIndex: number, layout: FreeSpaceCardLayout): Promise<void> {
    this._commitLayout(cardIndex, layout);
    await this._persistLayout(cardIndex, layout);
  }

  private _setPin(cardIndex: number, pin: FreeSpacePin): void {
    const current = this._layouts[cardIndex];
    if (!current || (current.pin ?? 'left') === pin) return;
    void this._updateCardLayout(cardIndex, withPin(current, pin, this._artboardWidth));
  }

  private _align(cardIndex: number, align: FreeSpaceAlign): void {
    const current = this._layouts[cardIndex];
    if (!current || current.locked) return;
    void this._updateCardLayout(cardIndex, alignInArtboard(current, align, this._artboardWidth));
  }

  private _setField(cardIndex: number, key: 'x' | 'y' | 'w' | 'h' | 'r', raw: string): void {
    const current = this._layouts[cardIndex];
    const value = Number(raw);
    if (!current || current.locked || raw.trim() === '' || !Number.isFinite(value)) {
      this.requestUpdate();
      return;
    }
    let next: FreeSpaceCardLayout = { ...current, [key]: value };
    if (key === 'h' && next.auto_h) {
      delete next.auto_h;
      this._measuredH.delete(cardIndex);
    }
    // Keep ratio: typing one side scales the other.
    if (current.keep_ratio && (key === 'w' || key === 'h') && current.w > 0 && current.h > 0) {
      const ratio = current.w / current.h;
      next = key === 'w' ? { ...next, h: Math.round(value / ratio) } : { ...next, w: Math.round(value * ratio) };
    }
    void this._updateCardLayout(cardIndex, clampLayout(next));
  }

  private async _applyStarter(id: StarterId): Promise<void> {
    if (!this.lovelace?.saveConfig) return;
    const view = this._viewConfig();
    const starter = buildStarter(id, this.hass?.states);
    const next: Record<string, unknown> = { ...view, cards: starter.cards };
    if (starter.fit) next.freespace = { ...(view.freespace ?? {}), fit: starter.fit };
    const views = [...this.lovelace.config.views];
    views[this.index] = next;
    this._optimistic.clear();
    await this.lovelace.saveConfig({ ...this.lovelace.config, views });
  }

  private _addCard(): void {
    this.dispatchEvent(
      new CustomEvent('ll-create-card', {
        bubbles: true,
        composed: true,
      })
    );
  }

  private async _importSections(): Promise<void> {
    if (!this.lovelace?.saveConfig) return;
    const view = this._viewConfig();
    const flattened = flattenSectionsToCards(view, this._options);
    flattened.type = 'custom:ultra-freespace-view';
    flattened.freespace = { ...this._options };
    const views = [...this.lovelace.config.views];
    views[this.index] = flattened;
    try {
      await this.lovelace.saveConfig({ ...this.lovelace.config, views });
      this._optimistic.clear();
      this.setConfig(flattened);
    } catch (err) {
      fsWarn('[FreeSpace] import sections failed', err);
    }
  }

  private _onKeyDown = (ev: KeyboardEvent): void => {
    if (!this._editMode() || !this._discoverable) return;
    // ev.target is retargeted to this host for events from our shadow DOM
    // (toolbar inputs), so check the real origin.
    const target = ev.composedPath()[0] as HTMLElement | undefined;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
    ) {
      return;
    }
    const mod = ev.metaKey || ev.ctrlKey;
    const key = ev.key.toLowerCase();

    if (ev.key === 'Escape' && (this._shortcutsOpen || this._copyFromOpen || this._canvasOpen)) {
      ev.preventDefault();
      this._shortcutsOpen = false;
      this._copyFromOpen = false;
      this._canvasOpen = false;
      return;
    }
    if (ev.key === ' ' && !mod && !this._useStacked()) {
      ev.preventDefault();
      if (!ev.repeat) this._spaceHeld = true;
      return;
    }
    if ((key === 'h') && !mod && !ev.altKey && !this._useStacked()) {
      ev.preventDefault();
      this._setHandMode(!this._handMode);
      return;
    }
    if (ev.key === '?' && !mod) {
      ev.preventDefault();
      this._shortcutsOpen = !this._shortcutsOpen;
      return;
    }
    // Undo / redo work on every breakpoint, including ones that use Desktop.
    if (mod && (key === 'z' || key === 'y')) {
      ev.preventDefault();
      void this._undoRedo(key === 'y' || ev.shiftKey ? 'redo' : 'undo');
      return;
    }
    // Zoom: Ctrl/Cmd + plus / minus, 0 fits the window, 1 is true size.
    if (mod && !ev.altKey && (key === '=' || key === '+' || key === '-' || key === '0' || key === '1')) {
      if (this._useStacked()) return;
      ev.preventDefault();
      if (key === '0') this._zoom = 1;
      else if (key === '1') this._zoomTo(1);
      else this._zoomBy(key === '-' ? 1 / ZOOM_STEP : ZOOM_STEP);
      return;
    }
    if (!this._editingAllowed()) return;

    if (mod && key === 'a') {
      ev.preventDefault();
      this._selection = this._layouts.map((_, i) => i);
      return;
    }
    if (mod && key === 'v') {
      ev.preventDefault();
      void this._paste();
      return;
    }
    if (this._selected === null) return;
    if (mod && (key === 'c' || key === 'x' || key === 'd')) {
      ev.preventDefault();
      const sel = [...this._selection];
      if (key === 'c') this._copy(sel);
      else if (key === 'x') void this._cut(sel);
      else void this._duplicate(sel);
      return;
    }

    const idx = this._selected;
    const layout = this._layouts[idx];
    if (!layout) return;
    const step = ev.shiftKey ? 10 : 1;
    const multi = this._selection.length > 1;

    if (ev.key === 'Escape') {
      this._selected = null;
      this._engine.cancel();
      return;
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      this._editCard(idx);
      return;
    }
    if (ev.key === 'Delete' || ev.key === 'Backspace') {
      ev.preventDefault();
      if (multi) {
        void this._deleteSelection();
        return;
      }
      this.dispatchEvent(
        new CustomEvent('ll-delete-card', {
          detail: { path: [this.index, idx], silent: false },
          bubbles: true,
          composed: true,
        })
      );
      return;
    }
    if (multi && ev.key.startsWith('Arrow')) {
      ev.preventDefault();
      const dx = ev.key === 'ArrowLeft' ? -step : ev.key === 'ArrowRight' ? step : 0;
      const dy = ev.key === 'ArrowUp' ? -step : ev.key === 'ArrowDown' ? step : 0;
      const sel = new Set(this._movable(this._selection));
      if (!sel.size) return;
      void this._persistAllLayouts(
        this._layouts.map((l, i) => (sel.has(i) ? clampLayout({ ...l, x: l.x + dx, y: l.y + dy }) : l))
      );
      return;
    }
    if (ev.key === '[') {
      ev.preventDefault();
      void this._onFsZOrder(
        new CustomEvent('fs-z-order', { detail: { cardIndex: idx, action: 'backward' } })
      );
      return;
    }
    if (ev.key === ']') {
      ev.preventDefault();
      void this._onFsZOrder(
        new CustomEvent('fs-z-order', { detail: { cardIndex: idx, action: 'forward' } })
      );
      return;
    }

    if (layout.locked && ev.key.startsWith('Arrow')) return;
    let next = layout;
    if (ev.key === 'ArrowLeft') next = { ...layout, x: layout.x - step };
    else if (ev.key === 'ArrowRight') next = { ...layout, x: layout.x + step };
    else if (ev.key === 'ArrowUp') next = { ...layout, y: Math.max(0, layout.y - step) };
    else if (ev.key === 'ArrowDown') next = { ...layout, y: layout.y + step };
    else return;

    ev.preventDefault();
    // Debounce-ish: persist immediately on key (HA saves are cheap enough for nudges)
    void this._updateCardLayout(idx, next);
  };

  private _icon(path: string) {
    return html`<svg viewBox="0 0 24 24"><path d=${path}></path></svg>`;
  }

  private _tbButton(opts: {
    icon: string;
    label: string;
    onClick: () => void;
    active?: boolean;
    showLabel?: boolean;
    danger?: boolean;
    title?: string;
    disabled?: boolean;
  }) {
    return html`
      <button
        type="button"
        class="tb-btn ${opts.active ? 'active' : ''} ${opts.danger ? 'danger' : ''}"
        title=${opts.title ?? opts.label}
        aria-label=${opts.label}
        aria-pressed=${opts.active === undefined ? nothing : opts.active ? 'true' : 'false'}
        ?disabled=${!!opts.disabled}
        @click=${opts.onClick}
      >
        ${this._icon(opts.icon)}
        ${opts.showLabel ? html`<span class="tb-label">${opts.label}</span>` : nothing}
      </button>
    `;
  }

  private _tbField(
    idx: number,
    key: 'x' | 'y' | 'w' | 'h' | 'r',
    label: string,
    value: number,
    disabled = false
  ) {
    return html`
      <label class="tb-field" title=${this._t(`tb_field_${key}`, label)}>
        ${label}
        <input
          type="number"
          inputmode="decimal"
          ?disabled=${disabled}
          .value=${String(Math.round(value))}
          @change=${(e: Event) => this._setField(idx, key, (e.target as HTMLInputElement).value)}
          @keydown=${(e: KeyboardEvent) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
        />
      </label>
    `;
  }

  private _renderSelectionTools(idx: number, layout: FreeSpaceCardLayout) {
    const pin = layout.pin ?? 'left';
    const pinsActive = this._preferFullWidth();
    const pinNote = pinsActive
      ? ''
      : ` ${this._t('tb_pin_inactive', '(takes effect when Full width is on in Hub → Home)')}`;
    const pinMeta = this._pinMeta();
    const zOrder = (action: ZOrderAction) =>
      void this._onFsZOrder(new CustomEvent('fs-z-order', { detail: { cardIndex: idx, action } }));
    const locked = !!layout.locked;

    return html`
      <span class="tb-sep"></span>
      <div class="tb-group">
        ${this._tbField(idx, 'x', 'X', layout.x, locked)} ${this._tbField(idx, 'y', 'Y', layout.y, locked)}
        ${this._tbField(idx, 'w', 'W', layout.w, locked)}
        ${this._tbField(idx, 'h', 'H', layout.h, locked || !!layout.auto_h)}
        ${this._tbButton({
          icon: mdiArrowCollapseVertical,
          label: this._t('tb_auto_height', 'Auto height'),
          title: this._t('tb_auto_height_hint', 'Auto height: the card is as tall as its content'),
          active: !!layout.auto_h,
          disabled: locked,
          onClick: () => this._toggleFlag([idx], 'auto_h'),
        })}
        ${this._tbButton({
          icon: mdiAspectRatio,
          label: this._t('tb_keep_ratio', 'Keep ratio'),
          title: this._t(
            'tb_keep_ratio_hint',
            'Keep the width and height in proportion when resizing (hold Shift to switch it for one drag)'
          ),
          active: !!layout.keep_ratio,
          disabled: locked,
          onClick: () => this._toggleFlag([idx], 'keep_ratio'),
        })}
        ${this._tbField(idx, 'r', '°', layout.r, locked)}
      </div>
      <span class="tb-sep"></span>
      <div class="tb-group">${this._cardStateButtons([idx])}</div>
      <span class="tb-sep"></span>
      <div
        class="tb-group ${pinsActive ? '' : 'muted'}"
        role="radiogroup"
        aria-label=${this._t('tb_pin', 'Horizontal pin')}
      >
        ${FREESPACE_PINS.map(p =>
          this._tbButton({
            icon: pinMeta[p].icon,
            label: pinMeta[p].label,
            title: `${pinMeta[p].label}${pinNote}`,
            active: pin === p,
            onClick: () => this._setPin(idx, p),
          })
        )}
      </div>
      <span class="tb-sep"></span>
      <div class="tb-group ${locked ? 'muted' : ''}" aria-label=${this._t('tb_align', 'Align')}>
        ${(
          [
            ['left', mdiAlignHorizontalLeft, this._t('tb_align_left', 'Align left')],
            ['center', mdiAlignHorizontalCenter, this._t('tb_align_center', 'Align center')],
            ['right', mdiAlignHorizontalRight, this._t('tb_align_right', 'Align right')],
            ['top', mdiAlignVerticalTop, this._t('tb_align_top', 'Align top')],
          ] as Array<[FreeSpaceAlign, string, string]>
        ).map(([a, icon, label]) =>
          this._tbButton({ icon, label, disabled: locked, onClick: () => this._align(idx, a) })
        )}
      </div>
      <span class="tb-sep"></span>
      <div class="tb-group" aria-label=${this._t('tb_layer', 'Layer')}>
        ${this._tbButton({ icon: mdiArrangeBringToFront, label: this._t('tb_front', 'Bring to front'), onClick: () => zOrder('front') })}
        ${this._tbButton({ icon: mdiArrangeBringForward, label: this._t('tb_forward', 'Bring forward'), onClick: () => zOrder('forward') })}
        ${this._tbButton({ icon: mdiArrangeSendBackward, label: this._t('tb_backward', 'Send backward'), onClick: () => zOrder('backward') })}
        ${this._tbButton({ icon: mdiArrangeSendToBack, label: this._t('tb_back', 'Send to back'), onClick: () => zOrder('back') })}
      </div>
      <span class="tb-sep"></span>
      <div class="tb-group">
        ${this._resetDesktopButton()}
        ${this._tbButton({ icon: mdiPencil, label: this._t('tb_edit', 'Edit card'), onClick: () => this._editCard(idx) })}
        ${this._tbButton({
          icon: mdiContentDuplicate,
          label: this._t('tb_duplicate', 'Duplicate'),
          title: this._t('tb_duplicate_hint', 'Duplicate (Ctrl+D)'),
          onClick: () => void this._duplicate(this._targets(idx)),
        })}
        ${this._tbButton({
          icon: mdiContentCopy,
          label: this._t('tb_copy', 'Copy'),
          title: this._t('tb_copy_hint', 'Copy (Ctrl+C). Paste with Ctrl+V, also in another FreeSpace view.'),
          onClick: () => this._copy(this._targets(idx)),
        })}
        ${this._tbButton({
          icon: mdiDelete,
          label: this._t('tb_delete', 'Delete'),
          danger: true,
          onClick: () => this._onFsDelete(new CustomEvent('fs-delete-card', { detail: { cardIndex: idx } })),
        })}
      </div>
    `;
  }

  /** Lock, hide-on-this-screen and group buttons for one or more cards. */
  private _cardStateButtons(indices: number[]) {
    const picked = indices.map(i => this._layouts[i]).filter(Boolean) as FreeSpaceCardLayout[];
    const allLocked = picked.length > 0 && picked.every(l => l.locked);
    const allHidden = picked.length > 0 && picked.every(l => l.hidden);
    const bp = BREAKPOINT_SPECS[this._activeBreakpoint()].label;
    const anyGrouped = picked.some(l => l.group);
    const oneGroup = picked.length > 1 && anyGrouped && new Set(picked.map(l => l.group)).size === 1;
    return html`
      ${this._tbButton({
        icon: allLocked ? mdiLock : mdiLockOpenVariantOutline,
        label: allLocked ? this._t('tb_unlock', 'Unlock') : this._t('tb_lock', 'Lock'),
        title: allLocked
          ? this._t('tb_unlock_hint', 'Unlock so it can be moved and resized again')
          : this._t('tb_lock_hint', 'Lock so it cannot be moved or resized by accident'),
        active: allLocked,
        onClick: () => this._toggleFlag(indices, 'locked'),
      })}
      ${this._tbButton({
        icon: allHidden ? mdiEyeOffOutline : mdiEyeOutline,
        label: allHidden
          ? this._t('tb_show_here', 'Show on {bp}').replace('{bp}', bp)
          : this._t('tb_hide_here', 'Hide on {bp}').replace('{bp}', bp),
        title: allHidden
          ? this._t('tb_show_here', 'Show on {bp}').replace('{bp}', bp)
          : this._t(
              'tb_hide_here_hint',
              'Hide on {bp}. Hidden cards stay visible, faded, while editing.'
            ).replace('{bp}', bp),
        active: allHidden,
        onClick: () => this._toggleFlag(indices, 'hidden'),
      })}
      ${indices.length > 1 && !oneGroup
        ? this._tbButton({
            icon: mdiGroup,
            label: this._t('tb_group', 'Group'),
            title: this._t('tb_group_hint', 'Group: select and move these cards together'),
            onClick: () => this._setGroupFor(indices, true),
          })
        : nothing}
      ${anyGrouped
        ? this._tbButton({
            icon: mdiUngroup,
            label: this._t('tb_ungroup', 'Ungroup'),
            onClick: () => this._setGroupFor(indices, false),
          })
        : nothing}
    `;
  }

  private _pinMeta(): Record<FreeSpacePin, { icon: string; label: string }> {
    return {
      left: { icon: mdiFormatHorizontalAlignLeft, label: this._t('tb_pin_left', 'Pin left') },
      center: { icon: mdiFormatHorizontalAlignCenter, label: this._t('tb_pin_center', 'Pin center') },
      right: { icon: mdiFormatHorizontalAlignRight, label: this._t('tb_pin_right', 'Pin right') },
      stretch: {
        icon: mdiArrowExpandHorizontal,
        label: this._t('tb_pin_stretch', 'Stretch with the screen'),
      },
    };
  }

  private _renderMultiTools() {
    const sel = this._selection;
    const picked = sel.map(i => this._layouts[i]).filter(Boolean) as FreeSpaceCardLayout[];
    const pins = new Set(picked.map(l => l.pin ?? 'left'));
    const sharedPin = pins.size === 1 ? [...pins][0] : null;
    const pinsActive = this._preferFullWidth();
    const pinNote = pinsActive
      ? ''
      : ` ${this._t('tb_pin_inactive', '(takes effect when Full width is on in Hub → Home)')}`;
    const pinMeta = this._pinMeta();
    const aligns: Array<[FreeSpaceAlign, string, string]> = [
      ['left', mdiAlignHorizontalLeft, this._t('tb_align_left', 'Align left')],
      ['center', mdiAlignHorizontalCenter, this._t('tb_align_center', 'Align center')],
      ['right', mdiAlignHorizontalRight, this._t('tb_align_right', 'Align right')],
      ['top', mdiAlignVerticalTop, this._t('tb_align_top', 'Align top')],
      ['middle', mdiAlignVerticalCenter, this._t('tb_align_middle', 'Align middle')],
      ['bottom', mdiAlignVerticalBottom, this._t('tb_align_bottom', 'Align bottom')],
    ];
    const canDistribute = sel.length >= 3;
    const toCanvas = this._alignTarget === 'canvas';
    const shownAligns = toCanvas ? aligns.filter(([a]) => a !== 'middle' && a !== 'bottom') : aligns;

    return html`
      <span class="tb-sep"></span>
      <span class="tb-count">
        ${this._t('tb_selected', '{count} selected').replace('{count}', String(sel.length))}
      </span>
      <span class="tb-sep"></span>
      <div class="tb-segment" role="radiogroup" aria-label=${this._t('tb_align_to', 'Align to')}>
        ${this._tbButton({
          icon: mdiSelectionDrag,
          label: this._t('tb_align_selection', 'Selection'),
          title: this._t('tb_align_selection_hint', 'Line the cards up with each other'),
          active: !toCanvas,
          onClick: () => (this._alignTarget = 'selection'),
        })}
        ${this._tbButton({
          icon: mdiViewDashboardOutline,
          label: this._t('tb_align_canvas', 'Canvas'),
          title: this._t(
            'tb_align_canvas_hint',
            'Move the cards together against the canvas, keeping their spacing'
          ),
          active: toCanvas,
          onClick: () => (this._alignTarget = 'canvas'),
        })}
      </div>
      <div class="tb-group" aria-label=${this._t('tb_align', 'Align')}>
        ${shownAligns.map(([a, icon, label]) =>
          this._tbButton({ icon, label, onClick: () => this._alignSelection(a) })
        )}
      </div>
      <span class="tb-sep"></span>
      <div class="tb-group ${canDistribute ? '' : 'muted'}" aria-label=${this._t('tb_distribute', 'Distribute')}>
        ${this._tbButton({
          icon: mdiDistributeHorizontalCenter,
          label: this._t('tb_distribute_h', 'Distribute horizontally'),
          title: canDistribute
            ? this._t('tb_distribute_h', 'Distribute horizontally')
            : this._t('tb_distribute_need', 'Select 3 or more cards to distribute'),
          onClick: () => canDistribute && this._distributeSelection('horizontal'),
        })}
        ${this._tbButton({
          icon: mdiDistributeVerticalCenter,
          label: this._t('tb_distribute_v', 'Distribute vertically'),
          title: canDistribute
            ? this._t('tb_distribute_v', 'Distribute vertically')
            : this._t('tb_distribute_need', 'Select 3 or more cards to distribute'),
          onClick: () => canDistribute && this._distributeSelection('vertical'),
        })}
      </div>
      <span class="tb-sep"></span>
      <div
        class="tb-group ${pinsActive ? '' : 'muted'}"
        role="radiogroup"
        aria-label=${this._t('tb_pin', 'Horizontal pin')}
      >
        ${FREESPACE_PINS.map(p =>
          this._tbButton({
            icon: pinMeta[p].icon,
            label: pinMeta[p].label,
            title: `${pinMeta[p].label}${pinNote}`,
            active: sharedPin === p,
            onClick: () => this._pinSelection(p),
          })
        )}
      </div>
      <span class="tb-sep"></span>
      <div class="tb-group">${this._cardStateButtons(sel)}</div>
      <span class="tb-sep"></span>
      <div class="tb-group">
        ${this._resetDesktopButton()}
        ${this._tbButton({
          icon: mdiContentDuplicate,
          label: this._t('tb_duplicate', 'Duplicate'),
          title: this._t('tb_duplicate_hint', 'Duplicate (Ctrl+D)'),
          onClick: () => void this._duplicate([...this._selection]),
        })}
        ${this._tbButton({
          icon: mdiContentCopy,
          label: this._t('tb_copy', 'Copy'),
          title: this._t('tb_copy_hint', 'Copy (Ctrl+C). Paste with Ctrl+V, also in another FreeSpace view.'),
          onClick: () => this._copy([...this._selection]),
        })}
        ${this._tbButton({
          icon: mdiDelete,
          label: this._t('tb_delete', 'Delete'),
          danger: true,
          onClick: () => void this._deleteSelection(),
        })}
      </div>
    `;
  }

  private _historyButtons() {
    void this._historyTick;
    // In UC Studio, Undo and Redo live in Studio's top bar and cover every edit.
    if (this._hosted()) return this._viewTools();
    return html`
      <div class="tb-group" aria-label=${this._t('tb_history', 'History')}>
        ${this._tbButton({
          icon: mdiUndo,
          label: this._t('tb_undo', 'Undo'),
          title: this._t('tb_undo_hint', 'Undo (Ctrl+Z)'),
          disabled: !this._history.canUndo,
          onClick: () => void this._undoRedo('undo'),
        })}
        ${this._tbButton({
          icon: mdiRedo,
          label: this._t('tb_redo', 'Redo'),
          title: this._t('tb_redo_hint', 'Redo (Ctrl+Shift+Z)'),
          disabled: !this._history.canRedo,
          onClick: () => void this._undoRedo('redo'),
        })}
      </div>
      <span class="tb-sep"></span>
      ${this._viewTools()}
    `;
  }

  /** Select several, Layers, zoom and the shortcuts sheet: always in the toolbar. */
  private _viewTools() {
    const canZoom = !this._useStacked() && !this._following;
    return html`
      <div class="tb-group" aria-label=${this._t('tb_view_tools', 'View')}>
        ${!this._useStacked()
          ? this._tbButton({
              icon: mdiHandBackRightOutline,
              label: this._t('tb_hand', 'Hand'),
              title: this._t(
                'tb_hand_hint',
                'Hand (H): drag to move around the canvas without moving cards. Or hold Space while dragging.'
              ),
              active: this._handMode,
              onClick: () => this._setHandMode(!this._handMode),
            })
          : nothing}
        ${this._editingAllowed()
          ? this._tbButton({
              icon: mdiCheckboxMultipleMarkedOutline,
              label: this._t('tb_multi_select', 'Select several'),
              title: this._t(
                'tb_multi_select_hint',
                'Select several: tap cards to add or remove them, or drag on empty space to draw a box. Handy on touch screens.'
              ),
              active: this._multiMode,
              onClick: () => this._setMultiMode(!this._multiMode),
            })
          : nothing}
        ${this._tbButton({
          icon: mdiGrid,
          label: this._t('tb_canvas', 'Canvas'),
          title: this._t('tb_canvas_hint', 'Canvas: guides, grid size and wallpaper while editing'),
          active: this._canvasOpen,
          onClick: () => (this._canvasOpen = !this._canvasOpen),
        })}
        ${this._hosted()
          ? nothing
          : this._tbButton({
              icon: mdiLayersOutline,
              label: this._t('tb_layers', 'Layers'),
              title: this._t('tb_layers_hint', 'Layers: every card in stacking order'),
              active: this._layersOpen,
              onClick: () => this._toggleLayers(),
            })}
        ${canZoom
          ? html`
              ${this._tbButton({
                icon: mdiMagnifyMinusOutline,
                label: this._t('tb_zoom_out', 'Zoom out'),
                title: this._t('tb_zoom_out_hint', 'Zoom out (Ctrl+-)'),
                disabled: this._scale <= ZOOM_MIN + 0.001,
                onClick: () => this._zoomBy(1 / ZOOM_STEP),
              })}
              <button
                type="button"
                class="tb-btn tb-zoom ${this._zoom !== 1 ? 'active' : ''}"
                title=${this._t('tb_zoom_fit_hint', 'Fit to the window (Ctrl+0). Ctrl+1 shows true size.')}
                aria-label=${this._t('tb_zoom_fit', 'Fit to window')}
                @click=${() => (this._zoom = 1)}
              >
                ${Math.round(this._scale * 100)}%
              </button>
              ${this._tbButton({
                icon: mdiMagnifyPlusOutline,
                label: this._t('tb_zoom_in', 'Zoom in'),
                title: this._t('tb_zoom_in_hint', 'Zoom in (Ctrl++). Ctrl + scroll or pinch also zooms.'),
                disabled: this._scale >= ZOOM_MAX - 0.001,
                onClick: () => this._zoomBy(ZOOM_STEP),
              })}
            `
          : nothing}
        ${this._tbButton({
          icon: mdiKeyboardOutline,
          label: this._t('tb_shortcuts', 'Keyboard shortcuts'),
          title: this._t('tb_shortcuts_hint', 'Keyboard shortcuts (?)'),
          active: this._shortcutsOpen,
          onClick: () => (this._shortcutsOpen = !this._shortcutsOpen),
        })}
      </div>
      <span class="tb-sep"></span>
    `;
  }

  /** "Copy layout from": a button that opens one chip per other screen size. */
  private _copyFromTools() {
    const sources = this._copySources();
    if (!sources.length || !this._discoverable || !this.lovelace?.saveConfig) return nothing;
    const toLabel = this._t(`bp_${this._editBreakpoint}`, BREAKPOINT_SPECS[this._editBreakpoint].label);
    return html`
      <span class="tb-sep"></span>
      <div class="tb-group" aria-label=${this._t('copy_from', 'Copy layout from')}>
        ${this._tbButton({
          icon: mdiContentCopy,
          label: this._t('copy_from', 'Copy layout from'),
          title: this._t('copy_from_hint', 'Give {bp} the same layout as another screen size').replace(
            '{bp}',
            toLabel
          ),
          active: this._copyFromOpen,
          showLabel: !this._copyFromOpen,
          onClick: () => (this._copyFromOpen = !this._copyFromOpen),
        })}
        ${this._copyFromOpen
          ? sources.map(bp =>
              this._tbButton({
                icon: BP_ICONS[bp],
                label: this._t(`bp_${bp}`, BREAKPOINT_SPECS[bp].label),
                title: this._t('copy_from_choice', 'Copy the {from} layout to {to}')
                  .replace('{from}', this._t(`bp_${bp}`, BREAKPOINT_SPECS[bp].label))
                  .replace('{to}', toLabel),
                showLabel: true,
                onClick: () => void this._copyLayoutFrom(bp),
              })
            )
          : nothing}
      </div>
    `;
  }

  private _renderToolbar() {
    if (!this._editMode() || !this._discoverable) return nothing;
    const active = this._editBreakpoint;
    const editing = this._editingAllowed();
    const idx = editing ? this._selected : null;
    const selectedLayout = idx !== null ? this._layouts[idx] : undefined;
    const multi = editing && this._selection.length > 1;
    const custom = this._isCustom(active);

    // In UC Studio these tools live in Studio's own top bar: nothing floats over the cards.
    if (this._hosted()) {
      return html`<div class="tb-wrap hosted">
        ${this._canvasOpen ? this._renderCanvasPanel() : nothing}
      </div>`;
    }
    return html`
      <div class="tb-wrap">
      <div class="toolbar" role="toolbar" aria-label=${this._t('toolbar', 'FreeSpace tools')}>
        ${this._historyButtons()}
        <div
          class="tb-group"
          role="radiogroup"
          aria-label=${this._t('breakpoints', 'Breakpoints')}
          ?hidden=${this._hosted()}
        >
          ${FREESPACE_BREAKPOINTS.map(bp => {
            const spec = BREAKPOINT_SPECS[bp];
            return this._tbButton({
              icon: BP_ICONS[bp],
              label: this._t(`bp_${bp}`, spec.label),
              title: `${spec.label} (≥ ${spec.minWidth}px)`,
              active: bp === active,
              showLabel: true,
              onClick: () => this._setEditBreakpoint(bp),
            });
          })}
        </div>
        ${active !== 'desktop'
          ? html`
              <span class="tb-sep"></span>
              <div
                class="tb-segment"
                role="radiogroup"
                aria-label=${this._t('bp_layout', '{bp} layout').replace('{bp}', BREAKPOINT_SPECS[active].label)}
              >
                ${this._tbButton({
                  icon: mdiMonitor,
                  label: this._t('use_desktop', 'Use Desktop'),
                  title: this._t(
                    'use_desktop_hint',
                    'Show the Desktop layout, shrunk and centered to fit this screen size.'
                  ),
                  active: !custom,
                  showLabel: true,
                  onClick: () => void this._setBreakpointMode('desktop'),
                })}
                ${this._tbButton({
                  icon: mdiPencil,
                  label: this._t('custom_layout', 'Custom'),
                  title: this._t('custom_layout_hint', 'Arrange this screen size on its own'),
                  active: custom,
                  showLabel: true,
                  onClick: () => void this._setBreakpointMode('custom'),
                })}
              </div>
            `
          : nothing}
        ${this._copyFromTools()}
        ${multi && !this._hosted()
          ? this._renderMultiTools()
          : idx !== null && selectedLayout && !this._hosted()
          ? this._renderSelectionTools(idx, selectedLayout)
          : html`
              <span class="tb-sep"></span>
              <div class="tb-group">
                ${this._options.grid > 0
                  ? this._tbButton({
                      icon: mdiMagnet,
                      label: this._t('tb_snap', 'Snap to grid'),
                      active: this._snapOn,
                      showLabel: true,
                      onClick: () => {
                        this._snapOn = !this._snapOn;
                        writeSnapPreference(this._snapOn);
                      },
                    })
                  : nothing}
                ${this._editingAllowed() && !this._hosted()
                  ? this._tbButton({
                      icon: mdiPlus,
                      label: this._t('add_card', 'Add card'),
                      showLabel: true,
                      onClick: () => this._addCard(),
                    })
                  : nothing}
                ${this._editingAllowed() && !this._hosted() && (void this._clipTick, readClipboard())
                  ? this._tbButton({
                      icon: mdiContentPaste,
                      label: this._t('tb_paste', 'Paste'),
                      title: this._t('tb_paste_hint', 'Paste the copied cards (Ctrl+V)'),
                      showLabel: true,
                      onClick: () => void this._paste(),
                    })
                  : nothing}
              </div>
              ${editing && !this._hosted()
                ? html`<span class="tb-meta">
                    ${this._multiMode
                      ? this._t('tb_multi_mode_hint', 'Tap cards to add them, or drag on empty space')
                      : this._t('tb_multi_hint', 'Shift-click or drag on empty space to select several')}
                  </span>`
                : nothing}
            `}
      </div>
      ${this._layersOpen && !this._hosted() ? this._renderLayers() : nothing}
      ${this._canvasOpen ? this._renderCanvasPanel() : nothing}
      </div>
    `;
  }

  /** Layers panel: every card from the top layer down, with hide and lock. */
  private _renderLayers() {
    const editing = this._editingAllowed();
    const view = this._viewConfig();
    const configs = Array.isArray(view.cards) ? view.cards : [];
    let order = layerOrder(this._layouts);
    const drag = this._layerDrag;
    if (drag) {
      order = order.filter(i => i !== drag.card);
      order.splice(drag.over, 0, drag.card);
    }
    const bp = BREAKPOINT_SPECS[this._activeBreakpoint()].label;
    return html`
      <div class="layers" role="region" aria-label=${this._t('tb_layers', 'Layers')}>
        <div class="layers-head">
          <span>${this._t('tb_layers', 'Layers')}</span>
          <button
            type="button"
            class="layer-btn"
            aria-label=${this._t('close', 'Close')}
            title=${this._t('close', 'Close')}
            @click=${() => this._toggleLayers()}
          >
            ${this._icon(mdiClose)}
          </button>
        </div>
        ${order.length
          ? html`<ol>
              ${order.map((i, pos) => {
                const l = this._layouts[i];
                if (!l) return nothing;
                const label = cardLabel(configs[i], this.hass?.states);
                const off = this._offCanvas(l);
                const tags = [
                  l.hidden ? this._t('badge_hidden', 'Hidden') : '',
                  off ? this._t('layer_off_canvas', 'Off canvas') : '',
                  l.group ? this._t('layer_grouped', 'Grouped') : '',
                ].filter(Boolean);
                return html`<li
                  class="layer ${this._selection.includes(i) ? 'selected' : ''} ${drag?.card === i
                    ? 'dragging'
                    : ''} ${l.hidden ? 'faded' : ''}"
                  @click=${(e: MouseEvent) => this._selectFromLayers(i, e)}
                  @dblclick=${() => editing && this._editCard(i)}
                >
                  ${editing
                    ? html`<span
                        class="layer-grip"
                        role="button"
                        tabindex="0"
                        aria-label=${this._t('layer_move', 'Drag to change the layer order (or use the arrow keys)')}
                        title=${this._t('layer_move', 'Drag to change the layer order (or use the arrow keys)')}
                        @pointerdown=${(e: PointerEvent) => this._onLayerGripDown(e, i, pos)}
                        @pointermove=${(e: PointerEvent) => this._onLayerGripMove(e)}
                        @pointerup=${(e: PointerEvent) => this._onLayerGripUp(e)}
                        @pointercancel=${(e: PointerEvent) => this._onLayerGripUp(e)}
                        @keydown=${(e: KeyboardEvent) => this._onLayerGripKey(e, i, pos)}
                        @click=${(e: Event) => e.stopPropagation()}
                        >${this._icon(mdiDragVertical)}</span
                      >`
                    : nothing}
                  <span class="layer-text">
                    <span class="layer-name">${label.name}</span>
                    <span class="layer-type"
                      >${label.type}${tags.length
                        ? html`${label.type ? ' · ' : ''}<span class="layer-tag">${tags.join(' · ')}</span>`
                        : nothing}</span
                    >
                  </span>
                  ${off && editing
                    ? html`<button
                        type="button"
                        class="layer-btn"
                        title=${this._t('layer_bring_back', 'Move onto the canvas')}
                        aria-label=${this._t('layer_bring_back', 'Move onto the canvas')}
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._bringIntoView(i);
                        }}
                      >
                        ${this._icon(mdiImageFilterCenterFocus)}
                      </button>`
                    : nothing}
                  <button
                    type="button"
                    class="layer-btn ${l.hidden ? 'on' : ''}"
                    ?disabled=${!editing}
                    aria-pressed=${l.hidden ? 'true' : 'false'}
                    title=${l.hidden
                      ? this._t('tb_show_here', 'Show on {bp}').replace('{bp}', bp)
                      : this._t('tb_hide_here', 'Hide on {bp}').replace('{bp}', bp)}
                    aria-label=${l.hidden
                      ? this._t('tb_show_here', 'Show on {bp}').replace('{bp}', bp)
                      : this._t('tb_hide_here', 'Hide on {bp}').replace('{bp}', bp)}
                    @click=${(e: Event) => {
                      e.stopPropagation();
                      this._toggleFlag([i], 'hidden');
                    }}
                  >
                    ${this._icon(l.hidden ? mdiEyeOffOutline : mdiEyeOutline)}
                  </button>
                  <button
                    type="button"
                    class="layer-btn ${l.locked ? 'on' : ''}"
                    ?disabled=${!editing}
                    aria-pressed=${l.locked ? 'true' : 'false'}
                    title=${l.locked ? this._t('tb_unlock', 'Unlock') : this._t('tb_lock', 'Lock')}
                    aria-label=${l.locked ? this._t('tb_unlock', 'Unlock') : this._t('tb_lock', 'Lock')}
                    @click=${(e: Event) => {
                      e.stopPropagation();
                      this._toggleFlag([i], 'locked');
                    }}
                  >
                    ${this._icon(l.locked ? mdiLock : mdiLockOpenVariantOutline)}
                  </button>
                </li>`;
              })}
            </ol>`
          : html`<p class="hint">${this._t('empty', 'Add a card to start building.')}</p>`}
      </div>
    `;
  }

  /** Keyboard shortcuts sheet (? key or the toolbar button). */
  private _renderShortcuts() {
    if (!this._shortcutsOpen || !this._editMode()) return nothing;
    const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
    const mod = mac ? '⌘' : 'Ctrl';
    const k = (...keys: string[]) => keys.map((key, n) => html`${n ? ' + ' : ''}<kbd>${key}</kbd>`);
    const rows: Array<[unknown, string]> = [
      [k(mod, 'Z'), this._t('sc_undo', 'Undo')],
      [html`${k(mod, 'Shift', 'Z')} / ${k(mod, 'Y')}`, this._t('sc_redo', 'Redo')],
      [k(mod, 'C'), this._t('sc_copy', 'Copy the selected cards')],
      [k(mod, 'X'), this._t('sc_cut', 'Cut the selected cards')],
      [k(mod, 'V'), this._t('sc_paste', 'Paste (also works in another FreeSpace view)')],
      [k(mod, 'D'), this._t('sc_duplicate', 'Duplicate the selected cards')],
      [k(mod, 'A'), this._t('sc_select_all', 'Select every card')],
      [k('Shift'), this._t('sc_shift_click', 'Hold while clicking to add or remove a card')],
      [k('Delete'), this._t('sc_delete', 'Delete the selected cards')],
      [html`${k('←')} ${k('↑')} ${k('→')} ${k('↓')}`, this._t('sc_nudge', 'Nudge 1px (hold Shift for 10px)')],
      [html`${k('[')} / ${k(']')}`, this._t('sc_layer', 'Send backward / bring forward')],
      [k('Enter'), this._t('sc_edit', 'Edit the selected card')],
      [k('Esc'), this._t('sc_escape', 'Deselect')],
      [html`${k(mod, '+')} / ${k(mod, '-')}`, this._t('sc_zoom', 'Zoom in / out (or Ctrl + scroll)')],
      [k(mod, '0'), this._t('sc_zoom_fit', 'Fit to the window')],
      [k(mod, '1'), this._t('sc_zoom_100', 'True size (100%)')],
      [k('H'), this._t('sc_hand', 'Hand tool on / off: drag to move around the canvas')],
      [html`${k('Space')} + ${this._t('sc_drag', 'drag')}`, this._t('sc_space_pan', 'Move around the canvas while held')],
      [k('?'), this._t('sc_help', 'Show this list')],
    ];
    return html`<div
      class="shortcuts-backdrop"
      @click=${(e: Event) => {
        if (e.target === e.currentTarget) this._shortcutsOpen = false;
      }}
    >
      <div class="shortcuts" role="dialog" aria-modal="true" aria-label=${this._t('tb_shortcuts', 'Keyboard shortcuts')}>
        <div class="shortcuts-head">
          <span>${this._t('tb_shortcuts', 'Keyboard shortcuts')}</span>
          <button
            type="button"
            class="layer-btn"
            aria-label=${this._t('close', 'Close')}
            @click=${() => (this._shortcutsOpen = false)}
          >
            ${this._icon(mdiClose)}
          </button>
        </div>
        <dl>
          ${rows.map(([keys, what]) => html`<dt>${keys}</dt><dd>${what}</dd>`)}
        </dl>
      </div>
    </div>`;
  }

  /** Dashed lines from the selected card to the edge(s) it is pinned to. */
  private _renderPinLines() {
    if (!this._editMode() || this._selected === null || this._selection.length > 1) return nothing;
    const l = this._layouts[this._selected];
    if (!l?.pin || l.pin === 'left') return nothing;
    const W = this._artboardWidth;
    const midY = l.y + l.h / 2;
    const toLeft = html`<div class="pin-line" style="left:0;width:${Math.max(0, l.x)}px;top:${midY}px"></div>`;
    const toRight = html`<div
      class="pin-line"
      style="left:${l.x + l.w}px;width:${Math.max(0, W - l.x - l.w)}px;top:${midY}px"
    ></div>`;
    if (l.pin === 'right') return toRight;
    if (l.pin === 'stretch') return html`${toLeft}${toRight}`;
    return html`<div
      class="pin-line vertical"
      style="left:${W / 2}px;top:${l.y - 12}px;height:${l.h + 24}px"
    ></div>`;
  }

  /**
   * URL for a background image setting. Images picked or uploaded through Home
   * Assistant's media picker are `media-source://` ids and are resolved once.
   */
  private _backgroundUrl(image: string | undefined): string | undefined {
    if (!image || !isMediaSourceId(image)) return image;
    const known = this._mediaUrls.get(image);
    if (known) return known;
    if (!this._mediaPending.has(image) && this.hass?.callWS) {
      this._mediaPending.add(image);
      this.hass
        .callWS({ type: 'media_source/resolve_media', media_content_id: image })
        .then((res: { url?: string }) => {
          if (res?.url) {
            const url = this.hass?.hassUrl ? this.hass.hassUrl(res.url) : res.url;
            this._mediaUrls.set(image, url);
            this.requestUpdate();
          }
        })
        .catch((err: unknown) => fsWarn('[FreeSpace] background image not found', image, err))
        .finally(() => this._mediaPending.delete(image));
    }
    return undefined;
  }

  /** Canvas background (`freespace.background`), drawn behind every card. */
  private _renderBackground() {
    const bg = this._options.background;
    if (!bg) return nothing;
    const bp = this._following ? 'desktop' : this._activeBreakpoint();
    const image = this._backgroundUrl(backgroundImageFor(bg, bp));
    const color = cssColor(bg.color);
    // Following breakpoints draw Desktop coordinates, so use the Desktop canvas.
    const width = `${this._following ? effectiveCanvasWidth(this._options, 'desktop') : this._artboardWidth}px`;
    const size = BG_SIZE[bg.size];
    // Quotes and line breaks cannot break out of url("…").
    const safe = image?.replace(/["\\\n\r]/g, c => encodeURIComponent(c));
    return html`
      ${color
        ? html`<div class="canvas-bg" style=${styleMap({ width, background: color })}></div>`
        : nothing}
      ${safe
        ? html`<div
            class="canvas-bg-img"
            style=${styleMap({
              width,
              backgroundImage: `url("${safe}")`,
              backgroundSize: size.size,
              backgroundRepeat: size.repeat,
              backgroundPosition: bg.position,
              opacity: String(bg.opacity / 100),
            })}
          ></div>`
        : nothing}
    `;
  }

  /** Distances to the nearest cards while dragging or resizing one card. */
  private _renderGaps() {
    if (!this._gaps.length) return nothing;
    const font = `${Math.round(11 / (this._scale || 1))}px`;
    return this._gaps.map(g => {
      const mid = (g.from + g.to) / 2;
      const matched = this._equalGaps[g.axis];
      const eq = matched !== undefined && Math.abs(g.to - g.from - matched) < 1 ? 'equal' : '';
      const label = html`<div
        class="gap-label ${eq}"
        style="left:${g.axis === 'x' ? mid : g.at}px;top:${g.axis === 'x' ? g.at : mid}px;font-size:${font}"
      >
        ${Math.round(g.to - g.from)}
      </div>`;
      return g.axis === 'x'
        ? html`<div class="gap-line x ${eq}" style="left:${g.from}px;top:${g.at}px;width:${g.to - g.from}px"></div>
            ${label}`
        : html`<div class="gap-line y ${eq}" style="left:${g.at}px;top:${g.from}px;height:${g.to - g.from}px"></div>
            ${label}`;
    });
  }

  /** Empty view: a hint, plus starter layouts while editing. */
  private _renderEmpty() {
    const canStart = this._editingAllowed() && !!this.lovelace?.saveConfig;
    const meta: Record<StarterId, { title: string; desc: string }> = {
      wall: {
        title: this._t('starter_wall', 'Wall tablet'),
        desc: this._t('starter_wall_desc', 'Fills the screen, no scrolling'),
      },
      phone: {
        title: this._t('starter_phone', 'Phone home'),
        desc: this._t('starter_phone_desc', 'With its own Phone layout'),
      },
      desktop: {
        title: this._t('starter_desktop', 'Desktop overview'),
        desc: this._t('starter_desktop_desc', 'Camera, lights and climate'),
      },
    };
    return html`<div class="empty">
      ${canStart
        ? html`
            ${this._t('empty_starters', 'Add a card to start building, or begin with a starter layout:')}
            <div class="starters">
              ${STARTER_IDS.map(
                id => html`<button type="button" class="starter" @click=${() => void this._applyStarter(id)}>
                  ${this._icon(STARTER_ICONS[id])}
                  <strong>${meta[id].title}</strong>
                  <span>${meta[id].desc}</span>
                </button>`
              )}
            </div>
          `
        : this._t('empty', 'Add a card to start building.')}
    </div>`;
  }

  protected override render() {
    const editMode = this._editMode();
    const stacked = this._useStacked();
    const editingAllowed = this._editingAllowed();
    const view = this._viewConfig();
    const sectionCardCount = countSectionCards(view);
    const order = stacked ? stackOrder(this._layouts) : this._layouts.map((_, i) => i);

    return html`
      <div class="grid-layer" aria-hidden="true" style=${styleMap(this._guideStyle())}></div>
      ${this.badges?.length
        ? html`<div class="badges">${this.badges.map(b => b)}</div>`
        : nothing}

      ${this._renderToolbar()}

      ${editMode && sectionCardCount > 0
        ? html`
            <div class="banner">
              <span>
                ${this._t(
                  'import_sections',
                  'This view still has {count} cards in Sections. Import them into FreeSpace?'
                ).replace('{count}', String(sectionCardCount))}
              </span>
              <button type="button" @click=${() => this._importSections()}>
                ${this._t('import_sections_action', 'Import sections')}
              </button>
            </div>
          `
        : nothing}

      ${editMode && !this._connectInstalled
        ? html`
            <p class="hint">
              ${
                // Connect's sidebar pages exist as soon as it is installed; the
                // integration itself still has to be added before cards can move.
                this.hass?.panels?.['uc-studio'] || this.hass?.panels?.['ultra-card-hub']
                  ? html`${this._t(
                        'connect_not_added',
                        'Ultra Card Connect is installed but not added yet. Add it to arrange FreeSpace cards (no account needed).'
                      )}
                      <a href="/config/integrations/dashboard/add?domain=ultra_card_pro_cloud"
                        >${this._t('connect_add', 'Add Ultra Card Connect')}</a
                      >`
                  : this._t('requires_connect', 'Install Ultra Card Connect to arrange FreeSpace cards.')
              }
            </p>
          `
        : nothing}

      ${editMode && stacked && !this._hosted()
        ? html`
            <p class="hint">
              ${this._t(
                'narrow_hint',
                'Phone is using the Desktop layout, stacked for readability. Choose Custom in the toolbar to arrange a Phone layout.'
              )}
            </p>
          `
        : nothing}

      ${editMode && this._following && this._discoverable
        ? html`
            <p class="hint">
              ${this._t(
                'follow_hint',
                '{bp} is using the Desktop layout, shrunk to fit. Choose Custom in the toolbar to arrange {bp} on its own.'
              ).replace(/\{bp\}/g, BREAKPOINT_SPECS[this._activeBreakpoint()].label)}
            </p>
          `
        : nothing}

      ${editMode && editingAllowed && !this._hosted()
        ? html`
            <p class="hint">
              ${this._t(
                'select_hint',
                'Click to select, Shift-click or drag on empty space to select several. Double-click to edit. Right-click for the card menu.'
              )}
              ${this._devicePreview
                ? ` ${this._t(
                    'device_preview_hint',
                    'Showing {bp} at true size. Dashed lines mark the device edges.'
                  ).replace('{bp}', BREAKPOINT_SPECS[this._activeBreakpoint()].label)}`
                : this._showWidthBounds
                  ? ` ${this._t(
                      'width_bounds_hint',
                      'Dashed lines mark the design canvas width (Hub → Home → Full width is off).'
                    )}`
                  : ''}${
                this._showWidthBounds && this._cardsOutsideWidthBounds()
                  ? ` ${this._t(
                      'outside_bounds_hint',
                      'Some cards sit outside the lines. They still work; drag them back to keep them inside the canvas.'
                    )}`
                  : ''
              }
            </p>
          `
        : nothing}

      <div
        class="viewport"
        @wheel=${this._onViewportWheel}
        @pointerdown=${{ handleEvent: this._onViewportPointerDownCapture, capture: true }}
        @click=${{ handleEvent: this._onViewportClickCapture, capture: true }}
      >
        ${editMode && this._showWidthBounds
          ? html`
              <div
                class="width-bound visible"
                style="left:${this._frameLeft}px"
                title=${this._t('width_bound', 'Design canvas edge')}
              ></div>
              <div
                class="width-bound visible"
                style="left:${this._frameLeft + this._frameWidth}px"
                title=${this._t('width_bound', 'Design canvas edge')}
              ></div>
            `
          : nothing}
        <div
          class="artboard ${stacked ? 'stacked' : ''} ${this._following ? 'following' : ''} ${editMode && this._devicePreview && !this._following ? 'device-preview' : ''} ${editMode && this._showWidthBounds && !this._following ? 'width-bounds' : ''}"
          style=${stacked
            ? ''
            : `width:${this._artboardWidth}px;height:${this._artboardHeight}px;transform:scale(${this._scale});left:${this._artboardOffsetX}px`}
          @pointerdown=${this._onArtboardPointerDown}
        >
          ${!stacked ? this._renderBackground() : nothing}
          ${!this.cards?.length
            ? this._renderEmpty()
            : order.map(i => {
                const card = this.cards[i];
                if (!card) return nothing;
                const layout = this._layouts[i];
                if (!layout || (layout.hidden && !editMode)) return nothing;
                return html`
                  <uc-freespace-item
                    .card=${card}
                    .layout=${layout}
                    .cardIndex=${i}
                    .editMode=${editMode}
                    .editingAllowed=${editingAllowed}
                    .selected=${this._selection.includes(i)}
                    .stacked=${stacked}
                    .scale=${this._scale}
                    .hosted=${this._hosted()}
                    .language=${this._lang()}
                    @focus=${() => {
                      if (!this._selection.includes(i)) this._selected = i;
                    }}
                  ></uc-freespace-item>
                `;
              })}
          ${!stacked && (this._guides.vertical.length || this._guides.horizontal.length)
            ? html`
                <div class="guides">
                  ${this._guides.vertical.map(
                    x => html`<div class="guide-v" style="left:${x}px"></div>`
                  )}
                  ${this._guides.horizontal.map(
                    y => html`<div class="guide-h" style="top:${y}px"></div>`
                  )}
                </div>
              `
            : nothing}
          ${!stacked ? this._renderPinLines() : nothing}
          ${!stacked ? this._renderGaps() : nothing}
          ${this._marquee
            ? html`<div
                class="marquee"
                style="left:${this._marquee.left}px;top:${this._marquee.top}px;width:${this._marquee.right -
                this._marquee.left}px;height:${this._marquee.bottom - this._marquee.top}px"
              ></div>`
            : nothing}
        </div>
      </div>

      ${editingAllowed
        ? html`
            <button
              type="button"
              class="fab"
              aria-label=${this._t('add_card', 'Add card')}
              @click=${() => this._addCard()}
            >
              <svg viewBox="0 0 24 24"><path d=${mdiPlus}></path></svg>
            </button>
          `
        : nothing}
      ${this._renderShortcuts()}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    [FREESPACE_IMPL_TAG]: UltraFreeSpaceViewImpl;
  }
}

// Ensure the item tag is defined when this chunk loads.
void FREESPACE_ITEM_TAG;
