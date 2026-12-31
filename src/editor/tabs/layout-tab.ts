import { LitElement, html, TemplateResult, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { keyed } from 'lit/directives/keyed.js';
import { repeat } from 'lit/directives/repeat.js';
import type { HomeAssistant } from '../../ha/types';
import {
  UltraCardConfig,
  CardRow,
  CardColumn,
  CardModule,
  TextModule,
  SeparatorModule,
  ImageModule,
  BarModule,
  LayoutConfig,
  DeviceBreakpoint,
} from '../../types';
import '../../components/uc-breakpoint-preview';
import { PREVIEW_WIDTHS } from '../../components/uc-breakpoint-preview';
import '../../services/uc-responsive-design-service';
import '../../components/ultra-color-picker';
import { getModuleRegistry, type ModuleManifest } from '../../modules/module-registry';
import { getModuleFamily } from '../../modules/module-families';
import { syncGeneralEditWithDesign } from '../../utils/uc-general-design-sync';
import '../uc-module-variant-switcher';
import { BaseUltraModule } from '../../modules/base-module';
import { cleanupExternalCardCache } from '../../modules/external-card-module';
import { UcHoverEffectsService } from '../../services/uc-hover-effects-service';
// Module settings tab elements are defined here (editor chunk). Modules and the
// src/tabs shims only render the tags, so none of this reaches ultra-card.js.
import '../global-design-tab';
import '../global-logic-tab-element';
import '../global-actions-tab-element';
import { DesignProperties } from '../global-design-tab';
import { GlobalLogicTab } from '../../tabs/global-logic-tab';
import '../../services/logic-service';
import {
  ucEditorOnboardingService,
  type OnboardingState,
} from '../../services/uc-editor-onboarding-service';
import '../uc-editor-onboarding';
import type { OnboardingAction } from '../uc-editor-onboarding';
import '../../utils/image-upload';
import { localize } from '../../localize/localize';
import { ucConfirmService } from '../../services/uc-confirm-service';
import { moduleDocsSlug, openHubDocs } from '../../panels/hub-navigation';
import { layoutTabStyles, POPUP_CLOSE_ANIMATION_MS } from './layout-tab.styles';
import {
  addColumn as addColumnMutation,
  addRow as addRowMutation,
  deleteColumn as deleteColumnMutation,
  deleteRow as deleteRowMutation,
  duplicateColumn as duplicateColumnMutation,
  duplicateRow as duplicateRowMutation,
} from '../layout/layout-mutations';
import { isChunkLoadError } from '../../utils/uc-chunk-load-error';
import { promoteToTopLayer } from '../../utils/uc-top-layer';
import { ucToastService } from '../../services/uc-toast-service';
import { fillStarterEntities, isUntouchedStarterLayout } from '../../utils/uc-starter-entities';
import {
  isLayoutModuleType,
  isValidLayoutDrop,
  resolveModuleList as resolveModuleListPure,
} from '../layout/layout-tree-helpers';
import { performLayoutMove, type LayoutMoveTarget } from '../layout/layout-tree-move-engine';
import {
  attachLayoutTreeMonitor,
  isPragmaticTreeDndEnabled,
  shouldSkipDragAutoExpand,
  rowTreeNodeData,
} from '../layout/layout-tree-dnd-bridge';
import {
  canMoveNestedChild,
  moveColumnSibling,
  moveModuleSibling,
  moveNestedChildSibling,
  moveRowSibling,
} from '../layout/layout-tree-keyboard-move';
import { treeDndNode } from '../utils/tree-dnd';

import { ucPresetsService } from '../../services/uc-presets-service';
import '../../services/directories-pro-presets-api';
import { ucFavoritesService } from '../../services/uc-favorites-service';
import { ucExportImportService } from '../../services/uc-export-import-service';
import '../../services/uc-custom-variables-service';
import { ucDashboardScannerService } from '../../services/uc-dashboard-scanner-service';
import { getPresetCardSettingsUpdates } from '../utils/preset-card-settings';
import { ucModulePreviewService } from '../../services/uc-module-preview-service';
import { ucCloudAuthService } from '../../services/uc-cloud-auth-service';
import { ucCloudSyncService } from '../../services/uc-cloud-sync-service';
import {
  ucExternalCardsService,
  normalizeNativeCardConfigType,
} from '../../services/uc-external-cards-service';
import { ucNativeCardsService } from '../../services/uc-native-cards-service';
import {
  PresetDefinition,
  FavoriteRow,
  ExportData,
  HoverEffectConfig,
  EntityMapping,
  EntityReference,
  PresetWizardApplyResult,
} from '../../types';
import '../../components/uc-favorite-dialog';
import '../../components/uc-variable-mapping-dialog';
import { findMissingVariables } from '../../utils/uc-template-processor';
import { buildAutoPresetWizard } from '../../utils/uc-preset-wizard-auto';
import '../../components/uc-import-dialog';
import '../../components/uc-entity-replace-dialog';
import { simpleEntityMapper } from '../../components/uc-simple-entity-mapper';
import '../../components/uc-preset-wizard-dialog';
import { presetWizardDialog } from '../../components/uc-preset-wizard-dialog';
import { entityDetector } from '../../services/uc-entity-detector';
import {
  scanPresetForRisks,
  type PresetRiskFindings,
  type PresetRiskItem,
} from '../../services/uc-preset-trust-scanner';
import { confirmUntrustedPreset } from '../../services/uc-preset-trust-dialog';
import { entityMapper } from '../../services/uc-entity-mapper';
import { ucWizardAdaptationEngine } from '../../services/uc-wizard-adaptation-engine';
import { CUSTOM_YAML_CARD_TYPE } from './layout-tab-constants';
import { patchModuleByIdInLayout } from '../../utils/uc-layout-patch-module';
import '../uc-module-selector-shell';
import '../uc-card-selector-tab';
import '../uc-presets-selector-tab';
import '../uc-favorites-selector-tab';
import '../uc-modules-selector-tab';
import '../uc-smart-selector-tab';
import '../../components/uc-template-cheatsheet';
import '../../components/uc-collapsible-sections';
import '../../panels/components/uc-hub-login-dialog';
import '../../panels/components/uc-hub-rate-dialog';
import '../../panels/components/uc-hub-submit-preset-dialog';
import type { SubmitPresetDialogPayload } from '../../panels/components/uc-hub-submit-preset-dialog';
import { UcFormUtils } from '../../utils/uc-form-utils';
import '../../components/uc-spinner';

/** One entry in a tree node's "..." menu. */
type OverflowMenuItem = {
  icon: string;
  label: string;
  action: () => void;
  destructive?: boolean | undefined;
  disabled?: boolean | undefined;
};

/** Node kinds the tree-view drag and drop can target (mirrors `data-drop-type`). */
type TreeDropType = 'row' | 'column' | 'module' | 'layout' | 'nested-layout' | 'layout-child';
type TreeInsertEdge = 'before' | 'after' | 'inside';
/** Result of resolving a pointer position to an insertion point in the tree. */
interface TreeDropResolution {
  /** Type of the node the drop indices are read from. */
  type: TreeDropType;
  /** Node the indicator / gap attaches to (a sibling or child of the hovered node is possible). */
  element: HTMLElement;
  edge: TreeInsertEdge;
}
/** Source kinds that behave like a module (can be dropped into columns and layouts). */
const MODULE_LIKE_DRAG_TYPES = new Set([
  'module',
  'layout-child',
  'nested-child',
  'deep-nested-child',
  'path-child',
  'tabs-section-child',
]);
const TREE_DROP_NODE_SELECTOR =
  '.tree-row, .tree-column, .tree-module, .tree-layout-module, .tree-layout-child, .tree-nested-layout, .tree-deep-child, [data-drop-type]';

/**
 * Key for tree rows, columns and modules. Keyed lists keep focus and open menus
 * on the right item after a reorder; plain .map() reused DOM by position.
 */
function treeItemKey(item: { id?: string } | undefined, index: number): string {
  return item?.id ? `id:${item.id}` : `i:${index}`;
}

@customElement('ultra-layout-tab')
export class LayoutTab extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public config!: UltraCardConfig;
  @property({ attribute: false }) public cloudUser: any | null | undefined;
  @property({ type: Boolean }) public isFullScreen = false;
  /** Set by UC Studio: a card that holds one module shows that module's settings, not the builder. */
  @property({ type: Boolean, reflect: true }) public studio = false;
  /** Set by Studio when the person asks for the row and column builder. */
  @property({ type: Boolean }) public studioBuilder = false;
  /** Which settings tab Studio's own tab bar has picked. */
  @property({ attribute: false }) public studioTab = '';
  /**
   * Studio's Layers picked a module inside this container card ('' is the container itself):
   * `m:2` a child, `m:2:0` a child of a child, `t:1:0` a module in a tab of Tabs.
   */
  @property({ attribute: false }) public studioChild = '';
  /**
   * Studio's card map picked a row (`r:1`) or a column (`c:1:0`): show that part's
   * settings on their own, with Studio's tab bar choosing the tab.
   */
  @property({ attribute: false }) public studioPart = '';
  private _studioPartApplied = '';
  private _studioInfoKey = '';
  private _studioTabApplied = '';
  private _studioChildApplied = '';

  /** The module Studio picked inside this container card, when it really is there. */
  private _studioChildModule(): CardModule | undefined {
    if (!this.studioChild || !this._studioSingle()) return undefined;
    const root = this.config?.layout?.rows[0]?.columns[0]?.modules[0] as unknown as { modules?: Array<CardModule & { modules?: CardModule[] }>; sections?: Array<{ modules?: CardModule[] }> } | undefined;
    const [kind, a, b] = this.studioChild.split(':');
    const i = Number(a);
    const j = b === undefined ? -1 : Number(b);
    if (kind === 't') return root?.sections?.[i]?.modules?.[j];
    if (kind !== 'm') return undefined;
    const first = root?.modules?.[i];
    return j < 0 ? first : first?.modules?.[j];
  }

  /** In Studio, a card with exactly one module is treated as that module. */
  private _studioSingle(): boolean {
    if (!this.studio || this.studioBuilder) return false;
    const rows = this.config?.layout?.rows;
    return (
      Array.isArray(rows) &&
      rows.length === 1 &&
      rows[0]?.columns?.length === 1 &&
      rows[0].columns[0]?.modules?.length === 1
    );
  }


  @state() private _showModuleSelector = false;
  @state() private _selectedRowIndex = -1;
  @state() private _selectedColumnIndex = -1;
  @state() private _showModuleSettings = false;
  @state() private _isClosingModuleSettings = false;
  @state() private _selectedModule: {
    rowIndex: number;
    columnIndex: number;
    moduleIndex: number;
  } | null = null;
  @state() private _activeModuleTab = 'general';

  // Row settings state
  @state() private _showRowSettings = false;
  @state() private _isClosingRowSettings = false;
  @state() private _selectedRowForSettings = -1;
  @state() private _activeRowTab = 'general';

  // Column settings state
  @state() private _showColumnSettings = false;
  @state() private _isClosingColumnSettings = false;
  @state() private _selectedColumnForSettings: {
    rowIndex: number;
    columnIndex: number;
  } | null = null;
  @state() private _activeColumnTab = 'general';

  // Tabs section child settings state
  @state() private _showTabsSectionChildSettings = false;
  @state() private _isClosingTabsSectionChildSettings = false;
  @state() private _selectedTabsSectionChild: {
    rowIndex: number;
    columnIndex: number;
    moduleIndex: number;
    sectionIndex: number;
    childIndex?: number | undefined; // For direct tabs section children
    layoutChildIndex?: number | undefined; // For nested layout children
    nestedChildIndex?: number | undefined; // For nested layout children
    deepNestedChildIndex?: number | undefined; // For deeply nested layout children (3 levels deep)
    parentLayoutChildIndex?: number | undefined;
    isNested: boolean;
    /** Path-addressed child at any depth: [row, column, module, ...nested layout indices]. */
    isDeepNested?: boolean;
    deepNestedPath?: number[];
  } | null = null;
  @state() private _activeTabsChildTab = 'general';

  /**
   * The modules array and index for a path-addressed selection, or null when
   * the current selection is not one (or the path no longer resolves).
   */
  private _resolveDeepNestedSelection(layout: any): { modules: any[]; index: number } | null {
    const selected = this._selectedTabsSectionChild;
    if (!selected?.isDeepNested || !selected.deepNestedPath || selected.childIndex === undefined) {
      return null;
    }
    const modules = resolveModuleListPure(layout, selected.deepNestedPath);
    if (!modules || !modules[selected.childIndex]) return null;
    return { modules, index: selected.childIndex };
  }

  // Column layout selector state
  @state() private _showColumnLayoutSelector = false;
  @state() private _selectedRowForLayout = -1;
  @state() private _columnLayoutBreakpoint: DeviceBreakpoint = 'desktop';

  // Custom column sizing state (column layout selector overlay)
  @state() private _customSizingInput = '';
  @state() private _customSizingValid = false;
  @state() private _customSizingError = '';

  // Inline column sizing state (row settings panel)
  @state() private _inlineSizingInput = '';
  @state() private _inlineSizingError = '';

  // Collapsible preview in headers - now tracks per module
  @state() private _collapsedPreviewModules: Set<string> = new Set();
  // Track collapsed rows and columns
  @state() private _collapsedRows: Set<number> = new Set();
  @state() private _collapsedColumns: Set<string> = new Set();
  // Pin state for preview window (unpinned by default — preview scrolls with content)
  @state() private _isPreviewPinned = false;

  // Global external card count across all Ultra Card instances
  @state() private _globalExternalCardCount = 0;

  // New state properties for presets, favorites, and export/import
  @state() private _activeModuleSelectorTab:
    'modules' | 'cards' | 'presets' | 'smart' | 'favorites' = 'modules';
  @state() private _showFavoriteDialog = false;
  @state() private _favoriteRowToSave: CardRow | null = null;
  @state() private _showImportDialog = false;
  @state() private _showEntityReplaceDialog = false;
  @state() private _showImagePopup = false;
  @state() private _imagePopupUrl = '';
  @state() private _imagePopupTitle = '';
  @state() private _openMoreMenuRowIndex: number = -1;
  @state() private _hasModuleClipboard = false;
  @state() private _hasColumnClipboard = false;
  @state() private _hasCardClipboard = false;
  /** Shortcode text shown when clipboard write fails (e.g. Android WebView); empty = dialog closed */
  @state() private _shortcodeDialogText = '';

  /** Fullscreen card preview height (px), user-resizable via corner handle */
  @state() private _previewHeightPx = 160;
  private _previewResizeStartY = 0;
  private _previewResizeStartHeight = 0;

  // Variable mapping dialog state for imports
  @state() private _showVariableMappingDialog = false;
  @state() private _missingVariables: string[] = [];

  // Share preset on ultracard.io
  @state() private _showLoginDialogForSubmit = false;
  @state() private _showSubmitPresetDialog = false;
  @state() private _submitPresetDialogPayload: SubmitPresetDialogPayload | null = null;
  @state() private _isCloudAuthenticated = false;
  @state() private _showKeyboardShortcuts = false;
  @state() private _onboardingState: OnboardingState = ucEditorOnboardingService.getState();
  @state() private _showOnboarding = ucEditorOnboardingService.shouldShow();
  /** Builder toolbar "More" menu (rows, entities, copy/paste card, shortcuts). */
  @state() private _toolbarMenuOpen = false;

  // Inline rating & details for builder preset gallery
  @state() private _builderRatingPreset: {
    id: string;
    name: string;
    existingRating: number;
  } | null = null;
  @state() private _builderShowLoginForRating = false;
  @state() private _builderUserReviews: Map<string, number> = new Map();

  // Undo/Redo state management
  @state() private _undoStack: { rows: CardRow[] }[] = [];
  @state() private _redoStack: { rows: CardRow[] }[] = [];
  private _maxHistorySize = 50; // Maximum number of undo states to keep
  private _isUndoRedoAction = false; // Flag to prevent saving undo states during undo/redo

  /** Listen for template updates from modules to refresh live previews */
  private _templateUpdateListener: (() => void) | undefined;
  private _modulePatchByIdListener: ((e: Event) => void) | undefined;
  private _haUsersLoadedListener: (() => void) | undefined;
  private _moduleLoadStateListener: (() => void) | undefined;
  private _tabSwitchListener: ((e: Event) => void) | undefined;
  private _documentClickListener: ((e: Event) => void) | undefined;
  private _keydownListener: ((e: KeyboardEvent) => void) | undefined;
  private _optimizeCardSettingsListener: ((e: Event) => void) | undefined;

  // Debouncing for template updates to prevent animation loops
  private _templateUpdateTimer: number | undefined;
  private _lastTemplateUpdate = 0;

  // Scroll position preservation for mobile
  private _savedScrollPosition: number | null = null;
  private _shouldRestoreScroll = false;

  @state() private _entityMappingOpen = false;

  // Breakpoint preview state - allows simulating different device widths in preview areas
  @state() private _previewBreakpoint: DeviceBreakpoint = 'desktop';

  // Timeline tree view state - breadcrumb navigation
  @state() private _breadcrumbPath: {
    type: 'row' | 'column' | 'module' | 'layout-child' | 'section';
    rowIndex: number;
    columnIndex?: number | undefined;
    moduleIndex?: number | undefined;
    layoutChildIndex?: number | undefined;
    sectionIndex?: number | undefined;
    name: string;
  }[] = [];

  // Overflow menu state - tracks which menu is currently open
  @state() private _openOverflowMenuKey: string | null = null;
  @state() private _overflowSheet: { items: OverflowMenuItem[]; title: string } | null = null;
  private _overflowMenuUp = false;

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener('focusout', this._flushOnFocusOut);
    window.addEventListener('pointerdown', this._closeToolbarMenuOnOutside, true);
    window.addEventListener('keydown', this._closeToolbarMenuOnEscape, true);
    this._templateUpdateListener = () => {
      // Debounce: only update once every 100ms to prevent animation loops
      const now = Date.now();
      if (now - this._lastTemplateUpdate < 100) {
        clearTimeout(this._templateUpdateTimer);
        this._templateUpdateTimer = window.setTimeout(() => {
          this._performTemplateUpdate();
        }, 100);
        return;
      }

      this._lastTemplateUpdate = now;
      this._performTemplateUpdate();
    };
    window.addEventListener('ultra-card-template-update', this._templateUpdateListener);
    // Also listen for slider updates
    window.addEventListener('ultra-card-slider-update', this._templateUpdateListener);

    this._haUsersLoadedListener = () => this.requestUpdate();
    window.addEventListener('uc-ha-users-loaded', this._haUsersLoadedListener);

    // Module implementations arrive asynchronously (own chunks). Any settings
    // panel or nested preview that rendered a loading state needs a re-render.
    this._moduleLoadStateListener = () => this.requestUpdate();
    window.addEventListener('uc-module-load-state-changed', this._moduleLoadStateListener);

    this._modulePatchByIdListener = (e: Event) => {
      const ce = e as CustomEvent<{ moduleId?: string; updates?: Partial<CardModule> }>;
      const moduleId = ce.detail?.moduleId;
      const updates = ce.detail?.updates;
      if (!moduleId || !updates || !this.config?.layout) return;
      const { layout: nextLayout, changed } = patchModuleByIdInLayout(
        this._ensureLayout(),
        moduleId,
        updates
      );
      if (changed) {
        this._updateLayout(nextLayout);
      }
    };
    window.addEventListener('uc-module-patch-by-id', this._modulePatchByIdListener);

    if (isPragmaticTreeDndEnabled()) {
      this._treeDndCleanup = attachLayoutTreeMonitor(
        layout => this._updateLayout(layout),
        () => this._ensureLayout()
      );
    }

    // Listen for tab switch events from modules
    this._tabSwitchListener = (e: Event) => {
      const ce = e as CustomEvent<{ tab?: string }>;
      if (ce.detail?.tab === 'actions') {
        this._activeModuleTab = 'actions';
        this.requestUpdate();
        // Scroll to top of the popup content to show the actions section
        setTimeout(() => {
          const popupContent = this.shadowRoot?.querySelector('.popup-content');
          if (popupContent) {
            popupContent.scrollTop = 0;
          }
        }, 50);
      }
    };
    document.addEventListener('switch-to-actions-tab', this._tabSwitchListener);

    // Add window resize listener for popup repositioning
    this._windowResizeListener = () => {
      this._handleWindowResize();
    };
    window.addEventListener('resize', this._windowResizeListener);

    // Close more menu when clicking outside
    this._documentClickListener = (e: Event) => {
      const target = e.target as HTMLElement;
      // Close row more menu
      if (this._openMoreMenuRowIndex !== -1) {
        if (!target.closest('.row-more-container')) {
          this._openMoreMenuRowIndex = -1;
        }
      }
      // Close timeline tree overflow menus
      if (this._openOverflowMenuKey !== null) {
        if (!target.closest('.tree-overflow-container')) {
          this._closeOverflowMenu();
        }
      }
    };
    document.addEventListener('click', this._documentClickListener);

    // Check for module and column clipboard on load
    this._hasModuleClipboard = ucExportImportService.hasModuleInLocalStorage();
    this._hasColumnClipboard = ucExportImportService.hasColumnInLocalStorage();

    // Check for card data in system clipboard
    this._checkCardClipboard();

    // Listen for focus/visibility changes to re-check clipboard when user returns
    this._visibilityChangeListener = () => {
      if (document.visibilityState === 'visible') {
        this._checkCardClipboard();
      }
    };
    document.addEventListener('visibilitychange', this._visibilityChangeListener);

    // Also check when window gains focus (user switches tabs/apps)
    this._windowFocusListener = () => {
      this._checkCardClipboard();
    };
    window.addEventListener('focus', this._windowFocusListener);

    // Add keyboard shortcuts for undo/redo
    this._keydownListener = (e: KeyboardEvent) => {
      // Check if any element in the composed path is an input field
      // This correctly handles inputs inside shadow DOM (e.g., 3rd party card editors like Mushroom)
      // Using composedPath() instead of e.target because shadow DOM retargets events
      const isTypingInInput = e.composedPath().some((el: EventTarget) => {
        if (el instanceof HTMLElement) {
          return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
        }
        return false;
      });

      if (isTypingInInput) {
        return; // Don't intercept keyboard shortcuts when typing in input fields
      }

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const ctrlKey = isMac ? e.metaKey : e.ctrlKey;

      if (ctrlKey && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        this._undo();
      } else if (ctrlKey && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        this._redo();
      }
    };
    document.addEventListener('keydown', this._keydownListener);

    this._optimizeCardSettingsListener = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        this._updateConfig(detail);
      }
    };
    this.addEventListener('uc-optimize-card-settings', this._optimizeCardSettingsListener);

    // Inject hover effect styles into layout tab's shadow root for popup previews
    UcHoverEffectsService.injectHoverEffectStyles(this.shadowRoot!);

    // Update hover styles with current configuration
    this._updateHoverEffectStyles();

    // Detect Safari and add class for Safari-specific fixes
    this._detectSafari();

    // Track cloud auth state reactively so the Share Preset button renders correctly
    this._isCloudAuthenticated = ucCloudAuthService.isAuthenticated();
    this._authChangeListener = user => {
      this._isCloudAuthenticated = user !== null;
    };
    ucCloudAuthService.addListener(this._authChangeListener);
  }

  /** Detect Safari browser and add class for Safari-specific CSS fixes */
  private _detectSafari(): void {
    const ua = navigator.userAgent;
    // Safari detection: Safari includes "Safari" but Chrome also includes "Safari", so we check for Safari without Chrome
    const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
    if (isSafari) {
      this.classList.add('is-safari');
    }
  }

  private _isMac(): boolean {
    return /mac/i.test(navigator.platform);
  }

  /** Determine if current device/viewport should be treated as mobile */
  private _isMobileDevice(): boolean {
    // Check for mobile viewport size (including iPhone in landscape)
    const isMobileViewport = window.innerWidth <= 768 || window.innerHeight <= 768;

    // Check for mobile user agents
    const isMobileUserAgent = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );

    // Check for touch capability (additional mobile indicator)
    const isTouchDevice =
      'ontouchstart' in window || (navigator as unknown as Navigator).maxTouchPoints > 0;

    return isMobileViewport || isMobileUserAgent || (isTouchDevice && window.innerWidth <= 1024);
  }

  private _handleWindowResize(): void {
    // Debounce resize events to avoid excessive repositioning
    if (this._resizeTimeout != null) {
      clearTimeout(this._resizeTimeout);
    }
    this._resizeTimeout = setTimeout(() => {
      // Reposition all visible popups to stay centered and within viewport
      // Popups render in this element's shadow root; document never found them.
      const popups = this.shadowRoot?.querySelectorAll('.draggable-popup') ?? [];
      popups.forEach(popup => {
        const element = popup as HTMLElement;
        if (element.offsetParent !== null) {
          // Only handle visible popups
          this._repositionPopup(element);
        }
      });
    }, 100);
  }

  private _repositionPopup(element: HTMLElement): void {
    const isMobile = this._isMobileDevice();
    const rect = element.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // On mobile, reset any drag positioning and let CSS handle mobile layout
    if (isMobile) {
      element.style.top = '50%';
      element.style.left = '50%';
      element.style.transform = 'translate(-50%, -50%)';
      element.style.marginLeft = '';
      element.style.marginTop = '';
      element.style.width = '';
      element.style.height = '';
      element.style.maxWidth = '';
      element.style.maxHeight = '';
      return;
    }

    // On desktop, keep popup within viewport bounds
    let newLeft = rect.left;
    let newTop = rect.top;

    // Check if popup extends beyond right edge
    if (rect.right > viewportWidth) {
      newLeft = viewportWidth - rect.width - 20; // 20px padding
    }

    // Check if popup extends beyond left edge
    if (newLeft < 20) {
      newLeft = 20;
    }

    // Check if popup extends beyond bottom edge
    if (rect.bottom > viewportHeight) {
      newTop = viewportHeight - rect.height - 20; // 20px padding
    }

    // Check if popup extends beyond top edge
    if (newTop < 20) {
      newTop = 20;
    }

    // Only update position if it changed
    if (newLeft !== rect.left || newTop !== rect.top) {
      element.style.marginLeft = '0';
      element.style.marginTop = '0';
      element.style.left = `${newLeft}px`;
      element.style.top = `${newTop}px`;
      element.style.transform = 'none';
    }
  }

  private _initializePopupPosition(element: HTMLElement): void {
    // Initialize popup with proper responsive positioning
    const isMobile = this._isMobileDevice();

    if (isMobile) {
      // On mobile, reset any previous drag positioning and let CSS handle layout
      element.style.marginLeft = '';
      element.style.marginTop = '';
      element.style.left = '';
      element.style.top = '';
      element.style.transform = '';
      element.style.width = '';
      element.style.height = '';
    } else {
      // On desktop, schedule a reposition after the element is rendered
      setTimeout(() => {
        this._repositionPopup(element);
      }, 0);
    }
  }

  private _togglePreviewCollapsed(e?: Event): void {
    if (e) e.stopPropagation();

    // Get current module key for tracking per-module state
    const moduleKey = this._getSelectedModuleKey();
    if (!moduleKey) return;

    // Toggle the collapsed state for this specific module
    if (this._collapsedPreviewModules.has(moduleKey)) {
      this._collapsedPreviewModules.delete(moduleKey);
    } else {
      this._collapsedPreviewModules.add(moduleKey);
    }

    // Trigger re-render
    this.requestUpdate();
  }

  // Helper to get unique key for the selected module (supports both main and child modules)
  private _getSelectedModuleKey(): string | null {
    // Check main module selection first
    if (this._selectedModule) {
      const { rowIndex, columnIndex, moduleIndex } = this._selectedModule;
      return `${rowIndex}-${columnIndex}-${moduleIndex}`;
    }
    // Check child module selection (for layout modules like horizontal/vertical/slider)
    if (this._selectedLayoutChild) {
      const { parentRowIndex, parentColumnIndex, parentModuleIndex, childIndex } =
        this._selectedLayoutChild;
      return `child-${parentRowIndex}-${parentColumnIndex}-${parentModuleIndex}-${childIndex}`;
    }
    // Check tabs section child selection
    if (this._selectedTabsSectionChild) {
      const {
        rowIndex,
        columnIndex,
        moduleIndex,
        sectionIndex,
        childIndex,
        layoutChildIndex,
        nestedChildIndex,
        deepNestedChildIndex,
        isDeepNested,
        deepNestedPath,
      } = this._selectedTabsSectionChild;
      if (isDeepNested && deepNestedPath) {
        return `path-child-${deepNestedPath.join('-')}-${childIndex}`;
      }
      if (deepNestedChildIndex !== undefined) {
        return `tabs-deep-${rowIndex}-${columnIndex}-${moduleIndex}-${sectionIndex}-${layoutChildIndex}-${nestedChildIndex}-${deepNestedChildIndex}`;
      } else if (nestedChildIndex !== undefined) {
        return `tabs-nested-${rowIndex}-${columnIndex}-${moduleIndex}-${sectionIndex}-${layoutChildIndex}-${nestedChildIndex}`;
      } else {
        return `tabs-child-${rowIndex}-${columnIndex}-${moduleIndex}-${sectionIndex}-${childIndex}`;
      }
    }
    return null;
  }

  // Helper to check if current module preview is collapsed
  private _isCurrentModulePreviewCollapsed(): boolean {
    const moduleKey = this._getSelectedModuleKey();
    if (!moduleKey) return false; // Default to expanded
    return this._collapsedPreviewModules.has(moduleKey);
  }

  // Toggle row collapsed state
  private _toggleRowCollapsed(rowIndex: number, e?: Event): void {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const isCurrentlyCollapsed = this._collapsedRows.has(rowIndex);
    const next = new Set(this._collapsedRows);
    const target = (e?.currentTarget as HTMLElement)?.closest('.tree-row');
    const childrenEl = target?.querySelector('.tree-node-children');

    if (isCurrentlyCollapsed) {
      // Expanding - remove collapsing class and update state
      childrenEl?.classList.remove('collapsing');
      next.delete(rowIndex);
      this._collapsedRows = next;
      this.requestUpdate();
    } else {
      // Collapsing - animate first, then update state
      if (childrenEl) {
        childrenEl.classList.add('collapsing');
        setTimeout(() => {
          childrenEl.classList.remove('collapsing');
          next.add(rowIndex);
          this._collapsedRows = next;
          this.requestUpdate();
        }, 200); // Match animation duration
      } else {
        next.add(rowIndex);
        this._collapsedRows = next;
        this.requestUpdate();
      }
    }
  }

  /** Collapse every row in the layout tree (no per-row animation). */
  private _collapseAllRows(e?: Event): void {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const rows = this.config?.layout?.rows ?? [];
    if (rows.length === 0) return;
    this._collapsedRows = new Set(rows.map((_, i) => i));
    this.requestUpdate();
  }

  /** Expand every row in the layout tree. */
  private _expandAllRows(e?: Event): void {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    this._collapsedRows = new Set();
    this.requestUpdate();
  }

  // Toggle column collapsed state
  private _toggleColumnCollapsed(rowIndex: number, columnIndex: number, e?: Event): void {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const key = `${rowIndex}-${columnIndex}`;
    const isCurrentlyCollapsed = this._collapsedColumns.has(key);
    const next = new Set(this._collapsedColumns);
    const target = (e?.currentTarget as HTMLElement)?.closest('.tree-column');
    const childrenEl = target?.querySelector('.tree-node-children');

    if (isCurrentlyCollapsed) {
      // Expanding - remove collapsing class and update state
      childrenEl?.classList.remove('collapsing');
      next.delete(key);
      this._collapsedColumns = next;
      this.requestUpdate();
    } else {
      // Collapsing - animate first, then update state
      if (childrenEl) {
        childrenEl.classList.add('collapsing');
        setTimeout(() => {
          childrenEl.classList.remove('collapsing');
          next.add(key);
          this._collapsedColumns = next;
          this.requestUpdate();
        }, 200); // Match animation duration
      } else {
        next.add(key);
        this._collapsedColumns = next;
        this.requestUpdate();
      }
    }
  }

  // Toggle layout module collapsed state with animation
  private _toggleLayoutModuleCollapsed(moduleKey: string, e?: Event): void {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    const isCurrentlyCollapsed = this._collapsedPreviewModules.has(moduleKey);
    const next = new Set(this._collapsedPreviewModules);
    const target = (e?.currentTarget as HTMLElement)?.closest(
      '.tree-layout-module, .tree-nested-layout'
    );
    const childrenEl = target?.querySelector('.tree-node-children');

    if (isCurrentlyCollapsed) {
      // Expanding - remove collapsing class and update state
      childrenEl?.classList.remove('collapsing');
      next.delete(moduleKey);
      this._collapsedPreviewModules = next;
      this.requestUpdate();
    } else {
      // Collapsing - animate first, then update state
      if (childrenEl) {
        childrenEl.classList.add('collapsing');
        setTimeout(() => {
          childrenEl.classList.remove('collapsing');
          next.add(moduleKey);
          this._collapsedPreviewModules = next;
          this.requestUpdate();
        }, 200); // Match animation duration
      } else {
        next.add(moduleKey);
        this._collapsedPreviewModules = next;
        this.requestUpdate();
      }
    }
  }

  // Timeline tree overflow menu toggle. On phones the menu opens as a bottom
  // sheet (rendered outside the tree, so nothing clips it and Delete is always
  // on screen); elsewhere it is a dropdown that opens upward when there is no
  // room below the button.
  private _toggleOverflowMenu(key: string, e?: Event, items?: OverflowMenuItem[]): void {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (this._openOverflowMenuKey === key) {
      this._closeOverflowMenu();
      return;
    }
    const button = (e?.currentTarget as HTMLElement | null) ?? null;
    const asSheet = this._useOverflowSheet();
    this._overflowSheet =
      asSheet && items
        ? { items, title: this._overflowMenuTitle(button) }
        : null;
    this._overflowMenuUp = !asSheet && !!button && this._shouldOpenMenuUp(button, items?.length ?? 6);
    this._openOverflowMenuKey = key;
    this.requestUpdate();
    if (this._overflowSheet) {
      void this.updateComplete.then(() => this._liftOverflowSheet());
    }
  }

  /**
   * Put the sheet in the browser's top layer (Popover API), the same way the
   * Add Module picker does, so HA's dialog surface can't trap or clip it.
   */
  private _liftOverflowSheet(): void {
    const layer = this.shadowRoot?.querySelector<HTMLElement>('.tree-overflow-sheet-layer');
    if (!layer) return;
    const show = (layer as HTMLElement & { showPopover?: () => void }).showPopover;
    if (typeof show !== 'function') return;
    try {
      if (!layer.hasAttribute('popover')) layer.setAttribute('popover', 'manual');
      if (!layer.matches(':popover-open')) show.call(layer);
    } catch {
      layer.removeAttribute('popover');
    }
  }

  private _closeOverflowMenu(): void {
    this._openOverflowMenuKey = null;
    this._overflowSheet = null;
    this.requestUpdate();
  }

  /** Phones get the bottom sheet; tablets and desktops keep the dropdown. */
  private _useOverflowSheet(): boolean {
    try {
      return window.matchMedia('(max-width: 600px)').matches;
    } catch {
      return false;
    }
  }

  /** Name shown at the top of the sheet, read from the node the button sits in. */
  private _overflowMenuTitle(button: HTMLElement | null): string {
    const header = button?.closest('.tree-node-header, .tabs-section-header, .tree-node');
    const titleEl = header?.querySelector('.tree-node-title, .tabs-section-title');
    const text = titleEl?.textContent?.replace(/\s+/g, ' ').trim();
    return text || localize('editor.layout.more_actions', this.hass?.locale?.language || 'en', 'More actions');
  }

  /**
   * True when the dropdown would run past the bottom of the visible editor
   * area (the nearest scroll container, or the window) and there is more room
   * above the button.
   */
  private _shouldOpenMenuUp(button: HTMLElement, itemCount: number): boolean {
    const rect = button.getBoundingClientRect();
    const menuHeight = itemCount * 40 + 24;
    let bottom = window.visualViewport?.height ?? window.innerHeight;
    let top = 0;
    let node: Node | null = button.parentNode;
    while (node) {
      if (node instanceof HTMLElement) {
        const style = getComputedStyle(node);
        if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
          const r = node.getBoundingClientRect();
          bottom = Math.min(bottom, r.bottom);
          top = Math.max(top, r.top);
          break;
        }
        node = node.parentNode;
      } else if (node instanceof ShadowRoot) {
        node = node.host;
      } else {
        node = node.parentNode;
      }
    }
    const spaceBelow = bottom - rect.bottom;
    const spaceAbove = rect.top - top;
    return spaceBelow < menuHeight && spaceAbove > spaceBelow;
  }

  /** The "..." button plus its dropdown. Shared by every tree node type. */
  private _renderOverflowControl(
    menuKey: string,
    menuItems: OverflowMenuItem[],
    isOpen: boolean,
    extraClass: string
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const showDropdown = isOpen && !this._overflowSheet;
    return html`
      <div class="tree-overflow-container ${extraClass}">
        <button
          class="tree-overflow-btn ${isOpen ? 'active' : ''}"
          aria-haspopup="menu"
          aria-expanded=${isOpen ? 'true' : 'false'}
          aria-label=${localize('editor.layout.more_actions', lang, 'More actions')}
          @click=${(e: Event) => this._toggleOverflowMenu(menuKey, e, menuItems)}
          @mousedown=${(e: Event) => e.stopPropagation()}
          @dragstart=${(e: Event) => e.preventDefault()}
          title="${localize('editor.layout.more_actions', lang, 'More actions')}"
        >
          <ha-icon icon="mdi:dots-horizontal"></ha-icon>
        </button>
        ${
          showDropdown
            ? html`
                <div
                  class="tree-overflow-menu ${this._overflowMenuUp ? 'open-up' : ''}"
                  role="menu"
                  @click=${(e: Event) => e.stopPropagation()}
                >
                  ${this._renderOverflowMenuItems(menuItems)}
                </div>
              `
            : ''
        }
      </div>
    `;
  }

  private _renderOverflowMenuItems(menuItems: OverflowMenuItem[]): TemplateResult {
    return html`${menuItems.map(
      (item, index) => html`
        ${index > 0 && item.destructive ? html`<hr class="menu-divider" />` : ''}
        <button
          role="menuitem"
          class="tree-menu-item ${item.destructive ? 'destructive' : ''}"
          ?disabled=${!!item.disabled}
          @click=${(e: Event) => {
            e.stopPropagation();
            if (item.disabled) return;
            this._closeOverflowMenu();
            item.action();
          }}
        >
          <ha-icon icon="${item.icon}"></ha-icon>
          <span>${item.label}</span>
        </button>
      `
    )}`;
  }

  /** Phone bottom sheet for the "..." menu, drawn above the whole editor. */
  private _renderOverflowSheet(): TemplateResult | string {
    const sheet = this._overflowSheet;
    if (!sheet || this._openOverflowMenuKey === null) return '';
    const lang = this.hass?.locale?.language || 'en';
    return html`
      <div
        class="tree-overflow-sheet-layer"
        @click=${(e: Event) => {
          e.stopPropagation();
          this._closeOverflowMenu();
        }}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key === 'Escape') this._closeOverflowMenu();
        }}
      >
        <div class="tree-overflow-sheet-backdrop"></div>
        <div
          class="tree-overflow-sheet"
          role="menu"
          aria-label=${sheet.title}
          @click=${(e: Event) => e.stopPropagation()}
        >
          <div class="sheet-grabber" aria-hidden="true"></div>
          <div class="sheet-title">${sheet.title}</div>
          <div class="sheet-items">${this._renderOverflowMenuItems(sheet.items)}</div>
          <button class="sheet-cancel" @click=${() => this._closeOverflowMenu()}>
            ${localize('editor.common.cancel', lang, 'Cancel')}
          </button>
        </div>
      </div>
    `;
  }

  // Breadcrumb navigation - navigate to a specific level
  private _navigateBreadcrumb(index: number): void {
    // Truncate the path to navigate back
    this._breadcrumbPath = this._breadcrumbPath.slice(0, index + 1);
    this.requestUpdate();
  }

  // Clear breadcrumb path
  private _clearBreadcrumbs(): void {
    this._breadcrumbPath = [];
    this.requestUpdate();
  }

  // Render breadcrumbs for timeline tree view
  private _renderBreadcrumbs(): TemplateResult {
    if (this._breadcrumbPath.length === 0) {
      return html``;
    }

    return html`
      <div class="tree-breadcrumbs">
        <button class="breadcrumb-item breadcrumb-root" @click=${() => this._clearBreadcrumbs()}>
          <ha-icon icon="mdi:home"></ha-icon>
        </button>
        ${this._breadcrumbPath.map(
          (item, index) => html`
            <span class="breadcrumb-separator">
              <ha-icon icon="mdi:chevron-right"></ha-icon>
            </span>
            <button
              class="breadcrumb-item ${index === this._breadcrumbPath.length - 1 ? 'active' : ''}"
              @click=${() => this._navigateBreadcrumb(index)}
            >
              ${item.name}
            </button>
          `
        )}
      </div>
    `;
  }

  // Render overflow menu for tree nodes
  private _renderTreeOverflowMenu(
    type: 'row' | 'column' | 'module' | 'layout-module',
    rowIndex: number,
    columnIndex?: number,
    moduleIndex?: number,
    layoutChildIndex?: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const menuKey =
      layoutChildIndex !== undefined
        ? `${type}-${rowIndex}-${columnIndex}-${moduleIndex}-${layoutChildIndex}`
        : moduleIndex !== undefined
          ? `${type}-${rowIndex}-${columnIndex}-${moduleIndex}`
          : columnIndex !== undefined
            ? `${type}-${rowIndex}-${columnIndex}`
            : `${type}-${rowIndex}`;
    const isOpen = this._openOverflowMenuKey === menuKey;

    // Define menu items based on type
    let menuItems: { icon: string; label: string; action: () => void; destructive?: boolean }[] =
      [];

    if (type === 'row') {
      menuItems = [
        {
          icon: 'mdi:cog',
          label: localize('editor.layout.settings', lang, 'Settings'),
          action: () => this._openRowSettings(rowIndex),
        },
        {
          icon: 'mdi:arrow-up',
          label: localize('editor.layout.move_up', lang, 'Move up'),
          action: () => this._moveRowSibling(rowIndex, 'up'),
        },
        {
          icon: 'mdi:arrow-down',
          label: localize('editor.layout.move_down', lang, 'Move down'),
          action: () => this._moveRowSibling(rowIndex, 'down'),
        },
        {
          icon: 'mdi:plus',
          label: localize('editor.layout.add_column', lang, 'Add Column'),
          action: () => this._addColumn(rowIndex),
        },
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () => this._duplicateRow(rowIndex),
        },
        {
          icon: 'mdi:export',
          label: localize('editor.layout.export', lang, 'Export'),
          action: () => this._exportRow(rowIndex),
        },
        {
          icon: 'mdi:heart',
          label: localize('editor.layout.save_favorite', lang, 'Save as Favorite'),
          action: () => this._saveRowAsFavorite(rowIndex),
        },
        {
          icon: 'mdi:clipboard-text',
          label: localize('editor.layout.paste_clipboard', lang, 'Paste from Clipboard'),
          action: () => this._pasteRowFromClipboard(rowIndex),
        },
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () => this._deleteRow(rowIndex),
          destructive: true,
        },
      ];
    } else if (type === 'column' && columnIndex !== undefined) {
      menuItems = [
        {
          icon: 'mdi:cog',
          label: localize('editor.layout.settings', lang, 'Settings'),
          action: () => this._openColumnSettings(rowIndex, columnIndex),
        },
        {
          icon: 'mdi:arrow-up',
          label: localize('editor.layout.move_up', lang, 'Move up'),
          action: () => this._moveColumnSibling(rowIndex, columnIndex, 'up'),
        },
        {
          icon: 'mdi:arrow-down',
          label: localize('editor.layout.move_down', lang, 'Move down'),
          action: () => this._moveColumnSibling(rowIndex, columnIndex, 'down'),
        },
        {
          icon: 'mdi:plus',
          label: localize('editor.layout.add_module', lang, 'Add Module'),
          action: () => this._openModuleSelector(rowIndex, columnIndex),
        },
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () => this._duplicateColumn(rowIndex, columnIndex),
        },
        {
          icon: 'mdi:clipboard-arrow-up',
          label: localize('editor.layout.copy', lang, 'Copy'),
          action: () => this._copyColumn(rowIndex, columnIndex),
        },
        ...(this._hasColumnClipboard
          ? [
              {
                icon: 'mdi:clipboard-arrow-down',
                label: localize('editor.layout.paste_column', lang, 'Paste Column'),
                action: () => this._pasteColumn(rowIndex),
              },
            ]
          : []),
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () => this._deleteColumn(rowIndex, columnIndex),
          destructive: true,
        },
      ];
    } else if (type === 'module' && columnIndex !== undefined && moduleIndex !== undefined) {
      menuItems = [
        {
          icon: 'mdi:pencil',
          label: localize('editor.layout.edit', lang, 'Edit'),
          action: () => this._openModuleSettings(rowIndex, columnIndex, moduleIndex),
        },
        {
          icon: 'mdi:arrow-up',
          label: localize('editor.layout.move_up', lang, 'Move up'),
          action: () => this._moveModuleSibling(rowIndex, columnIndex, moduleIndex, 'up'),
        },
        {
          icon: 'mdi:arrow-down',
          label: localize('editor.layout.move_down', lang, 'Move down'),
          action: () => this._moveModuleSibling(rowIndex, columnIndex, moduleIndex, 'down'),
        },
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () => this._duplicateModule(rowIndex, columnIndex, moduleIndex),
        },
        {
          icon: 'mdi:clipboard-arrow-up',
          label: localize('editor.layout.copy', lang, 'Copy'),
          action: () => this._copyModule(rowIndex, columnIndex, moduleIndex),
        },
        ...(this._hasModuleClipboard
          ? [
              {
                icon: 'mdi:clipboard-arrow-down',
                label: localize('editor.layout.paste', lang, 'Paste'),
                action: () => this._pasteModule(rowIndex, columnIndex, moduleIndex + 1),
              },
            ]
          : []),
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () => this._deleteModule(rowIndex, columnIndex, moduleIndex),
          destructive: true,
        },
      ];
    } else if (type === 'layout-module' && columnIndex !== undefined && moduleIndex !== undefined) {
      const layoutModule = this.config.layout?.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[
        moduleIndex
      ] as any;
      const canPasteIntoLayoutModule = this._hasModuleClipboard && layoutModule?.type !== 'tabs';
      menuItems = [
        {
          icon: 'mdi:pencil',
          label: localize('editor.layout.edit', lang, 'Edit'),
          action: () => this._openModuleSettings(rowIndex, columnIndex, moduleIndex),
        },
        {
          icon: 'mdi:plus',
          label: localize('editor.layout.add_module', lang, 'Add Module'),
          action: () => this._openLayoutModuleSelector(rowIndex, columnIndex, moduleIndex),
        },
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () => this._duplicateModule(rowIndex, columnIndex, moduleIndex),
        },
        {
          icon: 'mdi:clipboard-arrow-up',
          label: localize('editor.layout.copy', lang, 'Copy'),
          action: () => this._copyModule(rowIndex, columnIndex, moduleIndex),
        },
        ...(canPasteIntoLayoutModule
          ? [
              {
                icon: 'mdi:clipboard-arrow-down',
                label: localize('editor.layout.paste', lang, 'Paste'),
                action: () => this._pasteModuleToLayoutModule(rowIndex, columnIndex, moduleIndex),
              },
            ]
          : []),
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () => this._deleteModule(rowIndex, columnIndex, moduleIndex),
          destructive: true,
        },
      ];
    }

    return this._renderOverflowControl(menuKey, menuItems, isOpen, '');
  }

  // Render overflow menu for layout children (modules inside layouts, nested layouts, deep nested children)
  private _renderLayoutChildOverflowMenu(
    type: 'layout-child' | 'nested-layout' | 'deep-nested-child',
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    childIndex: number,
    nestedLayoutIndex?: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const menuKey =
      nestedLayoutIndex !== undefined
        ? `${type}-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedLayoutIndex}-${childIndex}`
        : `${type}-${rowIndex}-${columnIndex}-${parentModuleIndex}-${childIndex}`;
    const isOpen = this._openOverflowMenuKey === menuKey;

    let menuItems: { icon: string; label: string; action: () => void; destructive?: boolean }[] =
      [];

    if (type === 'layout-child') {
      // Regular module inside a layout
      menuItems = [
        {
          icon: 'mdi:pencil',
          label: localize('editor.layout.edit', lang, 'Edit'),
          action: () =>
            this._openLayoutChildSettings(rowIndex, columnIndex, parentModuleIndex, childIndex),
        },
        {
          icon: 'mdi:clipboard-arrow-up',
          label: localize('editor.layout.copy', lang, 'Copy'),
          action: () =>
            this._copyLayoutChildModule(rowIndex, columnIndex, parentModuleIndex, childIndex),
        },
        ...(this._hasModuleClipboard
          ? [
              {
                icon: 'mdi:clipboard-arrow-down',
                label: localize('editor.layout.paste', lang, 'Paste'),
                action: () =>
                  this._pasteLayoutChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    childIndex
                  ),
              },
            ]
          : []),
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () =>
            this._duplicateLayoutChildModule(rowIndex, columnIndex, parentModuleIndex, childIndex),
        },
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () =>
            this._deleteLayoutChildModule(rowIndex, columnIndex, parentModuleIndex, childIndex),
          destructive: true,
        },
      ];
    } else if (type === 'nested-layout') {
      const nestedLayoutModule = (
        this.config.layout?.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[
          parentModuleIndex
        ] as any
      )?.modules?.[childIndex] as any;
      const canPasteIntoNestedLayout =
        this._hasModuleClipboard && nestedLayoutModule?.type !== 'tabs';

      // Nested layout (layout inside another layout)
      menuItems = [
        {
          icon: 'mdi:pencil',
          label: localize('editor.layout.edit', lang, 'Edit'),
          action: () =>
            this._openLayoutChildSettings(rowIndex, columnIndex, parentModuleIndex, childIndex),
        },
        {
          icon: 'mdi:plus',
          label: localize('editor.layout.add_module', lang, 'Add Module'),
          action: () =>
            this._openNestedLayoutModuleSelector(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              childIndex
            ),
        },
        {
          icon: 'mdi:clipboard-arrow-up',
          label: localize('editor.layout.copy', lang, 'Copy'),
          action: () =>
            this._copyLayoutChildModule(rowIndex, columnIndex, parentModuleIndex, childIndex),
        },
        ...(canPasteIntoNestedLayout
          ? [
              {
                icon: 'mdi:clipboard-arrow-down',
                label: localize('editor.layout.paste', lang, 'Paste'),
                action: () =>
                  this._pasteModuleToNestedLayoutModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    childIndex
                  ),
              },
            ]
          : []),
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () =>
            this._duplicateLayoutChildModule(rowIndex, columnIndex, parentModuleIndex, childIndex),
        },
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () =>
            this._deleteLayoutChildModule(rowIndex, columnIndex, parentModuleIndex, childIndex),
          destructive: true,
        },
      ];
    } else if (type === 'deep-nested-child' && nestedLayoutIndex !== undefined) {
      // Module inside a nested layout
      menuItems = [
        {
          icon: 'mdi:pencil',
          label: localize('editor.layout.edit', lang, 'Edit'),
          action: () =>
            this._openNestedChildSettings(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              childIndex
            ),
        },
        {
          icon: 'mdi:clipboard-arrow-up',
          label: localize('editor.layout.copy', lang, 'Copy'),
          action: () =>
            this._copyNestedChildModule(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              childIndex
            ),
        },
        ...(this._hasModuleClipboard
          ? [
              {
                icon: 'mdi:clipboard-arrow-down',
                label: localize('editor.layout.paste', lang, 'Paste'),
                action: () =>
                  this._pasteNestedChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    childIndex
                  ),
              },
            ]
          : []),
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () =>
            this._duplicateNestedChildModule(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              childIndex
            ),
        },
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () =>
            this._deleteNestedChildModule(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              childIndex
            ),
          destructive: true,
        },
      ];
    }

    // Move up/down for nested children: before this they could only be moved by
    // HTML5 drag, which is unreliable on touch screens.
    const layoutForMove = this._ensureLayout();
    const nestedIdx = type === 'deep-nested-child' ? nestedLayoutIndex : undefined;
    const moveItems = (['up', 'down'] as const)
      .filter(direction =>
        canMoveNestedChild(
          layoutForMove,
          rowIndex,
          columnIndex,
          parentModuleIndex,
          childIndex,
          direction,
          nestedIdx
        )
      )
      .map(direction => ({
        icon: direction === 'up' ? 'mdi:arrow-up' : 'mdi:arrow-down',
        label:
          direction === 'up'
            ? localize('editor.layout.move_up', lang, 'Move up')
            : localize('editor.layout.move_down', lang, 'Move down'),
        action: () =>
          this._moveNestedChild(
            rowIndex,
            columnIndex,
            parentModuleIndex,
            childIndex,
            direction,
            nestedIdx
          ),
      }));
    if (moveItems.length) menuItems.splice(1, 0, ...moveItems);

    return this._renderOverflowControl(menuKey, menuItems, isOpen, '');
  }

  // Render overflow menu for level-4 children (e.g. leaf inside Column → Popup → Horizontal → Vertical)
  private _renderLevel4ChildOverflowMenu(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const menuKey = `level4-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedLayoutIndex}-${deepLayoutIndex}-${childIndex}`;
    const isOpen = this._openOverflowMenuKey === menuKey;
    const menuItems: { icon: string; label: string; action: () => void; destructive?: boolean }[] =
      [
        {
          icon: 'mdi:pencil',
          label: localize('editor.layout.edit', lang, 'Edit'),
          action: () =>
            this._openLevel4ChildSettings(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              deepLayoutIndex,
              childIndex
            ),
        },
        {
          icon: 'mdi:clipboard-arrow-up',
          label: localize('editor.layout.copy', lang, 'Copy'),
          action: () =>
            this._copyLevel4Child(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              deepLayoutIndex,
              childIndex
            ),
        },
        ...(this._hasModuleClipboard
          ? [
              {
                icon: 'mdi:clipboard-arrow-down',
                label: localize('editor.layout.paste', lang, 'Paste'),
                action: () =>
                  this._pasteLevel4Child(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    deepLayoutIndex,
                    childIndex
                  ),
              },
            ]
          : []),
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () =>
            this._duplicateLevel4Child(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              deepLayoutIndex,
              childIndex
            ),
        },
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () =>
            this._deleteLevel4Child(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              deepLayoutIndex,
              childIndex
            ),
          destructive: true,
        },
      ];
    return this._renderOverflowControl(menuKey, menuItems, isOpen, '');
  }

  // Render overflow menu for tabs section children (modules inside tabs sections)
  private _renderTabsSectionChildOverflowMenu(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    childIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const menuKey = `tabs-section-child-${rowIndex}-${columnIndex}-${moduleIndex}-${sectionIndex}-${childIndex}-${parentLayoutChildIndex ?? 'top'}-${isNested}`;
    const isOpen = this._openOverflowMenuKey === menuKey;

    const menuItems: { icon: string; label: string; action: () => void; destructive?: boolean }[] =
      [
        {
          icon: 'mdi:pencil',
          label: localize('editor.layout.edit', lang, 'Edit'),
          action: () =>
            this._openTabsSectionChildSettings(
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex,
              parentLayoutChildIndex,
              isNested
            ),
        },
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () =>
            this._duplicateTabsSectionChild(
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex,
              parentLayoutChildIndex,
              isNested
            ),
        },
        {
          icon: 'mdi:clipboard-arrow-up',
          label: localize('editor.layout.copy', lang, 'Copy'),
          action: () =>
            this._copyTabsSectionChild(
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex,
              parentLayoutChildIndex,
              isNested
            ),
        },
        ...(this._hasModuleClipboard
          ? [
              {
                icon: 'mdi:clipboard-arrow-down',
                label: localize('editor.layout.paste', lang, 'Paste'),
                action: () =>
                  this._pasteTabsSectionChild(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    childIndex,
                    parentLayoutChildIndex,
                    isNested
                  ),
              },
            ]
          : []),
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () =>
            this._deleteTabsSectionChild(
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex,
              parentLayoutChildIndex,
              isNested
            ),
          destructive: true,
        },
      ];

    return this._renderOverflowControl(menuKey, menuItems, isOpen, 'tabs-section-child-overflow');
  }

  // Render overflow menu for tabs section headers
  private _renderTabsSectionOverflowMenu(
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number,
    totalSections: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const menuKey = `tabs-section-${rowIndex}-${columnIndex}-${moduleIndex}-${sectionIndex}`;
    const isOpen = this._openOverflowMenuKey === menuKey;
    const canDelete = totalSections > 1;

    const menuItems: {
      icon: string;
      label: string;
      action: () => void;
      destructive?: boolean | undefined;
      disabled?: boolean | undefined;
    }[] = [
      {
        icon: 'mdi:pencil',
        label: localize('editor.layout.edit_section', lang, 'Edit Section'),
        action: () => this._editTabsSection(rowIndex, columnIndex, moduleIndex, sectionIndex),
      },
      {
        icon: 'mdi:content-duplicate',
        label: localize('editor.layout.duplicate', lang, 'Duplicate'),
        action: () => this._duplicateTabsSection(rowIndex, columnIndex, moduleIndex, sectionIndex),
      },
      {
        icon: 'mdi:delete',
        label: localize('editor.layout.delete', lang, 'Delete'),
        action: () => this._deleteTabsSection(rowIndex, columnIndex, moduleIndex, sectionIndex),
        destructive: true,
        disabled: !canDelete,
      },
    ];

    return this._renderOverflowControl(menuKey, menuItems, isOpen, 'tabs-section-overflow');
  }

  // Render overflow menu for nested tabs section headers (tabs inside another layout like popup)
  private _renderNestedTabsSectionOverflowMenu(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    totalSections: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const menuKey = `nested-tabs-section-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedTabsIndex}-${sectionIndex}`;
    const isOpen = this._openOverflowMenuKey === menuKey;
    const canDelete = totalSections > 1;

    const menuItems: {
      icon: string;
      label: string;
      action: () => void;
      destructive?: boolean | undefined;
      disabled?: boolean | undefined;
    }[] = [
      {
        icon: 'mdi:pencil',
        label: localize('editor.layout.edit_section', lang, 'Edit Section'),
        action: () =>
          this._openLayoutChildSettings(rowIndex, columnIndex, parentModuleIndex, nestedTabsIndex),
      },
      {
        icon: 'mdi:content-duplicate',
        label: localize('editor.layout.duplicate', lang, 'Duplicate'),
        action: () =>
          this._duplicateNestedTabsSection(
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex
          ),
      },
      {
        icon: 'mdi:delete',
        label: localize('editor.layout.delete', lang, 'Delete'),
        action: () =>
          this._deleteNestedTabsSection(
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex
          ),
        destructive: true,
        disabled: !canDelete,
      },
    ];

    return this._renderOverflowControl(menuKey, menuItems, isOpen, 'tabs-section-overflow');
  }

  /**
   * Duplicates a section in a nested tabs module (tabs inside another layout like popup)
   */
  private _duplicateNestedTabsSection(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number
  ): void {
    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const tabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;

    if (!tabsModule?.sections?.[sectionIndex]) {
      return;
    }

    // Clone the section
    const sectionToDuplicate = tabsModule.sections[sectionIndex];
    const duplicatedSection = JSON.parse(JSON.stringify(sectionToDuplicate));

    // Generate new IDs
    duplicatedSection.id = `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    duplicatedSection.title = `${sectionToDuplicate.title || 'Section'} (Copy)`;

    // Update IDs for all modules in the duplicated section
    if (duplicatedSection.modules) {
      duplicatedSection.modules = duplicatedSection.modules.map((mod: any) => {
        const clonedModule = JSON.parse(JSON.stringify(mod));
        this._regenerateModuleIds(clonedModule);
        return clonedModule;
      });
    }

    // Insert after the original section
    tabsModule.sections.splice(sectionIndex + 1, 0, duplicatedSection);

    this._updateLayout(newLayout);
  }

  /**
   * Deletes a section from a nested tabs module (tabs inside another layout like popup)
   */
  private _deleteNestedTabsSection(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number
  ): void {
    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const tabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;

    if (!tabsModule?.sections?.[sectionIndex]) {
      return;
    }

    // Don't allow deleting the last section
    if (tabsModule.sections.length <= 1) {
      return;
    }

    // Track deleted section ID for default tab update
    const deletedSectionId = tabsModule.sections[sectionIndex]?.id;

    // Remove the section
    tabsModule.sections.splice(sectionIndex, 1);

    // If the deleted section was the default tab, set the first section as default
    if (tabsModule.default_tab === deletedSectionId && tabsModule.sections.length > 0) {
      tabsModule.default_tab = tabsModule.sections[0].id;
    }

    this._updateLayout(newLayout);
  }

  // Edit a tabs section - opens the tabs module settings and scrolls to the Sections area
  private _editTabsSection(
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number
  ): void {
    // Open the tabs module settings
    this._openModuleSettings(rowIndex, columnIndex, moduleIndex);

    // Switch to the general tab
    this._activeModuleTab = 'general';
    this.requestUpdate();

    // Scroll to the Sections section after popup opens
    setTimeout(() => {
      const popupContent = this.shadowRoot?.querySelector('.popup-content');
      const sectionsManager = popupContent?.querySelector('.sections-manager-container');
      if (sectionsManager && popupContent) {
        sectionsManager.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 150);
  }

  /**
   * Duplicates a tabs section (supports both top-level and nested tabs)
   */
  private _duplicateTabsSection(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module (handling nested case)
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
        moduleIndex
      ] as any;
      if (!parentLayout?.modules) return;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]) {
      return;
    }

    // Clone the section
    const sectionToDuplicate = tabsModule.sections[sectionIndex];
    const duplicatedSection = JSON.parse(JSON.stringify(sectionToDuplicate));

    // Generate new IDs for the section and all its modules
    duplicatedSection.id = `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    duplicatedSection.title = `${sectionToDuplicate.title || 'Section'} (Copy)`;

    // Update IDs for all modules in the duplicated section
    if (duplicatedSection.modules) {
      duplicatedSection.modules = duplicatedSection.modules.map((mod: any) => {
        const clonedModule = JSON.parse(JSON.stringify(mod));
        this._regenerateModuleIds(clonedModule);
        return clonedModule;
      });
    }

    // Insert after the original section
    tabsModule.sections.splice(sectionIndex + 1, 0, duplicatedSection);

    this._updateLayout(newLayout);
  }

  /**
   * Deletes a tabs section (supports both top-level and nested tabs)
   */
  private _deleteTabsSection(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module (handling nested case)
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
        moduleIndex
      ] as any;
      if (!parentLayout?.modules) return;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]) {
      return;
    }

    // Don't allow deleting the last section
    if (tabsModule.sections.length <= 1) {
      return;
    }

    // Track deleted section ID for default tab update
    const deletedSectionId = tabsModule.sections[sectionIndex]?.id;

    // Remove the section
    tabsModule.sections.splice(sectionIndex, 1);

    // If the deleted section was the default tab, set the first section as default
    if (tabsModule.default_tab === deletedSectionId && tabsModule.sections.length > 0) {
      tabsModule.default_tab = tabsModule.sections[0].id;
    }

    this._updateLayout(newLayout);
  }

  // Render overflow menu for nested tabs section children (modules inside tabs nested in other layouts like popup)
  private _renderNestedTabsSectionChildOverflowMenu(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    childIndex: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const menuKey = `nested-tabs-section-child-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedTabsIndex}-${sectionIndex}-${childIndex}`;
    const isOpen = this._openOverflowMenuKey === menuKey;

    const menuItems: { icon: string; label: string; action: () => void; destructive?: boolean }[] =
      [
        {
          icon: 'mdi:pencil',
          label: localize('editor.layout.edit', lang, 'Edit'),
          action: () =>
            this._openNestedTabsSectionChildSettings(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedTabsIndex,
              sectionIndex,
              childIndex
            ),
        },
        {
          icon: 'mdi:content-duplicate',
          label: localize('editor.layout.duplicate', lang, 'Duplicate'),
          action: () =>
            this._duplicateNestedTabsSectionChild(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedTabsIndex,
              sectionIndex,
              childIndex
            ),
        },
        {
          icon: 'mdi:delete',
          label: localize('editor.layout.delete', lang, 'Delete'),
          action: () =>
            this._deleteNestedTabsSectionChild(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedTabsIndex,
              sectionIndex,
              childIndex
            ),
          destructive: true,
        },
      ];

    return this._renderOverflowControl(menuKey, menuItems, isOpen, 'tabs-section-child-overflow');
  }

  // Render a tree node for a row
  private _renderTreeRow(row: CardRow, rowIndex: number, totalRows: number): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const isCollapsed = this._collapsedRows.has(rowIndex);
    const rowName = (row as any).row_name || `Row ${rowIndex + 1}`;
    const isLastRow = rowIndex === totalRows - 1;
    const layoutText = this._getCurrentLayoutText(row);
    const hasResponsiveOverrides =
      !!row.responsive_column_layouts && Object.keys(row.responsive_column_layouts).length > 0;

    return html`
      <div
        class="tree-node tree-row ${isLastRow ? 'last-node' : ''} ${
          isCollapsed ? 'collapsed' : ''
        } ${
          this._dropTarget?.type === 'row' &&
          this._dropTarget?.rowIndex === rowIndex &&
          this._dropTarget?.insertEdge === 'inside'
            ? 'drop-target'
            : ''
        }"
        data-drop-type="row"
        data-row-index="${rowIndex}"
        ${isPragmaticTreeDndEnabled() ? treeDndNode(rowTreeNodeData(rowIndex)) : nothing}
        ?draggable=${!isPragmaticTreeDndEnabled()}
        @dragstart=${(e: DragEvent) => {
          if (isPragmaticTreeDndEnabled()) return;
          this._onDragStart(e, 'row', rowIndex);
        }}
        @dragend=${(e: DragEvent) => {
          if (isPragmaticTreeDndEnabled()) return;
          this._onDragEnd(e);
        }}
        @dragover=${(e: DragEvent) => {
          if (isPragmaticTreeDndEnabled()) return;
          this._onDragOver(e);
        }}
        @dragenter=${(e: DragEvent) => {
          if (isPragmaticTreeDndEnabled()) return;
          this._onDragEnter(e, 'row', rowIndex);
        }}
        @dragleave=${(e: DragEvent) => {
          if (isPragmaticTreeDndEnabled()) return;
          this._onDragLeave(e);
        }}
        @drop=${(e: DragEvent) => {
          if (isPragmaticTreeDndEnabled()) return;
          this._onDrop(e, 'row', rowIndex);
        }}
      >
        <div class="tree-node-content">
          <div class="tree-node-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="mdi:view-grid-outline" class="tree-node-icon"></ha-icon>
            <span class="tree-node-title">${rowName}</span>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn layout-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openColumnLayoutSelector(rowIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.column_layout', lang, 'Column Layout')}"
              >
                <ha-icon icon="mdi:view-column-outline"></ha-icon>
                <span
                  class="layout-hover-badge ${hasResponsiveOverrides ? 'has-responsive' : ''}"
                  title="${layoutText}"
                >
                  ${layoutText}
                </span>
              </button>
              <button
                class="tree-action-btn add-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._addColumn(rowIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.add_column', lang, 'Add Column')}"
              >
                <ha-icon icon="mdi:plus"></ha-icon>
              </button>
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openRowSettings(rowIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateRow(rowIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteRow(rowIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderTreeOverflowMenu('row', rowIndex)}
          </div>
        </div>
        <div class="tree-node-children ${this.isFullScreen ? 'columns-horizontal' : ''}">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleRowCollapsed(rowIndex, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    (row as any).columns_template
                      ? html`
                          <div
                            style="
                        display: flex;
                        align-items: center;
                        gap: 6px;
                        padding: 8px 12px;
                        margin: 4px 0;
                        background: rgba(var(--rgb-primary-color, 33, 150, 243), 0.12);
                        border: 1px solid rgba(var(--rgb-primary-color, 33, 150, 243), 0.35);
                        border-radius: 6px;
                        font-size: 12px;
                        color: var(--primary-color);
                      "
                          >
                            <ha-icon
                              icon="mdi:code-braces"
                              style="--mdc-icon-size: 16px;"
                            ></ha-icon>
                            <span
                              ><strong>Dynamic Columns</strong> — managed via
                              <code>columns_template</code>. Edit in YAML mode.</span
                            >
                          </div>
                        `
                      : row.columns && row.columns.length > 0
                        ? repeat(row.columns, treeItemKey, (column, columnIndex) =>
                            this._renderTreeColumn(
                              column,
                              rowIndex,
                              columnIndex,
                              row.columns!.length
                            )
                          )
                        : ''
                  }
                  <div class="tree-add-button-container">
                    <button
                      class="tree-add-btn"
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        this._addColumn(rowIndex);
                      }}
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                      <span>${localize('editor.layout.add_column', lang, 'Add Column')}</span>
                    </button>
                    <button
                      class="tree-paste-column-btn ${this._canPasteColumn() ? 'active' : ''}"
                      ?disabled=${!this._canPasteColumn()}
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        if (this._canPasteColumn()) {
                          this._hasColumnClipboard = true;
                          this._pasteColumn(rowIndex);
                        }
                      }}
                      title="${
                        this._canPasteColumn()
                          ? localize('editor.layout.paste_column', lang, 'Paste Column')
                          : localize('editor.layout.copy_column_first', lang, 'Copy a column first')
                      }"
                    >
                      <ha-icon icon="mdi:clipboard-arrow-down"></ha-icon>
                      <span>${localize('editor.layout.paste_column', lang, 'Paste Column')}</span>
                    </button>
                  </div>
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a tree node for a column
  private _renderTreeColumn(
    column: CardColumn,
    rowIndex: number,
    columnIndex: number,
    totalColumns: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const colKey = `${rowIndex}-${columnIndex}`;
    const isCollapsed = this._collapsedColumns.has(colKey);
    const isLastColumn = columnIndex === totalColumns - 1;

    return html`
      <div
        class="tree-node tree-column ${isLastColumn ? 'last-node' : ''} ${
          isCollapsed ? 'collapsed' : ''
        } ${
          this._dropTarget?.type === 'column' &&
          this._dropTarget?.rowIndex === rowIndex &&
          this._dropTarget?.columnIndex === columnIndex &&
          this._dropTarget?.insertEdge === 'inside'
            ? 'drop-target'
            : ''
        }"
        data-drop-type="column"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) => this._onDragStart(e, 'column', rowIndex, columnIndex)}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) => this._onDragEnter(e, 'column', rowIndex, columnIndex)}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) => this._onDrop(e, 'column', rowIndex, columnIndex)}
      >
        <div class="tree-node-content">
          <div class="tree-node-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="mdi:view-column-outline" class="tree-node-icon"></ha-icon>
            <span class="tree-node-title"
              >${localize('editor.layout.column', lang, 'Column')} ${columnIndex + 1}</span
            >
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn add-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openModuleSelector(rowIndex, columnIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.add_module', lang, 'Add Module')}"
              >
                <ha-icon icon="mdi:plus"></ha-icon>
              </button>
              ${
                this._hasModuleClipboard
                  ? html`
                      <button
                        class="tree-action-btn paste-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._pasteModule(rowIndex, columnIndex);
                        }}
                        @mousedown=${(e: Event) => e.stopPropagation()}
                        title="${localize('editor.layout.paste', lang, 'Paste')}"
                      >
                        <ha-icon icon="mdi:clipboard-arrow-down"></ha-icon>
                      </button>
                    `
                  : ''
              }
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openColumnSettings(rowIndex, columnIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateColumn(rowIndex, columnIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteColumn(rowIndex, columnIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderTreeOverflowMenu('column', rowIndex, columnIndex)}
          </div>
        </div>
        <div class="tree-node-children tree-column-children">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleColumnCollapsed(rowIndex, columnIndex, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    (column as any).modules_template
                      ? html`
                          <div
                            style="
                        display: flex;
                        align-items: center;
                        gap: 6px;
                        padding: 8px 12px;
                        margin: 4px 0;
                        background: rgba(var(--rgb-primary-color, 33, 150, 243), 0.12);
                        border: 1px solid rgba(var(--rgb-primary-color, 33, 150, 243), 0.35);
                        border-radius: 6px;
                        font-size: 12px;
                        color: var(--primary-color);
                      "
                          >
                            <ha-icon
                              icon="mdi:code-braces"
                              style="--mdc-icon-size: 16px;"
                            ></ha-icon>
                            <span
                              ><strong>Dynamic Modules</strong> — managed via
                              <code>modules_template</code>. Edit in YAML mode.</span
                            >
                          </div>
                        `
                      : column.modules && column.modules.length > 0
                        ? repeat(column.modules, treeItemKey, (module, moduleIndex) =>
                            this._renderTreeModule(
                              module,
                              rowIndex,
                              columnIndex,
                              moduleIndex,
                              column.modules!.length
                            )
                          )
                        : ''
                  }
                  <div class="tree-add-button-container">
                    <button
                      class="tree-add-btn"
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        this._openModuleSelector(rowIndex, columnIndex);
                      }}
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                      <span>${localize('editor.layout.add_module', lang, 'Add Module')}</span>
                    </button>
                  </div>
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a tree node for a module
  private _renderTreeModule(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    totalModules: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(module.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
      description: 'Unknown module type',
    };
    const isLayoutModule = this._isLayoutModule(module.type);
    const isLastModule = moduleIndex === totalModules - 1;
    const moduleTitle = this._getModuleDisplayName(module);
    const moduleInfo = this._generateModuleInfo(module);

    // For layout modules (horizontal, vertical, slider, tabs), render with children
    if (isLayoutModule) {
      return this._renderTreeLayoutModule(
        module,
        rowIndex,
        columnIndex,
        moduleIndex,
        totalModules,
        metadata
      );
    }

    const isPagebreak = module.type === 'pagebreak';

    return html`
      <div
        class="tree-node tree-module ${isLastModule ? 'last-node' : ''} ${
          isPagebreak ? 'tree-pagebreak' : ''
        } ${
          this._dropTarget?.type === 'module' &&
          this._dropTarget?.rowIndex === rowIndex &&
          this._dropTarget?.columnIndex === columnIndex &&
          this._dropTarget?.moduleIndex === moduleIndex &&
          this._dropTarget?.insertEdge === 'inside'
            ? 'drop-target'
            : ''
        }"
        data-drop-type="module"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        data-module-index="${moduleIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) =>
          this._onDragStart(e, 'module', rowIndex, columnIndex, moduleIndex)}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(e, 'module', rowIndex, columnIndex, moduleIndex)}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) => this._onDrop(e, 'module', rowIndex, columnIndex, moduleIndex)}
      >
        <div class="tree-node-line"></div>
        <div class="tree-node-dot module-dot"></div>
        <div class="tree-node-content">
          <div class="tree-node-header module-header ${isPagebreak ? 'pagebreak-header' : ''}">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="${metadata.icon}" class="tree-node-icon module-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              ${moduleInfo ? html`<span class="tree-node-subtitle">${moduleInfo}</span>` : ''}
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openModuleSettings(rowIndex, columnIndex, moduleIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn copy-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._copyModule(rowIndex, columnIndex, moduleIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.copy', lang, 'Copy')}"
              >
                <ha-icon icon="mdi:clipboard-arrow-up"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateModule(rowIndex, columnIndex, moduleIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteModule(rowIndex, columnIndex, moduleIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderTreeOverflowMenu('module', rowIndex, columnIndex, moduleIndex)}
          </div>
        </div>
      </div>
    `;
  }

  // Render a tree node for layout modules (horizontal, vertical, slider, tabs)
  private _renderTreeLayoutModule(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    totalModules: number,
    metadata: any
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const layoutModule = module as any;
    const isTabs = module.type === 'tabs';
    const hasChildren = isTabs
      ? layoutModule.sections && layoutModule.sections.length > 0
      : layoutModule.modules && layoutModule.modules.length > 0;
    const isLastModule = moduleIndex === totalModules - 1;
    const moduleKey = `layout-${rowIndex}-${columnIndex}-${moduleIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(moduleKey);

    // Get layout title
    let layoutTitle = metadata?.title || 'Layout';
    if (module.type === 'horizontal') {
      layoutTitle = localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout');
    } else if (module.type === 'vertical') {
      layoutTitle = localize('editor.layout.vertical_layout', lang, 'Vertical Layout');
    } else if (module.type === 'stack') {
      layoutTitle = localize('editor.layout.stack_layout', lang, 'Stack Overlay');
    } else if (module.type === 'slider') {
      layoutTitle = localize('editor.layout.slider_layout', lang, 'Carousel');
    } else if (module.type === 'tabs') {
      layoutTitle = localize('editor.layout.tabs_layout', lang, 'Tabs Layout');
    }
    // A custom Module Name wins over the type label (larrysansan, Oct 28)
    layoutTitle = this._customModuleName(module) || layoutTitle;

    return html`
      <div
        class="tree-node tree-layout-module ${isTabs ? 'tabs-layout' : ''} ${
          isLastModule ? 'last-node' : ''
        } ${isCollapsed ? 'collapsed' : ''}"
        data-drop-type="layout"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        data-module-index="${moduleIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) =>
          this._onDragStart(e, 'module', rowIndex, columnIndex, moduleIndex)}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(e, 'layout', rowIndex, columnIndex, moduleIndex)}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) => this._onDrop(e, 'layout', rowIndex, columnIndex, moduleIndex)}
      >
        <div class="tree-node-content">
          <div class="tree-node-header layout-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon
              icon="${metadata?.icon || 'mdi:view-sequential'}"
              class="tree-node-icon layout-icon"
            ></ha-icon>
            <span class="tree-node-title">${layoutTitle}</span>
            <div class="tree-action-buttons">
              ${
                !isTabs
                  ? html`
                      <button
                        class="tree-action-btn add-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._openLayoutModuleSelector(rowIndex, columnIndex, moduleIndex);
                        }}
                        @mousedown=${(e: Event) => e.stopPropagation()}
                        title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                      </button>
                      ${
                        this._hasModuleClipboard
                          ? html`
                              <button
                                class="tree-action-btn paste-btn"
                                @click=${(e: Event) => {
                                  e.stopPropagation();
                                  this._pasteModuleToLayoutModule(
                                    rowIndex,
                                    columnIndex,
                                    moduleIndex
                                  );
                                }}
                                @mousedown=${(e: Event) => e.stopPropagation()}
                                title="${localize('editor.layout.paste', lang, 'Paste')}"
                              >
                                <ha-icon icon="mdi:clipboard-arrow-down"></ha-icon>
                              </button>
                            `
                          : ''
                      }
                    `
                  : ''
              }
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openModuleSettings(rowIndex, columnIndex, moduleIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn copy-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._copyModule(rowIndex, columnIndex, moduleIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.copy', lang, 'Copy')}"
              >
                <ha-icon icon="mdi:clipboard-arrow-up"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateModule(rowIndex, columnIndex, moduleIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteModule(rowIndex, columnIndex, moduleIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderTreeOverflowMenu('layout-module', rowIndex, columnIndex, moduleIndex)}
          </div>
        </div>
        <div class="tree-node-children">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(moduleKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    isTabs
                      ? html`
                          ${
                            hasChildren
                              ? html`
                                  ${(layoutModule.sections || []).map(
                                    (section: any, sectionIndex: number) =>
                                      this._renderTreeTabsSection(
                                        section,
                                        sectionIndex,
                                        rowIndex,
                                        columnIndex,
                                        moduleIndex,
                                        layoutModule.sections.length
                                      )
                                  )}
                                `
                              : html`
                                  <div
                                    style="padding: 16px; text-align: center; color: var(--secondary-text-color); font-style: italic;"
                                  >
                                    ${localize(
                                      'editor.layout.tabs_no_sections',
                                      lang,
                                      'No sections. Open settings to add sections.'
                                    )}
                                  </div>
                                `
                          }
                        `
                      : html`
                          ${
                            hasChildren
                              ? html`
                                  ${repeat(
                                    layoutModule.modules,
                                    treeItemKey,
                                    (childModule: CardModule, childIndex: number) =>
                                      this._renderTreeLayoutChild(
                                        childModule,
                                        rowIndex,
                                        columnIndex,
                                        moduleIndex,
                                        childIndex,
                                        layoutModule.modules.length
                                      )
                                  )}
                                `
                              : ''
                          }
                          <div class="tree-add-button-container">
                            <button
                              class="tree-add-btn"
                              @click=${(e: Event) => {
                                e.stopPropagation();
                                this._openLayoutModuleSelector(rowIndex, columnIndex, moduleIndex);
                              }}
                            >
                              <ha-icon icon="mdi:plus"></ha-icon>
                              <span
                                >${localize('editor.layout.add_module', lang, 'Add Module')}</span
                              >
                            </button>
                          </div>
                        `
                  }
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a tabs section in tree view
  private _renderTreeTabsSection(
    section: any,
    sectionIndex: number,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    totalSections: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const sectionModules = section.modules || [];
    const hasModules = sectionModules.length > 0;
    const sectionTitle = section.title || `Section ${sectionIndex + 1}`;
    const isLastSection = sectionIndex === totalSections - 1;
    const sectionKey = `tabs-section-${rowIndex}-${columnIndex}-${moduleIndex}-${sectionIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(sectionKey);

    return html`
      <div
        class="tree-node tree-tabs-section ${isLastSection ? 'last-node' : ''} ${
          isCollapsed ? 'collapsed' : ''
        }"
        draggable="true"
        @dragstart=${(e: DragEvent) => {
          e.stopPropagation();
          this._onTabsSectionDragStart(e, rowIndex, columnIndex, moduleIndex, sectionIndex);
        }}
        @dragend=${(e: DragEvent) => this._onDragEnd(e)}
        @dragover=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        @dragenter=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          this._onTabsSectionDragEnter(e, rowIndex, columnIndex, moduleIndex, sectionIndex);
        }}
        @dragleave=${(e: DragEvent) => this._onDragLeave(e)}
        @drop=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          this._onTabsSectionDrop(e, rowIndex, columnIndex, moduleIndex, sectionIndex);
        }}
      >
        <div class="tree-node-content">
          <div
            class="tree-node-header section-header"
            style="background: rgba(var(--rgb-primary-color), 0.15); border-left: 3px solid var(--primary-color);"
          >
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_reorder', lang, 'Drag to reorder')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            ${
              section.icon
                ? html`<ha-icon icon="${section.icon}" class="tree-node-icon"></ha-icon>`
                : html`<ha-icon icon="mdi:tab" class="tree-node-icon"></ha-icon>`
            }
            <span class="tree-node-title">${sectionTitle}</span>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn add-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openTabsSectionModuleSelector(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize(
                  'editor.layout.add_module_to_section',
                  lang,
                  'Add Module to Section'
                )}"
              >
                <ha-icon icon="mdi:plus"></ha-icon>
              </button>
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._editTabsSection(rowIndex, columnIndex, moduleIndex, sectionIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit_section', lang, 'Edit Section')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
            </div>
            ${this._renderTabsSectionOverflowMenu(
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              totalSections
            )}
          </div>
        </div>
        <div
          class="tree-node-children tree-tabs-section-children"
          style="margin-left: 16px;"
          @dragover=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          @dragenter=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            this._onTabsSectionContentDragEnter(
              e,
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex
            );
          }}
          @dragleave=${(e: DragEvent) => this._onDragLeave(e)}
          @drop=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            this._onTabsSectionContentDrop(e, rowIndex, columnIndex, moduleIndex, sectionIndex);
          }}
        >
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(sectionKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    hasModules
                      ? html`
                          ${sectionModules.map((childModule: any, childIndex: number) =>
                            this._renderTreeTabsSectionChild(
                              childModule,
                              rowIndex,
                              columnIndex,
                              moduleIndex,
                              sectionIndex,
                              childIndex,
                              sectionModules.length
                            )
                          )}
                        `
                      : ''
                  }
                  <div class="tree-add-button-container">
                    <button
                      class="tree-add-btn"
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        this._openTabsSectionModuleSelector(
                          rowIndex,
                          columnIndex,
                          moduleIndex,
                          sectionIndex,
                          undefined,
                          false
                        );
                      }}
                      style="border: 1px dashed var(--primary-color); background: rgba(var(--rgb-primary-color), 0.05);"
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                      <span>${localize('editor.layout.add_module', lang, 'Add Module')}</span>
                    </button>
                  </div>
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a child module inside a tabs section in tree view
  private _renderTreeTabsSectionChild(
    childModule: any,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number,
    childIndex: number,
    totalChildren: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(childModule.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = childIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(childModule);
    const moduleInfo = this._generateModuleInfo(childModule);

    // Check if this child is itself a layout module (nested layout)
    const isNestedLayout = this._isLayoutModule(childModule.type);

    if (isNestedLayout) {
      const nestedLayoutTypeTitle =
        childModule.type === 'horizontal'
          ? localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout')
          : childModule.type === 'vertical'
            ? localize('editor.layout.vertical_layout', lang, 'Vertical Layout')
            : childModule.type === 'stack'
              ? localize('editor.layout.stack_layout', lang, 'Stack Overlay')
              : childModule.type === 'tabs'
                ? localize('editor.layout.tabs_layout', lang, 'Tabs Layout')
                : childModule.type === 'slider'
                  ? localize('editor.layout.slider_module', lang, 'Slider Module')
                  : metadata.title;
      const nestedLayoutTitle = this._customModuleName(childModule) || nestedLayoutTypeTitle;

      const nestedModules = childModule.modules || [];
      const layoutKey = `tabs-nested-layout-${rowIndex}-${columnIndex}-${moduleIndex}-${sectionIndex}-${childIndex}`;
      const isCollapsed = this._collapsedPreviewModules.has(layoutKey);

      return html`
        <div
          class="tree-node tree-layout-module ${isLastChild ? 'last-node' : ''} ${
            isCollapsed ? 'collapsed' : ''
          }"
          draggable="true"
          @dragstart=${(e: DragEvent) => {
            e.stopPropagation();
            this._onTabsSectionChildDragStart(
              e,
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex,
              undefined,
              false
            );
          }}
          @dragend=${(e: DragEvent) => this._onLayoutChildDragEnd(e)}
          @dragover=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            this._onTabsSectionNestedLayoutDragOver(
              e,
              childModule,
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex
            );
          }}
          @dragenter=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            this._onTabsSectionNestedLayoutDragOver(
              e,
              childModule,
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex
            );
          }}
          @dragleave=${(e: DragEvent) => this._onDragLeave(e)}
          @drop=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            if (this._isTabsSectionNestedLayoutInsideDrop(e, childModule)) {
              this._onTabsSectionNestedLayoutDrop(
                rowIndex,
                columnIndex,
                moduleIndex,
                sectionIndex,
                childIndex
              );
              return;
            }
            this._onTreeTabsSectionChildDrop(
              e,
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex
            );
          }}
        >
          <div class="tree-node-content">
            <div class="tree-node-header layout-header">
              <div
                class="tree-node-drag-handle"
                title="${localize('editor.layout.drag_to_reorder', lang, 'Drag to reorder')}"
              >
                <ha-icon icon="mdi:drag"></ha-icon>
              </div>
              <ha-icon icon="${metadata.icon}" class="tree-node-icon layout-icon"></ha-icon>
              <div class="tree-node-info">
                <span class="tree-node-title">${nestedLayoutTitle}</span>
                <span class="tree-node-subtitle">${moduleInfo}</span>
              </div>
              <div class="tree-action-buttons">
                ${
                  childModule.type !== 'tabs'
                    ? html`
                        <button
                          class="tree-action-btn add-btn"
                          @click=${(e: Event) => {
                            e.stopPropagation();
                            this._openTabsSectionNestedLayoutModuleSelector(
                              rowIndex,
                              columnIndex,
                              moduleIndex,
                              sectionIndex,
                              childIndex,
                              undefined,
                              false
                            );
                          }}
                          @mousedown=${(e: Event) => e.stopPropagation()}
                          title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                        >
                          <ha-icon icon="mdi:plus"></ha-icon>
                        </button>
                      `
                    : ''
                }
                <button
                  class="tree-action-btn edit-btn"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._openTabsSectionChildSettings(
                      rowIndex,
                      columnIndex,
                      moduleIndex,
                      sectionIndex,
                      childIndex,
                      undefined,
                      false
                    );
                  }}
                  @mousedown=${(e: Event) => e.stopPropagation()}
                  title="${localize('editor.layout.settings', lang, 'Settings')}"
                >
                  <ha-icon icon="mdi:cog"></ha-icon>
                </button>
                <button
                  class="tree-action-btn duplicate-btn"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._duplicateTabsSectionChild(
                      rowIndex,
                      columnIndex,
                      moduleIndex,
                      sectionIndex,
                      childIndex,
                      undefined,
                      false
                    );
                  }}
                  @mousedown=${(e: Event) => e.stopPropagation()}
                  title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
                >
                  <ha-icon icon="mdi:content-duplicate"></ha-icon>
                </button>
                <button
                  class="tree-action-btn delete-btn"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._deleteTabsSectionChild(
                      rowIndex,
                      columnIndex,
                      moduleIndex,
                      sectionIndex,
                      childIndex,
                      undefined,
                      false
                    );
                  }}
                  @mousedown=${(e: Event) => e.stopPropagation()}
                  title="${localize('editor.layout.delete', lang, 'Delete')}"
                >
                  <ha-icon icon="mdi:delete"></ha-icon>
                </button>
              </div>
              ${this._renderTabsSectionChildOverflowMenu(
                rowIndex,
                columnIndex,
                moduleIndex,
                sectionIndex,
                childIndex,
                undefined,
                false
              )}
            </div>
          </div>
          ${
            childModule.type !== 'tabs'
              ? html`
                  <div class="tree-node-children">
                    <div
                      role="button"
                      tabindex="0"
                      data-uc-activate
                      class="tree-track-collapse"
                      @click=${(e: Event) => this._toggleLayoutModuleCollapsed(layoutKey, e)}
                      title="${isCollapsed ? 'Expand' : 'Collapse'}"
                    >
                      <ha-icon
                        icon="mdi:chevron-down"
                        class="track-chevron"
                        style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
                      ></ha-icon>
                    </div>
                    ${
                      !isCollapsed
                        ? html`
                            ${nestedModules.map((nestedChild: any, nestedChildIndex: number) =>
                              this._renderTreeTabsSectionNestedChild(
                                nestedChild,
                                rowIndex,
                                columnIndex,
                                moduleIndex,
                                sectionIndex,
                                childIndex,
                                nestedChildIndex,
                                nestedModules.length
                              )
                            )}
                            <div class="tree-add-button-container">
                              <button
                                class="tree-add-btn"
                                @click=${(e: Event) => {
                                  e.stopPropagation();
                                  this._openTabsSectionNestedLayoutModuleSelector(
                                    rowIndex,
                                    columnIndex,
                                    moduleIndex,
                                    sectionIndex,
                                    childIndex,
                                    undefined,
                                    false
                                  );
                                }}
                              >
                                <ha-icon icon="mdi:plus"></ha-icon>
                                <span
                                  >${localize('editor.layout.add_module', lang, 'Add Module')}</span
                                >
                              </button>
                            </div>
                          `
                        : ''
                    }
                  </div>
                `
              : ''
          }
        </div>
      `;
    }

    return html`
      <div
        class="tree-node tree-module ${isLastChild ? 'last-node' : ''}"
        draggable="true"
        @dragstart=${(e: DragEvent) => {
          e.stopPropagation();
          this._onTabsSectionChildDragStart(
            e,
            rowIndex,
            columnIndex,
            moduleIndex,
            sectionIndex,
            childIndex,
            undefined,
            false
          );
        }}
        @dragend=${(e: DragEvent) => this._onLayoutChildDragEnd(e)}
        @dragover=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        @dragenter=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          this._onTreeTabsSectionChildDragEnter(
            e,
            rowIndex,
            columnIndex,
            moduleIndex,
            sectionIndex,
            childIndex
          );
        }}
        @dragleave=${(e: DragEvent) => this._onDragLeave(e)}
        @drop=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          this._onTreeTabsSectionChildDrop(
            e,
            rowIndex,
            columnIndex,
            moduleIndex,
            sectionIndex,
            childIndex
          );
        }}
      >
        <div class="tree-node-content">
          <div class="tree-node-header module-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_reorder', lang, 'Drag to reorder')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              <span class="tree-node-subtitle">${moduleInfo}</span>
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openTabsSectionChildSettings(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    childIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateTabsSectionChild(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    childIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteTabsSectionChild(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    childIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderTabsSectionChildOverflowMenu(
              rowIndex,
              columnIndex,
              moduleIndex,
              sectionIndex,
              childIndex,
              undefined,
              false
            )}
          </div>
        </div>
      </div>
    `;
  }

  // Render a child module inside a nested layout that lives inside a tabs section (tree view)
  private _renderTreeTabsSectionNestedChild(
    childModule: any,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number,
    layoutChildIndex: number,
    nestedChildIndex: number,
    totalChildren: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(childModule.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = nestedChildIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(childModule);
    const moduleInfo = this._generateModuleInfo(childModule);
    const isDeeperLayout = this._isLayoutModule(childModule.type) && childModule.type !== 'tabs';

    if (isDeeperLayout) {
      const deepModules = childModule.modules || [];
      const layoutKey = `tabs-deep-nested-layout-${rowIndex}-${columnIndex}-${moduleIndex}-${sectionIndex}-${layoutChildIndex}-${nestedChildIndex}`;
      const isCollapsed = this._collapsedPreviewModules.has(layoutKey);

      return html`
        <div
          class="tree-node tree-layout-module ${isLastChild ? 'last-node' : ''} ${
            isCollapsed ? 'collapsed' : ''
          }"
        >
          <div class="tree-node-content">
            <div class="tree-node-header layout-header">
              <ha-icon icon="${metadata.icon}" class="tree-node-icon layout-icon"></ha-icon>
              <div class="tree-node-info">
                <span class="tree-node-title">${moduleTitle}</span>
                <span class="tree-node-subtitle">${moduleInfo}</span>
              </div>
              <div class="tree-action-buttons">
                <button
                  class="tree-action-btn add-btn"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._openTabsSectionDeeplyNestedLayoutModuleSelector(
                      rowIndex,
                      columnIndex,
                      moduleIndex,
                      sectionIndex,
                      layoutChildIndex,
                      nestedChildIndex,
                      undefined,
                      false
                    );
                  }}
                  @mousedown=${(e: Event) => e.stopPropagation()}
                  title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                >
                  <ha-icon icon="mdi:plus"></ha-icon>
                </button>
                <button
                  class="tree-action-btn edit-btn"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._openTabsSectionNestedLayoutChildSettings(
                      rowIndex,
                      columnIndex,
                      moduleIndex,
                      sectionIndex,
                      layoutChildIndex,
                      nestedChildIndex,
                      undefined,
                      false
                    );
                  }}
                  @mousedown=${(e: Event) => e.stopPropagation()}
                  title="${localize('editor.layout.settings', lang, 'Settings')}"
                >
                  <ha-icon icon="mdi:cog"></ha-icon>
                </button>
                <button
                  class="tree-action-btn duplicate-btn"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._duplicateTabsSectionNestedLayoutChild(
                      rowIndex,
                      columnIndex,
                      moduleIndex,
                      sectionIndex,
                      layoutChildIndex,
                      nestedChildIndex,
                      undefined,
                      false
                    );
                  }}
                  @mousedown=${(e: Event) => e.stopPropagation()}
                  title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
                >
                  <ha-icon icon="mdi:content-duplicate"></ha-icon>
                </button>
                <button
                  class="tree-action-btn delete-btn"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    this._deleteTabsSectionNestedLayoutChild(
                      rowIndex,
                      columnIndex,
                      moduleIndex,
                      sectionIndex,
                      layoutChildIndex,
                      nestedChildIndex,
                      undefined,
                      false
                    );
                  }}
                  @mousedown=${(e: Event) => e.stopPropagation()}
                  title="${localize('editor.layout.delete', lang, 'Delete')}"
                >
                  <ha-icon icon="mdi:delete"></ha-icon>
                </button>
              </div>
            </div>
          </div>
          <div class="tree-node-children">
            <div
              role="button"
              tabindex="0"
              data-uc-activate
              class="tree-track-collapse"
              @click=${(e: Event) => this._toggleLayoutModuleCollapsed(layoutKey, e)}
              title="${isCollapsed ? 'Expand' : 'Collapse'}"
            >
              <ha-icon
                icon="mdi:chevron-down"
                class="track-chevron"
                style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
              ></ha-icon>
            </div>
            ${
              !isCollapsed
                ? html`
                    ${deepModules.map((deepChild: any, deepNestedChildIndex: number) =>
                      this._renderTreeTabsSectionDeepNestedChild(
                        deepChild,
                        rowIndex,
                        columnIndex,
                        moduleIndex,
                        sectionIndex,
                        layoutChildIndex,
                        nestedChildIndex,
                        deepNestedChildIndex,
                        deepModules.length
                      )
                    )}
                    <div class="tree-add-button-container">
                      <button
                        class="tree-add-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._openTabsSectionDeeplyNestedLayoutModuleSelector(
                            rowIndex,
                            columnIndex,
                            moduleIndex,
                            sectionIndex,
                            layoutChildIndex,
                            nestedChildIndex,
                            undefined,
                            false
                          );
                        }}
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                        <span>${localize('editor.layout.add_module', lang, 'Add Module')}</span>
                      </button>
                    </div>
                  `
                : ''
            }
          </div>
        </div>
      `;
    }

    return html`
      <div class="tree-node tree-module ${isLastChild ? 'last-node' : ''}">
        <div class="tree-node-content">
          <div class="tree-node-header module-header">
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              <span class="tree-node-subtitle">${moduleInfo}</span>
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openTabsSectionNestedLayoutChildSettings(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    nestedChildIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateTabsSectionNestedLayoutChild(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    nestedChildIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteTabsSectionNestedLayoutChild(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    nestedChildIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Render a child module inside a deeply nested layout (layout > layout > tabs section) in tree view
  private _renderTreeTabsSectionDeepNestedChild(
    childModule: any,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number,
    layoutChildIndex: number,
    nestedChildIndex: number,
    deepNestedChildIndex: number,
    totalChildren: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(childModule.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = deepNestedChildIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(childModule);
    const moduleInfo = this._generateModuleInfo(childModule);

    return html`
      <div class="tree-node tree-module ${isLastChild ? 'last-node' : ''}">
        <div class="tree-node-content">
          <div class="tree-node-header module-header">
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              <span class="tree-node-subtitle">${moduleInfo}</span>
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openTabsSectionDeeplyNestedLayoutChildSettings(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    nestedChildIndex,
                    deepNestedChildIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateTabsSectionDeeplyNestedLayoutChild(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    nestedChildIndex,
                    deepNestedChildIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteTabsSectionDeeplyNestedLayoutChild(
                    rowIndex,
                    columnIndex,
                    moduleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    nestedChildIndex,
                    deepNestedChildIndex,
                    undefined,
                    false
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Render a child module inside a layout module
  private _renderTreeLayoutChild(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    childIndex: number,
    totalChildren: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(module.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = childIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(module);
    const moduleInfo = this._generateModuleInfo(module);

    // Check if this child is itself a layout module (nested layout)
    const isNestedLayout = this._isLayoutModule(module.type);
    const isPagebreak = module.type === 'pagebreak';

    if (isNestedLayout) {
      return this._renderTreeNestedLayoutChild(
        module,
        rowIndex,
        columnIndex,
        parentModuleIndex,
        childIndex,
        totalChildren,
        metadata
      );
    }

    return html`
      <div
        class="tree-node tree-layout-child ${isLastChild ? 'last-node' : ''} ${
          isPagebreak ? 'tree-pagebreak' : ''
        }"
        data-drop-type="layout-child"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        data-module-index="${parentModuleIndex}"
        data-child-index="${childIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) =>
          this._onTreeLayoutChildDragStart(e, rowIndex, columnIndex, parentModuleIndex, childIndex)}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(
            e,
            'layout-child',
            rowIndex,
            columnIndex,
            parentModuleIndex,
            childIndex
          )}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) =>
          this._onTreeLayoutChildDrop(e, rowIndex, columnIndex, parentModuleIndex, childIndex)}
      >
        <div class="tree-node-line"></div>
        <div class="tree-node-dot child-dot"></div>
        <div class="tree-node-content">
          <div class="tree-node-header child-header ${isPagebreak ? 'pagebreak-header' : ''}">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              ${moduleInfo ? html`<span class="tree-node-subtitle">${moduleInfo}</span>` : ''}
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openLayoutChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn copy-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._copyLayoutChildModule(rowIndex, columnIndex, parentModuleIndex, childIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.copy', lang, 'Copy')}"
              >
                <ha-icon icon="mdi:clipboard-arrow-up"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateLayoutChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteLayoutChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderLayoutChildOverflowMenu(
              'layout-child',
              rowIndex,
              columnIndex,
              parentModuleIndex,
              childIndex
            )}
          </div>
        </div>
      </div>
    `;
  }

  // Render a nested layout module (layout inside another layout)
  private _renderTreeNestedLayoutChild(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    childIndex: number,
    totalChildren: number,
    metadata: any
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const layoutModule = module as any;
    const isTabs = module.type === 'tabs';
    const hasChildren = isTabs
      ? layoutModule.sections && layoutModule.sections.length > 0
      : layoutModule.modules && layoutModule.modules.length > 0;
    const isLastChild = childIndex === totalChildren - 1;
    const moduleKey = `nested-layout-${rowIndex}-${columnIndex}-${parentModuleIndex}-${childIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(moduleKey);

    // Get layout title
    let layoutTitle = metadata?.title || 'Layout';
    if (module.type === 'horizontal') {
      layoutTitle = localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout');
    } else if (module.type === 'vertical') {
      layoutTitle = localize('editor.layout.vertical_layout', lang, 'Vertical Layout');
    } else if (module.type === 'stack') {
      layoutTitle = localize('editor.layout.stack_layout', lang, 'Stack Overlay');
    } else if (module.type === 'slider') {
      layoutTitle = localize('editor.layout.slider_layout', lang, 'Carousel');
    } else if (module.type === 'tabs') {
      layoutTitle = localize('editor.layout.tabs_layout', lang, 'Tabs Layout');
    }
    // A custom Module Name wins over the type label (larrysansan, Oct 28)
    layoutTitle = this._customModuleName(module) || layoutTitle;

    return html`
      <div
        class="tree-node tree-nested-layout ${isTabs ? 'tabs-layout' : ''} ${
          isLastChild ? 'last-node' : ''
        } ${isCollapsed ? 'collapsed' : ''}"
        data-drop-type="nested-layout"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        data-module-index="${parentModuleIndex}"
        data-child-index="${childIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) =>
          this._onTreeLayoutChildDragStart(e, rowIndex, columnIndex, parentModuleIndex, childIndex)}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(
            e,
            'nested-layout',
            rowIndex,
            columnIndex,
            parentModuleIndex,
            childIndex
          )}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) =>
          this._onTreeNestedLayoutDrop(e, rowIndex, columnIndex, parentModuleIndex, childIndex)}
      >
        <div class="tree-node-content">
          <div class="tree-node-header layout-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon
              icon="${metadata?.icon || 'mdi:view-sequential'}"
              class="tree-node-icon layout-icon"
            ></ha-icon>
            <span class="tree-node-title">${layoutTitle}</span>
            <div class="tree-action-buttons">
              ${
                !isTabs
                  ? html`
                      <button
                        class="tree-action-btn add-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._openNestedLayoutModuleSelector(
                            rowIndex,
                            columnIndex,
                            parentModuleIndex,
                            childIndex
                          );
                        }}
                        @mousedown=${(e: Event) => e.stopPropagation()}
                        title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                      </button>
                      ${
                        this._hasModuleClipboard
                          ? html`
                              <button
                                class="tree-action-btn paste-btn"
                                @click=${(e: Event) => {
                                  e.stopPropagation();
                                  this._pasteModuleToNestedLayoutModule(
                                    rowIndex,
                                    columnIndex,
                                    parentModuleIndex,
                                    childIndex
                                  );
                                }}
                                @mousedown=${(e: Event) => e.stopPropagation()}
                                title="${localize('editor.layout.paste', lang, 'Paste')}"
                              >
                                <ha-icon icon="mdi:clipboard-arrow-down"></ha-icon>
                              </button>
                            `
                          : ''
                      }
                    `
                  : ''
              }
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openLayoutChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn copy-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._copyLayoutChildModule(rowIndex, columnIndex, parentModuleIndex, childIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.copy', lang, 'Copy')}"
              >
                <ha-icon icon="mdi:clipboard-arrow-up"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateLayoutChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteLayoutChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderLayoutChildOverflowMenu(
              'nested-layout',
              rowIndex,
              columnIndex,
              parentModuleIndex,
              childIndex
            )}
          </div>
        </div>
        <div class="tree-node-children">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(moduleKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    isTabs
                      ? html`
                          ${
                            hasChildren
                              ? html`
                                  ${(layoutModule.sections || []).map(
                                    (section: any, sectionIndex: number) =>
                                      this._renderTreeNestedTabsSection(
                                        section,
                                        sectionIndex,
                                        rowIndex,
                                        columnIndex,
                                        parentModuleIndex,
                                        childIndex,
                                        layoutModule.sections.length
                                      )
                                  )}
                                `
                              : html`
                                  <div
                                    style="padding: 16px; text-align: center; color: var(--secondary-text-color); font-style: italic;"
                                  >
                                    ${localize(
                                      'editor.layout.tabs_no_sections',
                                      lang,
                                      'No sections. Open settings to add sections.'
                                    )}
                                  </div>
                                `
                          }
                        `
                      : html`
                          ${
                            hasChildren
                              ? html`
                                  ${repeat(
                                    layoutModule.modules,
                                    treeItemKey,
                                    (nestedChild: CardModule, nestedIndex: number) =>
                                      this._renderTreeDeepNestedChild(
                                        nestedChild,
                                        rowIndex,
                                        columnIndex,
                                        parentModuleIndex,
                                        childIndex,
                                        nestedIndex,
                                        layoutModule.modules.length
                                      )
                                  )}
                                `
                              : ''
                          }
                          <div class="tree-add-button-container">
                            <button
                              class="tree-add-btn"
                              @click=${(e: Event) => {
                                e.stopPropagation();
                                this._openNestedLayoutModuleSelector(
                                  rowIndex,
                                  columnIndex,
                                  parentModuleIndex,
                                  childIndex
                                );
                              }}
                            >
                              <ha-icon icon="mdi:plus"></ha-icon>
                              <span
                                >${localize('editor.layout.add_module', lang, 'Add Module')}</span
                              >
                            </button>
                          </div>
                        `
                  }
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a tabs section inside a nested tabs layout (tabs inside another layout like popup)
  private _renderTreeNestedTabsSection(
    section: any,
    sectionIndex: number,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    totalSections: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const sectionModules = section.modules || [];
    const hasModules = sectionModules.length > 0;
    const sectionTitle = section.title || `Section ${sectionIndex + 1}`;
    const isLastSection = sectionIndex === totalSections - 1;
    const sectionKey = `nested-tabs-section-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedTabsIndex}-${sectionIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(sectionKey);

    return html`
      <div
        class="tree-node tree-tabs-section ${isLastSection ? 'last-node' : ''} ${
          isCollapsed ? 'collapsed' : ''
        }"
        draggable="true"
        @dragstart=${(e: DragEvent) => {
          e.stopPropagation();
          this._onNestedTabsSectionDragStart(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex
          );
        }}
        @dragend=${(e: DragEvent) => this._onDragEnd(e)}
        @dragover=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        @dragenter=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        @dragleave=${(e: DragEvent) => this._onDragLeave(e)}
        @drop=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          this._onNestedTabsSectionDrop(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex
          );
        }}
      >
        <div class="tree-node-content">
          <div
            class="tree-node-header section-header"
            style="background: rgba(var(--rgb-primary-color), 0.15); border-left: 3px solid var(--primary-color);"
          >
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_reorder', lang, 'Drag to reorder')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            ${
              section.icon
                ? html`<ha-icon icon="${section.icon}" class="tree-node-icon"></ha-icon>`
                : html`<ha-icon icon="mdi:tab" class="tree-node-icon"></ha-icon>`
            }
            <span class="tree-node-title">${sectionTitle}</span>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn add-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openNestedTabsSectionModuleSelector(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedTabsIndex,
                    sectionIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize(
                  'editor.layout.add_module_to_section',
                  lang,
                  'Add Module to Section'
                )}"
              >
                <ha-icon icon="mdi:plus"></ha-icon>
              </button>
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  // Open the parent layout child settings for the nested tabs module
                  this._openLayoutChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedTabsIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit_section', lang, 'Edit Section')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
            </div>
            ${this._renderNestedTabsSectionOverflowMenu(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedTabsIndex,
              sectionIndex,
              totalSections
            )}
          </div>
        </div>
        <div
          class="tree-node-children tree-tabs-section-children"
          style="margin-left: 16px;"
          @dragover=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          @dragenter=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          @dragleave=${(e: DragEvent) => this._onDragLeave(e)}
          @drop=${(e: DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            const target = e.currentTarget as HTMLElement;
            if (target) target.classList.remove('drag-over');
            this._onNestedTabsSectionContentDrop(
              e,
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedTabsIndex,
              sectionIndex
            );
          }}
        >
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(sectionKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    hasModules
                      ? html`
                          ${sectionModules.map((childModule: any, childIndex: number) =>
                            this._renderTreeNestedTabsSectionChild(
                              childModule,
                              rowIndex,
                              columnIndex,
                              parentModuleIndex,
                              nestedTabsIndex,
                              sectionIndex,
                              childIndex,
                              sectionModules.length
                            )
                          )}
                        `
                      : ''
                  }
                  <div class="tree-add-button-container">
                    <button
                      class="tree-add-btn"
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        this._openNestedTabsSectionModuleSelector(
                          rowIndex,
                          columnIndex,
                          parentModuleIndex,
                          nestedTabsIndex,
                          sectionIndex
                        );
                      }}
                      style="border: 1px dashed var(--primary-color); background: rgba(var(--rgb-primary-color), 0.05);"
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                      <span>${localize('editor.layout.add_module', lang, 'Add Module')}</span>
                    </button>
                  </div>
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a child module inside a nested tabs section
  private _renderTreeNestedTabsSectionChild(
    childModule: any,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    childIndex: number,
    totalChildren: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(childModule.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = childIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(childModule);
    const moduleInfo = this._generateModuleInfo(childModule);

    // Check if this child is itself a layout module (nested layout)
    const isNestedLayout = this._isLayoutModule(childModule.type);

    if (isNestedLayout) {
      return this._renderTreeNestedTabsSectionLayoutChild(
        childModule,
        rowIndex,
        columnIndex,
        parentModuleIndex,
        nestedTabsIndex,
        sectionIndex,
        childIndex,
        totalChildren,
        metadata
      );
    }

    return html`
      <div
        class="tree-node tree-module ${isLastChild ? 'last-node' : ''}"
        draggable="true"
        @dragstart=${(e: DragEvent) => {
          e.stopPropagation();
          this._onNestedTabsSectionChildDragStart(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex,
            childIndex
          );
        }}
        @dragend=${(e: DragEvent) => this._onLayoutChildDragEnd(e)}
        @dragover=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        @dragenter=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          this._showTabsDropLine(e.currentTarget as HTMLElement | null);
        }}
        @dragleave=${(e: DragEvent) => this._onDragLeave(e)}
        @drop=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          const target = e.currentTarget as HTMLElement;
          if (target) target.style.borderTop = '';
          this._onNestedTabsSectionChildDrop(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex,
            childIndex
          );
        }}
      >
        <div class="tree-node-content">
          <div class="tree-node-header module-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_reorder', lang, 'Drag to reorder')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              <span class="tree-node-subtitle">${moduleInfo}</span>
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openNestedTabsSectionChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedTabsIndex,
                    sectionIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateNestedTabsSectionChild(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedTabsIndex,
                    sectionIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteNestedTabsSectionChild(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedTabsIndex,
                    sectionIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderNestedTabsSectionChildOverflowMenu(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedTabsIndex,
              sectionIndex,
              childIndex
            )}
          </div>
        </div>
      </div>
    `;
  }

  // Render a layout module inside a nested tabs section (e.g., Horizontal inside Tabs inside Popup)
  private _renderTreeNestedTabsSectionLayoutChild(
    childModule: any,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    childIndex: number,
    totalChildren: number,
    metadata: any
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const layoutModule = childModule as any;
    const isTabs = childModule.type === 'tabs';
    const hasChildren = isTabs
      ? layoutModule.sections && layoutModule.sections.length > 0
      : layoutModule.modules && layoutModule.modules.length > 0;
    const isLastChild = childIndex === totalChildren - 1;
    const moduleKey = `nested-tabs-section-layout-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedTabsIndex}-${sectionIndex}-${childIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(moduleKey);

    // Get layout title
    let layoutTitle = metadata?.title || 'Layout';
    if (childModule.type === 'horizontal') {
      layoutTitle = localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout');
    } else if (childModule.type === 'vertical') {
      layoutTitle = localize('editor.layout.vertical_layout', lang, 'Vertical Layout');
    } else if (childModule.type === 'stack') {
      layoutTitle = localize('editor.layout.stack_layout', lang, 'Stack Overlay');
    } else if (childModule.type === 'slider') {
      layoutTitle = localize('editor.layout.slider_layout', lang, 'Carousel');
    } else if (childModule.type === 'tabs') {
      layoutTitle = localize('editor.layout.tabs_layout', lang, 'Tabs Layout');
    } else if (childModule.type === 'popup') {
      layoutTitle = localize('editor.layout.popup_layout', lang, 'Popup');
    } else if (childModule.type === 'accordion') {
      layoutTitle = localize('editor.layout.accordion_layout', lang, 'Accordion');
    }
    // A custom Module Name wins over the type label (larrysansan, Oct 28)
    layoutTitle = this._customModuleName(childModule) || layoutTitle;

    return html`
      <div
        class="tree-node tree-nested-layout ${isTabs ? 'tabs-layout' : ''} ${
          isLastChild ? 'last-node' : ''
        } ${isCollapsed ? 'collapsed' : ''}"
        draggable="true"
        @dragstart=${(e: DragEvent) => {
          e.stopPropagation();
          this._onNestedTabsSectionChildDragStart(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex,
            childIndex
          );
        }}
        @dragend=${(e: DragEvent) => this._onLayoutChildDragEnd(e)}
        @dragover=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        @dragenter=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          this._showTabsDropLine(e.currentTarget as HTMLElement | null);
        }}
        @dragleave=${(e: DragEvent) => this._onDragLeave(e)}
        @drop=${(e: DragEvent) => {
          e.preventDefault();
          e.stopPropagation();
          const target = e.currentTarget as HTMLElement;
          if (target) target.style.borderTop = '';
          this._onNestedTabsSectionChildDrop(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex,
            childIndex
          );
        }}
      >
        <div class="tree-node-content">
          <div class="tree-node-header layout-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon
              icon="${metadata?.icon || 'mdi:view-sequential'}"
              class="tree-node-icon layout-icon"
            ></ha-icon>
            <span class="tree-node-title">${layoutTitle}</span>
            <div class="tree-action-buttons">
              ${
                !isTabs
                  ? html`
                      <button
                        class="tree-action-btn add-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._openNestedTabsSectionLayoutChildModuleSelector(
                            rowIndex,
                            columnIndex,
                            parentModuleIndex,
                            nestedTabsIndex,
                            sectionIndex,
                            childIndex
                          );
                        }}
                        @mousedown=${(e: Event) => e.stopPropagation()}
                        title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                      </button>
                    `
                  : ''
              }
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openNestedTabsSectionChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedTabsIndex,
                    sectionIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateNestedTabsSectionChild(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedTabsIndex,
                    sectionIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteNestedTabsSectionChild(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedTabsIndex,
                    sectionIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderNestedTabsSectionChildOverflowMenu(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedTabsIndex,
              sectionIndex,
              childIndex
            )}
          </div>
        </div>
        <div class="tree-node-children">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(moduleKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    isTabs
                      ? html`
                          ${
                            hasChildren
                              ? html`
                                  ${(layoutModule.sections || []).map(
                                    (section: any, nestedSectionIndex: number) =>
                                      this._renderTreeDeeplyNestedTabsSection(
                                        section,
                                        nestedSectionIndex,
                                        rowIndex,
                                        columnIndex,
                                        parentModuleIndex,
                                        nestedTabsIndex,
                                        sectionIndex,
                                        childIndex,
                                        layoutModule.sections.length
                                      )
                                  )}
                                `
                              : html`
                                  <div
                                    style="padding: 16px; text-align: center; color: var(--secondary-text-color); font-style: italic;"
                                  >
                                    ${localize(
                                      'editor.layout.tabs_no_sections',
                                      lang,
                                      'No sections. Open settings to add sections.'
                                    )}
                                  </div>
                                `
                          }
                        `
                      : html`
                          ${
                            hasChildren
                              ? html`
                                  ${repeat(
                                    layoutModule.modules,
                                    treeItemKey,
                                    (nestedChild: CardModule, nestedIndex: number) =>
                                      this._renderTreeNestedTabsSectionLayoutChildChild(
                                        nestedChild,
                                        rowIndex,
                                        columnIndex,
                                        parentModuleIndex,
                                        nestedTabsIndex,
                                        sectionIndex,
                                        childIndex,
                                        nestedIndex,
                                        layoutModule.modules.length
                                      )
                                  )}
                                `
                              : ''
                          }
                          <div class="tree-add-button-container">
                            <button
                              class="tree-add-btn"
                              @click=${(e: Event) => {
                                e.stopPropagation();
                                this._openNestedTabsSectionLayoutChildModuleSelector(
                                  rowIndex,
                                  columnIndex,
                                  parentModuleIndex,
                                  nestedTabsIndex,
                                  sectionIndex,
                                  childIndex
                                );
                              }}
                            >
                              <ha-icon icon="mdi:plus"></ha-icon>
                              <span
                                >${localize('editor.layout.add_module', lang, 'Add Module')}</span
                              >
                            </button>
                          </div>
                        `
                  }
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a child of a layout module that's inside a nested tabs section (e.g., Icon inside Horizontal inside Tabs inside Popup)
  private _renderTreeNestedTabsSectionLayoutChildChild(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    layoutChildIndex: number,
    childIndex: number,
    totalChildren: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(module.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = childIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(module);
    const moduleInfo = this._generateModuleInfo(module);

    // Check if this child is itself a layout module (further nesting)
    const isNestedLayout = this._isLayoutModule(module.type);

    if (isNestedLayout) {
      return this._renderTreeDeeplyNestedTabsSectionLayoutChild(
        module,
        rowIndex,
        columnIndex,
        parentModuleIndex,
        nestedTabsIndex,
        sectionIndex,
        layoutChildIndex,
        childIndex,
        totalChildren,
        metadata
      );
    }

    return html`
      <div
        class="tree-node tree-deep-child ${isLastChild ? 'last-node' : ''}"
        @dragover=${this._onDragOver}
        @dragleave=${this._onDragLeave}
      >
        <div class="tree-node-line"></div>
        <div class="tree-node-dot child-dot"></div>
        <div class="tree-node-content">
          <div class="tree-node-header child-header">
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              ${moduleInfo ? html`<span class="tree-node-subtitle">${moduleInfo}</span>` : ''}
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openTabsSectionNestedLayoutChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    childIndex,
                    nestedTabsIndex,
                    true
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateTabsSectionNestedLayoutChild(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    childIndex,
                    nestedTabsIndex,
                    true
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteTabsSectionNestedLayoutChild(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    childIndex,
                    nestedTabsIndex,
                    true
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Render a deeply nested layout inside a tabs section layout child (e.g., Vertical inside Horizontal inside Tabs inside Popup)
  private _renderTreeDeeplyNestedTabsSectionLayoutChild(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    layoutChildIndex: number,
    childIndex: number,
    totalChildren: number,
    metadata: any
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const layoutModule = module as any;
    const isTabs = module.type === 'tabs';
    const hasChildren = isTabs
      ? layoutModule.sections && layoutModule.sections.length > 0
      : layoutModule.modules && layoutModule.modules.length > 0;
    const isLastChild = childIndex === totalChildren - 1;
    const moduleKey = `deeply-nested-tabs-section-layout-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedTabsIndex}-${sectionIndex}-${layoutChildIndex}-${childIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(moduleKey);

    // Get layout title
    let layoutTitle = metadata?.title || 'Layout';
    if (module.type === 'horizontal') {
      layoutTitle = localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout');
    } else if (module.type === 'vertical') {
      layoutTitle = localize('editor.layout.vertical_layout', lang, 'Vertical Layout');
    } else if (module.type === 'stack') {
      layoutTitle = localize('editor.layout.stack_layout', lang, 'Stack Overlay');
    } else if (module.type === 'slider') {
      layoutTitle = localize('editor.layout.slider_layout', lang, 'Carousel');
    } else if (module.type === 'tabs') {
      layoutTitle = localize('editor.layout.tabs_layout', lang, 'Tabs Layout');
    } else if (module.type === 'popup') {
      layoutTitle = localize('editor.layout.popup_layout', lang, 'Popup');
    } else if (module.type === 'accordion') {
      layoutTitle = localize('editor.layout.accordion_layout', lang, 'Accordion');
    }
    // A custom Module Name wins over the type label (larrysansan, Oct 28)
    layoutTitle = this._customModuleName(module) || layoutTitle;

    return html`
      <div
        class="tree-node tree-nested-layout ${isTabs ? 'tabs-layout' : ''} ${
          isLastChild ? 'last-node' : ''
        } ${isCollapsed ? 'collapsed' : ''}"
        @dragover=${this._onDragOver}
        @dragleave=${this._onDragLeave}
      >
        <div class="tree-node-content">
          <div class="tree-node-header layout-header">
            <ha-icon
              icon="${metadata?.icon || 'mdi:view-sequential'}"
              class="tree-node-icon layout-icon"
            ></ha-icon>
            <span class="tree-node-title">${layoutTitle}</span>
            <div class="tree-action-buttons">
              ${
                !isTabs
                  ? html`
                      <button
                        class="tree-action-btn add-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._openTabsSectionDeeplyNestedLayoutModuleSelector(
                            rowIndex,
                            columnIndex,
                            parentModuleIndex,
                            sectionIndex,
                            layoutChildIndex,
                            childIndex,
                            nestedTabsIndex,
                            true
                          );
                        }}
                        @mousedown=${(e: Event) => e.stopPropagation()}
                        title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                      </button>
                    `
                  : ''
              }
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openTabsSectionNestedLayoutChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    childIndex,
                    nestedTabsIndex,
                    true
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateTabsSectionNestedLayoutChild(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    childIndex,
                    nestedTabsIndex,
                    true
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteTabsSectionNestedLayoutChild(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    sectionIndex,
                    layoutChildIndex,
                    childIndex,
                    nestedTabsIndex,
                    true
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
          </div>
        </div>
        <div class="tree-node-children">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(moduleKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    hasChildren
                      ? html`
                          ${repeat(
                            layoutModule.modules,
                            treeItemKey,
                            (deepChild: CardModule, deepIndex: number) => html`
                              <div
                                class="tree-node tree-deep-child ${
                                  deepIndex === layoutModule.modules.length - 1 ? 'last-node' : ''
                                }"
                              >
                                <div class="tree-node-line"></div>
                                <div class="tree-node-dot child-dot"></div>
                                <div class="tree-node-content">
                                  <div class="tree-node-header child-header">
                                    <ha-icon
                                      icon="${getModuleRegistry().getModuleMetadata(deepChild.type)?.icon || 'mdi:help-circle'}"
                                      class="tree-node-icon"
                                    ></ha-icon>
                                    <div class="tree-node-info">
                                      <span class="tree-node-title"
                                        >${this._getModuleDisplayName(deepChild)}</span
                                      >
                                      <span class="tree-node-subtitle"
                                        >${this._generateModuleInfo(deepChild)}</span
                                      >
                                    </div>
                                    <div class="tree-action-buttons">
                                      <button
                                        class="tree-action-btn edit-btn"
                                        @click=${(e: Event) => {
                                          e.stopPropagation();
                                          // Open settings for this deeply nested child
                                        }}
                                        @mousedown=${(e: Event) => e.stopPropagation()}
                                        title="${localize('editor.layout.edit', lang, 'Edit')}"
                                      >
                                        <ha-icon icon="mdi:pencil"></ha-icon>
                                      </button>
                                      <button
                                        class="tree-action-btn delete-btn"
                                        @click=${(e: Event) => {
                                          e.stopPropagation();
                                          // Delete this deeply nested child
                                        }}
                                        @mousedown=${(e: Event) => e.stopPropagation()}
                                        title="${localize('editor.layout.delete', lang, 'Delete')}"
                                      >
                                        <ha-icon icon="mdi:delete"></ha-icon>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            `
                          )}
                        `
                      : ''
                  }
                  <div class="tree-add-button-container">
                    <button
                      class="tree-add-btn"
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        this._openTabsSectionDeeplyNestedLayoutModuleSelector(
                          rowIndex,
                          columnIndex,
                          parentModuleIndex,
                          sectionIndex,
                          layoutChildIndex,
                          childIndex,
                          nestedTabsIndex,
                          true
                        );
                      }}
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                      <span>${localize('editor.layout.add_module', lang, 'Add Module')}</span>
                    </button>
                  </div>
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a deeply nested tabs section (tabs inside a layout inside a tabs section)
  private _renderTreeDeeplyNestedTabsSection(
    section: any,
    nestedSectionIndex: number,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    layoutChildIndex: number,
    totalSections: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const sectionModules = section.modules || [];
    const hasModules = sectionModules.length > 0;
    const sectionTitle = section.title || `Section ${nestedSectionIndex + 1}`;
    const isLastSection = nestedSectionIndex === totalSections - 1;
    const sectionKey = `deeply-nested-tabs-section-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedTabsIndex}-${sectionIndex}-${layoutChildIndex}-${nestedSectionIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(sectionKey);

    return html`
      <div
        class="tree-node tree-tabs-section ${isLastSection ? 'last-node' : ''} ${
          isCollapsed ? 'collapsed' : ''
        }"
      >
        <div class="tree-node-content">
          <div
            class="tree-node-header section-header"
            style="background: rgba(var(--rgb-primary-color), 0.15); border-left: 3px solid var(--primary-color);"
          >
            ${
              section.icon
                ? html`<ha-icon icon="${section.icon}" class="tree-node-icon"></ha-icon>`
                : html`<ha-icon icon="mdi:tab" class="tree-node-icon"></ha-icon>`
            }
            <span class="tree-node-title">${sectionTitle}</span>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn add-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  // Add module to deeply nested tabs section
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize(
                  'editor.layout.add_module_to_section',
                  lang,
                  'Add Module to Section'
                )}"
              >
                <ha-icon icon="mdi:plus"></ha-icon>
              </button>
            </div>
          </div>
        </div>
        <div class="tree-node-children tree-tabs-section-children" style="margin-left: 16px;">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(sectionKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    hasModules
                      ? html`
                          ${sectionModules.map(
                            (childModule: any, childIdx: number) => html`
                              <div
                                class="tree-node tree-module ${
                                  childIdx === sectionModules.length - 1 ? 'last-node' : ''
                                }"
                              >
                                <div class="tree-node-content">
                                  <div class="tree-node-header module-header">
                                    <ha-icon
                                      icon="${getModuleRegistry().getModuleMetadata(childModule.type)?.icon || 'mdi:help-circle'}"
                                      class="tree-node-icon"
                                    ></ha-icon>
                                    <span class="tree-node-title"
                                      >${this._getModuleDisplayName(childModule)}</span
                                    >
                                  </div>
                                </div>
                              </div>
                            `
                          )}
                        `
                      : ''
                  }
                  <div class="tree-add-button-container">
                    <button
                      class="tree-add-btn"
                      style="border: 1px dashed var(--primary-color); background: rgba(var(--rgb-primary-color), 0.05);"
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                      <span>${localize('editor.layout.add_module', lang, 'Add Module')}</span>
                    </button>
                  </div>
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render deeply nested child (child of a nested layout)
  private _renderTreeDeepNestedChild(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    childIndex: number,
    totalChildren: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(module.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = childIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(module);
    const moduleInfo = this._generateModuleInfo(module);

    // Check if this child is itself a layout module (further nesting)
    const isNestedLayout = this._isLayoutModule(module.type);

    if (isNestedLayout) {
      return this._renderTreeDeeplyNestedLayout(
        module,
        rowIndex,
        columnIndex,
        parentModuleIndex,
        nestedLayoutIndex,
        childIndex,
        totalChildren,
        metadata
      );
    }

    return html`
      <div
        class="tree-node tree-deep-child ${isLastChild ? 'last-node' : ''}"
        data-drop-type="layout-child"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        data-module-index="${parentModuleIndex}"
        data-child-index="${childIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) =>
          this._onTreeDeepNestedChildDragStart(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedLayoutIndex,
            childIndex
          )}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(
            e,
            'layout-child',
            rowIndex,
            columnIndex,
            parentModuleIndex,
            childIndex
          )}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) =>
          this._onTreeDeepNestedChildDrop(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedLayoutIndex,
            childIndex
          )}
      >
        <div class="tree-node-line"></div>
        <div class="tree-node-dot child-dot"></div>
        <div class="tree-node-content">
          <div class="tree-node-header child-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              ${moduleInfo ? html`<span class="tree-node-subtitle">${moduleInfo}</span>` : ''}
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openNestedChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateNestedChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteNestedChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderLayoutChildOverflowMenu(
              'deep-nested-child',
              rowIndex,
              columnIndex,
              parentModuleIndex,
              childIndex,
              nestedLayoutIndex
            )}
          </div>
        </div>
      </div>
    `;
  }

  // Render a deeply nested layout module (layout inside layout inside layout)
  private _renderTreeDeeplyNestedLayout(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    childIndex: number,
    totalChildren: number,
    metadata: any
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const layoutModule = module as any;
    const isTabs = module.type === 'tabs';
    const hasChildren = isTabs
      ? layoutModule.sections && layoutModule.sections.length > 0
      : layoutModule.modules && layoutModule.modules.length > 0;
    const isLastChild = childIndex === totalChildren - 1;
    const moduleKey = `deeply-nested-layout-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedLayoutIndex}-${childIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(moduleKey);

    // Get layout title
    let layoutTitle = metadata?.title || 'Layout';
    if (module.type === 'horizontal') {
      layoutTitle = localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout');
    } else if (module.type === 'vertical') {
      layoutTitle = localize('editor.layout.vertical_layout', lang, 'Vertical Layout');
    } else if (module.type === 'stack') {
      layoutTitle = localize('editor.layout.stack_layout', lang, 'Stack Overlay');
    } else if (module.type === 'slider') {
      layoutTitle = localize('editor.layout.slider_layout', lang, 'Carousel');
    } else if (module.type === 'tabs') {
      layoutTitle = localize('editor.layout.tabs_layout', lang, 'Tabs Layout');
    } else if (module.type === 'popup') {
      layoutTitle = localize('editor.layout.popup_layout', lang, 'Popup');
    } else if (module.type === 'accordion') {
      layoutTitle = localize('editor.layout.accordion_layout', lang, 'Accordion');
    }
    // A custom Module Name wins over the type label (larrysansan, Oct 28)
    layoutTitle = this._customModuleName(module) || layoutTitle;

    return html`
      <div
        class="tree-node tree-nested-layout ${isTabs ? 'tabs-layout' : ''} ${
          isLastChild ? 'last-node' : ''
        } ${isCollapsed ? 'collapsed' : ''}"
        data-drop-type="layout-child"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        data-module-index="${parentModuleIndex}"
        data-child-index="${childIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) =>
          this._onTreeDeepNestedChildDragStart(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedLayoutIndex,
            childIndex
          )}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(
            e,
            'layout-child',
            rowIndex,
            columnIndex,
            parentModuleIndex,
            childIndex
          )}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) =>
          this._onTreeDeepNestedChildDrop(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedLayoutIndex,
            childIndex
          )}
      >
        <div class="tree-node-content">
          <div class="tree-node-header layout-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon
              icon="${metadata?.icon || 'mdi:view-sequential'}"
              class="tree-node-icon layout-icon"
            ></ha-icon>
            <span class="tree-node-title">${layoutTitle}</span>
            <div class="tree-action-buttons">
              ${
                !isTabs
                  ? html`
                      <button
                        class="tree-action-btn add-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._openDeeplyNestedLayoutModuleSelector(
                            rowIndex,
                            columnIndex,
                            parentModuleIndex,
                            nestedLayoutIndex,
                            childIndex
                          );
                        }}
                        @mousedown=${(e: Event) => e.stopPropagation()}
                        title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                      </button>
                    `
                  : ''
              }
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openNestedChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateNestedChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteNestedChildModule(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderLayoutChildOverflowMenu(
              'deep-nested-child',
              rowIndex,
              columnIndex,
              parentModuleIndex,
              childIndex,
              nestedLayoutIndex
            )}
          </div>
        </div>
        <div class="tree-node-children">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(moduleKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    isTabs
                      ? html`
                          ${
                            hasChildren
                              ? html`
                                  ${(layoutModule.sections || []).map(
                                    (section: any, sectionIndex: number) =>
                                      this._renderTreeLevel4TabsSection(
                                        section,
                                        sectionIndex,
                                        rowIndex,
                                        columnIndex,
                                        parentModuleIndex,
                                        nestedLayoutIndex,
                                        childIndex,
                                        layoutModule.sections.length
                                      )
                                  )}
                                `
                              : html`
                                  <div
                                    style="padding: 16px; text-align: center; color: var(--secondary-text-color); font-style: italic;"
                                  >
                                    ${localize(
                                      'editor.layout.tabs_no_sections',
                                      lang,
                                      'No sections. Open settings to add sections.'
                                    )}
                                  </div>
                                `
                          }
                        `
                      : html`
                          ${
                            hasChildren
                              ? html`
                                  ${repeat(
                                    layoutModule.modules,
                                    treeItemKey,
                                    (deepChild: CardModule, deepIndex: number) =>
                                      this._renderTreeLevel4Child(
                                        deepChild,
                                        rowIndex,
                                        columnIndex,
                                        parentModuleIndex,
                                        nestedLayoutIndex,
                                        childIndex,
                                        deepIndex,
                                        layoutModule.modules.length
                                      )
                                  )}
                                `
                              : ''
                          }
                          <div class="tree-add-button-container">
                            <button
                              class="tree-add-btn"
                              @click=${(e: Event) => {
                                e.stopPropagation();
                                this._openDeeplyNestedLayoutModuleSelector(
                                  rowIndex,
                                  columnIndex,
                                  parentModuleIndex,
                                  nestedLayoutIndex,
                                  childIndex
                                );
                              }}
                            >
                              <ha-icon icon="mdi:plus"></ha-icon>
                              <span
                                >${localize('editor.layout.add_module', lang, 'Add Module')}</span
                              >
                            </button>
                          </div>
                        `
                  }
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render a level 4 child (child of deeply nested layout)
  private _renderTreeLevel4Child(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number,
    totalChildren: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(module.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = childIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(module);
    const moduleInfo = this._generateModuleInfo(module);

    // Check if this child is itself a layout module (further nesting)
    const isNestedLayout = this._isLayoutModule(module.type);

    if (isNestedLayout) {
      return this._renderTreeLevel4NestedLayout(
        module,
        rowIndex,
        columnIndex,
        parentModuleIndex,
        nestedLayoutIndex,
        deepLayoutIndex,
        childIndex,
        totalChildren,
        metadata
      );
    }

    return html`
      <div
        class="tree-node tree-deep-child ${isLastChild ? 'last-node' : ''}"
        data-drop-type="layout-child"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        data-module-index="${parentModuleIndex}"
        data-child-index="${childIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) =>
          this._onTreeLevel4ChildDragStart(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedLayoutIndex,
            deepLayoutIndex,
            childIndex
          )}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(
            e,
            'layout-child',
            rowIndex,
            columnIndex,
            parentModuleIndex,
            childIndex
          )}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) =>
          this._onTreeLevel4ChildDrop(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedLayoutIndex,
            deepLayoutIndex,
            childIndex
          )}
      >
        <div class="tree-node-line"></div>
        <div class="tree-node-dot child-dot"></div>
        <div class="tree-node-content">
          <div class="tree-node-header child-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              ${moduleInfo ? html`<span class="tree-node-subtitle">${moduleInfo}</span>` : ''}
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openLevel4ChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    deepLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateLevel4Child(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    deepLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteLevel4Child(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    deepLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderLevel4ChildOverflowMenu(
              rowIndex,
              columnIndex,
              parentModuleIndex,
              nestedLayoutIndex,
              deepLayoutIndex,
              childIndex
            )}
          </div>
        </div>
      </div>
    `;
  }

  // Render a level 4 nested layout (layout inside layout inside layout inside layout)
  private _renderTreeLevel4NestedLayout(
    module: CardModule,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number,
    totalChildren: number,
    metadata: any
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const layoutModule = module as any;
    const isTabs = module.type === 'tabs';
    const hasChildren = isTabs
      ? layoutModule.sections && layoutModule.sections.length > 0
      : layoutModule.modules && layoutModule.modules.length > 0;
    const isLastChild = childIndex === totalChildren - 1;
    const moduleKey = `level4-nested-layout-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedLayoutIndex}-${deepLayoutIndex}-${childIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(moduleKey);

    // Get layout title
    let layoutTitle = metadata?.title || 'Layout';
    if (module.type === 'horizontal') {
      layoutTitle = localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout');
    } else if (module.type === 'vertical') {
      layoutTitle = localize('editor.layout.vertical_layout', lang, 'Vertical Layout');
    } else if (module.type === 'stack') {
      layoutTitle = localize('editor.layout.stack_layout', lang, 'Stack Overlay');
    } else if (module.type === 'slider') {
      layoutTitle = localize('editor.layout.slider_layout', lang, 'Carousel');
    } else if (module.type === 'tabs') {
      layoutTitle = localize('editor.layout.tabs_layout', lang, 'Tabs Layout');
    } else if (module.type === 'popup') {
      layoutTitle = localize('editor.layout.popup_layout', lang, 'Popup');
    } else if (module.type === 'accordion') {
      layoutTitle = localize('editor.layout.accordion_layout', lang, 'Accordion');
    }
    // A custom Module Name wins over the type label (larrysansan, Oct 28)
    layoutTitle = this._customModuleName(module) || layoutTitle;

    return html`
      <div
        class="tree-node tree-nested-layout ${isTabs ? 'tabs-layout' : ''} ${
          isLastChild ? 'last-node' : ''
        } ${isCollapsed ? 'collapsed' : ''}"
        data-drop-type="layout-child"
        data-row-index="${rowIndex}"
        data-column-index="${columnIndex}"
        data-module-index="${parentModuleIndex}"
        data-child-index="${childIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) =>
          this._onTreeLevel4ChildDragStart(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedLayoutIndex,
            deepLayoutIndex,
            childIndex
          )}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(
            e,
            'layout-child',
            rowIndex,
            columnIndex,
            parentModuleIndex,
            childIndex
          )}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) =>
          this._onTreeLevel4ChildDrop(
            e,
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedLayoutIndex,
            deepLayoutIndex,
            childIndex
          )}
      >
        <div class="tree-node-content">
          <div class="tree-node-header layout-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon
              icon="${metadata?.icon || 'mdi:view-sequential'}"
              class="tree-node-icon layout-icon"
            ></ha-icon>
            <span class="tree-node-title">${layoutTitle}</span>
            <div class="tree-action-buttons">
              ${
                !isTabs
                  ? html`
                      <button
                        class="tree-action-btn add-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._openLevel4NestedLayoutModuleSelector(
                            rowIndex,
                            columnIndex,
                            parentModuleIndex,
                            nestedLayoutIndex,
                            deepLayoutIndex,
                            childIndex
                          );
                        }}
                        @mousedown=${(e: Event) => e.stopPropagation()}
                        title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                      </button>
                    `
                  : ''
              }
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openLevel4ChildSettings(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    deepLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateLevel4Child(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    deepLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteLevel4Child(
                    rowIndex,
                    columnIndex,
                    parentModuleIndex,
                    nestedLayoutIndex,
                    deepLayoutIndex,
                    childIndex
                  );
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
          </div>
        </div>
        <div class="tree-node-children">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(moduleKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    hasChildren
                      ? html`
                          ${repeat(
                            layoutModule.modules,
                            treeItemKey,
                            (deepChild: CardModule, deepIndex: number) =>
                              this._renderTreeDeepChild(
                                deepChild,
                                deepIndex,
                                layoutModule.modules.length,
                                [
                                  rowIndex,
                                  columnIndex,
                                  parentModuleIndex,
                                  nestedLayoutIndex,
                                  deepLayoutIndex,
                                  childIndex,
                                ]
                              )
                          )}
                        `
                      : ''
                  }
                  <div class="tree-add-button-container">
                    <button
                      class="tree-add-btn"
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        this._openLevel4NestedLayoutModuleSelector(
                          rowIndex,
                          columnIndex,
                          parentModuleIndex,
                          nestedLayoutIndex,
                          deepLayoutIndex,
                          childIndex
                        );
                      }}
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                      <span>${localize('editor.layout.add_module', lang, 'Add Module')}</span>
                    </button>
                  </div>
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Generic recursive method to render deeply nested children at any level
  private _renderTreeDeepChild(
    module: CardModule,
    childIndex: number,
    totalChildren: number,
    parentPath: number[]
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(module.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
    };
    const isLastChild = childIndex === totalChildren - 1;
    const moduleTitle = this._getModuleDisplayName(module);
    const moduleInfo = this._generateModuleInfo(module);

    // Check if this child is itself a layout module
    const isNestedLayout = this._isLayoutModule(module.type);

    if (isNestedLayout) {
      return this._renderTreeDeepNestedLayout(
        module,
        childIndex,
        totalChildren,
        parentPath,
        metadata
      );
    }

    return html`
      <div
        class="tree-node tree-deep-child ${isLastChild ? 'last-node' : ''}"
        data-drop-type="layout-child"
        data-row-index="${parentPath[0]}"
        data-column-index="${parentPath[1]}"
        data-module-index="${parentPath[2]}"
        data-child-index="${childIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) => this._onTreePathChildDragStart(e, parentPath, childIndex)}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(
            e,
            'layout-child',
            parentPath[0],
            parentPath[1],
            parentPath[2],
            childIndex
          )}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) => this._onTreePathChildDrop(e, parentPath, childIndex)}
      >
        <div class="tree-node-line"></div>
        <div class="tree-node-dot child-dot"></div>
        <div class="tree-node-content">
          <div class="tree-node-header child-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="${metadata.icon}" class="tree-node-icon"></ha-icon>
            <div class="tree-node-info">
              <span class="tree-node-title">${moduleTitle}</span>
              ${moduleInfo ? html`<span class="tree-node-subtitle">${moduleInfo}</span>` : ''}
            </div>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  // Open settings for this deeply nested child
                  this._openDeepNestedSettings(parentPath, childIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.edit', lang, 'Edit')}"
              >
                <ha-icon icon="mdi:pencil"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteDeepNestedChild(parentPath, childIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Render a deeply nested layout module (any level beyond 4)
  private _renderTreeDeepNestedLayout(
    module: CardModule,
    childIndex: number,
    totalChildren: number,
    parentPath: number[],
    metadata: any
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const layoutModule = module as any;
    const isTabs = module.type === 'tabs';
    const hasChildren = isTabs
      ? layoutModule.sections && layoutModule.sections.length > 0
      : layoutModule.modules && layoutModule.modules.length > 0;
    const isLastChild = childIndex === totalChildren - 1;
    const moduleKey = `deep-nested-layout-${parentPath.join('-')}-${childIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(moduleKey);

    // Get layout title
    let layoutTitle = metadata?.title || 'Layout';
    if (module.type === 'horizontal') {
      layoutTitle = localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout');
    } else if (module.type === 'vertical') {
      layoutTitle = localize('editor.layout.vertical_layout', lang, 'Vertical Layout');
    } else if (module.type === 'stack') {
      layoutTitle = localize('editor.layout.stack_layout', lang, 'Stack Overlay');
    } else if (module.type === 'slider') {
      layoutTitle = localize('editor.layout.slider_layout', lang, 'Carousel');
    } else if (module.type === 'tabs') {
      layoutTitle = localize('editor.layout.tabs_layout', lang, 'Tabs Layout');
    } else if (module.type === 'popup') {
      layoutTitle = localize('editor.layout.popup_layout', lang, 'Popup');
    } else if (module.type === 'accordion') {
      layoutTitle = localize('editor.layout.accordion_layout', lang, 'Accordion');
    }
    // A custom Module Name wins over the type label (larrysansan, Oct 28)
    layoutTitle = this._customModuleName(module) || layoutTitle;

    const newParentPath = [...parentPath, childIndex];

    // Calculate nesting depth for responsive styling
    const nestingDepth = parentPath.length - 2; // Subtract row and column indices

    return html`
      <div
        class="tree-node tree-nested-layout tree-deep-nested ${
          isTabs ? 'tabs-layout' : ''
        } ${isLastChild ? 'last-node' : ''} ${isCollapsed ? 'collapsed' : ''}"
        data-nesting-depth="${nestingDepth}"
        data-drop-type="layout-child"
        data-row-index="${parentPath[0]}"
        data-column-index="${parentPath[1]}"
        data-module-index="${parentPath[2]}"
        data-child-index="${childIndex}"
        draggable="true"
        @dragstart=${(e: DragEvent) => this._onTreePathChildDragStart(e, parentPath, childIndex)}
        @dragend=${this._onDragEnd}
        @dragover=${this._onDragOver}
        @dragenter=${(e: DragEvent) =>
          this._onDragEnter(
            e,
            'layout-child',
            parentPath[0],
            parentPath[1],
            parentPath[2],
            childIndex
          )}
        @dragleave=${this._onDragLeave}
        @drop=${(e: DragEvent) => this._onTreePathChildDrop(e, parentPath, childIndex)}
      >
        <div class="tree-node-content">
          <div class="tree-node-header layout-header deep-nested-header">
            <div
              class="tree-node-drag-handle"
              title="${localize('editor.layout.drag_to_move', lang, 'Drag to move')}"
            >
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon
              icon="${metadata?.icon || 'mdi:view-sequential'}"
              class="tree-node-icon layout-icon"
            ></ha-icon>
            <span class="tree-node-title">${layoutTitle}</span>
            <div class="tree-action-buttons deep-nested-actions">
              ${
                !isTabs
                  ? html`
                      <button
                        class="tree-action-btn add-btn"
                        @click=${(e: Event) => {
                          e.stopPropagation();
                          this._openDeepNestedModuleSelector(newParentPath);
                        }}
                        @mousedown=${(e: Event) => e.stopPropagation()}
                        title="${localize('editor.layout.add_module', lang, 'Add Module')}"
                      >
                        <ha-icon icon="mdi:plus"></ha-icon>
                      </button>
                    `
                  : ''
              }
              <button
                class="tree-action-btn edit-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openDeepNestedSettings(parentPath, childIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.settings', lang, 'Settings')}"
              >
                <ha-icon icon="mdi:cog"></ha-icon>
              </button>
              <button
                class="tree-action-btn duplicate-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._duplicateDeepNestedChild(parentPath, childIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.duplicate', lang, 'Duplicate')}"
              >
                <ha-icon icon="mdi:content-duplicate"></ha-icon>
              </button>
              <button
                class="tree-action-btn delete-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._deleteDeepNestedChild(parentPath, childIndex);
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize('editor.layout.delete', lang, 'Delete')}"
              >
                <ha-icon icon="mdi:delete"></ha-icon>
              </button>
            </div>
            ${this._renderDeepNestedOverflowMenu(parentPath, childIndex, newParentPath, isTabs)}
          </div>
        </div>
        <div class="tree-node-children">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(moduleKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    hasChildren && !isTabs
                      ? html`
                          ${repeat(
                            layoutModule.modules,
                            treeItemKey,
                            (nestedChild: CardModule, nestedIndex: number) =>
                              this._renderTreeDeepChild(
                                nestedChild,
                                nestedIndex,
                                layoutModule.modules.length,
                                newParentPath
                              )
                          )}
                        `
                      : ''
                  }
                  ${
                    !isTabs
                      ? html`
                          <div class="tree-add-button-container">
                            <button
                              class="tree-add-btn"
                              @click=${(e: Event) => {
                                e.stopPropagation();
                                this._openDeepNestedModuleSelector(newParentPath);
                              }}
                            >
                              <ha-icon icon="mdi:plus"></ha-icon>
                              <span
                                >${localize('editor.layout.add_module', lang, 'Add Module')}</span
                              >
                            </button>
                          </div>
                        `
                      : html`
                          <div
                            style="padding: 16px; text-align: center; color: var(--secondary-text-color); font-style: italic;"
                          >
                            ${localize(
                              'editor.layout.tabs_open_settings',
                              lang,
                              'Open settings to manage tabs sections'
                            )}
                          </div>
                        `
                  }
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Render overflow menu for deeply nested layouts (any level 5+)
  private _renderDeepNestedOverflowMenu(
    parentPath: number[],
    childIndex: number,
    newParentPath: number[],
    isTabs: boolean
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const menuKey = `deep-nested-${parentPath.join('-')}-${childIndex}`;
    const isOpen = this._openOverflowMenuKey === menuKey;

    const menuItems: { icon: string; label: string; action: () => void; destructive?: boolean }[] =
      [];

    if (!isTabs) {
      menuItems.push({
        icon: 'mdi:plus',
        label: localize('editor.layout.add_module', lang, 'Add Module'),
        action: () => this._openDeepNestedModuleSelector(newParentPath),
      });
    }

    menuItems.push(
      {
        icon: 'mdi:cog',
        label: localize('editor.layout.settings', lang, 'Settings'),
        action: () => this._openDeepNestedSettings(parentPath, childIndex),
      },
      {
        icon: 'mdi:content-duplicate',
        label: localize('editor.layout.duplicate', lang, 'Duplicate'),
        action: () => this._duplicateDeepNestedChild(parentPath, childIndex),
      },
      {
        icon: 'mdi:delete',
        label: localize('editor.layout.delete', lang, 'Delete'),
        action: () => this._deleteDeepNestedChild(parentPath, childIndex),
        destructive: true,
      }
    );

    return this._renderOverflowControl(menuKey, menuItems, isOpen, 'deep-nested-overflow');
  }

  // Helper methods for deep nested operations using path array
  private _deepNestedPath: number[] | null = null;

  private _openDeepNestedModuleSelector(parentPath: number[]): void {
    this._deepNestedPath = parentPath;
    this._selectedRowIndex = parentPath[0] ?? -1;
    this._selectedColumnIndex = parentPath[1] ?? -1;
    this._showModuleSelector = true;
    this.requestUpdate();
  }

  private _addModuleToDeepNestedLayout(moduleType: string): void {
    if (!this._deepNestedPath || this._deepNestedPath.length < 3) return;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Navigate to the target layout module using the path
    let current: any =
      newLayout.rows[this._deepNestedPath[0]]?.columns[this._deepNestedPath[1]]?.modules[
        this._deepNestedPath[2]
      ];

    for (let i = 3; i < this._deepNestedPath.length; i++) {
      if (!current?.modules) break;
      current = current.modules[this._deepNestedPath[i]];
    }

    if (!current) return;
    if (!current.modules) current.modules = [];

    getModuleRegistry()
      .ensureModuleLoaded(moduleType)
      .then(() => {
        const registry = getModuleRegistry();
        const moduleHandler = registry.getModule(moduleType);
        if (!moduleHandler) return;
        const newModule = this._createModuleForAdd(moduleHandler);
        current.modules.push(newModule);
        this._updateLayout(newLayout);
        this._deepNestedPath = null;
      });
  }

  private _openDeepNestedSettings(parentPath: number[], childIndex: number): void {
    // Store context for settings popup. The settings panel is shared with the
    // tabs-section child editor, which resolves this by `deepNestedPath` instead
    // of the fixed-depth index fields (issue #126).
    this._selectedTabsSectionChild = {
      rowIndex: parentPath[0],
      columnIndex: parentPath[1],
      moduleIndex: parentPath[2],
      sectionIndex: -1,
      isNested: false,
      deepNestedPath: parentPath,
      childIndex,
      isDeepNested: true,
    };
    this._showTabsSectionChildSettings = true;
    this._activeTabsChildTab = 'general';
    this.requestUpdate();
  }

  private _duplicateDeepNestedChild(parentPath: number[], childIndex: number): void {
    if (parentPath.length < 3) return;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Navigate to the parent layout module using the path
    let current: any =
      newLayout.rows[parentPath[0]]?.columns[parentPath[1]]?.modules[parentPath[2]];

    for (let i = 3; i < parentPath.length; i++) {
      if (!current?.modules) break;
      current = current.modules[parentPath[i]];
    }

    if (!current?.modules?.[childIndex]) return;

    const childModule = current.modules[childIndex];
    const duplicated = JSON.parse(JSON.stringify(childModule));
    duplicated.id = `${childModule.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    current.modules.splice(childIndex + 1, 0, duplicated);
    this._updateLayout(newLayout);
  }

  /** Navigate layout tree via path [rowIndex, columnIndex, moduleIndex, ...nestedIndices]; returns the modules array at that path or null. */
  private _resolveModuleList(layout: any, path: number[]): any[] | null {
    return resolveModuleListPure(layout, path);
  }

  private _deleteDeepNestedChild(parentPath: number[], childIndex: number): void {
    if (parentPath.length < 3) return;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const modules = this._resolveModuleList(newLayout, parentPath);
    if (!modules) return;

    modules.splice(childIndex, 1);
    this._updateLayout(newLayout);
  }

  // Render tabs section at level 4 (tabs inside layout inside layout inside layout)
  private _renderTreeLevel4TabsSection(
    section: any,
    sectionIndex: number,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    totalSections: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const sectionModules = section.modules || [];
    const hasModules = sectionModules.length > 0;
    const sectionTitle = section.title || `Section ${sectionIndex + 1}`;
    const isLastSection = sectionIndex === totalSections - 1;
    const sectionKey = `level4-tabs-section-${rowIndex}-${columnIndex}-${parentModuleIndex}-${nestedLayoutIndex}-${deepLayoutIndex}-${sectionIndex}`;
    const isCollapsed = this._collapsedPreviewModules.has(sectionKey);

    return html`
      <div
        class="tree-node tree-tabs-section ${isLastSection ? 'last-node' : ''} ${
          isCollapsed ? 'collapsed' : ''
        }"
      >
        <div class="tree-node-content">
          <div
            class="tree-node-header section-header"
            style="background: rgba(var(--rgb-primary-color), 0.15); border-left: 3px solid var(--primary-color);"
          >
            ${
              section.icon
                ? html`<ha-icon icon="${section.icon}" class="tree-node-icon"></ha-icon>`
                : html`<ha-icon icon="mdi:tab" class="tree-node-icon"></ha-icon>`
            }
            <span class="tree-node-title">${sectionTitle}</span>
            <div class="tree-action-buttons">
              <button
                class="tree-action-btn add-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  // Add module to level 4 tabs section
                }}
                @mousedown=${(e: Event) => e.stopPropagation()}
                title="${localize(
                  'editor.layout.add_module_to_section',
                  lang,
                  'Add Module to Section'
                )}"
              >
                <ha-icon icon="mdi:plus"></ha-icon>
              </button>
            </div>
          </div>
        </div>
        <div class="tree-node-children tree-tabs-section-children" style="margin-left: 16px;">
          <div
            role="button"
            tabindex="0"
            data-uc-activate
            class="tree-track-collapse"
            @click=${(e: Event) => this._toggleLayoutModuleCollapsed(sectionKey, e)}
            title="${isCollapsed ? 'Expand' : 'Collapse'}"
          >
            <ha-icon
              icon="mdi:chevron-down"
              class="track-chevron"
              style="transform: rotate(${isCollapsed ? '-90deg' : '0deg'});"
            ></ha-icon>
          </div>
          ${
            !isCollapsed
              ? html`
                  ${
                    hasModules
                      ? html`
                          ${sectionModules.map(
                            (childModule: any, childIdx: number) => html`
                              <div
                                class="tree-node tree-module ${
                                  childIdx === sectionModules.length - 1 ? 'last-node' : ''
                                }"
                              >
                                <div class="tree-node-content">
                                  <div class="tree-node-header module-header">
                                    <ha-icon
                                      icon="${getModuleRegistry().getModuleMetadata(childModule.type)?.icon || 'mdi:help-circle'}"
                                      class="tree-node-icon"
                                    ></ha-icon>
                                    <span class="tree-node-title"
                                      >${this._getModuleDisplayName(childModule)}</span
                                    >
                                  </div>
                                </div>
                              </div>
                            `
                          )}
                        `
                      : ''
                  }
                  <div class="tree-add-button-container">
                    <button
                      class="tree-add-btn"
                      style="border: 1px dashed var(--primary-color); background: rgba(var(--rgb-primary-color), 0.05);"
                    >
                      <ha-icon icon="mdi:plus"></ha-icon>
                      <span>${localize('editor.layout.add_module', lang, 'Add Module')}</span>
                    </button>
                  </div>
                `
              : ''
          }
        </div>
      </div>
    `;
  }

  // Drag and drop state
  @state() private _draggedItem: {
    type:
      | 'module'
      | 'column'
      | 'row'
      | 'layout-child'
      | 'nested-child'
      | 'deep-nested-child'
      | 'path-child';
    rowIndex: number;
    columnIndex?: number | undefined;
    moduleIndex?: number | undefined;
    data: any;
    layoutChildIndex?: number | undefined;
    nestedChildIndex?: number | undefined;
    deepNestedChildIndex?: number | undefined;
    parentPath?: number[] | undefined;
    pathChildIndex?: number | undefined;
  } | null = null;
  @state() private _dropTarget: {
    type:
      | 'module'
      | 'column'
      | 'row'
      | 'layout'
      | 'nested-layout'
      | 'layout-child'
      | 'deep-nested-layout'
      | 'path-child-target';
    rowIndex: number;
    columnIndex?: number | undefined;
    moduleIndex?: number | undefined;
    childIndex?: number | undefined;
    nestedChildIndex?: number | undefined;
    parentPath?: number[] | undefined;
    /** When set, show insertion line at this edge; only highlight item when 'inside'. */
    insertEdge?: 'before' | 'after' | 'inside' | undefined;
  } | null = null;
  /** DOM element currently under the drag for positioning the drop indicator line. */
  private _dropTargetElement: HTMLElement | null = null;
  /** Element currently showing the drag gap animation. */
  private _dropGapElement: HTMLElement | null = null;
  /** Last resolved list boundary to reduce jitter. */
  private _dropBoundaryElement: HTMLElement | null = null;
  private _dropBoundaryEdge: 'before' | 'after' | null = null;
  /** The tree node being dragged (used to ignore self / descendants as targets). */
  private _dragSourceElement: HTMLElement | null = null;
  /**
   * Node whose dragenter/dragover produced the current drop target. HTML5 fires the new
   * node's `dragenter` *before* the old node's `dragleave`, so only the owner may clear it.
   */
  private _dropTargetOwner: HTMLElement | null = null;
  /** Coalesces dragover work to one pass per animation frame. */
  private _dragOverFrame: number | null = null;
  private _dragOverPoint: { x: number; y: number; owner: HTMLElement | null } | null = null;
  /** Keeps the indicator line centred in the gap while the gap padding animates. */
  private _indicatorFollowFrame: number | null = null;
  private _indicatorFollowUntil = 0;
  // Track items temporarily expanded during drag (auto-expand on hover)
  @state() private _dragExpandedRows: Set<number> = new Set();
  @state() private _dragExpandedColumns: Set<string> = new Set();
  @state() private _dragExpandedModules: Set<string> = new Set();
  // Timeout for auto-expand delay
  private _dragExpandTimeout: ReturnType<typeof setTimeout> | null = null;
  private _treeDndCleanup: (() => void) | null = null;
  @state() private _reorderAnnouncement = '';
  @state() private _selectedLayoutModuleIndex: number = -1;
  @state() private _selectedNestedChildIndex: number = -1;
  @state() private _selectedNestedNestedChildIndex: number = -1; // For 3rd level nesting

  // Layout child module settings state
  @state() private _showLayoutChildSettings = false;
  @state() private _isClosingLayoutChildSettings = false;
  @state() private _selectedLayoutChild: {
    parentRowIndex: number;
    parentColumnIndex: number;
    parentModuleIndex: number;
    childIndex: number;
  } | null = null;

  // Popup drag and resize state
  @state() private _popupDragState: {
    isDragging: boolean;
    dragStartX: number;
    dragStartY: number;
    initialX: number;
    initialY: number;
    element: HTMLElement | null;
  } = {
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    initialX: 0,
    initialY: 0,
    element: null,
  };

  @state() private _popupResizeState: {
    isResizing: boolean;
    resizeStartX: number;
    resizeStartY: number;
    initialWidth: number;
    initialHeight: number;
    element: HTMLElement | null;
  } = {
    isResizing: false,
    resizeStartX: 0,
    resizeStartY: 0,
    initialWidth: 0,
    initialHeight: 0,
    element: null,
  };

  private static readonly POPUP_CLOSE_ANIMATION_MS = POPUP_CLOSE_ANIMATION_MS;

  private _windowResizeListener: (() => void) | null = null;
  private _resizeTimeout: ReturnType<typeof setTimeout> | null = null;
  private _visibilityChangeListener: (() => void) | null = null;
  private _windowFocusListener: (() => void) | null = null;
  private _authChangeListener: ((user: any) => void) | undefined = undefined;

  /**
   * Temporarily patch the HA dialog's CSS to allow popups to escape containment.
   * wa-dialog's internal <dialog> element has `transform` (creates containing block
   * for position:fixed descendants) and `overflow: hidden` (clips them).
   * This temporarily removes both constraints while a popup is open.
   */
  private _savedDialogStyles: { el: HTMLElement; overflow: string; transform: string } | null =
    null;

  private _patchDialogContainment(enable: boolean): void {
    if (enable && !this._savedDialogStyles) {
      let el: Element | null = this as unknown as Element;
      while (el && el !== document.body) {
        const tag = el.tagName?.toUpperCase();
        if (tag === 'HA-DIALOG' || tag === 'HA-ADAPTIVE-DIALOG') {
          const waDialog = (el as any).shadowRoot?.querySelector('wa-dialog');
          const dialogEl = waDialog?.shadowRoot?.querySelector('dialog') as HTMLElement | null;
          if (dialogEl) {
            this._savedDialogStyles = {
              el: dialogEl,
              overflow: dialogEl.style.overflow,
              transform: dialogEl.style.transform,
            };
            dialogEl.style.setProperty('overflow', 'visible', 'important');
            dialogEl.style.setProperty('transform', 'none', 'important');
            dialogEl.style.setProperty('backdrop-filter', 'none', 'important');
            dialogEl.style.setProperty('will-change', 'auto', 'important');
            dialogEl.style.setProperty('contain', 'none', 'important');
            dialogEl.style.setProperty('filter', 'none', 'important');
          }
          break;
        }
        if (tag === 'WA-DIALOG') {
          const dialogEl = (el as any).shadowRoot?.querySelector('dialog') as HTMLElement | null;
          if (dialogEl) {
            this._savedDialogStyles = {
              el: dialogEl,
              overflow: dialogEl.style.overflow,
              transform: dialogEl.style.transform,
            };
            dialogEl.style.setProperty('overflow', 'visible', 'important');
            dialogEl.style.setProperty('transform', 'none', 'important');
            dialogEl.style.setProperty('backdrop-filter', 'none', 'important');
            dialogEl.style.setProperty('will-change', 'auto', 'important');
            dialogEl.style.setProperty('contain', 'none', 'important');
            dialogEl.style.setProperty('filter', 'none', 'important');
          }
          break;
        }
        el = el.parentElement || (el.getRootNode() as ShadowRoot)?.host || null;
      }
    } else if (!enable && this._savedDialogStyles) {
      const { el, overflow, transform } = this._savedDialogStyles;
      if (el.isConnected) {
        el.style.removeProperty('overflow');
        el.style.removeProperty('transform');
        el.style.removeProperty('backdrop-filter');
        el.style.removeProperty('will-change');
        el.style.removeProperty('contain');
        el.style.removeProperty('filter');
        if (overflow) el.style.overflow = overflow;
        if (transform) el.style.transform = transform;
      }
      this._savedDialogStyles = null;
    }
  }

  // Component lifecycle
  override disconnectedCallback() {
    this._flushConfigChanged();
    this.removeEventListener('focusout', this._flushOnFocusOut);
    window.removeEventListener('pointerdown', this._closeToolbarMenuOnOutside, true);
    window.removeEventListener('keydown', this._closeToolbarMenuOnEscape, true);
    super.disconnectedCallback();
    if (this._treeDndCleanup) {
      this._treeDndCleanup();
      this._treeDndCleanup = null;
    }
    // Restore HA dialog styles if patched
    this._patchDialogContainment(false);
    // Clean up any active drag/resize operations
    this._endPopupDrag();
    this._endPopupResize();
    // Remove template update listener
    if (this._templateUpdateListener) {
      window.removeEventListener('ultra-card-template-update', this._templateUpdateListener);
      window.removeEventListener('ultra-card-slider-update', this._templateUpdateListener);
      this._templateUpdateListener = undefined;
    }

    if (this._haUsersLoadedListener) {
      window.removeEventListener('uc-ha-users-loaded', this._haUsersLoadedListener);
      this._haUsersLoadedListener = undefined;
    }
    if (this._moduleLoadStateListener) {
      window.removeEventListener('uc-module-load-state-changed', this._moduleLoadStateListener);
      this._moduleLoadStateListener = undefined;
    }

    if (this._modulePatchByIdListener) {
      window.removeEventListener('uc-module-patch-by-id', this._modulePatchByIdListener);
      this._modulePatchByIdListener = undefined;
    }

    // Remove tab switch listener
    if (this._tabSwitchListener) {
      document.removeEventListener('switch-to-actions-tab', this._tabSwitchListener);
      this._tabSwitchListener = undefined;
    }
    // Remove window resize listener
    if (this._windowResizeListener) {
      window.removeEventListener('resize', this._windowResizeListener);
      this._windowResizeListener = null;
    }
    // Clear resize timeout
    if (this._resizeTimeout) {
      clearTimeout(this._resizeTimeout);
      this._resizeTimeout = null;
    }
    // Remove document click listener
    if (this._documentClickListener) {
      document.removeEventListener('click', this._documentClickListener);
      this._documentClickListener = undefined;
    }
    // Remove keyboard listener
    if (this._keydownListener) {
      document.removeEventListener('keydown', this._keydownListener);
      this._keydownListener = undefined;
    }
    // Remove card settings optimization listener
    if (this._optimizeCardSettingsListener) {
      this.removeEventListener('uc-optimize-card-settings', this._optimizeCardSettingsListener);
      this._optimizeCardSettingsListener = undefined;
    }
    // Remove visibility change listener
    if (this._visibilityChangeListener) {
      document.removeEventListener('visibilitychange', this._visibilityChangeListener);
      this._visibilityChangeListener = null;
    }
    // Remove window focus listener
    if (this._windowFocusListener) {
      window.removeEventListener('focus', this._windowFocusListener);
      this._windowFocusListener = null;
    }
    // Remove cloud auth listener
    if (this._authChangeListener) {
      ucCloudAuthService.removeListener(this._authChangeListener);
      this._authChangeListener = undefined;
    }
    // Clear template update timer
    if (this._templateUpdateTimer) {
      clearTimeout(this._templateUpdateTimer);
      this._templateUpdateTimer = undefined;
    }
    // Clean up hover effect styles
    UcHoverEffectsService.removeHoverEffectStyles(this.shadowRoot!);
  }

  /**
   * Perform template update with single requestUpdate() call
   * This prevents animation loops caused by redundant re-renders
   */
  private _performTemplateUpdate(): void {
    // Single update is sufficient for Lit to detect changes
    // The config object is already updated in place by _updateModule
    this.requestUpdate();

    // Note: We intentionally do NOT dispatch config-changed with _forceUpdate timestamp here
    // That would cause animations to restart on every template update, creating loops
    // The _forceUpdate timestamp is only used for explicit user actions (add/delete/reorder)
  }

  /**
   * Add fixedmenuposition attribute to all ha-select elements
   * This makes dropdowns use fixed positioning like HA's tile-card
   * Fixed positioning allows dropdowns to escape stacking contexts and appear above tabs
   */
  private _columnClipboardCheckedAt = 0;

  /**
   * Paste Column state. Rows asked localStorage (and parsed it) three times each
   * per render; another card's editor can fill the clipboard, so re-check at most
   * once a second.
   */
  private _columnClipboardInStorage = false;

  private _canPasteColumn(): boolean {
    if (this._hasColumnClipboard) return true;
    const now = Date.now();
    if (now - this._columnClipboardCheckedAt > 1000) {
      this._columnClipboardCheckedAt = now;
      // Plain field, not @state: this runs during render.
      this._columnClipboardInStorage = ucExportImportService.hasColumnInLocalStorage();
    }
    return this._columnClipboardInStorage;
  }

  private _fixedMenuSweepPending = false;

  private _addFixedMenuPositionToSelects(): void {
    // Runs from updated(); one sweep per frame however many updates land in it.
    if (this._fixedMenuSweepPending) return;
    this._fixedMenuSweepPending = true;
    requestAnimationFrame(() => {
      this._fixedMenuSweepPending = false;
      const selects = this.shadowRoot?.querySelectorAll('ha-select');
      selects?.forEach(select => {
        if (!select.hasAttribute('fixedmenuposition')) {
          select.setAttribute('fixedmenuposition', '');
        }
      });
    });
  }

  /**
   * Resolve event.target to an Element so Element.closest() is safe.
   * Clicks on text inside buttons (e.g. the × close character) can report a Text node,
   * which does not implement closest() and would throw or skip interactive detection.
   */
  private _composeEventTargetToElement(e: Event): Element | null {
    const t = e.target;
    if (t instanceof Element) return t;
    if (t instanceof Text && t.parentElement) return t.parentElement;
    return null;
  }

  // Popup drag and resize functionality
  private _startPopupDrag(e: MouseEvent, element: HTMLElement): void {
    // Disable dragging on mobile for predictable centered UX
    if (this._isMobileDevice()) return;
    // Only start drag from non-interactive header areas.
    // This prevents the dialog from jumping when clicking close/action buttons.
    if (e.button !== 0) return;
    const targetEl = this._composeEventTargetToElement(e);
    if (
      targetEl?.closest(
        'button, a, input, textarea, select, option, label, ha-icon-button, mwc-button, ha-switch, ha-select, ha-textfield, uc-textfield, .header-actions'
      )
    ) {
      return;
    }
    e.preventDefault();

    const rect = element.getBoundingClientRect();

    // Element is position:absolute inside a fixed 100vw×100vh wrapper,
    // so viewport coords == parent-relative coords. Clear the margin-based
    // centering and lock left/top to the current rendered position.
    element.style.transform = 'none';
    element.style.marginLeft = '0';
    element.style.marginTop = '0';
    element.style.left = `${rect.left}px`;
    element.style.top = `${rect.top}px`;

    this._popupDragState = {
      isDragging: true,
      dragStartX: e.clientX,
      dragStartY: e.clientY,
      initialX: rect.left,
      initialY: rect.top,
      element,
    };

    // Add global event listeners
    // Pointer events so touch and pen can drag too (mouse events were mouse-only).
    document.addEventListener('pointermove', this._handlePopupDrag);
    document.addEventListener('pointerup', this._endPopupDrag);
    document.addEventListener('pointercancel', this._endPopupDrag);

    // Add dragging class for visual feedback
    element.classList.add('popup-dragging');
  }

  private _handlePopupDrag = (e: MouseEvent): void => {
    if (!this._popupDragState.isDragging || !this._popupDragState.element) return;
    // Abort if element was removed from DOM by a re-render
    if (!this._popupDragState.element.isConnected) {
      this._endPopupDrag();
      return;
    }

    const deltaX = e.clientX - this._popupDragState.dragStartX;
    const deltaY = e.clientY - this._popupDragState.dragStartY;

    const newX = this._popupDragState.initialX + deltaX;
    const newY = this._popupDragState.initialY + deltaY;

    // Constrain to viewport
    const maxX = window.innerWidth - this._popupDragState.element.offsetWidth;
    const maxY = window.innerHeight - this._popupDragState.element.offsetHeight;

    const constrainedX = Math.max(0, Math.min(newX, maxX));
    const constrainedY = Math.max(0, Math.min(newY, maxY));

    this._popupDragState.element.style.left = `${constrainedX}px`;
    this._popupDragState.element.style.top = `${constrainedY}px`;
    this._popupDragState.element.style.transform = 'none';
  };

  private _endPopupDrag = (): void => {
    if (this._popupDragState.element) {
      this._popupDragState.element.classList.remove('popup-dragging');
    }

    this._popupDragState = {
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      initialX: 0,
      initialY: 0,
      element: null,
    };

    // Remove global event listeners
    document.removeEventListener('pointermove', this._handlePopupDrag);
    document.removeEventListener('pointerup', this._endPopupDrag);
    document.removeEventListener('pointercancel', this._endPopupDrag);
  };
  private _startPopupResize(e: MouseEvent, element: HTMLElement): void {
    // Disable resizing on mobile for predictable centered UX
    if (this._isMobileDevice()) return;
    e.preventDefault();
    e.stopPropagation();

    // If popup is still centered via negative margins, convert to explicit left/top once
    const style = window.getComputedStyle(element);
    const hasTransform = style.transform && style.transform !== 'none';
    const rect = element.getBoundingClientRect();
    if (hasTransform || element.style.marginLeft !== '0') {
      element.style.transform = 'none';
      element.style.marginLeft = '0';
      element.style.marginTop = '0';
      element.style.left = `${rect.left}px`;
      element.style.top = `${rect.top}px`;
    }
    this._popupResizeState = {
      isResizing: true,
      resizeStartX: e.clientX,
      resizeStartY: e.clientY,
      initialWidth: rect.width,
      initialHeight: rect.height,
      element,
    };

    // Add global event listeners
    document.addEventListener('pointermove', this._handlePopupResize);
    document.addEventListener('pointerup', this._endPopupResize);
    document.addEventListener('pointercancel', this._endPopupResize);

    // Add resizing class for visual feedback
    element.classList.add('popup-resizing');
  }
  private _handlePopupResize = (e: MouseEvent): void => {
    if (!this._popupResizeState.isResizing || !this._popupResizeState.element) return;
    // Abort if element was removed from DOM by a re-render
    if (!this._popupResizeState.element.isConnected) {
      this._endPopupResize();
      return;
    }
    const deltaX = e.clientX - this._popupResizeState.resizeStartX;
    const deltaY = e.clientY - this._popupResizeState.resizeStartY;

    const newWidth = this._popupResizeState.initialWidth + deltaX;
    const newHeight = this._popupResizeState.initialHeight + deltaY;

    // Set maximum dimensions only - no minimum restrictions
    const maxWidth = window.innerWidth * 0.9;
    const maxHeight = window.innerHeight * 0.9;

    const constrainedWidth = Math.min(newWidth, maxWidth);
    const constrainedHeight = Math.min(newHeight, maxHeight);

    // Apply size and maintain current top/left (anchor stays in place)
    this._popupResizeState.element.style.setProperty('width', `${constrainedWidth}px`, 'important');
    this._popupResizeState.element.style.setProperty(
      'height',
      `${constrainedHeight}px`,
      'important'
    );
  };

  private _endPopupResize = (): void => {
    if (this._popupResizeState.element) {
      this._popupResizeState.element.classList.remove('popup-resizing');
      // Keep both width and height so user resize persists
    }

    this._popupResizeState = {
      isResizing: false,
      resizeStartX: 0,
      resizeStartY: 0,
      initialWidth: 0,
      initialHeight: 0,
      element: null,
    };

    // Remove global event listeners
    document.removeEventListener('pointermove', this._handlePopupResize);
    document.removeEventListener('pointerup', this._endPopupResize);
    document.removeEventListener('pointercancel', this._endPopupResize);
  };

  // Create visual column icon representation for popup
  private _createColumnIconHTML(proportions: number[]): string {
    const totalWidth = proportions.reduce((sum, prop) => sum + prop, 0);
    const columns = proportions
      .map((prop, index) => {
        const widthPercent = (prop / totalWidth) * 100;
        const gap = index > 0 ? 'margin-left: 2px;' : '';
        return `<div style="width: ${widthPercent}%; height: 16px; background: #2196F3; border-radius: 2px; ${gap}"></div>`;
      })
      .join('');

    return `<div style="display: flex; width: 100%; height: 16px; gap: 2px;">${columns}</div>`;
  }

  // Predefined column layouts - organized by column count
  private readonly COLUMN_LAYOUTS = [
    // 1 Column
    { id: '1-col', name: '1', proportions: [1], columnCount: 1 },

    // 2 Columns
    { id: '1-2-1-2', name: '1/2 + 1/2', proportions: [1, 1], columnCount: 2 },
    { id: '1-3-2-3', name: '1/3 + 2/3', proportions: [1, 2], columnCount: 2 },
    { id: '2-3-1-3', name: '2/3 + 1/3', proportions: [2, 1], columnCount: 2 },
    { id: '2-5-3-5', name: '2/5 + 3/5', proportions: [2, 3], columnCount: 2 },
    { id: '3-5-2-5', name: '3/5 + 2/5', proportions: [3, 2], columnCount: 2 },

    // 3 Columns
    {
      id: '1-3-1-3-1-3',
      name: '1/3 + 1/3 + 1/3',
      proportions: [1, 1, 1],
      columnCount: 3,
    },
    {
      id: '1-4-1-2-1-4',
      name: '1/4 + 1/2 + 1/4',
      proportions: [1, 2, 1],
      columnCount: 3,
    },
    {
      id: '1-5-3-5-1-5',
      name: '1/5 + 3/5 + 1/5',
      proportions: [1, 3, 1],
      columnCount: 3,
    },
    {
      id: '1-6-2-3-1-6',
      name: '1/6 + 2/3 + 1/6',
      proportions: [1, 4, 1],
      columnCount: 3,
    },

    // 4 Columns
    {
      id: '1-4-1-4-1-4-1-4',
      name: '1/4 + 1/4 + 1/4 + 1/4',
      proportions: [1, 1, 1, 1],
      columnCount: 4,
    },
    {
      id: '1-5-1-5-1-5-1-5',
      name: '1/5 + 1/5 + 1/5 + 1/5',
      proportions: [1, 1, 1, 1],
      columnCount: 4,
    },
    {
      id: '1-6-1-6-1-6-1-6',
      name: '1/6 + 1/6 + 1/6 + 1/6',
      proportions: [1, 1, 1, 1],
      columnCount: 4,
    },
    {
      id: '1-8-1-4-1-4-1-8',
      name: '1/8 + 1/4 + 1/4 + 1/8',
      proportions: [1, 2, 2, 1],
      columnCount: 4,
    },

    // 5 Columns
    {
      id: '1-5-1-5-1-5-1-5-1-5',
      name: '1/5 + 1/5 + 1/5 + 1/5 + 1/5',
      proportions: [1, 1, 1, 1, 1],
      columnCount: 5,
    },
    {
      id: '1-6-1-6-1-3-1-6-1-6',
      name: '1/6 + 1/6 + 1/3 + 1/6 + 1/6',
      proportions: [1, 1, 2, 1, 1],
      columnCount: 5,
    },
    {
      id: '1-8-1-4-1-4-1-4-1-8',
      name: '1/8 + 1/4 + 1/4 + 1/4 + 1/8',
      proportions: [1, 2, 2, 2, 1],
      columnCount: 5,
    },

    // 6 Columns
    {
      id: '1-6-1-6-1-6-1-6-1-6-1-6',
      name: '1/6 + 1/6 + 1/6 + 1/6 + 1/6 + 1/6',
      proportions: [1, 1, 1, 1, 1, 1],
      columnCount: 6,
    },
  ];

  // Get layouts for a specific column count
  private _getLayoutsForColumnCount(columnCount: number): typeof this.COLUMN_LAYOUTS {
    // Limit to maximum 6 columns
    const maxColumns = Math.min(columnCount, 6);
    return this.COLUMN_LAYOUTS.filter(layout => layout.columnCount === maxColumns);
  }

  // Migration helper to map legacy layout IDs to new ones
  private _migrateLegacyLayoutId(layoutId: string): string {
    const migrations: Record<string, string> = {
      '50-50': '1-2-1-2',
      '30-70': '1-3-2-3',
      '70-30': '2-3-1-3',
      '33-33-33': '1-3-1-3-1-3',
      '25-50-25': '1-4-1-2-1-4',
      '20-60-20': '1-5-3-5-1-5',
      '25-25-25-25': '1-4-1-4-1-4-1-4',
    };
    return migrations[layoutId] || layoutId;
  }

  private _getCustomSizingPlaceholder(columnCount: number): string {
    const examples: Record<number, string> = {
      1: '1fr',
      2: '1fr 1fr',
      3: '1fr 1fr 100px',
      4: '1fr 1fr 1fr 200px',
      5: '1fr 1fr 1fr 1fr 100px',
      6: '1fr 1fr 1fr 1fr 1fr 100px',
    };
    return examples[columnCount] || Array(columnCount).fill('1fr').join(' ');
  }

  // Initialize layout if it doesn't exist
  private _ensureLayout(): LayoutConfig {
    if (!this.config.layout || !this.config.layout.rows) {
      return {
        rows: [
          {
            id: `row-${Date.now()}`,
            columns: [
              {
                id: `col-${Date.now()}`,
                modules: [],
                vertical_alignment: 'stretch',
                horizontal_alignment: 'stretch',
              },
            ],
            column_layout: '1-col',
            // Default design properties with proper margins
            design: {
              margin_top: '8px',
              margin_bottom: '8px',
            },
          },
        ],
      };
    }
    return this.config.layout;
  }

  /** Outgoing config-changed is debounced; the local config updates immediately. */
  private static readonly CONFIG_EVENT_DEBOUNCE_MS = 200;
  private _pendingConfigEvent: UltraCardConfig | null = null;
  private _configEventTimer: number | undefined;
  private readonly _flushOnFocusOut = (): void => this._flushConfigChanged();

  private _updateConfig(updates: Partial<UltraCardConfig>): void {
    const newConfig = { ...this.config, ...updates };

    // Apply locally before dispatching so module settings, ha-form pickers, and any
    // same-turn re-render read the updated layout (HA may re-assign config asynchronously).
    this.config = newConfig;

    // Tell the parent editor at once (no outgoing HA event). Its template passes
    // .config back down on every re-render, and Lit always re-assigns object
    // bindings, so a parent that still held the pre-burst config would push it
    // back here on any unrelated re-render (hass updates) and the field being
    // typed in would jump back to old text until the debounce flushed.
    this.dispatchEvent(
      new CustomEvent('uc-layout-config-local', { detail: { config: newConfig } })
    );

    // Typing used to send config-changed on every keystroke, and each one made HA,
    // the editor and every card on the dashboard redo their work. Coalesce bursts;
    // focusout and disconnect flush so Save never misses the last edit.
    this._pendingConfigEvent = newConfig;
    if (this._configEventTimer !== undefined) clearTimeout(this._configEventTimer);
    this._configEventTimer = window.setTimeout(
      () => this._flushConfigChanged(),
      LayoutTab.CONFIG_EVENT_DEBOUNCE_MS
    );
  }

  /**
   * Send a full config straight away (variable/import paths that set more than the
   * layout). Any pending debounced event is dropped: it carries an older config and
   * would otherwise land afterwards and undo this one.
   */
  private _emitConfigNow(config: UltraCardConfig, isInternal = false): void {
    if (this._configEventTimer !== undefined) {
      clearTimeout(this._configEventTimer);
      this._configEventTimer = undefined;
    }
    this._pendingConfigEvent = null;
    this.config = config;
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: isInternal ? { config, isInternal } : { config },
        bubbles: true,
        composed: true,
      })
    );
  }

  private _flushConfigChanged(): void {
    if (this._configEventTimer !== undefined) {
      clearTimeout(this._configEventTimer);
      this._configEventTimer = undefined;
    }
    const config = this._pendingConfigEvent;
    if (!config) return;
    this._pendingConfigEvent = null;

    this._updateHoverEffectStyles();
    this.dispatchEvent(
      new CustomEvent('config-changed', {
        detail: { config },
        bubbles: true,
        composed: true,
      })
    );
    // Refresh the live preview once per burst, not once per keystroke.
    window.dispatchEvent(new CustomEvent('ultra-card-template-update'));
  }

  private _updateLayout(layout: { rows: CardRow[] }): void {
    // Save current state to undo stack before making changes (unless it's an undo/redo action)
    if (!this._isUndoRedoAction) {
      this._saveStateToUndoStack();
      this._redoStack = []; // Clear redo stack when making new changes
    }

    this._updateConfig({ layout });
  }

  /**
   * Replace every occurrence of an entity ID within the card layout (string replace on layout JSON).
   */
  private _applyEntityReplaceInLayout(fromId: string, toId: string): void {
    const from = fromId.trim();
    const to = toId.trim();
    if (!from || !to || from === to) {
      this._showToast(
        localize(
          'editor.layout.entity_replace_pick_two',
          this.hass?.locale?.language || 'en',
          'Pick two different entities.'
        ),
        'error'
      );
      return;
    }
    const layout = this._ensureLayout();
    const json = JSON.stringify(layout);
    const count = json.split(from).length - 1;
    if (count === 0) {
      this._showToast(
        localize(
          'editor.layout.entity_replace_none',
          this.hass?.locale?.language || 'en',
          'No references to "{id}" in this layout.'
        ).replace('{id}', from),
        'info'
      );
      return;
    }
    let newLayout: { rows: CardRow[] };
    try {
      newLayout = JSON.parse(json.split(from).join(to));
    } catch {
      this._showToast(
        localize(
          'editor.layout.entity_replace_invalid',
          this.hass?.locale?.language || 'en',
          'Replace failed: layout became invalid.'
        ),
        'error'
      );
      return;
    }
    this._updateLayout(newLayout);
    this._showToast(
      localize(
        'editor.layout.entity_replace_done',
        this.hass?.locale?.language || 'en',
        'Replaced {n} occurrence(s) in layout ({from} → {to}).'
      )
        .replace('{n}', String(count))
        .replace('{from}', from)
        .replace('{to}', to),
      'success'
    );
  }

  // Undo/Redo functionality
  /** Edits closer together than this share one undo step (typing, slider drags). */
  private static readonly UNDO_COALESCE_MS = 750;
  private _lastUndoSnapshotAt = 0;
  private _lastUndoSnapshotJson = '';

  private _saveStateToUndoStack(): void {
    // One step per burst: the snapshot taken at the start of a burst already holds
    // the state before it, so later edits in the same burst add nothing. Previously
    // every keystroke was a step and 50 of them wiped the real history.
    const now = Date.now();
    const inBurst = now - this._lastUndoSnapshotAt < LayoutTab.UNDO_COALESCE_MS;
    this._lastUndoSnapshotAt = now;
    if (inBurst && this._undoStack.length > 0) return;

    const layout = this._ensureLayout();
    const json = JSON.stringify(layout.rows);
    // Skip no-op snapshots (nothing changed since the last step).
    if (this._undoStack.length > 0 && json === this._lastUndoSnapshotJson) return;
    this._lastUndoSnapshotJson = json;
    const currentState = { rows: JSON.parse(json) };

    this._undoStack.push(currentState);

    // Limit undo stack size
    if (this._undoStack.length > this._maxHistorySize) {
      this._undoStack.shift();
    }
  }

  /**
   * Run a delete as its own undo step and offer Undo in a toast. Delete sits next
   * to Duplicate on small buttons, so a mis-tap must be one click to reverse.
   */
  private _runDeleteWithUndo(run: () => void, key: string, fallback: string): void {
    const before = this._undoStack.length;
    this._lastUndoSnapshotAt = 0; // never merge a delete into a typing burst
    run();
    this._lastUndoSnapshotAt = 0;
    if (this._undoStack.length === before) return; // nothing was deleted
    const lang = this.hass?.locale?.language || 'en';
    ucToastService.show({
      message: localize(`editor.layout.${key}`, lang, fallback),
      type: 'info',
      duration: 6000,
      action: {
        label: localize('editor.layout.undo', lang, 'Undo'),
        onClick: () => this._undo(),
      },
    });
  }

  private _canUndo(): boolean {
    return this._undoStack.length > 0;
  }

  private _canRedo(): boolean {
    return this._redoStack.length > 0;
  }

  private _undo(): void {
    if (!this._canUndo()) return;
    this._lastUndoSnapshotAt = 0;
    this._lastUndoSnapshotJson = '';

    const layout = this._ensureLayout();
    const currentState = {
      rows: JSON.parse(JSON.stringify(layout.rows)),
    };

    this._redoStack.push(currentState);
    const previousState = this._undoStack.pop()!;

    this._isUndoRedoAction = true;
    this._updateConfig({ layout: previousState });
    this._isUndoRedoAction = false;

    const lang = this.hass?.locale?.language || 'en';
    ucToastService.info(localize('editor.layout.undo', lang, 'Undo'), 1500);
  }

  private _redo(): void {
    if (!this._canRedo()) return;
    this._lastUndoSnapshotAt = 0;
    this._lastUndoSnapshotJson = '';

    const layout = this._ensureLayout();
    const currentState = {
      rows: JSON.parse(JSON.stringify(layout.rows)),
    };

    this._undoStack.push(currentState);
    const nextState = this._redoStack.pop()!;

    this._isUndoRedoAction = true;
    this._updateConfig({ layout: nextState });
    this._isUndoRedoAction = false;

    const lang = this.hass?.locale?.language || 'en';
    ucToastService.info(localize('editor.layout.redo', lang, 'Redo'), 1500);
  }

  private _addRow(): void {
    this._updateLayout(addRowMutation(this._ensureLayout()));
    this._completeOnboardingStep('add_row');
  }

  private _deleteRow(rowIndex: number): void {
    this._runDeleteWithUndo(() => this._deleteRowNow(rowIndex), 'row_deleted', 'Row deleted');
  }

  private _deleteRowNow(rowIndex: number): void {
    const next = deleteRowMutation(this._ensureLayout(), rowIndex);
    if (next) this._updateLayout(next);
  }

  private _duplicateRow(rowIndex: number): void {
    const next = duplicateRowMutation(this._ensureLayout(), rowIndex);
    if (next) this._updateLayout(next);
  }

  private _addColumn(rowIndex: number): void {
    const next = addColumnMutation(this._ensureLayout(), rowIndex, this._defaultColumnLayoutFor);
    if (next) this._updateLayout(next);
  }

  /** First predefined layout for a column count (falls back to an even grid). */
  private _defaultColumnLayoutFor = (count: number): string =>
    this._getLayoutsForColumnCount(count)[0]?.id ?? `repeat(${count}, 1fr)`;

  private _duplicateColumn(rowIndex: number, columnIndex: number): void {
    const next = duplicateColumnMutation(
      this._ensureLayout(),
      rowIndex,
      columnIndex,
      this._defaultColumnLayoutFor,
      module => this._regenerateModuleIds(module)
    );
    if (next) this._updateLayout(next);
  }

  private _deleteColumn(rowIndex: number, columnIndex: number): void {
    this._runDeleteWithUndo(
      () => this._deleteColumnNow(rowIndex, columnIndex),
      'column_deleted',
      'Column deleted'
    );
  }

  private _deleteColumnNow(rowIndex: number, columnIndex: number): void {
    const next = deleteColumnMutation(
      this._ensureLayout(),
      rowIndex,
      columnIndex,
      this._defaultColumnLayoutFor
    );
    if (next) this._updateLayout(next);
  }

  private _openColumnLayoutSelector(rowIndex: number): void {
    this._selectedRowForLayout = rowIndex;
    this._showColumnLayoutSelector = true;

    // Initialize custom sizing input from current row's custom sizing if it exists
    const layout = this._ensureLayout();
    const row = layout.rows[rowIndex];
    if (row?.custom_column_sizing && row.column_layout === 'custom') {
      this._customSizingInput = row.custom_column_sizing;
      this._customSizingValid = true;
      this._customSizingError = '';
    } else {
      // Reset custom sizing state
      this._customSizingInput = '';
      this._customSizingValid = false;
      this._customSizingError = '';
    }
  }

  private _changeColumnLayout(layoutId: string): void {
    if (this._selectedRowForLayout === -1) return;

    const layout = this._ensureLayout();
    const row = layout.rows[this._selectedRowForLayout];
    if (!row) return;

    const selectedLayout = this.COLUMN_LAYOUTS.find(l => l.id === layoutId);
    if (!selectedLayout) return;

    const targetColumnCount = selectedLayout.columnCount;
    const currentColumnCount = row.columns.length;

    // Create new layout
    const newLayout = JSON.parse(JSON.stringify(layout));
    const targetRow = newLayout.rows[this._selectedRowForLayout];

    // Clear custom sizing when switching to a predefined layout
    delete targetRow.custom_column_sizing;

    if (targetColumnCount === currentColumnCount) {
      // Same number of columns, just change the layout proportions
      targetRow.column_layout = layoutId as CardRow['column_layout'];
    } else if (targetColumnCount > currentColumnCount) {
      // Adding columns - WPBakery style
      const newColumns: CardColumn[] = [...targetRow.columns];

      // Add new empty columns
      for (let i = currentColumnCount; i < targetColumnCount; i++) {
        newColumns.push({
          id: `col-${Date.now()}-${i}-${Math.random().toString(36).substr(2, 9)}`,
          modules: [],
          vertical_alignment: 'stretch',
          horizontal_alignment: 'stretch',
        });
      }

      targetRow.columns = newColumns;
      targetRow.column_layout = layoutId as CardRow['column_layout'];
    } else {
      // Reducing columns - WPBakery style: move all content to remaining columns
      const newColumns: CardColumn[] = [];
      const allModules: CardModule[] = [];

      // Collect all modules from all columns
      targetRow.columns.forEach((column: CardColumn) => {
        if (column.modules && column.modules.length > 0) {
          allModules.push(...column.modules);
        }
      });

      // Create target number of columns
      for (let i = 0; i < targetColumnCount; i++) {
        if (i < currentColumnCount) {
          // Keep existing column structure but clear modules
          newColumns.push({
            ...targetRow.columns[i],
            modules: [],
          });
        } else {
          // Create new column
          newColumns.push({
            id: `col-${Date.now()}-${i}-${Math.random().toString(36).substr(2, 9)}`,
            modules: [],
            vertical_alignment: 'stretch',
            horizontal_alignment: 'stretch',
          });
        }
      }

      // Distribute modules evenly across the remaining columns
      if (allModules.length > 0) {
        if (targetColumnCount === 1) {
          // Single column gets all modules
          newColumns[0].modules = allModules;
        } else {
          // Distribute modules round-robin style
          allModules.forEach((module, index) => {
            const targetColumnIndex = index % targetColumnCount;
            newColumns[targetColumnIndex].modules.push(module);
          });
        }
      }

      targetRow.columns = newColumns;
      targetRow.column_layout = layoutId as CardRow['column_layout'];
    }

    this._updateLayout(newLayout);

    // Close the selector
    this._showColumnLayoutSelector = false;
    this._selectedRowForLayout = -1;
  }

  private _getCurrentLayoutText(row: CardRow): string {
    const layoutId = row.column_layout;

    // Handle custom layout
    if (layoutId === 'custom') {
      return row.custom_column_sizing || 'Custom';
    }

    // Find matching predefined layout and return its name
    const predefinedLayout = this.COLUMN_LAYOUTS.find(l => l.id === layoutId);
    if (predefinedLayout) {
      return predefinedLayout.name;
    }

    // Fallback to column count
    return `${row.columns.length} Column${row.columns.length !== 1 ? 's' : ''}`;
  }

  /**
   * Presets were only reachable through Add Module > Presets, which several users
   * never found. This opens that tab directly, adding to the last column.
   */
  private _openPresetsBrowser(): void {
    const layout = this._ensureLayout();
    if (!layout.rows.length) this._addRow();
    const rows = this._ensureLayout().rows;
    const rowIndex = rows.length - 1;
    const columns = rows[rowIndex]?.columns || [];
    this._openModuleSelector(rowIndex, Math.max(0, columns.length - 1));
    this._activeModuleSelectorTab = 'presets';
  }

  private _openModuleSelector(rowIndex: number, columnIndex: number): void {
    const layout = this._ensureLayout();
    const row = layout.rows[rowIndex];

    // If the row has no columns, automatically add one
    if (!row || !row.columns || row.columns.length === 0) {
      this._addColumn(rowIndex);
      // Set the column index to 0 since we just added the first column
      columnIndex = 0;
    }

    this._selectedRowIndex = rowIndex;
    this._selectedColumnIndex = columnIndex;
    this._selectedLayoutModuleIndex = -1; // Reset to indicate we're adding to a column, not a layout module
    this._selectedNestedChildIndex = -1; // Reset nested child index
    this._selectedNestedNestedChildIndex = -1; // Reset deep nested child index
    this._clearNestedAddTargets();
    this._showModuleSelector = true;

    // Auto-focus search input after popup renders
    requestAnimationFrame(() => {
      this._focusSearchInput();
    });
  }
  /**
   * Point the add-module flow at the last column of the last row, creating a row
   * or column first when the card has none. Used when the picker is opened from
   * somewhere that has no column of its own (Getting Started, presets).
   */
  private _targetLastColumnForAdd(): void {
    let layout = this._ensureLayout();
    if (!layout.rows.length) {
      this._addRow();
      layout = this._ensureLayout();
    }
    const rowIndex = layout.rows.length - 1;
    if (!layout.rows[rowIndex]?.columns?.length) {
      this._addColumn(rowIndex);
      layout = this._ensureLayout();
    }
    this._selectedRowIndex = rowIndex;
    this._selectedColumnIndex = Math.max(0, (layout.rows[rowIndex]?.columns?.length ?? 1) - 1);
    this._selectedLayoutModuleIndex = -1;
    this._selectedNestedChildIndex = -1;
    this._selectedNestedNestedChildIndex = -1;
    this._clearNestedAddTargets();
  }

  /**
   * A module built before routing (e.g. an external card with its card config).
   * The nested add flows below take it instead of creating a default.
   */
  private _pendingAddModule: CardModule | null = null;

  private _takePendingAddModule(type: string): CardModule | null {
    const pending = this._pendingAddModule;
    this._pendingAddModule = null;
    return pending && pending.type === type ? pending : null;
  }

  private _createModuleForAdd(
    handler: Pick<BaseUltraModule, 'createDefault' | 'metadata'>
  ): CardModule {
    return (
      this._takePendingAddModule(handler.metadata.type) ??
      fillStarterEntities(handler.createDefault(undefined, this.hass ?? undefined), this.hass)
    );
  }

  /** Routes an already-built module (e.g. a card) to wherever the selector was opened from. */
  private _addPrebuiltModule(module: CardModule): void {
    this._pendingAddModule = module;
    this._addModule(module.type);
  }

  /** True when the module selector was opened from inside a layout rather than a column. */
  private _hasNestedAddTarget(): boolean {
    return !!(
      this._tabsSectionDeeplyNestedLayoutContext ||
      this._tabsSectionNestedLayoutContext ||
      this._nestedTabsSectionLayoutChildContext ||
      this._deeplyNestedLayoutContext ||
      this._level4NestedLayoutContext ||
      this._deepNestedPath ||
      this._nestedTabsSectionContext ||
      this._tabsSectionContext ||
      this._selectedLayoutModuleIndex >= 0
    );
  }

  private _clearNestedAddTargets(): void {
    this._tabsSectionDeeplyNestedLayoutContext = null;
    this._tabsSectionNestedLayoutContext = null;
    this._nestedTabsSectionLayoutChildContext = null;
    this._deeplyNestedLayoutContext = null;
    this._level4NestedLayoutContext = null;
    this._deepNestedPath = null;
    this._nestedTabsSectionContext = null;
    this._tabsSectionContext = null;
  }

  private _addModule(type: string): void {
    this._completeOnboardingStep('add_module');
    // Check if adding to a deeply nested layout inside a tabs section
    if (this._tabsSectionDeeplyNestedLayoutContext) {
      this._addModuleToTabsSectionDeeplyNestedLayout(type);
      this._showModuleSelector = false;
      return;
    }

    // Check if adding to a nested layout inside a tabs section
    if (this._tabsSectionNestedLayoutContext) {
      this._addModuleToTabsSectionNestedLayout(type);
      this._showModuleSelector = false;
      return;
    }

    // Check if adding to a layout module inside a nested tabs section (tree view)
    if (this._nestedTabsSectionLayoutChildContext) {
      this._addModuleToNestedTabsSectionLayoutChild(type);
      this._showModuleSelector = false;
      return;
    }

    // Check if adding to a deeply nested layout (tree view - level 3)
    if (this._deeplyNestedLayoutContext) {
      this._addModuleToDeeplyNestedLayout(type);
      this._showModuleSelector = false;
      return;
    }

    // Check if adding to a level 4 nested layout (tree view)
    if (this._level4NestedLayoutContext) {
      this._addModuleToLevel4NestedLayout(type);
      this._showModuleSelector = false;
      return;
    }

    // Check if adding to a deeply nested layout (any level 5+)
    if (this._deepNestedPath) {
      this._addModuleToDeepNestedLayout(type);
      this._showModuleSelector = false;
      return;
    }

    // Check if adding to a tabs section inside a nested layout (like popup)
    if (this._nestedTabsSectionContext) {
      this._addModuleToNestedTabsSection(type);
      this._showModuleSelector = false;
      return;
    }

    // Check if adding to a tabs section
    if (this._tabsSectionContext) {
      this._addModuleToTabsSection(type);
      this._showModuleSelector = false;
      return;
    }

    // Opened without a target column (Getting Started buttons, or the Modules tab
    // reached from "Start from a Preset"): add to the end of the card instead of
    // silently doing nothing.
    if (this._selectedRowIndex === -1 || this._selectedColumnIndex === -1) {
      this._targetLastColumnForAdd();
    }

    const layout = this._ensureLayout();

    if (!layout.rows[this._selectedRowIndex]) {
      return;
    }

    const row = layout.rows[this._selectedRowIndex];

    if (!row.columns[this._selectedColumnIndex]) {
      return;
    }

    const lang = this.hass?.locale?.language || 'en';

    const pending = this._takePendingAddModule(type);
    if (pending) {
      this._applyAddedModule(pending);
      return;
    }

    // Create a simple default module with proper typing
    let newModule: CardModule;

    switch (type) {
      case 'text':
        newModule = {
          id: `text-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'text',
          text: localize('editor.modules.sample_text', lang, 'Sample Text'),
          text_size: 16,
        } as TextModule;
        // Ensure no default title is set
        delete (newModule as any).name;
        delete (newModule as any).title;
        break;
      case 'separator':
        newModule = {
          id: `separator-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'separator',
          thickness: 1,
          color: 'var(--divider-color)',
        } as SeparatorModule;
        // Ensure no default title is set
        delete (newModule as any).name;
        delete (newModule as any).title;
        delete (newModule as any).label;
        break;
      case 'image':
        newModule = {
          id: `image-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'image',
          image_type: 'none',
        } as ImageModule;
        // Ensure no default title is set
        delete (newModule as any).name;
        delete (newModule as any).title;
        delete (newModule as any).label;
        break;
      case 'markdown':
        newModule = {
          id: `markdown-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'markdown',
          content: `This is a markdown module that supports:

- Italic and bold text
- Links
- inline code
- Lists and more!`,
          markdown_content: `This is a markdown module that supports:
- Italic and bold text
- Links
- inline code
- Lists and more!`,
        } as any;
        // Ensure no default title is set
        delete (newModule as any).name;
        delete (newModule as any).title;
        delete (newModule as any).label;
        break;
      case 'bar':
        newModule = {
          id: `bar-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'bar',
          bar_color: 'var(--primary-color)',
          // Default container background should be transparent; track color is handled separately
          background_color: 'transparent',
          height: 20,
        } as BarModule;
        // Ensure no default title is set
        delete (newModule as any).name;
        delete (newModule as any).title;
        delete (newModule as any).label;
        break;
      case 'button':
        newModule = {
          id: `button-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'button',
          label: 'Click Me',
          button_text: 'Click Me',
          tap_action: {
            action: 'more-info',
          },
        } as any;
        // Ensure no default title is set (but keep label for button functionality)
        delete (newModule as any).name;
        delete (newModule as any).title;
        break;
      case 'info':
        newModule = {
          id: `info-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          type: 'info',
          info_entities: [
            {
              entity: 'sensor.temperature',
              name: 'Temperature',
              icon: 'mdi:thermometer',
            },
          ],
        } as any;
        // Ensure no default title is set
        delete (newModule as any).name;
        delete (newModule as any).title;
        delete (newModule as any).label;
        break;
      default:
        // Ensure module implementation is loaded then create default and apply (event-driven, not in render)
        getModuleRegistry()
          .ensureModuleLoaded(type)
          .then(() => {
            const registry = getModuleRegistry();
            const registryModule = registry.createDefaultModule(type, undefined, this.hass);
            let resolvedModule: CardModule;
            if (registryModule) {
              resolvedModule = registryModule;
              delete (resolvedModule as any).name;
              delete (resolvedModule as any).title;
              delete (resolvedModule as any).label;
            } else {
              resolvedModule = {
                id: `text-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                type: 'text',
                text: 'Unknown Module Type',
                text_size: 16,
              } as TextModule;
            }
            this._applyAddedModule(resolvedModule);
          })
          .catch(() => {
            const fallback: CardModule = {
              id: `text-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              type: 'text',
              text: 'Unknown Module Type',
              text_size: 16,
            } as TextModule;
            this._applyAddedModule(fallback);
          });
        return;
    }

    this._applyAddedModule(newModule);
  }

  /** Applies an already-created module to the current layout at selected indices (used by sync and async add flows). */
  private _applyAddedModule(newModule: CardModule): void {
    fillStarterEntities(newModule, this.hass);
    const layout = this._ensureLayout();
    const row = layout.rows[this._selectedRowIndex];
    const column = row?.columns[this._selectedColumnIndex];
    if (!row || !column) return;

    // If we're dropping into a Stack Overlay layout, give the new layer a
    // centered default stack_layer so it lands in the middle of the card and
    // can be offset in any direction. The runtime renderer also defaults to
    // center, but persisting it here makes the editor controls reflect the
    // anchor on first selection.
    const parentLayoutModule = this._getParentStackTarget(layout);
    if (parentLayoutModule?.type === 'stack' && !(newModule as any).stack_layer) {
      (newModule as any).stack_layer = {
        anchor: 'center',
        offset_x: '0px',
        offset_y: '0px',
        width: 'auto',
        height: 'auto',
      };
    }

    let newLayout: LayoutConfig;

    if (this._selectedLayoutModuleIndex >= 0) {
      // Adding to a layout module (horizontal or vertical) or nested layout module
      newLayout = {
        rows: layout.rows.map((row, rIndex) => {
          if (rIndex === this._selectedRowIndex) {
            return {
              ...row,
              columns: row.columns.map((col, cIndex) => {
                if (cIndex === this._selectedColumnIndex) {
                  return {
                    ...col,
                    modules: col.modules.map((module, mIndex) => {
                      if (mIndex === this._selectedLayoutModuleIndex) {
                        const layoutModule = module as any;

                        // Check if we're adding to a deeply nested layout module (3rd level)
                        if (
                          this._selectedNestedNestedChildIndex >= 0 &&
                          this._selectedNestedChildIndex >= 0
                        ) {
                          // Adding to a 3rd level nested layout module
                          return {
                            ...layoutModule,
                            modules: layoutModule.modules.map(
                              (level2Module: any, level2Index: number) => {
                                if (level2Index === this._selectedNestedChildIndex) {
                                  // This is the 2nd level nested layout module
                                  return {
                                    ...level2Module,
                                    modules: (level2Module.modules || []).map(
                                      (level3Module: any, level3Index: number) => {
                                        if (level3Index === this._selectedNestedNestedChildIndex) {
                                          // This is the 3rd level nested layout module we want to add to
                                          return {
                                            ...level3Module,
                                            modules: [...(level3Module.modules || []), newModule],
                                          };
                                        }
                                        return level3Module;
                                      }
                                    ),
                                  };
                                }
                                return level2Module;
                              }
                            ),
                          };
                        }
                        // Check if we're adding to a nested layout module (2nd level)
                        else if (this._selectedNestedChildIndex >= 0) {
                          // Adding to a nested layout module (layout module inside another layout module)
                          return {
                            ...layoutModule,
                            modules: layoutModule.modules.map(
                              (childModule: any, childIndex: number) => {
                                if (childIndex === this._selectedNestedChildIndex) {
                                  // This is the nested layout module we want to add to
                                  const nestedLayoutModule = childModule as any;
                                  return {
                                    ...nestedLayoutModule,
                                    modules: [...(nestedLayoutModule.modules || []), newModule],
                                  };
                                }
                                return childModule;
                              }
                            ),
                          };
                        } else {
                          // Adding to a regular layout module (not nested)
                          return {
                            ...layoutModule,
                            modules: [...(layoutModule.modules || []), newModule],
                          };
                        }
                      }
                      return module;
                    }),
                  };
                }
                return col;
              }),
            };
          }
          return row;
        }),
      };
    } else {
      // Adding directly to a column
      newLayout = {
        rows: layout.rows.map((row, rIndex) => {
          if (rIndex === this._selectedRowIndex) {
            return {
              ...row,
              columns: row.columns.map((col, cIndex) => {
                if (cIndex === this._selectedColumnIndex) {
                  return {
                    ...col,
                    modules: [...(col.modules || []), newModule],
                  };
                }
                return col;
              }),
            };
          }
          return row;
        }),
      };
    }

    this._updateLayout(newLayout);
    this._showModuleSelector = false;

    if (this._shouldAutoOpenSettings(newModule.type)) {
      if (this._selectedLayoutModuleIndex >= 0) {
        // Nested layout - no auto-open for now
      } else {
        const moduleIndex = column.modules.length;
        this._openModuleSettings(this._selectedRowIndex, this._selectedColumnIndex, moduleIndex);
      }
    }

    this._selectedRowIndex = -1;
    this._selectedColumnIndex = -1;
    this._selectedLayoutModuleIndex = -1;
    this._selectedNestedChildIndex = -1;
    this._selectedNestedNestedChildIndex = -1;
  }

  /**
   * Build payload for submitting current layout to ultracard.io. Returns null if layout is empty.
   */
  private _buildSubmitPresetPayload(): SubmitPresetDialogPayload | null {
    const layout = this._ensureLayout();
    if (!layout?.rows || layout.rows.length === 0) return null;
    // Generate the full [ultra_card]...[/ultra_card] export shortcode — same format as export
    const { shortcode, redactions } = ucExportImportService.generateCardShortcodeForSharing(
      this.config
    );
    return {
      shortcode,
      card_settings: undefined,
      custom_variables: undefined,
      redactions,
    };
  }

  /**
   * Open share-preset flow: login if needed, then submit dialog with current layout.
   */
  private _openSharePresetDialog(): void {
    // Close any open overflow menus before the dialog opens
    this._openOverflowMenuKey = null;
    const isAuth = ucCloudAuthService.isAuthenticated() || this.cloudUser != null;
    if (!isAuth) {
      this._showLoginDialogForSubmit = true;
      return;
    }
    const payload = this._buildSubmitPresetPayload();
    if (!payload) {
      this._showToast('Add at least one row to your layout before sharing.', 'error');
      return;
    }
    this._submitPresetDialogPayload = payload;
    this._showSubmitPresetDialog = true;
  }

  private async _addPreset(
    preset: PresetDefinition,
    options?: {
      suppressSuccessToast?: boolean | undefined;
      skipEntityMapping?: boolean | undefined;
    }
  ): Promise<void> {
    try {
      // debug removed

      this._ensureLayout();

      if (!preset.layout || !preset.layout.rows || preset.layout.rows.length === 0) {
        this._showToast(`Error: Invalid preset "${preset.name}" - missing layout rows`, 'error');
        return;
      }

      // Gate here rather than in _applyPresetToLayout: this is the one point every
      // apply path passes through, and it runs before the setup wizard so the user
      // is not asked to map entities into content they then decline.
      if (!(await this._confirmDownloadedPresetContent(preset))) {
        return;
      }

      if (options?.skipEntityMapping) {
        this._applyPresetToLayout(preset, [], options);
        return;
      }

      const entityReferences = entityDetector.scanLayout(preset.layout, preset.wizard);

      if (entityReferences.length === 0) {
        this._applyPresetToLayout(preset, [], options);
        return;
      }

      // Every preset with entity references opens the setup wizard (authored or auto-generated).
      const effectiveWizard = preset.wizard?.steps?.length
        ? preset.wizard
        : buildAutoPresetWizard(this.hass, entityReferences);
      if (!effectiveWizard?.steps?.length) {
        this._showEntityMappingDialog(preset, entityReferences, options);
        return;
      }

      const presetForWizard: PresetDefinition = { ...preset, wizard: effectiveWizard };

      if (this._entityMappingOpen) {
        return;
      }
      this._entityMappingOpen = true;
      presetWizardDialog.show(
        this.hass,
        presetForWizard,
        (result: PresetWizardApplyResult) => {
          this._entityMappingOpen = false;
          this._applyPresetWithWizardResults(presetForWizard, result, options);
        },
        () => {
          this._entityMappingOpen = false;
          this._applyPresetToLayout(preset, [], options);
        }
      );
    } catch (error) {
      this._showToast(
        `Error adding preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  }

  /**
   * Apply preset after wizard: adaptations use original preset entity IDs, then entity mapping runs.
   */
  private _applyPresetWithWizardResults(
    preset: PresetDefinition,
    result: PresetWizardApplyResult,
    options?: {
      suppressSuccessToast?: boolean | undefined;
      skipEntityMapping?: boolean | undefined;
    }
  ): void {
    try {
      let layout: LayoutConfig = JSON.parse(JSON.stringify(preset.layout)) as LayoutConfig;
      if (preset.wizard?.adaptations?.length && result.fieldValues) {
        layout = ucWizardAdaptationEngine.applyAdaptations(
          layout,
          preset.wizard.adaptations,
          result.fieldValues
        );
      }
      if (result.mappings.length > 0) {
        layout = entityMapper.applyMappingToLayout(layout, result.mappings);
      }
      if (result.skippedEntityIds?.length) {
        layout = this._removeModulesWithEntities(layout, result.skippedEntityIds);
      }
      const cn = result.fieldValues['card_name'];
      const additionalConfig: Partial<UltraCardConfig> =
        typeof cn === 'string' && cn.trim() ? { card_name: cn.trim() } : {};
      this._applyPresetToLayout(preset, result.mappings, {
        preprocessedLayout: layout,
        additionalConfig,
        suppressSuccessToast: options?.suppressSuccessToast,
      });
    } catch (error) {
      this._showToast(
        `Error applying preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  }

  private _removeModulesWithEntities(layout: LayoutConfig, entityIds: string[]): LayoutConfig {
    const idSet = new Set(entityIds);

    const moduleReferencesEntity = (mod: any): boolean => {
      if (!mod || typeof mod !== 'object') return false;
      for (const key of Object.keys(mod)) {
        const val = mod[key];
        if (typeof val === 'string' && idSet.has(val) && key.toLowerCase().includes('entity')) {
          return true;
        }
        if (key === 'entities' && Array.isArray(val)) {
          if (
            val.some((e: any) =>
              typeof e === 'string' ? idSet.has(e) : e?.entity && idSet.has(e.entity)
            )
          )
            return true;
        }
        if (Array.isArray(val)) {
          for (const item of val) {
            if (item && typeof item === 'object') {
              for (const ik of Object.keys(item)) {
                if (
                  typeof item[ik] === 'string' &&
                  idSet.has(item[ik]) &&
                  ik.toLowerCase().includes('entity')
                ) {
                  return true;
                }
              }
            }
          }
        }
      }
      return false;
    };

    const filterModules = (modules: any[]): any[] => {
      return modules
        .filter(mod => !moduleReferencesEntity(mod))
        .map(mod => {
          if (Array.isArray(mod.modules)) {
            return { ...mod, modules: filterModules(mod.modules) };
          }
          if (Array.isArray(mod.panels)) {
            return {
              ...mod,
              panels: mod.panels.map((p: any) =>
                p?.modules ? { ...p, modules: filterModules(p.modules) } : p
              ),
            };
          }
          if (Array.isArray(mod.tabs)) {
            return {
              ...mod,
              tabs: mod.tabs.map((t: any) =>
                t?.modules ? { ...t, modules: filterModules(t.modules) } : t
              ),
            };
          }
          return mod;
        });
    };

    return {
      ...layout,
      rows: layout.rows.map(row => ({
        ...row,
        columns: (row.columns || []).map(col => ({
          ...col,
          modules: filterModules(col.modules || []),
        })),
      })),
    };
  }

  private _showEntityMappingDialog(
    preset: PresetDefinition,
    entityReferences: any[],
    options?: {
      suppressSuccessToast?: boolean | undefined;
      skipEntityMapping?: boolean | undefined;
    }
  ): void {
    if (this._entityMappingOpen) {
      return;
    }
    this._entityMappingOpen = true;

    // Show the simple entity mapper dialog
    simpleEntityMapper.show(
      this.hass,
      `Map Entities for "${preset.name}"`,
      entityReferences,
      (mappings: EntityMapping[]) => {
        this._entityMappingOpen = false;
        this._applyPresetToLayout(preset, mappings, options);
      },
      () => {
        this._entityMappingOpen = false;
        // On cancel, add preset with all original entities
        this._applyPresetToLayout(preset, [], options);
      }
    );
  }

  /**
   * Ask before applying downloaded preset content that can act on the user's
   * system. Presets authored locally, and presets that only change appearance,
   * apply without interruption.
   */
  private async _confirmDownloadedPresetContent(preset: PresetDefinition): Promise<boolean> {
    const origin = this._getPresetContentOrigin(preset);
    if (origin !== 'preset_standard' && origin !== 'preset_community' && origin !== 'imported') {
      return true;
    }

    let findings;
    try {
      findings = scanPresetForRisks({
        layout: preset.layout,
        cardSettings: (preset as { cardSettings?: unknown }).cardSettings,
      });
    } catch (error) {
      // If the scan itself fails we cannot describe the preset, so say so rather
      // than either blocking a good preset outright or applying it silently.
      console.warn('[UltraCard] Could not inspect preset content:', error);
      return true;
    }

    if (!findings.hasAny) return true;

    return confirmUntrustedPreset(preset.name || 'this preset', this._labelFindings(findings));
  }

  /**
   * Swap raw module types for the titles users see in the picker, so the prompt
   * says "Image" rather than "image". Kept out of the scanner so it stays a pure
   * function with no registry dependency.
   */
  private _labelFindings(findings: PresetRiskFindings): PresetRiskFindings {
    const registry = getModuleRegistry();
    // Findings can also sit on layout scaffolding rather than a module — a row
    // background image, for instance — so name those in the same vocabulary the
    // builder uses.
    const structural: Record<string, string> = {
      'ultra-card-row': 'the row background',
      'ultra-card-column': 'the column background',
      'ultra-card': 'the card background',
    };
    const label = (type: string): string =>
      structural[type] ||
      registry.getModuleMetadata(type)?.title ||
      type.replace(/[_-]+/g, ' ').replace(/\b\w/g, char => char.toUpperCase());

    const relabel = (items: PresetRiskItem[]): PresetRiskItem[] =>
      items.map(item => ({ ...item, sources: item.sources.map(label) }));

    return {
      ...findings,
      serviceCalls: relabel(findings.serviceCalls),
      remoteHosts: relabel(findings.remoteHosts),
      embeddedCards: relabel(findings.embeddedCards),
    };
  }

  private _getPresetContentOrigin(preset: PresetDefinition): UltraCardConfig['_contentOrigin'] {
    // Anything fetched from ultracard.io carries a `wp-` id. Decide "downloaded"
    // from that alone: the author and tag fields travel in the same payload, so
    // an untagged preset must not be able to fall through to `local` and inherit
    // the trust of a locally authored config.
    const downloaded = preset.id?.startsWith('wp-') === true;

    if (preset.tags?.includes('community')) {
      return 'preset_community';
    }
    if (downloaded || preset.tags?.includes('standard')) {
      return 'preset_standard';
    }
    // Presets bundled with the card itself ship in our own code, so they inherit
    // the host config's origin.
    return this.config._contentOrigin || 'local';
  }

  private _applyPresetToLayout(
    preset: PresetDefinition,
    mappings: EntityMapping[],
    options?: {
      preprocessedLayout?: LayoutConfig | undefined;
      additionalConfig?: Partial<UltraCardConfig> | undefined;
      suppressSuccessToast?: boolean | undefined;
    }
  ): void {
    try {
      const currentLayout = this._ensureLayout();

      // Apply entity mappings to preset layout (or use wizard-preprocessed layout)
      let mappedLayout: LayoutConfig;
      if (options?.preprocessedLayout) {
        mappedLayout = options.preprocessedLayout;
      } else {
        mappedLayout = preset.layout;
        if (mappings.length > 0) {
          mappedLayout = entityMapper.applyMappingToLayout(preset.layout, mappings);
        }
      }

      if (mappings.length > 0) {
        // Store mappings in preset metadata for future export
        if (!preset.metadata.entityMappings) {
          preset.metadata.entityMappings = [];
        }
        preset.metadata.entityMappings.push(...mappings);
      }

      // Create a new layout with extensible arrays. A brand-new card still showing
      // only the starter title/icons is replaced rather than kept above the preset.
      const newRows = isUntouchedStarterLayout(currentLayout) ? [] : [...currentLayout.rows];

      // Add all rows from the mapped preset at the end
      mappedLayout.rows.forEach(presetRow => {
        const newRow = this._cloneRowWithNewIds(presetRow);
        newRows.push(newRow);
      });

      // Create completely new layout object
      const newLayout: LayoutConfig = {
        rows: newRows,
        ...(currentLayout.gap !== undefined && { gap: currentLayout.gap }),
      };

      // Import preset variables as card-specific (local), never global
      const currentCardVars = this.config._customVariables || [];
      let updatedCardVars = currentCardVars;
      let variableSummary: {
        added: number;
        renamed: { from: string; to: string }[];
        skipped: string[];
      } | null = null;

      if (preset.customVariables && preset.customVariables.length > 0) {
        const varResult = ucExportImportService.importVariablesAsCardSpecific(
          { customVariables: preset.customVariables } as ExportData,
          currentCardVars
        );
        if (varResult.cardVarsToAdd.length > 0) {
          updatedCardVars = [...currentCardVars, ...varResult.cardVarsToAdd];
          variableSummary = varResult.summary;
        }
      }

      const shouldUpdateCardVars = updatedCardVars !== currentCardVars;

      const cardSettingsUpdates = getPresetCardSettingsUpdates(preset.cardSettings);

      const configUpdates: Partial<UltraCardConfig> = {
        layout: newLayout,
        _contentOrigin: this._getPresetContentOrigin(preset),
        ...(shouldUpdateCardVars ? { _customVariables: updatedCardVars } : {}),
        ...cardSettingsUpdates,
        ...(options?.additionalConfig || {}),
      };

      if (!this._isUndoRedoAction) {
        this._saveStateToUndoStack();
        this._redoStack = [];
      }
      this._updateConfig(configUpdates);

      this._showModuleSelector = false;
      this._selectedLayoutModuleIndex = -1;
      this._selectedNestedChildIndex = -1;
      this._selectedNestedNestedChildIndex = -1;
      this._selectedRowIndex = -1;
      this._selectedColumnIndex = -1;
      if (!options?.suppressSuccessToast) {
        this._showToast(`"${preset.name}" preset added successfully!`, 'success');
      }

      if (variableSummary) {
        let message = `Imported ${variableSummary.added} variable(s) as card-specific`;
        if (variableSummary.renamed.length > 0) {
          const renames = variableSummary.renamed.map(r => `${r.from}→${r.to}`).join(', ');
          message += ` (renamed: ${renames})`;
        }
        if (variableSummary.skipped.length > 0) {
          message += ` (${variableSummary.skipped.length} already existed)`;
        }
        this._showToast(message, 'info');
      }

      const missingVars = findMissingVariables(mappedLayout, {
        ...this.config,
        ...(shouldUpdateCardVars ? { _customVariables: updatedCardVars } : {}),
      });
      if (missingVars.length > 0) {
        this._missingVariables = missingVars;
        this._showVariableMappingDialog = true;
      }

      // debug removed
    } catch (error) {
      this._showToast(
        `Error applying preset: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  }

  private _remapCardEntities(): void {
    try {
      if (this._entityMappingOpen) return;

      const currentLayout = this._ensureLayout();
      const entityReferences = entityDetector.scanLayout(currentLayout);

      // Also include custom variables (card-level) so the remap dialog can update them
      const cardVars: Array<{ id: string; name: string; entity: string }> = (
        this.config._customVariables || []
      ).filter((v: any) => !v.isGlobal && v.entity);
      for (const v of cardVars) {
        const alreadyIncluded = entityReferences.some(r => r.entityId === v.entity);
        if (!alreadyIncluded) {
          entityReferences.push({
            entityId: v.entity,
            locations: [`_customVariables[$${v.name}]`],
            moduleType: 'variable',
            context: `Custom variable $${v.name}`,
          });
        }
      }

      if (entityReferences.length === 0) {
        this._showToast('No entities found in this card', 'info');
        return;
      }

      const wizard = buildAutoPresetWizard(this.hass, entityReferences);
      if (!wizard?.steps?.length) {
        this._showToast('No entities to remap', 'info');
        return;
      }

      const now = new Date().toISOString();
      const fakePreset: PresetDefinition = {
        id: '__remap_card__',
        name: 'Remap Card Entities',
        description: 'Remap all entities in this card',
        category: 'content',
        icon: 'mdi:resistor-nodes',
        author: '',
        version: '1.0',
        tags: [],
        layout: currentLayout,
        wizard,
        metadata: { created: now, updated: now },
      };

      this._entityMappingOpen = true;
      presetWizardDialog.show(
        this.hass,
        fakePreset,
        (result: PresetWizardApplyResult) => {
          this._entityMappingOpen = false;
          this._applyCardRemapResult(result);
        },
        () => {
          this._entityMappingOpen = false;
        }
      );
    } catch (error) {
      this._showToast(
        `Error remapping entities: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  }

  private _applyCardRemapResult(result: PresetWizardApplyResult): void {
    try {
      let layout = this._ensureLayout();

      if (result.mappings.length > 0) {
        layout = entityMapper.applyMappingToLayout(layout, result.mappings);
      }
      if (result.skippedEntityIds?.length) {
        layout = this._removeModulesWithEntities(layout, result.skippedEntityIds);
      }

      // Also remap custom variables
      const mappingMap = new Map(result.mappings.map(m => [m.original, m.mapped]));
      const currentCardVars: any[] = this.config._customVariables || [];
      const updatedCardVars = currentCardVars.map((v: any) => {
        if (!v.isGlobal && v.entity && mappingMap.has(v.entity)) {
          return { ...v, entity: mappingMap.get(v.entity) };
        }
        return v;
      });
      const varsChanged = updatedCardVars.some(
        (v: any, i: number) => v.entity !== currentCardVars[i].entity
      );

      this._updateLayout(layout);
      if (varsChanged) {
        this._emitConfigNow({ ...this.config, layout, _customVariables: updatedCardVars });
      }
      this._showToast(
        `Entities remapped! ${result.mappings.length} mapping(s) applied.`,
        'success'
      );
    } catch (error) {
      this._showToast(
        `Error applying remapping: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'error'
      );
    }
  }

  private _addFavorite(favorite: FavoriteRow): void {
    const currentLayout = this._ensureLayout();

    // Create a new layout with extensible arrays
    const newRows = [...currentLayout.rows];

    // Clone the favorite row with new IDs and add at the end
    const newRow = this._cloneRowWithNewIds(favorite.row);
    newRows.push(newRow);

    // Create completely new layout object
    const newLayout: LayoutConfig = {
      rows: newRows,
      ...(currentLayout.gap !== undefined && { gap: currentLayout.gap }),
    };

    this._updateLayout(newLayout);
    this._showModuleSelector = false;
    this._selectedLayoutModuleIndex = -1;
    this._selectedNestedChildIndex = -1;
    this._selectedRowIndex = -1;
    this._selectedColumnIndex = -1;
    this._showToast(`"${favorite.name}" favorite added successfully!`, 'success');
  }

  private _saveRowAsFavorite(rowIndex: number): void {
    const layout = this._ensureLayout();
    const row = layout.rows[rowIndex];
    if (!row) return;

    this._favoriteRowToSave = row;
    this._showFavoriteDialog = true;
  }

  private async _exportRow(rowIndex: number): Promise<void> {
    const layout = this._ensureLayout();
    const row = layout.rows[rowIndex];
    if (!row) return;

    try {
      this._showToast('Exporting row to clipboard...', 'info');
      // Pass config to include card-specific variables in export
      await ucExportImportService.exportRowToClipboard(row, `Row ${rowIndex + 1}`, this.config);
      this._showToast('Row exported to clipboard!', 'success');

      // Update clipboard state to light up import button
      this._hasCardClipboard = true;
    } catch (error) {
      if (error instanceof Error && error.message === 'Export cancelled by user') {
        this._showToast('Export cancelled - privacy protection', 'info');
      } else if (error instanceof Error && error.message.startsWith('CLIPBOARD_UNAVAILABLE:')) {
        this._showShortcodeDialog(error.message.slice('CLIPBOARD_UNAVAILABLE:'.length));
      } else {
        this._showToast('Failed to export row to clipboard', 'error');
      }
    }
  }

  private async _pasteRowFromClipboard(rowIndex: number): Promise<void> {
    try {
      // Show loading state
      this._showToast('Reading from clipboard...', 'info');

      // Try to read from clipboard with a small retry mechanism
      let importData = await ucExportImportService.importFromClipboard();

      // If no data found, wait a bit and try once more (for immediate paste after export)
      if (!importData) {
        await new Promise(resolve => setTimeout(resolve, 100));
        importData = await ucExportImportService.importFromClipboard();
      }

      if (!importData) {
        this._showToast(
          'No valid Ultra Card shortcode found. Please ensure you have copied a complete exported row/layout or try copying again.',
          'error'
        );
        return;
      }

      // Validate that it's row data or layout data
      let rowData: CardRow;
      let sourceName = '';

      if (importData.type === 'ultra-card-row' && importData.data) {
        // Direct row import
        rowData = importData.data as CardRow;
        sourceName = importData.metadata?.name || 'Imported Row';
      } else if (importData.type === 'ultra-card-layout' && importData.data) {
        // Layout import - take the first row
        const layoutData = importData.data as LayoutConfig;
        if (layoutData.rows && layoutData.rows.length > 0) {
          rowData = layoutData.rows[0];
          sourceName = `${importData.metadata?.name || 'Imported Layout'} (Row 1)`;
        } else {
          this._showToast('Layout data does not contain any rows', 'error');
          return;
        }
      } else {
        this._showToast(
          `Clipboard contains ${importData.type} data, but row data is required`,
          'error'
        );
        return;
      }

      // Clone the row with new IDs to avoid conflicts
      const clonedRow = this._cloneRowWithNewIds(rowData);

      // Handle variables from export - always add as card-specific with auto-rename
      if (ucExportImportService.hasCustomVariables(importData)) {
        const currentCardVars = this.config._customVariables || [];
        const varResult = ucExportImportService.importVariablesAsCardSpecific(
          importData,
          currentCardVars
        );

        // Add card-specific variables to card config
        if (varResult.cardVarsToAdd.length > 0) {
          const updatedCardVars = [...currentCardVars, ...varResult.cardVarsToAdd];
          this._emitConfigNow({ ...this.config, _customVariables: updatedCardVars });

          // Show summary toast
          const { summary } = varResult;
          let message = `Added ${summary.added} variable(s) to this card`;
          if (summary.renamed.length > 0) {
            const renames = summary.renamed.map(r => `${r.from}→${r.to}`).join(', ');
            message += ` (renamed: ${renames})`;
          }
          if (summary.skipped.length > 0) {
            message += ` (${summary.skipped.length} already existed)`;
          }
          this._showToast(message, 'info');
        }
      }

      // Create a new layout object to ensure Lit detects the change
      const currentLayout = this._ensureLayout();
      const newLayout = {
        rows: [...currentLayout.rows],
      };

      // Add the pasted row after the current row (duplicate behavior)
      newLayout.rows.splice(rowIndex + 1, 0, clonedRow);

      // Clipboard row/layout fragment is untrusted — same origin as full card import (H4 / navigation JS gating)
      if (!this._isUndoRedoAction) {
        this._saveStateToUndoStack();
        this._redoStack = [];
      }
      this._updateConfig({ layout: newLayout, _contentOrigin: 'imported' });

      // Force immediate re-render
      this.requestUpdate();

      this._showToast(
        `Row added successfully from "${sourceName}"! Check below the current row.`,
        'success'
      );

      // Check for missing variables in the imported row (variables that weren't in the export)
      const missingVars = findMissingVariables(clonedRow, this.config);
      if (missingVars.length > 0) {
        this._missingVariables = missingVars;
        this._showVariableMappingDialog = true;
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'NotAllowedError') {
        this._showToast('Clipboard access denied. Please check browser permissions.', 'error');
      } else {
        this._showToast('Failed to paste row from clipboard. Please try again.', 'error');
      }
    }
  }

  private async _exportFavorite(favorite: FavoriteRow): Promise<void> {
    try {
      this._showToast('Exporting favorite to clipboard...', 'info');
      // Pass config to include card-specific variables in export
      await ucExportImportService.exportRowToClipboard(favorite.row, favorite.name, this.config);
      this._showToast('Favorite exported to clipboard!', 'success');
    } catch (error) {
      if (error instanceof Error && error.message === 'Export cancelled by user') {
        this._showToast('Export cancelled - privacy protection', 'info');
      } else if (error instanceof Error && error.message.startsWith('CLIPBOARD_UNAVAILABLE:')) {
        this._showShortcodeDialog(error.message.slice('CLIPBOARD_UNAVAILABLE:'.length));
      } else {
        this._showToast('Failed to export favorite to clipboard', 'error');
      }
    }
  }
  private async _deleteFavorite(favoriteId: string): Promise<void> {
    const lang = this.hass?.locale?.language || 'en';
    const confirmed = await ucConfirmService.confirm(
      localize('editor.layout.delete_favorite_title', lang, 'Delete favorite?'),
      localize(
        'editor.layout.confirm_delete_favorite',
        lang,
        'Are you sure you want to delete this favorite?'
      ),
      {
        destructive: true,
        confirmText: localize('editor.common.delete', lang, 'Delete'),
        cancelText: localize('editor.common.cancel', lang, 'Cancel'),
      }
    );
    if (!confirmed) return;
    ucFavoritesService.removeFavorite(favoriteId);
    this._showToast(localize('editor.layout.favorite_deleted', lang, 'Favorite deleted'), 'info');
  }

  /** Ask before an import replaces the whole card or its whole layout. */
  private _confirmReplace(kind: 'card' | 'layout'): Promise<boolean> {
    const lang = this.hass?.locale?.language || 'en';
    return ucConfirmService.confirm(
      kind === 'card'
        ? localize('editor.layout.replace_card_title', lang, 'Replace this card?')
        : localize('editor.layout.replace_layout_title', lang, 'Replace this layout?'),
      kind === 'card'
        ? localize(
            'editor.layout.confirm_import_card',
            lang,
            'This will replace your entire card configuration. Are you sure?'
          )
        : localize(
            'editor.layout.confirm_import_layout',
            lang,
            'This will replace your entire layout. Are you sure?'
          ),
      {
        destructive: true,
        confirmText: localize('editor.common.replace', lang, 'Replace'),
        cancelText: localize('editor.common.cancel', lang, 'Cancel'),
      }
    );
  }

  private _cloneRowWithNewIds(row: CardRow): CardRow {
    try {
      // Use structuredClone if available (modern browsers), otherwise fallback to JSON
      const deepClone = (obj: any) => {
        if (typeof structuredClone !== 'undefined') {
          return structuredClone(obj);
        }
        return JSON.parse(JSON.stringify(obj));
      };

      const cloned = deepClone(row);
      const timestamp = Date.now();
      const randomSuffix = Math.random().toString(36).substr(2, 9);

      // Generate new IDs safely
      cloned.id = `row-${timestamp}-${randomSuffix}`;

      // Apply default design properties if the row doesn't have them
      if (!cloned.design) {
        cloned.design = {};
      }

      // Apply default margins if not already set
      if (!cloned.design.margin_top && !cloned.design.margin_bottom) {
        cloned.design.margin_top = '8px';
        cloned.design.margin_bottom = '8px';
      }

      if (cloned.columns && Array.isArray(cloned.columns)) {
        cloned.columns.forEach((column: any, colIndex: number) => {
          column.id = `col-${timestamp}-${colIndex}-${randomSuffix}`;

          if (column.modules && Array.isArray(column.modules)) {
            column.modules.forEach((module: any, moduleIndex: number) => {
              module.id = `${module.type}-${timestamp}-${moduleIndex}-${randomSuffix}`;
            });
          }
        });
      }

      return cloned;
    } catch (error) {
      throw new Error(
        `Failed to clone row: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private _copyModule(rowIndex: number, columnIndex: number, moduleIndex: number): void {
    const lang = this.hass?.locale?.language || 'en';

    // Validate indices
    if (rowIndex === undefined || columnIndex === undefined || moduleIndex === undefined) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    // Get the module
    const layout = this.config.layout;
    if (!layout || !layout.rows) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const row = layout.rows[rowIndex];
    if (!row || !row.columns) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const column = row.columns[columnIndex];
    if (!column || !column.modules) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const module = column.modules[moduleIndex];
    if (!module) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    try {
      ucExportImportService.copyModuleToLocalStorage(module);
      this._hasModuleClipboard = true;
      this._showToast(
        localize('editor.layout.module_copied', lang, 'Module copied to clipboard'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
    }
  }

  private _pasteModule(rowIndex: number, columnIndex: number, insertIndex?: number): void {
    try {
      const module = ucExportImportService.getModuleFromLocalStorage();
      if (!module) {
        this._showToast(
          localize(
            'editor.layout.no_module_to_paste',
            this.hass?.locale?.language || 'en',
            'No module to paste'
          ),
          'error'
        );
        return;
      }

      const layout = this._ensureLayout();
      const column = layout.rows[rowIndex]?.columns[columnIndex];
      if (!column) {
        this._showToast(
          localize(
            'editor.layout.paste_failed',
            this.hass?.locale?.language || 'en',
            'Failed to paste module'
          ),
          'error'
        );
        return;
      }

      // Save undo state
      this._saveStateToUndoStack();

      // Insert at specified index or at the end
      const newModules = [...column.modules];
      const targetIndex = insertIndex !== undefined ? insertIndex : newModules.length;
      newModules.splice(targetIndex, 0, module);

      const newLayout = {
        ...layout,
        rows: layout.rows.map((row, rIdx) =>
          rIdx === rowIndex
            ? {
                ...row,
                columns: row.columns.map((col, cIdx) =>
                  cIdx === columnIndex ? { ...col, modules: newModules } : col
                ),
              }
            : row
        ),
      };

      this._updateLayout(newLayout);

      // Clear clipboard after successful paste
      ucExportImportService.clearModuleClipboard();
      this._hasModuleClipboard = false;

      this._showToast(
        localize(
          'editor.layout.module_pasted',
          this.hass?.locale?.language || 'en',
          'Module pasted successfully'
        ),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize(
          'editor.layout.paste_failed',
          this.hass?.locale?.language || 'en',
          'Failed to paste module'
        ),
        'error'
      );
    }
  }

  /**
   * Copy a nested child module (module inside a nested layout module) to clipboard
   */
  private _copyNestedChildModule(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    childIndex: number
  ): void {
    const lang = this.hass?.locale?.language || 'en';

    const layout = this.config.layout;
    if (!layout || !layout.rows) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const row = layout.rows[rowIndex];
    if (!row || !row.columns) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const column = row.columns[columnIndex];
    if (!column || !column.modules) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const parentModule = column.modules[parentModuleIndex] as any;
    if (!parentModule || !parentModule.modules) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const nestedLayout = parentModule.modules[nestedLayoutIndex] as any;
    if (!nestedLayout || !nestedLayout.modules) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const childModule = nestedLayout.modules[childIndex];
    if (!childModule) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    try {
      ucExportImportService.copyModuleToLocalStorage(childModule);
      this._hasModuleClipboard = true;
      this._showToast(
        localize('editor.layout.module_copied', lang, 'Module copied to clipboard'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
    }
  }

  /**
   * Paste a module from clipboard into a layout module
   */
  private _pasteModuleToLayoutModule(
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number
  ): void {
    const lang = this.hass?.locale?.language || 'en';

    try {
      const module = ucExportImportService.getModuleFromLocalStorage();
      if (!module) {
        this._showToast(
          localize('editor.layout.no_module_to_paste', lang, 'No module to paste'),
          'error'
        );
        return;
      }

      const layout = this._ensureLayout();
      const row = layout.rows[rowIndex];
      if (!row || !row.columns) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      const column = row.columns[columnIndex];
      if (!column || !column.modules) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      const layoutModule = column.modules[moduleIndex] as any;
      if (!layoutModule) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      // Save undo state
      this._saveStateToUndoStack();

      // Add the module to the layout module's modules array
      const newLayout = {
        ...layout,
        rows: layout.rows.map((r, rIdx) =>
          rIdx === rowIndex
            ? {
                ...r,
                columns: r.columns.map((col, cIdx) =>
                  cIdx === columnIndex
                    ? {
                        ...col,
                        modules: col.modules.map((mod, mIdx) =>
                          mIdx === moduleIndex
                            ? {
                                ...mod,
                                modules: [...((mod as any).modules || []), module],
                              }
                            : mod
                        ),
                      }
                    : col
                ),
              }
            : r
        ),
      };

      this._updateLayout(newLayout);

      // Clear clipboard after successful paste
      ucExportImportService.clearModuleClipboard();
      this._hasModuleClipboard = false;

      this._showToast(
        localize('editor.layout.module_pasted', lang, 'Module pasted successfully'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
        'error'
      );
    }
  }

  /**
   * Paste a module from clipboard into a nested layout module
   */
  private _pasteModuleToNestedLayoutModule(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number
  ): void {
    const lang = this.hass?.locale?.language || 'en';

    try {
      const module = ucExportImportService.getModuleFromLocalStorage();
      if (!module) {
        this._showToast(
          localize('editor.layout.no_module_to_paste', lang, 'No module to paste'),
          'error'
        );
        return;
      }

      const layout = this._ensureLayout();
      const row = layout.rows[rowIndex];
      if (!row || !row.columns) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      const column = row.columns[columnIndex];
      if (!column || !column.modules) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      const parentModule = column.modules[parentModuleIndex] as any;
      if (!parentModule || !parentModule.modules) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      const nestedLayout = parentModule.modules[nestedLayoutIndex] as any;
      if (!nestedLayout) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      // Save undo state
      this._saveStateToUndoStack();

      // Add the module to the nested layout module's modules array
      const newLayout = {
        ...layout,
        rows: layout.rows.map((r, rIdx) =>
          rIdx === rowIndex
            ? {
                ...r,
                columns: r.columns.map((col, cIdx) =>
                  cIdx === columnIndex
                    ? {
                        ...col,
                        modules: col.modules.map((mod, mIdx) =>
                          mIdx === parentModuleIndex
                            ? {
                                ...mod,
                                modules: (mod as any).modules.map(
                                  (nestedMod: any, nestedIdx: number) =>
                                    nestedIdx === nestedLayoutIndex
                                      ? {
                                          ...nestedMod,
                                          modules: [...(nestedMod.modules || []), module],
                                        }
                                      : nestedMod
                                ),
                              }
                            : mod
                        ),
                      }
                    : col
                ),
              }
            : r
        ),
      };

      this._updateLayout(newLayout);

      // Clear clipboard after successful paste
      ucExportImportService.clearModuleClipboard();
      this._hasModuleClipboard = false;

      this._showToast(
        localize('editor.layout.module_pasted', lang, 'Module pasted successfully'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
        'error'
      );
    }
  }

  private _pasteLayoutChildModule(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    const lang = this.hass?.locale?.language || 'en';

    try {
      const module = ucExportImportService.getModuleFromLocalStorage();
      if (!module) {
        this._showToast(
          localize('editor.layout.no_module_to_paste', lang, 'No module to paste'),
          'error'
        );
        return;
      }

      const layout = this._ensureLayout();
      const newLayout = JSON.parse(JSON.stringify(layout));
      const parentModule = newLayout.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[
        parentModuleIndex
      ] as any;

      if (!parentModule?.modules?.[childIndex]) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      this._saveStateToUndoStack();
      parentModule.modules.splice(childIndex + 1, 0, module);
      this._updateLayout(newLayout);

      ucExportImportService.clearModuleClipboard();
      this._hasModuleClipboard = false;

      this._showToast(
        localize('editor.layout.module_pasted', lang, 'Module pasted successfully'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
        'error'
      );
    }
  }

  private _pasteNestedChildModule(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    childIndex: number
  ): void {
    const lang = this.hass?.locale?.language || 'en';

    try {
      const module = ucExportImportService.getModuleFromLocalStorage();
      if (!module) {
        this._showToast(
          localize('editor.layout.no_module_to_paste', lang, 'No module to paste'),
          'error'
        );
        return;
      }

      const layout = this._ensureLayout();
      const newLayout = JSON.parse(JSON.stringify(layout));
      const nestedLayout = newLayout.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[
        parentModuleIndex
      ]?.modules?.[nestedLayoutIndex] as any;

      if (!nestedLayout?.modules?.[childIndex]) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      this._saveStateToUndoStack();
      nestedLayout.modules.splice(childIndex + 1, 0, module);
      this._updateLayout(newLayout);

      ucExportImportService.clearModuleClipboard();
      this._hasModuleClipboard = false;

      this._showToast(
        localize('editor.layout.module_pasted', lang, 'Module pasted successfully'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
        'error'
      );
    }
  }

  private _pasteLevel4Child(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): void {
    const lang = this.hass?.locale?.language || 'en';

    try {
      const module = ucExportImportService.getModuleFromLocalStorage();
      if (!module) {
        this._showToast(
          localize('editor.layout.no_module_to_paste', lang, 'No module to paste'),
          'error'
        );
        return;
      }

      const layout = this._ensureLayout();
      const newLayout = JSON.parse(JSON.stringify(layout));
      const deepLayout = newLayout.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[
        parentModuleIndex
      ]?.modules?.[nestedLayoutIndex]?.modules?.[deepLayoutIndex] as any;

      if (!deepLayout?.modules?.[childIndex]) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      this._saveStateToUndoStack();
      deepLayout.modules.splice(childIndex + 1, 0, module);
      this._updateLayout(newLayout);

      ucExportImportService.clearModuleClipboard();
      this._hasModuleClipboard = false;

      this._showToast(
        localize('editor.layout.module_pasted', lang, 'Module pasted successfully'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
        'error'
      );
    }
  }

  private _pasteTabsSectionChild(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    childIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    const lang = this.hass?.locale?.language || 'en';

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      childIndex === undefined
    ) {
      this._showToast(
        localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
        'error'
      );
      return;
    }

    try {
      const module = ucExportImportService.getModuleFromLocalStorage();
      if (!module) {
        this._showToast(
          localize('editor.layout.no_module_to_paste', lang, 'No module to paste'),
          'error'
        );
        return;
      }

      const layout = this._ensureLayout();
      const newLayout = JSON.parse(JSON.stringify(layout));

      let tabsModule: any;
      if (isNested && parentLayoutChildIndex !== undefined) {
        const parentLayout = newLayout.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[
          moduleIndex
        ] as any;
        tabsModule = parentLayout?.modules?.[parentLayoutChildIndex];
      } else {
        tabsModule = newLayout.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[moduleIndex];
      }

      if (!tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex]) {
        this._showToast(
          localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
          'error'
        );
        return;
      }

      this._saveStateToUndoStack();
      tabsModule.sections[sectionIndex].modules.splice(childIndex + 1, 0, module);
      this._updateLayout(newLayout);

      ucExportImportService.clearModuleClipboard();
      this._hasModuleClipboard = false;

      this._showToast(
        localize('editor.layout.module_pasted', lang, 'Module pasted successfully'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.paste_failed', lang, 'Failed to paste module'),
        'error'
      );
    }
  }

  private _copyColumn(rowIndex: number, columnIndex: number): void {
    const lang = this.hass?.locale?.language || 'en';

    if (rowIndex === undefined || columnIndex === undefined) {
      this._showToast(
        localize('editor.layout.column_copy_failed', lang, 'Failed to copy column'),
        'error'
      );
      return;
    }

    const layout = this.config.layout;
    if (!layout || !layout.rows) {
      this._showToast(
        localize('editor.layout.column_copy_failed', lang, 'Failed to copy column'),
        'error'
      );
      return;
    }

    const row = layout.rows[rowIndex];
    if (!row || !row.columns) {
      this._showToast(
        localize('editor.layout.column_copy_failed', lang, 'Failed to copy column'),
        'error'
      );
      return;
    }

    const column = row.columns[columnIndex];
    if (!column) {
      this._showToast(
        localize('editor.layout.column_copy_failed', lang, 'Failed to copy column'),
        'error'
      );
      return;
    }

    try {
      ucExportImportService.copyColumnToLocalStorage(column);
      this._hasColumnClipboard = true;
      this.requestUpdate();
      this._showToast(
        localize('editor.layout.column_copied', lang, 'Column copied to clipboard'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.column_copy_failed', lang, 'Failed to copy column'),
        'error'
      );
    }
  }

  private _pasteColumn(rowIndex: number): void {
    const lang = this.hass?.locale?.language || 'en';

    try {
      const column = ucExportImportService.getColumnFromLocalStorage();
      if (!column) {
        this._showToast(
          localize('editor.layout.no_column_to_paste', lang, 'No column to paste'),
          'error'
        );
        return;
      }

      const layout = this._ensureLayout();
      const row = layout.rows[rowIndex];
      if (!row) {
        this._showToast(
          localize('editor.layout.column_paste_failed', lang, 'Failed to paste column'),
          'error'
        );
        return;
      }

      // Enforce maximum 6 columns
      if (row.columns.length >= 6) {
        this._showToast(
          localize('editor.layout.max_columns_reached', lang, 'Maximum 6 columns allowed'),
          'error'
        );
        return;
      }

      // Save undo state
      this._saveStateToUndoStack();

      // Add column at the end
      const newColumns = [...row.columns, column];
      const newColumnCount = newColumns.length;

      // Get the first (default) layout for the new column count
      const defaultLayout = this._getLayoutsForColumnCount(newColumnCount)[0];
      const newColumnLayout = defaultLayout ? defaultLayout.id : `repeat(${newColumnCount}, 1fr)`;

      const newLayout = {
        ...layout,
        rows: layout.rows.map((r, rIdx) =>
          rIdx === rowIndex
            ? {
                ...r,
                columns: newColumns,
                column_layout: newColumnLayout as CardRow['column_layout'],
              }
            : r
        ),
      };

      this._updateLayout(newLayout);

      // Clear clipboard after successful paste
      ucExportImportService.clearColumnClipboard();
      this._hasColumnClipboard = false;

      this._showToast(
        localize('editor.layout.column_pasted', lang, 'Column pasted successfully'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.column_paste_failed', lang, 'Failed to paste column'),
        'error'
      );
    }
  }

  /**
   * Start dragging to resize the fullscreen card preview (bottom edge / corner).
   */
  private _onPreviewResizeStart = (e: MouseEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    this._previewResizeStartY = e.clientY;
    this._previewResizeStartHeight = this._previewHeightPx;
    const minH = 120;
    const maxH = Math.min(600, typeof window !== 'undefined' ? window.innerHeight * 0.8 : 600);

    const onMove = (ev: MouseEvent): void => {
      const deltaY = ev.clientY - this._previewResizeStartY;
      let h = this._previewResizeStartHeight + deltaY;
      h = Math.max(minH, Math.min(maxH, h));
      this._previewHeightPx = h;
      this.requestUpdate();
    };

    const onUp = (): void => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      document.body.style.removeProperty('user-select');
      document.body.style.removeProperty('cursor');
    };

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'ns-resize';
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  };

  /**
   * Check if there's Ultra Card export data available in clipboard
   */
  private _checkCardClipboard(): void {
    const hasExport = ucExportImportService.hasExportInClipboard();
    if (this._hasCardClipboard !== hasExport) {
      this._hasCardClipboard = hasExport;
      this.requestUpdate();
    }
  }

  /**
   * Export entire card configuration to clipboard
   */
  private async _exportCard(): Promise<void> {
    const lang = this.hass?.locale?.language || 'en';

    try {
      this._showToast(localize('editor.layout.card_exporting', lang, 'Exporting card...'), 'info');
      await ucExportImportService.exportCardToClipboard(
        this.config,
        this.config.card_name || 'Ultra Card'
      );
      this._showToast(
        localize('editor.layout.card_exported', lang, 'Card exported to clipboard'),
        'success'
      );

      // Update clipboard state to light up import button
      this._hasCardClipboard = true;
    } catch (error) {
      if (error instanceof Error && error.message === 'Export cancelled by user') {
        // User cancelled, don't show error
        return;
      }
      if (error instanceof Error && error.message.startsWith('CLIPBOARD_UNAVAILABLE:')) {
        this._showShortcodeDialog(error.message.slice('CLIPBOARD_UNAVAILABLE:'.length));
        return;
      }
      this._showToast(
        localize('editor.layout.card_export_failed', lang, 'Failed to export card'),
        'error'
      );
    }
  }

  /**
   * Show shortcode in a modal when clipboard write fails (e.g. Android WebView).
   * User can long-press to copy or use the Copy button (desktop).
   */
  private _showShortcodeDialog(shortcodeText: string): void {
    this._shortcodeDialogText = shortcodeText;
  }

  private _closeShortcodeDialog(): void {
    this._shortcodeDialogText = '';
  }

  private async _copyShortcodeFromDialog(): Promise<void> {
    if (!this._shortcodeDialogText) return;

    // Try modern Clipboard API first.
    try {
      await navigator.clipboard.writeText(this._shortcodeDialogText);
      this._showToast('Copied to clipboard', 'success');
      this._closeShortcodeDialog();
      return;
    } catch {
      // Clipboard API unavailable or denied — try selecting and copying the textarea.
    }

    // execCommand fallback: select all text in the visible dialog textarea so the
    // user's OS clipboard receives it via the document.execCommand('copy') path.
    const textarea = this.shadowRoot?.querySelector(
      '.shortcode-dialog-textarea'
    ) as HTMLTextAreaElement | null;
    if (textarea) {
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      try {
        const ok = document.execCommand('copy');
        if (ok) {
          this._showToast('Copied to clipboard', 'success');
          this._closeShortcodeDialog();
          return;
        }
      } catch {
        // execCommand also failed — fall through to manual-copy hint.
      }
    }

    this._showToast('Copy failed — tap the text above, select all and copy manually', 'error');
  }

  /**
   * Import card configuration from clipboard
   */
  private async _importCard(): Promise<void> {
    const lang = this.hass?.locale?.language || 'en';

    try {
      const importData = await ucExportImportService.importFromClipboard();

      if (!importData) {
        this._showToast(
          localize(
            'editor.layout.no_card_to_import',
            lang,
            'No valid card data found in clipboard'
          ),
          'error'
        );
        return;
      }

      // Handle full card import
      if (importData.type === 'ultra-card-full') {
        // Confirm before replacing entire card config
        if (!(await this._confirmReplace('card'))) {
          return;
        }

        const cardConfig = importData.data as UltraCardConfig;

        // Preserve the card type
        cardConfig.type = 'custom:ultra-card';
        cardConfig._contentOrigin = 'imported';

        // Handle variables - always import as card-specific (local)
        if (ucExportImportService.hasCustomVariables(importData)) {
          const currentCardVars = this.config._customVariables || [];
          const varResult = ucExportImportService.importVariablesAsCardSpecific(
            importData,
            currentCardVars
          );

          // Set imported variables as card-specific in the config
          if (varResult.cardVarsToAdd.length > 0) {
            cardConfig._customVariables = varResult.cardVarsToAdd;

            // Show summary toast
            const { summary } = varResult;
            let message = `Imported ${summary.added} variable(s) as card-specific`;
            if (summary.renamed.length > 0) {
              const renames = summary.renamed.map(r => `${r.from}→${r.to}`).join(', ');
              message += ` (renamed: ${renames})`;
            }
            if (summary.skipped.length > 0) {
              message += ` (${summary.skipped.length} already existed)`;
            }
            this._showToast(message, 'info');
          }
        } else {
          // No variables in import - clear any existing card-specific vars
          delete cardConfig._customVariables;
        }

        // Fire config-changed event with the new full config
        this._emitConfigNow(cardConfig, true);

        this._showToast(
          localize(
            'editor.layout.card_imported',
            lang,
            `Card "${importData.metadata?.name || 'Imported Card'}" imported successfully!`
          ),
          'success'
        );

        // Clear clipboard tracking after successful import
        ucExportImportService.clearExportClipboard();
        this._hasCardClipboard = false;

        // Check for missing variables in the imported card
        const missingVars = findMissingVariables(cardConfig);
        if (missingVars.length > 0) {
          this._missingVariables = missingVars;
          this._showVariableMappingDialog = true;
        }
      } else if (importData.type === 'ultra-card-layout') {
        // Handle layout import - replace layout
        if (!(await this._confirmReplace('layout'))) {
          return;
        }

        const newLayout = importData.data as { rows: CardRow[] };
        this._updateConfig({
          layout: newLayout,
          _contentOrigin: 'imported',
        });
        this._showToast(
          `Layout "${importData.metadata?.name || 'Imported Layout'}" imported successfully!`,
          'success'
        );

        // Clear clipboard tracking after successful import
        ucExportImportService.clearExportClipboard();
        this._hasCardClipboard = false;

        // Check for missing variables in the imported layout
        const missingVars = findMissingVariables(newLayout);
        if (missingVars.length > 0) {
          this._missingVariables = missingVars;
          this._showVariableMappingDialog = true;
        }
      } else if (importData.type === 'ultra-card-row') {
        // Handle row import - add as new row
        const rowData = importData.data as CardRow;
        const entityReferences = entityDetector.scanRow(rowData);

        if (entityReferences.length > 0) {
          this._showRowImportMappingDialog(
            rowData,
            entityReferences,
            importData.metadata?.name || 'Imported Row'
          );
        } else {
          this._addImportedRow(rowData, importData.metadata?.name || 'Imported Row');
        }

        // Clear clipboard tracking after successful import
        ucExportImportService.clearExportClipboard();
        this._hasCardClipboard = false;
      } else if (importData.type === 'ultra-card-module') {
        // Handle module import - show message that modules should be imported via column
        this._showToast(
          'Module exports should be imported using the Paste button on a column.',
          'info'
        );
      } else {
        this._showToast(
          'Unsupported import type. Please use Export Card to export full configurations.',
          'error'
        );
      }
    } catch (error) {
      this._showToast(
        localize('editor.layout.card_import_failed', lang, 'Failed to import card'),
        'error'
      );
    }
  }

  private _showToast(message: string, type: 'success' | 'error' | 'info' = 'info'): void {
    ucToastService.show(message, type);
  }

  private _countExternalCardModules(): number {
    const layout = this._ensureLayout();
    let count = 0;

    layout.rows.forEach(row => {
      row.columns.forEach(column => {
        column.modules?.forEach(module => {
          if (module.type === 'external_card') {
            // Don't count native HA cards (hui-* prefix) toward the limit
            const cardType = (module as any).card_type || '';
            if (!cardType.startsWith('hui-')) {
              count++;
            }
          }
        });
      });
    });

    return count;
  }

  /**
   * Count all external card modules across ALL Ultra Card instances in ALL dashboards
   * This provides a global count for Pro feature limiting
   */
  private async _countAllExternalCardModulesGlobally(): Promise<number> {
    try {
      // Scan ALL dashboards for all Ultra Card instances
      const snapshot = await ucDashboardScannerService.scanAllDashboards();

      let totalExternalCards = 0;

      // Count external_card modules in each Ultra Card instance
      // Exclude native HA cards (hui-* prefix) from the count
      snapshot.cards.forEach(dashboardCard => {
        const config = dashboardCard.config;

        if (config.layout && config.layout.rows) {
          config.layout.rows.forEach(row => {
            row.columns?.forEach(column => {
              column.modules?.forEach(module => {
                if (module.type === 'external_card') {
                  // Don't count native HA cards (hui-* prefix) toward the limit
                  const cardType = (module as any).card_type || '';
                  if (!cardType.startsWith('hui-')) {
                    totalExternalCards++;
                  }
                }
              });
            });
          });
        }
      });

      // Debug logging - uncomment to see global external card count
      // console.log(`[UC] Global external card count across ALL dashboards: ${totalExternalCards}`);
      return totalExternalCards;
    } catch (error) {
      // Fallback to local count if global scan fails
      return this._countExternalCardModules();
    }
  }

  /**
   * Refresh the global external card count
   * This is called when the 3rd party tab is rendered
   */
  private async _refreshGlobalExternalCardCount(): Promise<void> {
    // Only refresh if the count is not already being calculated
    if (!this._isRefreshingGlobalCount) {
      this._isRefreshingGlobalCount = true;
      try {
        const count = await this._countAllExternalCardModulesGlobally();
        this._globalExternalCardCount = count;
      } finally {
        this._isRefreshingGlobalCount = false;
      }
    }
  }

  /**
   * Handle refresh button click in Cards tab
   */
  private async _handleRefreshCardsTab(): Promise<void> {
    await this._refreshGlobalExternalCardCount();
    this.requestUpdate();
  }

  /**
   * Add a native HA card from the Cards tab
   * Creates a native_card module (not external_card)
   */
  private async _addNativeCard(cardType: string): Promise<void> {
    const nested = this._hasNestedAddTarget();
    if (!nested && (this._selectedRowIndex === -1 || this._selectedColumnIndex === -1)) {
      return;
    }

    let newModule: any;

    // Handle Custom YAML Card specially - create an external_card module for YAML-based configuration
    if (cardType === CUSTOM_YAML_CARD_TYPE) {
      newModule = {
        id: `external-card-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type: 'external_card' as const,
        name: 'Custom YAML Card',
        card_type: '', // Will be set when user pastes YAML with type field
        card_config: {},
        display_conditions: [],
      };
    } else {
      // Get card info for regular native cards
      const cardInfo = ucNativeCardsService.getNativeCardInfo(cardType);
      const cardName = cardInfo?.name || cardType;

      // Discovery reads HA's card translations, which ship with the cards but are
      // not the cards themselves, so confirm the element really registers rather
      // than adding a module that can only ever render "Card not found".
      const available = await ucNativeCardsService.ensureCardElementLoaded(cardType);
      if (!available) {
        this._showToast(`"${cardName}" is not available in this Home Assistant version.`, 'error');
        return;
      }

      // Start from the card's own stub config (like HA's card picker does) so the
      // card is immediately renderable - several HA cards and their editors throw
      // when their entity is missing.
      const cardConfig = await ucNativeCardsService.getStubConfig(cardType, this.hass);

      // Create native card module
      newModule = {
        id: `native-card-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        type: 'native_card' as const,
        name: cardName,
        card_type: cardType, // Store full element name (hui-entities-card)
        card_config: cardConfig, // Stub config, keyed by YAML type (entities)
        display_conditions: [],
      };
    }

    if (nested) {
      this._addPrebuiltModule(newModule);
      this._showModuleSelector = false;
      return;
    }

    const layout = this._ensureLayout();
    const column = layout.rows[this._selectedRowIndex]?.columns[this._selectedColumnIndex];
    if (!column) return;

    // Add to column
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === this._selectedRowIndex) {
          return {
            ...r,
            columns: r.columns.map((c, cIndex) => {
              if (cIndex === this._selectedColumnIndex) {
                return {
                  ...c,
                  modules: [...(c.modules || []), newModule as any],
                };
              }
              return c;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
    this._showModuleSelector = false;

    // Open module settings immediately
    const moduleIndex = (column.modules || []).length;
    this._selectedModule = {
      rowIndex: this._selectedRowIndex,
      columnIndex: this._selectedColumnIndex,
      moduleIndex: moduleIndex,
    };
    this._showModuleSettings = true;
    this._activeModuleTab = 'general';
  }

  /**
   * Open Ultra Card Pro purchase page
   */
  private _openProPage(): void {
    window.open('https://ultracard.io/product/ultra-card-pro/', '_blank');
  }
  private _isRefreshingGlobalCount = false;

  private _duplicateModule(rowIndex: number, columnIndex: number, moduleIndex: number): void {
    const layout = this._ensureLayout();
    const row = layout.rows[rowIndex];
    if (!row || !row.columns[columnIndex]) return;

    const column = row.columns[columnIndex];
    if (!column.modules || !column.modules[moduleIndex]) return;

    const moduleToCopy = column.modules[moduleIndex];

    // Deep clone the module
    const duplicatedModule: CardModule = JSON.parse(JSON.stringify(moduleToCopy));

    // Generate new IDs for the duplicated module and all nested content
    this._regenerateModuleIds(duplicatedModule);

    // Create new layout with duplicated module
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === rowIndex) {
          return {
            ...r,
            columns: r.columns.map((col, cIndex) => {
              if (cIndex === columnIndex) {
                const newModules = [...col.modules];
                newModules.splice(moduleIndex + 1, 0, duplicatedModule);
                return {
                  ...col,
                  modules: newModules,
                };
              }
              return col;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
  }

  private _deleteModule(rowIndex: number, columnIndex: number, moduleIndex: number): void {
    this._runDeleteWithUndo(
      () => this._deleteModuleNow(rowIndex, columnIndex, moduleIndex),
      'module_deleted',
      'Module deleted'
    );
  }

  private _deleteModuleNow(rowIndex: number, columnIndex: number, moduleIndex: number): void {
    const layout = this._ensureLayout();
    const row = layout.rows[rowIndex];
    if (!row || !row.columns[columnIndex]) return;

    const column = row.columns[columnIndex];
    if (!column.modules || !column.modules[moduleIndex]) return;

    // Cleanup external card cache if this is an external card
    const moduleToDelete = column.modules[moduleIndex];
    const isExternalCard = moduleToDelete && moduleToDelete.type === 'external_card';

    if (isExternalCard) {
      import('../../modules/external-card-module').then(({ cleanupExternalCardCache }) => {
        cleanupExternalCardCache(moduleToDelete.id);
      });
    }

    // Create new layout without the deleted module
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === rowIndex) {
          return {
            ...r,
            columns: r.columns.map((col, cIndex) => {
              if (cIndex === columnIndex) {
                return {
                  ...col,
                  modules: col.modules.filter((_, mIndex) => mIndex !== moduleIndex),
                };
              }
              return col;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);

    // Refresh global count if an external card was deleted
    if (isExternalCard) {
      this._refreshGlobalExternalCardCount();
    }
  }

  private _openModuleSettings(rowIndex: number, columnIndex: number, moduleIndex: number): void {
    const module = this.config.layout?.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex];

    const applyState = (): void => {
      this._selectedModule = { rowIndex, columnIndex, moduleIndex };
      this._showModuleSettings = true;
      this.dispatchEvent(
        new CustomEvent('module-settings-open', { bubbles: true, composed: true })
      );
      if (module?.type === 'external_card') {
        const externalModule = module as any;
        if (externalModule.card_type) {
          const editorType = `${externalModule.card_type}-editor`;
          const editorElement = customElements.get(editorType);
          const hasEditor =
            editorElement !== undefined && !(editorElement.prototype instanceof HTMLUnknownElement);
          this._activeModuleTab = hasEditor ? 'general' : 'yaml';
        } else {
          this._activeModuleTab = 'general';
        }
      } else {
        this._activeModuleTab = 'general';
      }
    };

    if (module?.type) {
      getModuleRegistry()
        .ensureModuleLoaded(module.type)
        .then(() => {
          applyState();
          this.requestUpdate();
        });
    } else {
      applyState();
    }
  }

  private _updateModule(updates: Partial<CardModule>): void {
    if (!this._selectedModule) {
      return;
    }

    // Capture scroll position before update (for mobile scroll preservation)
    const popupBody = this.shadowRoot?.querySelector('.popup-body') as HTMLElement;
    const selectorBody = this.shadowRoot?.querySelector('.selector-body') as HTMLElement;
    const panelBody = this.shadowRoot?.querySelector(
      '.module-settings-panel .module-tab-content'
    ) as HTMLElement;
    const scrollContainer = popupBody || selectorBody || panelBody;
    if (scrollContainer) {
      this._savedScrollPosition = scrollContainer.scrollTop;
      this._shouldRestoreScroll = true;
    }

    const layout = this._ensureLayout();
    const { rowIndex, columnIndex, moduleIndex } = this._selectedModule;

    // Create a new layout with the updated module
    const newLayout = {
      rows: layout.rows.map((row, rIndex) => {
        if (rIndex === rowIndex) {
          return {
            ...row,
            columns: row.columns.map((col, cIndex) => {
              if (cIndex === columnIndex) {
                return {
                  ...col,
                  modules: col.modules.map((module, mIndex) => {
                    if (mIndex === moduleIndex) {
                      // Create updated module by copying original and applying updates
                      const updatedModule = { ...module };

                      // Apply updates, but DELETE properties that are set to undefined (for reset functionality)
                      for (const [key, value] of Object.entries(updates)) {
                        if (value === undefined) {
                          delete (updatedModule as any)[key];
                        } else {
                          (updatedModule as any)[key] = value;
                        }
                      }

                      return updatedModule as CardModule;
                    }
                    return module;
                  }),
                };
              }
              return col;
            }),
          };
        }
        return row;
      }),
    };

    // Dispatch live preview for navigation modules (after newLayout is fully constructed)
    const updatedModule = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex];
    if (updatedModule && (updatedModule as any).type === 'navigation') {
      window.dispatchEvent(
        new CustomEvent('uc-navigation-preview-update', {
          detail: {
            moduleId: (updatedModule as any).id,
            module: updatedModule,
            config: { ...this.config, layout: newLayout },
          },
        })
      );
    }

    this._updateLayout(newLayout);
  }

  private _updateLayoutChildModule(updates: Partial<CardModule>): void {
    if (!this._selectedLayoutChild) {
      return;
    }

    // Capture scroll position before update (for mobile scroll preservation)
    const popupBody = this.shadowRoot?.querySelector('.popup-body') as HTMLElement;
    const selectorBody = this.shadowRoot?.querySelector('.selector-body') as HTMLElement;
    const scrollContainer = popupBody || selectorBody;
    if (scrollContainer) {
      this._savedScrollPosition = scrollContainer.scrollTop;
      this._shouldRestoreScroll = true;
    }

    const { parentRowIndex, parentColumnIndex, parentModuleIndex, childIndex } =
      this._selectedLayoutChild;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const targetRow = newLayout.rows[parentRowIndex];
    if (!targetRow || !targetRow.columns[parentColumnIndex]) return;

    const targetColumn = targetRow.columns[parentColumnIndex];
    if (!targetColumn.modules || !targetColumn.modules[parentModuleIndex]) return;

    const layoutModule = targetColumn.modules[parentModuleIndex] as any;

    // Check if we're updating a deeply nested child module (4th level: module inside layout inside layout inside layout)
    let updatedModule: any;

    if (this._selectedNestedNestedChildIndex >= 0 && this._selectedNestedChildIndex >= 0) {
      // We're updating a deeply nested child module (4th level)
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return;

      const nestedLayoutModule = layoutModule.modules[childIndex] as any;
      if (
        !nestedLayoutModule.modules ||
        !nestedLayoutModule.modules[this._selectedNestedChildIndex]
      )
        return;

      const deepNestedLayoutModule = nestedLayoutModule.modules[
        this._selectedNestedChildIndex
      ] as any;
      if (
        !deepNestedLayoutModule.modules ||
        !deepNestedLayoutModule.modules[this._selectedNestedNestedChildIndex]
      )
        return;

      const originalChildModule =
        deepNestedLayoutModule.modules[this._selectedNestedNestedChildIndex];

      // Create updated module by copying original and applying updates
      updatedModule = { ...originalChildModule };

      // Special handling: deep-merge nested design object so partial updates don't wipe other fields
      if (updates.hasOwnProperty('design')) {
        const incomingDesign = (updates as any).design || {};
        const existingDesign = (updatedModule.design || {}) as Record<string, any>;
        const mergedDesign: Record<string, any> = { ...existingDesign };
        for (const [dKey, dVal] of Object.entries(incomingDesign)) {
          if (dVal === undefined) {
            delete mergedDesign[dKey];
          } else {
            mergedDesign[dKey] = dVal;
          }
        }
        if (Object.keys(mergedDesign).length === 0) {
          delete updatedModule.design;
        } else {
          updatedModule.design = mergedDesign;
        }
      }

      // Apply remaining updates at top-level, but DELETE properties that are set to undefined (for reset)
      for (const [key, value] of Object.entries(updates)) {
        if (key === 'design') continue;
        if (value === undefined) {
          delete updatedModule[key];
        } else {
          updatedModule[key] = value;
        }
      }

      // Clean up top-level padding/margin objects
      if (updatedModule.padding && typeof updatedModule.padding === 'object') {
        delete updatedModule.padding;
      }
      if (updatedModule.margin && typeof updatedModule.margin === 'object') {
        delete updatedModule.margin;
      }

      // Update the deeply nested child module
      deepNestedLayoutModule.modules[this._selectedNestedNestedChildIndex] = updatedModule;
    } else if (this._selectedNestedChildIndex >= 0) {
      // We're updating a nested child module (3rd level)
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return;

      const nestedLayoutModule = layoutModule.modules[childIndex] as any;
      if (
        !nestedLayoutModule.modules ||
        !nestedLayoutModule.modules[this._selectedNestedChildIndex]
      )
        return;

      const originalChildModule = nestedLayoutModule.modules[this._selectedNestedChildIndex];

      // Create updated module by copying original and applying updates
      updatedModule = { ...originalChildModule };

      // Special handling: deep-merge nested design object so partial updates don't wipe other fields
      if (updates.hasOwnProperty('design')) {
        const incomingDesign = (updates as any).design || {};
        const existingDesign = (updatedModule.design || {}) as Record<string, any>;
        const mergedDesign: Record<string, any> = { ...existingDesign };
        for (const [dKey, dVal] of Object.entries(incomingDesign)) {
          if (dVal === undefined) {
            delete mergedDesign[dKey];
          } else {
            mergedDesign[dKey] = dVal;
          }
        }
        // If design object is empty after deletions, remove it entirely
        if (Object.keys(mergedDesign).length === 0) {
          delete updatedModule.design;
        } else {
          updatedModule.design = mergedDesign;
        }
      }

      // Apply remaining updates at top-level, but DELETE properties that are set to undefined (for reset)
      // IMPORTANT: For nested modules, also clean up top-level padding/margin objects to prevent fallback
      for (const [key, value] of Object.entries(updates)) {
        if (key === 'design') continue;
        if (value === undefined) {
          delete updatedModule[key];
        } else {
          updatedModule[key] = value;
        }
      }

      // For nested modules, clean up top-level padding/margin objects to prevent reading from them
      if (
        this._selectedNestedChildIndex >= 0 ||
        (!this._selectedModule && !!this._selectedLayoutChild)
      ) {
        // This is a nested module edit - remove top-level padding/margin objects
        // They should only exist in design object
        if (updatedModule.padding && typeof updatedModule.padding === 'object') {
          delete updatedModule.padding;
        }
        if (updatedModule.margin && typeof updatedModule.margin === 'object') {
          delete updatedModule.margin;
        }
      }

      // Update the nested child module in the nested layout
      nestedLayoutModule.modules[this._selectedNestedChildIndex] = updatedModule;
    } else {
      // Regular layout child module update
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return;

      const originalChildModule = layoutModule.modules[childIndex];

      // Create updated module by copying original and applying updates
      updatedModule = { ...originalChildModule };

      // Special handling: deep-merge nested design object so partial updates don't wipe other fields
      if (updates.hasOwnProperty('design')) {
        const incomingDesign = (updates as any).design || {};
        const existingDesign = (updatedModule.design || {}) as Record<string, any>;
        const mergedDesign: Record<string, any> = { ...existingDesign };
        for (const [dKey, dVal] of Object.entries(incomingDesign)) {
          if (dVal === undefined) {
            delete mergedDesign[dKey];
          } else {
            mergedDesign[dKey] = dVal;
          }
        }
        // If design object is empty after deletions, remove it entirely
        if (Object.keys(mergedDesign).length === 0) {
          delete updatedModule.design;
        } else {
          updatedModule.design = mergedDesign;
        }
      }

      // Apply remaining updates at top-level, but DELETE properties that are set to undefined (for reset)
      // IMPORTANT: For nested modules, also clean up top-level padding/margin objects to prevent fallback
      for (const [key, value] of Object.entries(updates)) {
        if (key === 'design') continue;
        if (value === undefined) {
          delete updatedModule[key];
        } else {
          updatedModule[key] = value;
        }
      }

      // For nested modules, clean up top-level padding/margin objects to prevent reading from them
      if (
        this._selectedNestedChildIndex >= 0 ||
        (!this._selectedModule && !!this._selectedLayoutChild)
      ) {
        // This is a nested module edit - remove top-level padding/margin objects
        // They should only exist in design object
        if (updatedModule.padding && typeof updatedModule.padding === 'object') {
          delete updatedModule.padding;
        }
        if (updatedModule.margin && typeof updatedModule.margin === 'object') {
          delete updatedModule.margin;
        }
      }

      // Update the child module in the layout
      layoutModule.modules[childIndex] = updatedModule;
    }

    this._updateLayout(newLayout);
  }

  /**
   * Helper method to get the correct module for design updates.
   * Handles both regular module edits and nested layout child module edits.
   */
  private _getModuleForDesignUpdate(): any | null {
    if (this._selectedModule) {
      // Regular module edit
      const layout = this._ensureLayout();
      const { rowIndex, columnIndex, moduleIndex } = this._selectedModule;
      return layout.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex] || null;
    } else if (this._selectedLayoutChild) {
      // Layout child module edit (could be nested)
      const layout = this._ensureLayout();
      const { parentRowIndex, parentColumnIndex, parentModuleIndex, childIndex } =
        this._selectedLayoutChild;

      const layoutModule = layout.rows[parentRowIndex]?.columns[parentColumnIndex]?.modules[
        parentModuleIndex
      ] as any;

      if (!layoutModule?.modules?.[childIndex]) return null;

      // Check if this is a deeply nested child module (4th level)
      if (this._selectedNestedNestedChildIndex >= 0 && this._selectedNestedChildIndex >= 0) {
        const nestedLayoutModule = layoutModule.modules[childIndex] as any;
        if (!nestedLayoutModule?.modules?.[this._selectedNestedChildIndex]) return null;
        const deepNestedLayoutModule = nestedLayoutModule.modules[
          this._selectedNestedChildIndex
        ] as any;
        if (!deepNestedLayoutModule?.modules?.[this._selectedNestedNestedChildIndex]) return null;
        return deepNestedLayoutModule.modules[this._selectedNestedNestedChildIndex];
      } else if (this._selectedNestedChildIndex >= 0) {
        // 3rd level: Nested child module (module inside a nested layout)
        const nestedLayoutModule = layoutModule.modules[childIndex] as any;
        if (!nestedLayoutModule?.modules?.[this._selectedNestedChildIndex]) return null;
        return nestedLayoutModule.modules[this._selectedNestedChildIndex];
      } else {
        // 2nd level: Regular layout child module
        return layoutModule.modules[childIndex];
      }
    }

    return null;
  }

  private _updateModuleDesign(updates: Partial<DesignProperties>): void {
    // Support both direct module edits and child-module edits inside layout containers
    const isChildEdit = !this._selectedModule && !!this._selectedLayoutChild;
    if (!this._selectedModule && !this._selectedLayoutChild) {
      return;
    }

    // Helper function to normalize empty strings to undefined for proper deletion
    const normalizeValue = (value: any): any => {
      if (value === '' || value === null || (typeof value === 'string' && value.trim() === '')) {
        return undefined;
      }
      return value;
    };

    const moduleUpdates: any = {};

    // RESPONSIVE DESIGN: Handle when updates.design contains responsive device overrides
    // This is sent from GlobalDesignTab when responsive mode is enabled
    if ((updates as any).hasOwnProperty('design') && (updates as any).design) {
      const incomingDesign = (updates as any).design;
      const currentModule = this._getModuleForDesignUpdate();
      const existingDesign = (currentModule?.design || {}) as Record<string, any>;

      // Check if incoming design has responsive device keys (mobile, tablet, laptop, desktop, base)
      const responsiveKeys = ['base', 'desktop', 'laptop', 'tablet', 'mobile'];
      const hasResponsiveStructure = responsiveKeys.some(key => incomingDesign.hasOwnProperty(key));

      if (hasResponsiveStructure) {
        // Deep merge responsive design structure
        const mergedDesign: Record<string, any> = { ...existingDesign };

        for (const [dKey, dVal] of Object.entries(incomingDesign)) {
          if (dVal === undefined) {
            delete mergedDesign[dKey];
          } else if (responsiveKeys.includes(dKey) && typeof dVal === 'object' && dVal !== null) {
            // For device-specific objects, deep merge them
            mergedDesign[dKey] = {
              ...(mergedDesign[dKey] || {}),
              ...dVal,
            };
            // Clean up undefined values within device-specific object
            for (const [propKey, propVal] of Object.entries(mergedDesign[dKey])) {
              if (propVal === undefined) {
                delete mergedDesign[dKey][propKey];
              }
            }
            // Remove device key if it's empty after cleanup
            if (Object.keys(mergedDesign[dKey]).length === 0) {
              delete mergedDesign[dKey];
            }
          } else {
            // Regular property merge
            mergedDesign[dKey] = dVal;
          }
        }

        moduleUpdates.design = mergedDesign;

        // For responsive updates, also ensure base/desktop properties are mirrored to top-level
        // for backward compatibility with modules that read from top-level properties
        const baseDesign = mergedDesign.base || mergedDesign.desktop || {};
        for (const [key, value] of Object.entries(baseDesign)) {
          if (
            value !== undefined &&
            !['base', 'desktop', 'laptop', 'tablet', 'mobile'].includes(key)
          ) {
            moduleUpdates[key] = value;
          }
        }
      } else {
        // Regular design object merge (no responsive structure)
        const mergedDesign: Record<string, any> = { ...existingDesign };
        for (const [dKey, dVal] of Object.entries(incomingDesign)) {
          if (dVal === undefined) {
            delete mergedDesign[dKey];
          } else {
            mergedDesign[dKey] = dVal;
          }
        }
        moduleUpdates.design = Object.keys(mergedDesign).length > 0 ? mergedDesign : undefined;
      }

      // Apply the module updates and return early
      if (isChildEdit) {
        this._updateLayoutChildModule(moduleUpdates);
      } else {
        this._updateModule(moduleUpdates);
      }
      return;
    }

    // Convert design properties back to module properties (including undefined for reset)
    if (updates.hasOwnProperty('color')) moduleUpdates.color = updates.color;
    if (updates.hasOwnProperty('text_align')) {
      // Get the actual module to check its type
      const actualModule = this._getModuleForDesignUpdate();

      // For modules that use design object for text_align (like text modules), update the design object
      if (actualModule && actualModule.type === 'text') {
        if (!moduleUpdates.design) moduleUpdates.design = { ...(actualModule.design || {}) };
        moduleUpdates.design.text_align = updates.text_align;
      } else {
        moduleUpdates.text_align = updates.text_align;
      }
    }
    if (updates.hasOwnProperty('font_size')) {
      // For text modules, store font_size in design for consistency with module rendering,
      // and mirror a numeric top-level value for compatibility where needed.
      const actualModule = this._getModuleForDesignUpdate();

      if (actualModule && actualModule.type === 'text') {
        if (!moduleUpdates.design) moduleUpdates.design = { ...(actualModule.design || {}) };
        (moduleUpdates.design as any).font_size = (updates as any).font_size || undefined;
      }

      moduleUpdates.font_size = (updates as any).font_size || undefined;
    }
    if (updates.hasOwnProperty('line_height')) moduleUpdates.line_height = updates.line_height;
    if (updates.hasOwnProperty('letter_spacing'))
      moduleUpdates.letter_spacing = updates.letter_spacing;
    if (updates.hasOwnProperty('font_family')) moduleUpdates.font_family = updates.font_family;
    if (updates.hasOwnProperty('font_weight')) moduleUpdates.font_weight = updates.font_weight;
    if (updates.hasOwnProperty('text_transform'))
      moduleUpdates.text_transform = updates.text_transform;
    if (updates.hasOwnProperty('font_style')) moduleUpdates.font_style = updates.font_style;
    if (updates.hasOwnProperty('white_space')) moduleUpdates.white_space = updates.white_space;
    if (updates.hasOwnProperty('background_color')) {
      const currentModule = this._getModuleForDesignUpdate();
      if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
      moduleUpdates.design.background_color = updates.background_color;
      // Also set top-level for immediate preview compatibility
      moduleUpdates.background_color = updates.background_color;
      // CRITICAL: If design.base exists (from responsive mode), also update base.background_color
      // Otherwise the base value takes precedence in getEffectiveDesign merge
      if (moduleUpdates.design.base) {
        moduleUpdates.design.base = {
          ...moduleUpdates.design.base,
          background_color: updates.background_color,
        };
      }
    }
    if (updates.hasOwnProperty('background_image'))
      moduleUpdates.background_image = updates.background_image;
    if (updates.hasOwnProperty('background_image_type'))
      moduleUpdates.background_image_type = updates.background_image_type;
    if (updates.hasOwnProperty('background_image_entity'))
      moduleUpdates.background_image_entity = updates.background_image_entity;
    if (updates.hasOwnProperty('backdrop_filter'))
      moduleUpdates.backdrop_filter = updates.backdrop_filter;
    if (updates.hasOwnProperty('background_filter'))
      moduleUpdates.background_filter = updates.background_filter;
    if (updates.hasOwnProperty('width')) {
      // Check if this is a bar module that stores width in design object
      const currentModule = this._getModuleForDesignUpdate();

      if (currentModule?.type === 'bar' || isChildEdit) {
        // For bar modules and child modules in layouts, update the design.width instead of top-level width
        if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
        // Convert empty string to undefined for proper deletion
        moduleUpdates.design.width = normalizeValue(updates.width);
      } else {
        moduleUpdates.width = normalizeValue(updates.width);
      }
    }
    if (updates.hasOwnProperty('height')) {
      // Check if this is a bar module that stores height in design object
      const currentModule = this._getModuleForDesignUpdate();

      if (currentModule?.type === 'bar' || isChildEdit) {
        // For bar modules and child modules in layouts, update the design.height instead of top-level height
        if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
        // Convert empty string to undefined for proper deletion
        moduleUpdates.design.height = normalizeValue(updates.height);
      } else {
        moduleUpdates.height = normalizeValue(updates.height);
      }
    }
    if (updates.hasOwnProperty('max_width')) {
      if (isChildEdit) {
        const currentModule = this._getModuleForDesignUpdate();
        if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
        // Convert empty string to undefined for proper deletion
        moduleUpdates.design.max_width = normalizeValue(updates.max_width);
      } else {
        moduleUpdates.max_width = normalizeValue(updates.max_width);
      }
    }
    if (updates.hasOwnProperty('max_height')) {
      if (isChildEdit) {
        const currentModule = this._getModuleForDesignUpdate();
        if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
        // Convert empty string to undefined for proper deletion
        moduleUpdates.design.max_height = normalizeValue(updates.max_height);
      } else {
        moduleUpdates.max_height = normalizeValue(updates.max_height);
      }
    }
    if (updates.hasOwnProperty('min_width')) {
      if (isChildEdit) {
        const currentModule = this._getModuleForDesignUpdate();
        if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
        // Convert empty string to undefined for proper deletion
        moduleUpdates.design.min_width = normalizeValue(updates.min_width);
      } else {
        moduleUpdates.min_width = normalizeValue(updates.min_width);
      }
    }
    if (updates.hasOwnProperty('min_height')) {
      if (isChildEdit) {
        const currentModule = this._getModuleForDesignUpdate();
        if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
        // Convert empty string to undefined for proper deletion
        moduleUpdates.design.min_height = normalizeValue(updates.min_height);
      } else {
        moduleUpdates.min_height = normalizeValue(updates.min_height);
      }
    }

    // Position properties
    if (updates.hasOwnProperty('position')) moduleUpdates.position = updates.position;
    if (updates.hasOwnProperty('top')) moduleUpdates.top = updates.top;
    if (updates.hasOwnProperty('bottom')) moduleUpdates.bottom = updates.bottom;
    if (updates.hasOwnProperty('left')) moduleUpdates.left = updates.left;
    if (updates.hasOwnProperty('right')) moduleUpdates.right = updates.right;
    if (updates.hasOwnProperty('z_index')) moduleUpdates.z_index = updates.z_index;

    // Text shadow properties
    if (updates.hasOwnProperty('text_shadow_h'))
      moduleUpdates.text_shadow_h = updates.text_shadow_h;
    if (updates.hasOwnProperty('text_shadow_v'))
      moduleUpdates.text_shadow_v = updates.text_shadow_v;
    if (updates.hasOwnProperty('text_shadow_blur'))
      moduleUpdates.text_shadow_blur = updates.text_shadow_blur;
    if (updates.hasOwnProperty('text_shadow_color'))
      moduleUpdates.text_shadow_color = updates.text_shadow_color;

    // Box shadow properties
    if (updates.hasOwnProperty('box_shadow_h')) moduleUpdates.box_shadow_h = updates.box_shadow_h;
    if (updates.hasOwnProperty('box_shadow_v')) moduleUpdates.box_shadow_v = updates.box_shadow_v;
    if (updates.hasOwnProperty('box_shadow_blur'))
      moduleUpdates.box_shadow_blur = updates.box_shadow_blur;
    if (updates.hasOwnProperty('box_shadow_spread'))
      moduleUpdates.box_shadow_spread = updates.box_shadow_spread;
    if (updates.hasOwnProperty('box_shadow_color'))
      moduleUpdates.box_shadow_color = updates.box_shadow_color;

    // Other properties
    if (updates.hasOwnProperty('overflow')) moduleUpdates.overflow = updates.overflow;
    if (updates.hasOwnProperty('clip_path')) moduleUpdates.clip_path = updates.clip_path;

    // 3D Transform properties — must be in design object (not top-level) since
    // buildDesignStyles reads them via `effective = {...mod, ...mod.design}` and
    // the user can also use them via responsive overrides (which target design.*).
    const transformKeys = [
      'transform_perspective',
      'transform_rotate_x',
      'transform_rotate_y',
      'transform_rotate_z',
    ] as const;
    for (const key of transformKeys) {
      if (updates.hasOwnProperty(key)) {
        const currentModule = this._getModuleForDesignUpdate();
        if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
        moduleUpdates.design[key] = normalizeValue((updates as any)[key]);
      }
    }

    // Spacing properties
    if (updates.hasOwnProperty('margin_top')) moduleUpdates.margin_top = updates.margin_top;
    if (updates.hasOwnProperty('margin_bottom'))
      moduleUpdates.margin_bottom = updates.margin_bottom;
    if (updates.hasOwnProperty('margin_left')) moduleUpdates.margin_left = updates.margin_left;
    if (updates.hasOwnProperty('margin_right')) moduleUpdates.margin_right = updates.margin_right;
    if (updates.hasOwnProperty('padding_top')) moduleUpdates.padding_top = updates.padding_top;
    if (updates.hasOwnProperty('padding_bottom'))
      moduleUpdates.padding_bottom = updates.padding_bottom;
    if (updates.hasOwnProperty('padding_left')) moduleUpdates.padding_left = updates.padding_left;
    if (updates.hasOwnProperty('padding_right'))
      moduleUpdates.padding_right = updates.padding_right;

    // Border properties
    if (updates.hasOwnProperty('border_radius'))
      moduleUpdates.border_radius = updates.border_radius;
    if (updates.hasOwnProperty('border_style')) moduleUpdates.border_style = updates.border_style;
    if (updates.hasOwnProperty('border_width')) moduleUpdates.border_width = updates.border_width;
    if (updates.hasOwnProperty('border_color')) moduleUpdates.border_color = updates.border_color;

    // Animation properties
    if (updates.hasOwnProperty('animation_type'))
      moduleUpdates.animation_type = updates.animation_type;
    if (updates.hasOwnProperty('animation_entity'))
      moduleUpdates.animation_entity = updates.animation_entity;
    if (updates.hasOwnProperty('animation_trigger_type'))
      moduleUpdates.animation_trigger_type = updates.animation_trigger_type;
    if (updates.hasOwnProperty('animation_attribute'))
      moduleUpdates.animation_attribute = updates.animation_attribute;
    if (updates.hasOwnProperty('animation_state'))
      moduleUpdates.animation_state = updates.animation_state;
    if (updates.hasOwnProperty('intro_animation'))
      moduleUpdates.intro_animation = updates.intro_animation;
    if (updates.hasOwnProperty('outro_animation'))
      moduleUpdates.outro_animation = updates.outro_animation;
    if (updates.hasOwnProperty('animation_duration'))
      moduleUpdates.animation_duration = updates.animation_duration;
    if (updates.hasOwnProperty('animation_delay'))
      moduleUpdates.animation_delay = updates.animation_delay;
    if (updates.hasOwnProperty('animation_timing'))
      moduleUpdates.animation_timing = updates.animation_timing;

    // Handle margin/padding updates
    if (
      updates.hasOwnProperty('margin_top') ||
      updates.hasOwnProperty('margin_bottom') ||
      updates.hasOwnProperty('margin_left') ||
      updates.hasOwnProperty('margin_right')
    ) {
      const module = this._getModuleForDesignUpdate();

      if (module) {
        // Convert empty strings to undefined for proper deletion
        // IMPORTANT: Check flat properties FIRST (design.margin_top), then object (design.margin.top)
        // This matches how we're reading them in _renderLayoutChildDesignTab
        const marginTop = updates.hasOwnProperty('margin_top')
          ? normalizeValue(updates.margin_top)
          : isChildEdit
            ? (module as any).design?.margin_top !== undefined
              ? (module as any).design.margin_top
              : (module as any).design?.margin?.top
            : (module as any).margin?.top;
        const marginBottom = updates.hasOwnProperty('margin_bottom')
          ? normalizeValue(updates.margin_bottom)
          : isChildEdit
            ? (module as any).design?.margin_bottom !== undefined
              ? (module as any).design.margin_bottom
              : (module as any).design?.margin?.bottom
            : (module as any).margin?.bottom;
        const marginLeft = updates.hasOwnProperty('margin_left')
          ? normalizeValue(updates.margin_left)
          : isChildEdit
            ? (module as any).design?.margin_left !== undefined
              ? (module as any).design.margin_left
              : (module as any).design?.margin?.left
            : (module as any).margin?.left;
        const marginRight = updates.hasOwnProperty('margin_right')
          ? normalizeValue(updates.margin_right)
          : isChildEdit
            ? (module as any).design?.margin_right !== undefined
              ? (module as any).design.margin_right
              : (module as any).design?.margin?.right
            : (module as any).margin?.right;

        if (
          marginTop === undefined &&
          marginBottom === undefined &&
          marginLeft === undefined &&
          marginRight === undefined
        ) {
          // All margin properties are being reset, delete the entire margin object
          if (isChildEdit) {
            // For nested modules, set to undefined so merge logic can delete them
            const currentModule = this._getModuleForDesignUpdate();
            if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
            // Set to undefined (not delete) so merge logic can delete them
            moduleUpdates.design.margin_top = undefined;
            moduleUpdates.design.margin_bottom = undefined;
            moduleUpdates.design.margin_left = undefined;
            moduleUpdates.design.margin_right = undefined;
            // Also delete margin object if it exists
            delete moduleUpdates.design.margin;
          } else {
            moduleUpdates.margin = undefined;
          }
        } else {
          // Some margin properties exist, create/update the margin object
          // IMPORTANT: Check flat properties FIRST when reading current values
          // CRITICAL: For nested modules, NEVER read from top-level margin - only use design properties
          const currentMargin = isChildEdit
            ? {
                top:
                  (module as any).design?.margin_top !== undefined
                    ? (module as any).design.margin_top
                    : (module as any).design?.margin?.top,
                bottom:
                  (module as any).design?.margin_bottom !== undefined
                    ? (module as any).design.margin_bottom
                    : (module as any).design?.margin?.bottom,
                left:
                  (module as any).design?.margin_left !== undefined
                    ? (module as any).design.margin_left
                    : (module as any).design?.margin?.left,
                right:
                  (module as any).design?.margin_right !== undefined
                    ? (module as any).design.margin_right
                    : (module as any).design?.margin?.right,
              }
            : (module as any).margin || {};
          const marginObj: Record<string, any> = {};

          // Only include properties that are explicitly set or already exist
          // If a property is in updates, use it (even if undefined to clear it)
          // Otherwise, preserve existing value
          if (updates.hasOwnProperty('margin_top')) {
            marginObj.top = marginTop;
          } else if (currentMargin.top !== undefined) {
            marginObj.top = currentMargin.top;
          }
          if (updates.hasOwnProperty('margin_bottom')) {
            marginObj.bottom = marginBottom;
          } else if (currentMargin.bottom !== undefined) {
            marginObj.bottom = currentMargin.bottom;
          }
          if (updates.hasOwnProperty('margin_left')) {
            marginObj.left = marginLeft;
          } else if (currentMargin.left !== undefined) {
            marginObj.left = currentMargin.left;
          }
          if (updates.hasOwnProperty('margin_right')) {
            marginObj.right = marginRight;
          } else if (currentMargin.right !== undefined) {
            marginObj.right = currentMargin.right;
          }

          // For nested modules, store as flat properties in design object (not as design.margin object)
          // This matches how we're reading them
          if (isChildEdit) {
            const currentModule = this._getModuleForDesignUpdate();
            if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
            // Store as flat properties, not as margin object
            // CRITICAL: Explicitly set to undefined (not delete) so merge logic can delete them
            if (updates.hasOwnProperty('margin_top')) {
              moduleUpdates.design.margin_top = marginTop; // undefined will be deleted by merge
            }
            if (updates.hasOwnProperty('margin_bottom')) {
              moduleUpdates.design.margin_bottom = marginBottom; // undefined will be deleted by merge
            }
            if (updates.hasOwnProperty('margin_left')) {
              moduleUpdates.design.margin_left = marginLeft; // undefined will be deleted by merge
            }
            if (updates.hasOwnProperty('margin_right')) {
              moduleUpdates.design.margin_right = marginRight; // undefined will be deleted by merge
            }
            // Also delete the old margin object if it exists
            if (moduleUpdates.design.margin) {
              delete moduleUpdates.design.margin;
            }
          } else {
            moduleUpdates.margin = marginObj;
          }
        }
      }
    }

    if (
      updates.hasOwnProperty('padding_top') ||
      updates.hasOwnProperty('padding_bottom') ||
      updates.hasOwnProperty('padding_left') ||
      updates.hasOwnProperty('padding_right')
    ) {
      const module = this._getModuleForDesignUpdate();

      if (module) {
        // Convert empty strings to undefined for proper deletion
        // IMPORTANT: Check flat properties FIRST (design.padding_top), then object (design.padding.top)
        // This matches how we're reading them in _renderLayoutChildDesignTab
        // CRITICAL: For nested modules, NEVER read from top-level padding - only use design properties
        const paddingTop = updates.hasOwnProperty('padding_top')
          ? normalizeValue(updates.padding_top)
          : isChildEdit
            ? (module as any).design?.padding_top !== undefined
              ? (module as any).design.padding_top
              : (module as any).design?.padding?.top
            : (module as any).padding?.top;
        const paddingBottom = updates.hasOwnProperty('padding_bottom')
          ? normalizeValue(updates.padding_bottom)
          : isChildEdit
            ? (module as any).design?.padding_bottom !== undefined
              ? (module as any).design.padding_bottom
              : (module as any).design?.padding?.bottom
            : (module as any).padding?.bottom;
        const paddingLeft = updates.hasOwnProperty('padding_left')
          ? normalizeValue(updates.padding_left)
          : isChildEdit
            ? (module as any).design?.padding_left !== undefined
              ? (module as any).design.padding_left
              : (module as any).design?.padding?.left
            : (module as any).padding?.left;
        const paddingRight = updates.hasOwnProperty('padding_right')
          ? normalizeValue(updates.padding_right)
          : isChildEdit
            ? (module as any).design?.padding_right !== undefined
              ? (module as any).design.padding_right
              : (module as any).design?.padding?.right
            : (module as any).padding?.right;

        if (
          paddingTop === undefined &&
          paddingBottom === undefined &&
          paddingLeft === undefined &&
          paddingRight === undefined
        ) {
          // All padding properties are being reset, delete the entire padding object
          if (isChildEdit) {
            // For nested modules, set to undefined so merge logic can delete them
            const currentModule = this._getModuleForDesignUpdate();
            if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
            // Set to undefined (not delete) so merge logic can delete them
            moduleUpdates.design.padding_top = undefined;
            moduleUpdates.design.padding_bottom = undefined;
            moduleUpdates.design.padding_left = undefined;
            moduleUpdates.design.padding_right = undefined;
            // Also delete padding object if it exists
            delete moduleUpdates.design.padding;
          } else {
            moduleUpdates.padding = undefined;
          }
        } else {
          // Some padding properties exist, create/update the padding object
          // IMPORTANT: Check flat properties FIRST when reading current values
          // CRITICAL: For nested modules, NEVER read from top-level padding - only use design properties
          const currentPadding = isChildEdit
            ? {
                top:
                  (module as any).design?.padding_top !== undefined
                    ? (module as any).design.padding_top
                    : (module as any).design?.padding?.top,
                bottom:
                  (module as any).design?.padding_bottom !== undefined
                    ? (module as any).design.padding_bottom
                    : (module as any).design?.padding?.bottom,
                left:
                  (module as any).design?.padding_left !== undefined
                    ? (module as any).design.padding_left
                    : (module as any).design?.padding?.left,
                right:
                  (module as any).design?.padding_right !== undefined
                    ? (module as any).design.padding_right
                    : (module as any).design?.padding?.right,
              }
            : (module as any).padding || {};
          const paddingObj: Record<string, any> = {};

          // Only include properties that are explicitly set or already exist
          // If a property is in updates, use it (even if undefined to clear it)
          // Otherwise, preserve existing value
          if (updates.hasOwnProperty('padding_top')) {
            paddingObj.top = paddingTop;
          } else if (currentPadding.top !== undefined) {
            paddingObj.top = currentPadding.top;
          }
          if (updates.hasOwnProperty('padding_bottom')) {
            paddingObj.bottom = paddingBottom;
          } else if (currentPadding.bottom !== undefined) {
            paddingObj.bottom = currentPadding.bottom;
          }
          if (updates.hasOwnProperty('padding_left')) {
            paddingObj.left = paddingLeft;
          } else if (currentPadding.left !== undefined) {
            paddingObj.left = currentPadding.left;
          }
          if (updates.hasOwnProperty('padding_right')) {
            paddingObj.right = paddingRight;
          } else if (currentPadding.right !== undefined) {
            paddingObj.right = currentPadding.right;
          }

          // For nested modules, store as flat properties in design object (not as design.padding object)
          // This matches how we're reading them
          if (isChildEdit) {
            const currentModule = this._getModuleForDesignUpdate();
            if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
            // Store as flat properties, not as padding object
            // CRITICAL: Explicitly set to undefined (not delete) so merge logic can delete them
            if (updates.hasOwnProperty('padding_top')) {
              moduleUpdates.design.padding_top = paddingTop; // undefined will be deleted by merge
            }
            if (updates.hasOwnProperty('padding_bottom')) {
              moduleUpdates.design.padding_bottom = paddingBottom; // undefined will be deleted by merge
            }
            if (updates.hasOwnProperty('padding_left')) {
              moduleUpdates.design.padding_left = paddingLeft; // undefined will be deleted by merge
            }
            if (updates.hasOwnProperty('padding_right')) {
              moduleUpdates.design.padding_right = paddingRight; // undefined will be deleted by merge
            }
            // Also delete the old padding object if it exists
            if (moduleUpdates.design.padding) {
              delete moduleUpdates.design.padding;
            }
          } else {
            moduleUpdates.padding = paddingObj;
          }
        }
      }
    }

    // Handle border updates
    if (
      updates.hasOwnProperty('border_radius') ||
      updates.hasOwnProperty('border_style') ||
      updates.hasOwnProperty('border_width') ||
      updates.hasOwnProperty('border_color')
    ) {
      const module = this._getModuleForDesignUpdate();

      if (module) {
        // Convert empty strings to undefined for proper deletion
        const borderRadius = updates.hasOwnProperty('border_radius')
          ? normalizeValue(updates.border_radius)
          : isChildEdit
            ? (module as any).design?.border?.radius
            : (module as any).border?.radius;
        const borderStyle = updates.hasOwnProperty('border_style')
          ? normalizeValue(updates.border_style)
          : isChildEdit
            ? (module as any).design?.border?.style
            : (module as any).border?.style;
        const borderWidth = updates.hasOwnProperty('border_width')
          ? normalizeValue(updates.border_width)
          : isChildEdit
            ? (module as any).design?.border?.width
            : (module as any).border?.width;
        const borderColor = updates.hasOwnProperty('border_color')
          ? normalizeValue(updates.border_color)
          : isChildEdit
            ? (module as any).design?.border?.color
            : (module as any).border?.color;

        if (
          borderRadius === undefined &&
          borderStyle === undefined &&
          borderWidth === undefined &&
          borderColor === undefined
        ) {
          // All border properties are being reset, delete the entire border object
          if (isChildEdit) {
            // For nested modules, store in design object
            const currentModule = this._getModuleForDesignUpdate();
            if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
            moduleUpdates.design.border = undefined;
          } else {
            moduleUpdates.border = undefined;
          }
        } else {
          // Some border properties exist, create/update the border object
          const currentBorder = isChildEdit
            ? (module as any).design?.border || {}
            : (module as any).border || {};
          const borderObj = {
            radius:
              borderRadius !== undefined
                ? parseFloat(borderRadius) || 0
                : currentBorder.radius || 0,
            style: borderStyle !== undefined ? borderStyle : currentBorder.style || 'none',
            width: borderWidth !== undefined ? borderWidth : currentBorder.width || '1px',
            color:
              borderColor !== undefined
                ? borderColor
                : currentBorder.color || 'var(--divider-color)',
          };
          if (isChildEdit) {
            // For nested modules, store in design object
            const currentModule = this._getModuleForDesignUpdate();
            if (!moduleUpdates.design) moduleUpdates.design = { ...(currentModule?.design || {}) };
            moduleUpdates.design.border = borderObj;
          } else {
            moduleUpdates.border = borderObj;
          }
        }
      }
    }

    // CRITICAL: Sync design properties to design.base when base exists
    // This ensures non-responsive mode edits properly override responsive mode values
    // The responsive design service uses: top-level → base → device-specific (later wins)
    // So if base has values, they need to be updated when user edits in non-responsive mode
    if (
      moduleUpdates.design &&
      typeof moduleUpdates.design === 'object' &&
      moduleUpdates.design.base
    ) {
      const responsiveKeys = new Set([
        'base',
        'desktop',
        'laptop',
        'tablet',
        'mobile',
        '_effectiveBreakpoint',
        '_effectiveDesign',
      ]);
      const baseUpdates: Record<string, any> = {};

      // Find all top-level design properties (excluding responsive keys) and sync to base
      for (const [key, value] of Object.entries(moduleUpdates.design)) {
        if (!responsiveKeys.has(key) && value !== undefined) {
          baseUpdates[key] = value;
        }
      }

      if (Object.keys(baseUpdates).length > 0) {
        moduleUpdates.design.base = {
          ...moduleUpdates.design.base,
          ...baseUpdates,
        };
      }
    }

    // Apply the module updates
    if (isChildEdit) {
      this._updateLayoutChildModule(moduleUpdates);
    } else {
      this._updateModule(moduleUpdates);
    }
  }

  private _closeModuleSettings(): void {
    if (!this._showModuleSettings || this._isClosingModuleSettings) return;
    this._isClosingModuleSettings = true;
    window.setTimeout(() => {
      // Clean up external card editor cache when closing module settings
      if (this._selectedModule) {
        const layout = this._ensureLayout();
        const row = layout.rows[this._selectedModule.rowIndex];
        if (row && row.columns[this._selectedModule.columnIndex]) {
          const column = row.columns[this._selectedModule.columnIndex];
          const module = column.modules?.[this._selectedModule.moduleIndex];
          if (module?.type === 'external_card') {
            cleanupExternalCardCache(module.id);
          }
        }
      }
      this._showModuleSettings = false;
      this._selectedModule = null;
      this._isClosingModuleSettings = false;
      this.dispatchEvent(
        new CustomEvent('module-settings-close', { bubbles: true, composed: true })
      );
      this.requestUpdate();
    }, LayoutTab.POPUP_CLOSE_ANIMATION_MS);
    this.requestUpdate();
  }

  private _closeLayoutChildSettings(): void {
    if (!this._showLayoutChildSettings || this._isClosingLayoutChildSettings) return;
    this._isClosingLayoutChildSettings = true;
    window.setTimeout(() => {
      this._showLayoutChildSettings = false;
      this._selectedLayoutChild = null;
      this._selectedNestedChildIndex = -1; // Reset nested child index
      this._selectedNestedNestedChildIndex = -1; // Reset deep nested child index
      this._isClosingLayoutChildSettings = false;
      this.dispatchEvent(
        new CustomEvent('module-settings-close', { bubbles: true, composed: true })
      );
      this.requestUpdate();
    }, LayoutTab.POPUP_CLOSE_ANIMATION_MS);
    this.requestUpdate();
  }

  private _closeTabsSectionChildSettings(): void {
    if (!this._showTabsSectionChildSettings || this._isClosingTabsSectionChildSettings) return;
    this._isClosingTabsSectionChildSettings = true;
    window.setTimeout(() => {
      this._showTabsSectionChildSettings = false;
      this._selectedTabsSectionChild = null;
      this._isClosingTabsSectionChildSettings = false;
      this.dispatchEvent(
        new CustomEvent('module-settings-close', { bubbles: true, composed: true })
      );
      this.requestUpdate();
    }, LayoutTab.POPUP_CLOSE_ANIMATION_MS);
    this.requestUpdate();
  }

  // Drag and Drop Methods
  private _onDragStart(
    e: DragEvent,
    type: 'module' | 'column' | 'row',
    rowIndex: number,
    columnIndex?: number,
    moduleIndex?: number
  ): void {
    if (!e.dataTransfer) return;

    // CRITICAL: If a nested element already set the drag item, abort to prevent parent from overriding
    // This handles nested layouts where the child layout's drag handler runs first
    if (this._draggedItem) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }

    // Check if drag started from within a nested draggable element
    // If so, let the nested element handle it
    const currentTarget = e.currentTarget as HTMLElement;
    const target = e.target as HTMLElement;
    if (target && currentTarget) {
      // Look for a nested draggable that contains the target
      // Include all tree node types that can be dragged
      const nestedDraggable = target.closest(
        '.tree-node[draggable="true"], .tree-nested-layout[draggable="true"], .tree-layout-child[draggable="true"], .tree-deep-child[draggable="true"]'
      );
      if (
        nestedDraggable &&
        currentTarget.contains(nestedDraggable) &&
        nestedDraggable !== currentTarget
      ) {
        // Drag started from within a nested draggable, let it handle the drag
        return;
      }

      // Allow dragging from the header area even when expanded
      const header = target.closest('.tree-node-header, .tree-node-content');
      if (header && currentTarget.contains(header)) {
        // Drag started from header, allow it to proceed for this element
        // Don't return here - continue with drag setup
      }
    }

    e.stopPropagation();

    const layout = this._ensureLayout();
    let data: any;

    switch (type) {
      case 'module':
        if (columnIndex !== undefined && moduleIndex !== undefined) {
          data = layout.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex];
        }
        break;
      case 'column':
        if (columnIndex !== undefined) {
          data = layout.rows[rowIndex]?.columns[columnIndex];
        }
        break;
      case 'row':
        data = layout.rows[rowIndex];
        break;
    }

    this._draggedItem = { type, rowIndex, columnIndex, moduleIndex, data };

    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({ type, rowIndex, columnIndex, moduleIndex })
    );

    this._markBeingDragged(e.currentTarget as HTMLElement | null);

    // Add dragging state to host for CSS targeting
    if (type === 'column') {
      this.setAttribute('dragging-column', '');
    } else if (type === 'row') {
      this.setAttribute('dragging-row', '');
    }
  }

  /**
   * Records the drag source and applies the "being dragged" look one frame later.
   * Browsers snapshot the drag image right after `dragstart`, so dimming synchronously
   * produces a washed-out ghost; deferring keeps the ghost crisp.
   */
  private _markBeingDragged(el: HTMLElement | null): void {
    this.setAttribute('dragging', '');
    this._dragSourceElement = el;
    if (!el) return;
    requestAnimationFrame(() => {
      if (this._draggedItem && this._dragSourceElement === el) {
        el.classList.add('being-dragged');
      }
    });
  }

  // Specialized drag start for layout child modules (modules inside layouts) - tree view version
  private _onTreeLayoutChildDragStart(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    if (!e.dataTransfer) return;

    const currentTarget = e.currentTarget as HTMLElement;
    const target = e.target as HTMLElement | null;

    // If the drag started from a nested child node, let that node handle it.
    const nestedDragOrigin = target?.closest(
      '.tree-layout-child, .tree-deep-child, .tree-module'
    ) as HTMLElement | null;
    if (nestedDragOrigin && nestedDragOrigin !== currentTarget) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }

    // If a nested handler already set drag data, abort.
    if (this._draggedItem) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }

    // CRITICAL: Stop propagation to prevent parent layout from capturing the drag
    e.stopPropagation();

    const layout = this._ensureLayout();
    const parentLayout = layout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const data = parentLayout?.modules?.[childIndex];

    this._draggedItem = {
      type: 'layout-child',
      rowIndex,
      columnIndex,
      moduleIndex: parentModuleIndex,
      layoutChildIndex: childIndex,
      data,
    };

    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({
        type: 'layout-child',
        rowIndex,
        columnIndex,
        moduleIndex: parentModuleIndex,
        layoutChildIndex: childIndex,
      })
    );

    this._markBeingDragged(e.currentTarget as HTMLElement | null);
  }

  // Specialized drag start for deep nested child modules (modules inside nested layouts) - tree view version
  // This is for 3-level nesting: Slider -> Horizontal -> Icon (uses nested-child type)
  private _onTreeDeepNestedChildDragStart(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    childIndex: number
  ): void {
    if (!e.dataTransfer) return;

    // CRITICAL: Stop propagation to prevent parent layout from capturing the drag
    e.stopPropagation();

    const layout = this._ensureLayout();
    const parentLayout = layout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const nestedLayout = parentLayout?.modules?.[nestedLayoutIndex] as any;
    const data = nestedLayout?.modules?.[childIndex];

    // Use nested-child type for 3-level nesting (Slider -> Horizontal -> Module)
    // This matches what _moveNestedChild expects:
    // - moduleIndex: the parent layout module index (slider)
    // - layoutChildIndex: the nested layout index within parent (horizontal)
    // - nestedChildIndex: the module index within nested layout (icon)
    this._draggedItem = {
      type: 'nested-child',
      rowIndex,
      columnIndex,
      moduleIndex: parentModuleIndex,
      layoutChildIndex: nestedLayoutIndex,
      nestedChildIndex: childIndex,
      data,
    };

    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({
        type: 'nested-child',
        rowIndex,
        columnIndex,
        moduleIndex: parentModuleIndex,
        nestedLayoutIndex,
        childIndex,
      })
    );

    this._markBeingDragged(e.currentTarget as HTMLElement | null);
  }

  // Drag start for level 4 children (e.g. modules inside Popup -> Horizontal -> Vertical)
  private _onTreeLevel4ChildDragStart(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): void {
    if (!e.dataTransfer) return;

    // CRITICAL: Stop propagation to prevent parent layout from capturing the drag
    e.stopPropagation();

    // If a nested handler already set drag data, abort.
    if (this._draggedItem) {
      e.preventDefault();
      return;
    }

    const layout = this._ensureLayout();
    const topLayout = layout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const nestedLayout = topLayout?.modules?.[nestedLayoutIndex] as any;
    const deepLayout = nestedLayout?.modules?.[deepLayoutIndex] as any;
    const data = deepLayout?.modules?.[childIndex];

    this._draggedItem = {
      type: 'deep-nested-child',
      rowIndex,
      columnIndex,
      moduleIndex: parentModuleIndex,
      layoutChildIndex: nestedLayoutIndex,
      nestedChildIndex: deepLayoutIndex,
      deepNestedChildIndex: childIndex,
      data,
    };

    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({
        type: 'deep-nested-child',
        rowIndex,
        columnIndex,
        moduleIndex: parentModuleIndex,
        nestedLayoutIndex,
        deepLayoutIndex,
        childIndex,
      })
    );

    this._markBeingDragged(e.currentTarget as HTMLElement | null);
  }

  // Generic path-based drag start for level 5+ (unlimited nesting)
  private _onTreePathChildDragStart(e: DragEvent, parentPath: number[], childIndex: number): void {
    if (!e.dataTransfer) return;

    e.stopPropagation();
    if (this._draggedItem) {
      e.preventDefault();
      return;
    }

    const layout = this._ensureLayout();
    const modules = this._resolveModuleList(layout, parentPath);
    const data = modules?.[childIndex];
    if (data === undefined) return;

    this._draggedItem = {
      type: 'path-child',
      rowIndex: parentPath[0],
      columnIndex: parentPath[1],
      parentPath: [...parentPath],
      pathChildIndex: childIndex,
      data,
    };

    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({ type: 'path-child', parentPath: [...parentPath], childIndex })
    );

    this._markBeingDragged(e.currentTarget as HTMLElement | null);
  }

  private _onDragEnd(_e: DragEvent): void {
    this._finishDrag({ keepExpanded: false });
  }

  /**
   * Tears down every piece of drag state. Called from `dragend` (cancel) and from every
   * successful tree drop, because Chrome skips `dragend` when the source node was removed
   * from the DOM by the resulting re-render.
   */
  private _finishDrag(opts: { keepExpanded: boolean }): void {
    const root = this.shadowRoot;
    root?.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    root?.querySelectorAll('.being-dragged').forEach(el => {
      el.classList.remove('being-dragged');
      (el as HTMLElement).style.opacity = '';
      (el as HTMLElement).style.transform = '';
    });

    this.removeAttribute('dragging');
    this.removeAttribute('dragging-column');
    this.removeAttribute('dragging-row');

    if (this._dragExpandTimeout) {
      clearTimeout(this._dragExpandTimeout);
      this._dragExpandTimeout = null;
    }
    if (opts.keepExpanded) {
      this._clearDragExpandedItems();
    } else {
      // Cancelled drag: re-collapse anything we opened just to show a target
      this._dragExpandedRows.forEach(rowIndex => this._collapsedRows.add(rowIndex));
      this._dragExpandedRows.clear();
      this._dragExpandedColumns.forEach(colKey => this._collapsedColumns.add(colKey));
      this._dragExpandedColumns.clear();
      this._dragExpandedModules.forEach(modKey => this._collapsedPreviewModules.add(modKey));
      this._dragExpandedModules.clear();
    }

    if (this._dragOverFrame !== null) {
      cancelAnimationFrame(this._dragOverFrame);
      this._dragOverFrame = null;
    }
    this._dragOverPoint = null;
    this._dragSourceElement = null;
    this._draggedItem = null;
    this._clearDropTarget();
    this.requestUpdate();
  }

  /** Drops the current target and all of its visual feedback. */
  private _clearDropTarget(): void {
    if (this._dropTarget !== null) this._dropTarget = null;
    this._dropTargetElement = null;
    this._dropTargetOwner = null;
    this._dropBoundaryElement = null;
    this._dropBoundaryEdge = null;
    this._clearDropGap();
    this.shadowRoot?.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    this._clearTabsDropLines();
    this._stopIndicatorFollow();
    this._positionDropIndicator();
  }

  private _onDragOver(e: DragEvent): void {
    if (!this._draggedItem) return;

    // Must be synchronous so the browser allows a drop here at all.
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      // Show the "not allowed" cursor when nothing valid is under the pointer
      e.dataTransfer.dropEffect = this._dropTarget ? 'move' : 'none';
    }

    // The geometry work (elementFromPoint, rect reads, class toggles) is coalesced to one
    // pass per frame; dragover can fire far faster than the display refreshes.
    this._dragOverPoint = {
      x: e.clientX,
      y: e.clientY,
      owner: e.currentTarget as HTMLElement | null,
    };
    if (this._dragOverFrame !== null) return;
    this._dragOverFrame = requestAnimationFrame(() => {
      this._dragOverFrame = null;
      this._flushDragOver();
    });
  }

  /** Applies the latest dragover position immediately (also used right before a drop). */
  private _flushDragOver(): void {
    if (this._dragOverFrame !== null) {
      cancelAnimationFrame(this._dragOverFrame);
      this._dragOverFrame = null;
    }
    const point = this._dragOverPoint;
    this._dragOverPoint = null;
    if (!point || !this._draggedItem) return;

    const pointEl = this.shadowRoot?.elementFromPoint(point.x, point.y) ?? null;
    const node = pointEl?.closest<HTMLElement>(TREE_DROP_NODE_SELECTOR) ?? null;
    if (!node) return; // pointer is over the tree chrome, not a node; dragleave handles clearing
    const type = this._treeNodeDropType(node);
    if (!type) return;

    const resolution = this._resolveDropPosition(node, type, pointEl, point.y);
    if (!resolution) {
      this._clearDropTarget();
      return;
    }
    this._applyDropResolution(resolution, this._getDropIndices(node), point.owner ?? node);
  }

  /** Reads the drop type of a tree node (`data-drop-type`, falling back to its class). */
  private _treeNodeDropType(node: HTMLElement): TreeDropType | null {
    const attr = node.getAttribute('data-drop-type') as TreeDropType | null;
    if (attr) return attr;
    const cl = node.classList;
    if (cl.contains('tree-row')) return 'row';
    if (cl.contains('tree-column')) return 'column';
    if (cl.contains('tree-module')) return 'module';
    if (cl.contains('tree-layout-module')) return 'layout';
    // Deeply nested layouts are reordered as children of their parent list
    if (cl.contains('tree-nested-layout')) return 'layout-child';
    if (cl.contains('tree-layout-child') || cl.contains('tree-deep-child')) return 'layout-child';
    return null;
  }

  /** Whether the dragged item may be placed *inside* a container of `type` via its header. */
  private _canDropInside(draggedType: string, type: TreeDropType): boolean {
    switch (type) {
      case 'row':
        return draggedType === 'column';
      case 'column':
      case 'layout':
      case 'nested-layout':
        return MODULE_LIKE_DRAG_TYPES.has(draggedType);
      default:
        return false;
    }
  }

  /** The node's own header element (not one belonging to a nested node). */
  private _ownHeader(node: HTMLElement): HTMLElement | null {
    const content = Array.from(node.children).find(c => c.classList.contains('tree-node-content'));
    if (!content) return null;
    return (
      (Array.from(content.children).find(c => c.classList.contains('tree-node-header')) as
        HTMLElement | undefined) ?? null
    );
  }

  /** The node's own children container, if it has one. */
  private _ownBody(node: HTMLElement): HTMLElement | null {
    return (
      (Array.from(node.children).find(c => c.classList.contains('tree-node-children')) as
        HTMLElement | undefined) ?? null
    );
  }

  /**
   * Turns a pointer position over `node` into an insertion point.
   *
   * 1. Nodes the dragged item can't be dropped on (a row over a module, say) defer to the
   *    nearest valid ancestor so the indicator keeps tracking the pointer instead of going stale.
   * 2. The dragged node and everything inside it are never targets.
   * 3. Over a container header: top/bottom bands mean before/after; the middle band means
   *    "inside" when that makes sense for the dragged item, otherwise the whole header is a
   *    normal list item.
   * 4. Over a container's empty body: inside.
   * 5. Over a container's body with children (the indent, or the margin between children):
   *    the boundary between those children, so the indicator never jumps up a level.
   * 6. Anything else: the boundary between the node and its siblings.
   */
  private _resolveDropPosition(
    startNode: HTMLElement,
    startType: TreeDropType,
    pointEl: Element | null,
    clientY: number
  ): TreeDropResolution | null {
    const dragged = this._draggedItem;
    if (!dragged) return null;
    const draggedType = dragged.type as string;
    const source = this._dragSourceElement;

    let node: HTMLElement | null = startNode;
    let type: TreeDropType | null = startType;
    // (1) and (2): climb until we find a node we can actually drop on
    while (node) {
      const insideSource = !!source && (source === node || source.contains(node));
      if (!insideSource && type && this._isValidDropTarget(draggedType, type)) break;
      node = node.parentElement?.closest<HTMLElement>(TREE_DROP_NODE_SELECTOR) ?? null;
      type = node ? this._treeNodeDropType(node) : null;
    }
    if (!node || !type) return null;

    const header = this._ownHeader(node);
    const overHeader = !!header && !!pointEl && header.contains(pointEl);
    // Tabs layouts only accept modules through their sections, never on the layout itself
    const allowInside =
      !node.classList.contains('tabs-layout') && this._canDropInside(draggedType, type);

    if (overHeader && header && allowInside) {
      // (3) before / inside / after bands with hysteresis so the edge doesn't flicker
      const headerRect = header.getBoundingClientRect();
      const topZone = headerRect.top + headerRect.height * 0.25;
      const bottomZone = headerRect.top + headerRect.height * 0.75;
      const stickyInside =
        this._dropTarget?.insertEdge === 'inside' && this._dropTargetElement === node;
      const h = stickyInside ? 6 : 0;
      const edge: TreeInsertEdge =
        clientY < topZone - h ? 'before' : clientY > bottomZone + h ? 'after' : 'inside';
      return { type, element: node, edge };
    }

    const body = this._ownBody(node);
    if (!overHeader && body && pointEl && body.contains(pointEl) && allowInside) {
      const children = this._treeListItems(body);
      if (children.length === 0) {
        return { type, element: node, edge: 'inside' }; // (4)
      }
      // (5) resolve among the container's children when they're valid targets
      const childType = this._treeNodeDropType(children[0]);
      if (
        childType &&
        this._isValidDropTarget(draggedType, childType) &&
        (type === 'row' || type === 'column' || type === 'layout' || type === 'nested-layout')
      ) {
        const boundary = this._resolveBoundaryInContainer(body, clientY);
        if (boundary) {
          const boundaryType = this._treeNodeDropType(boundary.element) ?? childType;
          return { type: boundaryType, element: boundary.element, edge: boundary.edge };
        }
      }
    }

    // (6) list boundary among the node's siblings
    const boundary = this._resolveListBoundary(node, clientY);
    return { type, element: boundary.element, edge: boundary.edge };
  }

  /** Writes a resolution into state and updates the visual feedback, only when it changed. */
  private _applyDropResolution(
    res: TreeDropResolution,
    fallback: ReturnType<LayoutTab['_getDropIndices']>,
    owner: HTMLElement
  ): void {
    const indices = this._getDropIndices(res.element);
    const next = {
      type: res.type,
      rowIndex: indices.rowIndex ?? fallback.rowIndex ?? this._dropTarget?.rowIndex ?? 0,
      columnIndex: indices.columnIndex ?? fallback.columnIndex ?? this._dropTarget?.columnIndex,
      moduleIndex: indices.moduleIndex ?? fallback.moduleIndex ?? this._dropTarget?.moduleIndex,
      childIndex: indices.childIndex ?? fallback.childIndex,
      insertEdge: res.edge,
    } as NonNullable<LayoutTab['_dropTarget']>;

    this._dropTargetOwner = owner;

    const prev = this._dropTarget;
    const unchanged =
      !!prev &&
      this._dropTargetElement === res.element &&
      prev.type === next.type &&
      prev.rowIndex === next.rowIndex &&
      prev.columnIndex === next.columnIndex &&
      prev.moduleIndex === next.moduleIndex &&
      prev.childIndex === next.childIndex &&
      prev.insertEdge === next.insertEdge;
    if (unchanged) return;

    this._dropTarget = next;
    this._dropTargetElement = res.element;

    this.shadowRoot?.querySelectorAll('.drag-over').forEach(n => n.classList.remove('drag-over'));
    if (res.edge === 'inside') res.element.classList.add('drag-over');
    this._setDropGap(res.element, res.edge);
    this._startIndicatorFollow();
  }

  private _onDragEnter(
    e: DragEvent,
    type: 'module' | 'column' | 'row' | 'layout' | 'nested-layout' | 'layout-child',
    rowIndex: number,
    columnIndex?: number,
    moduleIndex?: number,
    childIndex?: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    if (!this._draggedItem) return;

    const target = e.currentTarget as HTMLElement;
    const resolution = this._resolveDropPosition(
      target,
      type,
      e.target as Element | null,
      e.clientY
    );
    if (!resolution) {
      // Nothing valid here (or we're over the dragged subtree): show that clearly
      this._clearDropTarget();
      return;
    }
    this._applyDropResolution(
      resolution,
      { rowIndex, columnIndex, moduleIndex, childIndex },
      target
    );

    // Auto-expand collapsed containers after a short hover
    if (this._dragExpandTimeout) {
      clearTimeout(this._dragExpandTimeout);
    }
    if (shouldSkipDragAutoExpand()) return;
    this._dragExpandTimeout = setTimeout(() => {
      this._autoExpandOnDragOver(type, rowIndex, columnIndex, moduleIndex);
    }, 500);
  }

  // Auto-expand collapsed items when dragging over them
  // Only expand items HIGHER in the hierarchy than what's being dragged
  // Hierarchy: row > column > layout > module
  private _autoExpandOnDragOver(
    type: string,
    rowIndex: number,
    columnIndex?: number,
    moduleIndex?: number
  ): void {
    if (!this._draggedItem) return;

    const draggedType = this._draggedItem.type;
    let needsUpdate = false;

    // Determine hierarchy level of dragged item (lower number = higher in hierarchy)
    const getHierarchyLevel = (itemType: string): number => {
      switch (itemType) {
        case 'row':
          return 1;
        case 'column':
          return 2;
        case 'module':
        case 'layout':
        case 'layout-child':
        case 'nested-child':
        case 'deep-nested-child':
          return 3;
        default:
          return 4;
      }
    };

    const draggedLevel = getHierarchyLevel(draggedType);

    // Only expand if target is at a HIGHER level (lower number) in the hierarchy
    // e.g., dragging a column (level 2) over a row (level 1) -> expand row
    // e.g., dragging a column (level 2) over another column (level 2) -> DON'T expand

    // Auto-expand rows - only if dragging something at column level or below
    if (type === 'row' && draggedLevel >= 2 && this._collapsedRows.has(rowIndex)) {
      this._collapsedRows.delete(rowIndex);
      this._dragExpandedRows.add(rowIndex);
      needsUpdate = true;
    }

    // Auto-expand columns - only if dragging something at module/layout level or below
    if (type === 'column' && columnIndex !== undefined && draggedLevel >= 3) {
      const colKey = `${rowIndex}-${columnIndex}`;
      if (this._collapsedColumns.has(colKey)) {
        this._collapsedColumns.delete(colKey);
        this._dragExpandedColumns.add(colKey);
        needsUpdate = true;
      }
    }

    // Auto-expand layout modules - only if dragging layout children or nested modules
    if (
      (type === 'layout' || type === 'module') &&
      columnIndex !== undefined &&
      moduleIndex !== undefined &&
      draggedLevel >= 3
    ) {
      // Only expand if we're dragging something that can go INTO this layout
      // (layout-child, nested-child, deep-nested-child, or a regular module)
      const modKey = `layout-${rowIndex}-${columnIndex}-${moduleIndex}`;
      if (this._collapsedPreviewModules.has(modKey)) {
        this._collapsedPreviewModules.delete(modKey);
        this._dragExpandedModules.add(modKey);
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      this.requestUpdate();
    }
  }

  private _onDragLeave(e: DragEvent): void {
    if (!this._draggedItem) return;
    const target = e.currentTarget as HTMLElement | null;
    if (!target) return;

    // Moving between elements inside the same node is not a leave
    const related = e.relatedTarget as Node | null;
    if (related && target.contains(related)) return;

    // Sibling / ancestor `dragleave` events arrive *after* the new node's `dragenter` has
    // already claimed the target. Only the node that owns the current target may clear it.
    if (this._dropTargetOwner && this._dropTargetOwner !== target) return;

    // Firefox reports relatedTarget as null even for moves within the node, so fall back to
    // geometry: if the pointer is still inside the owner we're not leaving.
    if (this._dropTargetOwner === target && Number.isFinite(e.clientX) && e.clientX !== 0) {
      const r = target.getBoundingClientRect();
      if (
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      ) {
        return;
      }
    }

    this._clearDropTarget();
  }

  /**
   * Positions the drop indicator line at the insertion point. The line is centred inside the
   * gap that opens on the target node and constrained to that node's width.
   */
  private _dropIndicatorVisible = false;

  private _positionDropIndicator(): void {
    // updated() calls this on every render; nothing to do unless a drag is showing it.
    if (!this._dropTarget && !this._dropIndicatorVisible) return;
    this._dropIndicatorVisible = !!this._dropTarget;
    const container = this.shadowRoot?.querySelector('.tree-view-container') as HTMLElement | null;
    const indicator = this.shadowRoot?.getElementById('tree-drop-indicator') as HTMLElement | null;
    if (!container || !indicator) return;

    const edge = this._dropTarget?.insertEdge;
    const el = this._dropTargetElement;
    if (!this._dropTarget || !el || edge === 'inside' || !el.isConnected) {
      indicator.classList.remove('visible');
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const padTop = parseFloat(cs.paddingTop) || 0;
    const padBottom = parseFloat(cs.paddingBottom) || 0;
    const scrollTop = container.scrollTop ?? 0;
    const scrollLeft = container.scrollLeft ?? 0;
    // Centre the 2px line inside whichever gap is open (the gap is the node's own padding)
    const y = edge === 'before' ? elRect.top + padTop / 2 : elRect.bottom - padBottom / 2;
    const top = y - containerRect.top + scrollTop - 1;
    const left = elRect.left - containerRect.left + scrollLeft;
    indicator.style.top = `${top}px`;
    indicator.style.left = `${left}px`;
    indicator.style.width = `${elRect.width}px`;
    indicator.classList.add('visible');
  }

  /** Re-positions the indicator every frame while the gap padding transition runs. */
  private _startIndicatorFollow(): void {
    this._indicatorFollowUntil = performance.now() + 240;
    if (this._indicatorFollowFrame !== null) return;
    const step = () => {
      this._indicatorFollowFrame = null;
      this._positionDropIndicator();
      if (this._dropTarget && performance.now() < this._indicatorFollowUntil) {
        this._indicatorFollowFrame = requestAnimationFrame(step);
      }
    };
    this._indicatorFollowFrame = requestAnimationFrame(step);
  }

  private _stopIndicatorFollow(): void {
    if (this._indicatorFollowFrame !== null) {
      cancelAnimationFrame(this._indicatorFollowFrame);
      this._indicatorFollowFrame = null;
    }
  }

  private _getDropIndices(el: HTMLElement): {
    rowIndex?: number | undefined;
    columnIndex?: number | undefined;
    moduleIndex?: number | undefined;
    childIndex?: number | undefined;
  } {
    return {
      rowIndex: el.dataset.rowIndex != null ? parseInt(el.dataset.rowIndex, 10) : undefined,
      columnIndex:
        el.dataset.columnIndex != null ? parseInt(el.dataset.columnIndex, 10) : undefined,
      moduleIndex:
        el.dataset.moduleIndex != null ? parseInt(el.dataset.moduleIndex, 10) : undefined,
      childIndex: el.dataset.childIndex != null ? parseInt(el.dataset.childIndex, 10) : undefined,
    };
  }

  /** Direct tree items of a list container, excluding the node being dragged. */
  private _treeListItems(container: HTMLElement): HTMLElement[] {
    const source = this._dragSourceElement;
    return Array.from(container.children).filter(el => {
      const cl = (el as HTMLElement).classList;
      if (!cl || (!cl.contains('tree-node') && !cl.contains('layout-module-empty'))) return false;
      return el !== source;
    }) as HTMLElement[];
  }

  /**
   * Vertical midpoint of a list item's *content* box. The insertion gap is implemented as
   * padding on the item, so ignoring padding keeps the geometry stable while the gap opens.
   * Without this the gap moves the midpoints, which moves the boundary, which moves the gap.
   */
  private _treeItemMid(el: HTMLElement): number {
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const top = rect.top + (parseFloat(cs.paddingTop) || 0);
    const bottom = rect.bottom - (parseFloat(cs.paddingBottom) || 0);
    return (top + bottom) / 2;
  }

  /** Resolve a single shared boundary between the node and its siblings. */
  private _resolveListBoundary(
    target: HTMLElement,
    clientY: number
  ): { element: HTMLElement; edge: 'before' | 'after' } {
    const base = target.closest<HTMLElement>('.tree-node, .layout-module-empty') ?? target;
    const container =
      base.parentElement?.closest<HTMLElement>('.tree-node-children') ??
      base.closest<HTMLElement>('.tree-view-container') ??
      base.parentElement;
    if (!container) return { element: base, edge: 'before' };
    return (
      this._resolveBoundaryInContainer(container, clientY) ?? { element: base, edge: 'before' }
    );
  }

  /**
   * Boundary between the items of `container` closest to `clientY`. Boundaries are shared
   * ("before item N" is the same place as "after item N-1"), so there is exactly one answer
   * per position; a 6px hysteresis band keeps it from flickering right on the midpoint.
   */
  private _resolveBoundaryInContainer(
    container: HTMLElement,
    clientY: number
  ): { element: HTMLElement; edge: 'before' | 'after' } | null {
    const items = this._treeListItems(container);
    if (items.length === 0) return null;

    // A boundary is the gap k between items[k-1] and items[k] (k = 0..n). It is stable while
    // the pointer sits between the midpoints of those two neighbours (plus a small band on
    // each side). Checking only one neighbour would let the boundary stick forever when
    // dragging away from it, e.g. "before B" would survive any amount of upward movement.
    const hysteresis = 6;
    const n = items.length;
    const current = this._dropBoundaryElement;
    const currentIdx = current ? items.indexOf(current) : -1;
    if (currentIdx !== -1) {
      const gap = this._dropBoundaryEdge === 'after' ? currentIdx + 1 : currentIdx;
      const lower = gap > 0 ? this._treeItemMid(items[gap - 1]) - hysteresis : -Infinity;
      const upper = gap < n ? this._treeItemMid(items[gap]) + hysteresis : Infinity;
      if (clientY >= lower && clientY <= upper) {
        return this._boundaryForGap(items, gap);
      }
    }

    let gap = n;
    for (let i = 0; i < n; i++) {
      if (clientY <= this._treeItemMid(items[i])) {
        gap = i;
        break;
      }
    }
    return this._boundaryForGap(items, gap);
  }

  /** Gap k → "before items[k]", or "after the last item" when k === items.length. */
  private _boundaryForGap(
    items: HTMLElement[],
    gap: number
  ): { element: HTMLElement; edge: 'before' | 'after' } {
    const result =
      gap < items.length
        ? { element: items[gap], edge: 'before' as const }
        : { element: items[items.length - 1], edge: 'after' as const };
    this._dropBoundaryElement = result.element;
    this._dropBoundaryEdge = result.edge;
    return result;
  }

  /** Adds/removes a visual gap to show the insertion space. */
  private _setDropGap(target: HTMLElement, insertEdge: 'before' | 'after' | 'inside'): void {
    const baseTarget = target?.closest<HTMLElement>('.tree-node, .layout-module-empty') ?? null;
    if (!baseTarget || insertEdge === 'inside') {
      this._clearDropGap();
      return;
    }
    const edge = insertEdge;
    if (this._dropGapElement && this._dropGapElement !== baseTarget) {
      this._dropGapElement.classList.remove('drop-gap-before', 'drop-gap-after');
    }
    this._dropGapElement = baseTarget;
    baseTarget.classList.remove('drop-gap-before', 'drop-gap-after');
    baseTarget.classList.add(edge === 'before' ? 'drop-gap-before' : 'drop-gap-after');
  }

  private _clearDropGap(): void {
    if (this._dropGapElement) {
      this._dropGapElement.classList.remove('drop-gap-before', 'drop-gap-after');
      this._dropGapElement = null;
    }
  }

  /**
   * Drop on a row / column / module / top-level layout node. The move is derived from the
   * tracked drop state (what the indicator showed), not from the node the event happened to
   * land on: the pointer may be in a body margin, over an invalid node whose valid ancestor is
   * the real target, or over a sibling of the boundary element.
   */
  private _onDrop(
    e: DragEvent,
    _type: 'module' | 'column' | 'row' | 'layout' | 'layout-child',
    _rowIndex: number,
    _columnIndex?: number,
    _moduleIndex?: number
  ): void {
    e.preventDefault();
    e.stopPropagation();
    if (!this._draggedItem) return;

    this._flushDragOver();
    const target = this._moveTargetFromDropState();
    if (target) this._performMove(this._draggedItem, target);
    this._finishDrag({ keepExpanded: !!target });
  }

  /** Translates the tracked drop state into a move-engine target, or null when it can't. */
  private _moveTargetFromDropState(): LayoutMoveTarget | null {
    const dragged = this._draggedItem;
    const dt = this._dropTarget;
    if (!dragged || !dt) return null;
    const draggedType = dragged.type as string;
    const moduleLike = MODULE_LIKE_DRAG_TYPES.has(draggedType);
    const edge = dt.insertEdge ?? 'before';
    const after = edge === 'after';
    const { rowIndex, columnIndex, moduleIndex, childIndex } = dt;

    switch (dt.type) {
      case 'row':
        if (draggedType === 'row') {
          return { type: 'row', rowIndex: after ? rowIndex + 1 : rowIndex };
        }
        if (draggedType === 'column') {
          // Header middle/top → first column; below the row → last column
          return after ? { type: 'row', rowIndex } : { type: 'row-inside', rowIndex };
        }
        return null;

      case 'column':
        if (columnIndex === undefined) return null;
        if (draggedType === 'column') {
          return { type: 'column', rowIndex, columnIndex: after ? columnIndex + 1 : columnIndex };
        }
        if (moduleLike) {
          return after
            ? { type: 'column', rowIndex, columnIndex } // append to the end
            : { type: 'module', rowIndex, columnIndex, moduleIndex: 0 };
        }
        return null;

      case 'module':
        if (!moduleLike || columnIndex === undefined || moduleIndex === undefined) return null;
        return {
          type: 'module',
          rowIndex,
          columnIndex,
          moduleIndex: after ? moduleIndex + 1 : moduleIndex,
        };

      case 'layout':
        if (!moduleLike || columnIndex === undefined || moduleIndex === undefined) return null;
        if (edge === 'inside') {
          return { type: 'layout-child', rowIndex, columnIndex, moduleIndex, childIndex: 0 };
        }
        return {
          type: 'module',
          rowIndex,
          columnIndex,
          moduleIndex: after ? moduleIndex + 1 : moduleIndex,
        };

      case 'layout-child':
        if (
          !moduleLike ||
          columnIndex === undefined ||
          moduleIndex === undefined ||
          childIndex === undefined ||
          !this._trackedElementIsTopLevelLayoutChild()
        ) {
          return null;
        }
        return {
          type: 'layout-child',
          rowIndex,
          columnIndex,
          moduleIndex,
          childIndex: after ? childIndex + 1 : childIndex,
        };

      case 'nested-layout':
        if (
          !moduleLike ||
          columnIndex === undefined ||
          moduleIndex === undefined ||
          childIndex === undefined ||
          !this._trackedElementIsTopLevelLayoutChild()
        ) {
          return null;
        }
        if (edge === 'inside') {
          return {
            type: 'nested-child-target',
            rowIndex,
            columnIndex,
            moduleIndex,
            layoutChildIndex: childIndex,
            childIndex: 0,
          };
        }
        return {
          type: 'layout-child',
          rowIndex,
          columnIndex,
          moduleIndex,
          childIndex: after ? childIndex + 1 : childIndex,
        };

      default:
        return null;
    }
  }

  /**
   * True when the tracked boundary element is a direct child of a top-level layout module
   * (level 2). Deeper children share the `layout-child` drop type but need their own indices.
   */
  private _trackedElementIsTopLevelLayoutChild(): boolean {
    const el = this._dropTargetElement;
    const parentNode = el?.parentElement?.closest<HTMLElement>(TREE_DROP_NODE_SELECTOR) ?? null;
    return !!parentNode && this._treeNodeDropType(parentNode) === 'layout';
  }

  /**
   * Insertion index for a drop inside a child list, honoring the tracked boundary when it is a
   * sibling of `dropNode` (the pointer can be over item N while the indicator sits before N+1).
   */
  private _childInsertIndex(dropNode: HTMLElement, fallbackChildIndex: number): number {
    const el = this._dropTargetElement;
    const after = this._dropTarget?.insertEdge === 'after';
    if (
      el &&
      el !== dropNode &&
      el.parentElement &&
      el.parentElement === dropNode.parentElement &&
      el.dataset.childIndex != null
    ) {
      const i = parseInt(el.dataset.childIndex, 10);
      return after ? i + 1 : i;
    }
    return after ? fallbackChildIndex + 1 : fallbackChildIndex;
  }

  /** When the tracked boundary sits between `containerNode`'s own children, its insert index. */
  private _bodyInsertIndex(containerNode: HTMLElement): number | null {
    const el = this._dropTargetElement;
    const body = this._ownBody(containerNode);
    if (!el || !body || el.parentElement !== body || el.dataset.childIndex == null) return null;
    const i = parseInt(el.dataset.childIndex, 10);
    return this._dropTarget?.insertEdge === 'after' ? i + 1 : i;
  }

  // Specialized drop handler for dropping ON a specific layout child in tree view (for reordering)
  private _onTreeLayoutChildDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();
    if (!this._draggedItem) return;
    this._flushDragOver();

    // Prefer what the indicator showed (it may sit on a sibling, the parent layout, or an
    // ancestor when this node itself isn't a valid target for the dragged item)
    const tracked = this._moveTargetFromDropState();
    if (tracked) {
      this._performMove(this._draggedItem, tracked);
      this._finishDrag({ keepExpanded: true });
      return;
    }
    if (!this._isValidDropTarget(this._draggedItem.type, 'layout-child')) {
      this._finishDrag({ keepExpanded: false });
      return;
    }
    this._performMove(this._draggedItem, {
      type: 'layout-child',
      rowIndex,
      columnIndex,
      moduleIndex: parentModuleIndex,
      childIndex: this._childInsertIndex(e.currentTarget as HTMLElement, childIndex),
    });
    this._finishDrag({ keepExpanded: true });
  }

  // Specialized drop handler for deep nested children (modules inside nested layouts like horizontal inside slider)
  // This is for 3-level nesting: Slider -> Horizontal -> Icon
  private _onTreeDeepNestedChildDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    childIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();
    if (!this._draggedItem) return;
    this._flushDragOver();

    const tracked = this._moveTargetFromDropState();
    if (tracked) {
      this._performMove(this._draggedItem, tracked);
      this._finishDrag({ keepExpanded: true });
      return;
    }
    if (!this._isValidDropTarget(this._draggedItem.type, 'layout-child')) {
      this._finishDrag({ keepExpanded: false });
      return;
    }

    // Use nested-child-target type to indicate dropping within a nested layout
    this._performMove(this._draggedItem, {
      type: 'nested-child-target',
      rowIndex,
      columnIndex,
      moduleIndex: parentModuleIndex,
      layoutChildIndex: nestedLayoutIndex,
      childIndex: this._childInsertIndex(e.currentTarget as HTMLElement, childIndex),
    });
    this._finishDrag({ keepExpanded: true });
  }

  // Drop ON a nested layout (e.g. horizontal inside slider) -> insert inside or reorder before/after
  private _onTreeNestedLayoutDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();
    if (!this._draggedItem) return;
    this._flushDragOver();

    const node = e.currentTarget as HTMLElement;
    const bodyIndex = this._bodyInsertIndex(node);
    const tracked = bodyIndex === null ? this._moveTargetFromDropState() : null;
    let target: LayoutMoveTarget;
    if (bodyIndex !== null) {
      // Pointer was between this nested layout's own children (indent / margin area)
      target = {
        type: 'nested-child-target',
        rowIndex,
        columnIndex,
        moduleIndex: parentModuleIndex,
        layoutChildIndex: childIndex,
        childIndex: bodyIndex,
      };
    } else if (tracked) {
      target = tracked;
    } else {
      if (!this._isValidDropTarget(this._draggedItem.type, 'nested-layout')) {
        this._finishDrag({ keepExpanded: false });
        return;
      }
      if (this._dropTarget?.insertEdge === 'inside') {
        // Header middle band — insert at the TOP of this nested layout
        target = {
          type: 'nested-child-target',
          rowIndex,
          columnIndex,
          moduleIndex: parentModuleIndex,
          layoutChildIndex: childIndex,
          childIndex: 0,
        };
      } else {
        // Reorder before/after this nested layout within the parent layout
        target = {
          type: 'layout-child',
          rowIndex,
          columnIndex,
          moduleIndex: parentModuleIndex,
          childIndex: this._childInsertIndex(node, childIndex),
        };
      }
    }

    this._performMove(this._draggedItem, target);
    this._finishDrag({ keepExpanded: true });
  }

  // Drop handler for level 4 children (modules inside Popup -> Horizontal -> Vertical)
  // Used for reordering within the same deep nested layout
  private _onTreeLevel4ChildDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();
    if (!this._draggedItem) return;
    this._flushDragOver();

    const tracked = this._moveTargetFromDropState();
    if (tracked) {
      this._performMove(this._draggedItem, tracked);
      this._finishDrag({ keepExpanded: true });
      return;
    }
    if (!this._isValidDropTarget(this._draggedItem.type, 'deep-nested-child-target')) {
      this._finishDrag({ keepExpanded: false });
      return;
    }

    this._performMove(this._draggedItem, {
      type: 'deep-nested-child-target',
      rowIndex,
      columnIndex,
      moduleIndex: parentModuleIndex,
      layoutChildIndex: nestedLayoutIndex,
      nestedChildIndex: deepLayoutIndex,
      childIndex: this._childInsertIndex(e.currentTarget as HTMLElement, childIndex),
    });
    this._finishDrag({ keepExpanded: true });
  }

  // Generic path-based drop for level 5+ (unlimited nesting)
  private _onTreePathChildDrop(e: DragEvent, parentPath: number[], childIndex: number): void {
    e.preventDefault();
    e.stopPropagation();
    if (!this._draggedItem) return;
    this._flushDragOver();

    const tracked = this._moveTargetFromDropState();
    if (tracked) {
      this._performMove(this._draggedItem, tracked);
      this._finishDrag({ keepExpanded: true });
      return;
    }
    if (!this._isValidDropTarget(this._draggedItem.type, 'path-child-target')) {
      this._finishDrag({ keepExpanded: false });
      return;
    }

    this._performMove(this._draggedItem, {
      type: 'path-child-target',
      rowIndex: parentPath[0],
      columnIndex: parentPath[1],
      parentPath: [...parentPath],
      childIndex: this._childInsertIndex(e.currentTarget as HTMLElement, childIndex),
    });
    this._finishDrag({ keepExpanded: true });
  }

  // Helper to clear temporarily expanded items (don't re-collapse after successful drop)
  private _clearDragExpandedItems(): void {
    this._dragExpandedRows.clear();
    this._dragExpandedColumns.clear();
    this._dragExpandedModules.clear();
    if (this._dragExpandTimeout) {
      clearTimeout(this._dragExpandTimeout);
      this._dragExpandTimeout = null;
    }
  }

  private _announceReorder(message: string): void {
    this._reorderAnnouncement = message;
    window.setTimeout(() => {
      if (this._reorderAnnouncement === message) this._reorderAnnouncement = '';
    }, 1500);
  }

  private _moveModuleSibling(
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    direction: 'up' | 'down'
  ): void {
    const next = moveModuleSibling(
      this._ensureLayout(),
      rowIndex,
      columnIndex,
      moduleIndex,
      direction
    );
    if (!next) return;
    this._updateLayout(next);
    const lang = this.hass?.locale?.language || 'en';
    this._announceReorder(
      localize(
        direction === 'up' ? 'editor.layout.moved_up' : 'editor.layout.moved_down',
        lang,
        direction === 'up' ? 'Moved up' : 'Moved down'
      )
    );
  }

  private _moveNestedChild(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    childIndex: number,
    direction: 'up' | 'down',
    nestedLayoutIndex?: number
  ): void {
    const next = moveNestedChildSibling(
      this._ensureLayout(),
      rowIndex,
      columnIndex,
      parentModuleIndex,
      childIndex,
      direction,
      nestedLayoutIndex
    );
    if (!next) return;
    this._updateLayout(next);
    const lang = this.hass?.locale?.language || 'en';
    this._announceReorder(
      localize(
        direction === 'up' ? 'editor.layout.moved_up' : 'editor.layout.moved_down',
        lang,
        direction === 'up' ? 'Moved up' : 'Moved down'
      )
    );
  }

  private _moveRowSibling(rowIndex: number, direction: 'up' | 'down'): void {
    const next = moveRowSibling(this._ensureLayout(), rowIndex, direction);
    if (!next) return;
    this._updateLayout(next);
    const lang = this.hass?.locale?.language || 'en';
    this._announceReorder(
      localize(
        direction === 'up' ? 'editor.layout.moved_up' : 'editor.layout.moved_down',
        lang,
        direction === 'up' ? 'Moved up' : 'Moved down'
      )
    );
  }

  private _moveColumnSibling(
    rowIndex: number,
    columnIndex: number,
    direction: 'up' | 'down'
  ): void {
    const next = moveColumnSibling(this._ensureLayout(), rowIndex, columnIndex, direction);
    if (!next) return;
    this._updateLayout(next);
    const lang = this.hass?.locale?.language || 'en';
    this._announceReorder(
      localize(
        direction === 'up' ? 'editor.layout.moved_up' : 'editor.layout.moved_down',
        lang,
        direction === 'up' ? 'Moved up' : 'Moved down'
      )
    );
  }

  private _isValidDropTarget(sourceType: string, targetType: string): boolean {
    return isValidLayoutDrop(sourceType, targetType);
  }

  private _performMove(source: any, target: any): void {
    const layout = this._ensureLayout();
    const newLayout = performLayoutMove(layout, source, target);
    // Dropping an item back where it already is must not create an undo entry
    if (JSON.stringify(newLayout) === JSON.stringify(layout)) return;
    this._updateLayout(newLayout);
  }

  // Row settings methods
  private _openRowSettings(rowIndex: number): void {
    this._selectedRowForSettings = rowIndex;
    this._showRowSettings = true;
    this.dispatchEvent(new CustomEvent('module-settings-open', { bubbles: true, composed: true }));
  }

  private _updateRow(updates: Partial<CardRow>): void {
    if (this._selectedRowForSettings === -1) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));
    const targetRow = newLayout.rows[this._selectedRowForSettings];

    // Apply updates, but DELETE properties that are set to undefined (for reset functionality)
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined) {
        delete (targetRow as any)[key];
      } else {
        (targetRow as any)[key] = value;
      }
    }

    this._updateLayout(newLayout);
  }

  // Column settings methods
  private _openColumnSettings(rowIndex: number, columnIndex: number): void {
    this._selectedColumnForSettings = { rowIndex, columnIndex };
    this._showColumnSettings = true;
    this.dispatchEvent(new CustomEvent('module-settings-open', { bubbles: true, composed: true }));
  }

  private _closeColumnSettings(): void {
    if (!this._showColumnSettings || this._isClosingColumnSettings) return;
    this._isClosingColumnSettings = true;
    window.setTimeout(() => {
      this._showColumnSettings = false;
      this._selectedColumnForSettings = null;
      this._selectedRowForLayout = -1;
      this._customSizingInput = '';
      this._customSizingValid = false;
      this._customSizingError = '';
      this._isClosingColumnSettings = false;
      this.dispatchEvent(
        new CustomEvent('module-settings-close', { bubbles: true, composed: true })
      );
      this.requestUpdate();
    }, LayoutTab.POPUP_CLOSE_ANIMATION_MS);
  }

  private _closeRowSettings(): void {
    if (!this._showRowSettings || this._isClosingRowSettings) return;
    this._isClosingRowSettings = true;
    window.setTimeout(() => {
      this._showRowSettings = false;
      this._isClosingRowSettings = false;
      this.dispatchEvent(
        new CustomEvent('module-settings-close', { bubbles: true, composed: true })
      );
      this.requestUpdate();
    }, LayoutTab.POPUP_CLOSE_ANIMATION_MS);
  }

  private _updateColumn(updates: Partial<CardColumn>): void {
    if (!this._selectedColumnForSettings) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));
    const targetColumn =
      newLayout.rows[this._selectedColumnForSettings.rowIndex].columns[
        this._selectedColumnForSettings.columnIndex
      ];

    // Apply updates, but DELETE properties that are set to undefined (for reset functionality)
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined) {
        delete (targetColumn as any)[key];
      } else {
        (targetColumn as any)[key] = value;
      }
    }

    this._updateLayout(newLayout);
  }

  private _renderModulePreview(): TemplateResult {
    if (!this._selectedModule) return html``;
    const lang = this.hass?.locale?.language || 'en';

    const { rowIndex, columnIndex, moduleIndex } = this._selectedModule;
    // Always get a fresh reference to the module from the current config
    // This ensures we're rendering the latest data, not a stale object reference
    const module =
      this.config.layout?.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[moduleIndex];

    if (!module) return html``;

    // Don't show a preview for layout container modules (horizontal, vertical, slider, etc.)
    if (this._isLayoutModule(module.type)) return html``;

    // Key by module identity + entity + breakpoint so Live Preview DOM is recreated when the
    // user binds an entity (or changes breakpoint). Avoids stale nested preview subtrees.
    let previewKey = `${module.id}:${(module as any).entity ?? ''}:${this._previewBreakpoint}`;
    // Area Summary preview depends on pin/hide lists; include them so the preview
    // remounts deterministically after changes (prevents bouncing between old/new models).
    if (module.type === 'area_summary') {
      const a = module as any;
      const pin = [...(a.pinned_entities || [])].map(String).sort().join(',');
      const hid = [...(a.hidden_entities || [])].map(String).sort().join(',');
      previewKey += `:pin:${pin}:hid:${hid}`;
    }

    return html`
      <div class="module-preview ${this._isPreviewPinned ? 'pinned' : ''}">
        <div
          role="button"
          tabindex="0"
          data-uc-activate
          class="preview-header"
          @click=${(e: Event) => {
            e.stopPropagation();
            this._togglePreviewCollapsed(e);
          }}
          @touchend=${(e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            this._togglePreviewCollapsed(e);
          }}
          style="cursor: pointer;"
          title="${localize('editor.layout.toggle_preview', lang, 'Toggle preview')}"
        >
          <div style="display: flex; align-items: center; gap: 8px;">
            <ha-icon
              role="button"
              tabindex="0"
              data-uc-activate
              class="preview-pin-icon ${this._isPreviewPinned ? 'pinned' : ''}"
              icon="${this._isPreviewPinned ? 'mdi:pin' : 'mdi:pin-outline'}"
              @click=${(e: Event) => {
                e.stopPropagation();
                this._togglePreviewPin();
              }}
              @touchend=${(e: Event) => {
                e.preventDefault();
                e.stopPropagation();
                this._togglePreviewPin();
              }}
              title="${
                this._isPreviewPinned
                  ? localize(
                      'editor.layout.unpin_preview',
                      lang,
                      'Unpin preview (scroll with content)'
                    )
                  : localize('editor.layout.pin_preview', lang, 'Pin preview (keep in view)')
              }"
            ></ha-icon>
            <span style="flex: 1;">
              ${localize('editor.layout.module_preview', lang, 'Module Preview')}
            </span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <uc-breakpoint-preview
              .selectedBreakpoint=${this._previewBreakpoint}
              @breakpoint-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                this._handlePreviewBreakpointChange(e);
              }}
              @click=${(e: Event) => e.stopPropagation()}
              @touchend=${(e: Event) => e.stopPropagation()}
            ></uc-breakpoint-preview>
            <ha-icon
              class="preview-caret"
              icon="${
                this._isCurrentModulePreviewCollapsed() ? 'mdi:chevron-down' : 'mdi:chevron-up'
              }"
            ></ha-icon>
          </div>
        </div>
        <div
          class="preview-content"
          style="display: ${this._isCurrentModulePreviewCollapsed() ? 'none' : 'block'};"
        >
          <div
            class="preview-breakpoint-container ${this._previewBreakpoint}"
            style="${this._getPreviewBreakpointStyle()}"
          >
            ${keyed(previewKey, this._renderSingleModuleWithAnimation(module))}
          </div>
        </div>
      </div>
    `;
  }

  private _togglePreviewPin(): void {
    this._isPreviewPinned = !this._isPreviewPinned;
  }

  private _handlePreviewBreakpointChange(e: CustomEvent): void {
    const { breakpoint, width } = e.detail;
    this._previewBreakpoint = breakpoint;

    // Update the module preview service so it applies breakpoint-specific design properties
    ucModulePreviewService.setPreviewBreakpoint(breakpoint);
    this._completeOnboardingStep('preview_breakpoints');

    // Trigger re-render to update all preview areas with new breakpoint styles
    this.requestUpdate();

    // Dispatch event for parent editor
    this.dispatchEvent(
      new CustomEvent('preview-breakpoint-changed', {
        detail: { breakpoint, width },
        bubbles: true,
        composed: true,
      })
    );
  }

  /**
   * Get the max-width style for current preview breakpoint
   */
  private _getPreviewBreakpointStyle(): string {
    const width = PREVIEW_WIDTHS[this._previewBreakpoint];
    if (width === null) {
      return '';
    }
    return `max-width: ${width}px; margin: 0 auto;`;
  }

  /**
   * Renders a layout module at 5th+ level of nesting (very deep)
   * Handles unlimited recursive nesting for layout modules
   */
  private _renderVeryDeepNestedLayoutModule(
    layoutModule: CardModule,
    parentRowIndex?: number,
    parentColumnIndex?: number,
    parentModuleIndex?: number,
    nestedLayoutIndex?: number,
    deepNestedIndex?: number,
    veryDeepIndex?: number
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const veryDeepLayout = layoutModule as any;
    const hasChildren = veryDeepLayout.modules && veryDeepLayout.modules.length > 0;

    const registry = getModuleRegistry();
    const metadata = registry.getModuleMetadata(layoutModule.type) || {
      icon: 'mdi:help-circle',
      title: 'Unknown',
      description: 'Unknown module type',
    };

    // Get layout title
    const isHorizontal = layoutModule.type === 'horizontal';
    const isVertical = layoutModule.type === 'vertical';
    const isStack = layoutModule.type === 'stack';
    const isAccordion = layoutModule.type === 'accordion';
    const isPopup = layoutModule.type === 'popup';
    const isSlider = layoutModule.type === 'slider';
    const isTabs = layoutModule.type === 'tabs';

    let layoutTitle = metadata.title || 'Layout';
    if (isHorizontal) {
      layoutTitle = localize('editor.layout.horizontal_layout', lang, 'Horizontal Layout');
    } else if (isVertical) {
      layoutTitle = localize('editor.layout.vertical_layout', lang, 'Vertical Layout');
    } else if (isStack) {
      layoutTitle = localize('editor.layout.stack_layout', lang, 'Stack Overlay');
    } else if (isAccordion) {
      layoutTitle = localize('editor.layout.accordion_module', lang, 'Accordion');
    } else if (isPopup) {
      layoutTitle = localize('editor.layout.popup_module', lang, 'Popup');
    } else if (isSlider) {
      layoutTitle = localize('editor.layout.slider_module', lang, 'Slider Module');
    } else if (isTabs) {
      layoutTitle = localize('editor.layout.tabs_layout', lang, 'Tabs Layout');
    }
    // A custom Module Name wins over the type label (larrysansan, Oct 28)
    layoutTitle = this._customModuleName(layoutModule) || layoutTitle;

    return html`
      <div class="nested-layout-module-container layout-module-container very-deep-nested-layout">
        <div class="nested-layout-module-header layout-module-header">
          <div class="nested-layout-module-title layout-module-title">
            <div class="nested-layout-drag-handle layout-module-drag-handle" style="opacity: 0.5;">
              <ha-icon icon="mdi:drag"></ha-icon>
            </div>
            <ha-icon icon="${metadata.icon}"></ha-icon>
            <span>${layoutTitle} (${veryDeepLayout.modules?.length || 0})</span>
          </div>
          <div class="nested-layout-module-actions layout-module-actions">
            <button
              class="layout-module-settings-btn"
              @click=${(e: Event) => {
                e.stopPropagation();
                this._openDeepNestedChildSettings(
                  parentRowIndex!,
                  parentColumnIndex!,
                  parentModuleIndex!,
                  nestedLayoutIndex!,
                  deepNestedIndex!,
                  veryDeepIndex!
                );
              }}
              @mousedown=${(e: Event) => e.stopPropagation()}
              @dragstart=${(e: Event) => e.preventDefault()}
              title="${localize('editor.layout.settings', lang, 'Settings')}"
            >
              <ha-icon icon="mdi:cog"></ha-icon>
            </button>
            <button
              class="layout-module-delete-btn"
              @click=${(e: Event) => {
                e.stopPropagation();
                this._deleteDeepNestedChildModule(
                  parentRowIndex!,
                  parentColumnIndex!,
                  parentModuleIndex!,
                  nestedLayoutIndex!,
                  deepNestedIndex!,
                  veryDeepIndex!
                );
              }}
              @mousedown=${(e: Event) => e.stopPropagation()}
              @dragstart=${(e: Event) => e.preventDefault()}
              title="${localize('editor.layout.delete', lang, 'Delete')}"
            >
              <ha-icon icon="mdi:delete"></ha-icon>
            </button>
          </div>
        </div>
        <div
          class="nested-layout-modules-container layout-modules-container"
          style="
            display: flex;
            flex-direction: column;
            gap: 0.5rem;
            min-height: 40px;
            padding: 8px;
            background: rgba(var(--rgb-primary-color), 0.05);
            border-radius: 4px;
          "
        >
          ${
            hasChildren
              ? veryDeepLayout.modules.map((child: any, childIdx: number) => {
                  const isChildLayout = this._isLayoutModule(child.type);
                  return html`
                    <div style="margin-bottom: 4px;">
                      ${
                        isChildLayout
                          ? this._renderVeryDeepNestedLayoutModule(
                              child,
                              parentRowIndex,
                              parentColumnIndex,
                              parentModuleIndex,
                              nestedLayoutIndex,
                              deepNestedIndex,
                              childIdx
                            )
                          : html`
                              <div class="layout-child-simplified-module" style="padding: 8px;">
                                <ha-icon
                                  icon="${
                                    registry.getModuleMetadata(child.type)?.icon ||
                                    'mdi:help-circle'
                                  }"
                                ></ha-icon>
                                <span>${this._getModuleDisplayName(child)}</span>
                              </div>
                            `
                      }
                    </div>
                  `;
                })
              : html`
                  <div
                    style="
                    padding: 12px;
                    text-align: center;
                    color: var(--secondary-text-color);
                    font-size: 12px;
                  "
                  >
                    ${localize('editor.layout.no_modules', lang, 'No modules')}
                  </div>
                `
          }
        </div>
      </div>
    `;
  }

  /**
   * Opens module selector for nested layout inside a tabs section
   */
  private _openTabsSectionNestedLayoutModuleSelector(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    layoutChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    this._tabsSectionNestedLayoutContext = {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      layoutChildIndex,
      parentLayoutChildIndex,
      isNested,
    };
    this._selectedRowIndex = rowIndex ?? -1;
    this._selectedColumnIndex = columnIndex ?? -1;
    this._showModuleSelector = true;
  }

  /**
   * Opens settings for a child module inside a nested layout that's inside a tabs section
   */
  private _openTabsSectionNestedLayoutChildSettings(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    layoutChildIndex?: number,
    nestedChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined ||
      nestedChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex] as any;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections) return;
    const section = tabsModule.sections[sectionIndex];
    if (!section?.modules) return;

    const layoutModule = section.modules[layoutChildIndex] as any;
    if (!layoutModule?.modules) return;

    const childModule = layoutModule.modules[nestedChildIndex];
    if (!childModule) return;

    // Store tabs context and show settings popup
    this._selectedTabsSectionChild = {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      layoutChildIndex,
      nestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    };
    this._showTabsSectionChildSettings = true;
    this._activeTabsChildTab = 'general';
    this.requestUpdate();
  }

  /**
   * Duplicates a child module inside a nested layout that's inside a tabs section
   */
  private _duplicateTabsSectionNestedLayoutChild(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    layoutChildIndex?: number,
    nestedChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined ||
      nestedChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
        moduleIndex
      ] as any;
      if (!parentLayout?.modules) return;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections) return;
    const section = tabsModule.sections[sectionIndex];
    if (!section?.modules) return;

    const layoutModule = section.modules[layoutChildIndex] as any;
    if (!layoutModule?.modules) return;

    const childModule = layoutModule.modules[nestedChildIndex];
    if (!childModule) return;

    const duplicated = JSON.parse(JSON.stringify(childModule));
    duplicated.id = `${childModule.type}_${Date.now()}`;
    layoutModule.modules.splice(nestedChildIndex + 1, 0, duplicated);

    this._updateLayout(newLayout);
  }

  /**
   * Deletes a child module inside a nested layout that's inside a tabs section
   */
  private _deleteTabsSectionNestedLayoutChild(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    layoutChildIndex?: number,
    nestedChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined ||
      nestedChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
        moduleIndex
      ] as any;
      if (!parentLayout?.modules) return;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections) return;
    const section = tabsModule.sections[sectionIndex];
    if (!section?.modules) return;

    const layoutModule = section.modules[layoutChildIndex] as any;
    if (!layoutModule?.modules) return;

    layoutModule.modules.splice(nestedChildIndex, 1);

    this._updateLayout(newLayout);
  }

  /**
   * Opens the module selector for adding a module to a tabs section
   */
  private _openTabsSectionModuleSelector(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    // Store context for when module is selected
    this._tabsSectionContext = {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      parentLayoutChildIndex,
      isNested,
    };

    // Set up the selected indices for module selector
    this._selectedRowIndex = rowIndex ?? -1;
    this._selectedColumnIndex = columnIndex ?? -1;

    // Open the module selector
    this._showModuleSelector = true;
    this.requestUpdate();
  }

  // Context storage for tabs section operations
  private _tabsSectionContext: {
    rowIndex?: number | undefined;
    columnIndex?: number | undefined;
    moduleIndex?: number | undefined;
    sectionIndex?: number | undefined;
    parentLayoutChildIndex?: number | undefined;
    isNested: boolean;
  } | null = null;

  // Context storage for nested layout inside tabs section operations
  private _tabsSectionNestedLayoutContext: {
    rowIndex?: number | undefined;
    columnIndex?: number | undefined;
    moduleIndex?: number | undefined;
    sectionIndex?: number | undefined;
    layoutChildIndex?: number | undefined;
    parentLayoutChildIndex?: number | undefined;
    isNested: boolean;
  } | null = null;

  // Context storage for deeply nested layout inside tabs section operations
  private _tabsSectionDeeplyNestedLayoutContext: {
    rowIndex?: number | undefined;
    columnIndex?: number | undefined;
    moduleIndex?: number | undefined;
    sectionIndex?: number | undefined;
    layoutChildIndex?: number | undefined;
    nestedChildIndex?: number | undefined;
    parentLayoutChildIndex?: number | undefined;
    isNested: boolean;
  } | null = null;

  // Context storage for nested tabs section (tabs inside another layout like popup)
  private _nestedTabsSectionContext: {
    rowIndex?: number | undefined;
    columnIndex?: number | undefined;
    parentModuleIndex?: number | undefined;
    nestedTabsIndex?: number | undefined;
    sectionIndex?: number | undefined;
  } | null = null;

  /**
   * Adds a module to a specific tabs section
   */
  private _addModuleToTabsSection(moduleType: string): void {
    if (!this._tabsSectionContext) return;

    const { rowIndex, columnIndex, moduleIndex, sectionIndex, parentLayoutChildIndex, isNested } =
      this._tabsSectionContext;

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      // Nested tabs inside another layout module
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      // Top-level tabs
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule || !tabsModule.sections || !tabsModule.sections[sectionIndex]) {
      return;
    }

    getModuleRegistry()
      .ensureModuleLoaded(moduleType)
      .then(() => {
        const registry = getModuleRegistry();
        const moduleHandler = registry.getModule(moduleType);
        if (!moduleHandler) return;
        const newModule = this._createModuleForAdd(moduleHandler);
        if (!tabsModule.sections[sectionIndex].modules) {
          tabsModule.sections[sectionIndex].modules = [];
        }
        tabsModule.sections[sectionIndex].modules.push(newModule);
        this._updateLayout(newLayout);
        this._tabsSectionContext = null;
        setTimeout(() => {
          this._openTabsSectionChildSettings(
            rowIndex,
            columnIndex,
            moduleIndex,
            sectionIndex,
            tabsModule.sections[sectionIndex].modules.length - 1,
            parentLayoutChildIndex,
            isNested
          );
        }, 100);
      });
  }

  /**
   * Adds a module to a tabs section inside a nested layout (like popup)
   */
  private _addModuleToNestedTabsSection(moduleType: string): void {
    if (!this._nestedTabsSectionContext) return;

    const { rowIndex, columnIndex, parentModuleIndex, nestedTabsIndex, sectionIndex } =
      this._nestedTabsSectionContext;

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      parentModuleIndex === undefined ||
      nestedTabsIndex === undefined ||
      sectionIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
      parentModuleIndex
    ] as any;
    const tabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;

    if (!tabsModule?.sections?.[sectionIndex]) {
      return;
    }

    if (!tabsModule.sections[sectionIndex].modules) {
      tabsModule.sections[sectionIndex].modules = [];
    }

    getModuleRegistry()
      .ensureModuleLoaded(moduleType)
      .then(() => {
        const registry = getModuleRegistry();
        const moduleHandler = registry.getModule(moduleType);
        let newModule: any;
        if (moduleHandler?.createDefault) {
          newModule = this._createModuleForAdd(moduleHandler);
        } else {
          newModule = { id: `${moduleType}-${Date.now()}`, type: moduleType };
        }
        tabsModule.sections[sectionIndex].modules.push(newModule);
        this._updateLayout(newLayout);
        this._nestedTabsSectionContext = null;
        setTimeout(() => {
          this._openNestedTabsSectionChildSettings(
            rowIndex,
            columnIndex,
            parentModuleIndex,
            nestedTabsIndex,
            sectionIndex,
            tabsModule.sections[sectionIndex].modules.length - 1
          );
        }, 100);
      });
  }

  /**
   * Adds a module to a nested layout inside a tabs section
   */
  private _addModuleToTabsSectionNestedLayout(moduleType: string): void {
    if (!this._tabsSectionNestedLayoutContext) return;

    const {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      layoutChildIndex,
      parentLayoutChildIndex,
      isNested,
    } = this._tabsSectionNestedLayoutContext;

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
        moduleIndex
      ] as any;
      if (!parentLayout?.modules) return;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections || !tabsModule.sections[sectionIndex]) {
      return;
    }

    const section = tabsModule.sections[sectionIndex];
    if (!section.modules) section.modules = [];

    const layoutModule = section.modules[layoutChildIndex] as any;
    if (!layoutModule) return;
    if (!layoutModule.modules) layoutModule.modules = [];

    getModuleRegistry()
      .ensureModuleLoaded(moduleType)
      .then(() => {
        const registry = getModuleRegistry();
        const moduleHandler = registry.getModule(moduleType);
        if (!moduleHandler) return;
        const newModule = this._createModuleForAdd(moduleHandler);
        layoutModule.modules.push(newModule);
        this._updateLayout(newLayout);
        this._tabsSectionNestedLayoutContext = null;
        setTimeout(() => {
          this._openTabsSectionNestedLayoutChildSettings(
            rowIndex,
            columnIndex,
            moduleIndex,
            sectionIndex,
            layoutChildIndex,
            layoutModule.modules.length - 1,
            parentLayoutChildIndex,
            isNested
          );
        }, 100);
      });
  }

  /**
   * Opens module selector for a layout module inside a nested tabs section (for tree view)
   * e.g., adding modules to a Horizontal layout that's inside a Tabs section inside a Popup
   */
  private _openNestedTabsSectionLayoutChildModuleSelector(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    layoutChildIndex: number
  ): void {
    // Store context for when module is selected
    this._nestedTabsSectionLayoutChildContext = {
      rowIndex,
      columnIndex,
      parentModuleIndex,
      nestedTabsIndex,
      sectionIndex,
      layoutChildIndex,
    };

    this._selectedRowIndex = rowIndex;
    this._selectedColumnIndex = columnIndex;
    this._showModuleSelector = true;
    this.requestUpdate();
  }

  // Context storage for nested tabs section layout child operations
  private _nestedTabsSectionLayoutChildContext: {
    rowIndex?: number | undefined;
    columnIndex?: number | undefined;
    parentModuleIndex?: number | undefined;
    nestedTabsIndex?: number | undefined;
    sectionIndex?: number | undefined;
    layoutChildIndex?: number | undefined;
  } | null = null;

  /**
   * Adds a module to a layout module inside a nested tabs section (for tree view)
   */
  private _addModuleToNestedTabsSectionLayoutChild(moduleType: string): void {
    if (!this._nestedTabsSectionLayoutChildContext) return;

    const {
      rowIndex,
      columnIndex,
      parentModuleIndex,
      nestedTabsIndex,
      sectionIndex,
      layoutChildIndex,
    } = this._nestedTabsSectionLayoutChildContext;

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      parentModuleIndex === undefined ||
      nestedTabsIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const tabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[layoutChildIndex]) {
      return;
    }

    const layoutModule = tabsModule.sections[sectionIndex].modules[layoutChildIndex];
    if (!layoutModule.modules) {
      layoutModule.modules = [];
    }

    getModuleRegistry()
      .ensureModuleLoaded(moduleType)
      .then(() => {
        const registry = getModuleRegistry();
        const moduleHandler = registry.getModule(moduleType);
        if (!moduleHandler) return;
        const newModule = this._createModuleForAdd(moduleHandler);
        layoutModule.modules.push(newModule);
        this._updateLayout(newLayout);
        this._nestedTabsSectionLayoutChildContext = null;
        setTimeout(() => {
          this._openTabsSectionNestedLayoutChildSettings(
            rowIndex,
            columnIndex,
            parentModuleIndex,
            sectionIndex,
            layoutChildIndex,
            layoutModule.modules.length - 1,
            nestedTabsIndex,
            true
          );
        }, 100);
      });
  }

  /**
   * Opens module selector for a deeply nested layout (layout inside layout inside tabs)
   */
  private _openTabsSectionDeeplyNestedLayoutModuleSelector(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    layoutChildIndex?: number,
    nestedChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    this._tabsSectionDeeplyNestedLayoutContext = {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      layoutChildIndex,
      nestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    };
    this._selectedRowIndex = rowIndex ?? -1;
    this._selectedColumnIndex = columnIndex ?? -1;
    this._showModuleSelector = true;
  }

  // Context for deeply nested layout module selectors (for tree view)
  private _deeplyNestedLayoutContext: {
    rowIndex?: number | undefined;
    columnIndex?: number | undefined;
    parentModuleIndex?: number | undefined;
    nestedLayoutIndex?: number | undefined;
    childIndex?: number | undefined;
  } | null = null;

  /**
   * Opens module selector for a deeply nested layout (layout inside layout inside column)
   */
  private _openDeeplyNestedLayoutModuleSelector(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    childIndex: number
  ): void {
    this._deeplyNestedLayoutContext = {
      rowIndex,
      columnIndex,
      parentModuleIndex,
      nestedLayoutIndex,
      childIndex,
    };
    this._selectedRowIndex = rowIndex;
    this._selectedColumnIndex = columnIndex;
    this._showModuleSelector = true;
    this.requestUpdate();
  }

  /**
   * Adds a module to a deeply nested layout (for tree view)
   */
  private _addModuleToDeeplyNestedLayout(moduleType: string): void {
    if (!this._deeplyNestedLayoutContext) return;

    const { rowIndex, columnIndex, parentModuleIndex, nestedLayoutIndex, childIndex } =
      this._deeplyNestedLayoutContext;

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      parentModuleIndex === undefined ||
      nestedLayoutIndex === undefined ||
      childIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const nestedLayout = parentLayout?.modules?.[nestedLayoutIndex] as any;
    const deepLayout = nestedLayout?.modules?.[childIndex] as any;

    if (!deepLayout) return;
    if (!deepLayout.modules) deepLayout.modules = [];

    getModuleRegistry()
      .ensureModuleLoaded(moduleType)
      .then(() => {
        const registry = getModuleRegistry();
        const moduleHandler = registry.getModule(moduleType);
        if (!moduleHandler) return;
        const newModule = this._createModuleForAdd(moduleHandler);
        deepLayout.modules.push(newModule);
        this._updateLayout(newLayout);
        this._deeplyNestedLayoutContext = null;
      });
  }

  // Context for level 4 nested layout module selectors
  private _level4NestedLayoutContext: {
    rowIndex?: number | undefined;
    columnIndex?: number | undefined;
    parentModuleIndex?: number | undefined;
    nestedLayoutIndex?: number | undefined;
    deepLayoutIndex?: number | undefined;
    childIndex?: number | undefined;
  } | null = null;

  /**
   * Opens module selector for a level 4 nested layout
   */
  private _openLevel4NestedLayoutModuleSelector(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): void {
    this._level4NestedLayoutContext = {
      rowIndex,
      columnIndex,
      parentModuleIndex,
      nestedLayoutIndex,
      deepLayoutIndex,
      childIndex,
    };
    this._selectedRowIndex = rowIndex;
    this._selectedColumnIndex = columnIndex;
    this._showModuleSelector = true;
    this.requestUpdate();
  }

  /**
   * Adds a module to a level 4 nested layout
   */
  private _addModuleToLevel4NestedLayout(moduleType: string): void {
    if (!this._level4NestedLayoutContext) return;

    const {
      rowIndex,
      columnIndex,
      parentModuleIndex,
      nestedLayoutIndex,
      deepLayoutIndex,
      childIndex,
    } = this._level4NestedLayoutContext;

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      parentModuleIndex === undefined ||
      nestedLayoutIndex === undefined ||
      deepLayoutIndex === undefined ||
      childIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const nestedLayout = parentLayout?.modules?.[nestedLayoutIndex] as any;
    const deepLayout = nestedLayout?.modules?.[deepLayoutIndex] as any;
    const level4Layout = deepLayout?.modules?.[childIndex] as any;

    if (!level4Layout) return;
    if (!level4Layout.modules) level4Layout.modules = [];

    getModuleRegistry()
      .ensureModuleLoaded(moduleType)
      .then(() => {
        const registry = getModuleRegistry();
        const moduleHandler = registry.getModule(moduleType);
        if (!moduleHandler) return;
        const newModule = this._createModuleForAdd(moduleHandler);
        level4Layout.modules.push(newModule);
        this._updateLayout(newLayout);
        this._level4NestedLayoutContext = null;
      });
  }

  /**
   * Opens settings for a level 4 child module
   */
  private _openLevel4ChildSettings(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): void {
    const layout = this._ensureLayout();
    const parentLayout = layout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const nestedLayout = parentLayout?.modules?.[nestedLayoutIndex] as any;
    const deepLayout = nestedLayout?.modules?.[deepLayoutIndex] as any;
    const childModule = deepLayout?.modules?.[childIndex];

    if (!childModule) return;

    // Store context and show settings popup
    this._selectedTabsSectionChild = {
      rowIndex,
      columnIndex,
      moduleIndex: parentModuleIndex,
      nestedLayoutIndex,
      deepLayoutIndex,
      childIndex,
      isLevel4: true,
    } as any;
    this._showTabsSectionChildSettings = true;
    this._activeTabsChildTab = 'general';
    this.dispatchEvent(new CustomEvent('module-settings-open', { bubbles: true, composed: true }));
    this.requestUpdate();
  }

  /**
   * Duplicates a level 4 child module
   */
  private _duplicateLevel4Child(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): void {
    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const nestedLayout = parentLayout?.modules?.[nestedLayoutIndex] as any;
    const deepLayout = nestedLayout?.modules?.[deepLayoutIndex] as any;

    if (!deepLayout?.modules?.[childIndex]) return;

    const childModule = deepLayout.modules[childIndex];
    const duplicated = JSON.parse(JSON.stringify(childModule));
    duplicated.id = `${childModule.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    deepLayout.modules.splice(childIndex + 1, 0, duplicated);
    this._updateLayout(newLayout);
  }

  /**
   * Deletes a level 4 child module
   */
  private _deleteLevel4Child(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): void {
    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const nestedLayout = parentLayout?.modules?.[nestedLayoutIndex] as any;
    const deepLayout = nestedLayout?.modules?.[deepLayoutIndex] as any;

    if (!deepLayout?.modules) return;

    deepLayout.modules.splice(childIndex, 1);
    this._updateLayout(newLayout);
  }

  /**
   * Copies a level 4 child module to clipboard
   */
  private _copyLevel4Child(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepLayoutIndex: number,
    childIndex: number
  ): void {
    const lang = this.hass?.locale?.language || 'en';
    const layout = this.config.layout;
    if (!layout?.rows?.[rowIndex]?.columns?.[columnIndex]?.modules?.[parentModuleIndex]) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }
    const parentLayout = layout.rows[rowIndex].columns[columnIndex].modules[
      parentModuleIndex
    ] as any;
    const nestedLayout = parentLayout?.modules?.[nestedLayoutIndex];
    const deepLayout = nestedLayout?.modules?.[deepLayoutIndex];
    const childModule = deepLayout?.modules?.[childIndex];
    if (!childModule) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }
    try {
      ucExportImportService.copyModuleToLocalStorage(childModule);
      this._hasModuleClipboard = true;
      this._showToast(
        localize('editor.layout.module_copied', lang, 'Module copied to clipboard'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
    }
  }

  /**
   * Adds a module to a deeply nested layout (layout inside layout inside tabs)
   */
  private _addModuleToTabsSectionDeeplyNestedLayout(moduleType: string): void {
    if (!this._tabsSectionDeeplyNestedLayoutContext) return;

    const {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      layoutChildIndex,
      nestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    } = this._tabsSectionDeeplyNestedLayoutContext;

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined ||
      nestedChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[layoutChildIndex]) {
      return;
    }

    // Get the layout module inside the section
    const layoutModule = tabsModule.sections[sectionIndex].modules[layoutChildIndex];
    if (!layoutModule?.modules?.[nestedChildIndex]) {
      return;
    }

    const deeplyNestedLayout = layoutModule.modules[nestedChildIndex];
    if (!deeplyNestedLayout) return;
    if (!deeplyNestedLayout.modules) deeplyNestedLayout.modules = [];

    getModuleRegistry()
      .ensureModuleLoaded(moduleType)
      .then(() => {
        const registry = getModuleRegistry();
        const moduleHandler = registry.getModule(moduleType);
        if (!moduleHandler) return;
        const newModule = this._createModuleForAdd(moduleHandler);
        deeplyNestedLayout.modules.push(newModule);
        this._updateLayout(newLayout);
        this._tabsSectionDeeplyNestedLayoutContext = null;
        setTimeout(() => {
          this._openTabsSectionDeeplyNestedLayoutChildSettings(
            rowIndex,
            columnIndex,
            moduleIndex,
            sectionIndex,
            layoutChildIndex,
            nestedChildIndex,
            deeplyNestedLayout.modules.length - 1,
            parentLayoutChildIndex,
            isNested
          );
        }, 100);
      });
  }

  /**
   * Opens settings for a child module inside a deeply nested layout
   */
  private _openTabsSectionDeeplyNestedLayoutChildSettings(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    layoutChildIndex?: number,
    nestedChildIndex?: number,
    deepNestedChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined ||
      nestedChildIndex === undefined ||
      deepNestedChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex] as any;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[layoutChildIndex]) {
      return;
    }

    const layoutModule = tabsModule.sections[sectionIndex].modules[layoutChildIndex];
    if (!layoutModule?.modules?.[nestedChildIndex]) {
      return;
    }

    const deeplyNestedLayout = layoutModule.modules[nestedChildIndex];
    if (!deeplyNestedLayout?.modules?.[deepNestedChildIndex]) {
      return;
    }

    // Store context and show settings popup
    this._selectedTabsSectionChild = {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      layoutChildIndex,
      nestedChildIndex,
      deepNestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    };
    this._showTabsSectionChildSettings = true;
    this._activeTabsChildTab = 'general';
    this.requestUpdate();
  }

  /**
   * Duplicates a child module inside a deeply nested layout
   */
  private _duplicateTabsSectionDeeplyNestedLayoutChild(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    layoutChildIndex?: number,
    nestedChildIndex?: number,
    deepNestedChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined ||
      nestedChildIndex === undefined ||
      deepNestedChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[layoutChildIndex]) {
      return;
    }

    const layoutModule = tabsModule.sections[sectionIndex].modules[layoutChildIndex];
    if (!layoutModule?.modules?.[nestedChildIndex]) {
      return;
    }

    const deeplyNestedLayout = layoutModule.modules[nestedChildIndex];
    if (!deeplyNestedLayout?.modules?.[deepNestedChildIndex]) {
      return;
    }

    // Clone the module with new ID
    const moduleToDuplicate = deeplyNestedLayout.modules[deepNestedChildIndex];
    const duplicatedModule = JSON.parse(JSON.stringify(moduleToDuplicate));
    duplicatedModule.id = `${moduleToDuplicate.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Insert after the original
    deeplyNestedLayout.modules.splice(deepNestedChildIndex + 1, 0, duplicatedModule);

    this._updateLayout(newLayout);
  }

  /**
   * Deletes a child module from a deeply nested layout
   */
  private _deleteTabsSectionDeeplyNestedLayoutChild(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    layoutChildIndex?: number,
    nestedChildIndex?: number,
    deepNestedChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      layoutChildIndex === undefined ||
      nestedChildIndex === undefined ||
      deepNestedChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[layoutChildIndex]) {
      return;
    }

    const layoutModule = tabsModule.sections[sectionIndex].modules[layoutChildIndex];
    if (!layoutModule?.modules?.[nestedChildIndex]) {
      return;
    }

    const deeplyNestedLayout = layoutModule.modules[nestedChildIndex];
    if (!deeplyNestedLayout?.modules?.[deepNestedChildIndex]) {
      return;
    }

    // Remove the module
    deeplyNestedLayout.modules.splice(deepNestedChildIndex, 1);

    this._updateLayout(newLayout);
  }

  /**
   * Opens settings for a child module in a tabs section
   * Uses a custom event to trigger the module popup in the parent editor
   */
  private _openTabsSectionChildSettings(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    childIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      childIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex] as any;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule || !tabsModule.sections || !tabsModule.sections[sectionIndex]) {
      return;
    }

    const childModule = tabsModule.sections[sectionIndex].modules?.[childIndex];
    if (!childModule) return;

    // Store tabs context and show settings popup
    this._selectedTabsSectionChild = {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      childIndex,
      parentLayoutChildIndex,
      isNested,
    };
    this._showTabsSectionChildSettings = true;
    this._activeTabsChildTab = 'general';
    this.dispatchEvent(new CustomEvent('module-settings-open', { bubbles: true, composed: true }));
    this.requestUpdate();
  }

  /**
   * Updates a child module in a tabs section (or level-4 nested layout path)
   */
  private _updateTabsSectionChild(updates: any): void {
    if (!this._selectedTabsSectionChild) return;

    const selected = this._selectedTabsSectionChild as any;
    const {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      childIndex,
      layoutChildIndex,
      nestedChildIndex,
      deepNestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    } = selected;

    if (selected.isDeepNested) {
      const layout = this._ensureLayout();
      const newLayout = JSON.parse(JSON.stringify(layout));
      const target = this._resolveDeepNestedSelection(newLayout);
      if (!target) return;
      Object.assign(target.modules[target.index], updates);
      this._updateLayout(newLayout);
      return;
    }

    if (rowIndex === undefined || columnIndex === undefined || moduleIndex === undefined) {
      return;
    }

    // Level-4 path does not use sectionIndex
    if (!selected.isLevel4 && sectionIndex === undefined) {
      if (
        childIndex === undefined &&
        (layoutChildIndex === undefined || nestedChildIndex === undefined)
      ) {
        return;
      }
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    let targetModule: any;

    if (
      selected.isLevel4 &&
      selected.nestedLayoutIndex !== undefined &&
      selected.deepLayoutIndex !== undefined &&
      selected.childIndex !== undefined
    ) {
      const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
        moduleIndex
      ] as any;
      const nestedLayout = parentLayout?.modules?.[selected.nestedLayoutIndex];
      const deepLayout = nestedLayout?.modules?.[selected.deepLayoutIndex];
      if (!deepLayout?.modules?.[selected.childIndex]) return;
      targetModule = deepLayout.modules[selected.childIndex];
    } else {
      let tabsModule: any;
      if (isNested && parentLayoutChildIndex !== undefined) {
        const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
        tabsModule = parentLayout.modules[parentLayoutChildIndex];
      } else {
        tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      }

      if (
        layoutChildIndex !== undefined &&
        nestedChildIndex !== undefined &&
        deepNestedChildIndex !== undefined
      ) {
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        const nestedLayoutModule = layoutModule?.modules?.[nestedChildIndex];
        if (!nestedLayoutModule?.modules?.[deepNestedChildIndex]) return;
        targetModule = nestedLayoutModule.modules[deepNestedChildIndex];
      } else if (layoutChildIndex !== undefined && nestedChildIndex !== undefined) {
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        if (!layoutModule?.modules?.[nestedChildIndex]) return;
        targetModule = layoutModule.modules[nestedChildIndex];
      } else if (childIndex !== undefined) {
        if (!tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex]) return;
        targetModule = tabsModule.sections[sectionIndex].modules[childIndex];
      } else {
        return;
      }
    }

    Object.assign(targetModule, updates);
    this._updateLayout(newLayout);
  }

  /**
   * Copies a child module from a tabs section to clipboard
   */
  private _copyTabsSectionChild(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    childIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    const lang = this.hass?.locale?.language || 'en';

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      childIndex === undefined
    ) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const layout = this._ensureLayout();

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex] as any;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex]) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const childModule = tabsModule.sections[sectionIndex].modules[childIndex];

    try {
      ucExportImportService.copyModuleToLocalStorage(childModule);
      this._hasModuleClipboard = true;
      this._showToast(
        localize('editor.layout.module_copied', lang, 'Module copied to clipboard'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
    }
  }

  /**
   * Handles drag start for modules inside tabs sections
   */
  private _onTabsSectionChildDragStart(
    e: DragEvent,
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    childIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    // CRITICAL: Stop propagation to prevent parent module drag handlers from firing
    e.stopPropagation();

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      childIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex] as any;
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    const moduleData = tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex];
    if (!moduleData) return;

    this._draggedItem = {
      type: 'tabs-section-child' as any,
      data: moduleData,
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      childIndex,
      parentLayoutChildIndex,
      isNested,
    } as any;

    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'tabs-section-child' }));
    }

    this._markBeingDragged(e.currentTarget as HTMLElement | null);
  }

  /**
   * Handles drag start for tabs sections in tree view (for reordering sections)
   */
  private _onTabsSectionDragStart(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number
  ): void {
    e.stopPropagation();

    const layout = this._ensureLayout();
    const tabsModule = layout.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex] as any;
    const sectionData = tabsModule?.sections?.[sectionIndex];

    if (!sectionData) return;

    this._draggedItem = {
      type: 'tabs-section' as any,
      data: sectionData,
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
    } as any;

    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'tabs-section' }));
    }

    this._markBeingDragged(e.currentTarget as HTMLElement | null);
  }

  /**
   * Handles drag enter for tabs sections in tree view
   */
  private _onTabsSectionDragEnter(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    if (!this._draggedItem) return;

    // Set drop target for visual feedback
    this._dropTarget = {
      type: 'tabs-section' as any,
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
    } as any;

    this._showTabsDropLine(e.currentTarget as HTMLElement | null);

    this.requestUpdate();
  }

  /**
   * Handles drop on tabs sections in tree view (for reordering sections)
   */
  private _onTabsSectionDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    targetSectionIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    // Reset visual feedback
    const target = e.currentTarget as HTMLElement;
    if (target) {
      target.style.borderTop = '';
    }

    // Clear all drag styles
    this._clearAllDragStyles();

    if (!this._draggedItem) return;

    const draggedItem = this._draggedItem as any;

    // Handle section reordering within the same tabs module
    if (
      draggedItem.type === 'tabs-section' &&
      draggedItem.rowIndex === rowIndex &&
      draggedItem.columnIndex === columnIndex &&
      draggedItem.moduleIndex === moduleIndex
    ) {
      const sourceSectionIndex = draggedItem.sectionIndex;

      if (sourceSectionIndex === targetSectionIndex) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      const layout = this._ensureLayout();
      const newLayout = JSON.parse(JSON.stringify(layout));
      const tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex] as any;

      if (!tabsModule?.sections) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      // Remove from source and insert at target
      const [movedSection] = tabsModule.sections.splice(sourceSectionIndex, 1);
      const adjustedTargetIndex =
        targetSectionIndex > sourceSectionIndex ? targetSectionIndex - 1 : targetSectionIndex;
      tabsModule.sections.splice(adjustedTargetIndex, 0, movedSection);

      this._updateLayout(newLayout);
    }

    this._draggedItem = null;
    this._dropTarget = null;
  }

  /**
   * Handles drag enter for child modules in tabs sections in tree view
   */
  private _onTreeTabsSectionChildDragEnter(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number,
    childIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    if (!this._draggedItem) return;

    // Set drop target for visual feedback
    this._dropTarget = {
      type: 'tabs-section-child' as any,
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      childIndex,
    } as any;

    this._showTabsDropLine(e.currentTarget as HTMLElement | null);

    this.requestUpdate();
  }

  /**
   * Handles drop on child modules in tabs sections in tree view
   */
  private _onTreeTabsSectionChildDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number,
    targetChildIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    // Reset visual feedback
    const target = e.currentTarget as HTMLElement;
    if (target) {
      target.style.borderTop = '';
    }

    // Clear all drag styles
    this._clearAllDragStyles();

    if (!this._draggedItem) return;

    // Use the existing handler
    this._handleTabsSectionChildDrop(
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      targetChildIndex,
      undefined,
      false
    );

    this._draggedItem = null;
    this._dropTarget = null;
  }

  /**
   * Whether a drop on a layout that lives in a tabs section should go *into* that layout.
   * The top quarter of the header still reorders the section; the rest of the header and the
   * layout's children area put the module inside.
   */
  private _isTabsSectionNestedLayoutInsideDrop(e: DragEvent, layoutModule: any): boolean {
    const dragged = this._draggedItem as any;
    if (!dragged || !layoutModule || layoutModule.type === 'tabs') return false;
    if (!['tabs-section-child', 'module', 'layout-child'].includes(dragged.type)) return false;

    const node = e.currentTarget as HTMLElement | null;
    const pointEl = e.target as Element | null;
    if (!node || !pointEl) return false;
    // Never into itself or into a layout inside the dragged module
    const source = this._dragSourceElement;
    if (source && (source === node || source.contains(node))) return false;

    const child = (parent: Element | undefined, cls: string) =>
      parent ? Array.from(parent.children).find(c => c.classList.contains(cls)) : undefined;
    const header = child(child(node, 'tree-node-content'), 'tree-node-header');
    if (header?.contains(pointEl)) {
      const rect = header.getBoundingClientRect();
      return e.clientY >= rect.top + rect.height * 0.25;
    }
    return !!child(node, 'tree-node-children')?.contains(pointEl);
  }

  private _onTabsSectionNestedLayoutDragOver(
    e: DragEvent,
    layoutModule: any,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number,
    childIndex: number
  ): void {
    if (!this._draggedItem) return;
    const node = e.currentTarget as HTMLElement | null;
    if (!node) return;

    if (this._isTabsSectionNestedLayoutInsideDrop(e, layoutModule)) {
      if (!node.classList.contains('drag-over')) {
        this._clearTabsDropLines();
        this.shadowRoot
          ?.querySelectorAll('.drag-over')
          .forEach(n => n.classList.remove('drag-over'));
        node.classList.add('drag-over');
        this._dropTargetOwner = node;
      }
      return;
    }

    node.classList.remove('drag-over');
    if (!node.style.borderTop) {
      this._onTreeTabsSectionChildDragEnter(
        e,
        rowIndex,
        columnIndex,
        moduleIndex,
        sectionIndex,
        childIndex
      );
    }
  }

  /** Moves the dragged module to the end of a layout that lives in a (top-level) tabs section. */
  private _onTabsSectionNestedLayoutDrop(
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number,
    layoutChildIndex: number
  ): void {
    this._clearAllDragStyles();
    const dragged = this._draggedItem as any;
    this._draggedItem = null;
    this._dropTarget = null;
    if (!dragged) return;

    const newLayout = JSON.parse(JSON.stringify(this._ensureLayout()));
    const targetLayout =
      newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex]?.sections?.[sectionIndex]
        ?.modules?.[layoutChildIndex];
    if (!targetLayout || targetLayout.type === 'tabs') return;

    const source = this._locateDraggedModule(newLayout, dragged);
    if (!source) return;
    const containsTarget = (m: any): boolean =>
      m === targetLayout ||
      (m?.modules || []).some(containsTarget) ||
      (m?.sections || []).some((s: any) => (s?.modules || []).some(containsTarget));
    if (containsTarget(source.list[source.index])) return;

    const [moved] = source.list.splice(source.index, 1);
    if (!targetLayout.modules) targetLayout.modules = [];
    targetLayout.modules.push(moved);
    this._updateLayout(newLayout);
  }

  /** The array + index a tree drag item currently lives at, within a cloned layout. */
  private _locateDraggedModule(layout: any, dragged: any): { list: any[]; index: number } | null {
    const column = layout.rows?.[dragged.rowIndex]?.columns?.[dragged.columnIndex];
    let list: any[] | undefined;
    let index: number | undefined;

    if (dragged.type === 'tabs-section-child') {
      const host = column?.modules?.[dragged.moduleIndex];
      const tabs =
        dragged.isNested && dragged.parentLayoutChildIndex !== undefined
          ? host?.modules?.[dragged.parentLayoutChildIndex]
          : host;
      list = tabs?.sections?.[dragged.sectionIndex]?.modules;
      index = dragged.childIndex;
    } else if (dragged.type === 'module' && dragged.layoutChildIndex === undefined) {
      list = column?.modules;
      index = dragged.moduleIndex;
    } else if (dragged.type === 'module' || dragged.type === 'layout-child') {
      const parentIndex = dragged.parentModuleIndex ?? dragged.moduleIndex;
      list = column?.modules?.[parentIndex]?.modules;
      index = dragged.layoutChildIndex ?? dragged.childIndex;
    }

    if (!list || index === undefined || !list[index]) return null;
    return { list, index };
  }

  /**
   * Handles drag enter for section content area (for dropping modules from other sections)
   */
  private _onTabsSectionContentDragEnter(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    if (!this._draggedItem) return;

    // Set drop target for visual feedback
    this._dropTarget = {
      type: 'tabs-section-content' as any,
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
    } as any;

    this.requestUpdate();
  }

  /**
   * Handles drop on section content area (adds module to end of section)
   */
  private _onTabsSectionContentDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number,
    sectionIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    // Reset visual feedback - remove CSS class from target and all other elements
    const target = e.currentTarget as HTMLElement;
    if (target) {
      target.classList.remove('drag-over');
    }

    // Clear ALL drag-over classes from the entire shadow DOM
    this._clearAllDragStyles();

    if (!this._draggedItem) return;

    const draggedItem = this._draggedItem as any;
    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get target tabs module
    const targetTabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[
      moduleIndex
    ] as any;

    if (!targetTabsModule?.sections?.[sectionIndex]) {
      this._draggedItem = null;
      this._dropTarget = null;
      return;
    }

    // Initialize target modules array if needed
    if (!targetTabsModule.sections[sectionIndex].modules) {
      targetTabsModule.sections[sectionIndex].modules = [];
    }

    let movedModule: any = null;

    // Handle different drag source types
    if (draggedItem.type === 'tabs-section-child') {
      // Moving from another tabs section
      const sourceTabsModule = newLayout.rows[draggedItem.rowIndex].columns[draggedItem.columnIndex]
        .modules[draggedItem.moduleIndex] as any;

      if (!sourceTabsModule?.sections?.[draggedItem.sectionIndex]?.modules) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      // Check if same section - don't do anything
      if (
        draggedItem.rowIndex === rowIndex &&
        draggedItem.columnIndex === columnIndex &&
        draggedItem.moduleIndex === moduleIndex &&
        draggedItem.sectionIndex === sectionIndex
      ) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      // Remove from source section
      [movedModule] = sourceTabsModule.sections[draggedItem.sectionIndex].modules.splice(
        draggedItem.childIndex,
        1
      );
    } else if (draggedItem.type === 'module') {
      // Moving from a column (regular module)
      const sourceColumn = newLayout.rows[draggedItem.rowIndex].columns[draggedItem.columnIndex];
      if (!sourceColumn?.modules?.[draggedItem.moduleIndex]) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      // Remove from source column
      [movedModule] = sourceColumn.modules.splice(draggedItem.moduleIndex, 1);
    } else if (draggedItem.type === 'layout-child') {
      // Moving from a layout module's children
      const sourceLayout = newLayout.rows[draggedItem.rowIndex].columns[draggedItem.columnIndex]
        .modules[draggedItem.parentModuleIndex] as any;
      if (!sourceLayout?.modules?.[draggedItem.childIndex]) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      // Remove from source layout
      [movedModule] = sourceLayout.modules.splice(draggedItem.childIndex, 1);
    } else if (draggedItem.data) {
      // New module from selector or clipboard
      movedModule = JSON.parse(JSON.stringify(draggedItem.data));
    }

    if (movedModule) {
      // Add to end of target section
      targetTabsModule.sections[sectionIndex].modules.push(movedModule);
      this._updateLayout(newLayout);
    }

    this._draggedItem = null;
    this._dropTarget = null;
  }

  /**
   * Tabs sections use a simple inline top border as their drop line. Show it on exactly one
   * node at a time and register that node as the drop-target owner so `dragleave` can clear it.
   */
  private _showTabsDropLine(target: HTMLElement | null): void {
    this._clearTabsDropLines();
    if (!target) return;
    target.style.borderTop = '2px solid var(--primary-color)';
    this._dropTargetOwner = target;
  }

  private _clearTabsDropLines(): void {
    this.shadowRoot?.querySelectorAll<HTMLElement>('[style*="border-top"]').forEach(el => {
      el.style.borderTop = '';
    });
  }

  /**
   * Clears all drag-related styles from the shadow DOM
   */
  private _clearAllDragStyles(): void {
    // Clear drag-over classes
    this.shadowRoot?.querySelectorAll('.drag-over').forEach(el => {
      el.classList.remove('drag-over');
    });

    // Clear drop-target classes
    this.shadowRoot?.querySelectorAll('.drop-target').forEach(el => {
      el.classList.remove('drop-target');
    });

    // Clear layout-drop-target classes
    this.shadowRoot?.querySelectorAll('.layout-drop-target').forEach(el => {
      el.classList.remove('layout-drop-target');
    });

    // Clear any inline opacity styles from dragged elements
    this.shadowRoot?.querySelectorAll('[style*="opacity"]').forEach(el => {
      (el as HTMLElement).style.opacity = '';
    });
    this.shadowRoot?.querySelectorAll('.being-dragged').forEach(el => {
      el.classList.remove('being-dragged');
    });
    this.removeAttribute('dragging');
    this._dragSourceElement = null;
    this._dropTargetOwner = null;

    // Clear any inline border styles from drag enter
    this.shadowRoot?.querySelectorAll('[style*="border"]').forEach(el => {
      (el as HTMLElement).style.borderTop = '';
      (el as HTMLElement).style.borderBottom = '';
    });
  }

  // ========== NESTED TABS SECTION HANDLERS (for tabs inside other layouts like popup) ==========

  /**
   * Drag start for nested tabs section
   */
  private _onNestedTabsSectionDragStart(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number
  ): void {
    e.stopPropagation();

    const layout = this._ensureLayout();
    const parentLayout = layout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const tabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;
    const sectionData = tabsModule?.sections?.[sectionIndex];

    if (!sectionData) return;

    this._draggedItem = {
      type: 'nested-tabs-section' as any,
      data: sectionData,
      rowIndex,
      columnIndex,
      parentModuleIndex,
      nestedTabsIndex,
      sectionIndex,
    } as any;

    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'nested-tabs-section' }));
    }

    this._markBeingDragged(e.currentTarget as HTMLElement | null);
  }

  /**
   * Drop handler for nested tabs section (reordering sections)
   */
  private _onNestedTabsSectionDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    targetSectionIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    this._clearAllDragStyles();

    if (!this._draggedItem) return;

    const draggedItem = this._draggedItem as any;

    // Only handle nested-tabs-section type for reordering
    if (
      draggedItem.type === 'nested-tabs-section' &&
      draggedItem.rowIndex === rowIndex &&
      draggedItem.columnIndex === columnIndex &&
      draggedItem.parentModuleIndex === parentModuleIndex &&
      draggedItem.nestedTabsIndex === nestedTabsIndex
    ) {
      const sourceSectionIndex = draggedItem.sectionIndex;

      if (sourceSectionIndex === targetSectionIndex) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      const layout = this._ensureLayout();
      const newLayout = JSON.parse(JSON.stringify(layout));
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
        parentModuleIndex
      ] as any;
      const tabsModule = parentLayout.modules[nestedTabsIndex] as any;

      if (!tabsModule?.sections) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      const [movedSection] = tabsModule.sections.splice(sourceSectionIndex, 1);
      const adjustedTargetIndex =
        targetSectionIndex > sourceSectionIndex ? targetSectionIndex - 1 : targetSectionIndex;
      tabsModule.sections.splice(adjustedTargetIndex, 0, movedSection);

      this._updateLayout(newLayout);
    }

    this._draggedItem = null;
    this._dropTarget = null;
  }

  /**
   * Drop handler for nested tabs section content (dropping modules into a section)
   */
  private _onNestedTabsSectionContentDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    this._clearAllDragStyles();

    if (!this._draggedItem) return;

    const draggedItem = this._draggedItem as any;
    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
      parentModuleIndex
    ] as any;
    const targetTabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;

    if (!targetTabsModule?.sections?.[sectionIndex]) {
      this._draggedItem = null;
      this._dropTarget = null;
      return;
    }

    if (!targetTabsModule.sections[sectionIndex].modules) {
      targetTabsModule.sections[sectionIndex].modules = [];
    }

    let movedModule: any = null;

    if (draggedItem.type === 'nested-tabs-section-child') {
      // Moving from another section in the same nested tabs
      const sourceTabsModule = newLayout.rows[draggedItem.rowIndex].columns[draggedItem.columnIndex]
        .modules[draggedItem.parentModuleIndex].modules[draggedItem.nestedTabsIndex] as any;

      if (!sourceTabsModule?.sections?.[draggedItem.sectionIndex]?.modules) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      // Check if same section
      if (
        draggedItem.rowIndex === rowIndex &&
        draggedItem.columnIndex === columnIndex &&
        draggedItem.parentModuleIndex === parentModuleIndex &&
        draggedItem.nestedTabsIndex === nestedTabsIndex &&
        draggedItem.sectionIndex === sectionIndex
      ) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      [movedModule] = sourceTabsModule.sections[draggedItem.sectionIndex].modules.splice(
        draggedItem.childIndex,
        1
      );
    } else if (draggedItem.type === 'module') {
      // Moving from a column
      const sourceColumn = newLayout.rows[draggedItem.rowIndex].columns[draggedItem.columnIndex];
      if (sourceColumn?.modules?.[draggedItem.moduleIndex]) {
        [movedModule] = sourceColumn.modules.splice(draggedItem.moduleIndex, 1);
      }
    } else if (draggedItem.data) {
      movedModule = JSON.parse(JSON.stringify(draggedItem.data));
    }

    if (movedModule) {
      targetTabsModule.sections[sectionIndex].modules.push(movedModule);
      this._updateLayout(newLayout);
    }

    this._draggedItem = null;
    this._dropTarget = null;
  }

  /**
   * Drag start for child module inside nested tabs section
   */
  private _onNestedTabsSectionChildDragStart(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    childIndex: number
  ): void {
    e.stopPropagation();

    const layout = this._ensureLayout();
    const parentLayout = layout.rows[rowIndex]?.columns[columnIndex]?.modules[
      parentModuleIndex
    ] as any;
    const tabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;
    const moduleData = tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex];

    if (!moduleData) return;

    this._draggedItem = {
      type: 'nested-tabs-section-child' as any,
      data: moduleData,
      rowIndex,
      columnIndex,
      parentModuleIndex,
      nestedTabsIndex,
      sectionIndex,
      childIndex,
    } as any;

    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'nested-tabs-section-child' }));
    }

    this._markBeingDragged(e.currentTarget as HTMLElement | null);
  }

  /**
   * Drop handler for child module inside nested tabs section
   */
  private _onNestedTabsSectionChildDrop(
    e: DragEvent,
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    targetChildIndex: number
  ): void {
    e.preventDefault();
    e.stopPropagation();

    this._clearAllDragStyles();

    if (!this._draggedItem) return;

    const draggedItem = this._draggedItem as any;

    if (draggedItem.type !== 'nested-tabs-section-child') {
      this._draggedItem = null;
      this._dropTarget = null;
      return;
    }

    // Check if reordering within same section
    if (
      draggedItem.rowIndex === rowIndex &&
      draggedItem.columnIndex === columnIndex &&
      draggedItem.parentModuleIndex === parentModuleIndex &&
      draggedItem.nestedTabsIndex === nestedTabsIndex &&
      draggedItem.sectionIndex === sectionIndex
    ) {
      const sourceChildIndex = draggedItem.childIndex;

      if (sourceChildIndex === targetChildIndex) {
        this._draggedItem = null;
        this._dropTarget = null;
        return;
      }

      const layout = this._ensureLayout();
      const newLayout = JSON.parse(JSON.stringify(layout));
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
        parentModuleIndex
      ] as any;
      const tabsModule = parentLayout.modules[nestedTabsIndex] as any;
      const modules = tabsModule.sections[sectionIndex].modules;

      const [movedModule] = modules.splice(sourceChildIndex, 1);
      let newIndex = targetChildIndex;
      if (sourceChildIndex < targetChildIndex) {
        newIndex = targetChildIndex - 1;
      }
      modules.splice(newIndex, 0, movedModule);

      this._updateLayout(newLayout);
    }

    this._draggedItem = null;
    this._dropTarget = null;
  }

  /**
   * Open module selector for nested tabs section
   */
  private _openNestedTabsSectionModuleSelector(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number
  ): void {
    this._nestedTabsSectionContext = {
      rowIndex,
      columnIndex,
      parentModuleIndex,
      nestedTabsIndex,
      sectionIndex,
    };
    this._showModuleSelector = true;
    this.requestUpdate();
  }

  /**
   * Open settings for a child module inside nested tabs section
   * Delegates to _openTabsSectionChildSettings with nested=true
   */
  private _openNestedTabsSectionChildSettings(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    childIndex: number
  ): void {
    // Use existing tabs section child settings with isNested=true
    // moduleIndex = parent layout module (e.g., popup)
    // parentLayoutChildIndex = nested tabs module index within the parent layout
    this._openTabsSectionChildSettings(
      rowIndex,
      columnIndex,
      parentModuleIndex, // The parent layout module (popup, etc.)
      sectionIndex,
      childIndex,
      nestedTabsIndex, // The tabs module index inside the parent layout
      true // isNested = true
    );
  }

  /**
   * Duplicate a child module inside nested tabs section
   */
  private _duplicateNestedTabsSectionChild(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    childIndex: number
  ): void {
    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));
    const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
      parentModuleIndex
    ] as any;
    const tabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex]) return;

    const moduleToDuplicate = tabsModule.sections[sectionIndex].modules[childIndex];
    const duplicatedModule = JSON.parse(JSON.stringify(moduleToDuplicate));

    // Generate new ID
    duplicatedModule.id = `${moduleToDuplicate.type}-${Date.now()}`;

    tabsModule.sections[sectionIndex].modules.splice(childIndex + 1, 0, duplicatedModule);
    this._updateLayout(newLayout);
  }

  /**
   * Delete a child module inside nested tabs section
   */
  private _deleteNestedTabsSectionChild(
    rowIndex: number,
    columnIndex: number,
    parentModuleIndex: number,
    nestedTabsIndex: number,
    sectionIndex: number,
    childIndex: number
  ): void {
    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));
    const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[
      parentModuleIndex
    ] as any;
    const tabsModule = parentLayout?.modules?.[nestedTabsIndex] as any;

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex]) return;

    tabsModule.sections[sectionIndex].modules.splice(childIndex, 1);
    this._updateLayout(newLayout);
  }

  /**
   * Handles drop on a specific child module within a tabs section (for reordering)
   */
  private _handleTabsSectionChildDrop(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    targetChildIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (!this._draggedItem) {
      return;
    }

    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      targetChildIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the target tabs module
    let targetTabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      targetTabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      targetTabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!targetTabsModule?.sections?.[sectionIndex]) {
      this._draggedItem = null;
      this._dropTarget = null;
      return;
    }

    // Initialize modules array if needed
    if (!targetTabsModule.sections[sectionIndex].modules) {
      targetTabsModule.sections[sectionIndex].modules = [];
    }

    const draggedItem = this._draggedItem as any;

    // Check if we're reordering within the same tabs section
    if (draggedItem.type === 'tabs-section-child') {
      const isSameTabsModule =
        draggedItem.rowIndex === rowIndex &&
        draggedItem.columnIndex === columnIndex &&
        draggedItem.moduleIndex === moduleIndex &&
        draggedItem.sectionIndex === sectionIndex &&
        draggedItem.parentLayoutChildIndex === parentLayoutChildIndex &&
        draggedItem.isNested === isNested;

      if (isSameTabsModule) {
        const sourceChildIndex = draggedItem.childIndex;

        // Don't do anything if dropping on itself
        if (sourceChildIndex === targetChildIndex) {
          this._draggedItem = null;
          this._dropTarget = null;
          return;
        }

        // Reorder within the same section
        const modules = targetTabsModule.sections[sectionIndex].modules;

        const [movedModule] = modules.splice(sourceChildIndex, 1);

        // Calculate new insertion index - INSERT BEFORE the target module
        let newIndex = targetChildIndex;

        // If we removed an item from before the target position, adjust the target index
        if (sourceChildIndex < targetChildIndex) {
          newIndex = targetChildIndex - 1;
        }

        // Insert at new position (before the target module)
        modules.splice(newIndex, 0, movedModule);

        this._updateLayout(newLayout);
        this._draggedItem = null;
        this._dropTarget = null;
        this.requestUpdate();
        return;
      }
    }

    // If not reordering within same section, handle as a move from elsewhere
    // Get the source module
    let sourceModule: any;

    if (draggedItem.type === 'tabs-section-child') {
      // Moving from a different tabs section
      let sourceTabsModule: any;
      if (draggedItem.isNested && draggedItem.parentLayoutChildIndex !== undefined) {
        const sourceParentLayout =
          newLayout.rows[draggedItem.rowIndex].columns[draggedItem.columnIndex].modules[
            draggedItem.moduleIndex
          ];
        sourceTabsModule = sourceParentLayout.modules[draggedItem.parentLayoutChildIndex];
      } else {
        sourceTabsModule =
          newLayout.rows[draggedItem.rowIndex].columns[draggedItem.columnIndex].modules[
            draggedItem.moduleIndex
          ];
      }

      if (sourceTabsModule?.sections?.[draggedItem.sectionIndex]?.modules) {
        sourceModule = sourceTabsModule.sections[draggedItem.sectionIndex].modules.splice(
          draggedItem.childIndex,
          1
        )[0];
      }
    } else if (draggedItem.layoutChildIndex !== undefined) {
      // From a layout child
      const sourceLayoutModule =
        newLayout.rows[draggedItem.rowIndex].columns[draggedItem.columnIndex].modules[
          draggedItem.moduleIndex
        ];
      if (sourceLayoutModule?.modules) {
        sourceModule = sourceLayoutModule.modules.splice(draggedItem.layoutChildIndex, 1)[0];
      }
    } else if (draggedItem.moduleIndex !== undefined) {
      // From a regular column
      sourceModule = newLayout.rows[draggedItem.rowIndex].columns[
        draggedItem.columnIndex
      ].modules.splice(draggedItem.moduleIndex, 1)[0];
    } else {
      // New module from selector
      sourceModule = JSON.parse(JSON.stringify(draggedItem.data));
    }

    if (sourceModule) {
      // Insert at the target position (before the target module)
      targetTabsModule.sections[sectionIndex].modules.splice(targetChildIndex, 0, sourceModule);
      this._updateLayout(newLayout);
    }

    this._draggedItem = null;
    this._dropTarget = null;
    this.requestUpdate();
  }

  private _onLayoutChildDragEnd(e: DragEvent): void {
    e.preventDefault();
    e.stopPropagation();

    // Reset visual feedback - apply to the container, not the drag handle
    const dragHandle = e.currentTarget as HTMLElement;
    const container = dragHandle.closest(
      '.nested-layout-module-container, .deep-nested-layout-module'
    ) as HTMLElement;
    if (container) {
      container.style.opacity = '';
      container.style.transform = '';
    }

    // Clear all drag styles globally
    this._clearAllDragStyles();

    this._draggedItem = null;
    this._dropTarget = null;
    this.requestUpdate();
  }

  // Layout module management methods
  private _openLayoutModuleSelector(
    rowIndex: number,
    columnIndex: number,
    moduleIndex: number
  ): void {
    // Set the layout module as the target for adding child modules
    this._selectedRowIndex = rowIndex;
    this._selectedColumnIndex = columnIndex;
    this._selectedLayoutModuleIndex = moduleIndex;
    this._showModuleSelector = true;
  }

  private _openNestedLayoutModuleSelector(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    // For now, we'll use a simplified approach where we temporarily modify the nested layout module
    // to act as if it's a top-level layout module for the purposes of adding children
    // This is a compromise solution that reuses the existing module selector infrastructure

    // Set the nested layout module as the target
    this._selectedRowIndex = parentRowIndex;
    this._selectedColumnIndex = parentColumnIndex;
    // Use a special encoding to indicate we're adding to a nested layout
    // We'll store the parent module index and child index in a way we can decode later
    this._selectedLayoutModuleIndex = parentModuleIndex;
    this._selectedNestedChildIndex = childIndex; // We'll need to add this state variable
    this._selectedNestedNestedChildIndex = -1; // Reset deeper nesting
    this._showModuleSelector = true;
  }

  private _openLayoutChildSettings(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    // Get the child module
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) return;

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) return;

    const layoutModule = column.modules[parentModuleIndex] as any;
    if (!layoutModule.modules || !layoutModule.modules[childIndex]) return;

    // All child modules (including external cards) now use Ultra Card child settings popup
    this._selectedLayoutChild = {
      parentRowIndex,
      parentColumnIndex,
      parentModuleIndex,
      childIndex,
    };
    // Reset nested selection when opening a direct child
    this._selectedNestedChildIndex = -1;
    this._selectedNestedNestedChildIndex = -1;
    this._showLayoutChildSettings = true;
    this.dispatchEvent(new CustomEvent('module-settings-open', { bubbles: true, composed: true }));
  }

  private _duplicateLayoutChildModule(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) return;

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) return;

    const layoutModule = column.modules[parentModuleIndex] as any;
    if (!layoutModule.modules || !layoutModule.modules[childIndex]) return;

    // Clone the child module
    const childModuleToDuplicate = layoutModule.modules[childIndex];
    const duplicatedModule = JSON.parse(JSON.stringify(childModuleToDuplicate));

    // Generate new IDs for the duplicated module and any nested content
    this._regenerateModuleIds(duplicatedModule);

    // Create new layout with the duplicated child module
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === parentRowIndex) {
          return {
            ...r,
            columns: r.columns.map((col, cIndex) => {
              if (cIndex === parentColumnIndex) {
                return {
                  ...col,
                  modules: col.modules.map((module, mIndex) => {
                    if (mIndex === parentModuleIndex) {
                      const updatedLayoutModule = module as any;
                      const newModules = [...updatedLayoutModule.modules];
                      // Insert the duplicated module right after the original
                      newModules.splice(childIndex + 1, 0, duplicatedModule);
                      return {
                        ...updatedLayoutModule,
                        modules: newModules,
                      };
                    }
                    return module;
                  }),
                };
              }
              return col;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
  }

  private _copyLayoutChildModule(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    const lang = this.hass?.locale?.language || 'en';
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const layoutModule = column.modules[parentModuleIndex] as any;
    if (!layoutModule.modules || !layoutModule.modules[childIndex]) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
      return;
    }

    const childModule = layoutModule.modules[childIndex];

    try {
      ucExportImportService.copyModuleToLocalStorage(childModule);
      this._hasModuleClipboard = true;
      this._showToast(
        localize('editor.layout.module_copied', lang, 'Module copied to clipboard'),
        'success'
      );
    } catch (error) {
      this._showToast(
        localize('editor.layout.module_copy_failed', lang, 'Failed to copy module'),
        'error'
      );
    }
  }

  private _duplicateNestedChildModule(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    nestedChildIndex: number
  ): void {
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) return;

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) return;

    const parentLayoutModule = column.modules[parentModuleIndex] as any;
    if (!parentLayoutModule.modules || !parentLayoutModule.modules[nestedLayoutIndex]) return;

    const nestedLayoutModule = parentLayoutModule.modules[nestedLayoutIndex] as any;
    if (!nestedLayoutModule.modules || !nestedLayoutModule.modules[nestedChildIndex]) return;

    // Clone the nested child module
    const childModuleToDuplicate = nestedLayoutModule.modules[nestedChildIndex];
    const duplicatedModule = JSON.parse(JSON.stringify(childModuleToDuplicate));

    // Generate new IDs for the duplicated module and any nested content
    this._regenerateModuleIds(duplicatedModule);

    // Create new layout with the duplicated nested child module
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === parentRowIndex) {
          return {
            ...r,
            columns: r.columns.map((col, cIndex) => {
              if (cIndex === parentColumnIndex) {
                return {
                  ...col,
                  modules: col.modules.map((module, mIndex) => {
                    if (mIndex === parentModuleIndex) {
                      const updatedParentLayoutModule = module as any;
                      return {
                        ...updatedParentLayoutModule,
                        modules: updatedParentLayoutModule.modules.map(
                          (nestedModule: any, nIndex: number) => {
                            if (nIndex === nestedLayoutIndex) {
                              const updatedNestedLayoutModule = nestedModule as any;
                              const newModules = [...updatedNestedLayoutModule.modules];
                              // Insert the duplicated module right after the original
                              newModules.splice(nestedChildIndex + 1, 0, duplicatedModule);
                              return {
                                ...updatedNestedLayoutModule,
                                modules: newModules,
                              };
                            }
                            return nestedModule;
                          }
                        ),
                      };
                    }
                    return module;
                  }),
                };
              }
              return col;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
  }
  private _deleteNestedChildModule(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    nestedChildIndex: number
  ): void {
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) return;

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) return;

    const parentLayoutModule = column.modules[parentModuleIndex] as any;
    if (!parentLayoutModule.modules || !parentLayoutModule.modules[nestedLayoutIndex]) return;

    const nestedLayoutModule = parentLayoutModule.modules[nestedLayoutIndex] as any;
    if (!nestedLayoutModule.modules || !nestedLayoutModule.modules[nestedChildIndex]) return;

    // Create new layout with the nested child module removed
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === parentRowIndex) {
          return {
            ...r,
            columns: r.columns.map((col, cIndex) => {
              if (cIndex === parentColumnIndex) {
                return {
                  ...col,
                  modules: col.modules.map((module, mIndex) => {
                    if (mIndex === parentModuleIndex) {
                      const updatedParentLayoutModule = module as any;
                      return {
                        ...updatedParentLayoutModule,
                        modules: updatedParentLayoutModule.modules.map(
                          (nestedModule: any, nIndex: number) => {
                            if (nIndex === nestedLayoutIndex) {
                              const updatedNestedLayoutModule = nestedModule as any;
                              const newModules = [...updatedNestedLayoutModule.modules];
                              // Remove the nested child module
                              newModules.splice(nestedChildIndex, 1);
                              return {
                                ...updatedNestedLayoutModule,
                                modules: newModules,
                              };
                            }
                            return nestedModule;
                          }
                        ),
                      };
                    }
                    return module;
                  }),
                };
              }
              return col;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
  }

  private _openNestedChildSettings(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    nestedChildIndex: number
  ): void {
    // For now, this is a placeholder - we'd need to extend the settings system
    // to handle deeply nested modules. This could reuse the existing layout child
    // settings system with an additional nesting level parameter.
    // Extend the existing layout child settings system to handle nested children
    // We'll use the existing _selectedLayoutChild but add nested indexing
    this._selectedLayoutChild = {
      parentRowIndex,
      parentColumnIndex,
      parentModuleIndex,
      childIndex: nestedLayoutIndex, // The nested layout module index
    };

    // Store the nested child index separately for deeper nesting
    this._selectedNestedChildIndex = nestedChildIndex;
    this._selectedNestedNestedChildIndex = -1;
    this._showLayoutChildSettings = true;
    this.dispatchEvent(new CustomEvent('module-settings-open', { bubbles: true, composed: true }));
  }

  /**
   * Opens settings for a child module inside a deeply nested layout (4th level)
   */
  private _openDeepNestedChildSettings(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepNestedIndex: number,
    deepChildIndex: number
  ): void {
    // Get the child module from deep nested layout
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) return;

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) return;

    const parentLayoutModule = column.modules[parentModuleIndex] as any;
    if (!parentLayoutModule.modules || !parentLayoutModule.modules[nestedLayoutIndex]) return;

    const nestedLayoutModule = parentLayoutModule.modules[nestedLayoutIndex] as any;
    if (!nestedLayoutModule.modules || !nestedLayoutModule.modules[deepNestedIndex]) return;

    const deepNestedLayoutModule = nestedLayoutModule.modules[deepNestedIndex] as any;
    if (!deepNestedLayoutModule.modules || !deepNestedLayoutModule.modules[deepChildIndex]) return;

    // Use the layout child settings system with nested indexing
    // Store the deep nested layout as the child, and track the deeper indices
    this._selectedLayoutChild = {
      parentRowIndex,
      parentColumnIndex,
      parentModuleIndex,
      childIndex: nestedLayoutIndex,
    };
    this._selectedNestedChildIndex = deepNestedIndex;
    this._selectedNestedNestedChildIndex = deepChildIndex;
    this._showLayoutChildSettings = true;
    this.dispatchEvent(new CustomEvent('module-settings-open', { bubbles: true, composed: true }));
  }

  /**
   * Duplicates a child module inside a deeply nested layout (4th level)
   */
  private _duplicateDeepNestedChildModule(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepNestedIndex: number,
    deepChildIndex: number
  ): void {
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) return;

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) return;

    const parentLayoutModule = column.modules[parentModuleIndex] as any;
    if (!parentLayoutModule.modules || !parentLayoutModule.modules[nestedLayoutIndex]) return;

    const nestedLayoutModule = parentLayoutModule.modules[nestedLayoutIndex] as any;
    if (!nestedLayoutModule.modules || !nestedLayoutModule.modules[deepNestedIndex]) return;

    const deepNestedLayoutModule = nestedLayoutModule.modules[deepNestedIndex] as any;
    if (!deepNestedLayoutModule.modules || !deepNestedLayoutModule.modules[deepChildIndex]) return;

    // Deep clone the module to duplicate
    const moduleToDuplicate = JSON.parse(
      JSON.stringify(deepNestedLayoutModule.modules[deepChildIndex])
    );

    // Regenerate IDs for the duplicated module
    this._regenerateModuleIds(moduleToDuplicate);

    // Create new layout with duplicated module
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === parentRowIndex) {
          return {
            ...r,
            columns: r.columns.map((col, cIndex) => {
              if (cIndex === parentColumnIndex) {
                return {
                  ...col,
                  modules: col.modules.map((module, mIndex) => {
                    if (mIndex === parentModuleIndex) {
                      const updatedParentLayoutModule = module as any;
                      return {
                        ...updatedParentLayoutModule,
                        modules: updatedParentLayoutModule.modules.map(
                          (nestedModule: any, nIndex: number) => {
                            if (nIndex === nestedLayoutIndex) {
                              return {
                                ...nestedModule,
                                modules: nestedModule.modules.map(
                                  (deepModule: any, dIndex: number) => {
                                    if (dIndex === deepNestedIndex) {
                                      const newModules = [...deepModule.modules];
                                      newModules.splice(deepChildIndex + 1, 0, moduleToDuplicate);
                                      return {
                                        ...deepModule,
                                        modules: newModules,
                                      };
                                    }
                                    return deepModule;
                                  }
                                ),
                              };
                            }
                            return nestedModule;
                          }
                        ),
                      };
                    }
                    return module;
                  }),
                };
              }
              return col;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
  }

  /**
   * Deletes a child module inside a deeply nested layout (4th level)
   */
  private _deleteDeepNestedChildModule(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    nestedLayoutIndex: number,
    deepNestedIndex: number,
    deepChildIndex: number
  ): void {
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) return;

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) return;

    const parentLayoutModule = column.modules[parentModuleIndex] as any;
    if (!parentLayoutModule.modules || !parentLayoutModule.modules[nestedLayoutIndex]) return;

    const nestedLayoutModule = parentLayoutModule.modules[nestedLayoutIndex] as any;
    if (!nestedLayoutModule.modules || !nestedLayoutModule.modules[deepNestedIndex]) return;

    const deepNestedLayoutModule = nestedLayoutModule.modules[deepNestedIndex] as any;
    if (!deepNestedLayoutModule.modules || !deepNestedLayoutModule.modules[deepChildIndex]) return;

    // Create new layout with the deep nested child module removed
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === parentRowIndex) {
          return {
            ...r,
            columns: r.columns.map((col, cIndex) => {
              if (cIndex === parentColumnIndex) {
                return {
                  ...col,
                  modules: col.modules.map((module, mIndex) => {
                    if (mIndex === parentModuleIndex) {
                      const updatedParentLayoutModule = module as any;
                      return {
                        ...updatedParentLayoutModule,
                        modules: updatedParentLayoutModule.modules.map(
                          (nestedModule: any, nIndex: number) => {
                            if (nIndex === nestedLayoutIndex) {
                              return {
                                ...nestedModule,
                                modules: nestedModule.modules.map(
                                  (deepModule: any, dIndex: number) => {
                                    if (dIndex === deepNestedIndex) {
                                      const newModules = [...deepModule.modules];
                                      newModules.splice(deepChildIndex, 1);
                                      return {
                                        ...deepModule,
                                        modules: newModules,
                                      };
                                    }
                                    return deepModule;
                                  }
                                ),
                              };
                            }
                            return nestedModule;
                          }
                        ),
                      };
                    }
                    return module;
                  }),
                };
              }
              return col;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
  }

  private _regenerateModuleIds(module: any): void {
    // Generate new ID for the module
    module.id = `${module.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // If this is a layout module, regenerate IDs for all nested modules
    if (
      (module.type === 'horizontal' ||
        module.type === 'vertical' ||
        module.type === 'stack' ||
        module.type === 'accordion' ||
        module.type === 'popup' ||
        module.type === 'slider' ||
        module.type === 'grid_layout' ||
        module.type === 'flip_card' ||
        module.type === 'drawer' ||
        module.type === 'scroll_row' ||
        module.type === 'state_switcher' ||
        module.type === 'linked_row') &&
      module.modules
    ) {
      module.modules.forEach((childModule: any) => {
        this._regenerateModuleIds(childModule); // Recursive for nested layouts
      });
    }

    // Handle other modules with nested content (like info modules with entities)
    if (module.type === 'info' && module.info_entities) {
      module.info_entities.forEach((entity: any) => {
        entity.id = `info-entity-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      });
    }

    if (module.type === 'icon' && module.icons) {
      module.icons.forEach((icon: any) => {
        icon.id = `icon-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      });
    }

    // Handle dropdown modules with options
    if (module.type === 'dropdown' && module.options && Array.isArray(module.options)) {
      module.options.forEach((option: any) => {
        if (option.id) {
          option.id = `dropdown-option-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        }
      });
    }

    // Handle slider control modules with bars
    if (module.type === 'slider_control' && module.bars && Array.isArray(module.bars)) {
      module.bars.forEach((bar: any) => {
        if (bar.id) {
          bar.id = `slider-bar-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        }
      });
    }
  }

  private _deleteLayoutChildModule(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    this._runDeleteWithUndo(
      () =>
        this._deleteLayoutChildModuleNow(
          parentRowIndex,
          parentColumnIndex,
          parentModuleIndex,
          childIndex
        ),
      'module_deleted',
      'Module deleted'
    );
  }

  private _deleteLayoutChildModuleNow(
    parentRowIndex: number,
    parentColumnIndex: number,
    parentModuleIndex: number,
    childIndex: number
  ): void {
    const layout = this._ensureLayout();
    const row = layout.rows[parentRowIndex];
    if (!row || !row.columns[parentColumnIndex]) return;

    const column = row.columns[parentColumnIndex];
    if (!column.modules || !column.modules[parentModuleIndex]) return;

    const layoutModule = column.modules[parentModuleIndex] as any;
    if (!layoutModule.modules || !layoutModule.modules[childIndex]) return;

    // Create new layout without the deleted child module
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === parentRowIndex) {
          return {
            ...r,
            columns: r.columns.map((col, cIndex) => {
              if (cIndex === parentColumnIndex) {
                return {
                  ...col,
                  modules: col.modules.map((module, mIndex) => {
                    if (mIndex === parentModuleIndex) {
                      const updatedLayoutModule = module as any;
                      return {
                        ...updatedLayoutModule,
                        modules: updatedLayoutModule.modules.filter(
                          (_: any, index: number) => index !== childIndex
                        ),
                      };
                    }
                    return module;
                  }),
                };
              }
              return col;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
  }

  /**
   * Converts module type names to friendly display titles
   * Example: "animated_clock" -> "Animated Clock"
   */
  private _formatModuleTypeName(moduleType: string): string {
    // Guard against undefined or null moduleType
    if (!moduleType || typeof moduleType !== 'string') {
      return 'Unknown';
    }
    return moduleType
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }

  private _getModuleSettingsTitle(module: CardModule, lang: string): string {
    // For native cards, show the friendly card name
    if (module.type === 'native_card') {
      const moduleAny = module as any;
      if (moduleAny.name) {
        return moduleAny.name;
      }
      if (moduleAny.card_type) {
        const cardInfo = ucNativeCardsService.getNativeCardInfo(moduleAny.card_type);
        if (cardInfo) {
          return cardInfo.name;
        }
        return moduleAny.card_type;
      }
      return 'Native HA Card';
    }

    // For external cards, show the friendly card name
    if (module.type === 'external_card') {
      const moduleAny = module as any;
      if (moduleAny.name) {
        return moduleAny.name; // e.g., "Bubble Card", "Mushroom Fan Card"
      }
      if (moduleAny.card_type) {
        const cardInfo = ucExternalCardsService.getCardInfo(moduleAny.card_type);
        if (cardInfo) {
          return cardInfo.name;
        }
        return moduleAny.card_type;
      }
      return '3rd Party Card';
    }

    // For other modules, use the standard pattern
    return `${localize('editor.layout.module_settings_title', lang, 'Module Settings')} - ${this._formatModuleTypeName(module.type)}`;
  }
  /** The user's Module Name (General tab), or '' when not set. */
  private _customModuleName(module: CardModule | undefined): string {
    const name = (module as { module_name?: unknown } | undefined)?.module_name;
    return typeof name === 'string' && name.trim() ? name.trim() : '';
  }

  private _getModuleDisplayName(module: CardModule): string {
    // Guard against null/undefined module or missing type
    if (!module || !module.type) {
      return 'Unknown Module';
    }

    // Check for custom module name first (for editor organization)
    const moduleAny = module as any;
    if (moduleAny.module_name && moduleAny.module_name.trim()) {
      return moduleAny.module_name;
    }

    // For external cards, use the stored name
    if (module.type === 'external_card' && module.name) {
      return module.name;
    }

    // Fallback to consistent module type names
    const lang = this.hass?.locale?.language || 'en';
    switch (module.type) {
      case 'text':
        return localize('editor.modules.text', lang, 'Text Module');
      case 'image':
        return localize('editor.modules.image', lang, 'Image Module');
      case 'icon':
        return localize('editor.modules.icon', lang, 'Icon Module');
      case 'bar':
        return localize('editor.modules.bar', lang, 'Bar Module');
      case 'info':
        return localize('editor.modules.info', lang, 'Info Module');
      case 'button':
        return localize('editor.modules.button', lang, 'Button Module');
      case 'separator':
        return localize('editor.modules.separator', lang, 'Separator Module');
      case 'markdown':
        return localize('editor.modules.markdown', lang, 'Markdown Module');
      case 'camera':
        return localize('editor.modules.camera', lang, 'Camera Module');
      case 'graphs':
        return localize('editor.modules.graphs', lang, 'Graphs Module');
      case 'external_card':
        // Check if it's a native HA card (hui-* prefix)
        if (moduleAny.card_type && moduleAny.card_type.startsWith('hui-')) {
          const cardInfo = ucNativeCardsService.getNativeCardInfo(moduleAny.card_type);
          return cardInfo?.name || moduleAny.name || 'Native HA Card';
        }
        return moduleAny.name || '3rd Party Card';
      case 'native_card':
        const nativeCardInfo = ucNativeCardsService.getNativeCardInfo(moduleAny.card_type);
        return nativeCardInfo?.name || moduleAny.name || 'Native HA Card';
      default:
        return `${this._formatModuleTypeName(module.type)} Module`;
    }
  }

  private _generateModuleInfo(module: CardModule): string {
    const moduleAny = module as any;
    const lang = this.hass?.locale?.language || 'en';

    switch (module.type) {
      case 'text':
        // Show the actual text content
        if (moduleAny.text && moduleAny.text.trim()) {
          return moduleAny.text.length > 50
            ? `${moduleAny.text.substring(0, 50)}...`
            : moduleAny.text;
        }
        return localize('editor.modules.no_text_configured', lang, 'No text configured');

      case 'image':
        // Show image name/source
        if (moduleAny.image_entity) return `Entity: ${moduleAny.image_entity}`;
        if (moduleAny.image_url) {
          const url = moduleAny.image_url;
          // Handle base64 data URLs (uploaded images)
          if (url.startsWith('data:image/')) {
            return localize('editor.modules.uploaded_image', lang, 'Uploaded image');
          }
          // Handle regular URLs
          const fileName = url.split('/').pop() || url;
          return fileName.length > 30 ? `${fileName.substring(0, 30)}...` : fileName;
        }
        if (moduleAny.image_path) {
          const path = moduleAny.image_path;
          const fileName = path.split('/').pop() || path;
          return fileName.length > 30 ? `${fileName.substring(0, 30)}...` : fileName;
        }
        return localize('editor.modules.no_image_configured', lang, 'No image configured');

      case 'icon':
        const iconCount = moduleAny.icons?.length || 0;
        if (iconCount > 1)
          return localize(
            'editor.modules.icons_configured',
            lang,
            '{count} icons configured'
          ).replace('{count}', iconCount.toString());
        if (iconCount === 1) {
          const firstIcon = moduleAny.icons[0];
          if (firstIcon?.entity) return `Entity: ${firstIcon.entity}`;
          if (firstIcon?.icon) return `Icon: ${firstIcon.icon}`;
          return 'Icon configured';
        }
        return localize('editor.modules.no_icons_configured', lang, 'No icons configured');

      case 'bar':
        // Show the entity configured for the bar
        if (moduleAny.entity) return `Entity: ${moduleAny.entity}`;
        return localize(
          'editor.modules.default_entity_suggestion',
          lang,
          'Entity: sensor.battery_level'
        ); // Default entity suggestion

      case 'info':
        // Show the entity configured for info module
        if (moduleAny.info_entities?.length) {
          const firstEntity = moduleAny.info_entities[0];
          if (firstEntity?.entity) {
            return moduleAny.info_entities.length > 1
              ? `${firstEntity.entity} + ${moduleAny.info_entities.length - 1} more`
              : `Entity: ${firstEntity.entity}`;
          }
        }
        if (moduleAny.entity) return `Entity: ${moduleAny.entity}`;
        if (moduleAny.entities?.length) return `${moduleAny.entities.length} entities configured`;
        return 'No entity configured';

      case 'button':
        // Show the actual button text (without quotes)
        if (moduleAny.button_text && moduleAny.button_text.trim()) {
          return moduleAny.button_text;
        }
        if (moduleAny.text && moduleAny.text.trim()) {
          return moduleAny.text;
        }
        if (moduleAny.label && moduleAny.label.trim()) {
          return moduleAny.label;
        }
        return 'No button text configured';

      case 'markdown':
        // Show first few words of markdown content
        const markdownContent = moduleAny.content || moduleAny.markdown_content;
        if (markdownContent && markdownContent.trim()) {
          const plainText = markdownContent.replace(/[#*`>\-\[\]]/g, '').trim();
          const words = plainText.split(' ').slice(0, 8).join(' ');
          return words.length > 40 ? `${words.substring(0, 40)}...` : words;
        }
        return 'This is a markdown module that supports italic and bold text...';

      case 'separator':
        const sepInfo = [];
        if (moduleAny.separator_style) sepInfo.push(`Style: ${moduleAny.separator_style}`);
        if (moduleAny.thickness) sepInfo.push(`${moduleAny.thickness}px thick`);
        if (moduleAny.width_percent && moduleAny.width_percent !== 100)
          sepInfo.push(`${moduleAny.width_percent}% width`);
        if (sepInfo.length > 0) return sepInfo.join(' • ');
        return 'Visual separator';

      case 'native_card':
        // Show the card type for native cards
        if (moduleAny.card_type) {
          const nativeInfo = ucNativeCardsService.getNativeCardInfo(moduleAny.card_type);
          return nativeInfo
            ? nativeInfo.description || `Native: ${nativeInfo.name}`
            : `Native: ${moduleAny.card_type}`;
        }
        return 'No card type configured';

      case 'external_card':
        // Show the card type for external cards
        if (moduleAny.card_type) {
          return `Card: ${moduleAny.card_type}`;
        }
        return 'No card type configured';

      default:
        // Try to find the most relevant info for any module
        if (moduleAny.entity) return `Entity: ${moduleAny.entity}`;
        if (moduleAny.entities?.length) return `${moduleAny.entities.length} entities`;
        if (moduleAny.value !== undefined) return `Value: ${moduleAny.value}`;
        if (moduleAny.text)
          return `Text: ${moduleAny.text.length > 20 ? moduleAny.text.substring(0, 20) + '...' : moduleAny.text}`;
        return `${this._formatModuleTypeName(module.type)} module`;
    }
  }

  /**
   * Hass for isolated module Live Preview. When the editor's `.hass` omits the bound
   * entity from `states` (split card UI / timing), use root `home-assistant.hass` so
   * previews match the entity picker (see ultra-card `_effectiveHass`).
   */
  private _hassForModulePreview(module: CardModule): HomeAssistant {
    const ha = this.hass;
    const eid = ((module as any)?.entity as string | undefined)?.trim();
    if (!eid) {
      return ha;
    }
    try {
      const root = (document.querySelector('home-assistant') as any)?.hass as
        HomeAssistant | undefined;
      const inHa = !!ha?.states?.[eid];
      const inRoot = !!root?.states?.[eid];
      if (inRoot && !inHa) {
        return root;
      }
      if (!ha && root) {
        return root;
      }
    } catch {
      /* ignore */
    }
    return ha;
  }

  private _renderSingleModuleWithAnimation(module: CardModule): TemplateResult {
    // Use centralized preview service that mirrors HA preview window behavior
    return ucModulePreviewService.renderModuleInCard(
      module,
      this._hassForModulePreview(module),
      this.config,
      {
        showLogicOverlay: true,
        onModuleEnsureRequested: () => this.requestUpdate(),
      }
    );
  }

  private _renderTabsSectionChildSettings(): TemplateResult {
    if (!this._selectedTabsSectionChild) return html``;

    const selected = this._selectedTabsSectionChild as any;
    const {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      childIndex,
      layoutChildIndex,
      nestedChildIndex,
      deepNestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    } = selected;

    const layout = this._ensureLayout();

    // Level-4 path: Column → layout (e.g. Popup) → layout → layout → leaf (no tabs/sections)
    let module: any;
    if (selected.isDeepNested) {
      module = this._resolveDeepNestedSelection(layout)?.modules[childIndex];
    } else if (
      selected.isLevel4 &&
      selected.nestedLayoutIndex !== undefined &&
      selected.deepLayoutIndex !== undefined &&
      selected.childIndex !== undefined
    ) {
      const parentLayout = layout.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex] as any;
      const nestedLayout = parentLayout?.modules?.[selected.nestedLayoutIndex];
      const deepLayout = nestedLayout?.modules?.[selected.deepLayoutIndex];
      module = deepLayout?.modules?.[selected.childIndex];
    } else {
      // Get the tabs module (or parent layout when nested)
      let tabsModule: any;
      if (isNested && parentLayoutChildIndex !== undefined) {
        const parentLayout = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex] as any;
        tabsModule = parentLayout.modules[parentLayoutChildIndex];
      } else {
        tabsModule = layout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      }

      if (
        layoutChildIndex !== undefined &&
        nestedChildIndex !== undefined &&
        deepNestedChildIndex !== undefined
      ) {
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        const nestedLayoutModule = layoutModule?.modules?.[nestedChildIndex];
        module = nestedLayoutModule?.modules?.[deepNestedChildIndex];
      } else if (layoutChildIndex !== undefined && nestedChildIndex !== undefined) {
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        module = layoutModule?.modules?.[nestedChildIndex];
      } else if (childIndex !== undefined) {
        module = tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex];
      }
    }

    if (!module) {
      return html``;
    }

    // Determine which extra tabs are supported by this module
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);
    const hasActionsTab =
      moduleHandler && typeof (moduleHandler as any).renderActionsTab === 'function';

    // Ensure active tab is valid for this module
    if (
      (this._activeTabsChildTab === 'actions' && !hasActionsTab) ||
      (this._activeTabsChildTab === 'yaml' && module.type !== 'external_card')
    ) {
      this._activeTabsChildTab = 'general';
    }

    const lang = this.hass?.locale?.language || 'en';
    return html`
      <div
        class="module-settings-panel ${this._isClosingTabsSectionChildSettings ? 'is-closing' : ''} ${this._studioSingle() ? 'studio-single' : ''}"
        @uc-open-template-cheatsheet=${(e: CustomEvent) => {
          e.stopPropagation();
          const panel = e.currentTarget as HTMLElement;
          const cs = panel.querySelector('uc-template-cheatsheet') as any;
          if (cs) {
            cs.module = e.detail?.module || 'info';
            cs.open = true;
          }
        }}
      >
        <div class="panel-header">
          <button class="panel-back-btn" @click=${() => this._closeTabsSectionChildSettings()}>
            <ha-icon icon="mdi:chevron-left"></ha-icon>
          </button>
          <h3 class="panel-title">${this._getModuleSettingsTitle(module, lang)}</h3>
          <div class="header-actions">
            <button
              class="action-button duplicate-button"
              @click=${() => {
                if (this._selectedTabsSectionChild) {
                  this._duplicateTabsSectionChildFromPopup();
                  this._closeTabsSectionChildSettings();
                }
              }}
              title="${localize('editor.layout.duplicate_module', lang, 'Duplicate Module')}"
            >
              <ha-icon icon="mdi:content-duplicate"></ha-icon>
            </button>
            <button
              class="action-button delete-button"
              @click=${() => {
                if (this._selectedTabsSectionChild) {
                  this._deleteTabsSectionChildFromPopup();
                  this._closeTabsSectionChildSettings();
                }
              }}
              title="${localize('editor.layout.delete_module', lang, 'Delete Module')}"
            >
              <ha-icon icon="mdi:delete"></ha-icon>
            </button>
          </div>
        </div>

        ${!this.isFullScreen && this._isPreviewPinned ? this._renderTabsSectionChildPreview() : ''}

        <div class="module-tabs">
          ${
            module.type === 'external_card'
              ? (() => {
                  const externalModule = module as any;
                  const isNativeCard =
                    externalModule.card_type && externalModule.card_type.startsWith('hui-');
                  const hasEditor =
                    isNativeCard || ucExternalCardsService.hasCardEditor(externalModule.card_type);
                  return hasEditor
                    ? html`
                        <button
                          class="module-tab ${
                            this._activeTabsChildTab === 'general' ? 'active' : ''
                          }"
                          @click=${() => (this._activeTabsChildTab = 'general')}
                        >
                          ${localize('editor.layout.general_tab', lang, 'General')}
                        </button>
                      `
                    : '';
                })()
              : html`
                  <button
                    class="module-tab ${this._activeTabsChildTab === 'general' ? 'active' : ''}"
                    @click=${() => (this._activeTabsChildTab = 'general')}
                  >
                    ${localize('editor.layout.general_tab', lang, 'General')}
                  </button>
                `
          }
          ${
            module.type === 'external_card'
              ? html`
                  <button
                    class="module-tab ${this._activeTabsChildTab === 'yaml' ? 'active' : ''}"
                    @click=${() => {
                      this._activeTabsChildTab = 'yaml';
                      this.requestUpdate();
                    }}
                  >
                    YAML
                  </button>
                `
              : ''
          }
          ${
            hasActionsTab
              ? html`
                  <button
                    class="module-tab ${this._activeTabsChildTab === 'actions' ? 'active' : ''}"
                    @click=${() => (this._activeTabsChildTab = 'actions')}
                  >
                    ${localize('editor.layout.actions_tab', lang, 'Actions')}
                  </button>
                `
              : ''
          }
          <button
            class="module-tab ${this._activeTabsChildTab === 'logic' ? 'active' : ''}"
            @click=${() => (this._activeTabsChildTab = 'logic')}
          >
            ${localize('editor.layout.logic_tab', lang, 'Logic')}
          </button>
          <button
            class="module-tab ${this._activeTabsChildTab === 'design' ? 'active' : ''}"
            @click=${() => (this._activeTabsChildTab = 'design')}
          >
            ${localize('editor.layout.design_tab', lang, 'Design')}
          </button>
        </div>

        <div class="module-tab-content">
          ${!this.isFullScreen && !this._isPreviewPinned ? this._renderTabsSectionChildPreview() : ''}
          ${
            this._activeTabsChildTab === 'general'
              ? module.type === 'external_card' &&
                !ucExternalCardsService.hasCardEditor((module as any).card_type)
                ? ''
                : this._renderTabsSectionChildGeneralTab(module)
              : ''
          }
          ${
            this._activeTabsChildTab === 'yaml' && module.type === 'external_card'
              ? this._renderTabsSectionChildYamlTab(module)
              : ''
          }
          ${
            this._activeTabsChildTab === 'actions' && hasActionsTab
              ? this._renderTabsSectionChildActionsTab(module)
              : ''
          }
          ${
            this._activeTabsChildTab === 'logic' ? this._renderTabsSectionChildLogicTab(module) : ''
          }
          ${
            this._activeTabsChildTab === 'design'
              ? this._renderTabsSectionChildDesignTab(module)
              : ''
          }
        </div>
        <uc-template-cheatsheet pane></uc-template-cheatsheet>
      </div>
    `;
  }

  private _renderTabsSectionChildPreview(): TemplateResult {
    if (!this._selectedTabsSectionChild) return html``;

    const {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      childIndex,
      layoutChildIndex,
      nestedChildIndex,
      deepNestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    } = this._selectedTabsSectionChild;

    const layout = this._ensureLayout();

    // Handle path-addressed children, direct children, nested layout children,
    // and deeply nested layout children
    let module: any;
    if (this._selectedTabsSectionChild.isDeepNested) {
      module = this._resolveDeepNestedSelection(layout)?.modules[childIndex!];
    } else {
      let tabsModule: any;
      if (isNested && parentLayoutChildIndex !== undefined) {
        const parentLayout = layout.rows[rowIndex]?.columns[columnIndex]?.modules[
          moduleIndex
        ] as any;
        tabsModule = parentLayout?.modules?.[parentLayoutChildIndex];
      } else {
        tabsModule = layout.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex];
      }

      if (
        layoutChildIndex !== undefined &&
        nestedChildIndex !== undefined &&
        deepNestedChildIndex !== undefined
      ) {
        // Deeply nested layout child (3 levels deep)
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        const nestedLayoutModule = layoutModule?.modules?.[nestedChildIndex];
        module = nestedLayoutModule?.modules?.[deepNestedChildIndex];
      } else if (layoutChildIndex !== undefined && nestedChildIndex !== undefined) {
        // Nested layout child
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        module = layoutModule?.modules?.[nestedChildIndex];
      } else if (childIndex !== undefined) {
        // Direct tabs section child
        module = tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex];
      }
    }

    if (!module) {
      return html``;
    }

    // Don't show a preview for layout container modules (horizontal, vertical, slider, etc.)
    if (this._isLayoutModule(module.type)) return html``;

    const lang = this.hass?.locale?.language || 'en';

    // Use the same preview wrapper as regular modules for consistent styling
    const previewContent = this._renderSingleModuleWithAnimation(module);

    return html`
      <div class="module-preview ${this._isPreviewPinned ? 'pinned' : ''}">
        <div
          role="button"
          tabindex="0"
          data-uc-activate
          class="preview-header"
          @click=${(e: Event) => {
            e.stopPropagation();
            this._togglePreviewCollapsed(e);
          }}
          @touchend=${(e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            this._togglePreviewCollapsed(e);
          }}
          style="cursor: pointer;"
          title="${localize('editor.layout.toggle_preview', lang, 'Toggle preview')}"
        >
          <div style="display: flex; align-items: center; gap: 8px;">
            <ha-icon
              role="button"
              tabindex="0"
              data-uc-activate
              class="preview-pin-icon ${this._isPreviewPinned ? 'pinned' : ''}"
              icon="${this._isPreviewPinned ? 'mdi:pin' : 'mdi:pin-outline'}"
              @click=${(e: Event) => {
                e.stopPropagation();
                this._togglePreviewPin();
              }}
              @touchend=${(e: Event) => {
                e.preventDefault();
                e.stopPropagation();
                this._togglePreviewPin();
              }}
              title="${
                this._isPreviewPinned
                  ? localize(
                      'editor.layout.unpin_preview',
                      lang,
                      'Unpin preview (scroll with content)'
                    )
                  : localize('editor.layout.pin_preview', lang, 'Pin preview (keep in view)')
              }"
            ></ha-icon>
            <span style="flex: 1;">
              ${localize('editor.layout.module_preview', lang, 'Module Preview')}
            </span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <uc-breakpoint-preview
              .selectedBreakpoint=${this._previewBreakpoint}
              @breakpoint-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                this._handlePreviewBreakpointChange(e);
              }}
              @click=${(e: Event) => e.stopPropagation()}
              @touchend=${(e: Event) => e.stopPropagation()}
            ></uc-breakpoint-preview>
            <ha-icon
              class="preview-caret"
              icon="${
                this._isCurrentModulePreviewCollapsed() ? 'mdi:chevron-down' : 'mdi:chevron-up'
              }"
            ></ha-icon>
          </div>
        </div>
        <div
          class="preview-content"
          style="display: ${this._isCurrentModulePreviewCollapsed() ? 'none' : 'block'};"
        >
          <div
            class="preview-breakpoint-container ${this._previewBreakpoint}"
            style="${this._getPreviewBreakpointStyle()}"
          >
            ${previewContent}
          </div>
        </div>
      </div>
    `;
  }

  private _renderTabsSectionChildGeneralTab(module: any): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    if (!moduleHandler || typeof moduleHandler.renderGeneralTab !== 'function') {
      return html`<div>
        ${localize(
          'editor.layout.no_general_settings',
          this.hass?.locale?.language || 'en',
          'Module does not support general settings'
        )}
      </div>`;
    }

    return this._wrapSections(
      module,
      'general',
      html`${this._renderVariantSwitcher(module, (updates: any) =>
        this._updateTabsSectionChild(updates)
      )}
      ${moduleHandler.renderGeneralTab(module, this.hass!, this.config, (updates: any) =>
        this._updateTabsSectionChild(syncGeneralEditWithDesign(module, updates))
      ) ?? html``}`
    );
  }

  private _isProUser(): boolean {
    const user = ucCloudAuthService.checkIntegrationAuth(this.hass);
    return user?.subscription?.tier === 'pro' && user?.subscription?.status === 'active';
  }

  /** "Style" chips for modules in a family (see src/modules/module-families.ts). */
  private _renderVariantSwitcher(
    module: CardModule,
    update: (updates: Partial<CardModule>) => void
  ): TemplateResult | string {
    if (!getModuleFamily(module?.type)) return '';
    return html`<uc-module-variant-switcher
      .hass=${this.hass}
      .module=${module}
      .isPro=${this._isProUser()}
      .onSwitch=${(updates: Partial<CardModule>) => update(updates)}
    ></uc-module-variant-switcher>`;
  }

  /** Makes the titled settings sections of a module editor tab collapsible. */
  private _wrapSections(module: CardModule, tab: string, content: unknown): TemplateResult {
    return html`<uc-collapsible-sections
      .moduleType=${module?.type || ''}
      .tab=${tab}
      .module=${module as unknown as Record<string, unknown>}
      .hass=${this.hass}
      >${content}</uc-collapsible-sections
    >`;
  }

  private _renderTabsSectionChildYamlTab(module: any): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    if (
      module.type === 'external_card' &&
      typeof (moduleHandler as any).renderYamlTab === 'function'
    ) {
      return (moduleHandler as any).renderYamlTab(module, this.hass!, this.config, (updates: any) =>
        this._updateTabsSectionChild(updates)
      );
    }

    return html``;
  }

  private _renderTabsSectionChildActionsTab(module: any): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    if (!moduleHandler || typeof (moduleHandler as any).renderActionsTab !== 'function') {
      return html``;
    }

    return (
      (moduleHandler as any).renderActionsTab(module, this.hass!, this.config, (updates: any) =>
        this._updateTabsSectionChild(updates)
      ) ?? html``
    );
  }

  private _renderTabsSectionChildLogicTab(module: any): TemplateResult {
    // For tabs section child modules, use _updateTabsSectionChild callback
    return GlobalLogicTab.render(module, this.hass, (updates: Partial<CardModule>) =>
      this._updateTabsSectionChild(updates)
    );
  }

  private _renderTabsSectionChildDesignTab(module: any): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    if (!moduleHandler || typeof moduleHandler.renderDesignTab !== 'function') {
      return html`<div>
        ${localize(
          'editor.layout.no_design_settings',
          this.hass?.locale?.language || 'en',
          'Module does not support design settings'
        )}
      </div>`;
    }

    return (
      moduleHandler.renderDesignTab(module, this.hass!, this.config, (updates: any) =>
        this._updateTabsSectionChild(updates)
      ) ??
      html`<div>
        ${localize(
          'editor.layout.no_design_settings',
          this.hass?.locale?.language || 'en',
          'Module does not support design settings'
        )}
      </div>`
    );
  }

  private _duplicateTabsSectionChild(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    childIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      childIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex]) {
      return;
    }

    // Clone the module
    const originalModule = tabsModule.sections[sectionIndex].modules[childIndex];
    const clonedModule = JSON.parse(JSON.stringify(originalModule));

    // Generate new ID
    clonedModule.id = `${clonedModule.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Insert after the original
    tabsModule.sections[sectionIndex].modules.splice(childIndex + 1, 0, clonedModule);

    this._updateLayout(newLayout);
  }

  private _duplicateTabsSectionChildFromPopup(): void {
    if (!this._selectedTabsSectionChild) return;

    const selected = this._selectedTabsSectionChild as any;
    if (selected.isDeepNested && selected.deepNestedPath && selected.childIndex !== undefined) {
      this._duplicateDeepNestedChild(selected.deepNestedPath, selected.childIndex);
      return;
    }
    const {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      childIndex,
      layoutChildIndex,
      nestedChildIndex,
      deepNestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    } = selected;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    let originalModule: any;
    let targetArray: any[];
    let insertIndex: number;

    if (
      selected.isLevel4 &&
      selected.nestedLayoutIndex !== undefined &&
      selected.deepLayoutIndex !== undefined &&
      selected.childIndex !== undefined
    ) {
      const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
        moduleIndex
      ] as any;
      const nestedLayout = parentLayout?.modules?.[selected.nestedLayoutIndex];
      const deepLayout = nestedLayout?.modules?.[selected.deepLayoutIndex];
      if (!deepLayout?.modules?.[selected.childIndex]) return;
      originalModule = deepLayout.modules[selected.childIndex];
      targetArray = deepLayout.modules;
      insertIndex = selected.childIndex + 1;
    } else {
      let tabsModule: any;
      if (isNested && parentLayoutChildIndex !== undefined) {
        const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
        tabsModule = parentLayout.modules[parentLayoutChildIndex];
      } else {
        tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      }

      if (
        layoutChildIndex !== undefined &&
        nestedChildIndex !== undefined &&
        deepNestedChildIndex !== undefined
      ) {
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        const nestedLayoutModule = layoutModule?.modules?.[nestedChildIndex];
        if (!nestedLayoutModule?.modules?.[deepNestedChildIndex]) return;
        originalModule = nestedLayoutModule.modules[deepNestedChildIndex];
        targetArray = nestedLayoutModule.modules;
        insertIndex = deepNestedChildIndex + 1;
      } else if (layoutChildIndex !== undefined && nestedChildIndex !== undefined) {
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        if (!layoutModule?.modules?.[nestedChildIndex]) return;
        originalModule = layoutModule.modules[nestedChildIndex];
        targetArray = layoutModule.modules;
        insertIndex = nestedChildIndex + 1;
      } else if (childIndex !== undefined) {
        if (!tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex]) return;
        originalModule = tabsModule.sections[sectionIndex].modules[childIndex];
        targetArray = tabsModule.sections[sectionIndex].modules;
        insertIndex = childIndex + 1;
      } else {
        return;
      }
    }

    const duplicatedModule = JSON.parse(JSON.stringify(originalModule));
    duplicatedModule.id = `${duplicatedModule.type}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    targetArray.splice(insertIndex, 0, duplicatedModule);
    this._updateLayout(newLayout);
  }

  private _deleteTabsSectionChild(
    rowIndex?: number,
    columnIndex?: number,
    moduleIndex?: number,
    sectionIndex?: number,
    childIndex?: number,
    parentLayoutChildIndex?: number,
    isNested: boolean = false
  ): void {
    if (
      rowIndex === undefined ||
      columnIndex === undefined ||
      moduleIndex === undefined ||
      sectionIndex === undefined ||
      childIndex === undefined
    ) {
      return;
    }

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    // Get the tabs module
    let tabsModule: any;
    if (isNested && parentLayoutChildIndex !== undefined) {
      const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      tabsModule = parentLayout.modules[parentLayoutChildIndex];
    } else {
      tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
    }

    if (!tabsModule?.sections?.[sectionIndex]?.modules) {
      return;
    }

    // Remove the module
    tabsModule.sections[sectionIndex].modules.splice(childIndex, 1);

    this._updateLayout(newLayout);
  }

  private _deleteTabsSectionChildFromPopup(): void {
    if (!this._selectedTabsSectionChild) return;

    const selected = this._selectedTabsSectionChild as any;
    if (selected.isDeepNested && selected.deepNestedPath && selected.childIndex !== undefined) {
      this._deleteDeepNestedChild(selected.deepNestedPath, selected.childIndex);
      return;
    }
    const {
      rowIndex,
      columnIndex,
      moduleIndex,
      sectionIndex,
      childIndex,
      layoutChildIndex,
      nestedChildIndex,
      deepNestedChildIndex,
      parentLayoutChildIndex,
      isNested,
    } = selected;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));

    if (
      selected.isLevel4 &&
      selected.nestedLayoutIndex !== undefined &&
      selected.deepLayoutIndex !== undefined &&
      selected.childIndex !== undefined
    ) {
      const parentLayout = newLayout.rows[rowIndex]?.columns[columnIndex]?.modules[
        moduleIndex
      ] as any;
      const nestedLayout = parentLayout?.modules?.[selected.nestedLayoutIndex];
      const deepLayout = nestedLayout?.modules?.[selected.deepLayoutIndex];
      if (!deepLayout?.modules) return;
      deepLayout.modules.splice(selected.childIndex, 1);
    } else {
      let tabsModule: any;
      if (isNested && parentLayoutChildIndex !== undefined) {
        const parentLayout = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
        tabsModule = parentLayout.modules[parentLayoutChildIndex];
      } else {
        tabsModule = newLayout.rows[rowIndex].columns[columnIndex].modules[moduleIndex];
      }

      if (
        layoutChildIndex !== undefined &&
        nestedChildIndex !== undefined &&
        deepNestedChildIndex !== undefined
      ) {
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        const nestedLayoutModule = layoutModule?.modules?.[nestedChildIndex];
        if (!nestedLayoutModule?.modules?.[deepNestedChildIndex]) return;
        nestedLayoutModule.modules.splice(deepNestedChildIndex, 1);
      } else if (layoutChildIndex !== undefined && nestedChildIndex !== undefined) {
        const section = tabsModule?.sections?.[sectionIndex];
        const layoutModule = section?.modules?.[layoutChildIndex];
        if (!layoutModule?.modules?.[nestedChildIndex]) return;
        layoutModule.modules.splice(nestedChildIndex, 1);
      } else if (childIndex !== undefined) {
        if (!tabsModule?.sections?.[sectionIndex]?.modules?.[childIndex]) return;
        tabsModule.sections[sectionIndex].modules.splice(childIndex, 1);
      } else {
        return;
      }
    }

    this._updateLayout(newLayout);
  }

  private _renderModuleSettingsPanel(): TemplateResult {
    if (!this._selectedModule) return html``;

    const { rowIndex, columnIndex, moduleIndex } = this._selectedModule;
    const module = this.config.layout?.rows[rowIndex]?.columns[columnIndex]?.modules[moduleIndex];

    if (!module) return html``;

    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);
    const hasActionsTab =
      moduleHandler && typeof (moduleHandler as any).renderActionsTab === 'function';

    if (
      (this._activeModuleTab === 'actions' && !hasActionsTab) ||
      this._activeModuleTab === 'other' ||
      (this._activeModuleTab === 'yaml' && module.type !== 'external_card')
    ) {
      this._activeModuleTab = 'general';
    }

    if (module.type === 'external_card') {
      const externalModule = module as any;
      const isNativeCard = externalModule.card_type && externalModule.card_type.startsWith('hui-');
      const hasEditor =
        isNativeCard || ucExternalCardsService.hasCardEditor(externalModule.card_type);
      if (!hasEditor && this._activeModuleTab === 'general') {
        this._activeModuleTab = 'yaml';
      }
    }

    const lang = this.hass?.locale?.language || 'en';
    return html`
      <div
        class="module-settings-panel ${this._isClosingModuleSettings ? 'is-closing' : ''} ${this._studioSingle() ? 'studio-single' : ''}"
        @uc-open-template-cheatsheet=${(e: CustomEvent) => {
          e.stopPropagation();
          const panel = e.currentTarget as HTMLElement;
          const cs = panel.querySelector('uc-template-cheatsheet') as any;
          if (cs) {
            cs.module = e.detail?.module || 'info';
            cs.open = true;
          }
        }}
      >
        <div class="panel-header">
          ${
            this._studioSingle()
              ? ''
              : html`<button
                  class="panel-back-btn"
                  @click=${() => this._closeModuleSettings()}
                  title="${localize('editor.layout.back_to_builder', lang, 'Back to builder')}"
                >
                  <ha-icon icon="mdi:chevron-left"></ha-icon>
                </button>`
          }
          <h3 class="panel-title">${this._getModuleSettingsTitle(module, lang)}</h3>
          <div class="header-actions">
            <button
              class="action-button duplicate-button"
              style=${this._studioSingle() ? 'display:none' : ''}
              @click=${() => {
                if (this._selectedModule) {
                  this._duplicateModule(
                    this._selectedModule.rowIndex,
                    this._selectedModule.columnIndex,
                    this._selectedModule.moduleIndex
                  );
                  this._closeModuleSettings();
                }
              }}
              title="${localize('editor.layout.duplicate_module', lang, 'Duplicate Module')}"
            >
              <ha-icon icon="mdi:content-duplicate"></ha-icon>
            </button>
            <button
              class="action-button delete-button"
              style=${this._studioSingle() ? 'display:none' : ''}
              @click=${() => {
                if (this._selectedModule) {
                  this._deleteModule(
                    this._selectedModule.rowIndex,
                    this._selectedModule.columnIndex,
                    this._selectedModule.moduleIndex
                  );
                  this._closeModuleSettings();
                }
              }}
              title="${localize('editor.layout.delete_module', lang, 'Delete Module')}"
            >
              <ha-icon icon="mdi:delete"></ha-icon>
            </button>
          </div>
        </div>

        <div class="module-tabs">
          ${
            module.type === 'external_card'
              ? (() => {
                  const externalModule = module as any;
                  const isNativeCard =
                    externalModule.card_type && externalModule.card_type.startsWith('hui-');
                  const hasEditor =
                    isNativeCard || ucExternalCardsService.hasCardEditor(externalModule.card_type);
                  return hasEditor
                    ? html`
                        <button
                          class="module-tab ${this._activeModuleTab === 'general' ? 'active' : ''}"
                          @click=${() => (this._activeModuleTab = 'general')}
                        >
                          ${localize('editor.layout.general_tab', lang, 'General')}
                        </button>
                      `
                    : '';
                })()
              : html`
                  <button
                    class="module-tab ${this._activeModuleTab === 'general' ? 'active' : ''}"
                    @click=${() => (this._activeModuleTab = 'general')}
                  >
                    ${localize('editor.layout.general_tab', lang, 'General')}
                  </button>
                `
          }
          ${
            module.type === 'external_card'
              ? html`
                  <button
                    class="module-tab ${this._activeModuleTab === 'yaml' ? 'active' : ''}"
                    @click=${() => {
                      this._activeModuleTab = 'yaml';
                      this.requestUpdate();
                    }}
                  >
                    YAML
                  </button>
                `
              : ''
          }
          ${
            hasActionsTab
              ? html`
                  <button
                    class="module-tab ${this._activeModuleTab === 'actions' ? 'active' : ''}"
                    @click=${() => (this._activeModuleTab = 'actions')}
                  >
                    ${localize('editor.layout.actions_tab', lang, 'Actions')}
                  </button>
                `
              : ''
          }
          <button
            class="module-tab ${this._activeModuleTab === 'logic' ? 'active' : ''}"
            @click=${() => (this._activeModuleTab = 'logic')}
          >
            ${localize('editor.layout.logic_tab', lang, 'Logic')}
          </button>
          <button
            class="module-tab ${this._activeModuleTab === 'design' ? 'active' : ''}"
            @click=${() => (this._activeModuleTab = 'design')}
          >
            ${localize('editor.layout.design_tab', lang, 'Design')}
          </button>
        </div>

        <div class="module-tab-content">
          ${
            this._activeModuleTab === 'general'
              ? module.type === 'external_card' &&
                !ucExternalCardsService.hasCardEditor((module as any).card_type)
                ? ''
                : this._wrapSections(module, 'general', this._renderGeneralTab(module))
              : ''
          }
          ${
            this._activeModuleTab === 'yaml' && module.type === 'external_card'
              ? this._renderYamlTab(module)
              : ''
          }
          ${
            this._activeModuleTab === 'actions' && hasActionsTab
              ? this._wrapSections(module, 'actions', this._renderActionsTab(module))
              : ''
          }
          ${this._activeModuleTab === 'logic' ? this._renderModuleLogicTab(module) : ''}
          ${this._activeModuleTab === 'design' || (this._activeModuleTab === 'layout' && this._studioSingle()) ? this._renderDesignTab(module) : ''}
        </div>
        <uc-template-cheatsheet pane></uc-template-cheatsheet>
      </div>
    `;
  }

  private _renderLayoutChildPreview(): TemplateResult {
    if (!this._selectedLayoutChild) return html``;

    const { parentRowIndex, parentColumnIndex, parentModuleIndex, childIndex } =
      this._selectedLayoutChild;

    const layout = this._ensureLayout();
    const parentRow = layout.rows[parentRowIndex];
    if (!parentRow || !parentRow.columns[parentColumnIndex]) return html``;
    const parentColumn = parentRow.columns[parentColumnIndex];
    if (!parentColumn.modules || !parentColumn.modules[parentModuleIndex]) return html``;
    const layoutModule = parentColumn.modules[parentModuleIndex] as any;

    let childModule: any;
    if (this._selectedNestedNestedChildIndex >= 0 && this._selectedNestedChildIndex >= 0) {
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return html``;
      const nestedLayoutModule = layoutModule.modules[childIndex] as any;
      if (
        !nestedLayoutModule.modules ||
        !nestedLayoutModule.modules[this._selectedNestedChildIndex]
      )
        return html``;
      const deepLayoutModule = nestedLayoutModule.modules[this._selectedNestedChildIndex] as any;
      if (
        !deepLayoutModule.modules ||
        !deepLayoutModule.modules[this._selectedNestedNestedChildIndex]
      )
        return html``;
      childModule = deepLayoutModule.modules[this._selectedNestedNestedChildIndex];
    } else if (this._selectedNestedChildIndex >= 0) {
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return html``;
      const nestedLayoutModule = layoutModule.modules[childIndex] as any;
      if (
        !nestedLayoutModule.modules ||
        !nestedLayoutModule.modules[this._selectedNestedChildIndex]
      )
        return html``;
      childModule = nestedLayoutModule.modules[this._selectedNestedChildIndex];
    } else {
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return html``;
      childModule = layoutModule.modules[childIndex];
    }

    if (!childModule) return html``;

    // Don't show a preview for layout container modules (horizontal, vertical, slider, etc.)
    if (this._isLayoutModule(childModule.type)) return html``;

    return this._renderModulePreviewBlock(childModule);
  }

  private _renderModulePreviewBlock(module: any): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    return html`
      <div class="module-preview ${this._isPreviewPinned ? 'pinned' : ''}">
        <div
          role="button"
          tabindex="0"
          data-uc-activate
          class="preview-header"
          @click=${(e: Event) => {
            e.stopPropagation();
            this._togglePreviewCollapsed(e);
          }}
          @touchend=${(e: Event) => {
            e.preventDefault();
            e.stopPropagation();
            this._togglePreviewCollapsed(e);
          }}
          style="cursor: pointer;"
          title="${localize('editor.layout.toggle_preview', lang, 'Toggle preview')}"
        >
          <div style="display: flex; align-items: center; gap: 8px;">
            <ha-icon
              role="button"
              tabindex="0"
              data-uc-activate
              class="preview-pin-icon ${this._isPreviewPinned ? 'pinned' : ''}"
              icon="${this._isPreviewPinned ? 'mdi:pin' : 'mdi:pin-outline'}"
              @click=${(e: Event) => {
                e.stopPropagation();
                this._togglePreviewPin();
              }}
              @touchend=${(e: Event) => {
                e.preventDefault();
                e.stopPropagation();
                this._togglePreviewPin();
              }}
              title="${
                this._isPreviewPinned
                  ? localize(
                      'editor.layout.unpin_preview',
                      lang,
                      'Unpin preview (scroll with content)'
                    )
                  : localize('editor.layout.pin_preview', lang, 'Pin preview (keep in view)')
              }"
            ></ha-icon>
            <span style="flex: 1;">
              ${localize('editor.layout.module_preview', lang, 'Module Preview')}
            </span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <uc-breakpoint-preview
              .selectedBreakpoint=${this._previewBreakpoint}
              @breakpoint-changed=${(e: CustomEvent) => {
                e.stopPropagation();
                this._handlePreviewBreakpointChange(e);
              }}
              @click=${(e: Event) => e.stopPropagation()}
              @touchend=${(e: Event) => e.stopPropagation()}
            ></uc-breakpoint-preview>
            <ha-icon
              class="preview-caret"
              icon="${
                this._isCurrentModulePreviewCollapsed() ? 'mdi:chevron-down' : 'mdi:chevron-up'
              }"
            ></ha-icon>
          </div>
        </div>
        <div
          class="preview-content"
          style="display: ${this._isCurrentModulePreviewCollapsed() ? 'none' : 'block'};"
        >
          <div
            class="preview-breakpoint-container ${this._previewBreakpoint}"
            style="${this._getPreviewBreakpointStyle()}"
          >
            ${this._renderSingleModuleWithAnimation(module)}
          </div>
        </div>
      </div>
    `;
  }

  private _renderActiveModulePreviewForFullscreen(): TemplateResult {
    if (
      (this._showLayoutChildSettings || this._isClosingLayoutChildSettings) &&
      this._selectedLayoutChild
    ) {
      return this._renderLayoutChildPreview();
    }
    if (
      (this._showTabsSectionChildSettings || this._isClosingTabsSectionChildSettings) &&
      this._selectedTabsSectionChild
    ) {
      return this._renderTabsSectionChildPreview();
    }
    if ((this._showModuleSettings || this._isClosingModuleSettings) && this._selectedModule) {
      return this._renderModulePreview();
    }
    return html``;
  }

  private _renderLayoutChildSettings(): TemplateResult {
    if (!this._selectedLayoutChild) return html``;

    const { parentRowIndex, parentColumnIndex, parentModuleIndex, childIndex } =
      this._selectedLayoutChild;

    // Get the child module from the layout
    const layout = this._ensureLayout();
    const parentRow = layout.rows[parentRowIndex];
    if (!parentRow || !parentRow.columns[parentColumnIndex]) return html``;

    const parentColumn = parentRow.columns[parentColumnIndex];
    if (!parentColumn.modules || !parentColumn.modules[parentModuleIndex]) return html``;

    const layoutModule = parentColumn.modules[parentModuleIndex] as any;

    let childModule: any;

    // Check if we're accessing a deeply nested child module (4th level: module inside layout inside layout inside layout)
    if (this._selectedNestedNestedChildIndex >= 0 && this._selectedNestedChildIndex >= 0) {
      // We're accessing a deeply nested child module (4th level)
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return html``;

      const nestedLayoutModule = layoutModule.modules[childIndex] as any;
      if (
        !nestedLayoutModule.modules ||
        !nestedLayoutModule.modules[this._selectedNestedChildIndex]
      )
        return html``;

      const deepNestedLayoutModule = nestedLayoutModule.modules[
        this._selectedNestedChildIndex
      ] as any;
      if (
        !deepNestedLayoutModule.modules ||
        !deepNestedLayoutModule.modules[this._selectedNestedNestedChildIndex]
      )
        return html``;

      childModule = deepNestedLayoutModule.modules[this._selectedNestedNestedChildIndex];
    } else if (this._selectedNestedChildIndex >= 0) {
      // We're accessing a nested child module (3rd level)
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return html``;

      const nestedLayoutModule = layoutModule.modules[childIndex] as any;
      if (
        !nestedLayoutModule.modules ||
        !nestedLayoutModule.modules[this._selectedNestedChildIndex]
      )
        return html``;

      childModule = nestedLayoutModule.modules[this._selectedNestedChildIndex];
    } else {
      // Regular layout child module access (2nd level)
      if (!layoutModule.modules || !layoutModule.modules[childIndex]) return html``;

      childModule = layoutModule.modules[childIndex];
    }

    // Determine which extra tabs are supported by this module
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(childModule.type);
    const hasActionsTab =
      moduleHandler && typeof (moduleHandler as any).renderActionsTab === 'function';
    // Globally disable the legacy "Other" tab across modules (child module editor)

    // Ensure active tab is valid for this module
    if (
      (this._activeModuleTab === 'actions' && !hasActionsTab) ||
      this._activeModuleTab === 'other' ||
      (this._activeModuleTab === 'yaml' && childModule.type !== 'external_card')
    ) {
      this._activeModuleTab = 'general';
    }

    // For external cards, check if card has editor and default tab accordingly
    if (childModule.type === 'external_card') {
      const hasEditor = ucExternalCardsService.hasCardEditor((childModule as any).card_type);

      // If no editor, default to YAML (only if on an invalid tab)
      if (!hasEditor && this._activeModuleTab === 'general') {
        this._activeModuleTab = 'yaml';
      }
    }

    const lang = this.hass?.locale?.language || 'en';
    return html`
      <div
        class="module-settings-panel ${this._isClosingLayoutChildSettings ? 'is-closing' : ''} ${this._studioSingle() ? 'studio-single' : ''}"
        @uc-open-template-cheatsheet=${(e: CustomEvent) => {
          e.stopPropagation();
          const panel = e.currentTarget as HTMLElement;
          const cs = panel.querySelector('uc-template-cheatsheet') as any;
          if (cs) {
            cs.module = e.detail?.module || 'info';
            cs.open = true;
          }
        }}
      >
        <div class="panel-header">
          <button class="panel-back-btn" @click=${() => this._closeLayoutChildSettings()}>
            <ha-icon icon="mdi:chevron-left"></ha-icon>
          </button>
          <h3 class="panel-title">
            ${localize('editor.layout.child_module_settings_title', lang, 'Child Module Settings')}
            -
            ${this._getModuleSettingsTitle(childModule, lang).replace(
              /^(Module Settings - |Child Module Settings - )/,
              ''
            )}
          </h3>
          <div class="header-actions">
            <button
              class="action-button duplicate-button"
              @click=${() => {
                if (this._selectedLayoutChild) {
                  // Check nesting level and call appropriate duplicate method
                  if (
                    this._selectedNestedNestedChildIndex >= 0 &&
                    this._selectedNestedChildIndex >= 0
                  ) {
                    // 4th level: deeply nested child (e.g., icon inside horizontal inside slider inside another container)
                    this._duplicateDeepNestedChildModule(
                      this._selectedLayoutChild.parentRowIndex,
                      this._selectedLayoutChild.parentColumnIndex,
                      this._selectedLayoutChild.parentModuleIndex,
                      this._selectedLayoutChild.childIndex,
                      this._selectedNestedChildIndex,
                      this._selectedNestedNestedChildIndex
                    );
                  } else if (this._selectedNestedChildIndex >= 0) {
                    // 3rd level: nested child (e.g., icon inside horizontal inside slider)
                    this._duplicateNestedChildModule(
                      this._selectedLayoutChild.parentRowIndex,
                      this._selectedLayoutChild.parentColumnIndex,
                      this._selectedLayoutChild.parentModuleIndex,
                      this._selectedLayoutChild.childIndex,
                      this._selectedNestedChildIndex
                    );
                  } else {
                    // 2nd level: direct child of layout module
                    this._duplicateLayoutChildModule(
                      this._selectedLayoutChild.parentRowIndex,
                      this._selectedLayoutChild.parentColumnIndex,
                      this._selectedLayoutChild.parentModuleIndex,
                      this._selectedLayoutChild.childIndex
                    );
                  }
                  this._closeLayoutChildSettings();
                }
              }}
              title="Duplicate Child Module"
            >
              <ha-icon icon="mdi:content-duplicate"></ha-icon>
            </button>
            <button
              class="action-button delete-button"
              @click=${() => {
                if (this._selectedLayoutChild) {
                  // Check nesting level and call appropriate delete method
                  if (
                    this._selectedNestedNestedChildIndex >= 0 &&
                    this._selectedNestedChildIndex >= 0
                  ) {
                    // 4th level: deeply nested child (e.g., icon inside horizontal inside slider inside another container)
                    this._deleteDeepNestedChildModule(
                      this._selectedLayoutChild.parentRowIndex,
                      this._selectedLayoutChild.parentColumnIndex,
                      this._selectedLayoutChild.parentModuleIndex,
                      this._selectedLayoutChild.childIndex,
                      this._selectedNestedChildIndex,
                      this._selectedNestedNestedChildIndex
                    );
                  } else if (this._selectedNestedChildIndex >= 0) {
                    // 3rd level: nested child (e.g., icon inside horizontal inside slider)
                    this._deleteNestedChildModule(
                      this._selectedLayoutChild.parentRowIndex,
                      this._selectedLayoutChild.parentColumnIndex,
                      this._selectedLayoutChild.parentModuleIndex,
                      this._selectedLayoutChild.childIndex,
                      this._selectedNestedChildIndex
                    );
                  } else {
                    // 2nd level: direct child of layout module
                    this._deleteLayoutChildModule(
                      this._selectedLayoutChild.parentRowIndex,
                      this._selectedLayoutChild.parentColumnIndex,
                      this._selectedLayoutChild.parentModuleIndex,
                      this._selectedLayoutChild.childIndex
                    );
                  }
                  this._closeLayoutChildSettings();
                }
              }}
              title="Delete Child Module"
            >
              <ha-icon icon="mdi:delete"></ha-icon>
            </button>
          </div>
        </div>

        ${!this.isFullScreen && this._isPreviewPinned ? this._renderLayoutChildPreview() : ''}

        <div class="module-tabs">
          <button
            class="module-tab ${this._activeModuleTab === 'general' ? 'active' : ''}"
            @click=${() => (this._activeModuleTab = 'general')}
          >
            ${localize('editor.layout.general_tab', lang, 'General')}
          </button>
          ${
            childModule.type === 'external_card'
              ? html`
                  <button
                    class="module-tab ${this._activeModuleTab === 'yaml' ? 'active' : ''}"
                    @click=${() => {
                      this._activeModuleTab = 'yaml';
                      this.requestUpdate();
                    }}
                  >
                    YAML
                  </button>
                `
              : ''
          }
          ${
            hasActionsTab
              ? html`
                  <button
                    class="module-tab ${this._activeModuleTab === 'actions' ? 'active' : ''}"
                    @click=${() => (this._activeModuleTab = 'actions')}
                  >
                    ${localize('editor.layout.actions_tab', lang, 'Actions')}
                  </button>
                `
              : ''
          }
          <button
            class="module-tab ${this._activeModuleTab === 'logic' ? 'active' : ''}"
            @click=${() => (this._activeModuleTab = 'logic')}
          >
            ${localize('editor.layout.logic_tab', lang, 'Logic')}
          </button>
          <button
            class="module-tab ${this._activeModuleTab === 'design' ? 'active' : ''}"
            @click=${() => (this._activeModuleTab = 'design')}
          >
            ${localize('editor.layout.design_tab', lang, 'Design')}
          </button>
        </div>

        <div class="module-tab-content">
          ${!this.isFullScreen && !this._isPreviewPinned ? this._renderLayoutChildPreview() : ''}
          ${
            this._activeModuleTab === 'general'
              ? this._renderLayoutChildGeneralTab(childModule)
              : ''
          }
          ${
            this._activeModuleTab === 'yaml' && childModule.type === 'external_card'
              ? (() => {
                  return this._renderLayoutChildYamlTab(childModule);
                })()
              : ''
          }
          ${
            this._activeModuleTab === 'actions' && hasActionsTab
              ? this._renderLayoutChildActionsTab(childModule)
              : ''
          }
          ${this._activeModuleTab === 'logic' ? this._renderLayoutChildLogicTab(childModule) : ''}
          ${this._activeModuleTab === 'design' ? this._renderLayoutChildDesignTab(childModule) : ''}
        </div>
        <uc-template-cheatsheet pane></uc-template-cheatsheet>
      </div>
    `;
  }

  // Layout child module tab render methods
  private _renderLayoutChildGeneralTab(module: CardModule): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    // Render Module Name field first for all modules
    const lang = this.hass?.locale?.language || 'en';
    const moduleNameField = html`
      <div class="settings-section">
        <div class="module-name-row">
          <label>${localize('editor.layout_extra.module_name', lang, 'Module Name:')}</label>
          <ha-icon-button
            .label=${localize(
              'editor.layout_extra.module_docs',
              lang,
              'Open module documentation in Hub'
            )}
            @click=${() => void openHubDocs(moduleDocsSlug(module.type), this.hass)}
          >
            <ha-icon icon="mdi:help-circle-outline"></ha-icon>
          </ha-icon-button>
        </div>
        <input
          type="text"
          .value=${(module as any).module_name || ''}
          @input=${(e: Event) =>
            this._updateLayoutChildModule({
              module_name: (e.target as HTMLInputElement).value,
            } as any)}
          placeholder="${localize(
            'editor.layout_extra.module_name_placeholder',
            lang,
            'Give this module a custom name to make it easier to identify in the editor.'
          )}"
          class="module-name-input"
        />
        <div class="field-help">
          ${localize(
            'editor.layout_extra.module_name_help',
            lang,
            'Give this module a custom name to make it easier to identify in the editor.'
          )}
        </div>
      </div>
    `;

    const variantSwitcher = this._renderVariantSwitcher(module, updates =>
      this._updateLayoutChildModule(updates)
    );

    if (moduleHandler) {
      const moduleContent = moduleHandler.renderGeneralTab(
        module,
        this.hass,
        this.config,
        updates => this._updateLayoutChildModule(syncGeneralEditWithDesign(module, updates))
      );

      // Studio puts the content first and the name last (it is rarely needed).
      if (this._studioSingle())
        return this._wrapSections(module, 'general', html` ${variantSwitcher} ${moduleContent} ${moduleNameField} `);
      return this._wrapSections(module, 'general', html` ${variantSwitcher} ${moduleNameField} ${moduleContent} `);
    }

    return html` ${variantSwitcher} ${moduleNameField} ${this._renderModuleSettingsUnavailable(module)} `;
  }

  /**
   * Settings body for a module whose implementation is not in memory. Modules
   * live in their own chunks, so "not loaded yet" is the common case the first
   * time a settings panel opens: kick the load and show a spinner; the
   * uc-module-load-state-changed listener re-renders when it lands.
   */
  private _renderModuleSettingsUnavailable(module: CardModule): TemplateResult {
    const registry = getModuleRegistry();
    const lang = this.hass?.locale?.language || 'en';
    const loadError = registry.getModuleLoadError(module.type);
    if (!loadError && registry.canLoadModule(module.type)) {
      void registry.ensureModuleLoaded(module.type).catch(() => {
        /* surfaced via getModuleLoadError on the next render */
      });
      return html`
        <div class="settings-section uc-module-settings-loading">
          <uc-spinner size="small"></uc-spinner>
          <span>${localize('hub.loading', lang, 'Loading…')}</span>
        </div>
      `;
    }
    const staleBundle = !!loadError && isChunkLoadError(loadError);
    return html`
      <div class="settings-section">
        <div class="error-message">
          <ha-icon icon="mdi:alert-circle"></ha-icon>
          <span>
            ${
              staleBundle
                ? 'Ultra Card was updated. Reload the page to finish.'
                : loadError
                  ? `Module failed to load: ${module.type}`
                  : `No settings available for module type: ${module.type}`
            }
          </span>
          ${
            loadError
              ? html`<button
                  class="uc-module-settings-retry"
                  @click=${() => {
                    if (staleBundle) {
                      window.location.reload();
                      return;
                    }
                    registry.clearModuleLoadError(module.type);
                    this.requestUpdate();
                  }}
                >
                  ${staleBundle ? 'Reload' : localize('editor.area_summary.retry', lang, 'Retry')}
                </button>`
              : nothing
          }
        </div>
      </div>
    `;
  }

  private _renderLayoutChildActionsTab(module: CardModule): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    if (moduleHandler && typeof (moduleHandler as any).renderActionsTab === 'function') {
      return (moduleHandler as any).renderActionsTab(
        module,
        this.hass,
        this.config,
        (updates: Partial<CardModule>) => this._updateLayoutChildModule(updates),
        (updates: Partial<UltraCardConfig>) => this._updateConfig(updates)
      );
    }

    // Fallback for modules without actions tab
    return html`
      <div class="settings-section">
        <div class="info-message">
          <ha-icon icon="mdi:information"></ha-icon>
          <span
            >${localize(
              'editor.layout.no_action_settings',
              this.hass?.locale?.language || 'en',
              'This module does not have action settings'
            )}</span
          >
        </div>
      </div>
    `;
  }

  private _renderLayoutChildYamlTab(module: CardModule): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    if (moduleHandler && typeof (moduleHandler as any).renderYamlTab === 'function') {
      return (moduleHandler as any).renderYamlTab(
        module,
        this.hass,
        this.config,
        (updates: Partial<CardModule>) => this._updateLayoutChildModule(updates)
      );
    }

    // Fallback for modules without YAML tab
    return html`
      <div class="settings-section">
        <div class="info-message">
          <ha-icon icon="mdi:information"></ha-icon>
          <span>YAML configuration not available for this module</span>
        </div>
      </div>
    `;
  }

  private _renderModuleLogicTab(module: CardModule): TemplateResult {
    // For standalone modules, use _updateModule callback
    return GlobalLogicTab.render(module, this.hass, (updates: Partial<CardModule>) =>
      this._updateModule(updates)
    );
  }

  private _renderLayoutChildLogicTab(module: CardModule): TemplateResult {
    // For child modules, use _updateLayoutChildModule callback
    return GlobalLogicTab.render(module, this.hass, (updates: Partial<CardModule>) =>
      this._updateLayoutChildModule(updates)
    );
  }

  private _renderLayoutChildDesignTab(module: CardModule): TemplateResult {
    // Use the main _updateModuleDesign method which has all the complex logic
    // for handling margin/padding/border objects and property conversions
    const updateChildModuleDesign = (updates: Partial<DesignProperties>) => {
      this._updateModuleDesign(updates);
    };

    // Create a custom design properties object for the child module
    // IMPORTANT: Check design object FIRST, then top-level properties for consistent priority
    const designProperties = {
      color: (module as any).design?.color || (module as any).color,
      text_align: (module as any).design?.text_align || (module as any).text_align,
      font_size: (module as any).design?.font_size || (module as any).font_size,
      line_height: (module as any).design?.line_height || (module as any).line_height,
      letter_spacing: (module as any).design?.letter_spacing || (module as any).letter_spacing,
      font_family: (module as any).design?.font_family || (module as any).font_family,
      font_weight: (module as any).design?.font_weight || (module as any).font_weight,
      text_transform: (module as any).design?.text_transform || (module as any).text_transform,
      font_style: (module as any).design?.font_style || (module as any).font_style,
      white_space: (module as any).design?.white_space || (module as any).white_space,
      background_color:
        (module as any).design?.background_color || (module as any).background_color,
      background_image:
        (module as any).design?.background_image || (module as any).background_image,
      background_image_type:
        (module as any).design?.background_image_type || (module as any).background_image_type,
      background_image_entity:
        (module as any).design?.background_image_entity || (module as any).background_image_entity,
      background_repeat:
        (module as any).design?.background_repeat || (module as any).background_repeat,
      background_position:
        (module as any).design?.background_position || (module as any).background_position,
      background_size: (module as any).design?.background_size || (module as any).background_size,
      backdrop_filter: (module as any).design?.backdrop_filter || (module as any).backdrop_filter,
      background_filter:
        (module as any).design?.background_filter || (module as any).background_filter,
      width: (module as any).design?.width || (module as any).width,
      height: (module as any).design?.height || (module as any).height,
      max_width: (module as any).design?.max_width || (module as any).max_width,
      max_height: (module as any).design?.max_height || (module as any).max_height,
      min_width: (module as any).design?.min_width || (module as any).min_width,
      min_height: (module as any).design?.min_height || (module as any).min_height,
      // Margin: check design object, then margin object, then top-level properties
      // IMPORTANT: Check flat properties FIRST (design.margin_left), then object (design.margin.left)
      // This matches how we're storing them in _updateModuleDesign
      margin_top:
        (module as any).design?.margin_top !== undefined
          ? (module as any).design.margin_top
          : (module as any).design?.margin?.top !== undefined
            ? (module as any).design.margin.top
            : (module as any).design?.margin !== undefined
              ? undefined // design.margin exists but top is undefined, so return undefined (don't fall back)
              : (module as any).margin?.top !== undefined
                ? (module as any).margin.top
                : (module as any).margin_top,
      margin_bottom:
        (module as any).design?.margin_bottom !== undefined
          ? (module as any).design.margin_bottom
          : (module as any).design?.margin?.bottom !== undefined
            ? (module as any).design.margin.bottom
            : (module as any).design?.margin !== undefined
              ? undefined
              : (module as any).margin?.bottom !== undefined
                ? (module as any).margin.bottom
                : (module as any).margin_bottom,
      margin_left:
        (module as any).design?.margin_left !== undefined
          ? (module as any).design.margin_left
          : (module as any).design?.margin?.left !== undefined
            ? (module as any).design.margin.left
            : (module as any).design?.margin !== undefined
              ? undefined
              : (module as any).margin?.left !== undefined
                ? (module as any).margin.left
                : (module as any).margin_left,
      margin_right:
        (module as any).design?.margin_right !== undefined
          ? (module as any).design.margin_right
          : (module as any).design?.margin?.right !== undefined
            ? (module as any).design.margin.right
            : (module as any).design?.margin !== undefined
              ? undefined
              : (module as any).margin?.right !== undefined
                ? (module as any).margin.right
                : (module as any).margin_right,
      // Padding: check design object, then padding object, then top-level properties
      // IMPORTANT: Check flat properties FIRST (design.padding_left), then object (design.padding.left)
      // This matches how we're storing them in _updateModuleDesign
      // CRITICAL: For nested modules, NEVER fall back to top-level padding object - only use design properties
      padding_top:
        (module as any).design?.padding_top !== undefined
          ? (module as any).design.padding_top
          : (module as any).design?.padding?.top !== undefined
            ? (module as any).design.padding.top
            : undefined, // Don't fall back to top-level padding for nested modules
      padding_bottom:
        (module as any).design?.padding_bottom !== undefined
          ? (module as any).design.padding_bottom
          : (module as any).design?.padding?.bottom !== undefined
            ? (module as any).design.padding.bottom
            : undefined, // Don't fall back to top-level padding for nested modules
      padding_left:
        (module as any).design?.padding_left !== undefined
          ? (module as any).design.padding_left
          : (module as any).design?.padding?.left !== undefined
            ? (module as any).design.padding.left
            : undefined, // Don't fall back to top-level padding for nested modules
      padding_right:
        (module as any).design?.padding_right !== undefined
          ? (module as any).design.padding_right
          : (module as any).design?.padding?.right !== undefined
            ? (module as any).design.padding.right
            : undefined, // Don't fall back to top-level padding for nested modules
      // Border: check design object, then border object, then top-level properties
      border_radius:
        (module as any).design?.border?.radius !== undefined
          ? (module as any).design.border.radius
          : (module as any).design?.border_radius ||
            (module as any).border?.radius ||
            (module as any).border_radius,
      border_style:
        (module as any).design?.border?.style !== undefined
          ? (module as any).design.border.style
          : (module as any).design?.border_style ||
            (module as any).border?.style ||
            (module as any).border_style,
      border_width:
        (module as any).design?.border?.width !== undefined
          ? (module as any).design.border.width
          : (module as any).design?.border_width ||
            (module as any).border?.width ||
            (module as any).border_width,
      border_color:
        (module as any).design?.border?.color !== undefined
          ? (module as any).design.border.color
          : (module as any).design?.border_color ||
            (module as any).border?.color ||
            (module as any).border_color,
      position: (module as any).design?.position || (module as any).position,
      top: (module as any).design?.top || (module as any).top,
      bottom: (module as any).design?.bottom || (module as any).bottom,
      left: (module as any).design?.left || (module as any).left,
      right: (module as any).design?.right || (module as any).right,
      z_index: (module as any).design?.z_index || (module as any).z_index,
      overflow: (module as any).design?.overflow || (module as any).overflow,
      clip_path: (module as any).design?.clip_path || (module as any).clip_path,
      box_shadow_h: (module as any).design?.box_shadow_h || (module as any).box_shadow_h,
      box_shadow_v: (module as any).design?.box_shadow_v || (module as any).box_shadow_v,
      box_shadow_blur: (module as any).design?.box_shadow_blur || (module as any).box_shadow_blur,
      box_shadow_spread:
        (module as any).design?.box_shadow_spread || (module as any).box_shadow_spread,
      box_shadow_color:
        (module as any).design?.box_shadow_color || (module as any).box_shadow_color,
      text_shadow_h: (module as any).design?.text_shadow_h || (module as any).text_shadow_h,
      text_shadow_v: (module as any).design?.text_shadow_v || (module as any).text_shadow_v,
      text_shadow_blur:
        (module as any).design?.text_shadow_blur || (module as any).text_shadow_blur,
      text_shadow_color:
        (module as any).design?.text_shadow_color || (module as any).text_shadow_color,
      // Animation properties - check design object first for consistency
      animation_type: (module as any).design?.animation_type || (module as any).animation_type,
      animation_entity:
        (module as any).design?.animation_entity || (module as any).animation_entity,
      animation_trigger_type:
        (module as any).design?.animation_trigger_type || (module as any).animation_trigger_type,
      animation_attribute:
        (module as any).design?.animation_attribute || (module as any).animation_attribute,
      animation_state: (module as any).design?.animation_state || (module as any).animation_state,
      intro_animation: (module as any).design?.intro_animation || (module as any).intro_animation,
      outro_animation: (module as any).design?.outro_animation || (module as any).outro_animation,
      animation_duration:
        (module as any).design?.animation_duration || (module as any).animation_duration,
      animation_delay: (module as any).design?.animation_delay || (module as any).animation_delay,
      animation_timing:
        (module as any).design?.animation_timing || (module as any).animation_timing,
      // 3D Transform properties (design-only)
      transform_perspective: (module as any).design?.transform_perspective,
      transform_rotate_x: (module as any).design?.transform_rotate_x,
      transform_rotate_y: (module as any).design?.transform_rotate_y,
      transform_rotate_z: (module as any).design?.transform_rotate_z,
    };

    const result = html`
      <ultra-global-design-tab
        .hass=${this.hass}
        .designProperties=${designProperties}
        .responsiveDesign=${(module as any).design}
        .hoverDesign=${(module as any).design}
        .onHoverDesignChange=${(design: Record<string, any>) =>
          this._updateLayoutChildModule({ design } as Partial<CardModule>)}
        .onUpdate=${updateChildModuleDesign}
        @device-changed=${(e: CustomEvent) => {
          // Sync Live Preview breakpoint with the device selector in Design tab
          this._previewBreakpoint = e.detail.device;
          ucModulePreviewService.setPreviewBreakpoint(e.detail.device);
          this.requestUpdate();
        }}
      ></ultra-global-design-tab>
    `;

    return result;
  }
  private _renderRowSettings(): TemplateResult {
    if (this._selectedRowForSettings === -1) return html``;

    const row = this.config.layout?.rows[this._selectedRowForSettings];
    if (!row) return html``;

    return html`
      <div
        class="module-settings-panel ${this._isClosingRowSettings ? 'is-closing' : ''} ${this.studioPart ? 'studio-single studio-part' : ''}"
        @uc-open-template-cheatsheet=${(e: CustomEvent) => {
          e.stopPropagation();
          const panel = e.currentTarget as HTMLElement;
          const cs = panel.querySelector('uc-template-cheatsheet') as any;
          if (cs) {
            cs.module = e.detail?.module || 'layout';
            cs.open = true;
          }
        }}
      >
        <div class="panel-header">
          <button class="panel-back-btn" @click=${() => this._closeRowSettings()}>
            <ha-icon icon="mdi:chevron-left"></ha-icon>
          </button>
          <h3 class="panel-title">
            ${localize(
              'editor.layout.row_settings',
              this.hass?.locale?.language || 'en',
              'Row Settings'
            )}
          </h3>
          <div class="header-actions">
            <button
              class="action-button duplicate-button"
              @click=${() => {
                this._duplicateRow(this._selectedRowForSettings);
                this._closeRowSettings();
              }}
              title="Duplicate Row"
            >
              <ha-icon icon="mdi:content-duplicate"></ha-icon>
            </button>
            <button
              class="action-button delete-button"
              @click=${() => {
                this._deleteRow(this._selectedRowForSettings);
                this._closeRowSettings();
              }}
              title="Delete Row"
            >
              <ha-icon icon="mdi:delete"></ha-icon>
            </button>
          </div>
        </div>

        <div class="settings-tabs">
          <button
            class="settings-tab ${this._activeRowTab === 'general' ? 'active' : ''}"
            @click=${() => (this._activeRowTab = 'general')}
          >
            ${localize('editor.layout.general_tab', this.hass?.locale?.language || 'en', 'General')}
          </button>
          <button
            class="settings-tab ${this._activeRowTab === 'actions' ? 'active' : ''}"
            @click=${() => (this._activeRowTab = 'actions')}
          >
            ${localize('editor.layout.actions_tab', this.hass?.locale?.language || 'en', 'Actions')}
          </button>
          <button
            class="settings-tab ${this._activeRowTab === 'logic' ? 'active' : ''}"
            @click=${() => (this._activeRowTab = 'logic')}
          >
            ${localize('editor.layout.logic_tab', this.hass?.locale?.language || 'en', 'Logic')}
          </button>
          <button
            class="settings-tab ${this._activeRowTab === 'design' ? 'active' : ''}"
            @click=${() => (this._activeRowTab = 'design')}
          >
            ${localize('editor.layout.design_tab', this.hass?.locale?.language || 'en', 'Design')}
          </button>
        </div>

        <div class="module-tab-content">
          <div class="settings-tab-content">
            ${this._activeRowTab === 'general' ? this._renderRowGeneralTab(row) : ''}
            ${this._activeRowTab === 'actions' ? this._renderRowActionsTab(row) : ''}
            ${this._activeRowTab === 'logic' ? this._renderRowLogicTab(row) : ''}
            ${this._activeRowTab === 'design' ? this._renderRowDesignTab(row) : ''}
          </div>
        </div>
        <uc-template-cheatsheet pane></uc-template-cheatsheet>
      </div>
    `;
  }

  private _renderColumnSettings(): TemplateResult {
    if (!this._selectedColumnForSettings) return html``;

    const { rowIndex, columnIndex } = this._selectedColumnForSettings;
    const column = this.config.layout?.rows[rowIndex]?.columns[columnIndex];
    if (!column) return html``;

    return html`
      <div
        class="module-settings-panel ${this._isClosingColumnSettings ? 'is-closing' : ''} ${this.studioPart ? 'studio-single studio-part' : ''}"
        @uc-open-template-cheatsheet=${(e: CustomEvent) => {
          e.stopPropagation();
          const panel = e.currentTarget as HTMLElement;
          const cs = panel.querySelector('uc-template-cheatsheet') as any;
          if (cs) {
            cs.module = e.detail?.module || 'layout';
            cs.open = true;
          }
        }}
      >
        <div class="panel-header">
          <button class="panel-back-btn" @click=${() => this._closeColumnSettings()}>
            <ha-icon icon="mdi:chevron-left"></ha-icon>
          </button>
          <h3 class="panel-title">
            ${localize(
              'editor.layout.column_settings',
              this.hass?.locale?.language || 'en',
              'Column Settings'
            )}
          </h3>
          <div class="header-actions">
            <button
              class="action-button duplicate-button"
              @click=${() => {
                if (this._selectedColumnForSettings) {
                  this._duplicateColumn(
                    this._selectedColumnForSettings.rowIndex,
                    this._selectedColumnForSettings.columnIndex
                  );
                  this._closeColumnSettings();
                }
              }}
              title="Duplicate Column"
            >
              <ha-icon icon="mdi:content-duplicate"></ha-icon>
            </button>
            <button
              class="action-button delete-button"
              @click=${() => {
                if (this._selectedColumnForSettings) {
                  this._deleteColumn(
                    this._selectedColumnForSettings.rowIndex,
                    this._selectedColumnForSettings.columnIndex
                  );
                  this._closeColumnSettings();
                }
              }}
              title="Delete Column"
            >
              <ha-icon icon="mdi:delete"></ha-icon>
            </button>
          </div>
        </div>

        <div class="settings-tabs">
          <button
            class="settings-tab ${this._activeColumnTab === 'general' ? 'active' : ''}"
            @click=${() => (this._activeColumnTab = 'general')}
          >
            ${localize('editor.layout.general_tab', this.hass?.locale?.language || 'en', 'General')}
          </button>
          <button
            class="settings-tab ${this._activeColumnTab === 'actions' ? 'active' : ''}"
            @click=${() => (this._activeColumnTab = 'actions')}
          >
            ${localize('editor.layout.actions_tab', this.hass?.locale?.language || 'en', 'Actions')}
          </button>
          <button
            class="settings-tab ${this._activeColumnTab === 'logic' ? 'active' : ''}"
            @click=${() => (this._activeColumnTab = 'logic')}
          >
            ${localize('editor.layout.logic_tab', this.hass?.locale?.language || 'en', 'Logic')}
          </button>
          <button
            class="settings-tab ${this._activeColumnTab === 'design' ? 'active' : ''}"
            @click=${() => (this._activeColumnTab = 'design')}
          >
            ${localize('editor.layout.design_tab', this.hass?.locale?.language || 'en', 'Design')}
          </button>
        </div>

        <div class="module-tab-content">
          <div class="settings-tab-content">
            ${this._activeColumnTab === 'general' ? this._renderColumnGeneralTab(column) : ''}
            ${this._activeColumnTab === 'actions' ? this._renderColumnActionsTab(column) : ''}
            ${this._activeColumnTab === 'logic' ? this._renderColumnLogicTab(column) : ''}
            ${this._activeColumnTab === 'design' ? this._renderColumnDesignTab(column) : ''}
          </div>
        </div>
        <uc-template-cheatsheet pane></uc-template-cheatsheet>
      </div>
    `;
  }
  private _renderRowGeneralTab(row: CardRow): TemplateResult {
    return html`
      <style>
        .row-general-settings {
          padding: 8px;
          display: flex;
          flex-direction: column;
          gap: 24px;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }
        .row-general-settings .settings-section {
          background: var(--secondary-background-color);
          border-radius: 8px;
          padding: 16px;
          margin-bottom: 0;
          overflow-y: visible;
          box-sizing: border-box;
          width: 100%;
          max-width: 100%;
        }
        .section-title {
          font-size: 18px;
          font-weight: 700;
          text-transform: uppercase;
          color: var(--primary-color);
          color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color));
          margin-bottom: 16px;
          letter-spacing: 0.5px;
        }
        .field-container {
          margin-bottom: 16px;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
        }
        .field-container:last-child {
          margin-bottom: 0;
        }
        .field-container ultra-color-picker {
          width: 100%;
          max-width: 100%;
          display: block;
          box-sizing: border-box;
        }
        .field-title {
          font-size: 16px;
          font-weight: 600;
          margin-bottom: 4px;
          color: var(--primary-text-color);
        }
        .field-description {
          font-size: 13px;
          color: var(--secondary-text-color);
          margin-bottom: 12px;
          opacity: 0.8;
          line-height: 1.4;
        }
        .toggle-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 12px;
          padding: 4px 0;
          width: 100%;
          max-width: 100%;
        }
        .toggle-row .field-title {
          margin: 0 !important;
          padding: 0 !important;
          flex: 1 1 auto;
          font-size: 16px;
          font-weight: 600;
          color: var(--primary-text-color);
          line-height: 1.4;
        }
        .toggle-row ha-switch,
        .toggle-row > ha-form {
          flex: 0 0 auto;
          width: auto;
        }
        .toggle-row .field-title {
          min-width: 0;
        }
        .gap-control-container {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .gap-slider {
          flex: 1;
          height: 6px;
          background: var(--divider-color);
          border-radius: 3px;
          outline: none;
          appearance: none;
          -webkit-appearance: none;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .gap-slider:focus-visible {
          outline: 2px solid var(--primary-color);
          outline-offset: 2px;
        }
        .gap-slider::-webkit-slider-thumb {
          appearance: none;
          -webkit-appearance: none;
          width: 20px;
          height: 20px;
          background: var(--primary-color);
          border-radius: 50%;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        .gap-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          background: var(--primary-color);
          border-radius: 50%;
          cursor: pointer;
          border: none;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        .gap-slider:hover {
          background: var(--primary-color);
          opacity: 0.7;
        }
        .gap-slider:hover::-webkit-slider-thumb {
          transform: scale(1.1);
        }
        .gap-slider:hover::-moz-range-thumb {
          transform: scale(1.1);
        }
        .gap-input {
          width: 64px !important;
          max-width: 64px !important;
          min-width: 64px !important;
          padding: 4px 6px !important;
          border: 1px solid var(--divider-color);
          border-radius: 4px;
          background: var(--card-background-color);
          color: var(--primary-text-color);
          font-size: 13px;
          text-align: center;
          transition: border-color 0.2s ease;
        }
        .gap-input::-webkit-outer-spin-button,
        .gap-input::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }

        .gap-input {
          -moz-appearance: textfield;
        }

        .gap-input:focus {
          outline: none;
          border-color: var(--primary-color);
          box-shadow: 0 0 0 2px rgba(var(--rgb-primary-color), 0.2);
        }
        input[type='text'] {
          width: 100%;
          padding: 8px 12px;
          border: 1px solid var(--divider-color);
          border-radius: 4px;
          background: var(--card-background-color);
          color: var(--primary-text-color);
          font-size: 14px;
          transition: border-color 0.2s ease;
        }
        input[type='text']:focus {
          outline: none;
          border-color: var(--primary-color);
          box-shadow: 0 0 0 2px rgba(var(--rgb-primary-color), 0.2);
        }
      </style>
      <div class="row-general-settings">
        <!-- Row Name Section -->
        <div class="settings-section">
          <div class="section-title">
            ${localize('editor.layout.row_name', this.hass?.locale?.language || 'en', 'Row Name')}
          </div>
          <div class="field-container">
            <div class="field-description">
              ${localize(
                'editor.layout.row_name_desc',
                this.hass?.locale?.language || 'en',
                'Give this row a custom name to make it easier to identify in the editor.'
              )}
            </div>
            <input
              type="text"
              .value=${(row as any).row_name || ''}
              placeholder="Enter row name..."
              @input=${(e: Event) => {
                const value = (e.target as HTMLInputElement).value;
                this._updateRow({ row_name: value } as any);
              }}
            />
          </div>
        </div>

        <!-- Row Background Color Section -->
        <div class="settings-section">
          <div class="section-title">
            ${localize(
              'editor.layout.row_background_color',
              this.hass?.locale?.language || 'en',
              'Row Background Color'
            )}
          </div>
          <div class="field-container">
            <ultra-color-picker
              .value=${row.background_color || ''}
              .defaultValue=${'var(--ha-card-background, var(--card-background-color, #fff))'}
              .hass=${this.hass}
              @value-changed=${(e: CustomEvent) => {
                const value = e.detail.value;
                this._updateRow({ background_color: value });
              }}
            ></ultra-color-picker>
          </div>
        </div>

        <!-- Column Gap Section -->
        <div class="settings-section">
          <div class="section-title">
            ${localize(
              'editor.layout.column_gap',
              this.hass?.locale?.language || 'en',
              'Column Gap'
            )}
          </div>
          <div class="field-container">
            <div class="field-description">
              ${localize(
                'editor.layout.column_gap_desc',
                this.hass?.locale?.language || 'en',
                'Set the spacing between columns in pixels.'
              )}
            </div>
            <div class="gap-control-container">
              <ha-slider
                class="gap-slider uc-ha-slider"
                labeled
                min="0"
                max="50"
                step="1"
                .value="${row.gap ?? 16}"
                @input=${(e: Event) => {
                  const target = e.target as HTMLInputElement;
                  const value = Number(target.value);
                  this._updateRow({ gap: value });
                }}
              ></ha-slider>
              <input
                type="number"
                class="gap-input"
                min="0"
                max="50"
                step="1"
                .value="${row.gap ?? 16}"
                @input=${(e: Event) => {
                  const target = e.target as HTMLInputElement;
                  const value = Number(target.value);
                  if (!isNaN(value)) {
                    this._updateRow({ gap: value });
                  }
                }}
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key === 'Enter') {
                    (e.target as HTMLInputElement).blur();
                  }
                }}
              />
              <span style="font-size: 13px; color: var(--secondary-text-color);">px</span>
            </div>
          </div>
        </div>

        <!-- Row Width Section -->
        <div class="settings-section">
          <div class="section-title">
            ${localize('editor.layout.row_width', this.hass?.locale?.language || 'en', 'Row Width')}
          </div>
          <div class="field-container">
            <div class="toggle-row">
              <div class="field-title">
                ${localize(
                  'editor.layout.full_width',
                  this.hass?.locale?.language || 'en',
                  'Full Width'
                )}
              </div>
              ${UcFormUtils.renderForm(
                this.hass,
                { v: Boolean(row.full_width !== false) },
                [UcFormUtils.boolean('v')],
                (e: CustomEvent) => {
                  this._updateRow({ full_width: e.detail.value.v });
                }
              )}
            </div>
            <div class="field-description">
              ${localize(
                'editor.layout.full_width_desc',
                this.hass?.locale?.language || 'en',
                'When enabled, the row spans the full width of the card. When disabled, you can set a custom width percentage.'
              )}
            </div>
            ${
              row.full_width === false
                ? html`
                    <div class="field-container" style="margin-top: 16px;">
                      <div class="field-title">
                        ${localize(
                          'editor.layout.width_percent',
                          this.hass?.locale?.language || 'en',
                          'Width Percentage'
                        )}
                      </div>
                      <div class="field-description">
                        ${localize(
                          'editor.layout.width_percent_desc',
                          this.hass?.locale?.language || 'en',
                          'Set the row width as a percentage of the card width (0-100%).'
                        )}
                      </div>
                      <div class="gap-control-container">
                        <ha-slider
                          class="gap-slider uc-ha-slider"
                          labeled
                          min="0"
                          max="100"
                          step="1"
                          .value="${row.width_percent !== undefined ? row.width_percent : 100}"
                          @input=${(e: Event) => {
                            const target = e.target as HTMLInputElement;
                            const value = Number(target.value);
                            this._updateRow({ width_percent: value });
                          }}
                        ></ha-slider>
                        <input
                          type="number"
                          class="gap-input"
                          min="0"
                          max="100"
                          step="1"
                          .value="${row.width_percent !== undefined ? row.width_percent : 100}"
                          @input=${(e: Event) => {
                            const target = e.target as HTMLInputElement;
                            const value = Number(target.value);
                            if (!isNaN(value) && value >= 0 && value <= 100) {
                              this._updateRow({ width_percent: value });
                            }
                          }}
                          @keydown=${(e: KeyboardEvent) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                        />
                        <span style="font-size: 13px; color: var(--secondary-text-color);">%</span>
                      </div>
                    </div>
                  `
                : ''
            }
          </div>
        </div>

        <!-- Column Sizing Section -->
        <div class="settings-section">
          <div class="section-title">
            ${localize(
              'editor.layout.column_sizing',
              this.hass?.locale?.language || 'en',
              'Column Sizing'
            )}
          </div>
          <div class="field-container">
            <div class="field-description">
              Set custom CSS grid sizing for this row's columns (e.g.,
              "${this._getCustomSizingPlaceholder(row.columns?.length || 1)}"). Must have exactly
              ${row.columns?.length || 1} value${(row.columns?.length || 1) !== 1 ? 's' : ''}.
              Changes apply instantly when valid.
            </div>
            <input
              type="text"
              class="${this._inlineSizingError ? 'has-error' : ''}"
              placeholder="${this._getCustomSizingPlaceholder(row.columns?.length || 1)}"
              .value="${
                this._inlineSizingInput ||
                (row.column_layout === 'custom' ? row.custom_column_sizing || '' : '')
              }"
              @focus=${(e: Event) => {
                const input = e.target as HTMLInputElement;
                if (!this._inlineSizingInput) {
                  this._inlineSizingInput =
                    row.column_layout === 'custom' ? row.custom_column_sizing || '' : '';
                  input.value = this._inlineSizingInput;
                }
              }}
              @input=${(e: Event) => {
                const input = e.target as HTMLInputElement;
                this._inlineSizingInput = input.value;
                const columnCount = row.columns?.length || 1;
                const validation = this._validateCustomColumnSizingExact(input.value, columnCount);
                this._inlineSizingError = validation.valid ? '' : validation.error || '';
                if (validation.valid && input.value.trim()) {
                  const layout = this._ensureLayout();
                  const newLayout = JSON.parse(JSON.stringify(layout));
                  newLayout.rows[this._selectedRowForSettings].column_layout = 'custom';
                  newLayout.rows[this._selectedRowForSettings].custom_column_sizing =
                    input.value.trim();
                  this._updateLayout(newLayout);
                }
              }}
              @keydown=${(e: KeyboardEvent) => {
                if (e.key === 'Escape') {
                  this._inlineSizingInput = '';
                  this._inlineSizingError = '';
                }
              }}
            />
            ${
              this._inlineSizingError
                ? html`<div class="validation-error" style="margin-top:4px;">
                    ${this._inlineSizingError}
                  </div>`
                : ''
            }
            ${
              row.column_layout === 'custom' && row.custom_column_sizing
                ? html`<div
                    style="margin-top:6px;font-size:12px;color:var(--secondary-text-color);"
                  >
                    Current:
                    <code
                      style="background:var(--card-background-color);padding:1px 4px;border-radius:3px;"
                      >${row.custom_column_sizing}</code
                    >
                  </div>`
                : ''
            }
            <button
              style="margin-top:10px;padding:6px 12px;background:var(--primary-color);color:var(--text-primary-color, #fff);border:none;border-radius:4px;cursor:pointer;font-size:13px;display:flex;align-items:center;gap:6px;line-height:1;"
              @click=${(e: Event) => {
                e.stopPropagation();
                this._openColumnLayoutSelector(this._selectedRowForSettings);
              }}
            >
              <ha-icon
                icon="mdi:table-column"
                style="--mdc-icon-size:16px;width:16px;height:16px;display:flex;align-items:center;justify-content:center;flex-shrink:0;"
              ></ha-icon>
              Open Full Layout Selector
            </button>
          </div>
        </div>

        <!-- Column Vertical Alignment Section -->
        <div class="settings-section">
          <div class="section-title">
            ${localize(
              'editor.layout.column_vertical_alignment',
              this.hass?.locale?.language || 'en',
              'Column Vertical Alignment'
            )}
          </div>
          <div class="field-container">
            <div class="field-description">
              ${localize(
                'editor.layout.column_vertical_alignment_desc',
                this.hass?.locale?.language || 'en',
                'Set the vertical alignment for all columns in this row. This controls how content is aligned vertically within each column.'
              )}
            </div>
            ${UcFormUtils.renderForm(
              this.hass,
              { v: this._getColumnVerticalAlignment(row) || 'center' },
              [
                UcFormUtils.select('v', [
                  {
                    value: 'top',
                    label: localize(
                      'editor.layout.alignment_top',
                      this.hass?.locale?.language || 'en',
                      'Top'
                    ),
                  },
                  {
                    value: 'center',
                    label: localize(
                      'editor.layout.alignment_center',
                      this.hass?.locale?.language || 'en',
                      'Center'
                    ),
                  },
                  {
                    value: 'bottom',
                    label: localize(
                      'editor.layout.alignment_bottom',
                      this.hass?.locale?.language || 'en',
                      'Bottom'
                    ),
                  },
                  {
                    value: 'stretch',
                    label: localize(
                      'editor.layout.alignment_stretch',
                      this.hass?.locale?.language || 'en',
                      'Stretch'
                    ),
                  },
                ]),
              ],
              (e: CustomEvent) => {
                const value = e.detail.value.v as 'top' | 'center' | 'bottom' | 'stretch';
                this._updateAllColumnsVerticalAlignment(row, value);
              }
            )}
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Get the column vertical alignment value for display in row settings
   * Returns the first column's alignment if all columns have the same, otherwise returns undefined
   */
  private _getColumnVerticalAlignment(
    row: CardRow
  ): 'top' | 'center' | 'bottom' | 'stretch' | undefined {
    if (!row.columns || row.columns.length === 0) return undefined;

    const firstAlignment = row.columns[0].vertical_alignment;
    if (!firstAlignment) return undefined;

    // Check if all columns have the same alignment
    const allSame = row.columns.every(col => col.vertical_alignment === firstAlignment);
    return allSame ? firstAlignment : undefined;
  }

  /**
   * Update vertical alignment for all columns in a row
   */
  private _updateAllColumnsVerticalAlignment(
    row: CardRow,
    alignment: 'top' | 'center' | 'bottom' | 'stretch'
  ): void {
    if (this._selectedRowForSettings === -1) return;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));
    const targetRow = newLayout.rows[this._selectedRowForSettings];

    // Update all columns in the row
    if (targetRow.columns) {
      targetRow.columns.forEach((column: CardColumn) => {
        column.vertical_alignment = alignment;
      });
    }

    this._updateLayout(newLayout);
  }

  private _renderRowActionsTab(row: CardRow): TemplateResult {
    const actions = row as any as { tap_action?: any; hold_action?: any; double_tap_action?: any };
    const handler = new (class extends (BaseUltraModule as any) {})();
    // Use GlobalActionsTab through BaseUltraModule default
    return (handler as any).renderActionsTab(
      actions,
      this.hass,
      this.config,
      (updates: any) => {
        this._updateRow(updates);
      },
      (updates: any) => this._updateConfig(updates)
    );
  }

  private _renderRowLogicTab(row: CardRow): TemplateResult {
    return GlobalLogicTab.render(
      row as any,
      this.hass,
      (updates: Partial<CardRow>) => {
        this._updateRow(updates);
      },
      'row'
    );
  }

  private _renderRowDesignTab(row: CardRow): TemplateResult {
    // Extract current design properties from row
    const designProperties: DesignProperties = {
      ...row.design,
      // Map legacy properties to design properties if they exist
      background_color: row.design?.background_color || row.background_color,
      padding_top: row.design?.padding_top || row.padding?.toString(),
      padding_bottom: row.design?.padding_bottom || row.padding?.toString(),
      padding_left: row.design?.padding_left || row.padding?.toString(),
      padding_right: row.design?.padding_right || row.padding?.toString(),
      border_radius: row.design?.border_radius || row.border_radius?.toString(),
      border_color: row.design?.border_color || row.border_color,
      border_width: row.design?.border_width || row.border_width?.toString(),
      margin_top: row.design?.margin_top || row.margin?.toString(),
      margin_bottom: row.design?.margin_bottom || row.margin?.toString(),
      margin_left: row.design?.margin_left || row.margin?.toString(),
      margin_right: row.design?.margin_right || row.margin?.toString(),
      // Ensure animation properties are included
      animation_type: row.design?.animation_type,
      animation_entity: row.design?.animation_entity,
      animation_trigger_type: row.design?.animation_trigger_type,
      animation_attribute: row.design?.animation_attribute,
      animation_state: row.design?.animation_state,
      animation_duration: row.design?.animation_duration,
      intro_animation: row.design?.intro_animation,
      outro_animation: row.design?.outro_animation,
      animation_delay: row.design?.animation_delay,
      animation_timing: row.design?.animation_timing,
    };

    return html`
      <ultra-global-design-tab
        .hass=${this.hass}
        .designProperties=${designProperties}
        .responsiveDesign=${row.design}
        .hoverDesign=${row.design}
        .onHoverDesignChange=${(design: Record<string, any>) =>
          this._updateRow({ design } as Partial<CardRow>)}
        @design-changed=${(e: CustomEvent) => {
          const updates = e.detail;
          // Check if updates contains responsive design structure
          if (updates.design) {
            // Handle responsive design updates - deep merge device-specific properties
            const responsiveKeys = ['base', 'desktop', 'laptop', 'tablet', 'mobile'];
            const incomingDesign = updates.design;
            const hasResponsiveStructure = responsiveKeys.some(key =>
              incomingDesign.hasOwnProperty(key)
            );

            if (hasResponsiveStructure) {
              const existingDesign = (row.design || {}) as Record<string, any>;
              const mergedDesign: Record<string, any> = { ...existingDesign };

              for (const [key, value] of Object.entries(incomingDesign)) {
                if (value === undefined) {
                  delete mergedDesign[key];
                } else if (
                  responsiveKeys.includes(key) &&
                  typeof value === 'object' &&
                  value !== null
                ) {
                  // Deep merge device-specific objects
                  mergedDesign[key] = { ...(mergedDesign[key] || {}), ...(value as object) };
                  // Clean up undefined values
                  for (const [propKey, propVal] of Object.entries(mergedDesign[key])) {
                    if (propVal === undefined) delete mergedDesign[key][propKey];
                  }
                  if (Object.keys(mergedDesign[key]).length === 0) delete mergedDesign[key];
                } else {
                  mergedDesign[key] = value;
                }
              }
              this._updateRow({ design: mergedDesign });
              return;
            }
          }
          // Standard update - merge flat properties
          const updatedDesign = { ...row.design, ...updates };
          this._updateRow({ design: updatedDesign });
        }}
        @device-changed=${(e: CustomEvent) => {
          // Sync Live Preview breakpoint with the device selector in Design tab
          this._previewBreakpoint = e.detail.device;
          ucModulePreviewService.setPreviewBreakpoint(e.detail.device);
          this.requestUpdate();
        }}
      ></ultra-global-design-tab>
    `;
  }

  private _renderColumnGeneralTab(column: CardColumn): TemplateResult {
    return html`
      <div class="settings-section">
        <label
          >${localize(
            'editor.layout.vertical_alignment',
            this.hass?.locale?.language || 'en',
            'Vertical Alignment'
          )}:</label
        >
        ${UcFormUtils.renderForm(
          this.hass,
          { v: column.vertical_alignment || 'center' },
          [
            UcFormUtils.select('v', [
              {
                value: 'top',
                label: localize(
                  'editor.layout.alignment_top',
                  this.hass?.locale?.language || 'en',
                  'Top'
                ),
              },
              {
                value: 'center',
                label: localize(
                  'editor.layout.alignment_center',
                  this.hass?.locale?.language || 'en',
                  'Center'
                ),
              },
              {
                value: 'bottom',
                label: localize(
                  'editor.layout.alignment_bottom',
                  this.hass?.locale?.language || 'en',
                  'Bottom'
                ),
              },
              {
                value: 'stretch',
                label: localize(
                  'editor.layout.alignment_stretch',
                  this.hass?.locale?.language || 'en',
                  'Stretch'
                ),
              },
            ]),
          ],
          (e: CustomEvent) =>
            this._updateColumn({
              vertical_alignment: e.detail.value.v as any,
            })
        )}
      </div>
      <div class="settings-section">
        <label
          >${localize(
            'editor.layout.horizontal_alignment',
            this.hass?.locale?.language || 'en',
            'Horizontal Alignment'
          )}:</label
        >
        ${UcFormUtils.renderForm(
          this.hass,
          { v: column.horizontal_alignment || 'center' },
          [
            UcFormUtils.select('v', [
              {
                value: 'left',
                label: localize(
                  'editor.layout.alignment_left',
                  this.hass?.locale?.language || 'en',
                  'Left'
                ),
              },
              {
                value: 'center',
                label: localize(
                  'editor.layout.alignment_center',
                  this.hass?.locale?.language || 'en',
                  'Center'
                ),
              },
              {
                value: 'right',
                label: localize(
                  'editor.layout.alignment_right',
                  this.hass?.locale?.language || 'en',
                  'Right'
                ),
              },
              {
                value: 'space-between',
                label: localize(
                  'editor.common.space_between',
                  this.hass?.locale?.language || 'en',
                  'Space Between'
                ),
              },
              {
                value: 'space-around',
                label: localize(
                  'editor.common.space_around',
                  this.hass?.locale?.language || 'en',
                  'Space Around'
                ),
              },
              {
                value: 'justify',
                label: localize(
                  'editor.common.justify',
                  this.hass?.locale?.language || 'en',
                  'Justify'
                ),
              },
              {
                value: 'stretch',
                label: localize(
                  'editor.layout.alignment_stretch',
                  this.hass?.locale?.language || 'en',
                  'Stretch'
                ),
              },
            ]),
          ],
          (e: CustomEvent) =>
            this._updateColumn({
              horizontal_alignment: e.detail.value.v as any,
            })
        )}
      </div>
    `;
  }

  private _renderColumnActionsTab(column: CardColumn): TemplateResult {
    const actions = column as any as {
      tap_action?: any | undefined;
      hold_action?: any | undefined;
      double_tap_action?: any | undefined;
    };
    const handler = new (class extends (BaseUltraModule as any) {})();
    return (handler as any).renderActionsTab(
      actions,
      this.hass,
      this.config,
      (updates: any) => {
        this._updateColumn(updates);
      },
      (updates: any) => this._updateConfig(updates)
    );
  }

  private _renderColumnLogicTab(column: CardColumn): TemplateResult {
    return GlobalLogicTab.render(
      column as any,
      this.hass,
      (updates: Partial<CardColumn>) => {
        this._updateColumn(updates);
      },
      'column'
    );
  }

  private _renderColumnDesignTab(column: CardColumn): TemplateResult {
    // Extract current design properties from column
    const designProperties: DesignProperties = {
      ...column.design,
      // Map legacy properties to design properties if they exist
      background_color: column.design?.background_color || column.background_color,
      padding_top: column.design?.padding_top || column.padding?.toString(),
      padding_bottom: column.design?.padding_bottom || column.padding?.toString(),
      padding_left: column.design?.padding_left || column.padding?.toString(),
      padding_right: column.design?.padding_right || column.padding?.toString(),
      border_radius: column.design?.border_radius || column.border_radius?.toString(),
      border_color: column.design?.border_color || column.border_color,
      border_width: column.design?.border_width || column.border_width?.toString(),
      margin_top: column.design?.margin_top || column.margin?.toString(),
      margin_bottom: column.design?.margin_bottom || column.margin?.toString(),
      margin_left: column.design?.margin_left || column.margin?.toString(),
      margin_right: column.design?.margin_right || column.margin?.toString(),
      // Ensure animation properties are included
      animation_type: column.design?.animation_type,
      animation_entity: column.design?.animation_entity,
      animation_trigger_type: column.design?.animation_trigger_type,
      animation_attribute: column.design?.animation_attribute,
      animation_state: column.design?.animation_state,
      animation_duration: column.design?.animation_duration,
      intro_animation: column.design?.intro_animation,
      outro_animation: column.design?.outro_animation,
      animation_delay: column.design?.animation_delay,
      animation_timing: column.design?.animation_timing,
    };

    return html`
      <ultra-global-design-tab
        .hass=${this.hass}
        .designProperties=${designProperties}
        .responsiveDesign=${column.design}
        .hoverDesign=${column.design}
        .onHoverDesignChange=${(design: Record<string, any>) =>
          this._updateColumn({ design } as Partial<CardColumn>)}
        @design-changed=${(e: CustomEvent) => {
          const updates = e.detail;
          // Check if updates contains responsive design structure
          if (updates.design) {
            // Handle responsive design updates - deep merge device-specific properties
            const responsiveKeys = ['base', 'desktop', 'laptop', 'tablet', 'mobile'];
            const incomingDesign = updates.design;
            const hasResponsiveStructure = responsiveKeys.some(key =>
              incomingDesign.hasOwnProperty(key)
            );

            if (hasResponsiveStructure) {
              const existingDesign = (column.design || {}) as Record<string, any>;
              const mergedDesign: Record<string, any> = { ...existingDesign };

              for (const [key, value] of Object.entries(incomingDesign)) {
                if (value === undefined) {
                  delete mergedDesign[key];
                } else if (
                  responsiveKeys.includes(key) &&
                  typeof value === 'object' &&
                  value !== null
                ) {
                  // Deep merge device-specific objects
                  mergedDesign[key] = { ...(mergedDesign[key] || {}), ...(value as object) };
                  // Clean up undefined values
                  for (const [propKey, propVal] of Object.entries(mergedDesign[key])) {
                    if (propVal === undefined) delete mergedDesign[key][propKey];
                  }
                  if (Object.keys(mergedDesign[key]).length === 0) delete mergedDesign[key];
                } else {
                  mergedDesign[key] = value;
                }
              }
              this._updateColumn({ design: mergedDesign });
              return;
            }
          }
          // Standard update - merge flat properties
          const updatedDesign = { ...column.design, ...updates };
          this._updateColumn({ design: updatedDesign });
        }}
        @device-changed=${(e: CustomEvent) => {
          // Sync Live Preview breakpoint with the device selector in Design tab
          this._previewBreakpoint = e.detail.device;
          ucModulePreviewService.setPreviewBreakpoint(e.detail.device);
          this.requestUpdate();
        }}
      ></ultra-global-design-tab>
    `;
  }

  private _renderGeneralTab(module: CardModule): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    // Render Module Name field for all modules except external_card
    const moduleNameField =
      module.type !== 'external_card'
        ? html`
            <div class="settings-section">
              <div class="module-name-row">
                <label>${localize('editor.layout_extra.module_name', lang, 'Module Name:')}</label>
                <ha-icon-button
                  .label=${localize(
                    'editor.layout_extra.module_docs',
                    lang,
                    'Open module documentation in Hub'
                  )}
                  @click=${() => void openHubDocs(moduleDocsSlug(module.type), this.hass)}
                >
                  <ha-icon icon="mdi:help-circle-outline"></ha-icon>
                </ha-icon-button>
              </div>
              <input
                type="text"
                .value=${(module as any).module_name || ''}
                @input=${(e: Event) =>
                  this._updateModule({ module_name: (e.target as HTMLInputElement).value } as any)}
                placeholder="${localize(
                  'editor.layout_extra.module_name_placeholder',
                  lang,
                  'Give this module a custom name to make it easier to identify in the editor.'
                )}"
                class="module-name-input"
              />
              <div class="field-help">
                ${localize(
                  'editor.layout_extra.module_name_help',
                  lang,
                  'Give this module a custom name to make it easier to identify in the editor.'
                )}
              </div>
            </div>
          `
        : '';

    const variantSwitcher = this._renderVariantSwitcher(module, updates =>
      this._updateModule(updates)
    );

    if (moduleHandler) {
      const moduleContent =
        moduleHandler.renderGeneralTab(module, this.hass, this.config, updates =>
          this._updateModule(syncGeneralEditWithDesign(module, updates))
        ) ?? html``;

      // For external cards, don't show Module Name field
      if (module.type === 'external_card') {
        return html`${variantSwitcher} ${moduleContent}`;
      }

      // For image modules, just render normally - the Image Name field will be removed later
      if (module.type === 'image') {
        return html` ${variantSwitcher} ${moduleNameField} ${moduleContent} `;
      }

      // Studio puts the content first and the name last (it is rarely needed).
      if (this._studioSingle()) return html` ${variantSwitcher} ${moduleContent} ${moduleNameField} `;
      // Combine Module Name field with existing module content for other modules
      return html` ${variantSwitcher} ${moduleNameField} ${moduleContent} `;
    }

    return html` ${variantSwitcher} ${moduleNameField} ${this._renderModuleSettingsUnavailable(module)} `;
  }

  private _renderActionsTab(module: CardModule): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    if (moduleHandler && typeof (moduleHandler as any).renderActionsTab === 'function') {
      return (moduleHandler as any).renderActionsTab(
        module,
        this.hass,
        this.config,
        (updates: Partial<CardModule>) => this._updateModule(updates),
        (updates: Partial<UltraCardConfig>) => this._updateConfig(updates)
      );
    }

    // Fallback for modules without actions tab
    return html`
      <div class="settings-section">
        <div class="info-message">
          <ha-icon icon="mdi:information"></ha-icon>
          <span
            >${localize(
              'editor.layout.no_action_settings',
              this.hass?.locale?.language || 'en',
              'This module does not have action settings'
            )}</span
          >
        </div>
      </div>
    `;
  }

  private _renderYamlTab(module: CardModule): TemplateResult {
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(module.type);

    if (moduleHandler && typeof (moduleHandler as any).renderYamlTab === 'function') {
      return (moduleHandler as any).renderYamlTab(
        module,
        this.hass,
        this.config,
        (updates: Partial<CardModule>) => this._updateModule(updates)
      );
    }

    // Fallback for modules without YAML tab
    return html`
      <div class="settings-section">
        <div class="info-message">
          <ha-icon icon="mdi:information"></ha-icon>
          <span>YAML configuration not available for this module</span>
        </div>
      </div>
    `;
  }

  private _renderDesignTab(module: CardModule): TemplateResult {
    const isBarModule = (module as any)?.type === 'bar';
    // Extract current design properties from module
    const designProperties: DesignProperties = {
      color: (module as any).design?.color || (module as any).color,
      text_align: (() => {
        // Explicit priority order for text alignment
        if ((module as any).text_align !== undefined) return (module as any).text_align;
        // IMPORTANT: Don't use alignment as fallback for layout modules (vertical/horizontal)
        // because their alignment property controls flexbox layout, not text alignment
        const isLayoutModule =
          (module as any).type === 'vertical' || (module as any).type === 'horizontal';
        if (!isLayoutModule && (module as any).alignment !== undefined)
          return (module as any).alignment;
        if ((module as any).design?.text_align !== undefined)
          return (module as any).design.text_align;
        // Do not inject defaults here; allow field to remain blank in the editor
        return undefined;
      })(),
      font_size: (() => {
        const fontSize = (module as any).design?.font_size || (module as any).font_size;
        if (fontSize !== undefined && fontSize !== null && fontSize !== '')
          return fontSize.toString();
        // No default so the input can be blank
        return undefined;
      })(),
      line_height: ((module as any).design?.line_height || (module as any).line_height)?.toString(),
      letter_spacing: (module as any).design?.letter_spacing || (module as any).letter_spacing,
      font_family: (module as any).design?.font_family || (module as any).font_family,
      font_weight: (() => {
        const fontWeight = (module as any).design?.font_weight || (module as any).font_weight;
        if (fontWeight !== undefined && fontWeight !== null && fontWeight !== '') return fontWeight;
        // No default so the input can be blank
        return undefined;
      })(),
      text_transform: (() => {
        const textTransform =
          (module as any).design?.text_transform || (module as any).text_transform;
        if (textTransform !== undefined && textTransform !== null && textTransform !== '')
          return textTransform;
        // No default so the input can be blank
        return undefined;
      })(),
      font_style: (module as any).design?.font_style || (module as any).font_style,
      white_space: (module as any).design?.white_space || (module as any).white_space,
      // Use design-scoped background color only so default top-level values
      // don't mark Background as edited on brand-new modules
      background_color: (module as any).design?.background_color,
      background_image: (module as any).background_image,
      background_image_type: (module as any).background_image_type,
      background_image_entity: (module as any).background_image_entity,
      backdrop_filter: (module as any).backdrop_filter,
      background_filter: (module as any).background_filter,
      // For Bar modules, the top-level height is the bar thickness, not container height.
      // Use design-scoped size values only so default bar height doesn't mark Sizes as edited.
      width: (isBarModule ? (module as any).design?.width : (module as any).width) as any,
      height: (isBarModule ? (module as any).design?.height : (module as any).height) as any,
      max_width: (module as any).max_width,
      max_height: (module as any).max_height,
      min_width: (module as any).min_width,
      min_height: (module as any).min_height,
      margin_top: (module as any).margin?.top?.toString() || (module as any).margin_top,
      margin_bottom: (module as any).margin?.bottom?.toString() || (module as any).margin_bottom,
      margin_left: (module as any).margin?.left?.toString() || (module as any).margin_left,
      margin_right: (module as any).margin?.right?.toString() || (module as any).margin_right,
      padding_top: (module as any).padding?.top?.toString() || (module as any).padding_top,
      padding_bottom: (module as any).padding?.bottom?.toString() || (module as any).padding_bottom,
      padding_left: (module as any).padding?.left?.toString() || (module as any).padding_left,
      padding_right: (module as any).padding?.right?.toString() || (module as any).padding_right,
      border_radius:
        (module as any).border?.radius?.toString() || (module as any).border_radius?.toString(),
      border_style: (module as any).border?.style || (module as any).border_style,
      border_width: (module as any).border?.width?.toString() || (module as any).border_width,
      border_color: (module as any).border?.color || (module as any).border_color,
      // Position properties
      position: (module as any).position,
      top: (module as any).top,
      bottom: (module as any).bottom,
      left: (module as any).left,
      right: (module as any).right,
      z_index: (module as any).z_index,
      // Text shadow properties
      text_shadow_h: (module as any).text_shadow_h,
      text_shadow_v: (module as any).text_shadow_v,
      text_shadow_blur: (module as any).text_shadow_blur,
      text_shadow_color: (module as any).text_shadow_color,
      // Box shadow properties
      box_shadow_h: (module as any).box_shadow_h,
      box_shadow_v: (module as any).box_shadow_v,
      box_shadow_blur: (module as any).box_shadow_blur,
      box_shadow_spread: (module as any).box_shadow_spread,
      box_shadow_color: (module as any).box_shadow_color,
      // Other properties
      overflow: (module as any).overflow,
      clip_path: (module as any).clip_path,
      // 3D Transform properties
      transform_perspective: (module as any).design?.transform_perspective,
      transform_rotate_x: (module as any).design?.transform_rotate_x,
      transform_rotate_y: (module as any).design?.transform_rotate_y,
      transform_rotate_z: (module as any).design?.transform_rotate_z,
      // Animation properties
      animation_type: (module as any).animation_type,
      animation_entity: (module as any).animation_entity,
      animation_trigger_type: (module as any).animation_trigger_type,
      animation_attribute: (module as any).animation_attribute,
      animation_state: (module as any).animation_state,
      intro_animation: (module as any).intro_animation,
      outro_animation: (module as any).outro_animation,
      animation_duration: (module as any).animation_duration,
      animation_delay: (module as any).animation_delay,
      animation_timing: (module as any).animation_timing,
    };

    return html`
      <ultra-global-design-tab
        .hass=${this.hass}
        .sectionGroup=${this._studioSingle() ? (this._activeModuleTab === 'layout' ? 'layout' : 'look') : ''}
        .designProperties=${designProperties}
        .responsiveDesign=${(module as any).design}
        .hoverDesign=${(module as any).design}
        .onHoverDesignChange=${(design: Record<string, any>) =>
          this._updateModule({ design } as Partial<CardModule>)}
        .onUpdate=${(updates: Partial<DesignProperties>) => {
          this._updateModuleDesign(updates);
        }}
        @device-changed=${(e: CustomEvent) => {
          // Sync Live Preview breakpoint with the device selector in Design tab
          this._previewBreakpoint = e.detail.device;
          ucModulePreviewService.setPreviewBreakpoint(e.detail.device);
          this.requestUpdate();
        }}
      ></ultra-global-design-tab>
    `;
  }

  protected override firstUpdated(changedProperties: Map<string, any>): void {
    super.firstUpdated(changedProperties);
    // Component has finished initial render
  }

  protected override willUpdate(changedProperties: Map<string, any>): void {
    super.willUpdate(changedProperties);
    // A new card already has a row and starter modules, so "Add a row" / "Add a
    // module" are done before the user does anything. Tick them off so the next
    // step Getting Started suggests is one that actually helps.
    if (changedProperties.has('config') && this._showOnboarding) {
      const rows = this.config?.layout?.rows ?? [];
      if (rows.length && !ucEditorOnboardingService.isStepComplete('add_row')) {
        this._completeOnboardingStep('add_row');
      }
      const hasModule = rows.some(r => (r.columns ?? []).some(c => (c.modules ?? []).length > 0));
      if (hasModule && !ucEditorOnboardingService.isStepComplete('add_module')) {
        this._completeOnboardingStep('add_module');
      }
    }
  }
  protected override updated(changedProperties: Map<string, any>): void {
    // UC Studio: a card that is one module opens straight on that module's settings.
    const studioChild = this._studioChildModule();
    if (studioChild) {
      // A module picked in Studio's Layers: show that module's settings.
      const [kind, a, b] = this.studioChild.split(':');
      const tabsChild = kind === 't';
      const shown = tabsChild ? this._showTabsSectionChildSettings : this._showLayoutChildSettings;
      if (!shown || this._studioChildApplied !== this.studioChild || this._showModuleSettings) {
        this._studioChildApplied = this.studioChild;
        this._showModuleSettings = false;
        this._selectedModule = null;
        this._showLayoutChildSettings = false;
        this._selectedLayoutChild = null;
        this._showTabsSectionChildSettings = false;
        this._selectedTabsSectionChild = null;
        if (tabsChild) {
          this._openTabsSectionChildSettings(0, 0, 0, Number(a), Number(b));
          if (this.studioTab) this._activeTabsChildTab = this.studioTab;
        } else if (b === undefined) this._openLayoutChildSettings(0, 0, 0, Number(a));
        else this._openNestedChildSettings(0, 0, 0, Number(a), Number(b));
      }
    } else if (this._studioSingle()) {
      this._studioChildApplied = '';
      if (this._showLayoutChildSettings) {
        this._showLayoutChildSettings = false;
        this._selectedLayoutChild = null;
      }
      if (this._showTabsSectionChildSettings) {
        this._showTabsSectionChildSettings = false;
        this._selectedTabsSectionChild = null;
      }
      if (!this._showModuleSettings && !this._isClosingModuleSettings) this._openModuleSettings(0, 0, 0);
    }
    if (this.studio && this.studioPart) {
      const [kind, a, b] = this.studioPart.split(':');
      const r = Number(a);
      const c = Number(b);
      const rows = this.config?.layout?.rows;
      const want = ['general', 'actions', 'logic', 'design'].includes(this.studioTab)
        ? this.studioTab
        : 'general';
      if (this._studioPartApplied !== this.studioPart) {
        this._studioPartApplied = this.studioPart;
        this._showRowSettings = false;
        this._showColumnSettings = false;
        this._selectedRowForSettings = -1;
        this._selectedColumnForSettings = null;
        if (kind === 'r' && rows?.[r]) this._openRowSettings(r);
        else if (kind === 'c' && rows?.[r]?.columns?.[c]) this._openColumnSettings(r, c);
      }
      if (kind === 'r' && this._activeRowTab !== want) this._activeRowTab = want;
      if (kind === 'c' && this._activeColumnTab !== want) this._activeColumnTab = want;
    } else if (this._studioPartApplied) {
      this._studioPartApplied = '';
      this._showRowSettings = false;
      this._showColumnSettings = false;
      this._selectedRowForSettings = -1;
      this._selectedColumnForSettings = null;
      this.dispatchEvent(new CustomEvent('module-settings-close', { bubbles: true, composed: true }));
    }
    if (this.studio) {
      const single = this._studioSingle();
      if (changedProperties.has('studioBuilder') && this.studioBuilder && this._showModuleSettings) {
        this._closeModuleSettings();
      }
      if (
        single &&
        (this._showModuleSettings ||
          this._showLayoutChildSettings ||
          this._showTabsSectionChildSettings) &&
        this.studioTab !== this._studioTabApplied
      ) {
        this._studioTabApplied = this.studioTab;
        if (this.studioTab && this._activeModuleTab !== this.studioTab) {
          this._activeModuleTab = this.studioTab;
        }
        if (this.studioTab && this._activeTabsChildTab !== this.studioTab) {
          this._activeTabsChildTab = this.studioTab;
        }
      }
      // Tell Studio which tabs this module has, so it can draw one tab bar for the whole panel.
      const module = single
        ? (studioChild ?? this.config.layout?.rows[0]?.columns[0]?.modules[0])
        : undefined;
      const handler = module ? getModuleRegistry().getModule(module.type) : undefined;
      const tabs = !module
        ? []
        : [
            'general',
            'design',
            ...(handler && typeof handler.renderActionsTab === 'function' ? ['actions'] : []),
            'logic',
            ...(studioChild ? [] : ['layout']),
            ...(module.type === 'external_card' ? ['yaml'] : []),
          ];
      const key = `${single}|${tabs.join(',')}|${single ? this._activeModuleTab : ''}|${studioChild ? this.studioChild : ''}`;
      if (key !== this._studioInfoKey) {
        this._studioInfoKey = key;
        this.dispatchEvent(
          new CustomEvent('uc-studio-module-info', {
            bubbles: true,
            composed: true,
            detail: { single, tabs, active: single ? this._activeModuleTab : '' },
          })
        );
      }
    }
    super.updated(changedProperties);

    // Position the drop indicator line (insertion space) when dragging
    this._positionDropIndicator();

    // Add fixedmenuposition to all ha-select elements (like HA tile-card does)
    this._addFixedMenuPositionToSelects();

    // Initialize dashboard scanner service when hass is available
    if (changedProperties.has('hass') && this.hass) {
      ucDashboardScannerService.initialize(this.hass);
    }

    // Patch HA dialog containment only for module selector (position:fixed overlay).
    // All settings panels (module, row, column, layout child, tabs child) now use the
    // inline panel pattern and do not need dialog patching.
    const anyPopupOpen = !!this._showModuleSelector;
    if (anyPopupOpen) {
      this._patchDialogContainment(true);
    } else if (this._savedDialogStyles) {
      this._patchDialogContainment(false);
    }

    // The image preview popup must live in the top layer: it can be opened
    // from inside the Add Module popup (preset thumbnails), which is itself a
    // top-layer popover and would otherwise paint above it.
    if (changedProperties.has('_showImagePopup') && this._showImagePopup) {
      const overlay = this.shadowRoot?.querySelector('.image-popup-overlay') as HTMLElement | null;
      if (overlay) promoteToTopLayer(overlay);
    }

    // Initialize popup positioning when popups are shown
    if (changedProperties.has('_showModuleSelector') && this._showModuleSelector) {
      setTimeout(() => {
        const popup = this.shadowRoot?.querySelector('#module-selector-popup') as HTMLElement;
        if (popup) {
          this._initializePopupPosition(popup);
        }
      }, 0);
    }

    if (changedProperties.has('_selectedModule') && this._selectedModule) {
      setTimeout(() => {
        const popup = this.shadowRoot?.querySelector(
          `#module-popup-${this._selectedModule?.rowIndex}-${this._selectedModule?.columnIndex}-${this._selectedModule?.moduleIndex}`
        ) as HTMLElement;
        if (popup) {
          this._initializePopupPosition(popup);
        }
      }, 0);
    }

    if (changedProperties.has('_selectedLayoutChild') && this._selectedLayoutChild) {
      setTimeout(() => {
        const popup = this.shadowRoot?.querySelector(
          `#child-popup-${this._selectedLayoutChild?.parentRowIndex}-${this._selectedLayoutChild?.parentColumnIndex}-${this._selectedLayoutChild?.parentModuleIndex}-${this._selectedLayoutChild?.childIndex}`
        ) as HTMLElement;
        if (popup) {
          this._initializePopupPosition(popup);
        }
      }, 0);
    }

    // Restore scroll position after update (for mobile scroll preservation)
    if (this._shouldRestoreScroll && this._savedScrollPosition !== null) {
      const scrollPos = this._savedScrollPosition;

      // Multiple restoration attempts to handle async rendering
      const restoreScroll = () => {
        const popupBody = this.shadowRoot?.querySelector('.popup-body') as HTMLElement;
        const selectorBody = this.shadowRoot?.querySelector('.selector-body') as HTMLElement;
        const panelBody = this.shadowRoot?.querySelector(
          '.module-settings-panel .module-tab-content'
        ) as HTMLElement;
        const scrollContainer = popupBody || selectorBody || panelBody;

        if (scrollContainer && scrollPos !== null) {
          // Force instant scroll (no smooth scrolling)
          scrollContainer.style.scrollBehavior = 'auto';
          scrollContainer.scrollTop = scrollPos;

          // Restore smooth scrolling after a moment
          setTimeout(() => {
            if (scrollContainer) {
              scrollContainer.style.scrollBehavior = '';
            }
          }, 100);
        }
      };

      // First attempt immediately
      restoreScroll();

      // Second attempt in requestAnimationFrame
      requestAnimationFrame(() => {
        restoreScroll();

        // Third attempt after a short delay (for mobile)
        setTimeout(() => {
          restoreScroll();
        }, 50);
      });

      this._shouldRestoreScroll = false;
      this._savedScrollPosition = null;
    }
  }

  protected override render(): TemplateResult {
    const layout = this._ensureLayout();
    const lang = this.hass?.locale?.language || 'en';

    return html`
      <div
        class="layout-builder ${this.isFullScreen ? 'fullscreen' : ''} ${this._showModuleSettings || this._isClosingModuleSettings || this._showLayoutChildSettings || this._isClosingLayoutChildSettings || this._showTabsSectionChildSettings || this._isClosingTabsSectionChildSettings || this._showRowSettings || this._isClosingRowSettings || this._showColumnSettings || this._isClosingColumnSettings ? 'module-settings-open' : ''}"
      >
        <div class="sr-only" role="status" aria-live="polite">${this._reorderAnnouncement}</div>
        ${
          this.isFullScreen && this.hass
            ? this._showModuleSettings ||
              this._isClosingModuleSettings ||
              this._showLayoutChildSettings ||
              this._isClosingLayoutChildSettings ||
              this._showTabsSectionChildSettings ||
              this._isClosingTabsSectionChildSettings
              ? html`
                  <div class="fullscreen-top-row">
                    <div class="fullscreen-module-col">
                      <div class="fullscreen-section-label">
                        ${localize('editor.layout.module_preview', lang, 'Module Preview')}
                      </div>
                      <div class="fullscreen-module-col-content">
                        ${this._renderActiveModulePreviewForFullscreen()}
                      </div>
                    </div>
                    <div class="fullscreen-card-col">
                      <div class="fullscreen-section-label">
                        ${localize('editor.layout.card_preview', lang, 'Card Preview')}
                      </div>
                      <div
                        class="fullscreen-preview-card"
                        style="height: ${this._previewHeightPx}px;"
                      >
                        <ultra-card .hass=${this.hass} .config=${this.config}></ultra-card>
                      </div>
                      <div
                        class="fullscreen-preview-resize-handle"
                        title="${localize(
                          'editor.layout.resize_preview',
                          lang,
                          'Drag to resize preview'
                        )}"
                        @pointerdown=${this._onPreviewResizeStart}
                      >
                        <ha-icon icon="mdi:arrow-expand-vertical"></ha-icon>
                      </div>
                    </div>
                  </div>
                `
              : html`
                  <div class="fullscreen-preview">
                    <div class="fullscreen-preview-label">
                      ${localize('editor.layout.card_preview', lang, 'Card Preview')}
                    </div>
                    <div
                      class="fullscreen-preview-card"
                      style="height: ${this._previewHeightPx}px;"
                    >
                      <ultra-card .hass=${this.hass} .config=${this.config}></ultra-card>
                    </div>
                    <div
                      class="fullscreen-preview-resize-handle"
                      title="${localize(
                        'editor.layout.resize_preview',
                        lang,
                        'Drag to resize preview'
                      )}"
                      @pointerdown=${this._onPreviewResizeStart}
                    >
                      <ha-icon icon="mdi:arrow-expand-vertical"></ha-icon>
                    </div>
                  </div>
                `
            : ''
        }
        <div class="builder-toolbar">
          <div class="toolbar-row">
            <!-- History group -->
            <div class="toolbar-group">
              <button
                class="tb-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._undo();
                }}
                ?disabled=${!this._canUndo()}
                title="${localize('editor.layout.undo_tooltip', lang, 'Undo last change (Ctrl+Z)').replace('Ctrl', this._isMac() ? '⌘' : 'Ctrl')}"
                aria-label="${localize('editor.layout.undo', lang, 'Undo')}"
              >
                <ha-icon icon="mdi:undo"></ha-icon>
              </button>
              <button
                class="tb-btn"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._redo();
                }}
                ?disabled=${!this._canRedo()}
                title="${localize('editor.layout.redo_tooltip', lang, 'Redo last undone change (Ctrl+Y)').replace('Ctrl', this._isMac() ? '⌘' : 'Ctrl')}"
                aria-label="${localize('editor.layout.redo', lang, 'Redo')}"
              >
                <ha-icon icon="mdi:redo"></ha-icon>
              </button>
            </div>
            <!-- Presets (labelled) + one "More" menu with every other tool,
                 so a new user sees words instead of a row of unexplained icons. -->
            <div class="toolbar-group">
              <button
                class="tb-btn tb-btn-labelled"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._openPresetsBrowser();
                }}
                title="${localize('editor.layout.browse_presets_tooltip', lang, 'Browse presets and add one to this card')}"
                aria-label="${localize('editor.layout.browse_presets_tooltip', lang, 'Browse presets and add one to this card')}"
              >
                <ha-icon icon="mdi:puzzle-outline"></ha-icon>
                <span class="tb-label">${localize('editor.layout.toolbar_presets', lang, 'Presets')}</span>
              </button>
              <button
                class="tb-btn tb-btn-labelled ${this._toolbarMenuOpen ? 'active' : ''}"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this._toolbarMenuOpen = !this._toolbarMenuOpen;
                  if (this._toolbarMenuOpen) this._checkCardClipboard();
                }}
                aria-haspopup="menu"
                aria-expanded=${this._toolbarMenuOpen ? 'true' : 'false'}
                title="${localize('editor.layout.toolbar_more', lang, 'More')}"
              >
                <ha-icon icon="mdi:dots-horizontal"></ha-icon>
                <span class="tb-label">${localize('editor.layout.toolbar_more', lang, 'More')}</span>
              </button>
            </div>
            <!-- Help & Fullscreen -->
            <div class="toolbar-group toolbar-group-end">
              <button
                class="tb-btn tb-btn-fullscreen"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  this.dispatchEvent(
                    new CustomEvent('toggle-fullscreen', { bubbles: true, composed: true })
                  );
                }}
                title="${
                  this.isFullScreen
                    ? localize('editor.tooltips.return_dashboard', lang, 'Return to Dashboard')
                    : localize('editor.tooltips.enter_fullscreen', lang, 'Enter Full Screen')
                }"
                aria-label="${
                  this.isFullScreen
                    ? localize('editor.tooltips.return_dashboard', lang, 'Return to Dashboard')
                    : localize('editor.tooltips.enter_fullscreen', lang, 'Enter Full Screen')
                }"
              >
                <ha-icon
                  icon="${this.isFullScreen ? 'mdi:fullscreen-exit' : 'mdi:fullscreen'}"
                ></ha-icon>
              </button>
            </div>
          </div>
          ${this._toolbarMenuOpen ? this._renderToolbarMenu(lang) : ''}
        </div>

        ${this._renderBreadcrumbs()}
        ${
          this._showOnboarding && !this.studio && !this._showModuleSettings
            ? html`
                <uc-editor-onboarding
                  .hass=${this.hass}
                  .state=${this._onboardingState}
                  @onboarding-action=${this._handleOnboardingAction}
                ></uc-editor-onboarding>
              `
            : ''
        }

        <div class="tree-view-container">
          <div id="tree-drop-indicator" class="tree-drop-indicator" aria-hidden="true"></div>
          ${repeat(layout.rows, treeItemKey, (row, rowIndex) =>
            this._renderTreeRow(row, rowIndex, layout.rows.length)
          )}
          <div class="tree-add-row-container">
            <button
              class="tree-add-row-btn"
              @click=${(e: Event) => {
                e.stopPropagation();
                this._addRow();
              }}
            >
              <ha-icon icon="mdi:plus"></ha-icon>
              <span>${localize('editor.layout.add_row', lang, 'Add Row')}</span>
            </button>
          </div>
        </div>

        ${this._renderOverflowSheet()}
        ${this._showModuleSelector ? this._renderModuleSelector() : ''}
        ${
          this._showModuleSettings || this._isClosingModuleSettings
            ? this._renderModuleSettingsPanel()
            : ''
        }
        ${
          this._showLayoutChildSettings || this._isClosingLayoutChildSettings
            ? this._renderLayoutChildSettings()
            : ''
        }
        ${
          this._showTabsSectionChildSettings || this._isClosingTabsSectionChildSettings
            ? this._renderTabsSectionChildSettings()
            : ''
        }
        ${this._showRowSettings || this._isClosingRowSettings ? this._renderRowSettings() : ''}
        ${
          this._showColumnSettings || this._isClosingColumnSettings
            ? this._renderColumnSettings()
            : ''
        }
        ${this._showColumnLayoutSelector ? this._renderColumnLayoutSelector() : ''}
        ${this._renderImagePopup()} ${this._renderFavoriteDialog()} ${this._renderImportDialog()}
        ${this._renderEntityReplaceDialog()} ${this._renderVariableMappingDialog()}
        ${this._renderShortcodeDialog()}
        ${this._showKeyboardShortcuts ? this._renderKeyboardShortcutsDialog() : ''}
        <!-- Share Preset dialogs — always in DOM so they work regardless of active tab or popup state -->
        ${
          this._showLoginDialogForSubmit
            ? html`
                <uc-hub-login-dialog
                  @close=${(e: Event) => {
                    e.stopPropagation();
                    this._showLoginDialogForSubmit = false;
                    this._openOverflowMenuKey = null;
                  }}
                ></uc-hub-login-dialog>
              `
            : ''
        }
        <!-- Builder preset inline rating dialogs -->
        ${
          this._builderShowLoginForRating
            ? html`
                <uc-hub-login-dialog
                  @close=${(e: Event) => {
                    e.stopPropagation();
                    this._builderShowLoginForRating = false;
                  }}
                ></uc-hub-login-dialog>
              `
            : ''
        }
        ${
          this._builderRatingPreset
            ? html`
                <uc-hub-rate-dialog
                  .presetId=${this._builderRatingPreset.id}
                  .presetName=${this._builderRatingPreset.name}
                  .existingRating=${this._builderRatingPreset.existingRating}
                  @rating-submitted=${(e: CustomEvent<{ presetId: string; rating: number }>) => {
                    const { presetId, rating } = e.detail;
                    this._builderUserReviews = new Map(this._builderUserReviews).set(
                      presetId,
                      rating
                    );
                    this._builderRatingPreset = null;
                  }}
                  @close=${(): void => {
                    this._builderRatingPreset = null;
                  }}
                ></uc-hub-rate-dialog>
              `
            : ''
        }
        ${
          this._showSubmitPresetDialog && this._submitPresetDialogPayload
            ? html`
                <uc-hub-submit-preset-dialog
                  .payload=${this._submitPresetDialogPayload}
                  @preset-submitted=${(e: Event) => {
                    e.stopPropagation();
                    this._showToast(
                      'Your preset has been submitted! It will appear in the gallery once reviewed and approved.'
                    );
                    this._showSubmitPresetDialog = false;
                    this._submitPresetDialogPayload = null;
                  }}
                  @close=${(e: Event) => {
                    e.stopPropagation();
                    this._showSubmitPresetDialog = false;
                    this._submitPresetDialogPayload = null;
                  }}
                ></uc-hub-submit-preset-dialog>
              `
            : ''
        }
      </div>
    `;
  }

  private _handleSelectorClose(): void {
    this._showModuleSelector = false;
    this._selectedLayoutModuleIndex = -1;
    this._selectedNestedChildIndex = -1;
    this._selectedNestedNestedChildIndex = -1;
    this._clearNestedAddTargets();
  }

  private _handleSelectorTabChange(
    e: CustomEvent<{ tab: 'modules' | 'cards' | 'presets' | 'smart' | 'favorites' }>
  ): void {
    this._activeModuleSelectorTab = e.detail.tab;
    if (e.detail.tab === 'presets') ucPresetsService.ensureWordPressLoaded();
    if (e.detail.tab === 'cards') this._refreshGlobalExternalCardCount();
    this._focusSearchInput();
  }

  private _renderModuleSelector(): TemplateResult {
    if (!this._showModuleSelector) return html``;
    const registry = getModuleRegistry();
    const allModules = registry
      .getAllModuleMetadata()
      .filter(m => m.type !== 'external_card' && m.type !== 'native_card');
    const isAddingToLayoutModule = this._selectedLayoutModuleIndex >= 0;
    return html`
      <uc-module-selector-shell
        .activeTab=${this._activeModuleSelectorTab}
        .isAddingToLayoutModule=${isAddingToLayoutModule}
        @close=${this._handleSelectorClose}
        @tab-change=${this._handleSelectorTabChange}
      >
        ${this._renderModuleSelectorBody(allModules, isAddingToLayoutModule)}
      </uc-module-selector-shell>
    `;
  }

  /** Parent layout type when adding inside a layout module (for slider pagebreak, etc.). */
  private _getModuleSelectorParentLayoutType(): string | null {
    if (this._selectedLayoutModuleIndex < 0) return null;
    const layout = this.config.layout;
    let parentModule: any =
      layout.rows[this._selectedRowIndex]?.columns[this._selectedColumnIndex]?.modules[
        this._selectedLayoutModuleIndex
      ];
    if (this._selectedNestedNestedChildIndex >= 0 && this._selectedNestedChildIndex >= 0) {
      const level1 = parentModule;
      if (level1?.modules?.[this._selectedNestedChildIndex]) {
        const level2 = level1.modules[this._selectedNestedChildIndex];
        if (level2?.modules?.[this._selectedNestedNestedChildIndex]) {
          parentModule = level2.modules[this._selectedNestedNestedChildIndex];
        }
      }
    } else if (this._selectedNestedChildIndex >= 0) {
      const outer = parentModule;
      if (outer?.modules?.[this._selectedNestedChildIndex]) {
        parentModule = outer.modules[this._selectedNestedChildIndex];
      }
    }
    return parentModule?.type || null;
  }

  /**
   * The Add Module dialog has three tabs (Modules, Presets, Smart). Modules holds
   * Ultra Card modules and 3rd-party cards; Presets holds community presets and
   * the user's saved favorites. This row switches between the two halves.
   */
  private _renderModuleSelectorSubTabs(): TemplateResult | string {
    const tab = this._activeModuleSelectorTab;
    const lang = this.hass?.locale?.language || 'en';
    let options: Array<{ id: typeof tab; icon: string; label: string }> = [];
    if (tab === 'modules' || tab === 'cards') {
      options = [
        {
          id: 'modules',
          icon: 'mdi:puzzle',
          label: localize('editor.ui.module_selector_shell.ultra_modules', lang, 'Ultra Card modules'),
        },
        {
          id: 'cards',
          icon: 'mdi:card-multiple',
          label: localize('editor.ui.module_selector_shell.third_party_cards', lang, '3rd-party cards'),
        },
      ];
    } else if (tab === 'presets' || tab === 'favorites') {
      options = [
        {
          id: 'presets',
          icon: 'mdi:palette',
          label: localize('editor.ui.module_selector_shell.preset_library', lang, 'Preset library'),
        },
        {
          id: 'favorites',
          icon: 'mdi:heart',
          label: localize('editor.ui.module_selector_shell.my_favorites', lang, 'My favorites'),
        },
      ];
    }
    if (!options.length) return '';
    return html`<div class="selector-subtabs" role="tablist">
      ${options.map(
        o => html`<button
          type="button"
          role="tab"
          aria-selected=${tab === o.id ? 'true' : 'false'}
          class="selector-subtab ${tab === o.id ? 'active' : ''}"
          @click=${() =>
            this._handleSelectorTabChange(
              new CustomEvent('tab-change', { detail: { tab: o.id } })
            )}
        >
          <ha-icon icon=${o.icon}></ha-icon><span>${o.label}</span>
        </button>`
      )}
    </div>`;
  }

  /** Body content for the module selector (tabs content). */
  private _renderModuleSelectorBody(
    allModules: ModuleManifest[],
    isAddingToLayoutModule: boolean
  ): TemplateResult {
    return html`${this._renderModuleSelectorSubTabs()}${this._renderModuleSelectorTabContent(
      allModules,
      isAddingToLayoutModule
    )}`;
  }

  private _renderModuleSelectorTabContent(
    allModules: ModuleManifest[],
    isAddingToLayoutModule: boolean
  ): TemplateResult {
    if (this._activeModuleSelectorTab === 'cards') {
      const integrationUser = ucCloudAuthService.checkIntegrationAuth(this.hass);
      const isPro =
        integrationUser?.subscription?.tier === 'pro' &&
        integrationUser?.subscription?.status === 'active';
      return html`
        <uc-card-selector-tab
          .hass=${this.hass}
          .globalExternalCardCount=${this._globalExternalCardCount}
          .isPro=${isPro}
          @card-selected=${this._handleCardSelectorCardSelected}
          @refresh=${this._handleCardSelectorRefresh}
          @open-pro=${this._openProPage}
        ></uc-card-selector-tab>
      `;
    }
    if (this._activeModuleSelectorTab === 'presets') {
      return html`
        <uc-presets-selector-tab
          .hass=${this.hass}
          .isCloudAuthenticated=${this._isCloudAuthenticated}
          .builderUserReviews=${this._builderUserReviews}
          @preset-selected=${this._handlePresetSelectorPresetSelected}
          @refresh=${this._handlePresetSelectorRefresh}
          @open-image=${this._handlePresetSelectorOpenImage}
          @request-rate=${this._handlePresetSelectorRequestRate}
        ></uc-presets-selector-tab>
      `;
    }
    if (this._activeModuleSelectorTab === 'smart') {
      const integrationUser = ucCloudAuthService.checkIntegrationAuth(this.hass);
      const isPro =
        integrationUser?.subscription?.tier === 'pro' &&
        integrationUser?.subscription?.status === 'active';
      return html`
        <uc-smart-selector-tab
          .hass=${this.hass}
          .isPro=${isPro}
          .isCloudAuthenticated=${this._isCloudAuthenticated}
          @preset-selected=${this._handlePresetSelectorPresetSelected}
          @open-pro=${this._openProPage}
        ></uc-smart-selector-tab>
      `;
    }
    if (this._activeModuleSelectorTab === 'modules') {
      const integrationUser = ucCloudAuthService.checkIntegrationAuth(this.hass);
      const isPro =
        integrationUser?.subscription?.tier === 'pro' &&
        integrationUser?.subscription?.status === 'active';
      return html`
        <uc-modules-selector-tab
          .hass=${this.hass}
          .allModules=${allModules}
          .isAddingToLayoutModule=${isAddingToLayoutModule}
          .parentLayoutType=${this._getModuleSelectorParentLayoutType()}
          .isPro=${isPro}
          .isLoggedIn=${!!integrationUser}
          @module-selected=${(e: CustomEvent<{ type: string }>) => this._addModule(e.detail.type)}
          @upgrade-click=${this._handleUpgradeClick}
        ></uc-modules-selector-tab>
      `;
    }
    if (this._activeModuleSelectorTab === 'favorites') {
      return html`
        <uc-favorites-selector-tab
          @favorite-add=${(e: CustomEvent<{ favorite: FavoriteRow }>) => this._addFavorite(e.detail.favorite)}
          @favorite-export=${(e: CustomEvent<{ favorite: FavoriteRow }>) => this._exportFavorite(e.detail.favorite)}
          @favorite-delete=${(e: CustomEvent<{ favoriteId: string }>) => this._deleteFavorite(e.detail.favoriteId)}
          @import-click=${() => (this._showImportDialog = true)}
        ></uc-favorites-selector-tab>
      `;
    }
    return html``;
  }

  private _handlePresetSelectorPresetSelected(
    e: CustomEvent<{
      preset: PresetDefinition;
      suppressToast?: boolean | undefined;
      skipEntityMapping?: boolean | undefined;
    }>
  ): void {
    // Always close the selector before adding: the selector popup lives in the
    // browser top layer (Popover API), so any dialog _addPreset opens (e.g. the
    // preset setup wizard) would otherwise be hidden behind it.
    this._handleSelectorClose();
    void this._addPreset(e.detail.preset, {
      suppressSuccessToast: e.detail.suppressToast,
      skipEntityMapping: e.detail.skipEntityMapping,
    });
  }

  private _handlePresetSelectorRefresh(): void {
    ucPresetsService.refreshWordPressPresets(true);
  }

  private _handlePresetSelectorOpenImage(e: CustomEvent<{ url: string; title: string }>): void {
    this._openImagePopup(e.detail.url, e.detail.title);
  }

  private _handlePresetSelectorRequestRate(
    e: CustomEvent<{ presetId: string; presetName: string }>
  ): void {
    const { presetId, presetName } = e.detail;
    if (!this._isCloudAuthenticated) {
      this._builderShowLoginForRating = true;
      return;
    }
    const existingRating =
      this._builderUserReviews.get(presetId) ??
      ucCloudSyncService.getUserReview(presetId)?.rating ??
      0;
    this._builderRatingPreset = { id: presetId, name: presetName, existingRating };
  }

  private _handleCardSelectorCardSelected(e: CustomEvent<{ type: string }>): void {
    this._addCardFromTab(e.detail.type);
  }

  private _handleCardSelectorRefresh(): void {
    this._handleRefreshCardsTab();
  }

  /**
   * Focus the search input based on the active tab
   */
  private _focusSearchInput(): void {
    // On touch phones, focusing search pops the keyboard over the module list
    // the moment Add Module opens. Let people tap search when they want it.
    try {
      if (window.matchMedia('(max-width: 600px) and (pointer: coarse)').matches) return;
    } catch {
      /* matchMedia unavailable: fall through and focus */
    }
    requestAnimationFrame(() => {
      if (this._activeModuleSelectorTab === 'cards') {
        const cardTab = this.shadowRoot?.querySelector('uc-card-selector-tab');
        if (cardTab && 'focusSearchInput' in cardTab) {
          (cardTab as { focusSearchInput: () => void }).focusSearchInput();
        }
        return;
      }
      if (this._activeModuleSelectorTab === 'presets') {
        const presetTab = this.shadowRoot?.querySelector('uc-presets-selector-tab');
        if (presetTab && 'focusSearchInput' in presetTab) {
          (presetTab as { focusSearchInput: () => void }).focusSearchInput();
        }
        return;
      }
      if (this._activeModuleSelectorTab === 'smart') {
        const smartTab = this.shadowRoot?.querySelector('uc-smart-selector-tab');
        if (smartTab && 'focusSearchInput' in smartTab) {
          (smartTab as { focusSearchInput: () => void }).focusSearchInput();
        }
        return;
      }
      if (this._activeModuleSelectorTab === 'modules') {
        const modulesTab = this.shadowRoot?.querySelector('uc-modules-selector-tab');
        if (modulesTab && 'focusSearchInput' in modulesTab) {
          (modulesTab as { focusSearchInput: () => void }).focusSearchInput();
        }
        return;
      }
    });
  }

  /**
   * Handle upgrade button click - navigate to PRO tab
   */
  private _handleUpgradeClick(): void {
    // Dispatch event to parent to switch to PRO tab
    this.dispatchEvent(
      new CustomEvent('switch-tab', {
        detail: { tab: 'pro' },
        bubbles: true,
        composed: true,
      })
    );
  }

  private async _addCardFromTab(cardType: string): Promise<void> {
    // Check if a column is selected
    if (
      !this._hasNestedAddTarget() &&
      (this._selectedRowIndex === -1 || this._selectedColumnIndex === -1)
    ) {
      // Show error message to user
      const lang = this.hass?.locale?.language || 'en';
      this._showToast(
        localize(
          'editor.layout.select_column_first',
          lang,
          'Please select a column first by clicking "Add Module" on the column where you want to add this card.'
        ),
        'error'
      );
      return;
    }

    // Route to appropriate handler based on card type. The Custom YAML Card entry
    // goes through _addNativeCard too, which creates the empty YAML placeholder
    // (it used to land in _add3rdPartyCard as a bogus custom:custom-yaml-card).
    const isNativeCard = cardType.startsWith('hui-') || cardType === CUSTOM_YAML_CARD_TYPE;

    try {
      if (isNativeCard) {
        await this._addNativeCard(cardType);
      } else {
        await this._add3rdPartyCard(cardType);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      this._showToast(`Failed to add card: ${msg}`, 'error');
    }
  }

  private _openImagePopup(imageUrl: string, title: string): void {
    this._imagePopupUrl = imageUrl;
    this._imagePopupTitle = title;
    this._showImagePopup = true;
  }

  private _renderImagePopup(): TemplateResult {
    if (!this._showImagePopup) {
      return html``;
    }

    return html`
      <div class="image-popup-overlay" @click=${() => (this._showImagePopup = false)}>
        <div class="image-popup-content" @click=${(e: Event) => e.stopPropagation()}>
          <div class="image-popup-header">
            <h3>${this._imagePopupTitle}</h3>
            <button class="close-button" @click=${() => (this._showImagePopup = false)}>×</button>
          </div>
          <div class="image-popup-body">
            <img src="${this._imagePopupUrl}" alt="${this._imagePopupTitle}" />
          </div>
        </div>
      </div>
    `;
  }

  private _renderFavoriteDialog(): TemplateResult {
    if (!this._showFavoriteDialog || !this._favoriteRowToSave) {
      return html``;
    }

    return html`
      <uc-favorite-dialog
        .hass=${this.hass}
        .row=${this._favoriteRowToSave}
        .open=${this._showFavoriteDialog}
        @close=${() => {
          this._showFavoriteDialog = false;
          this._favoriteRowToSave = null;
        }}
        @saved=${(e: CustomEvent) => {
          this._showToast(`"${e.detail.name}" saved to favorites!`, 'success');
        }}
      ></uc-favorite-dialog>
    `;
  }

  private _renderVariableMappingDialog(): TemplateResult {
    if (!this._showVariableMappingDialog || this._missingVariables.length === 0) {
      return html``;
    }

    return html`
      <uc-variable-mapping-dialog
        .hass=${this.hass}
        .missingVariables=${this._missingVariables}
        .open=${this._showVariableMappingDialog}
        @confirm=${(e: CustomEvent) => {
          // Handle card-specific variables from the mapping dialog
          const cardVarsToCreate = e.detail?.cardVarsToCreate || [];

          if (cardVarsToCreate.length > 0) {
            // Add variables to card config as card-specific
            const currentCardVars = this.config._customVariables || [];
            const newCardVars = cardVarsToCreate.map((v: any, index: number) => ({
              id: `var-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              name: v.name,
              entity: v.entity,
              value_type: v.valueType,
              attribute_name: v.attributeName,
              order: currentCardVars.length + index,
              created: new Date().toISOString(),
              isGlobal: false, // Card-specific, not global
            }));

            // Update config with new card-specific variables
            this._emitConfigNow({
              ...this.config,
              _customVariables: [...currentCardVars, ...newCardVars],
            });
          }

          this._showVariableMappingDialog = false;
          this._missingVariables = [];
          this._showToast('Variables created successfully!', 'success');
        }}
        @cancel=${() => {
          this._showVariableMappingDialog = false;
          this._missingVariables = [];
        }}
        @skip=${() => {
          this._showVariableMappingDialog = false;
          this._missingVariables = [];
        }}
      ></uc-variable-mapping-dialog>
    `;
  }

  private _renderImportDialog(): TemplateResult {
    return html`
      <uc-import-dialog
        .hass=${this.hass}
        .open=${this._showImportDialog}
        @close=${() => (this._showImportDialog = false)}
        @import=${this._handleImport}
      ></uc-import-dialog>
    `;
  }

  private _closeToolbarMenuOnOutside = (e: Event): void => {
    if (!this._toolbarMenuOpen) return;
    const path = e.composedPath();
    const menu = this.renderRoot.querySelector('.tb-menu');
    const toolbar = this.renderRoot.querySelector('.builder-toolbar');
    if ((menu && path.includes(menu)) || (toolbar && path.includes(toolbar))) return;
    this._toolbarMenuOpen = false;
  };

  private _closeToolbarMenuOnEscape = (e: KeyboardEvent): void => {
    if (this._toolbarMenuOpen && e.key === 'Escape') {
      e.stopPropagation();
      this._toolbarMenuOpen = false;
    }
  };

  private _renderToolbarMenu(lang: string): TemplateResult {
    const rows = this.config?.layout?.rows?.length ?? 0;
    const item = (
      icon: string,
      label: string,
      run: () => void,
      opts: { disabled?: boolean; highlight?: boolean } = {}
    ) => html`
      <button
        class="tb-menu-item ${opts.highlight ? 'highlight' : ''}"
        role="menuitem"
        ?disabled=${!!opts.disabled}
        @click=${(e: Event) => {
          e.stopPropagation();
          this._toolbarMenuOpen = false;
          run();
        }}
      >
        <ha-icon icon=${icon}></ha-icon>
        <span>${label}</span>
      </button>
    `;
    return html`
      <div class="tb-menu" role="menu">
        ${item(
          'mdi:unfold-less-horizontal',
          localize('editor.layout.collapse_all_rows_tooltip', lang, 'Collapse all rows'),
          () => this._collapseAllRows(new Event('click')),
          { disabled: rows === 0 }
        )}
        ${item(
          'mdi:unfold-more-horizontal',
          localize('editor.layout.expand_all_rows_tooltip', lang, 'Expand all rows'),
          () => this._expandAllRows(new Event('click')),
          { disabled: this._collapsedRows.size === 0 }
        )}
        <div class="tb-menu-sep" role="separator"></div>
        ${item(
          'mdi:find-replace',
          localize('editor.layout.entity_replace_tooltip', lang, 'Find and replace entity IDs in this layout'),
          () => (this._showEntityReplaceDialog = true)
        )}
        ${item(
          'mdi:resistor-nodes',
          localize('editor.layout.remap_entities_tooltip', lang, 'Remap all entities in this card'),
          () => this._remapCardEntities(),
          { disabled: rows === 0 }
        )}
        <div class="tb-menu-sep" role="separator"></div>
        ${item(
          'mdi:export',
          localize('editor.layout.export_card_tooltip', lang, 'Export entire card configuration to clipboard'),
          () => this._exportCard()
        )}
        ${item(
          'mdi:import',
          localize('editor.layout.import_card_tooltip', lang, 'Import card configuration from clipboard'),
          () => this._importCard(),
          { highlight: this._hasCardClipboard }
        )}
        ${this._isCloudAuthenticated || this.cloudUser
          ? item('mdi:share-variant', 'Share your current layout on ultracard.io', () =>
              this._openSharePresetDialog()
            )
          : ''}
        <div class="tb-menu-sep" role="separator"></div>
        ${item(
          'mdi:keyboard',
          localize('editor.layout.keyboard_shortcuts', lang, 'Keyboard Shortcuts'),
          () => (this._showKeyboardShortcuts = true)
        )}
      </div>
    `;
  }

  private _syncOnboardingState(): void {
    this._onboardingState = ucEditorOnboardingService.getState();
    this._showOnboarding = ucEditorOnboardingService.shouldShow();
  }

  private _completeOnboardingStep(
    step: 'add_row' | 'add_module' | 'pick_entity' | 'preview_breakpoints'
  ): void {
    if (!this._showOnboarding && !ucEditorOnboardingService.shouldShow()) return;
    ucEditorOnboardingService.completeStep(step);
    this._syncOnboardingState();
  }

  private _handleOnboardingAction = (e: CustomEvent<{ action: OnboardingAction }>): void => {
    const action = e.detail?.action;
    if (!action) return;

    switch (action) {
      case 'dismiss':
        ucEditorOnboardingService.dismiss();
        this._syncOnboardingState();
        break;
      case 'open_presets':
        ucEditorOnboardingService.dismiss();
        this._syncOnboardingState();
        this._targetLastColumnForAdd();
        this._activeModuleSelectorTab = 'presets';
        this._showModuleSelector = true;
        break;
      case 'add_row':
        this._addRow();
        this._completeOnboardingStep('add_row');
        break;
      case 'add_module':
        this._targetLastColumnForAdd();
        this._activeModuleSelectorTab = 'modules';
        this._showModuleSelector = true;
        break;
      case 'pick_entity':
        // Open first module settings if present; otherwise open module selector
        {
          const layout = this._ensureLayout();
          const firstMod = layout.rows?.[0]?.columns?.[0]?.modules?.[0];
          if (firstMod) {
            this._selectedModule = { rowIndex: 0, columnIndex: 0, moduleIndex: 0 };
            this._showModuleSettings = true;
            this._activeModuleTab = 'general';
            this._completeOnboardingStep('pick_entity');
          } else {
            this._activeModuleSelectorTab = 'modules';
            this._showModuleSelector = true;
          }
        }
        break;
      case 'preview_breakpoints':
        this._previewBreakpoint = this._previewBreakpoint === 'desktop' ? 'mobile' : 'desktop';
        ucModulePreviewService.setPreviewBreakpoint(this._previewBreakpoint);
        this._completeOnboardingStep('preview_breakpoints');
        this.requestUpdate();
        break;
    }
  };

  private _renderKeyboardShortcutsDialog(): TemplateResult {
    const mod = this._isMac() ? '⌘' : 'Ctrl';
    const lang = this.hass?.locale?.language || 'en';
    const shortcuts = [
      { keys: `${mod}+Z`, action: localize('editor.layout.undo', lang, 'Undo') },
      { keys: `${mod}+Shift+Z`, action: localize('editor.layout.redo', lang, 'Redo') },
      { keys: `${mod}+Y`, action: localize('editor.layout.redo', lang, 'Redo') },
      {
        keys: 'Esc',
        action: localize('editor.layout.keyboard_exit_fullscreen', lang, 'Exit Full Screen'),
      },
    ];
    return html`
      <div
        class="shortcode-dialog-overlay"
        @click=${(e: Event) => {
          if (e.target === e.currentTarget) this._showKeyboardShortcuts = false;
        }}
      >
        <div
          class="shortcode-dialog"
          @click=${(e: Event) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label="${localize('editor.layout.keyboard_shortcuts', lang, 'Keyboard Shortcuts')}"
        >
          <div class="shortcode-dialog-header">
            <span class="shortcode-dialog-title"
              >${localize('editor.layout.keyboard_shortcuts', lang, 'Keyboard Shortcuts')}</span
            >
            <button
              class="shortcode-dialog-close"
              @click=${() => (this._showKeyboardShortcuts = false)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
          <div style="padding: 16px; display: flex; flex-direction: column; gap: 10px;">
            ${shortcuts.map(
              s => html`
                <div
                  style="display: flex; justify-content: space-between; align-items: center; gap: 16px;"
                >
                  <span style="font-size: 13px; color: var(--primary-text-color);"
                    >${s.action}</span
                  >
                  <kbd
                    style="font-family: ui-monospace, monospace; font-size: 12px; padding: 3px 8px; background: var(--secondary-background-color); border: 1px solid var(--divider-color); border-radius: 4px; color: var(--primary-text-color); white-space: nowrap;"
                    >${s.keys}</kbd
                  >
                </div>
              `
            )}
          </div>
        </div>
      </div>
    `;
  }

  private _renderEntityReplaceDialog(): TemplateResult {
    return html`
      <uc-entity-replace-dialog
        .open=${this._showEntityReplaceDialog}
        .hass=${this.hass}
        @dialog-closed=${() => (this._showEntityReplaceDialog = false)}
        @entity-replace=${(e: CustomEvent<{ from: string; to: string }>) => {
          const { from, to } = e.detail;
          this._showEntityReplaceDialog = false;
          this._applyEntityReplaceInLayout(from, to);
        }}
      ></uc-entity-replace-dialog>
    `;
  }

  private _renderShortcodeDialog(): TemplateResult {
    if (!this._shortcodeDialogText) return html``;
    return html`
      <div
        class="shortcode-dialog-overlay"
        @click=${(e: Event) => e.target === e.currentTarget && this._closeShortcodeDialog()}
      >
        <div class="shortcode-dialog" @click=${(e: Event) => e.stopPropagation()}>
          <div class="shortcode-dialog-header">
            <span class="shortcode-dialog-title">Copy export manually</span>
            <button
              class="shortcode-dialog-close"
              @click=${this._closeShortcodeDialog}
              aria-label="Close"
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </div>
          <p class="shortcode-dialog-hint">
            Clipboard isn't available here (e.g. on mobile). Select the text below and copy it
            yourself, or use the Copy button if it works.
          </p>
          <textarea
            class="shortcode-dialog-textarea"
            readonly
            .value=${this._shortcodeDialogText}
            rows="12"
          ></textarea>
          <div class="shortcode-dialog-actions">
            <button class="shortcode-dialog-copy" @click=${this._copyShortcodeFromDialog}>
              <ha-icon icon="mdi:content-copy"></ha-icon>
              Copy
            </button>
            <button class="shortcode-dialog-close-btn" @click=${this._closeShortcodeDialog}>
              Close
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private _handleImport(e: CustomEvent<ExportData>): void {
    const importData = e.detail;

    if (importData.type === 'ultra-card-row') {
      // Check for entities in the imported row
      const rowData = importData.data as CardRow;
      const entityReferences = entityDetector.scanRow(rowData);

      if (entityReferences.length > 0) {
        // Show entity mapping dialog for row import
        this._showRowImportMappingDialog(
          rowData,
          entityReferences,
          importData.metadata?.name || 'Imported Row'
        );
      } else {
        // No entities, add row directly
        this._addImportedRow(rowData, importData.metadata?.name || 'Imported Row');
      }
    } else if (importData.type === 'ultra-card-layout') {
      // Replace entire layout (with confirmation)
      void this._confirmReplace('layout').then(confirmed => {
        if (!confirmed) return;
        const newLayout = importData.data as { rows: CardRow[] };
        if (!this._isUndoRedoAction) {
          this._saveStateToUndoStack();
          this._redoStack = [];
        }
        this._updateConfig({ layout: newLayout, _contentOrigin: 'imported' });
        this._showToast(`Layout "${importData.metadata.name}" imported successfully!`, 'success');
      });
    } else if (importData.type === 'ultra-card-module') {
      // Add module to selected column
      if (this._selectedRowIndex >= 0 && this._selectedColumnIndex >= 0) {
        const layout = this._ensureLayout();
        const column = layout.rows[this._selectedRowIndex]?.columns[this._selectedColumnIndex];
        if (column) {
          const newModule = importData.data as CardModule;
          column.modules.push(newModule);
          if (!this._isUndoRedoAction) {
            this._saveStateToUndoStack();
            this._redoStack = [];
          }
          this._updateConfig({ layout, _contentOrigin: 'imported' });
          this._showToast(`Module "${importData.metadata.name}" imported successfully!`, 'success');
        }
      } else {
        this._showToast('Please select a column to add the module to', 'error');
      }
    }
  }
  private _showRowImportMappingDialog(
    rowData: CardRow,
    entityReferences: EntityReference[],
    rowName: string
  ): void {
    if (this._entityMappingOpen) {
      return;
    }
    this._entityMappingOpen = true;

    // Show the simple entity mapper dialog
    simpleEntityMapper.show(
      this.hass,
      `Map Entities for "${rowName}"`,
      entityReferences,
      (mappings: EntityMapping[]) => {
        this._entityMappingOpen = false;
        this._addImportedRowWithMappings(rowData, mappings, rowName);
      },
      () => {
        this._entityMappingOpen = false;
        // Cancel - add row with original entities (no mappings)
        this._addImportedRow(rowData, rowName);
      }
    );
  }
  private _addImportedRow(rowData: CardRow, rowName: string): void {
    const layout = this._ensureLayout();
    const newRow = this._cloneRowWithNewIds(rowData);

    // Insert after current selected row or at the end
    const insertIndex =
      this._selectedRowIndex >= 0 ? this._selectedRowIndex + 1 : layout.rows.length;
    layout.rows.splice(insertIndex, 0, newRow);

    this._updateConfig({
      layout,
      _contentOrigin: 'imported',
    });
    this._showToast(`Row "${rowName}" imported successfully!`, 'success');

    // Check for missing variables in the imported row
    const missingVars = findMissingVariables(newRow);
    if (missingVars.length > 0) {
      this._missingVariables = missingVars;
      this._showVariableMappingDialog = true;
    }
  }

  private _addImportedRowWithMappings(
    rowData: CardRow,
    mappings: EntityMapping[],
    rowName: string
  ): void {
    const layout = this._ensureLayout();

    // Apply entity mappings to row
    const mappedRow = entityMapper.applyMappingToRow(rowData, mappings);
    const newRow = this._cloneRowWithNewIds(mappedRow);

    // Insert after current selected row or at the end
    const insertIndex =
      this._selectedRowIndex >= 0 ? this._selectedRowIndex + 1 : layout.rows.length;
    layout.rows.splice(insertIndex, 0, newRow);

    this._updateConfig({
      layout,
      _contentOrigin: 'imported',
    });
    this._showToast(
      `Row "${rowName}" imported successfully with ${mappings.length} entity mapping(s)!`,
      'success'
    );

    // Check for missing variables in the imported row
    const missingVars = findMissingVariables(newRow);
    if (missingVars.length > 0) {
      this._missingVariables = missingVars;
      this._showVariableMappingDialog = true;
    }
  }

  // Layout Module Rules - centralized logic for layout module behavior
  private async _getDefaultCardConfig(cardType: string, fullCardType: string): Promise<any> {
    // Validate card type
    if (!cardType || cardType.trim() === '') {
      throw new Error('Card type is required');
    }

    // First try using HA's card creation helper if available
    try {
      const haHelper = await this._tryHACardHelper(fullCardType);
      if (haHelper && typeof haHelper === 'object') {
        return haHelper;
      }
    } catch (error) {}

    // Then try to get stub config from the card itself
    try {
      const stubConfig = await this._tryGetStubConfig(cardType);
      if (stubConfig && typeof stubConfig === 'object') {
        return stubConfig;
      }
    } catch (error) {}

    // Try hardcoded defaults for known problematic cards
    const hardcodedConfig = this._getHardcodedDefault(fullCardType);
    if (hardcodedConfig) {
      return hardcodedConfig;
    }

    // Only use minimal fallback if everything else fails
    return {
      type: fullCardType,
    };
  }
  private async _tryHACardHelper(fullCardType: string): Promise<any | null> {
    // Try to use Home Assistant's card helper to get default config
    // This leverages HA's own card creation mechanism
    if (!this.hass) return null;

    try {
      // Check if HA's card helper is available
      const helpers = (window as any).customCards;
      if (helpers && typeof helpers.createCardElement === 'function') {
        // Create a temporary config with just the type
        const tempConfig = { type: fullCardType };

        // Try to create the element to trigger any default config generation
        const element = await helpers.createCardElement(tempConfig);

        if (element && typeof element.getStubConfig === 'function') {
          const config = await element.getStubConfig();
          return config;
        }
      }

      // Try using HA's lovelace config if available
      const lovelace = (this.hass as any).lovelace;
      if (lovelace && lovelace.config && lovelace.config.views) {
        // Look for similar cards in the current dashboard
        for (const view of lovelace.config.views) {
          if (view.cards) {
            for (const card of view.cards) {
              if (card.type === fullCardType) {
                // Return a copy without any entity-specific data
                const template = { ...card };
                delete template.entity;
                delete template.entities;
                return template;
              }
            }
          }
        }
      }
    } catch (error) {}

    return null;
  }

  private _getHardcodedDefault(fullCardType: string): any | null {
    // Hardcoded defaults for cards that have known issues with getStubConfig
    const defaults: Record<string, any> = {
      'custom:apexcharts-card': {
        type: 'custom:apexcharts-card',
        header: {
          show: true,
          title: 'ApexCharts Card',
          show_states: true,
          colorize_states: true,
        },
        series: [
          {
            entity: 'sensor.temperature',
            data_generator: `// REMOVE ME\nconst now = new Date();\nconst data = [];\nfor(let i = 0; i <= 24; i++) {\n  data.push([now.getTime() - i * 1000 * 60 * 60, Math.floor((Math.random() * 10) + 1)])\n}\nreturn data.reverse();`,
          },
        ],
        graph_span: '24h',
      },
      'custom:button-card': {
        type: 'custom:button-card',
        entity: 'light.example',
        name: 'Example Light',
        icon: 'mdi:lightbulb',
        tap_action: {
          action: 'toggle',
        },
      },
      'custom:mini-graph-card': {
        type: 'custom:mini-graph-card',
        entities: [
          {
            entity: 'sensor.temperature',
          },
        ],
        hours_to_show: 24,
        points_per_hour: 4,
        line_width: 2,
        line_color: 'var(--primary-color)',
      },
      'custom:weather-card': {
        type: 'custom:weather-card',
        entity: 'weather.home',
        name: 'Weather',
      },
      'custom:vacuum-card': {
        type: 'custom:vacuum-card',
        entity: 'vacuum.robot',
        map: 'camera.vacuum_map',
      },
      'custom:fold-entity-row': {
        type: 'custom:fold-entity-row',
        head: {
          entity: 'group.all_lights',
          name: 'All Lights',
        },
        entities: [],
      },
    };

    return defaults[fullCardType] || null;
  }

  private async _tryGetStubConfig(cardType: string): Promise<any | null> {
    const elementName = cardType.startsWith('custom:') ? cardType.substring(7) : cardType;

    // Native HA cards expect an entity shortlist plus a fallback list, which the
    // generic 3rd-party call below does not provide.
    if (ucNativeCardsService.isNativeCard(elementName)) {
      return ucNativeCardsService.getStubConfig(elementName, this.hass);
    }

    // Get the card element constructor
    const cardConstructor = customElements.get(elementName);
    if (!cardConstructor) {
      return null;
    }

    try {
      let stubConfigPromise: Promise<any> | null = null;

      // Try static method first (most common - used by ApexCharts, etc.)
      if (typeof (cardConstructor as any).getStubConfig === 'function') {
        try {
          // Some cards need hass passed as a parameter to the static method
          const result = (cardConstructor as any).getStubConfig(this.hass);
          stubConfigPromise = Promise.resolve(result);
        } catch (staticError) {
          // If static fails, try without parameters (some cards don't expect parameters)
          try {
            const result = (cardConstructor as any).getStubConfig();
            stubConfigPromise = Promise.resolve(result);
          } catch (noParamError) {
            stubConfigPromise = null;
          }
        }

        if (!stubConfigPromise) {
        }
      }

      if (!stubConfigPromise) {
        // Try instance method (less common, but some cards use this)
        const element = document.createElement(elementName) as any;

        // Set hass on the element BEFORE calling getStubConfig
        if (this.hass) {
          element.hass = this.hass;
        }

        if (typeof element.getStubConfig === 'function') {
          stubConfigPromise = Promise.resolve(element.getStubConfig());
        } else {
          return null;
        }
      }

      // If we have a promise, race it with timeout
      if (stubConfigPromise) {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), 2000)
        );

        const stubConfig = await Promise.race([stubConfigPromise, timeoutPromise]);
        return stubConfig;
      } else {
        return null;
      }
    } catch (error) {
      return null;
    }
  }

  private async _add3rdPartyCard(cardType: string, skipProCheck: boolean = false): Promise<void> {
    const nested = this._hasNestedAddTarget();
    if (!nested && (this._selectedRowIndex === -1 || this._selectedColumnIndex === -1)) {
      return;
    }

    // Check if this is a native HA card (hui-* prefix)
    const isNativeCard = cardType.startsWith('hui-');

    // Ensure card type has custom: prefix if needed (but not for hui- cards)
    let fullCardType = cardType;
    if (!cardType.startsWith('custom:') && !cardType.startsWith('hui-')) {
      fullCardType = `custom:${cardType}`;
    }

    // Determine the YAML config type (hui-* cards use their short HA type)
    const yamlConfigType = isNativeCard ? normalizeNativeCardConfigType(cardType) : fullCardType;

    // Get card info for better display name
    let cardName: string;
    if (isNativeCard) {
      // Prefers HA's own label for the card, from the discovered catalog.
      const nativeCard = ucNativeCardsService.getNativeCardInfo(cardType);
      cardName = nativeCard ? nativeCard.name : cardType;
    } else {
      // For 3rd party cards, use the external cards service
      const cardInfo = ucExternalCardsService.getCardInfo(cardType);
      cardName = cardInfo ? cardInfo.name : cardType;
    }

    // Create external card module with better default config
    const defaultConfig = await this._getDefaultCardConfig(cardType, fullCardType);
    const normalizedConfig = {
      ...defaultConfig,
      type: yamlConfigType,
    };
    const newModule = {
      id: `external-card-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'external_card' as const,
      name: cardName, // Use the card's friendly name
      card_type: cardType, // Store the original type (without custom: prefix)
      card_config: normalizedConfig,
    };

    if (nested) {
      this._addPrebuiltModule(newModule as CardModule);
      this._showModuleSelector = false;
      await this._refreshGlobalExternalCardCount();
      return;
    }

    const layout = this._ensureLayout();
    const column = layout.rows[this._selectedRowIndex]?.columns[this._selectedColumnIndex];
    if (!column) return;

    // Add to column
    const newLayout = {
      rows: layout.rows.map((r, rIndex) => {
        if (rIndex === this._selectedRowIndex) {
          return {
            ...r,
            columns: r.columns.map((c, cIndex) => {
              if (cIndex === this._selectedColumnIndex) {
                return {
                  ...c,
                  modules: [...(c.modules || []), newModule as any],
                };
              }
              return c;
            }),
          };
        }
        return r;
      }),
    };

    this._updateLayout(newLayout);
    this._showModuleSelector = false;

    // Invalidate cache immediately for instant lock status update

    // Refresh the global count after adding
    await this._refreshGlobalExternalCardCount();

    // Open standard module settings popup immediately for configuration
    const moduleIndex = (column.modules || []).length;
    this._selectedModule = {
      rowIndex: this._selectedRowIndex,
      columnIndex: this._selectedColumnIndex,
      moduleIndex: moduleIndex,
    };
    this._showModuleSettings = true;

    // Check if the card has a native editor
    const editorType = `${cardType}-editor`;
    const editorElement = customElements.get(editorType);
    const hasEditor =
      isNativeCard ||
      (editorElement !== undefined && !(editorElement.prototype instanceof HTMLUnknownElement));

    // If no native editor, switch to YAML tab
    this._activeModuleTab = hasEditor ? 'general' : 'yaml';
  }

  private _isLayoutModule(moduleType: string): boolean {
    return isLayoutModuleType(moduleType);
  }

  /**
   * Returns the parent layout container that a newly added module would be
   * dropped into (1st, 2nd, or 3rd nesting level). Used to apply parent-aware
   * defaults — e.g. `stack_layer: center` when dropping into a Stack Overlay.
   */
  private _getParentStackTarget(layout: LayoutConfig): CardModule | null {
    const row = layout.rows[this._selectedRowIndex];
    const col = row?.columns[this._selectedColumnIndex];
    if (!col || this._selectedLayoutModuleIndex < 0) return null;

    const lvl1 = col.modules?.[this._selectedLayoutModuleIndex] as any;
    if (!lvl1) return null;
    if (this._selectedNestedNestedChildIndex >= 0 && this._selectedNestedChildIndex >= 0) {
      const lvl2 = lvl1.modules?.[this._selectedNestedChildIndex];
      const lvl3 = lvl2?.modules?.[this._selectedNestedNestedChildIndex];
      return (lvl3 as CardModule) || null;
    }
    if (this._selectedNestedChildIndex >= 0) {
      const lvl2 = lvl1.modules?.[this._selectedNestedChildIndex];
      return (lvl2 as CardModule) || null;
    }
    return lvl1 as CardModule;
  }

  private _shouldAutoOpenSettings(moduleType: string): boolean {
    // Layout modules should NOT auto-open settings
    if (this._isLayoutModule(moduleType)) {
      return false;
    }
    // All other modules should auto-open settings
    return true;
  }

  /**
   * Get the current layout for a specific breakpoint
   */
  private _getBreakpointLayout(
    row: CardRow,
    breakpoint: DeviceBreakpoint
  ): { layout: string; custom?: string | undefined } {
    if (breakpoint === 'desktop') {
      return {
        layout: row.column_layout || '1-col',
        custom: row.custom_column_sizing,
      };
    }

    const responsiveLayouts = row.responsive_column_layouts;
    if (!responsiveLayouts || !responsiveLayouts[breakpoint]) {
      // Inherit from desktop
      return {
        layout: row.column_layout || '1-col',
        custom: row.custom_column_sizing,
      };
    }

    return {
      layout: responsiveLayouts[breakpoint]!.layout,
      custom: responsiveLayouts[breakpoint]!.custom_sizing,
    };
  }

  /**
   * Check if a breakpoint has a custom override (not inheriting from desktop)
   */
  private _hasBreakpointOverride(row: CardRow, breakpoint: DeviceBreakpoint): boolean {
    if (breakpoint === 'desktop') return true; // Desktop is always "set"
    return !!row.responsive_column_layouts?.[breakpoint];
  }

  /**
   * Get available layouts for a breakpoint based on column divisibility
   * For non-desktop breakpoints, layouts must evenly divide the desktop column count
   * e.g., 4 desktop columns can use 4, 2, or 1 column layouts (not 3)
   */
  private _getAvailableLayoutsForBreakpoint(
    desktopColumnCount: number,
    breakpoint: DeviceBreakpoint
  ): Array<{ id: string; name: string; proportions: number[]; columnCount: number }> {
    if (breakpoint === 'desktop') {
      // Desktop can use any layout
      return this.COLUMN_LAYOUTS;
    }

    // Non-desktop breakpoints can only use layouts where desktop columns
    // evenly divide by the layout's column count (columns wrap properly)
    // e.g., 4 columns: 4, 2, 1 are valid (4%4=0, 4%2=0, 4%1=0)
    //       4 columns: 3 is invalid (4%3≠0 - can't fit 4 items in 3 columns evenly)
    return this.COLUMN_LAYOUTS.filter(l => desktopColumnCount % l.columnCount === 0);
  }

  private _renderColumnLayoutSelector(): TemplateResult {
    const layout = this._ensureLayout();
    const currentRow = layout.rows[this._selectedRowForLayout];
    const desktopColumnCount = currentRow ? currentRow.columns.length : 1;
    const breakpoint = this._columnLayoutBreakpoint;

    // Get the current layout for the selected breakpoint
    const { layout: currentLayoutId, custom: currentCustomSizing } = this._getBreakpointLayout(
      currentRow,
      breakpoint
    );
    const migratedLayoutId = this._migrateLegacyLayoutId(currentLayoutId);
    const isCustomLayout = currentLayoutId === 'custom';
    const hasOverride = this._hasBreakpointOverride(currentRow, breakpoint);

    // For desktop: show layouts for current column count (can add/remove columns)
    // For other breakpoints: show layouts up to desktop column count
    const availableLayouts =
      breakpoint === 'desktop'
        ? this._getLayoutsForColumnCount(desktopColumnCount)
        : this._getAvailableLayoutsForBreakpoint(desktopColumnCount, breakpoint);

    // Breakpoint info for display
    const breakpointLabels: Record<
      DeviceBreakpoint,
      { label: string; icon: string; description: string }
    > = {
      desktop: {
        label: 'Desktop',
        icon: 'mdi:monitor',
        description: '≥1381px - Sets the base column structure',
      },
      laptop: { label: 'Laptop', icon: 'mdi:laptop', description: '1025px - 1380px' },
      tablet: { label: 'Tablet', icon: 'mdi:tablet', description: '601px - 1024px' },
      mobile: { label: 'Mobile', icon: 'mdi:cellphone', description: '≤600px' },
    };

    return html`
      <div class="column-layout-selector-popup">
        <div
          class="popup-overlay"
          @click=${() => {
            this._showColumnLayoutSelector = false;
            this._columnLayoutBreakpoint = 'desktop'; // Reset to desktop on close
          }}
        ></div>
        <div class="selector-content draggable-popup" id="column-layout-selector-popup">
          <div
            class="selector-header"
            @pointerdown=${(e: PointerEvent) => {
              const popup = (e.target as HTMLElement).closest('.selector-content') as HTMLElement;
              if (popup) this._startPopupDrag(e, popup);
            }}
          >
            <h3>Responsive Column Layout</h3>
            <p>Configure how columns appear at different screen sizes</p>
          </div>

          <!-- Breakpoint Tabs -->
          <div class="breakpoint-tabs">
            ${(['desktop', 'laptop', 'tablet', 'mobile'] as DeviceBreakpoint[]).map(bp => {
              const info = breakpointLabels[bp];
              const bpHasOverride = this._hasBreakpointOverride(currentRow, bp);
              return html`
                <button
                  class="breakpoint-tab ${breakpoint === bp ? 'active' : ''} ${
                    bpHasOverride && bp !== 'desktop' ? 'has-override' : ''
                  }"
                  @click=${() => {
                    this._columnLayoutBreakpoint = bp;
                    // Reset custom sizing input when switching breakpoints
                    const bpLayout = this._getBreakpointLayout(currentRow, bp);
                    if (bpLayout.layout === 'custom' && bpLayout.custom) {
                      this._customSizingInput = bpLayout.custom;
                      this._customSizingValid = true;
                      this._customSizingError = '';
                    } else {
                      this._customSizingInput = '';
                      this._customSizingValid = false;
                      this._customSizingError = '';
                    }
                  }}
                  title="${info.description}"
                >
                  <ha-icon icon="${info.icon}"></ha-icon>
                  <span class="tab-label">${info.label}</span>
                  ${
                    bpHasOverride && bp !== 'desktop'
                      ? html`<span class="override-dot"></span>`
                      : ''
                  }
                </button>
              `;
            })}
          </div>

          <div class="selector-body">
            <!-- Breakpoint Info -->
            <div class="breakpoint-info">
              <ha-icon icon="${breakpointLabels[breakpoint].icon}"></ha-icon>
              <div class="breakpoint-details">
                <div class="breakpoint-label">${breakpointLabels[breakpoint].label}</div>
                <div class="breakpoint-description">
                  ${breakpointLabels[breakpoint].description}
                </div>
              </div>
              ${
                breakpoint !== 'desktop' && hasOverride
                  ? html`
                      <button
                        class="clear-override-btn"
                        @click=${() => this._clearBreakpointLayout(breakpoint)}
                        title="Clear override and inherit from desktop"
                      >
                        <ha-icon icon="mdi:close"></ha-icon>
                        Clear
                      </button>
                    `
                  : ''
              }
            </div>

            ${
              breakpoint === 'desktop'
                ? html`
                    <div class="desktop-note">
                      <ha-icon icon="mdi:information-outline"></ha-icon>
                      <span
                        >Desktop defines the number of columns. Other breakpoints can rearrange them
                        differently.</span
                      >
                    </div>
                  `
                : html`
                    <div class="inherit-note ${!hasOverride ? 'active' : ''}">
                      <ha-icon icon="${hasOverride ? 'mdi:pencil' : 'mdi:link-variant'}"></ha-icon>
                      <span
                        >${
                          hasOverride
                            ? 'Custom layout set for this breakpoint'
                            : `Inheriting from desktop (${desktopColumnCount} column${desktopColumnCount !== 1 ? 's' : ''})`
                        }</span
                      >
                    </div>
                  `
            }

            <div class="layout-options">
              ${availableLayouts.map(
                layoutOpt => html`
                  <button
                    class="layout-option-btn ${
                      layoutOpt.id === currentLayoutId || layoutOpt.id === migratedLayoutId
                        ? 'current'
                        : ''
                    }"
                    @click=${() => this._setBreakpointLayout(breakpoint, layoutOpt.id)}
                    title="${layoutOpt.name} (${layoutOpt.columnCount} column${
                      layoutOpt.columnCount !== 1 ? 's' : ''
                    })"
                  >
                    <div class="layout-visual">
                      <div class="layout-icon-large">
                        ${unsafeHTML(this._createColumnIconHTML(layoutOpt.proportions))}
                      </div>
                    </div>
                    <div class="layout-name">${layoutOpt.name}</div>
                    <div class="layout-columns">
                      ${layoutOpt.columnCount} col${layoutOpt.columnCount !== 1 ? 's' : ''}
                    </div>
                    ${
                      layoutOpt.id === currentLayoutId || layoutOpt.id === migratedLayoutId
                        ? html`<div class="current-badge">Current</div>`
                        : ''
                    }
                  </button>
                `
              )}
            </div>

            <!-- Custom Sizing Section -->
            <div class="custom-sizing-section">
              <div class="custom-sizing-title">Custom Sizing</div>
              <div class="custom-sizing-description">
                Enter custom CSS grid sizing (e.g.,
                "${this._getCustomSizingPlaceholder(desktopColumnCount)}").
                ${
                  breakpoint === 'desktop'
                    ? `Must have exactly ${desktopColumnCount} value${desktopColumnCount !== 1 ? 's' : ''}.`
                    : `Valid column counts: ${this._getValidColumnCountsForBreakpoint(desktopColumnCount).join(', ')} (must divide evenly into ${desktopColumnCount}).`
                }
              </div>

              <input
                type="text"
                class="custom-sizing-input ${this._customSizingError ? 'has-error' : ''}"
                placeholder="${this._getCustomSizingPlaceholder(desktopColumnCount)}"
                .value="${this._customSizingInput || currentCustomSizing || ''}"
                @input=${(e: Event) =>
                  this._onCustomSizingInputBreakpoint(e, breakpoint, desktopColumnCount)}
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key === 'Enter' && this._customSizingValid) {
                    this._applyCustomSizingBreakpoint(breakpoint);
                  }
                }}
              />

              ${
                this._customSizingError
                  ? html` <div class="validation-error">${this._customSizingError}</div> `
                  : ''
              }
              ${
                isCustomLayout
                  ? html`<div class="current-custom-badge">Currently using custom sizing</div>`
                  : ''
              }
            </div>
          </div>

          <!-- Footer with Apply & Close button -->
          <div class="selector-footer">
            <button
              class="close-selector-btn"
              @click=${() => {
                this._showColumnLayoutSelector = false;
                this._columnLayoutBreakpoint = 'desktop';
                this._customSizingInput = '';
                this._customSizingValid = false;
                this._customSizingError = '';
              }}
            >
              <ha-icon icon="mdi:check"></ha-icon>
              Done
            </button>
          </div>

          <!-- Resize handle -->
          <div
            class="resize-handle"
            @pointerdown=${(e: PointerEvent) => {
              const popup = (e.target as HTMLElement).closest('.selector-content') as HTMLElement;
              if (popup) this._startPopupResize(e, popup);
            }}
            title="Drag to resize"
          >
            <ha-icon icon="mdi:resize-bottom-right"></ha-icon>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Set layout for a specific breakpoint
   */
  private _setBreakpointLayout(breakpoint: DeviceBreakpoint, layoutId: string): void {
    if (this._selectedRowForLayout === -1) return;

    if (breakpoint === 'desktop') {
      // Desktop uses the original _changeColumnLayout which can add/remove columns
      this._changeColumnLayout(layoutId);
      return;
    }

    // Non-desktop breakpoints only change the layout style, never columns
    const layout = this._ensureLayout();
    const row = layout.rows[this._selectedRowForLayout];
    if (!row) return;

    const selectedLayout = this.COLUMN_LAYOUTS.find(l => l.id === layoutId);
    if (!selectedLayout) return;

    const desktopColumnCount = row.columns.length;

    // Validate that the layout column count evenly divides desktop columns
    if (desktopColumnCount % selectedLayout.columnCount !== 0) {
      return; // Silently reject - shouldn't happen if UI is correct
    }

    // Create new layout
    const newLayout = JSON.parse(JSON.stringify(layout));
    const targetRow = newLayout.rows[this._selectedRowForLayout];

    // Initialize responsive_column_layouts if needed
    if (!targetRow.responsive_column_layouts) {
      targetRow.responsive_column_layouts = {};
    }

    // Set the breakpoint-specific layout
    targetRow.responsive_column_layouts[breakpoint] = {
      layout: layoutId,
    };

    this._updateLayout(newLayout);
  }

  /**
   * Clear a breakpoint's override (revert to inheriting from desktop)
   */
  private _clearBreakpointLayout(breakpoint: DeviceBreakpoint): void {
    if (this._selectedRowForLayout === -1 || breakpoint === 'desktop') return;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));
    const targetRow = newLayout.rows[this._selectedRowForLayout];

    if (targetRow.responsive_column_layouts?.[breakpoint]) {
      delete targetRow.responsive_column_layouts[breakpoint];

      // Clean up empty object
      if (Object.keys(targetRow.responsive_column_layouts).length === 0) {
        delete targetRow.responsive_column_layouts;
      }
    }

    this._updateLayout(newLayout);
  }

  /**
   * Get valid column counts for a breakpoint (must evenly divide desktop columns)
   */
  private _getValidColumnCountsForBreakpoint(desktopColumnCount: number): number[] {
    const validCounts: number[] = [];
    for (let i = 1; i <= desktopColumnCount; i++) {
      if (desktopColumnCount % i === 0) {
        validCounts.push(i);
      }
    }
    return validCounts;
  }

  /**
   * Handle custom sizing input for a specific breakpoint
   */
  private _onCustomSizingInputBreakpoint(
    e: Event,
    breakpoint: DeviceBreakpoint,
    desktopColumnCount: number
  ): void {
    const input = e.target as HTMLInputElement;
    this._customSizingInput = input.value;

    if (breakpoint === 'desktop') {
      // Desktop must have exactly desktopColumnCount values
      const validation = this._validateCustomColumnSizingExact(input.value, desktopColumnCount);
      this._customSizingValid = validation.valid;
      this._customSizingError = validation.error || '';
    } else {
      // Non-desktop must have a count that evenly divides desktop columns
      const validCounts = this._getValidColumnCountsForBreakpoint(desktopColumnCount);
      const validation = this._validateCustomColumnSizingDivisible(
        input.value,
        desktopColumnCount,
        validCounts
      );
      this._customSizingValid = validation.valid;
      this._customSizingError = validation.error || '';
    }

    // Auto-apply when valid
    if (this._customSizingValid && this._customSizingInput.trim()) {
      this._applyCustomSizingBreakpoint(breakpoint);
    }
  }

  /**
   * Validate custom column sizing with exact value count (for desktop)
   */
  private _validateCustomColumnSizingExact(
    value: string,
    exactCount: number
  ): { valid: boolean; error?: string | undefined } {
    if (!value.trim()) {
      return { valid: false, error: undefined };
    }

    const values = value
      .trim()
      .split(/\s+/)
      .filter(v => v);

    if (values.length !== exactCount) {
      return {
        valid: false,
        error: `Must have exactly ${exactCount} value${exactCount !== 1 ? 's' : ''}`,
      };
    }

    // Validate each value is a valid CSS grid value
    const validPattern =
      /^(\d+(\.\d+)?(fr|px|%|em|rem|vh|vw)|auto|minmax\(.+\)|min-content|max-content)$/i;
    for (const v of values) {
      if (!validPattern.test(v)) {
        return { valid: false, error: `Invalid value: ${v}` };
      }
    }

    return { valid: true };
  }

  /**
   * Validate custom column sizing for non-desktop breakpoints
   * Value count must evenly divide into desktop column count
   */
  private _validateCustomColumnSizingDivisible(
    value: string,
    desktopColumnCount: number,
    validCounts: number[]
  ): { valid: boolean; error?: string | undefined } {
    if (!value.trim()) {
      return { valid: false, error: undefined };
    }

    const values = value
      .trim()
      .split(/\s+/)
      .filter(v => v);

    if (!validCounts.includes(values.length)) {
      const validStr = validCounts.join(', ');
      return {
        valid: false,
        error: `Must have ${validStr} value${validCounts.length > 1 || validCounts[0] !== 1 ? 's' : ''} (must divide evenly into ${desktopColumnCount})`,
      };
    }

    // Validate each value is a valid CSS grid value
    const validPattern =
      /^(\d+(\.\d+)?(fr|px|%|em|rem|vh|vw)|auto|minmax\(.+\)|min-content|max-content)$/i;
    for (const v of values) {
      if (!validPattern.test(v)) {
        return { valid: false, error: `Invalid value: ${v}` };
      }
    }

    return { valid: true };
  }

  /**
   * Apply custom sizing for a specific breakpoint
   */
  private _applyCustomSizingBreakpoint(breakpoint: DeviceBreakpoint): void {
    if (!this._customSizingValid || !this._customSizingInput.trim()) return;

    const layout = this._ensureLayout();
    const newLayout = JSON.parse(JSON.stringify(layout));
    const targetRow = newLayout.rows[this._selectedRowForLayout];

    if (breakpoint === 'desktop') {
      targetRow.column_layout = 'custom';
      targetRow.custom_column_sizing = this._customSizingInput.trim();
    } else {
      // Initialize responsive_column_layouts if needed
      if (!targetRow.responsive_column_layouts) {
        targetRow.responsive_column_layouts = {};
      }
      targetRow.responsive_column_layouts[breakpoint] = {
        layout: 'custom',
        custom_sizing: this._customSizingInput.trim(),
      };
    }

    this._updateLayout(newLayout);
  }
  static override get styles() {
    return layoutTabStyles;
  }

  /**
   * Collect all hover effect configurations from the current card config
   */
  private _collectHoverEffectConfigs(): HoverEffectConfig[] {
    const configs: HoverEffectConfig[] = [];

    if (!this.config) return configs;

    // Collect from rows
    this.config.layout?.rows?.forEach(row => {
      if (row.design?.hover_effect) {
        configs.push(row.design.hover_effect);
      }

      // Collect from columns
      row.columns?.forEach(column => {
        if (column.design?.hover_effect) {
          configs.push(column.design.hover_effect);
        }

        // Collect from modules
        column.modules?.forEach(module => {
          if ((module as any).design?.hover_effect) {
            configs.push((module as any).design.hover_effect);
          }
        });
      });
    });

    return configs;
  }

  /**
   * Update hover effect styles based on current configuration
   */
  private _updateHoverEffectStyles(): void {
    if (!this.shadowRoot) return;

    const configs = this._collectHoverEffectConfigs();
    if (configs.length > 0) {
      UcHoverEffectsService.updateHoverEffectStyles(this.shadowRoot, configs);
    }
  }
}
