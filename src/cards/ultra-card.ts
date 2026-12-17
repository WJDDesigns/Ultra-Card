import { LitElement, html, css, TemplateResult, PropertyValues } from 'lit';
import { installAuthImageFallback } from '../utils/uc-auth-image';
import { repeat } from 'lit/directives/repeat.js';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant } from '../ha/types';
import {
  UltraCardConfig,
  CardModule,
  CardRow,
  CardColumn,
  TextModule,
  IconModule,
  IconConfig,
  HoverEffectConfig,
  DeviceBreakpoint,
  UserVisibility,
} from '../types';

/** Per-render context passed to row/column/module helpers to avoid recomputing per module. */
interface RenderContext {
  isHaPreview: boolean;
  isInCardEditor: boolean;
  isDashboardEditMode: boolean;
  breakpoint: DeviceBreakpoint;
  hass: HomeAssistant;
}
import { getModuleRegistry, isProModule } from '../modules';
import { getImageUrl } from '../utils/image-upload';
import { collectModuleTypesFromLayout, forEachNestedChildModules } from '../utils/uc-layout-module-types';
import { prefetchModuleChunksForLayout } from '../utils/uc-module-chunk-prefetch';
import { rememberNavigationDashboard } from '../services/uc-navigation-bootstrap';
import {
  hasTimeCondition,
  layoutHasTimeConditions,
  layoutRequiresBroadHassUpdates,
} from '../utils/uc-broad-hass-updates';
import { collectConfigEntityIds } from '../utils/uc-config-entity-ids';
import { UcMaxWaitDebounce } from '../utils/uc-max-wait-debounce';
import { collectRuntimeEntityIds } from '../utils/uc-runtime-entity-ids';
import { logicService } from '../services/logic-service';
import { entityOwnColor, hasStateColors, resolveStateColorsInConfig } from '../utils/uc-state-color';
import { LG_TINT_OPACITY_DEFAULT } from '../themes/uc-liquid-glass-filter';
import { ucLightSourceService } from '../services/uc-light-source-service';
import { TemplateService } from '../services/template-service';
import { configValidationService } from '../services/config-validation-service';
import { UcHoverEffectsService } from '../services/uc-hover-effects-service';
import { ucModulePreviewService } from '../services/uc-module-preview-service';
import { clockUpdateService } from '../services/clock-update-service';
import { ucCloudAuthService, CloudUser } from '../services/uc-cloud-auth-service';
import {
  lazyDynamicWeatherService,
  lazyLivingCanvasService,
  lazyVideoBgService,
  lazyBackgroundService,
  lazyNavigationService,
} from '../services/uc-heavy-services';
import {
  HIDDEN_IN_EDITOR_STYLE,
  responsiveDesignService,
} from '../services/uc-responsive-design-service';
import { UcGestureService } from '../services/uc-gesture-service';
import { Z_INDEX } from '../utils/uc-z-index';
import { computeBackgroundStyles } from '../utils/uc-color-utils';
import { generateCSSVariables } from '../utils/css-variable-utils';
import { build3dTransformStyles } from '../utils/transform-3d-utils';
import { getCurrentDashboardId } from '../utils/uc-dashboard-id';
import {
  adoptLeadingStyleSheets,
  getSharedStyleSheet,
  supportsAdoptedStyleSheets,
} from '../utils/uc-shared-stylesheets';
import { ucCustomVariablesService } from '../services/uc-custom-variables-service';
import { ucFavoriteColorsService } from '../services/uc-favorite-colors-service';
import {
  registerCardAppearanceTemplateSubscriptions,
  getCardAppearanceTemplateSignature,
  resolveCardAppearance,
  buildCardContainerStyleFromAppearance,
} from '../utils/card-appearance-template';
import { UC_ULTRA_CARD_HASS_READY } from '../utils/uc-pro-banner';
import { applyHaThemeToElement } from '../utils/uc-apply-ha-theme';
import { UC_THEME_BASE_CSS, ucThemeService } from '../services/uc-theme-service';
import { ucThemePageService } from '../services/uc-theme-page-service';
import { ucSectionsLayoutService } from '../services/uc-sections-layout-service';
import { loadUltraCardEditor } from '../editor/load-ultra-card-editor';
import { externalCardContainerService } from '../services/external-card-container-service';
import { ucCardInstanceRegistry } from '../services/uc-card-instance-registry';
import { releaseUnusedModuleInstances } from '../services/uc-module-lifecycle-service';
import { ucTimeMachineService } from '../services/uc-time-machine-service';
import { ensureLocaleLoaded, onLocaleLoaded } from '../localize/localize';
import { getSkipDefaultModules } from '../utils/uc-skip-default-modules';

type UserFiltered = { user_visibility?: UserVisibility | undefined };

/** Item has a Visible to Users filter (Show only for / Hide for). */
const hasUserFilter = (item: unknown): boolean =>
  !!(item as UserFiltered | undefined)?.user_visibility?.users?.length;

/** Item is hidden from the current user by its Visible to Users filter. */
const isHiddenForUser = (item: unknown): boolean =>
  hasUserFilter(item) &&
  !logicService.evaluateUserVisibility((item as UserFiltered).user_visibility);

@customElement('ultra-card')
export class UltraCard extends LitElement {
  private _hass: HomeAssistant | undefined;
  private _authImageUnsub: (() => void) | undefined;

  @property({ attribute: false })
  public get hass(): HomeAssistant | undefined {
    return this._hass;
  }

  public set hass(value: HomeAssistant | undefined) {
    const oldHass = this._hass;
    this._hass = value;

    // Only update external card containers and logic service if hass object reference changed
    // (HA creates new objects when state changes, so reference check is sufficient)
    if (value && value !== oldHass) {
      // Pull or push global custom variables via the HA user's data (first call only).
      ucCustomVariablesService.syncWithHomeAssistant(value);
      // Start fetching the user's locale chunk on first hass so strings are
      // translated by the time most cards paint (English until it lands).
      if (value.locale?.language && value.locale.language !== oldHass?.locale?.language) {
        void ensureLocaleLoaded(value.locale.language);
      }
      externalCardContainerService.setHass(value);
      logicService.setHass(value);
      // Themes with a dark variant (Liquid Glass) follow HA's light / dark mode.
      // Here, not in willUpdate: shouldUpdate can skip hass ticks for this card.
      ucThemeService.setDarkMode((value.themes as { darkMode?: boolean } | undefined)?.darkMode === true);
      // Status text colours (see ink() in uc-module-kit) darken in light mode.
      this.toggleAttribute('uc-light', (value.themes as { darkMode?: boolean } | undefined)?.darkMode === false);
      try {
        // Reuse layout TemplateService: only update hass ref so render_template subs stay alive.
        if (this._layoutTemplateService) {
          this._layoutTemplateService.updateHass(value);
        } else {
          this._layoutTemplateService = new TemplateService(value);
        }
        // Register layout template subscriptions once per service lifecycle (not on every hass tick)
        if (
          this.config?.layout?.rows?.length &&
          this._layoutTemplateService &&
          !this._layoutTemplatesRegistered
        ) {
          this._registerLayoutTemplateSubscriptions();
          this._layoutTemplatesRegistered = true;
        }
        if (this.config && this._layoutTemplateService && !this._cardTemplatesRegistered) {
          this._registerCardAppearanceTemplateSubscriptions();
          this._cardTemplatesRegistered = true;
        }
      } catch (e) {
        console.warn('[UltraCard] Layout template setup failed:', e);
      }
    }

    // Let Lit handle the property change for other updates
    this.requestUpdate('hass', oldHass);
  }
  @property({ attribute: false, type: Object }) public config: UltraCardConfig | undefined;

  @state() private _moduleVisibilityState = new Map<string, boolean>();
  @state() private _animatingModules = new Set<string>();
  @state() private _rowVisibilityState = new Map<string, boolean>();
  @state() private _columnVisibilityState = new Map<string, boolean>();
  @state() private _animatingRows = new Set<string>();
  @state() private _animatingColumns = new Set<string>();
  @state() private _cloudUser: CloudUser | null = null;
  @state() private _bannerDismissed = false;
  private _lastHaThemesRef: unknown = undefined;
  private _lastHaThemeName: string | undefined = undefined;
  /** Set when the global theme default changes so the next update re-resolves. */
  private _ucThemeDirty = false;
  /** Last shared-light registration / glass tint written, so hass ticks stay cheap. */
  private _ucLightKey = '';
  private _ucTintKey = '';
  private _ucThemeUnsubscribe: (() => void) | undefined;
  private _ucThemeStyleElement: HTMLStyleElement | null = null;
  /** Shared sheets this card adopted (module CSS, then theme CSS); see uc-shared-stylesheets. */
  private _moduleSheet: CSSStyleSheet | null = null;
  private _themeSheet: CSSStyleSheet | null = null;
  private _adoptedSheets: CSSStyleSheet[] = [];
  private _ucThemeCssKey = '';
  private static readonly CONNECTOR_BANNER_STORAGE_KEY = 'ultra-card-connector-banner-dismissed';
  private static readonly HACS_CONNECTOR_URL =
    'https://my.home-assistant.io/redirect/hacs_repository/?owner=WJDDesigns&repository=ultra-card-connect&category=integration';
  private _templateUpdateListener: ((event: Event) => void) | undefined;
  private _qrDataReadyListener: (() => void) | undefined;
  private _moduleLoadStateListener: ((e: Event) => void) | undefined;
  private _authListener: ((user: CloudUser | null) => void) | undefined;
  private _sliderStateHandler: ((e: Event) => void) | undefined;
  /** Disposer for this card's entry in clockUpdateService multi-listener list */
  private _removeClockUpdateCallback: (() => void) | undefined;
  /** Aggregated lazy-module CSS (`getAllModuleStyles`); text updated when new modules register. */
  private _moduleStylesElement: HTMLStyleElement | null = null;
  /** Coalesce many `loaded` events after cache clear / preload so we do not rebuild huge CSS strings dozens of times per frame. */
  private _moduleStylesRefreshTimer: number | null = null;
  private static readonly MODULE_STYLES_REFRESH_DEBOUNCE_MS = 100;
  private _instanceId: string = '';
  /** Raw stored config JSON as last passed to setConfig (pre-normalization). */
  private _rawConfigJson: string | undefined;
  private _layoutTemplateService: TemplateService | null = null;
  /** True after layout columns_template / modules_template subs are registered for this service instance */
  private _layoutTemplatesRegistered = false;
  /** True after card appearance template subs are registered for this service instance */
  private _cardTemplatesRegistered = false;
  /** Signature of the config fields the appearance subscriptions are built from. */
  private _cardAppearanceSignature: string | undefined;
  /**
   * Coalesces template-update events into repaints.
   *
   * The dispatcher already debounces, so this is the second stage; both need the
   * max-wait or a steady stream of template callbacks postpones the repaint for as
   * long as it lasts.
   */
  private readonly _templateUpdateDebounce = new UcMaxWaitDebounce(
    () => {
      this.requestUpdate();
      this._updateHoverEffectStyles();
    },
    { wait: 50, maxWait: 250 }
  );
  /** Monotonic counter bumped on every config change; used as a cheap cache key instead of JSON.stringify. */
  private _configVersion = 0;
  /** Coalesces multiple requestUpdate calls within the same microtask. */
  private _pendingUpdate = false;
  /** Cached dashboard edit mode with staleness window. */
  private _cachedDashboardEditMode: boolean | null = null;
  private _cachedDashboardEditModeTs = 0;
  /** Cached "card edit dialog is open" with the same staleness window. */
  private _cachedCardEditDialogOpen: boolean | null = null;
  private _cachedCardEditDialogOpenTs = 0;
  /** Tracks which config version the service modules were last registered for. */
  private _lastRegisteredConfigVersion = -1;
  /** Invalidate in-flight lazy registrations for chunked services (see _register*Modules). */
  private _weatherRegistrationToken = 0;
  private _livingCanvasRegistrationToken = 0;
  private _navigationRegistrationToken = 0;
  /** Tracks invisible state across renders for parent visibility side-effects. */
  private _lastInvisibleState: boolean | null = null;
  /** Visibility last reported to Home Assistant via `card-visibility-changed`. */
  private _reportedHidden = false;
  /**
   * Keeps HA's hui-card from detaching this element while it is hidden, so Logic
   * conditions keep being evaluated and the card can show itself again.
   */
  public connectedWhileHidden = true;
  /** Parsed layout template results; invalidated when config.layout or template raw string changes. */
  private _layoutColumnsParsedCache = new Map<string, { raw: string; value: CardColumn[] }>();
  private _layoutModulesParsedCache = new Map<string, { raw: string; value: CardModule[] }>();
  private _isEditorPreviewCard = false;
  /** True when this instance is a tile inside HA's card picker grid ("Add card" dialog). */
  private _isCardPickerPreview = false;
  private _globalTransparencyListener: (() => void) | undefined;
  private _globalTransparencyApplied = false;
  private _variablesBackupUnsub: (() => void) | undefined;
  private _variablesBackupVersion = 0;

  /** Cached config-derived data; invalidated when _configVersion changes */
  private _configCache: {
    layoutKey: number;
    relevantEntityIds: Set<string>;
    allModules: CardModule[];
    moduleTypes: Set<string>;
    onlyInvisibleModules: boolean;
    onlyPopupModules: boolean;
    /** Any module uses "Hide when empty", or anything is hidden per user; skips the collapse checks otherwise. */
    hasHideWhenEmpty: boolean;
    allPopupsInvisible: boolean;
    hasLogicConditions: boolean;
    videoBgModules: Array<{ id: string; module: CardModule }>;
    dynamicWeatherModules: Array<{ id: string; module: CardModule }>;
    livingCanvasModules: Array<{ id: string; module: CardModule }>;
    backgroundModules: Array<{ id: string; module: CardModule }>;
    navigationModules: Array<{ id: string; module: CardModule }>;
    timeMachineModules: Array<{ id: string; module: CardModule }>;
    /** When true, any hass change should re-render because the entity filter cannot be trusted. */
    requiresHassBroadUpdates: boolean;
  } | null = null;

  /**
   * Set while collecting entity IDs when a `$variable` reference could not be
   * resolved. The collected set is then known to be incomplete, so hass
   * filtering has to be switched off rather than silently dropping updates.
   */
  private _entityCollectionIncomplete = false;

  /** True while a Time Machine module is scrubbed into the past (this render). */
  private _timeTravelActive = false;
  private _timeMachineUnsub: (() => void) | undefined;
  private _localeUnsub: (() => void) | undefined;
  private _tmFallbackKey = '';

  /** Normalize the Time Machine mode (maps deprecated pre-release scope values). */
  private _tmMode(module: CardModule): 'dashboard' | 'card' {
    const m = module as any;
    if (m.mode === 'card' || m.mode === 'dashboard') return m.mode;
    return m.scope === 'independent' ? 'card' : 'dashboard';
  }

  /** Stable key identifying this card in view-wide Time Machine follower contexts. */
  private _tmCardKey(): string {
    if (this._instanceId) return this._instanceId;
    if (!this._tmFallbackKey) {
      this._tmFallbackKey = `tm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    }
    return this._tmFallbackKey;
  }

  /** Responsive CSS per row/column design object (dashboards only; see _cachedResponsiveCSS). */
  private _responsiveCssCache = new WeakMap<object, Map<string, string>>();

  /**
   * Row and column responsive CSS was rebuilt on every render. On dashboards the
   * design objects are replaced, never mutated, so the string is cached per object.
   * Editor previews can mutate in place, so they always regenerate.
   */
  private _cachedResponsiveCSS(
    selector: string,
    design: Parameters<typeof responsiveDesignService.generateResponsiveCSS>[1]
  ): string {
    if (!design || this._isEditorPreviewCard) {
      return responsiveDesignService.generateResponsiveCSS(selector, design);
    }
    let bySelector = this._responsiveCssCache.get(design);
    if (!bySelector) {
      bySelector = new Map();
      this._responsiveCssCache.set(design, bySelector);
    }
    let css = bySelector.get(selector);
    if (css === undefined) {
      css = responsiveDesignService.generateResponsiveCSS(selector, design);
      bySelector.set(selector, css);
    }
    return css;
  }

  /** Intro/outro animation end timers; cleared on disconnect so they never fire late. */
  private _animationTimers = new Set<number>();

  private _animationTimeout(fn: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this._animationTimers.delete(id);
      fn();
    }, ms);
    this._animationTimers.add(id);
  }

  /** Stable ids for modules saved without one (a random id per render remounted them). */
  private _fallbackModuleIds = new WeakMap<object, string>();
  private _fallbackModuleSeq = 0;

  private _fallbackModuleId(module: CardModule): string {
    let id = this._fallbackModuleIds.get(module);
    if (!id) {
      id = `${module.type}-noid-${++this._fallbackModuleSeq}`;
      this._fallbackModuleIds.set(module, id);
    }
    return id;
  }

  /** Minute-aligned timer that re-evaluates time display conditions. */
  private _timeConditionTimer: number | null = null;

  /**
   * Time display conditions change with the clock, not hass. Re-render at the
   * start of each minute while the layout has one (they compare HH:MM).
   */
  private _syncTimeConditionTimer(): void {
    const wanted =
      this.isConnected &&
      (layoutHasTimeConditions(this.config?.layout) ||
        hasTimeCondition(this.config?.display_conditions));
    if (!wanted) {
      if (this._timeConditionTimer !== null) clearTimeout(this._timeConditionTimer);
      this._timeConditionTimer = null;
      return;
    }
    if (this._timeConditionTimer !== null) return;
    const arm = () => {
      const msToNextMinute = 60_000 - (Date.now() % 60_000) + 50;
      this._timeConditionTimer = window.setTimeout(() => {
        this._timeConditionTimer = null;
        this._scheduleUpdate();
        arm();
      }, msToNextMinute);
    };
    arm();
  }

  private _deepModuleTypesCache: { version: number; config: unknown; types: Set<string> } | null =
    null;

  /** Every module type in the layout, nested ones included; cached per config. */
  private _getDeepModuleTypes(): Set<string> {
    const c = this._deepModuleTypesCache;
    if (c && c.version === this._configVersion && c.config === this.config) return c.types;
    const types = collectModuleTypesFromLayout(this.config?.layout);
    this._deepModuleTypesCache = { version: this._configVersion, config: this.config, types };
    return types;
  }

  private _getConfigCache(): NonNullable<UltraCard['_configCache']> {
    const layout = this.config?.layout;
    const layoutKey = this._configVersion;
    if (this._configCache && this._configCache.layoutKey === layoutKey) {
      return this._configCache;
    }
    const relevantEntityIds = this._getRelevantEntityIds();
    const allModules: CardModule[] = [];
    const moduleTypes = new Set<string>();
    const videoBgModules: Array<{ id: string; module: CardModule }> = [];
    const dynamicWeatherModules: Array<{ id: string; module: CardModule }> = [];
    const livingCanvasModules: Array<{ id: string; module: CardModule }> = [];
    const backgroundModules: Array<{ id: string; module: CardModule }> = [];
    const navigationModules: Array<{ id: string; module: CardModule }> = [];
    const timeMachineModules: Array<{ id: string; module: CardModule }> = [];

    if (layout?.rows) {
      for (const row of layout.rows) {
        for (const col of row.columns || []) {
          for (const mod of col.modules || []) {
            allModules.push(mod);
            if (mod.type) moduleTypes.add(mod.type);
            if (mod.type === 'video_bg') videoBgModules.push({ id: mod.id, module: mod });
            if (mod.type === 'dynamic_weather') dynamicWeatherModules.push({ id: mod.id, module: mod });
            if (mod.type === 'living_canvas') livingCanvasModules.push({ id: mod.id, module: mod });
            if (mod.type === 'background') backgroundModules.push({ id: mod.id, module: mod });
            if (mod.type === 'navigation') navigationModules.push({ id: mod.id, module: mod });
            if (mod.type === 'time_machine') timeMachineModules.push({ id: mod.id, module: mod });
          }
        }
      }
    }

    const invisibleTypes = ['video_bg', 'dynamic_weather', 'living_canvas', 'background', 'navigation'];
    const onlyInvisibleModules =
      allModules.length > 0 && allModules.every(m => invisibleTypes.includes(m.type));
    const onlyPopupModules = allModules.length > 0 && allModules.every(m => m.type === 'popup');
    const allPopupsInvisible =
      onlyPopupModules &&
      allModules.every(m => {
        const popup = m as any;
        const triggerType = popup.trigger_type || 'button';
        return triggerType === 'logic' || triggerType === 'page_load';
      });
    const hasLogicConditions = !!layout?.rows?.some(row => {
      const rowAny = row as any;
      if ((row.display_conditions?.length ?? 0) > 0) return true;
      if (rowAny.template_mode && rowAny.template) return true;
      if (rowAny.unified_template_mode && String(rowAny.unified_template || '').trim()) return true;
      return !!row.columns?.some(col => {
        const colAny = col as any;
        if ((col.display_conditions?.length ?? 0) > 0) return true;
        if (colAny.template_mode && colAny.template) return true;
        if (colAny.unified_template_mode && String(colAny.unified_template || '').trim()) return true;
        return col.modules?.some(mod => (mod.display_conditions?.length ?? 0) > 0);
      });
    });

    // Templated markdown deliberately does NOT force broad hass updates. Both its
    // template paths subscribe to HA's render_template websocket, and the
    // subscription callback clears the content cache and fires
    // 'ultra-card-template-update', which this card answers with requestUpdate().
    // That arrives without 'hass' in changedProps, so it renders regardless of
    // this flag. Forcing broad updates as well only added a re-render on every
    // unrelated state change.
    const requiresHassBroadUpdates =
      layoutRequiresBroadHassUpdates(layout) || this._entityCollectionIncomplete;

    this._configCache = {
      layoutKey,
      relevantEntityIds,
      allModules,
      moduleTypes,
      onlyInvisibleModules,
      onlyPopupModules,
      hasHideWhenEmpty:
        allModules.some(m => m.hide_when_empty === true || hasUserFilter(m)) ||
        (layout?.rows || []).some(
          r => hasUserFilter(r) || (r.columns || []).some(c => hasUserFilter(c))
        ),
      allPopupsInvisible,
      hasLogicConditions,
      videoBgModules,
      dynamicWeatherModules,
      livingCanvasModules,
      backgroundModules,
      navigationModules,
      timeMachineModules,
      requiresHassBroadUpdates,
    };
    return this._configCache;
  }

  /** Only cards that actually use `moduleType` need to re-render on lazy-load events (M3). */
  private _handleModuleLoadStateChanged(e: Event): void {
    const detail = (e as CustomEvent<{ type?: string; state?: string }>).detail;

    // MUST run before the M3 early-return: `setConfig` can arrive after a module has already
    // registered — if we skipped here, this shadow root would never get that module's CSS
    // (e.g. @keyframes for energy flow dots) until a full reconnect / editor open.
    if (detail?.state === 'loaded') {
      this._scheduleModuleStylesRefresh();
    }

    const moduleType = detail?.type;
    if (typeof moduleType === 'string' && moduleType.length > 0) {
      const used = collectModuleTypesFromLayout(this.config?.layout);
      if (!used.has(moduleType)) {
        return;
      }
    }
    this._scheduleUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();

    // Back on the page (view switch): rejoin the shared light.
    if (this.config) this._applyUcLight();

    // Register as a shared logic/template consumer so disconnecting this card does not
    // tear down WebSocket template subscriptions still needed by other ultra-cards.
    logicService.registerConsumer();

    // Re-render when a Time Machine scrub/playback tick changes the timeline.
    this._timeMachineUnsub = ucTimeMachineService.subscribe(() => this.requestUpdate());

    // Re-render once a lazily fetched locale chunk lands.
    this._localeUnsub = onLocaleLoaded(() => this.requestUpdate());

    // Retry HA API pictures (brand logos, add-on icons) that need a signed path.
    this._authImageUnsub?.();
    this._authImageUnsub = installAuthImageFallback(this.renderRoot, () => this._hass);

    // Same pattern for animated clock intervals + tick listeners (multi-card safe).
    clockUpdateService.registerConsumer();

    // Listen for global transparency changes
    this._globalTransparencyListener = () => {
      this._applyGlobalTransparency();
    };
    window.addEventListener(
      'ultra-card-global-transparency-changed',
      this._globalTransparencyListener
    );

    // Apply global transparency if already set
    this._applyGlobalTransparency();

    // Re-resolve when the global theme default or the local library changes.
    this._ucThemeUnsubscribe = ucThemeService.subscribe(() => {
      this._ucThemeDirty = true;
      this.requestUpdate();
    });
    this._ucThemeDirty = true;

    // Refresh preview detection once we're in the DOM
    const previewContext = this._detectEditorPreviewContext();
    if (previewContext !== this._isEditorPreviewCard) {
      this._isEditorPreviewCard = previewContext;
    }

    // The picker attaches the card after setConfig, so this is the reliable
    // place to detect the picker grid; re-render into the showcase if so.
    const pickerContext = this._detectCardPickerContext();
    if (pickerContext !== this._isCardPickerPreview) {
      this._isCardPickerPreview = pickerContext;
      this.requestUpdate();
    }

    // Register in the live-card registry BEFORE assigning an instance id so
    // mount-order indexing and claimed-id checks below see this card too.
    ucCardInstanceRegistry.register({
      element: this,
      getInstanceId: () => this._instanceId,
      getConfig: () => this.config,
      getRawConfigJson: () => this._rawConfigJson,
      isEditorPreview: () => this._isEditorPreviewCard,
    });

    // Ensure a stable per-card instance id across remounts
    if (this._isEditorPreviewCard) {
      if (!this._instanceId || !this._instanceId.startsWith('uc-preview-')) {
        this._instanceId = this._generatePreviewInstanceId();
      }
    } else if (!this._instanceId || this._instanceId.startsWith('uc-preview-')) {
      const dashboardId = getCurrentDashboardId();
      // document.querySelectorAll('ultra-card') cannot see cards nested in
      // HA's shadow DOM, which made every card resolve to index 0 and share
      // one persisted instance id (issue #103). Use the registry's
      // mount-order index instead, and never reuse an id already claimed by
      // another live card.
      const index = Math.max(0, ucCardInstanceRegistry.indexOf(this));
      const persistKey = `uc_card_id_${dashboardId}:${index}`;
      let id = '';
      try {
        id = localStorage.getItem(persistKey) || '';
      } catch (_e) { /* ignore */ }
      const claimed = ucCardInstanceRegistry.getClaimedInstanceIds(this);
      if (!id || claimed.has(id)) {
        id = `uc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        try {
          localStorage.setItem(persistKey, id);
        } catch (_e) { /* ignore */ }
      }
      this._instanceId = id;
    }

    this._applyInstanceIdToDataset();
    this._syncConfigMetadata();

    // Inject combined CSS from all registered modules so that any module-specific
    // styles (e.g. icon animations) are available inside this card's shadow-root.
    // Without this, classes like `.icon-animation-pulse` will render but have no
    // effect because the corresponding keyframes are missing.
    this._injectModuleStyles();

    // Inject hover effect styles into this card's shadow root
    UcHoverEffectsService.injectHoverEffectStyles(this.shadowRoot!);

    // Check for integration auth and load cloud user
    this._loadCloudUser();

    // Restore connector banner dismissed state
    try {
      this._bannerDismissed =
        localStorage.getItem(UltraCard.CONNECTOR_BANNER_STORAGE_KEY) === 'true';
    } catch {
      // ignore
    }

    this._syncTimeConditionTimer();

    // Clock tick: each ultra-card registers its own callback; all are invoked on each interval.
    this._removeClockUpdateCallback = clockUpdateService.addUpdateCallback(() => {
      // Deep walk: clocks nested in horizontal/tabs/etc. need the tick too.
      if (this._getDeepModuleTypes().has('animated_clock')) {
        this._scheduleUpdate();
      }
    });

    // === Custom Variables Backup/Restore System ===
    // Restores global variables from card config backup if localStorage was cleared
    this._setupVariablesBackup();

    // Listen for template updates from modules
    this._templateUpdateListener = (event: Event) => {
      // Skip only when the layout definitely contains nothing but external_card modules
      // (entire tree — accordions nested under horizontal/tabs/etc. are not visible to a shallow row scan).
      // If config/rows are not ready yet, do NOT skip: accordion toggles and similar use this path
      // and would otherwise no-op until a full refresh.
      const moduleTypes = this._getDeepModuleTypes();
      if (
        moduleTypes.size > 0 &&
        [...moduleTypes].every(t => t === 'external_card')
      ) {
        return;
      }

      // Only update if the event is from a non-external module
      const detail = (
        event as CustomEvent<{ moduleType?: string; scopeModuleType?: string; immediate?: boolean }>
      ).detail;
      if (detail?.moduleType === 'external_card') {
        return; // Skip updates from external cards
      }
      // Scoped ticks (clock, timer, train, lunar) only concern cards that contain that module.
      if (detail?.scopeModuleType && !moduleTypes.has(detail.scopeModuleType)) {
        return;
      }

      // User-driven UI (accordion, tabs, …) uses triggerPreviewUpdate(true): do not reset a
      // 50ms debounce on every click or rapid taps never paint until the user pauses.
      if (detail?.immediate) {
        this._templateUpdateDebounce.cancel();
        this._scheduleUpdate();
        this._updateHoverEffectStyles();
        return;
      }

      this._templateUpdateDebounce.schedule();
    };
    window.addEventListener('ultra-card-template-update', this._templateUpdateListener);

    // Re-render when QR code module finishes generating (async toDataURL)
    this._qrDataReadyListener = () => this._scheduleUpdate();
    window.addEventListener('uc-qr-data-ready', this._qrDataReadyListener);

    // Re-render when lazy-loaded module implementations finish or fail (only if this card uses that type).
    this._moduleLoadStateListener = e => this._handleModuleLoadStateChanged(e);
    window.addEventListener('uc-module-load-state-changed', this._moduleLoadStateListener);

    // Listen for slider state changes (both on element and window for reliability)
    this._sliderStateHandler = (e: Event) => {
      e.stopPropagation?.();
      this._scheduleUpdate();
    };
    this.addEventListener('slider-state-changed', this._sliderStateHandler);
    window.addEventListener('slider-state-changed', this._sliderStateHandler);

    // Set up auth listener to track pro status changes
    this._cloudUser = ucCloudAuthService.getCurrentUser();
    this._authListener = (user: CloudUser | null) => {
      this._cloudUser = user;
      this._scheduleUpdate();
    };
    ucCloudAuthService.addListener(this._authListener);

    // Set up responsive scaling
    this._setupResponsiveScaling();

    // Only set up event listeners if feature is enabled
    if (this._isScalingEnabled()) {
      // Listen for visibility changes (edit mode exit/enter)
      this._visibilityChangeHandler = () => {
        // Hard reset first to native size, then schedule measurement
        this._forceResetScale();
        setTimeout(() => {
          this._lastMeasuredWidth = 0; // Reset to force recalculation
          this._scheduleScaleCheck();
        }, 150);
      };
      document.addEventListener('visibilitychange', this._visibilityChangeHandler);

      // Also check on window resize
      this._windowResizeHandler = () => {
        this._forceResetScale();
        this._lastMeasuredWidth = 0; // Reset to force recalculation
        this._scheduleScaleCheck();
      };
      window.addEventListener('resize', this._windowResizeHandler);
    }

    // Register video background modules with the service
    this._registerVideoBgModules();

    // Register dynamic weather modules with the service
    this._registerDynamicWeatherModules();
    this._registerLivingCanvasModules();
    this._registerBackgroundModules();
    this._registerNavigationModules();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._authImageUnsub?.();
    this._authImageUnsub = undefined;
    if (this._timeConditionTimer !== null) {
      clearTimeout(this._timeConditionTimer);
      this._timeConditionTimer = null;
    }
    this._animationTimers.forEach(id => clearTimeout(id));
    this._animationTimers.clear();
    this._animatingRows.clear();
    this._animatingColumns.clear();
    this._animatingModules.clear();
    ucCardInstanceRegistry.unregister(this);
    ucThemePageService.release(this);
    ucLightSourceService.unregister(this);
    this._ucLightKey = '';

    // Tear down Time Machine subscription and any active scrub contexts
    this._timeMachineUnsub?.();
    this._timeMachineUnsub = undefined;
    this._localeUnsub?.();
    this._localeUnsub = undefined;
    if (this._configCache?.timeMachineModules?.length) {
      for (const { id } of this._configCache.timeMachineModules) {
        ucTimeMachineService.releaseModule(id);
      }
    }
    ucTimeMachineService.releaseFollower(this._tmCardKey());
    this._timeTravelActive = false;
    if (this._moduleStylesRefreshTimer != null) {
      clearTimeout(this._moduleStylesRefreshTimer);
      this._moduleStylesRefreshTimer = null;
    }

    // Clean up hover effect styles
    UcHoverEffectsService.removeHoverEffectStyles(this.shadowRoot!);

    // Stop only this card's animated_clock intervals, then drop this card's tick listener.
    this._unregisterAnimatedClockTimersFromConfig();
    this._removeClockUpdateCallback?.();
    this._removeClockUpdateCallback = undefined;
    clockUpdateService.unregisterConsumer();

    // Release shared logic/template consumer; full subscription teardown only when
    // the last ultra-card on the page disconnects (prevents breaking sibling cards).
    logicService.unregisterConsumer();

    // Clean up layout template service
    this._templateUpdateDebounce.cancel();
    if (this._layoutTemplateService) {
      this._layoutTemplateService.unsubscribeAllTemplates();
      this._layoutTemplateService = null;
    }
    this._layoutTemplatesRegistered = false;
    this._cardTemplatesRegistered = false;

    // Clean up event listener
    if (this._templateUpdateListener) {
      window.removeEventListener('ultra-card-template-update', this._templateUpdateListener);
    }
    if (this._qrDataReadyListener) {
      window.removeEventListener('uc-qr-data-ready', this._qrDataReadyListener);
      this._qrDataReadyListener = undefined;
    }
    if (this._moduleLoadStateListener) {
      window.removeEventListener('uc-module-load-state-changed', this._moduleLoadStateListener);
      this._moduleLoadStateListener = undefined;
    }

    // Clean up global transparency listener
    if (this._globalTransparencyListener) {
      window.removeEventListener(
        'ultra-card-global-transparency-changed',
        this._globalTransparencyListener
      );
    }

    // Remove slider state listeners
    if (this._sliderStateHandler) {
      this.removeEventListener('slider-state-changed', this._sliderStateHandler);
      window.removeEventListener('slider-state-changed', this._sliderStateHandler);
      this._sliderStateHandler = undefined;
    }

    // Clean up auth listener
    if (this._authListener) {
      ucCloudAuthService.removeListener(this._authListener);
    }

    if (this._ucThemeUnsubscribe) {
      this._ucThemeUnsubscribe();
      this._ucThemeUnsubscribe = undefined;
    }

    // Clean up variables backup listener
    if (this._variablesBackupUnsub) {
      this._variablesBackupUnsub();
      this._variablesBackupUnsub = undefined;
    }

    // Clean up responsive scaling observer
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }

    // Clean up visibility and resize handlers
    if (this._visibilityChangeHandler) {
      document.removeEventListener('visibilitychange', this._visibilityChangeHandler);
    }
    if (this._windowResizeHandler) {
      window.removeEventListener('resize', this._windowResizeHandler);
    }

    // Clear any pending timers
    if (this._scaleDebounceTimer) {
      clearTimeout(this._scaleDebounceTimer);
    }

    // Don't destroy containers on disconnect - they will be reused when reconnected
    // This prevents the flashing when switching views
    // Containers will be properly cleaned up when modules are actually removed

    // Unregister video background modules
    this._unregisterVideoBgModules();

    // Unregister dynamic weather modules
    this._unregisterDynamicWeatherModules();

    this._unregisterLivingCanvasModules();

    // Unregister background modules so per-view backgrounds are cleaned up
    this._unregisterBackgroundModules();
    this._unregisterNavigationModules();

    // Module implementations are shared singletons, so this must run after the
    // unregister above: it releases only those types no remaining card uses.
    releaseUnusedModuleInstances();
  }

  /**
   * Approximate card height in ~50px units, used by masonry dashboards to
   * balance columns. Sections views use getGridOptions() below instead.
   *
   * This is only ever an estimate — module heights are dynamic — but any
   * config-derived number packs better than HA's fallback default.
   */
  public getCardSize(): number {
    const rows = this.config?.layout?.rows;
    if (!rows?.length) return 3;

    let size = 1; // card padding and chrome
    for (const row of rows) {
      // Columns sit side by side, so a row is as tall as its tallest column.
      let tallestColumn = 0;
      for (const column of row.columns || []) {
        tallestColumn = Math.max(tallestColumn, column.modules?.length ?? 0);
      }
      size += Math.max(1, tallestColumn);
    }

    return Math.min(size, 20);
  }

  /**
   * Returns grid options for Home Assistant sections view resizing.
   * Ultra Card uses full width by default and lets content determine height naturally.
   */
  public getGridOptions() {
    // Ultra Card should take full width and size naturally by content
    // This maintains the card's original behavior while supporting HA resizing
    return {
      columns: 'full', // Take full width of section
      // Don't define rows - let the card size naturally based on content
      min_columns: 6, // Minimum 6 columns (half width) when resized
    };
  }

  /**
   * Setup custom variables backup/restore system
   * This ensures global variables survive browser cache clears by backing up to card config
   * NOTE: Backup is only saved when user explicitly saves through the editor
   * to avoid interfering with HA's card picker (automatic config-changed events were causing issues)
   */
  private _setupVariablesBackup(): void {
    // Skip for editor preview cards - they shouldn't manage backup
    if (this._isEditorPreviewCard) return;

    // 1. Check if we need to restore from backup (localStorage was cleared)
    if (ucCustomVariablesService.needsRestoreFromBackup() && this.config?._globalVariablesBackup) {
      ucCustomVariablesService.restoreFromBackup(this.config._globalVariablesBackup);
    }

    // 2. Initialize backup version from config (for tracking)
    if (this.config?._globalVariablesBackup?.version) {
      this._variablesBackupVersion = this.config._globalVariablesBackup.version;
    }

    // NOTE: We no longer dispatch config-changed events automatically for backup
    // This was causing HA's card picker to pre-select UC card when adding new cards
    // Backup is now only saved when user explicitly saves through the editor
  }

  /**
   * Coalesce multiple requestUpdate() calls within the same microtask into a single update.
   * Use instead of bare requestUpdate() in event listeners and callbacks.
   */
  private _scheduleUpdate(): void {
    if (this._pendingUpdate) return;
    this._pendingUpdate = true;
    queueMicrotask(() => {
      this._pendingUpdate = false;
      this.requestUpdate();
    });
  }

  /**
   * Returns cached dashboard edit mode, refreshed at most once per second.
   */
  private _getCachedDashboardEditMode(): boolean {
    const now = Date.now();
    if (this._cachedDashboardEditMode !== null && now - this._cachedDashboardEditModeTs < 1000) {
      return this._cachedDashboardEditMode;
    }
    this._cachedDashboardEditMode = this._detectDashboardEditMode();
    this._cachedDashboardEditModeTs = now;
    return this._cachedDashboardEditMode;
  }

  /**
   * Whether HA's card edit dialog is open anywhere on the page.
   *
   * Cached on the same 1s window as the dashboard edit-mode check: the
   * underlying `document.querySelector` is a full-document walk and this sits
   * directly on the render path, where it previously ran on every paint.
   */
  private _isCardEditDialogOpen(): boolean {
    const now = Date.now();
    if (this._cachedCardEditDialogOpen !== null && now - this._cachedCardEditDialogOpenTs < 1000) {
      return this._cachedCardEditDialogOpen;
    }
    let open = false;
    try {
      open = !!document.querySelector('hui-dialog-edit-card');
    } catch {
      open = false;
    }
    this._cachedCardEditDialogOpen = open;
    this._cachedCardEditDialogOpenTs = now;
    return open;
  }

  /**
   * Collect all entity IDs referenced in the card config (display conditions, module entities).
   * Used by shouldUpdate to skip re-renders when only unrelated hass state changed.
   */
  private _getRelevantEntityIds(): Set<string> {
    const { ids, incomplete } = collectConfigEntityIds(this.config);
    this._entityCollectionIncomplete = incomplete;
    return ids;
  }

  /**
   * Collect entity IDs that modules discover at runtime (e.g. area_summary's
   * auto-resolved lights/sensors). These are NOT cached with `_configCache`
   * because they can change after async discovery completes (the registry
   * resolve in `area-summary-module` lands on a later tick, after the layout
   * is already cached). Recomputed fresh on each `shouldUpdate` to keep the
   * filter accurate without a manual invalidation step.
   */
  private _getRuntimeEntityIds(): Set<string> {
    return collectRuntimeEntityIds(this.config);
  }

  /**
   * Stop interval timers for animated_clock modules owned by this card only.
   * Mirrors nested layout shapes used elsewhere (modules, panels, panes, tabs, sections).
   */
  private _unregisterAnimatedClockTimersFromConfig(): void {
    const config = this.config;
    if (!config?.layout?.rows) return;

    const visit = (modules: any[] | undefined) => {
      if (!modules) return;
      for (const mod of modules) {
        if (mod?.type === 'animated_clock' && mod?.id) {
          clockUpdateService.unregisterClock(mod.id);
        }
        forEachNestedChildModules(mod, visit);
      }
    };

    for (const row of config.layout.rows) {
      for (const col of row.columns || []) {
        visit(col.modules || []);
      }
    }
  }

  protected override shouldUpdate(changedProps: PropertyValues): boolean {
    if (changedProps.has('config')) return true;
    // A theme change (e.g. HA switched light / dark) must paint even when the
    // same tick's hass carries no entity this card reads.
    if (this._ucThemeDirty) return true;
    if (!changedProps.has('hass')) return true;
    const oldHass = changedProps.get('hass') as HomeAssistant | undefined;
    const newHass = this.hass;
    if (!newHass?.states) return true;
    const cache = this._getConfigCache();
    if (cache.requiresHassBroadUpdates) {
      return true;
    }
    const entityIds = cache.relevantEntityIds;
    // Runtime-discovered entities (e.g. area_summary's auto-resolved lights /
    // climate / quick-actions) — recomputed each call because the discovery
    // resolves async, after `_configCache` is already populated.
    const runtimeIds = this._getRuntimeEntityIds();
    if (entityIds.size === 0 && runtimeIds.size === 0) {
      // Nothing in this card reads an entity, so no hass tick can change what it
      // renders. Every way a zero-entity card could still need a re-render is
      // already handled before this point:
      //   - an unresolved $variable sets _entityCollectionIncomplete, which feeds
      //     requiresHassBroadUpdates above
      //   - modules that scan the whole state machine, and time-based display
      //     conditions, are caught by layoutRequiresBroadHassUpdates
      //   - template subscriptions call requestUpdate() directly, so they never
      //     reach shouldUpdate with 'hass' in changedProps
      // Anything left is a purely decorative card re-rendering on every tick.
      return false;
    }
    for (const id of entityIds) {
      const oldEntity = oldHass?.states?.[id];
      const newEntity = newHass.states?.[id];
      // HA creates a new state object on every update (state OR attribute change),
      // so a reference check catches brightness/color/any attribute updates too.
      if (oldEntity !== newEntity) return true;
    }
    for (const id of runtimeIds) {
      if (entityIds.has(id)) continue;
      const oldEntity = oldHass?.states?.[id];
      const newEntity = newHass.states?.[id];
      if (oldEntity !== newEntity) return true;
    }
    return false;
  }

  protected override willUpdate(changedProps: PropertyValues): void {
    // Check for integration auth when hass updates
    if (changedProps.has('hass') && this.hass) {
      ucFavoriteColorsService.setHass(this.hass);
      ucThemeService.setHass(this.hass);
      this._loadCloudUser();
    }

    // Per-card HA theme (`theme:`), same contract as HA core cards. `hass.themes`
    // is a new object only when a theme or dark mode flips, so this is cheap on
    // ordinary state ticks.
    if (changedProps.has('hass') || changedProps.has('config')) {
      const themes = this.hass?.themes as any;
      const themeName = this.config?.theme;
      if (themeName !== this._lastHaThemeName || themes !== this._lastHaThemesRef) {
        this._lastHaThemesRef = themes;
        this._lastHaThemeName = themeName;
        applyHaThemeToElement(this, themes, themeName);
      }
    }

    // Ultra Card theme (`uc_theme` / global default): host tokens + optional CSS.
    if (changedProps.has('config') || this._ucThemeDirty) {
      this._ucThemeDirty = false;
      this._applyUcTheme();
      this._applyUcLight();
    }

    if (changedProps.has('config') || changedProps.has('hass')) {
      this._applyUcLight();
    }

    if (changedProps.has('config')) {
      this._configVersion++;
      this._syncTimeConditionTimer();
      // Only clear states if this is a substantial config change (not just internal updates)
      const oldConfig = changedProps.get('config') as UltraCardConfig;
      const newConfig = this.config;

      // Clear states only if layout structure actually changed (cheap reference check first)
      if (!oldConfig || oldConfig.layout !== newConfig?.layout) {
        // Clear animation states when layout changes
        this._moduleVisibilityState.clear();
        this._animatingModules.clear();
        this._rowVisibilityState.clear();
        this._columnVisibilityState.clear();
        this._animatingRows.clear();
        this._animatingColumns.clear();
        // Clear parsed layout template caches and re-register layout subscriptions
        this._layoutColumnsParsedCache.clear();
        this._layoutModulesParsedCache.clear();
        // Invalidate cached dashboard edit mode on config change
        this._cachedDashboardEditMode = null;
        if (this._layoutTemplateService && this.hass) {
          this._layoutTemplateService.unsubscribeTemplatesByPrefix('layout_').then(() => {
            try {
              this._registerLayoutTemplateSubscriptions();
              this._layoutTemplatesRegistered = true;
            } catch (e) {
              console.warn('[UltraCard] Layout template re-registration failed:', e);
            }
          }).catch((err) => {
            console.warn('[UltraCard] Layout template subscription failed:', err?.message || err);
          });
        }
      }

      // Only rebuild the appearance subscriptions when the templates they are
      // built from actually changed. Any other config edit leaves them alone.
      const appearanceSignature = getCardAppearanceTemplateSignature(newConfig);
      const appearanceChanged = appearanceSignature !== this._cardAppearanceSignature;
      this._cardAppearanceSignature = appearanceSignature;

      if (this._layoutTemplateService && this.hass && appearanceChanged) {
        Promise.all([
          this._layoutTemplateService.unsubscribeTemplatesByPrefix('unified_card_'),
          this._layoutTemplateService.unsubscribeTemplatesByPrefix('card_field_'),
        ])
          .then(() => {
            try {
              this._registerCardAppearanceTemplateSubscriptions();
              this._cardTemplatesRegistered = true;
            } catch (e) {
              console.warn('[UltraCard] Card appearance template re-registration failed:', e);
            }
          })
          .catch((err) => {
            console.warn(
              '[UltraCard] Card appearance template subscription failed:',
              err?.message || err
            );
          });
      }

      // Reflect card-level styles to host CSS variables so HA wrappers honor them
      const resolvedAppearance = resolveCardAppearance(newConfig, this.hass);
      const radius = resolvedAppearance.card_border_radius ?? newConfig?.card_border_radius;
      if (radius !== undefined && radius !== null) {
        this.style.setProperty('--ha-card-border-radius', `${radius}px`);
      } else {
        this.style.removeProperty('--ha-card-border-radius');
      }
    }
  }

  public setConfig(config: UltraCardConfig): void {
    if (!config) {
      throw new Error('Invalid configuration');
    }

    // Structural problems have to surface here, synchronously, or HA cannot show a
    // config error and the user gets a half-rendered card with a console warning
    // nobody reads. Everything that can be auto-corrected is left to the async pass
    // below.
    const structuralErrors = configValidationService.validateConfigStructure(config);
    if (structuralErrors.length > 0) {
      throw new Error(`Invalid configuration: ${structuralErrors.join(', ')}`);
    }

    // Fetch every lazy module chunk this card needs in one parallel burst,
    // nested children included, instead of the render-time waterfall.
    prefetchModuleChunksForLayout(getModuleRegistry(), config.layout);

    // Snapshot of the raw stored config as HA passed it, before any
    // validation/normalization. The editor compares against this to tell
    // "the card being edited" apart from a diverged duplicate (issue #103).
    try {
      this._rawConfigJson = JSON.stringify(config);
    } catch {
      this._rawConfigJson = undefined;
    }

    configValidationService.validateAndCorrectConfig(config).then(validationResult => {
      if (!validationResult.valid) {
        // Whatever reaches here got past the structural check above and depends on
        // module handlers being loaded, so it cannot be reported to HA — setConfig
        // has already returned. Warn rather than throw into a dead promise.
        console.warn(
          '[UltraCard] Config validation reported problems:',
          validationResult.errors.join(', ')
        );
        // Still render: these are module-level problems such as "no entity picked yet",
        // and each module shows its own "select an entity" hint. Bailing out here left
        // the whole card blank as soon as a People, Climate, Weather, Vacuum or To-do
        // module was added without an entity.
        if (!validationResult.correctedConfig) return;
      }

      const isPreviewContext = this._detectEditorPreviewContext();
      this._isCardPickerPreview = this._detectCardPickerContext();
      const uniqueIdCheck = configValidationService.validateUniqueModuleIds(
        validationResult.correctedConfig!
      );

      let finalConfig = validationResult.correctedConfig!;
      if (!isPreviewContext && !uniqueIdCheck.valid) {
        finalConfig = configValidationService.fixDuplicateModuleIds(finalConfig);
      }

      this.config = { ...finalConfig };

      try {
        const cardInstanceId =
          this._instanceId || `uc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        this._isEditorPreviewCard = isPreviewContext;
        try {
          Object.defineProperty(this.config, '__ucInstanceId', {
            value: cardInstanceId,
            enumerable: false,
            configurable: true,
            writable: true,
          });
          Object.defineProperty(this.config, '__ucIsEditorPreview', {
            value: this._isEditorPreviewCard,
            enumerable: false,
            configurable: true,
            writable: true,
          });
        } catch (_e) { /* ignore */ }
      } catch (_e) { /* ignore */ }

      try {
        if (
          this.config.favorite_colors &&
          Array.isArray(this.config.favorite_colors) &&
          this.config.favorite_colors.length > 0
        ) {
          const currentFavorites = ucFavoriteColorsService.getFavorites();
          if (currentFavorites.length === 0) {
            ucFavoriteColorsService.importFromConfig(this.config.favorite_colors);
          }
        }
      } catch (_e) { /* ignore */ }

      this._scheduleUpdate();
    }).catch((err) => {
      console.warn('[UltraCard] Config validation failed:', err?.message || err);
    });
  }

  /**
   * True if this Ultra Card is hosted inside HA's preview dialog (not the dashboard).
   * This traverses up the DOM to detect if we're inside hui-card-preview or hui-dialog-edit-card.
   * NOTE: We do NOT check hass.editMode because that's true for the entire dashboard when editing.
   */
  private _detectEditorPreviewContext(): boolean {
    try {
      const isTarget = (el: Element | null | undefined): boolean => {
        if (!el) return false;
        const tag = el.tagName?.toLowerCase?.();
        return (
          tag === 'hui-card-preview' ||
          tag === 'hui-dialog-edit-card' ||
          tag === 'hui-dialog-create-card' ||
          tag === 'hui-dialog-edit-lovelace' ||
          tag === 'hui-dialog-edit-dashboard' ||
          tag === 'hui-dialog-edit-view'
        );
      };

      let node: any = this as any;
      let depth = 0;
      while (node && depth < 30) {
        if (isTarget(node)) return true;
        const root = node.getRootNode?.();
        if (root && root.host) {
          node = root.host;
        } else {
          node = node.parentElement;
        }
        depth++;
      }
    } catch (_e) { /* ignore */ }
    return false;
  }

  /**
   * Detect the card picker grid specifically (the "Add card" dialog tiles).
   * Unlike `_detectEditorPreviewContext`, this must NOT match the live preview
   * inside the card editor dialog, which renders the user's real config.
   */
  private _detectCardPickerContext(): boolean {
    try {
      let node: any = this as any;
      let depth = 0;
      while (node && depth < 30) {
        if (node.tagName?.toLowerCase?.() === 'hui-card-picker') return true;
        const root = node.getRootNode?.();
        if (root && root.host) {
          node = root.host;
        } else {
          node = node.parentElement;
        }
        depth++;
      }
    } catch (_e) { /* ignore */ }
    return false;
  }

  /**
   * Hass for the current paint. HA's split card-configuration UI can mount the preview
   * `ultra-card` before `.hass` is set; we fall back to the root `home-assistant` object
   * only while inside the editor preview to avoid a blank preview panel.
   */
  private _effectiveHass(): HomeAssistant | undefined {
    if (this._hass) {
      return this._hass;
    }
    if (!this._detectEditorPreviewContext()) {
      return undefined;
    }
    try {
      return (document.querySelector('home-assistant') as any)?.hass as HomeAssistant | undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Detect if the dashboard is in edit mode (not the card editor dialog).
   * Used to show visible placeholders for invisible modules (video_bg, etc.).
   */
  private _detectDashboardEditMode(): boolean {
    try {
      // Method 1: Check URL parameter
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('edit') === '1') return true;

      // Method 2: Check HA's lovelace editMode property
      const root = document.querySelector('home-assistant') as any;
      const lovelace = root?.shadowRoot
        ?.querySelector('home-assistant-main')
        ?.shadowRoot?.querySelector('ha-drawer')
        ?.querySelector('partial-panel-resolver')
        ?.querySelector('ha-panel-lovelace')?.lovelace;
      if (lovelace?.editMode) return true;

      // Method 3: Check for edit mode UI elements
      if (document.querySelector('hui-editor-mode')) return true;

      // Method 4: Check if card has edit mode overlay
      if (document.querySelector('hui-card-edit-mode')) return true;

      return false;
    } catch {
      return false;
    }
  }

  private _syncConfigMetadata(): void {
    if (!this.config) return;
    try {
      Object.defineProperty(this.config, '__ucInstanceId', {
        value: this._instanceId,
        enumerable: false,
        configurable: true,
        writable: true,
      });
      Object.defineProperty(this.config, '__ucIsEditorPreview', {
        value: this._isEditorPreviewCard,
        enumerable: false,
        configurable: true,
        writable: true,
      });
    } catch {
      try {
        (this.config as any).__ucInstanceId = this._instanceId;
        (this.config as any).__ucIsEditorPreview = this._isEditorPreviewCard;
      } catch (_e) { /* ignore */ }
    }
  }

  private _applyInstanceIdToDataset(): void {
    if (!this._instanceId) return;
    try {
      (this as any).dataset = (this as any).dataset || {};
      (this as any).dataset.ucInstanceId = this._instanceId;
    } catch (_e) { /* ignore */ }
  }

  private _generatePreviewInstanceId(): string {
    return `uc-preview-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  // Tell Home Assistant this card has a visual editor (async — loads editor chunk on demand)
  public static getConfigElement(): Promise<HTMLElement> {
    return loadUltraCardEditor().then(() => document.createElement('ultra-card-editor'));
  }

  /**
   * Pro "Start with Empty Card": skip default modules when creating new cards.
   */
  private static _shouldSkipDefaultModules(): boolean {
    return getSkipDefaultModules();
  }

  /**
   * Pick up to three real, available entities (one per domain, in priority
   * order) so the starter card shows the user's own home instead of branding.
   *
   * `preferredIds` is HA's list of entities not already used on the dashboard.
   * Preferring those stops a new card from suggesting entities the user can
   * already see on screen; we fall back to all states when it comes up empty.
   */
  private static _pickStubEntities(
    hass?: HomeAssistant,
    preferredIds?: string[]
  ): Array<{ entity: string; icon: string }> {
    if (!hass?.states) return [];
    const usable = (id: string): boolean => {
      const state = hass.states[id]?.state;
      return !!state && state !== 'unavailable' && state !== 'unknown';
    };
    const domainPriority: Array<{ domain: string; icon: string }> = [
      { domain: 'person', icon: 'mdi:account' },
      { domain: 'light', icon: 'mdi:lightbulb' },
      { domain: 'climate', icon: 'mdi:thermostat' },
      { domain: 'weather', icon: 'mdi:weather-partly-cloudy' },
      { domain: 'media_player', icon: 'mdi:speaker' },
      { domain: 'switch', icon: 'mdi:toggle-switch' },
    ];
    const allIds = Object.keys(hass.states);
    const unusedIds = (preferredIds ?? []).filter(id => !!hass.states[id]);
    const picks: Array<{ entity: string; icon: string }> = [];
    for (const { domain, icon } of domainPriority) {
      if (picks.length >= 3) break;
      const match =
        unusedIds.find(id => id.startsWith(`${domain}.`) && usable(id)) ??
        allIds.find(id => id.startsWith(`${domain}.`) && usable(id));
      if (match) picks.push({ entity: match, icon });
    }
    if (picks.length === 0 && usable('sun.sun')) {
      picks.push({ entity: 'sun.sun', icon: 'mdi:white-balance-sunny' });
    }
    return picks;
  }

  // Provide default configuration for new cards. HA calls this statically as
  // getStubConfig(hass, unusedEntities, allEntities); we use hass to build a
  // working starter card from the user's real entities, preferring the ones
  // HA tells us are not already on the dashboard.
  public static getStubConfig(
    hass?: HomeAssistant,
    unusedEntities?: string[],
    allEntities?: string[]
  ): UltraCardConfig {
    // Check if Pro user wants empty card (no default modules)
    const skipDefaultModules = UltraCard._shouldSkipDefaultModules();

    let defaultModules: CardModule[] = [];
    if (!skipDefaultModules) {
      const header = {
        type: 'text',
        text: 'Ultra Card',
        font_size: 24,
        color: 'var(--primary-color)',
        alignment: 'center',
      } as TextModule;

      const stubEntities = UltraCard._pickStubEntities(
        hass,
        unusedEntities?.length ? unusedEntities : allEntities
      );
      if (stubEntities.length > 0) {
        const iconModule = {
          type: 'icon',
          alignment: 'space-around',
          columns: stubEntities.length,
          icons: stubEntities.map(
            ({ entity, icon }, index) =>
              ({
                id: `stub_icon_${index + 1}_${Math.random().toString(36).slice(2, 8)}`,
                icon_mode: 'entity',
                entity,
                icon_inactive: icon,
                icon_active: icon,
              }) as IconConfig
          ),
        } as IconModule;
        defaultModules = [header, iconModule];
      } else {
        // No usable entities (e.g. brand-new install) — text-only starter.
        defaultModules = [
          header,
          {
            type: 'text',
            text: 'Open the editor to start building',
            font_size: 14,
            color: 'var(--secondary-text-color)',
            alignment: 'center',
          } as TextModule,
        ];
      }
    }

    return {
      type: 'custom:ultra-card',
      _config_version: 2,
      // Chrome (background, radius, border) inherits from the HA theme via
      // ha-card / --ha-card-* vars. Only padding is baked in: HA has no card
      // padding var and modules assume a non-zero default.
      card_padding: 16,
      layout: {
        rows: [
          {
            id: 'row1',
            columns: [
              {
                id: 'col1',
                modules: defaultModules,
              },
            ],
          },
        ],
      },
    };
  }

  /**
   * A new card that holds one module of the given type with its default settings.
   * UC Studio's Add list calls this so a module can be dropped on a page directly.
   */
  public static async getStubConfigForModule(
    type: string,
    hass?: HomeAssistant
  ): Promise<UltraCardConfig> {
    const registry = getModuleRegistry();
    const id = `${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    let module: CardModule | null;
    try {
      await registry.ensureModuleLoaded(type);
      module = registry.createDefaultModule(type, id, hass);
    } catch {
      module = null;
    }
    return {
      type: 'custom:ultra-card',
      _config_version: 2,
      card_padding: 16,
      layout: {
        rows: [
          {
            id: 'row1',
            columns: [{ id: 'col1', modules: [module ?? ({ id, type } as CardModule)] }],
          },
        ],
      },
    };
  }

  /** Compact branded hero shown only in HA's card picker grid. */
  private _renderPickerShowcase(): TemplateResult {
    const chips = [
      'mdi:format-text',
      'mdi:image-outline',
      'mdi:chart-line',
      'mdi:gauge',
      'mdi:gesture-tap-button',
    ];
    return html`
      <div class="uc-picker-showcase">
        <div class="uc-picker-showcase__glow"></div>
        <div class="uc-picker-showcase__content">
          <div class="uc-picker-showcase__title">Ultra Card</div>
          <div class="uc-picker-showcase__chips">
            ${chips.map(icon => html`<div class="uc-chip"><ha-icon .icon=${icon}></ha-icon></div>`)}
          </div>
        </div>
      </div>
    `;
  }

  protected override render(): TemplateResult {
    // Card picker tiles get a purpose-built showcase sized for the grid,
    // decoupled from the stub config (which is what actually gets added).
    if (this._isCardPickerPreview) {
      return this._renderPickerShowcase();
    }

    if (!this.config) {
      return html``;
    }

    const hass = this._effectiveHass();
    if (!hass) {
      return html``;
    }

    // Also when the logic service lost hass: switching views unmounts every card,
    // which clears it, and coming back re-renders before HA sends a new hass object.
    // Without this, conditions fail open and hidden modules flash back in.
    if (!this._hass || !logicService.hasHass) {
      logicService.setHass(hass);
    }
    // Logic conditions on `$variable` entities resolve against this card's variables.
    logicService.setCardConfig(this.config);

    const cardStyle = this._getCardStyle();

    // If no layout configured, show welcome message
    if (!this.config.layout || !this.config.layout.rows || this.config.layout.rows.length === 0) {
      return html`
        <div class="card-container" style="${cardStyle}">
          <div class="welcome-text">
            <h2>Ultra Card</h2>
            <p>Modular card builder for Home Assistant</p>
            <p>Configure using the visual editor</p>
          </div>
        </div>
      `;
    }

    // Use cached config-derived module lists and flags (single walk per config change)
    const cache = this._getConfigCache();
    const { onlyInvisibleModules, onlyPopupModules, allPopupsInvisible } = cache;

    // Time Machine (PRO): when a scrub is active, swap in a historical hass so
    // every module (and logic evaluation) renders from recorder history.
    let effectiveHass = hass;
    if (cache.timeMachineModules.length > 0 && this._hasProAccess()) {
      const rewindIds: string[] = [];
      for (const { id, module } of cache.timeMachineModules) {
        // Only 'dashboard' mode is wired here; 'card' mode registers itself
        // from the module so it stays self-contained.
        if (this._tmMode(module) !== 'dashboard') continue;
        ucTimeMachineService.syncCardContext(id, hass, cache.relevantEntityIds, {
          ...(module as any),
          scope: 'view',
        });
        rewindIds.push(id);
      }
      effectiveHass = ucTimeMachineService.buildHass(hass, rewindIds);
    }
    // Follow a view-scope scrubber hosted on another card (also prefetches this
    // card's history so the view scrubber can show its event markers).
    if (effectiveHass === hass) {
      effectiveHass = ucTimeMachineService.followView(
        this._tmCardKey(),
        hass,
        cache.relevantEntityIds,
        cache.timeMachineModules.map(tm => tm.id)
      );
    }
    {
      const timeTravelActive = effectiveHass !== hass;
      if (timeTravelActive || this._timeTravelActive) {
        // Keep visibility logic in sync with whichever hass we render from,
        // including the render that returns to live.
        logicService.setHass(effectiveHass);
      }
      this._timeTravelActive = timeTravelActive;
    }

    // Use cached/cheap environment checks instead of DOM traversal on every render
    const isHaPreview = this._isEditorPreviewCard;
    const isInCardEditor = isHaPreview || this._isCardEditDialogOpen();
    const isDashboardEditMode = this._getCachedDashboardEditMode();
    const breakpoint = responsiveDesignService.getCurrentBreakpoint();
    const renderCtx: RenderContext = {
      isHaPreview,
      isInCardEditor,
      isDashboardEditMode,
      breakpoint,
      hass: effectiveHass,
    };

    // Card-level visibility (Card Settings > Visibility): per-user filter and display
    // conditions. While editing, the card stays visible but faded so it can still be edited.
    const isEditing = isInCardEditor || isDashboardEditMode;
    const cardLogicVisible = logicService.evaluateCardVisibility(this.config);
    if (!isEditing && !cardLogicVisible) {
      this.setAttribute('data-invisible', 'true');
      this.style.display = 'none';
      this.style.height = '0';
      this.style.overflow = 'hidden';
      this.style.margin = '0';
      this.style.padding = '0';
      this._lastInvisibleState = true;
      return html``;
    }

    // Track invisible state; parent visibility side-effects are handled in updated()
    const isNowInvisible =
      (onlyInvisibleModules || this._isLayoutCollapsedEmpty(renderCtx)) &&
      !isInCardEditor &&
      !isDashboardEditMode;
    this._lastInvisibleState = isNowInvisible;

    if (isNowInvisible) {
      this.setAttribute('data-invisible', 'true');
      this.style.display = 'none';
      this.style.height = '0';
      this.style.overflow = 'hidden';
      this.style.margin = '0';
      this.style.padding = '0';
      return html``;
    } else {
      this.removeAttribute('data-invisible');
      this.style.removeProperty('display');
      this.style.removeProperty('height');
      this.style.removeProperty('overflow');
      this.style.removeProperty('margin');
      this.style.removeProperty('padding');
    }

    // Card-level hide on devices, plus the faded look for a hidden card while editing
    const cardVisibilityCSS = [
      cardLogicVisible ? '' : `:host { ${HIDDEN_IN_EDITOR_STYLE} }`,
      responsiveDesignService.generateHideOnDevicesCSS(
        ':host',
        this.config.hidden_on_devices,
        isEditing
      ),
    ]
      .filter(Boolean)
      .join('\n');
    const cardVisibilityStyle = cardVisibilityCSS
      ? html`<style>
          ${cardVisibilityCSS}
        </style>`
      : '';

    // If only popup modules with invisible triggers (logic/page_load) and NOT in card editor, render with display: contents (no visible container)
    if (allPopupsInvisible && !isInCardEditor) {
      return html`
        ${cardVisibilityStyle}
        <div style="display: contents;">
          ${repeat(this.config.layout.rows, (row) => row.id, (row, ri) => this._renderRow(row, renderCtx, ri))}
        </div>
      `;
    }

    // If only popup modules with visible triggers and NOT in card editor, render without card-container wrapper
    // Popups need to render their triggers, but still need the card background styling
    if (onlyPopupModules && !isInCardEditor) {
      return html`
        ${cardVisibilityStyle}
        <div style="${cardStyle}">${repeat(this.config.layout.rows, (row) => row.id, (row, ri) => this._renderRow(row, renderCtx, ri))}</div>
      `;
    }

    return html`
      ${cardVisibilityStyle}
      <ha-card
        class="card-container ${this._isSoloModuleCard() ? 'uc-solo' : ''}"
        style="${cardStyle}"
        role="region"
        aria-label="Ultra Card"
      >
        ${repeat(this.config.layout.rows, (row) => row.id, (row, ri) => this._renderRow(row, renderCtx, ri))}
      </ha-card>
    `;
  }

  override updated(changedProperties: Map<string, any>) {
    super.updated(changedProperties);

    if (this._ucThemeDirty) {
      this._ucThemeDirty = false;
      this._applyUcTheme();
    }

    // Handle parent element visibility side-effects (moved from render to avoid rAF in render)
    if (this._lastInvisibleState !== null) {
      this._syncParentVisibility(this._lastInvisibleState);
    }

    if (changedProperties.has('hass') && this.hass) {
      const w = window as Window & { __UC_VERSION_BANNER_HASS_EVENT_SENT?: boolean };
      if (!w.__UC_VERSION_BANNER_HASS_EVENT_SENT) {
        w.__UC_VERSION_BANNER_HASS_EVENT_SENT = true;
        window.dispatchEvent(
          new CustomEvent(UC_ULTRA_CARD_HASS_READY, { bubbles: true, composed: true })
        );
      }
    }

    if (changedProperties.has('config')) {
      // Pick up CSS for any lazy modules that registered before layout was applied.
      this._scheduleModuleStylesRefresh();

      // Hard reset before re-initializing scaling logic
      this._forceResetScale();
      this._setupResponsiveScaling();

      // Re-register service modules when config changes
      this._registerVideoBgModules();
      this._registerDynamicWeatherModules();
      this._registerLivingCanvasModules();
      this._registerBackgroundModules();
      this._registerNavigationModules();
      this._lastRegisteredConfigVersion = this._configVersion;
    }

    // Only re-register service modules on hass change when config hasn't already triggered it
    if (changedProperties.has('hass') && !changedProperties.has('config')) {
      if (
        this._lastRegisteredConfigVersion !== this._configVersion ||
        this._overlayModulesHaveStateColors()
      ) {
        this._registerDynamicWeatherModules();
        this._registerLivingCanvasModules();
        this._registerBackgroundModules();
        this._registerNavigationModules();
        this._lastRegisteredConfigVersion = this._configVersion;
      }
    }

    // Re-measure when config or hass changes (not on every render) and the feature is on.
    // Config changes were already reset above. A hass tick must not reset here: the
    // check is debounced 100 ms, so the card painted at native size and snapped back.
    // _checkAndScaleContent resets and re-measures within a single frame itself.
    if (
      (changedProperties.has('config') || changedProperties.has('hass')) &&
      this._isScalingEnabled()
    ) {
      this._scheduleScaleCheck();
    }
  }

  /**
   * Sync parent hui-card element visibility for invisible module cards.
   * Extracted from render() so side-effects run in updated() lifecycle.
   */
  private _syncParentVisibility(invisible: boolean): void {
    // Tell Home Assistant, the same way its own conditional cards do. Without this the
    // wrapper is only styled away, so masonry keeps the card's column and a section
    // whose cards are all hidden still takes its grid slot.
    if (this._reportedHidden !== invisible) {
      this._reportedHidden = invisible;
      this.hidden = invisible;
      this.dispatchEvent(
        new CustomEvent('card-visibility-changed', {
          detail: { value: !invisible },
          bubbles: true,
          composed: true,
        })
      );
    }
    try {
      let parent: HTMLElement | null = this.parentElement;
      let depth = 0;
      while (parent && depth < 10) {
        const tagName = parent.tagName?.toLowerCase();
        if (tagName === 'hui-card' || tagName === 'hui-section-card') {
          if (invisible) {
            parent.style.display = 'none';
            parent.style.height = '0';
            parent.style.margin = '0';
            parent.style.padding = '0';
          } else {
            parent.style.removeProperty('display');
            parent.style.removeProperty('height');
            parent.style.removeProperty('margin');
            parent.style.removeProperty('padding');
          }
          break;
        }
        parent = parent.parentElement;
        depth++;
      }
    } catch {
      // Ignore errors from DOM traversal
    }
  }

  private _setupResponsiveScaling() {
    // Remove existing observer
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }

    // Clear any pending timers
    if (this._scaleDebounceTimer) {
      clearTimeout(this._scaleDebounceTimer);
      this._scaleDebounceTimer = undefined;
    }

    // Only setup if responsive scaling is explicitly enabled
    if (!this._isScalingEnabled()) {
      // Reset any existing scaling
      const container = this.shadowRoot?.querySelector('.card-container') as HTMLElement;
      if (container) {
        container.style.transform = '';
        container.style.transformOrigin = '';
        container.style.width = '';
      }
      this._currentScale = 1;
      return;
    }

    // Setup resize observer to watch for size changes
    this._resizeObserver = new ResizeObserver(entries => {
      // Only react to host element size changes, not container
      for (const entry of entries) {
        if (entry.target === this) {
          this._scheduleScaleCheck();
        }
      }
    });

    // Observe only the host element for size changes
    this._resizeObserver.observe(this);

    // Run initial check after a short delay to ensure DOM is ready
    this._scheduleScaleCheck();
  }

  private _resizeObserver: ResizeObserver | undefined;
  private _scaleDebounceTimer: number | undefined;
  private _currentScale: number = 1;
  private _lastMeasuredWidth: number = 0;
  private _lastContentWidth: number = 0;
  private _lastContentWidthCheck: number = 0;
  private _lastScaleTime: number = 0;
  private _visibilityChangeHandler: (() => void) | undefined;
  private _windowResizeHandler: (() => void) | undefined;
  private _isScalingInProgress: boolean = false;

  private _scheduleScaleCheck() {
    // Clear any existing timer
    if (this._scaleDebounceTimer) {
      clearTimeout(this._scaleDebounceTimer);
    }

    // Debounce the scale check to prevent rapid recalculations
    this._scaleDebounceTimer = window.setTimeout(() => {
      this._checkAndScaleContent();
    }, 100);
  }

  // Immediately clear any transforms/width overrides so layout returns to native size.
  // Used before scheduling a fresh measurement on layout transitions.
  private _forceResetScale(): void {
    const container = this.shadowRoot?.querySelector('.card-container') as HTMLElement | null;
    if (!container) return;
    container.style.transform = '';
    container.style.transformOrigin = '';
    container.style.width = '';
    this._currentScale = 1;
  }

  private _isScalingEnabled(): boolean {
    // Responsive scaling is now opt-in; only run when explicitly enabled
    return this.config?.responsive_scaling === true;
  }

  private _checkAndScaleContent() {
    if (!this._isScalingEnabled()) {
      return;
    }

    // Cooldown check: prevent immediate re-triggering after scaling is applied
    if (
      this._lastScaleTime > 0 &&
      Date.now() - this._lastScaleTime < 300 &&
      this._currentScale < 1
    ) {
      return;
    }

    if (this._isScalingInProgress) {
      // Avoid overlapping scale calculations that can compound the scale
      return;
    }
    this._isScalingInProgress = true;

    const container = this.shadowRoot?.querySelector('.card-container') as HTMLElement;
    if (!container) {
      this._isScalingInProgress = false;
      return;
    }

    const availableWidth = this.offsetWidth;
    const previousMeasuredWidth = this._lastMeasuredWidth;
    const previousContentWidth = this._lastContentWidth;
    const forcedCheck = previousMeasuredWidth === 0;
    const wasScaledDown = this._currentScale < 1;

    // Temporarily disable observer to prevent feedback loop while we measure
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }

    // Reset to native size before measuring
    this._forceResetScale();
    container.style.transformOrigin = 'top left';

    // Force a layout recalculation
    void container.offsetHeight;

    requestAnimationFrame(() => {
      const measuredAvailableWidth = this.offsetWidth || availableWidth;
      const contentWidth = container.scrollWidth;

      // Increased threshold from 4px to 8px for content width changes
      // Add stability check: compare with previous check to avoid fluctuations
      const contentChanged =
        forcedCheck ||
        (Math.abs(contentWidth - previousContentWidth) >= 8 &&
          Math.abs(contentWidth - this._lastContentWidthCheck) >= 8);
      const widthChanged =
        forcedCheck || Math.abs(measuredAvailableWidth - previousMeasuredWidth) >= 4;
      const shouldRecalculate = widthChanged || contentChanged || wasScaledDown;

      this._lastMeasuredWidth = measuredAvailableWidth;
      this._lastContentWidth = contentWidth;
      this._lastContentWidthCheck = contentWidth;

      if (!shouldRecalculate) {
        // Reconnect observer after a delay to prevent immediate re-triggering
        if (this._resizeObserver && this._isScalingEnabled()) {
          setTimeout(() => {
            if (this._resizeObserver && this._isScalingEnabled()) {
              this._resizeObserver.observe(this);
            }
            this._isScalingInProgress = false;
          }, 100);
        } else {
          this._isScalingInProgress = false;
        }
        return;
      }

      let finalScale = 1;

      if (contentWidth > measuredAvailableWidth + 8 && measuredAvailableWidth > 0) {
        const scale = measuredAvailableWidth / contentWidth;
        finalScale = Math.max(0.5, Math.min(1, scale));
      }

      // Avoid micro adjustments when already scaled
      if (this._currentScale < 1 && finalScale < 1) {
        if (Math.abs(finalScale - this._currentScale) < 0.01) {
          finalScale = this._currentScale;
        }
      }

      this._currentScale = finalScale;

      if (finalScale < 1) {
        container.style.transform = `scale(${finalScale})`;
        container.style.transformOrigin = 'top left';
        container.style.width = `${100 / finalScale}%`;
        // Update scale time when scaling is actually applied
        this._lastScaleTime = Date.now();
      } else {
        container.style.transform = '';
        container.style.width = '';
        container.style.transformOrigin = '';
        // Reset scale time when scale returns to 1
        this._lastScaleTime = 0;
      }

      // Extend observer disconnect: reconnect after delay to prevent immediate re-triggering
      if (this._resizeObserver && this._isScalingEnabled()) {
        setTimeout(() => {
          if (this._resizeObserver && this._isScalingEnabled()) {
            this._resizeObserver.observe(this);
          }
          this._isScalingInProgress = false;
        }, 100);
      } else {
        this._isScalingInProgress = false;
      }
    });
  }

  /**
   * Apply global transparency directly to the card-container element
   */
  private _applyGlobalTransparency(): void {
    const globalTransparency = (window as any).ultraCardGlobalTransparency;

    // Wait for card-container to be rendered
    requestAnimationFrame(() => {
      const cardContainer = this.shadowRoot?.querySelector('.card-container') as HTMLElement;

      if (!cardContainer) {
        return;
      }

      if (globalTransparency && globalTransparency.enabled) {
        // Apply opacity
        const opacity = globalTransparency.opacity / 100;
        cardContainer.style.setProperty('opacity', String(opacity), 'important');

        // Apply blur and make background semi-transparent so blur is visible
        if (globalTransparency.blur_px > 0) {
          const blur = `blur(${globalTransparency.blur_px}px)`;
          cardContainer.style.setProperty('backdrop-filter', blur, 'important');

          // Make background semi-transparent if it's not already
          // This is necessary for backdrop-filter to be visible
          if (globalTransparency.color && globalTransparency.color !== 'transparent') {
            // User specified a color overlay - layer it over existing background
            const computedBg = getComputedStyle(cardContainer).background || 'transparent';
            const newBg = `linear-gradient(${globalTransparency.color}, ${globalTransparency.color}), ${computedBg}`;
            cardContainer.style.setProperty('background', newBg, 'important');
          } else {
            // No color specified - make current background semi-transparent
            const computedBg = getComputedStyle(cardContainer).backgroundColor;
            if (computedBg && computedBg !== 'transparent') {
              // Convert to rgba with opacity
              if (computedBg.startsWith('rgb(')) {
                const rgba = computedBg.replace('rgb(', 'rgba(').replace(')', ', 0.7)');
                cardContainer.style.setProperty('background-color', rgba, 'important');
              } else if (computedBg.startsWith('rgba(')) {
                // Already rgba, ensure alpha is not 1
                const match = computedBg.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\)/);
                if (match) {
                  const rgba = `rgba(${match[1]}, ${match[2]}, ${match[3]}, 0.7)`;
                  cardContainer.style.setProperty('background-color', rgba, 'important');
                }
              }
            }
          }
        }

        // Apply background color overlay (if specified and no blur)
        if (globalTransparency.color && globalTransparency.blur_px === 0) {
          cardContainer.style.setProperty('background', globalTransparency.color, 'important');
        }

        this._globalTransparencyApplied = true;
      } else if (this._globalTransparencyApplied) {
        // Only remove styles if we previously applied them
        cardContainer.style.removeProperty('opacity');
        cardContainer.style.removeProperty('backdrop-filter');
        cardContainer.style.removeProperty('background');
        cardContainer.style.removeProperty('background-color');
        this._globalTransparencyApplied = false;

        // Trigger a re-render to restore user's original styles
        this.requestUpdate();
      }
    });
  }

  private _getCardStyle(): string {
    if (!this.config) return '';

    const appearance = resolveCardAppearance(this.config, this.hass);
    const styles: string[] = [
      buildCardContainerStyleFromAppearance(appearance, {
        defaultBorderWidth: 1,
        defaultBorderColor: 'var(--divider-color)',
      }),
    ].filter(Boolean);

    // Under a theme the shell's shadow comes from the theme stylesheet
    // (`--uc-shadow`); an explicit "no shadow" has to be inline to beat it.
    // Without a theme nothing is emitted, so legacy cards render as before.
    if (
      appearance.card_shadow_enabled === false &&
      !appearance.card_transparent &&
      ucThemeService.resolveTheme(this.config)
    ) {
      styles.push('box-shadow: none');
    }

    // Apply background image (skipped when the card is transparent)
    if (
      !appearance.card_transparent &&
      this.config.card_background_image_type &&
      this.config.card_background_image_type !== 'none'
    ) {
      const backgroundImageUrl = this._getCardBackgroundImageUrl();
      if (backgroundImageUrl) {
        styles.push(`background-image: url('${backgroundImageUrl}')`);

        // Apply background size
        const backgroundSize = this.config.card_background_size || 'cover';
        styles.push(`background-size: ${backgroundSize}`);

        // Apply background repeat
        const backgroundRepeat = this.config.card_background_repeat || 'no-repeat';
        styles.push(`background-repeat: ${backgroundRepeat}`);

        // Apply background position
        const backgroundPosition = this.config.card_background_position || 'center center';
        styles.push(`background-position: ${backgroundPosition}`);
      }
    }

    // Apply margin
    if (this.config.card_margin !== undefined) {
      styles.push(`margin: ${this.config.card_margin}px`);
    }

    // Apply overflow (clips content that extends beyond card boundaries)
    if (this.config.card_overflow) {
      styles.push(`overflow: ${this.config.card_overflow}`);
    }

    return styles.filter((s) => s).join('; ');
  }

  /**
   * Get the card background image URL based on the configured type
   */
  private _getCardBackgroundImageUrl(): string {
    if (!this.config || !this.hass) return '';

    const imageType = this.config.card_background_image_type;

    switch (imageType) {
      case 'upload':
        // For uploads, use getImageUrl to properly resolve the path
        if (this.config.card_background_image) {
          return getImageUrl(this.hass, this.config.card_background_image);
        }
        return '';

      case 'url':
        // For direct URLs, use as-is
        return this.config.card_background_image || '';

      case 'entity':
        // For entity type, get the entity picture from the entity state
        const entityId = this.config.card_background_image_entity;
        if (entityId && this.hass.states[entityId]) {
          const entity = this.hass.states[entityId];
          // Try entity_picture first, then entity_picture_local
          const imageUrl =
            entity.attributes.entity_picture ||
            entity.attributes.entity_picture_local ||
            entity.attributes.picture ||
            '';
          if (imageUrl) {
            return getImageUrl(this.hass, imageUrl);
          }
        }
        return '';

      default:
        return '';
    }
  }

  private _renderRow(row: CardRow, ctx: RenderContext, rowIndex: number): TemplateResult {
    row = resolveStateColorsInConfig(row, this.hass);
    // logicService already has hass from the card's hass setter

    // Check row display conditions (handles both template_mode and regular conditions)
    const shouldShow = logicService.evaluateRowVisibility(row, this.config);

    // Also check global design logic properties if they exist
    const rowWithDesign = row as any;
    const globalLogicVisible = logicService.evaluateLogicProperties({
      logic_entity: rowWithDesign.design?.logic_entity,
      logic_attribute: rowWithDesign.design?.logic_attribute,
      logic_operator: rowWithDesign.design?.logic_operator,
      logic_value: rowWithDesign.design?.logic_value,
    });

    // Hide row if conditions not met, or if everything in it is hidden as empty
    if (!shouldShow || !globalLogicVisible || this._isRowCollapsedEmpty(row, ctx, rowIndex)) {
      return html``;
    }

    // Generate responsive visibility CSS for hidden_on_devices
    const rowId = (row as any).id ?? `row-${rowIndex}`;
    const hiddenOnDevices = (row as any).hidden_on_devices;
    const hideOnDevicesCSS = responsiveDesignService.generateHideOnDevicesCSS(
      `.responsive-row-${rowId}`,
      hiddenOnDevices,
      ctx.isInCardEditor
    );

    // Generate responsive design CSS if device-specific overrides exist
    const responsiveCSS = this._cachedResponsiveCSS(`.responsive-row-${rowId}`, row.design);

    // Get effective design for current breakpoint (for animation properties)
    const effectiveRowDesign = responsiveDesignService.getEffectiveDesign(row.design, ctx.breakpoint);

    // Row animation handling (state-based + intro/outro)
    const previouslyVisible = this._rowVisibilityState.get(rowId);
    const isVisible = true; // At this point row is visible by logic checks

    // Get animation properties from effective design
    const introAnimation = effectiveRowDesign.intro_animation || 'none';
    const outroAnimation = effectiveRowDesign.outro_animation || 'none';
    const animationDuration = effectiveRowDesign.animation_duration || '2s';
    const animationDelay = effectiveRowDesign.animation_delay || '0s';
    const animationTiming = effectiveRowDesign.animation_timing || 'ease';

    // State-based animation class
    const stateAnimationClass = this._getStateBasedAnimationClass(effectiveRowDesign as any);

    // Determine animation class
    let animationClass = '';
    let _willStartAnimation = false;
    const isAnimating = this._animatingRows.has(rowId);

    if (stateAnimationClass) {
      animationClass = stateAnimationClass; // continuous while condition is met
    } else if (previouslyVisible !== undefined && previouslyVisible !== isVisible) {
      if (isVisible && introAnimation !== 'none') {
        if (!isAnimating) {
          animationClass = `animation-${introAnimation}`;
          _willStartAnimation = true;
          this._animatingRows.add(rowId);
          this._animationTimeout(
            () => {
              this._animatingRows.delete(rowId);
              this.requestUpdate();
            },
            this._parseAnimationDuration(animationDuration) +
              this._parseAnimationDuration(animationDelay)
          );
        } else {
          animationClass = `animation-${introAnimation}`;
        }
      } else if (!isVisible && outroAnimation !== 'none') {
        if (!isAnimating) {
          animationClass = `animation-${outroAnimation}`;
          _willStartAnimation = true;
          this._animatingRows.add(rowId);
          this._animationTimeout(
            () => {
              this._animatingRows.delete(rowId);
              this.requestUpdate();
            },
            this._parseAnimationDuration(animationDuration) +
              this._parseAnimationDuration(animationDelay)
          );
        } else {
          animationClass = `animation-${outroAnimation}`;
        }
      }
    } else if (previouslyVisible === undefined && isVisible && introAnimation !== 'none') {
      // Initial mount: play intro once
      animationClass = `animation-${introAnimation}`;
      _willStartAnimation = true;
      this._animatingRows.add(rowId);
      this._animationTimeout(
        () => {
          this._animatingRows.delete(rowId);
          this.requestUpdate();
        },
        this._parseAnimationDuration(animationDuration) +
          this._parseAnimationDuration(animationDelay)
      );
    } else if (isAnimating) {
      if (isVisible && introAnimation !== 'none') animationClass = `animation-${introAnimation}`;
      else if (!isVisible && outroAnimation !== 'none')
        animationClass = `animation-${outroAnimation}`;
    }

    // Update visibility state
    this._rowVisibilityState.set(rowId, isVisible);

    const rowStyles = this._generateRowStyles(row, ctx.breakpoint);

    // Get hover effect configuration from effective row design
    const hoverEffect = effectiveRowDesign.hover_effect;
    const hoverEffectClass = UcHoverEffectsService.getHoverEffectClass(hoverEffect);

    // Add class for background filter support
    const hasBackgroundFilter =
      effectiveRowDesign.background_filter && effectiveRowDesign.background_filter !== 'none';
    const filterClass = hasBackgroundFilter ? 'has-background-filter' : '';

    // Generate responsive column layout CSS
    const responsiveColumnLayoutCSS = this._generateResponsiveColumnLayoutCSS(
      row,
      `.responsive-row-${rowId}`
    );

    // Include responsive CSS if any device-specific settings or hide rules exist
    const allResponsiveCSS = [hideOnDevicesCSS, responsiveCSS, responsiveColumnLayoutCSS]
      .filter(Boolean)
      .join('\n');
    const responsiveStyleTag = allResponsiveCSS
      ? html`<style>
          ${allResponsiveCSS}
        </style>`
      : '';

    // Check if row has actions configured
    const rowWithActions = row as any;
    const hasRowActions =
      (rowWithActions.tap_action && rowWithActions.tap_action.action !== 'nothing') ||
      (rowWithActions.hold_action && rowWithActions.hold_action.action !== 'nothing') ||
      (rowWithActions.double_tap_action && rowWithActions.double_tap_action.action !== 'nothing');

    // Create gesture handlers for row-level actions if configured
    let rowHandlers: any = {};
    if (hasRowActions && ctx.hass) {
      const gestureService = UcGestureService.getInstance();
      rowHandlers = gestureService.createGestureHandlers(
        `row-${rowId}`,
        {
          tap_action: rowWithActions.tap_action,
          hold_action: rowWithActions.hold_action,
          double_tap_action: rowWithActions.double_tap_action,
          entity: (rowWithActions as any).entity,
          module: undefined,
        },
        ctx.hass,
        this.config
      );
    }

    const rowContent = html`
      ${responsiveStyleTag}
      <div
        class="card-row responsive-row-${rowId} ${hoverEffectClass} ${filterClass} ${hasRowActions
          ? 'has-row-actions'
          : ''}"
        style="${rowStyles}${hasRowActions ? '; cursor: pointer; pointer-events: auto;' : ''}"
        @pointerdown=${hasRowActions ? rowHandlers.onPointerDown : null}
        @pointermove=${hasRowActions ? rowHandlers.onPointerMove : null}
        @pointerup=${hasRowActions ? rowHandlers.onPointerUp : null}
        @pointercancel=${hasRowActions ? rowHandlers.onPointerCancel : null}
        @pointerleave=${hasRowActions ? rowHandlers.onPointerLeave : null}
      >
        ${repeat(
          this._resolveColumns(row, rowId),
          (col) => (col as any).id || `col-${row.id}`,
          (column, colIndex) => this._renderColumn(column, ctx, colIndex)
        )}
      </div>
    `;

    if (
      animationClass ||
      introAnimation !== 'none' ||
      outroAnimation !== 'none' ||
      stateAnimationClass
    ) {
      return html`
        <div
          class="row-animation-wrapper ${animationClass}"
          style="
            --animation-duration: ${animationDuration};
            --animation-delay: ${animationDelay};
            --animation-timing: ${animationTiming};
          "
        >
          ${rowContent}
        </div>
      `;
    }

    return rowContent;
  }

  private _registerLayoutTemplateSubscriptions(): void {
    const layout = this.config?.layout;
    const rows = layout?.rows;
    if (!rows?.length || !this._layoutTemplateService || !this.hass) return;

    rows.forEach((row, ri) => {
      const rowId = (row as any).id ?? `row-${ri}`;
      if ((row as any).columns_template) {
        this._layoutTemplateService!.subscribeToTemplate(
          (row as any).columns_template,
          `layout_cols_${rowId}`,
          () => this.requestUpdate(),
          {},
          this.config
        );
      }
      const columns = row.columns ?? [];
      columns.forEach((col, ci) => {
        const colId = (col as any).id ?? `col-${ci}`;
        if ((col as any).modules_template) {
          this._layoutTemplateService!.subscribeToTemplate(
            (col as any).modules_template,
            `layout_mods_${colId}`,
            () => this.requestUpdate(),
            {},
            this.config
          );
        }
      });
    });
  }

  /** Pre-register card appearance template subscriptions (unified + inline field templates). */
  private _registerCardAppearanceTemplateSubscriptions(): void {
    if (!this.config || !this._layoutTemplateService || !this.hass) return;
    registerCardAppearanceTemplateSubscriptions(
      this.config,
      this.hass,
      this._layoutTemplateService,
      () => this.requestUpdate()
    );
  }

  /**
   * Resolves the columns for a row, supporting dynamic generation via `columns_template`.
   * Uses pre-registered subscriptions and cached parsed result; no subscribe/parse in render path.
   */
  private _resolveColumns(row: CardRow, rowId: string): CardColumn[] {
    if (!row.columns_template) return row.columns ?? [];

    const templateKey = `layout_cols_${rowId}`;
    const raw = this.hass?.__uvc_template_strings?.[templateKey];
    if (raw === undefined || raw === null) return [];

    if (Array.isArray(raw)) return raw as CardColumn[];
    const rawStr = String(raw).trim();
    const cached = this._layoutColumnsParsedCache.get(templateKey);
    if (cached && cached.raw === rawStr) return cached.value;
    try {
      const parsed = JSON.parse(rawStr);
      const value = Array.isArray(parsed) ? (parsed as CardColumn[]) : [];
      this._layoutColumnsParsedCache.set(templateKey, { raw: rawStr, value });
      return value;
    } catch (e) {
      console.error(`[UltraCard] columns_template on row "${(row as any).id}" did not return valid JSON:`, e);
      return [];
    }
  }

  /**
   * Resolves the modules for a column, supporting dynamic generation via `modules_template`.
   * Uses pre-registered subscriptions and cached parsed result; no subscribe/parse in render path.
   */
  private _resolveModules(column: CardColumn, columnId: string): CardModule[] {
    if (!column.modules_template) return column.modules ?? [];

    const templateKey = `layout_mods_${columnId}`;
    // Lazy subscription for dynamic columns (from columns_template result) not pre-registered
    if (this._layoutTemplateService && this.hass) {
      this._layoutTemplateService.subscribeToTemplate(
        column.modules_template,
        templateKey,
        () => this.requestUpdate(),
        {},
        this.config
      );
    }
    const raw = this.hass?.__uvc_template_strings?.[templateKey];
    if (raw === undefined || raw === null) return [];

    if (Array.isArray(raw)) return raw as CardModule[];
    const rawStr = String(raw).trim();
    const cached = this._layoutModulesParsedCache.get(templateKey);
    if (cached && cached.raw === rawStr) return cached.value;
    try {
      const parsed = JSON.parse(rawStr);
      const value = Array.isArray(parsed) ? (parsed as CardModule[]) : [];
      this._layoutModulesParsedCache.set(templateKey, { raw: rawStr, value });
      return value;
    } catch (e) {
      console.error(`[UltraCard] modules_template on column "${(column as any).id}" did not return valid JSON:`, e);
      return [];
    }
  }

  private _renderColumn(column: CardColumn, ctx: RenderContext, colIndex: number): TemplateResult {
    column = resolveStateColorsInConfig(column, this.hass);
    // Check column display conditions (handles both template_mode and regular conditions)
    const shouldShow = logicService.evaluateColumnVisibility(column, this.config);

    // Also check global design logic properties if they exist
    const columnWithDesign = column as any;
    const globalLogicVisible = logicService.evaluateLogicProperties({
      logic_entity: columnWithDesign.design?.logic_entity,
      logic_attribute: columnWithDesign.design?.logic_attribute,
      logic_operator: columnWithDesign.design?.logic_operator,
      logic_value: columnWithDesign.design?.logic_value,
    });

    // Stable id for template key and CSS (matches _registerLayoutTemplateSubscriptions)
    const colId = (column as any).id ?? `col-${colIndex}`;

    // Hide column if conditions not met, or if everything in it is hidden as empty
    if (!shouldShow || !globalLogicVisible || this._isColumnCollapsedEmpty(column, colId, ctx)) {
      return html``;
    }
    const hiddenOnDevices = (column as any).hidden_on_devices;
    const hideOnDevicesCSS = responsiveDesignService.generateHideOnDevicesCSS(
      `.responsive-col-${colId}`,
      hiddenOnDevices,
      ctx.isInCardEditor
    );

    // Generate responsive design CSS if device-specific overrides exist
    const responsiveCSS = this._cachedResponsiveCSS(`.responsive-col-${colId}`, column.design);

    // Get effective design for current breakpoint (for animation properties)
    const effectiveColDesign = responsiveDesignService.getEffectiveDesign(
      column.design,
      ctx.breakpoint
    );

    // Column animation handling (state-based + intro/outro)
    const columnId = colId;
    const previouslyVisible = this._columnVisibilityState.get(columnId);
    const isVisible = true; // Logic checks passed above

    const introAnimation = effectiveColDesign.intro_animation || 'none';
    const outroAnimation = effectiveColDesign.outro_animation || 'none';
    const animationDuration = effectiveColDesign.animation_duration || '2s';
    const animationDelay = effectiveColDesign.animation_delay || '0s';
    const animationTiming = effectiveColDesign.animation_timing || 'ease';

    const stateAnimationClass = this._getStateBasedAnimationClass(effectiveColDesign as any);

    let animationClass = '';
    let _willStartAnimation = false;
    const isAnimating = this._animatingColumns.has(columnId);

    if (stateAnimationClass) {
      animationClass = stateAnimationClass;
    } else if (previouslyVisible !== undefined && previouslyVisible !== isVisible) {
      if (isVisible && introAnimation !== 'none') {
        if (!isAnimating) {
          animationClass = `animation-${introAnimation}`;
          _willStartAnimation = true;
          this._animatingColumns.add(columnId);
          this._animationTimeout(
            () => {
              this._animatingColumns.delete(columnId);
              this.requestUpdate();
            },
            this._parseAnimationDuration(animationDuration) +
              this._parseAnimationDuration(animationDelay)
          );
        } else {
          animationClass = `animation-${introAnimation}`;
        }
      } else if (!isVisible && outroAnimation !== 'none') {
        if (!isAnimating) {
          animationClass = `animation-${outroAnimation}`;
          _willStartAnimation = true;
          this._animatingColumns.add(columnId);
          this._animationTimeout(
            () => {
              this._animatingColumns.delete(columnId);
              this.requestUpdate();
            },
            this._parseAnimationDuration(animationDuration) +
              this._parseAnimationDuration(animationDelay)
          );
        } else {
          animationClass = `animation-${outroAnimation}`;
        }
      }
    } else if (previouslyVisible === undefined && isVisible && introAnimation !== 'none') {
      animationClass = `animation-${introAnimation}`;
      _willStartAnimation = true;
      this._animatingColumns.add(columnId);
      this._animationTimeout(
        () => {
          this._animatingColumns.delete(columnId);
          this.requestUpdate();
        },
        this._parseAnimationDuration(animationDuration) +
          this._parseAnimationDuration(animationDelay)
      );
    } else if (isAnimating) {
      if (isVisible && introAnimation !== 'none') animationClass = `animation-${introAnimation}`;
      else if (!isVisible && outroAnimation !== 'none')
        animationClass = `animation-${outroAnimation}`;
    }

    this._columnVisibilityState.set(columnId, isVisible);

    const columnStyles = this._generateColumnStyles(column, ctx.breakpoint);

    // Get hover effect configuration from effective column design
    const hoverEffect = effectiveColDesign.hover_effect;
    const hoverEffectClass = UcHoverEffectsService.getHoverEffectClass(hoverEffect);

    // Add class for background filter support
    const hasBackgroundFilter =
      effectiveColDesign.background_filter && effectiveColDesign.background_filter !== 'none';
    const filterClass = hasBackgroundFilter ? 'has-background-filter' : '';

    // Include responsive CSS if any device-specific settings or hide rules exist
    const colResponsiveStyleTag =
      hideOnDevicesCSS || responsiveCSS
        ? html`<style>
            ${hideOnDevicesCSS}${responsiveCSS}
          </style>`
        : '';

    // Check if column has actions configured
    const columnWithActions = column as any;
    const hasColumnActions =
      (columnWithActions.tap_action && columnWithActions.tap_action.action !== 'nothing') ||
      (columnWithActions.hold_action && columnWithActions.hold_action.action !== 'nothing') ||
      (columnWithActions.double_tap_action &&
        columnWithActions.double_tap_action.action !== 'nothing');

    // Create gesture handlers for column-level actions if configured
    let columnHandlers: any = {};
    if (hasColumnActions && ctx.hass) {
      const gestureService = UcGestureService.getInstance();
      columnHandlers = gestureService.createGestureHandlers(
        `column-${colId}`,
        {
          tap_action: columnWithActions.tap_action,
          hold_action: columnWithActions.hold_action,
          double_tap_action: columnWithActions.double_tap_action,
          entity: (columnWithActions as any).entity,
          module: undefined,
        },
        ctx.hass,
        this.config
      );
    }

    const columnContent = html`
      ${colResponsiveStyleTag}
      <div
        class="card-column responsive-col-${colId} ${hoverEffectClass} ${filterClass} ${hasColumnActions
          ? 'has-column-actions'
          : ''}"
        style="${columnStyles}${hasColumnActions ? '; cursor: pointer; pointer-events: auto;' : ''}"
        @pointerdown=${hasColumnActions ? columnHandlers.onPointerDown : null}
        @pointermove=${hasColumnActions ? columnHandlers.onPointerMove : null}
        @pointerup=${hasColumnActions ? columnHandlers.onPointerUp : null}
        @pointercancel=${hasColumnActions ? columnHandlers.onPointerCancel : null}
        @pointerleave=${hasColumnActions ? columnHandlers.onPointerLeave : null}
      >
        ${repeat(
          this._resolveModules(column, colId),
          (mod) => mod.id || mod.type,
          (module) => this._renderModule(module, ctx)
        )}
      </div>
    `;

    if (
      animationClass ||
      introAnimation !== 'none' ||
      outroAnimation !== 'none' ||
      stateAnimationClass
    ) {
      return html`
        <div
          class="column-animation-wrapper ${animationClass}"
          style="
            --animation-duration: ${animationDuration};
            --animation-delay: ${animationDelay};
            --animation-timing: ${animationTiming};
          "
        >
          ${columnContent}
        </div>
      `;
    }

    return columnContent;
  }

  /**
   * "Hide when empty": the module opted in and its handler reports nothing to show.
   * Never applies while editing, so the module stays reachable in the editor.
   */
  private _isModuleEmptyHidden(module: CardModule, ctx: RenderContext): boolean {
    if (!module.hide_when_empty || ctx.isInCardEditor || ctx.isDashboardEditMode) return false;
    return !!getModuleRegistry().getModule(module.type)?.isEmpty?.(module, ctx.hass);
  }

  private _isLogicVisible(item: CardRow | CardColumn | CardModule, shouldShow: boolean): boolean {
    const design = (item as { design?: Parameters<typeof logicService.evaluateLogicProperties>[0] })
      .design;
    return (
      shouldShow &&
      logicService.evaluateLogicProperties({
        logic_entity: design?.logic_entity,
        logic_attribute: design?.logic_attribute,
        logic_operator: design?.logic_operator,
        logic_value: design?.logic_value,
      })
    );
  }

  /**
   * A column collapses when every module in it is hidden and at least one of them is
   * hidden as empty or by Visible to Users, so layouts that use neither render as before.
   */
  private _isColumnCollapsedEmpty(column: CardColumn, colId: string, ctx: RenderContext): boolean {
    if (!this._configCache?.hasHideWhenEmpty || ctx.isInCardEditor || ctx.isDashboardEditMode) {
      return false;
    }
    let anyEmpty = false;
    for (const module of this._resolveModules(column, colId)) {
      if (!this._isLogicVisible(module, logicService.evaluateModuleVisibility(module))) {
        if (isHiddenForUser(module)) anyEmpty = true;
        continue;
      }
      if (!this._isModuleEmptyHidden(module, ctx)) return false;
      anyEmpty = true;
    }
    return anyEmpty;
  }

  /** Same rule one level up: every column hidden, at least one of them collapsed as empty. */
  private _isRowCollapsedEmpty(row: CardRow, ctx: RenderContext, rowIndex: number): boolean {
    if (!this._configCache?.hasHideWhenEmpty || ctx.isInCardEditor || ctx.isDashboardEditMode) {
      return false;
    }
    const columns = this._resolveColumns(row, row.id ?? `row-${rowIndex}`);
    let anyEmpty = false;
    for (let i = 0; i < columns.length; i++) {
      const column = columns[i];
      if (!this._isLogicVisible(column, logicService.evaluateColumnVisibility(column, this.config))) {
        if (isHiddenForUser(column)) anyEmpty = true;
        continue;
      }
      if (!this._isColumnCollapsedEmpty(column, column.id ?? `col-${i}`, ctx)) return false;
      anyEmpty = true;
    }
    return anyEmpty;
  }

  /** Whole card hides (no dashboard gap) when every row collapsed as empty. */
  private _isLayoutCollapsedEmpty(ctx: RenderContext): boolean {
    const rows = this.config?.layout?.rows || [];
    // Every row hidden by its Logic (users, entity conditions, template) or by Hide on
    // Devices: nothing is left to show, so the whole card hides and leaves no gap.
    if (rows.length > 0 && rows.every(row => this._isRowHiddenByLogic(row, ctx))) return true;
    if (!this._configCache?.hasHideWhenEmpty) return false;
    let anyEmpty = false;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!this._isLogicVisible(row, logicService.evaluateRowVisibility(row, this.config))) {
        if (isHiddenForUser(row)) anyEmpty = true;
        continue;
      }
      if (!this._isRowCollapsedEmpty(row, ctx, i)) return false;
      anyEmpty = true;
    }
    return anyEmpty;
  }

  private _isRowHiddenByLogic(row: CardRow, ctx: RenderContext): boolean {
    if (row.hidden_on_devices?.includes(ctx.breakpoint)) return true;
    if (!this._isLogicVisible(row, logicService.evaluateRowVisibility(row, this.config))) return true;
    const columns = row.columns || [];
    return (
      columns.length > 0 &&
      columns.every(
        column =>
          column.hidden_on_devices?.includes(ctx.breakpoint) ||
          !this._isLogicVisible(column, logicService.evaluateColumnVisibility(column, this.config))
      )
    );
  }

  private _renderModule(module: CardModule, ctx: RenderContext): TemplateResult {
    // "Colour by state" values become plain colours before anything reads them.
    module = resolveStateColorsInConfig(module, this.hass);
    // Check if this is a pro module and if user has access
    const isProModule = this._isProModule(module);
    const hasProAccess = this._hasProAccess();
    const shouldShowProOverlay = isProModule && !hasProAccess;

    // Debug logging for pro module detection removed

    // Check module display conditions (handles both template_mode and regular conditions)
    const shouldShow = logicService.evaluateModuleVisibility(module);

    // Also check global design logic properties if they exist
    const moduleWithDesign = module as any;
    const globalLogicVisible = logicService.evaluateLogicProperties({
      logic_entity: moduleWithDesign.design?.logic_entity,
      logic_attribute: moduleWithDesign.design?.logic_attribute,
      logic_operator: moduleWithDesign.design?.logic_operator,
      logic_value: moduleWithDesign.design?.logic_value,
    });

    const isVisible = shouldShow && globalLogicVisible && !this._isModuleEmptyHidden(module, ctx);
    const moduleId = module.id || this._fallbackModuleId(module);
    const previouslyVisible = this._moduleVisibilityState.get(moduleId);

    // Generate responsive visibility CSS for hidden_on_devices
    const hiddenOnDevices = (module as any).hidden_on_devices;
    const moduleHideOnDevicesCSS = responsiveDesignService.generateHideOnDevicesCSS(
      `.responsive-mod-${moduleId}`,
      hiddenOnDevices,
      ctx.isInCardEditor
    );

    // Generate responsive design CSS if device-specific overrides exist
    // IMPORTANT: Only include border_radius and overflow on the wrapper for clipping purposes.
    // Do NOT include background_color on the wrapper - it should only be on the content div.
    // Otherwise, when the content has margin, the wrapper's background shows through.
    const effectiveBorderRadius =
      (module as any).design?.border_radius ||
      (module as any).border_radius ||
      (module as any).border?.radius;
    // Some modules (e.g. bar scale labels/ticks) intentionally render slightly
    // outside their wrapper. Do not auto-clip those unless user explicitly sets overflow.
    const allowOverflowOutsideWrapper = module.type === 'bar';

    // Create a design object for the wrapper that excludes background properties
    // The wrapper only needs border-radius and overflow for proper corner clipping
    const {
      background_color: _bgColor,
      background_image: _bgImage,
      background_size: _bgSize,
      background_position: _bgPos,
      background_repeat: _bgRepeat,
      backdrop_filter: _backdrop,
      base: originalBase,
      ...wrapperDesignWithoutBackground
    } = (module as any).design || {};

    // Also remove background properties from the base object if it exists
    const cleanedBase = originalBase
      ? (() => {
          const {
            background_color: _baseBgColor,
            background_image: _baseBgImage,
            background_size: _baseBgSize,
            background_position: _baseBgPos,
            background_repeat: _baseBgRepeat,
            backdrop_filter: _baseBackdrop,
            ...baseWithoutBackground
          } = originalBase;
          return baseWithoutBackground;
        })()
      : undefined;

    const mergedDesignForCSS = {
      ...wrapperDesignWithoutBackground,
      // Include cleaned base without background properties
      ...(cleanedBase && Object.keys(cleanedBase).length > 0 ? { base: cleanedBase } : {}),
      // Include root-level styling properties if not already in design
      border_radius: effectiveBorderRadius,
      // Add overflow:hidden when border-radius is set to clip content to rounded corners
      overflow:
        (module as any).design?.overflow ||
        (effectiveBorderRadius &&
        effectiveBorderRadius !== '0' &&
        effectiveBorderRadius !== '0px' &&
        effectiveBorderRadius !== 0 &&
        !allowOverflowOutsideWrapper
          ? 'hidden'
          : undefined),
    };

    const moduleResponsiveCSS = responsiveDesignService.generateResponsiveCSS(
      `.responsive-mod-${moduleId}`,
      mergedDesignForCSS
    );
    const isAnimating = this._animatingModules.has(moduleId);

    // Get animation properties from module design
    const introAnimation =
      moduleWithDesign.intro_animation || moduleWithDesign.design?.intro_animation || 'none';
    const outroAnimation =
      moduleWithDesign.outro_animation || moduleWithDesign.design?.outro_animation || 'none';
    const animationDuration =
      moduleWithDesign.animation_duration || moduleWithDesign.design?.animation_duration || '2s';
    const animationDelay =
      moduleWithDesign.animation_delay || moduleWithDesign.design?.animation_delay || '0s';
    const animationTiming =
      moduleWithDesign.animation_timing || moduleWithDesign.design?.animation_timing || 'ease';

    // Check for state-based animation configuration
    const stateAnimationType =
      moduleWithDesign.animation_type || moduleWithDesign.design?.animation_type;
    const stateAnimationEntity =
      moduleWithDesign.animation_entity || moduleWithDesign.design?.animation_entity;
    const stateAnimationTriggerType =
      moduleWithDesign.animation_trigger_type ||
      moduleWithDesign.design?.animation_trigger_type ||
      'state';
    const stateAnimationAttribute =
      moduleWithDesign.animation_attribute || moduleWithDesign.design?.animation_attribute;
    const stateAnimationState =
      moduleWithDesign.animation_state || moduleWithDesign.design?.animation_state;

    // Evaluate state-based animation condition
    let shouldTriggerStateAnimation = false;
    if (stateAnimationType && stateAnimationType !== 'none') {
      if (!stateAnimationEntity) {
        shouldTriggerStateAnimation = true;
      } else if (stateAnimationState && ctx.hass) {
        const entity = ctx.hass.states[stateAnimationEntity];
        if (entity) {
          if (stateAnimationTriggerType === 'attribute' && stateAnimationAttribute) {
            const attributeValue = entity.attributes[stateAnimationAttribute];
            shouldTriggerStateAnimation = String(attributeValue) === stateAnimationState;
          } else {
            shouldTriggerStateAnimation = entity.state === stateAnimationState;
          }
        }
      }
    }

    // Determine animation state and class BEFORE updating visibility state
    let animationClass = '';
    let willStartAnimation = false;

    // Handle state-based animations first (priority over intro/outro)
    if (shouldTriggerStateAnimation && stateAnimationType !== 'none') {
      animationClass = `animation-${stateAnimationType}`;
    }
    // Handle visibility changes with animations (only if no state animation active)
    else if (previouslyVisible !== undefined && previouslyVisible !== isVisible) {
      if (isVisible && introAnimation !== 'none') {
        if (!isAnimating) {
          animationClass = `animation-${introAnimation}`;
          willStartAnimation = true;
          this._animatingModules.add(moduleId);
          this._animationTimeout(
            () => {
              this._animatingModules.delete(moduleId);
              this.requestUpdate();
            },
            this._parseAnimationDuration(animationDuration) +
              this._parseAnimationDuration(animationDelay)
          );
        } else {
          animationClass = `animation-${introAnimation}`;
        }
      } else if (!isVisible && outroAnimation !== 'none') {
        if (!isAnimating) {
          animationClass = `animation-${outroAnimation}`;
          willStartAnimation = true;
          this._animatingModules.add(moduleId);
          this._animationTimeout(
            () => {
              this._animatingModules.delete(moduleId);
              this.requestUpdate();
            },
            this._parseAnimationDuration(animationDuration) +
              this._parseAnimationDuration(animationDelay)
          );
        } else {
          animationClass = `animation-${outroAnimation}`;
        }
      }
    }
    // Initial mount: if module is visible and intro_animation is configured, play it once
    else if (previouslyVisible === undefined && isVisible && introAnimation !== 'none') {
      animationClass = `animation-${introAnimation}`;
      willStartAnimation = true;
      this._animatingModules.add(moduleId);
      this._animationTimeout(
        () => {
          this._animatingModules.delete(moduleId);
          this.requestUpdate();
        },
        this._parseAnimationDuration(animationDuration) +
          this._parseAnimationDuration(animationDelay)
      );
    } else if (isAnimating) {
      if (isVisible && introAnimation !== 'none') {
        animationClass = `animation-${introAnimation}`;
      } else if (!isVisible && outroAnimation !== 'none') {
        animationClass = `animation-${outroAnimation}`;
      }
    }

    // Update visibility state AFTER determining animation
    this._moduleVisibilityState.set(moduleId, isVisible);

    // Don't render if not visible and not animating out
    if (!isVisible && !isAnimating && !willStartAnimation) {
      // Popup/drawer modules render into a document.body portal; tear it down here
      // since renderPreview is skipped for hidden modules and can't clean up after itself.
      // If the module's chunk was never loaded it cannot have opened a portal.
      if (module.id) {
        getModuleRegistry().getModule(module.type)?.closePortalsForModule?.(module.id);
      }
      return html``;
    }

    // Use centralized preview service for consistent rendering
    if (!ctx.hass || !this.config) {
      return html``;
    }

    // Use hoisted render context (computed once per render in render())
    const isHaPreview = ctx.isHaPreview;
    const isDashboardEditMode = !ctx.isHaPreview && ctx.isDashboardEditMode;

    const moduleContent = ucModulePreviewService.renderModuleContent(
      module,
      ctx.hass,
      this.config,
      {
        animationClass,
        animationDuration,
        animationDelay,
        animationTiming,
        introAnimation,
        outroAnimation,
        shouldTriggerStateAnimation,
        isHaPreview, // Pass the detection result
        isDashboardEditMode, // Pass dashboard edit mode detection
        onModuleEnsureRequested: () => this.requestUpdate(),
      }
    );

    // Extract CSS variable prefix for Shadow DOM styling
    const cssVarPrefix = (module as any).design?.css_variable_prefix;

    // Generate CSS variables for Shadow DOM styling
    const cssVarStyles = cssVarPrefix
      ? this._styleObjectToCss(generateCSSVariables(cssVarPrefix, (module as any).design))
      : '';

    const normalizedBorderRadius = this._addPixelUnit(
      effectiveBorderRadius !== undefined ? String(effectiveBorderRadius) : undefined
    );
    const explicitOverflow =
      (module as any).design?.overflow !== undefined
        ? (module as any).design?.overflow
        : (module as any).overflow;
    const shouldClip =
      normalizedBorderRadius &&
      normalizedBorderRadius !== '0' &&
      normalizedBorderRadius !== '0px' &&
      (!explicitOverflow || explicitOverflow === 'visible') &&
      !allowOverflowOutsideWrapper;
    const overflowStyle =
      explicitOverflow && explicitOverflow !== 'visible'
        ? explicitOverflow
        : shouldClip
          ? 'hidden'
          : undefined;

    const moduleWrapStyleParts = [
      cssVarStyles,
      'border: none',
      normalizedBorderRadius ? `border-radius: ${normalizedBorderRadius}` : '',
      overflowStyle ? `overflow: ${overflowStyle}` : '',
    ].filter(Boolean);
    const moduleWrapStyles = moduleWrapStyleParts.join('; ');

    // If this is a pro module and user doesn't have access, show overlay
    if (shouldShowProOverlay) {
      return html`
        <div
          class="pro-module-locked"
          style=${moduleWrapStyles}
          @contextmenu=${(e: Event) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          @click=${(e: Event) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          ${moduleContent}
          <div
            class="pro-module-overlay"
            @contextmenu=${(e: Event) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            @click=${(e: Event) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <div class="pro-module-message">
              <ha-icon icon="mdi:lock"></ha-icon>
              <div class="pro-module-text">
                <strong>Pro Module</strong>
                <span>Please login to view this module</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // Include responsive CSS if any device-specific settings or hide rules exist
    const moduleResponsiveStyleTag =
      moduleHideOnDevicesCSS || moduleResponsiveCSS
        ? html`<style>
            ${moduleHideOnDevicesCSS}${moduleResponsiveCSS}
          </style>`
        : '';

    // While time-traveling, freeze interactions on everything except the Time
    // Machine scrubber itself — actions must not fire against historical state.
    const timeTravelFrozen = this._timeTravelActive && module.type !== 'time_machine';
    const finalWrapStyles = timeTravelFrozen
      ? `${moduleWrapStyles}${moduleWrapStyles ? '; ' : ''}pointer-events: none`
      : moduleWrapStyles;

    // Return module content without forcing DOM replacement
    return html`
      ${moduleResponsiveStyleTag}
      <div
        class="uc-module-wrap responsive-mod-${moduleId} ${timeTravelFrozen ? 'uc-tm-frozen' : ''}"
        style=${finalWrapStyles}
      >
        ${moduleContent}
      </div>
    `;
  }

  private _parseAnimationDuration(duration: string): number {
    const match = duration.match(/^(\d*\.?\d+)(s|ms)?$/);
    if (!match) return 300; // default 300ms

    const value = parseFloat(match[1]);
    const unit = match[2];

    // If no unit specified, treat as seconds (CSS default for animation properties)
    if (!unit) {
      return value * 1000; // convert to milliseconds
    }

    return unit === 's' ? value * 1000 : value;
  }

  /**
   * Collect all hover effect configurations from the current card config
   */
  private _collectHoverEffectConfigs(): HoverEffectConfig[] {
    const configs: HoverEffectConfig[] = [];

    if (!this.config) return configs;

    const currentBreakpoint = responsiveDesignService.getCurrentBreakpoint();

    // Collect from rows
    this.config.layout?.rows?.forEach(row => {
      const effectiveDesign = responsiveDesignService.getEffectiveDesign(
        row.design,
        currentBreakpoint
      );
      if (effectiveDesign.hover_effect) {
        configs.push(effectiveDesign.hover_effect);
      }

      // Collect from columns
      row.columns?.forEach(column => {
        const colEffectiveDesign = responsiveDesignService.getEffectiveDesign(
          column.design,
          currentBreakpoint
        );
        if (colEffectiveDesign.hover_effect) {
          configs.push(colEffectiveDesign.hover_effect);
        }

        // Collect from modules
        column.modules?.forEach(module => {
          const modEffectiveDesign = responsiveDesignService.getEffectiveDesign(
            (module as any).design,
            currentBreakpoint
          );
          if (modEffectiveDesign.hover_effect) {
            configs.push(modEffectiveDesign.hover_effect);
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

  /**
   * Helper method to evaluate state-based animation conditions
   */
  private _getStateBasedAnimationClass(design: any): string {
    if (!design) return '';

    const stateAnimationType = design.animation_type;
    const stateAnimationEntity = design.animation_entity;
    const stateAnimationTriggerType = design.animation_trigger_type || 'state';
    const stateAnimationAttribute = design.animation_attribute;
    const stateAnimationState = design.animation_state;

    // Check if animation is configured
    if (!stateAnimationType || stateAnimationType === 'none') {
      return '';
    }

    // If no entity is configured, play animation continuously
    if (!stateAnimationEntity) {
      return `animation-${stateAnimationType}`;
    }

    // If entity is configured, check the state/attribute condition
    const eff = this._effectiveHass();
    if (!stateAnimationState || !eff) {
      return '';
    }

    const entity = eff.states[stateAnimationEntity];
    if (!entity) return '';

    let shouldTriggerStateAnimation = false;

    if (stateAnimationTriggerType === 'attribute' && stateAnimationAttribute) {
      // Check attribute value
      const attributeValue = entity.attributes[stateAnimationAttribute];
      shouldTriggerStateAnimation = String(attributeValue) === stateAnimationState;
    } else {
      // Check entity state
      shouldTriggerStateAnimation = entity.state === stateAnimationState;
    }

    return shouldTriggerStateAnimation ? `animation-${stateAnimationType}` : '';
  }

  /**
   * Counts total modules in a config (useful for logging)
   */
  private _countTotalModules(config: UltraCardConfig): number {
    if (!config.layout || !config.layout.rows) {
      return 0;
    }

    return config.layout.rows.reduce((total, row) => {
      return (
        total +
        row.columns.reduce((rowTotal, column) => {
          return rowTotal + column.modules.length;
        }, 0)
      );
    }, 0);
  }

  /**
   * Layout ID to CSS grid-template-columns mapping
   */
  private static readonly LAYOUT_CSS_MAP: Record<string, string> = {
    // 1 Column
    '1-col': '1fr',

    // 2 Columns
    '1-2-1-2': '1fr 1fr',
    '1-3-2-3': '1fr 2fr',
    '2-3-1-3': '2fr 1fr',
    '2-5-3-5': '2fr 3fr',
    '3-5-2-5': '3fr 2fr',

    // 3 Columns
    '1-3-1-3-1-3': '1fr 1fr 1fr',
    '1-4-1-2-1-4': '1fr 2fr 1fr',
    '1-5-3-5-1-5': '1fr 3fr 1fr',
    '1-6-2-3-1-6': '1fr 4fr 1fr',

    // 4 Columns
    '1-4-1-4-1-4-1-4': '1fr 1fr 1fr 1fr',
    '1-5-1-5-1-5-1-5': '1fr 1fr 1fr 1fr',
    '1-6-1-6-1-6-1-6': '1fr 1fr 1fr 1fr',
    '1-8-1-4-1-4-1-8': '1fr 2fr 2fr 1fr',

    // 5 Columns
    '1-5-1-5-1-5-1-5-1-5': '1fr 1fr 1fr 1fr 1fr',
    '1-6-1-6-1-3-1-6-1-6': '1fr 1fr 2fr 1fr 1fr',
    '1-8-1-4-1-4-1-4-1-8': '1fr 2fr 2fr 2fr 1fr',

    // 6 Columns
    '1-6-1-6-1-6-1-6-1-6-1-6': '1fr 1fr 1fr 1fr 1fr 1fr',

    // Legacy support
    '50-50': '1fr 1fr',
    '30-70': '3fr 7fr',
    '70-30': '7fr 3fr',
    '40-60': '4fr 6fr',
    '60-40': '6fr 4fr',
    '33-33-33': '1fr 1fr 1fr',
    '25-50-25': '1fr 2fr 1fr',
    '20-60-20': '1fr 3fr 1fr',
    '25-25-25-25': '1fr 1fr 1fr 1fr',
  };

  /**
   * Convert column layout ID to CSS grid template columns
   */
  private _getGridTemplateColumns(
    layout: string,
    columnCount: number,
    customSizing?: string
  ): string {
    // Handle custom layout - return the custom CSS value directly
    if (layout === 'custom' && customSizing) {
      return customSizing;
    }

    // Return the specific layout if it exists, otherwise fall back to equal columns
    return UltraCard.LAYOUT_CSS_MAP[layout] || `repeat(${columnCount}, 1fr)`;
  }

  /**
   * Generate responsive CSS media queries for column layouts
   * Returns CSS that overrides grid-template-columns at different breakpoints
   */
  private _generateResponsiveColumnLayoutCSS(row: CardRow, selector: string): string {
    const responsiveLayouts = row.responsive_column_layouts;
    if (!responsiveLayouts) return '';

    const cssRules: string[] = [];
    const columnCount = row.columns.length;

    // Import DEVICE_BREAKPOINTS from types
    const breakpoints = {
      laptop: { minWidth: 1025, maxWidth: 1380 },
      tablet: { minWidth: 601, maxWidth: 1024 },
      mobile: { maxWidth: 600 },
    };

    // Laptop (1025px - 1380px)
    if (responsiveLayouts.laptop) {
      const laptopLayout = responsiveLayouts.laptop.layout;
      const laptopCustom = responsiveLayouts.laptop.custom_sizing;
      const gridCols = this._getGridTemplateColumns(laptopLayout, columnCount, laptopCustom);
      cssRules.push(`
        @media (min-width: ${breakpoints.laptop.minWidth}px) and (max-width: ${breakpoints.laptop.maxWidth}px) {
          ${selector} { grid-template-columns: ${gridCols} !important; }
        }
      `);
    }

    // Tablet (601px - 1024px)
    if (responsiveLayouts.tablet) {
      const tabletLayout = responsiveLayouts.tablet.layout;
      const tabletCustom = responsiveLayouts.tablet.custom_sizing;
      const gridCols = this._getGridTemplateColumns(tabletLayout, columnCount, tabletCustom);
      cssRules.push(`
        @media (min-width: ${breakpoints.tablet.minWidth}px) and (max-width: ${breakpoints.tablet.maxWidth}px) {
          ${selector} { grid-template-columns: ${gridCols} !important; }
        }
      `);
    }

    // Mobile (≤600px)
    if (responsiveLayouts.mobile) {
      const mobileLayout = responsiveLayouts.mobile.layout;
      const mobileCustom = responsiveLayouts.mobile.custom_sizing;
      const gridCols = this._getGridTemplateColumns(mobileLayout, columnCount, mobileCustom);
      cssRules.push(`
        @media (max-width: ${breakpoints.mobile.maxWidth}px) {
          ${selector} { grid-template-columns: ${gridCols} !important; }
        }
      `);
    }

    return cssRules.join('\n');
  }

  /**
   * Helper method to ensure border radius values have proper units
   */
  private _addPixelUnit(value: string | undefined): string | undefined {
    if (!value) return value;

    // If value is just a number or contains only numbers, add px
    if (/^\d+$/.test(value)) {
      return `${value}px`;
    }

    // If value is a multi-value (like "5 10 15 20"), add px to each number
    if (/^[\d\s]+$/.test(value)) {
      return value
        .split(' ')
        .map(v => (v.trim() ? `${v}px` : v))
        .join(' ');
    }

    // Otherwise return as-is (already has units like px, em, %, etc.)
    return value;
  }

  /**
   * Generate CSS styles for a row based on design properties
   */
  private _generateRowStyles(row: CardRow, breakpoint: DeviceBreakpoint): string {
    // Get effective design for current breakpoint (use precomputed breakpoint from render context)
    const design = responsiveDesignService.getEffectiveDesign(row.design, breakpoint);

    // Map column alignment values to CSS align-items values
    const getAlignItems = (alignment?: string): string | undefined => {
      switch (alignment) {
        case 'top':
          return 'start';
        case 'bottom':
          return 'end';
        case 'middle':
          return 'center';
        default:
          return undefined; // No default alignment to allow Global Design tab control
      }
    };

    // Map content alignment values to CSS justify-items values
    const getJustifyItems = (alignment?: string): string | undefined => {
      switch (alignment) {
        case 'start':
          return 'start';
        case 'end':
          return 'end';
        case 'center':
          return 'center';
        case 'stretch':
          return 'stretch';
        default:
          return undefined; // No default alignment to allow Global Design tab control
      }
    };

    const alignItemsValue = getAlignItems((row as any).column_alignment);
    const justifyItemsValue = getJustifyItems((row as any).content_alignment);

    const baseStyles: Record<string, string> = {
      display: 'grid',
      gridTemplateColumns: this._getGridTemplateColumns(
        row.column_layout || '1-col',
        row.columns.length,
        row.custom_column_sizing
      ),
      gap: `${row.gap ?? 16}px`,
      // Standard 8px top/bottom padding for proper web design spacing
      padding: '8px 0',
    };

    // Only add alignment properties if they are explicitly set (not undefined)
    if (alignItemsValue !== undefined) {
      baseStyles.alignItems = alignItemsValue;
    }
    if (justifyItemsValue !== undefined) {
      baseStyles.justifyItems = justifyItemsValue;
    }

    // Check if background filter is applied - if so, use CSS variables for ::before pseudo-element
    const hasBackgroundFilter = design.background_filter && design.background_filter !== 'none';

    const designStyles: Record<string, string | undefined> = {
      // Padding
      padding:
        design.padding_top || design.padding_bottom || design.padding_left || design.padding_right
          ? `${design.padding_top || '0'} ${design.padding_right || '0'} ${design.padding_bottom || '0'} ${design.padding_left || '0'}`
          : row.padding
            ? `${row.padding}px`
            : undefined,
      // Margin (override default marginBottom if design margin is set)
      // If full_width is false and no explicit margins are set, center the row with auto margins
      margin:
        row.full_width === false &&
        !design.margin_top &&
        !design.margin_bottom &&
        !design.margin_left &&
        !design.margin_right &&
        !row.margin
          ? '0 auto' // Center horizontally when not full width
          : design.margin_top || design.margin_bottom || design.margin_left || design.margin_right
            ? `${design.margin_top || '0'} ${design.margin_right || '0'} ${design.margin_bottom || '0'} ${design.margin_left || '0'}`
            : row.margin
              ? `${row.margin}px`
              : undefined,
      // Border
      border:
        design.border_style && design.border_style !== 'none'
          ? `${design.border_width || '1px'} ${design.border_style} ${design.border_color || 'var(--divider-color)'}`
          : 'none',
      borderRadius:
        this._addPixelUnit(design.border_radius) ||
        (row.border_radius ? `${row.border_radius}px` : '0'),
      // Position - force relative when filter is present to create positioning context
      position: hasBackgroundFilter ? 'relative' : design.position || 'inherit',
      top: design.top || 'auto',
      bottom: design.bottom || 'auto',
      left: design.left || 'auto',
      right: design.right || 'auto',
      zIndex: design.z_index || 'auto',
      // Size - respect row width settings only if user explicitly controls it
      // If design.width is set, use it. Otherwise, only set width if full_width is false (user control)
      width:
        design.width ||
        (row.full_width === false && row.width_percent !== undefined
          ? `${row.width_percent}%`
          : undefined),
      height: design.height || 'auto',
      maxWidth: design.max_width || 'none',
      maxHeight: design.max_height || 'none',
      minWidth: design.min_width || 'none',
      minHeight: design.min_height || 'auto',
      // Effects
      overflow: design.overflow || 'visible',
      clipPath: design.clip_path || 'none',
      backdropFilter: design.backdrop_filter || 'none',
      // NO direct filter - moved to ::before pseudo-element via CSS variables
      // Shadow
      boxShadow:
        design.box_shadow_h && design.box_shadow_v
          ? `${design.box_shadow_h || '0'} ${design.box_shadow_v || '0'} ${design.box_shadow_blur || '0'} ${design.box_shadow_spread || '0'} ${design.box_shadow_color || 'rgba(0,0,0,0.1)'}`
          : 'none',
      boxSizing: 'border-box',
      // 3D Transform (perspective + rotateX/Y/Z) — empty when no properties set
      ...build3dTransformStyles(design),
    };

    if (hasBackgroundFilter) {
      // Add CSS variables for background filter support (used by ::before pseudo-element)
      designStyles['--bg-image'] = this._resolveBackgroundImageCSS(design);
      designStyles['--bg-size'] =
        design.background_size || (design.background_image ? 'cover' : 'auto');
      designStyles['--bg-position'] =
        design.background_position || (design.background_image ? 'center' : 'center');
      designStyles['--bg-repeat'] =
        design.background_repeat || (design.background_image ? 'no-repeat' : 'repeat');
      designStyles['--bg-filter'] = design.background_filter;
      // Set actual background color on main element (not on ::before)
      designStyles.background = design.background_color || row.background_color || 'transparent';
      designStyles.backgroundColor =
        design.background_color || row.background_color || 'transparent';
    } else {
      const { styles: backgroundStyles } = computeBackgroundStyles({
        color: design.background_color ?? row.background_color,
        fallback: row.background_color || 'transparent',
        image: this._resolveBackgroundImageCSS(design),
        imageSize: design.background_size || (design.background_image ? 'cover' : undefined),
        imagePosition:
          design.background_position || (design.background_image ? 'center' : undefined),
        imageRepeat:
          design.background_repeat || (design.background_image ? 'no-repeat' : undefined),
      });
      Object.assign(designStyles, backgroundStyles);
    }

    // Apply CSS variables if prefix is provided (allows Shadow DOM override)
    if (design.css_variable_prefix) {
      const cssVars = generateCSSVariables(design.css_variable_prefix, design);
      Object.assign(designStyles, cssVars);
    }

    // Filter out undefined values and combine styles
    const allStyles = { ...baseStyles, ...designStyles };
    const filteredStyles = Object.fromEntries(
      Object.entries(allStyles).filter((entry): entry is [string, string] => entry[1] !== undefined)
    );

    return this._styleObjectToCss(filteredStyles);
  }

  /**
   * Generate CSS styles for a column based on design properties
   */
  private _generateColumnStyles(column: CardColumn, breakpoint: DeviceBreakpoint): string {
    // Get effective design for current breakpoint (use precomputed breakpoint from render context)
    const design = responsiveDesignService.getEffectiveDesign(column.design, breakpoint);

    // When using space-between, space-around, or justify, switch to horizontal layout
    const useHorizontalLayout =
      column.horizontal_alignment === 'space-between' ||
      column.horizontal_alignment === 'space-around' ||
      column.horizontal_alignment === 'justify';

    const baseStyles: Record<string, string> = {
      display: 'flex',
      flexDirection: useHorizontalLayout ? 'row' : 'column',
    };

    // Gap between child modules — explicit user override via the column's Design tab → Gap field.
    if (design.gap) {
      baseStyles.gap = design.gap;
    }

    // Apply column alignment only if explicitly set
    if (column.horizontal_alignment) {
      if (useHorizontalLayout) {
        // For horizontal layout (space-between, space-around, justify)
        baseStyles.justifyContent =
          column.horizontal_alignment === 'space-between'
            ? 'space-between'
            : column.horizontal_alignment === 'space-around'
              ? 'space-around'
              : column.horizontal_alignment === 'justify'
                ? 'space-between' // justify behaves like space-between for horizontal
                : 'center';
      } else {
        // For vertical layout (left, center, right, stretch)
        baseStyles.alignItems =
          column.horizontal_alignment === 'left'
            ? 'flex-start'
            : column.horizontal_alignment === 'right'
              ? 'flex-end'
              : column.horizontal_alignment === 'stretch'
                ? 'stretch'
                : 'center';
      }
    }

    if (column.vertical_alignment) {
      if (useHorizontalLayout) {
        // In horizontal mode, vertical alignment becomes alignItems (cross-axis)
        baseStyles.alignItems =
          column.vertical_alignment === 'top'
            ? 'flex-start'
            : column.vertical_alignment === 'bottom'
              ? 'flex-end'
              : column.vertical_alignment === 'stretch'
                ? 'stretch'
                : 'center';
      } else {
        // In vertical mode, vertical alignment is justifyContent (main axis)
        baseStyles.justifyContent =
          column.vertical_alignment === 'top'
            ? 'flex-start'
            : column.vertical_alignment === 'bottom'
              ? 'flex-end'
              : column.vertical_alignment === 'stretch'
                ? 'stretch'
                : 'center';
      }
    }

    // Check if background filter is applied - if so, use CSS variables for ::before pseudo-element
    const hasBackgroundFilter = design.background_filter && design.background_filter !== 'none';

    const designStyles: Record<string, string | undefined> = {
      // Padding
      padding:
        design.padding_top || design.padding_bottom || design.padding_left || design.padding_right
          ? `${design.padding_top || '0'} ${design.padding_right || '0'} ${design.padding_bottom || '0'} ${design.padding_left || '0'}`
          : column.padding
            ? `${column.padding}px`
            : undefined,
      // Margin
      margin:
        design.margin_top || design.margin_bottom || design.margin_left || design.margin_right
          ? `${design.margin_top || '0'} ${design.margin_right || '0'} ${design.margin_bottom || '0'} ${design.margin_left || '0'}`
          : column.margin
            ? `${column.margin}px`
            : undefined,
      // Border
      border:
        design.border_style && design.border_style !== 'none'
          ? `${design.border_width || '1px'} ${design.border_style} ${design.border_color || 'var(--divider-color)'}`
          : 'none',
      borderRadius:
        this._addPixelUnit(design.border_radius) ||
        (column.border_radius ? `${column.border_radius}px` : '0'),
      // Position - force relative when filter is present to create positioning context
      position: hasBackgroundFilter ? 'relative' : design.position || 'inherit',
      top: design.top || 'auto',
      bottom: design.bottom || 'auto',
      left: design.left || 'auto',
      right: design.right || 'auto',
      zIndex: design.z_index || 'auto',
      // Size - only set width if user explicitly controls it, otherwise let grid handle sizing
      width: design.width || undefined,
      height: design.height || 'auto',
      maxWidth: design.max_width || 'none',
      maxHeight: design.max_height || 'none',
      minWidth: design.min_width || 'none',
      minHeight: design.min_height || 'auto',
      // Effects
      overflow: design.overflow || 'visible',
      clipPath: design.clip_path || 'none',
      backdropFilter: design.backdrop_filter || 'none',
      // NO direct filter - moved to ::before pseudo-element via CSS variables
      // Shadow
      boxShadow:
        design.box_shadow_h && design.box_shadow_v
          ? `${design.box_shadow_h || '0'} ${design.box_shadow_v || '0'} ${design.box_shadow_blur || '0'} ${design.box_shadow_spread || '0'} ${design.box_shadow_color || 'rgba(0,0,0,0.1)'}`
          : 'none',
      boxSizing: 'border-box',
      // 3D Transform (perspective + rotateX/Y/Z) — empty when no properties set
      ...build3dTransformStyles(design),
    };

    if (hasBackgroundFilter) {
      // Add CSS variables for background filter support (used by ::before pseudo-element)
      designStyles['--bg-image'] = this._resolveBackgroundImageCSS(design);
      designStyles['--bg-size'] =
        design.background_size || (design.background_image ? 'cover' : 'auto');
      designStyles['--bg-position'] =
        design.background_position || (design.background_image ? 'center' : 'center');
      designStyles['--bg-repeat'] =
        design.background_repeat || (design.background_image ? 'no-repeat' : 'repeat');
      designStyles['--bg-filter'] = design.background_filter;
      // Set actual background color on main element (not on ::before)
      designStyles.background = design.background_color || column.background_color || 'transparent';
      designStyles.backgroundColor =
        design.background_color || column.background_color || 'transparent';
    } else {
      const { styles: backgroundStyles } = computeBackgroundStyles({
        color: design.background_color ?? column.background_color,
        fallback: column.background_color || 'transparent',
        image: this._resolveBackgroundImageCSS(design),
        imageSize: design.background_size || (design.background_image ? 'cover' : undefined),
        imagePosition:
          design.background_position || (design.background_image ? 'center' : undefined),
        imageRepeat:
          design.background_repeat || (design.background_image ? 'no-repeat' : undefined),
      });
      Object.assign(designStyles, backgroundStyles);
    }

    // Apply CSS variables if prefix is provided (allows Shadow DOM override)
    if (design.css_variable_prefix) {
      const cssVars = generateCSSVariables(design.css_variable_prefix, design);
      Object.assign(designStyles, cssVars);
    }

    // Filter out undefined values and combine styles
    const allStyles = { ...baseStyles, ...designStyles };
    const filteredStyles = Object.fromEntries(
      Object.entries(allStyles).filter((entry): entry is [string, string] => entry[1] !== undefined)
    );

    return this._styleObjectToCss(filteredStyles);
  }

  /**
   * Build a CSS background-image value from design properties for rows/columns.
   * Mirrors module background image behavior (upload/url/entity/legacy path).
   */
  private _resolveBackgroundImageCSS(design: any): string {
    const hass = this.hass;
    const type = design?.background_image_type;
    const backgroundImage = design?.background_image;

    // If explicitly set to none, return none regardless of stored path
    if (type === 'none') {
      return 'none';
    }
    // Support legacy direct path when no explicit type is set
    if (!type && backgroundImage) {
      const resolved = hass ? getImageUrl(hass, backgroundImage) : backgroundImage;
      return `url("${resolved}")`;
    }

    if (type === 'upload' || type === 'url') {
      if (backgroundImage) {
        const resolved = hass ? getImageUrl(hass, backgroundImage) : backgroundImage;
        return `url("${resolved}")`;
      }
      return 'none';
    }

    if (type === 'entity') {
      const entityId = design?.background_image_entity;
      if (entityId && hass && hass.states[entityId]) {
        const stateObj: any = hass.states[entityId];
        let src = '';
        if (stateObj.attributes?.entity_picture) src = stateObj.attributes.entity_picture;
        else if (stateObj.attributes?.image) src = stateObj.attributes.image;
        else if (typeof stateObj.state === 'string') src = stateObj.state;
        if (src) {
          const resolved = getImageUrl(hass, src);
          return `url("${resolved}")`;
        }
      }
      return 'none';
    }

    return 'none';
  }

  /**
   * Convert style object to CSS string
   */
  private _styleObjectToCss(styles: Record<string, string>): string {
    return Object.entries(styles)
      .map(([key, value]) => {
        // Convert camelCase to kebab-case
        const kebabKey = key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
        return `${kebabKey}: ${value}`;
      })
      .join('; ');
  }

  /**
   * Check if a module is a pro module by checking its metadata tags
   */
  private _isProModule(module: CardModule): boolean {
    // Manifest lookup: correct even before the module's chunk has loaded.
    return isProModule(getModuleRegistry().getModuleMetadata(module.type));
  }

  /**
   * Dismiss the "Install Connector" banner and persist to localStorage
   */
  private _dismissConnectorBanner(): void {
    this._bannerDismissed = true;
    try {
      localStorage.setItem(UltraCard.CONNECTOR_BANNER_STORAGE_KEY, 'true');
    } catch {
      // ignore
    }
    this.requestUpdate();
  }

  /**
   * Render the dismissible connector install banner when integration is not present
   */
  private _renderConnectorBanner(): TemplateResult {
    if (
      !this.hass ||
      ucCloudAuthService.isIntegrationInstalled(this.hass) ||
      this._bannerDismissed
    ) {
      return html``;
    }
    return html`
      <div class="connector-banner" role="banner">
        <div class="connector-banner-content">
          <ha-icon icon="mdi:power-plug" class="connector-banner-pulse-icon"></ha-icon>
          <span class="connector-banner-text">
            Install
            <a href="${UltraCard.HACS_CONNECTOR_URL}" target="_blank" rel="noopener noreferrer"
              >Ultra Card Connect</a
            >
            to manage favorites, presets, colors and more.
          </span>
          <button
            class="connector-banner-dismiss"
            aria-label="Dismiss"
            @click=${this._dismissConnectorBanner}
          >
            <ha-icon icon="mdi:close"></ha-icon>
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Load cloud user from Ultra Card Connect (integration sensor only).
   */
  private _loadCloudUser(): void {
    if (!this.hass) return;

    // Check if integration sensor exists and is disconnected
    const sensorEntityId = 'sensor.ultra_card_pro_cloud_authentication_status';
    const sensorState = this.hass?.states?.[sensorEntityId];

    // If sensor exists and is explicitly disconnected, clear local auth state.
    // Only log out once: logout() notifies every card, and this runs on every hass tick.
    if (sensorState && (sensorState.state === 'disconnected' || sensorState.state === 'error')) {
      if (ucCloudAuthService.getCurrentUser()) {
        void ucCloudAuthService.logout();
      }
      this._cloudUser = null;
      return;
    }

    const integrationUser = ucCloudAuthService.checkIntegrationAuth(this.hass);
    if (integrationUser) {
      this._cloudUser = integrationUser;
      ucCloudAuthService.setIntegrationUser(integrationUser, this.hass);
      return;
    }

    this._cloudUser = null;
  }

  /**
   * Check if the current user has pro access
   * ONLY checks integration auth (no card-based auth)
   */
  private _hasProAccess(): boolean {
    // Check for integration auth only (cross-device, server-side)
    const integrationUser = ucCloudAuthService.checkIntegrationAuth(this.hass);
    return (
      integrationUser?.subscription?.tier === 'pro' &&
      integrationUser?.subscription?.status === 'active'
    );
  }

  /** Overlay modules with "colour by state" values must re-register as states change. */
  private _overlayModulesHaveStateColors(): boolean {
    const cache = this._getConfigCache();
    return [
      cache.dynamicWeatherModules,
      cache.livingCanvasModules,
      cache.backgroundModules,
      cache.navigationModules,
    ].some(list => list.some(({ module }) => hasStateColors(module)));
  }

  /**
   * Register all video background modules with the video background service
   */
  private _registerVideoBgModules(): void {
    if (!this.config || !this.hass || !this._instanceId) return;
    if (this._getConfigCache().videoBgModules.length === 0) return;
    // Loaded on demand: most dashboards have no such module.
    void lazyVideoBgService
      .load()
      .then(svc => {
        if (!this.isConnected || !this.config || !this.hass || !this._instanceId) return;
        for (const { id, module } of this._getConfigCache().videoBgModules) {
          svc.registerModule(this._instanceId, id, resolveStateColorsInConfig(module, this.hass) as any, this.hass, this.config, this as any);
        }
      })
      // createLazyService already reports chunk-load failures.
      .catch(() => undefined);
  }


  /**
   * Unregister all video background modules from the video background service
   */
  private _unregisterVideoBgModules(): void {
    if (!this.config || !this._instanceId) return;
    const svc = lazyVideoBgService.peek();
    if (!svc) return;
    for (const { id } of this._getConfigCache().videoBgModules) {
      svc.unregisterModule(this._instanceId, id);
    }
  }


  /**
   * Register all dynamic weather modules with the dynamic weather service
   */
  private _registerDynamicWeatherModules(): void {
    if (!this.config || !this.hass || !this._instanceId) return;
    if (this._getConfigCache().dynamicWeatherModules.length === 0) return;
    // The service (and three.js) live in their own chunk. The token drops a
    // registration that resolves after a newer register/unregister ran.
    const token = ++this._weatherRegistrationToken;
    void lazyDynamicWeatherService
      .load()
      .then(svc => {
        if (token !== this._weatherRegistrationToken) return;
        if (!this.isConnected || !this.config || !this.hass || !this._instanceId) return;
        for (const { id, module } of this._getConfigCache().dynamicWeatherModules) {
          svc.registerModule(
            this._instanceId,
            id,
            resolveStateColorsInConfig(module, this.hass) as any,
            this.hass,
            this.config,
            this as any,
            this._isEditorPreviewCard
          );
        }
      })
      .catch(err => console.warn('Ultra Card: dynamic weather service failed to load', err));
  }

  /**
   * Unregister all dynamic weather modules from the dynamic weather service
   */
  private _unregisterDynamicWeatherModules(): void {
    this._weatherRegistrationToken++;
    if (!this.config || !this._instanceId) return;
    const svc = lazyDynamicWeatherService.peek();
    if (!svc) return; // never loaded: nothing was registered
    for (const { id } of this._getConfigCache().dynamicWeatherModules) {
      svc.unregisterModule(this._instanceId, id, this._isEditorPreviewCard);
    }
  }

  /**
   * Register all Living Canvas modules with the view-wide canvas service
   */
  private _registerLivingCanvasModules(): void {
    if (!this.config || !this.hass || !this._instanceId) return;
    if (this._getConfigCache().livingCanvasModules.length === 0) return;
    const token = ++this._livingCanvasRegistrationToken;
    void lazyLivingCanvasService
      .load()
      .then(svc => {
        if (token !== this._livingCanvasRegistrationToken) return;
        if (!this.isConnected || !this.config || !this.hass || !this._instanceId) return;
        for (const { id, module } of this._getConfigCache().livingCanvasModules) {
          svc.registerModule(
            this._instanceId,
            id,
            resolveStateColorsInConfig(module, this.hass) as any,
            this.hass,
            this.config,
            this as any,
            this._isEditorPreviewCard
          );
        }
      })
      .catch(err => console.warn('Ultra Card: living canvas service failed to load', err));
  }

  private _unregisterLivingCanvasModules(): void {
    this._livingCanvasRegistrationToken++;
    if (!this.config || !this._instanceId) return;
    const svc = lazyLivingCanvasService.peek();
    if (!svc) return;
    for (const { id } of this._getConfigCache().livingCanvasModules) {
      svc.unregisterModule(this._instanceId, id, this._isEditorPreviewCard);
    }
  }

  /**
   * Register all background modules with the background service
   */
  private _registerBackgroundModules(): void {
    if (!this.config || !this.hass || !this._instanceId) return;
    if (this._getConfigCache().backgroundModules.length === 0) return;
    // Loaded on demand: most dashboards have no such module.
    void lazyBackgroundService
      .load()
      .then(svc => {
        if (!this.isConnected || !this.config || !this.hass || !this._instanceId) return;
        for (const { id, module } of this._getConfigCache().backgroundModules) {
          svc.registerModule(this._instanceId, id, resolveStateColorsInConfig(module, this.hass) as any, this.hass, this.config, this as any);
        }
      })
      // createLazyService already reports chunk-load failures.
      .catch(() => undefined);
  }


  /**
   * Unregister all background modules from the background service
   */
  private _unregisterBackgroundModules(): void {
    if (!this.config || !this._instanceId) return;
    const svc = lazyBackgroundService.peek();
    if (!svc) return;
    for (const { id } of this._getConfigCache().backgroundModules) {
      svc.unregisterModule(this._instanceId, id);
    }
  }


  /**
   * Register all navigation modules with the navigation service
   */
  private _registerNavigationModules(): void {
    if (!this.config || !this.hass || !this._instanceId) return;
    if (this._getConfigCache().navigationModules.length === 0) return;
    const token = ++this._navigationRegistrationToken;
    void lazyNavigationService
      .load()
      .then(svc => {
        if (token !== this._navigationRegistrationToken) return;
        // No isConnected guard: 'all_views' navigation intentionally outlives the
        // card element (a non-forced unregister keeps it), same as before laziness.
        if (!this.config || !this.hass || !this._instanceId) return;
        for (const { id, module } of this._getConfigCache().navigationModules) {
          // Pass the module as configured: the service resolves colours by entity
          // state on every redraw, so they keep up after this card leaves the screen.
          svc.registerModule(this._instanceId, id, module as any, this.hass, this.config, this as any);
          // Remember this dashboard so the navbar comes back after a reload on another view.
          if (!this._isEditorPreviewCard && !this._isCardPickerPreview) {
            rememberNavigationDashboard((module as { nav_scope?: 'current_view' | 'current_dashboard' | 'all_views' }).nav_scope);
          }
        }
      })
      .catch(err => console.warn('Ultra Card: navigation service failed to load', err));
  }

  /**
   * Unregister all navigation modules from the navigation service
   * @param force If true, unregister all modules regardless of scope. If false, only unregister 'current_view' scope modules.
   */
  private _unregisterNavigationModules(force: boolean = false): void {
    if (force) this._navigationRegistrationToken++;
    if (!this.config || !this._instanceId) return;
    const svc = lazyNavigationService.peek();
    if (!svc) return; // never loaded: nothing was registered
    for (const { id, module } of this._getConfigCache().navigationModules) {
      const navModule = module as any;
      const scope = navModule.nav_scope || 'all_views';
      if (force || scope === 'current_view') {
        svc.unregisterModule(this._instanceId, id);
      }
    }
  }

  /**
   * Inject a <style> block containing the combined styles from every registered
   * module into the card's shadow-root. This is required for features such as
   * the icon animation classes (e.g. `.icon-animation-pulse`) defined within
   * individual modules to take effect when the card is rendered in Lovelace.
   */
  private _scheduleModuleStylesRefresh(): void {
    if (this._moduleStylesRefreshTimer != null) {
      clearTimeout(this._moduleStylesRefreshTimer);
    }
    this._moduleStylesRefreshTimer = window.setTimeout(() => {
      this._moduleStylesRefreshTimer = null;
      this._injectModuleStyles();
    }, UltraCard.MODULE_STYLES_REFRESH_DEBOUNCE_MS);
  }

  /**
   * Resolve the Ultra Card theme for this card and reflect it on the host:
   * `--uc-*` tokens (+ optional palette) as inline custom properties, and the
   * theme's scoped CSS as a <style> in the shadow root. Cheap when unchanged.
   */
  private _applyUcTheme(): void {
    const theme = ucThemeService.resolveTheme(this.config);
    ucThemeService.applyThemeToHost(this, theme, theme ? ucThemeService.cardSeed(this) : undefined);
    // Preview cards in the editor are not in a view; the service finds no
    // hui-root above them and leaves the page alone.
    ucThemePageService.claim(this, ucThemeService.pageBackgroundFor(theme));
    ucSectionsLayoutService.touch(this);

    const cssKey = theme ? `${theme.id}@${theme.version}${theme.mode ? `:${theme.mode}` : ''}` : '';
    if (
      cssKey === this._ucThemeCssKey &&
      (!cssKey || this._themeSheet || this._ucThemeStyleElement?.isConnected)
    ) {
      return;
    }
    this._ucThemeCssKey = cssKey;
    if (!cssKey) {
      this._ucThemeStyleElement?.remove();
      this._ucThemeStyleElement = null;
      if (this._themeSheet) {
        this._themeSheet = null;
        this._syncAdoptedSheets();
      }
      return;
    }
    // Shadow root exists once Lit has rendered; on the first pass it may not,
    // so retry from updated() via the dirty flag.
    if (!this.shadowRoot) {
      this._ucThemeCssKey = '';
      this._ucThemeDirty = true;
      return;
    }
    const themeCss = theme!.css ? `${UC_THEME_BASE_CSS}\n${theme!.css}` : UC_THEME_BASE_CSS;
    if (supportsAdoptedStyleSheets) {
      this._themeSheet = getSharedStyleSheet(`uc-theme:${cssKey}`, themeCss);
      this._syncAdoptedSheets();
      return;
    }
    if (!this._ucThemeStyleElement || !this._ucThemeStyleElement.isConnected) {
      const el = document.createElement('style');
      el.setAttribute('data-uc-theme-css', '');
      this.shadowRoot.appendChild(el);
      this._ucThemeStyleElement = el;
    }
    this._ucThemeStyleElement.textContent = themeCss;
  }

  /**
   * One row, one column, one module: the module is the whole card. Themes use
   * this (`.uc-solo`) to drop the module's own panel so a themed card does not
   * show a box inside a box.
   */
  private _isSoloModuleCard(): boolean {
    const rows = this.config?.layout?.rows;
    if (!rows || rows.length !== 1) return false;
    const cols = rows[0].columns;
    if (!cols || cols.length !== 1) return false;
    return (cols[0].modules?.length ?? 0) === 1;
  }

  /**
   * Shared light + glass tint for themes that react to light (Liquid Glass).
   * The light is one per page (uc-light-source-service writes it on <html>);
   * the settings are global (Hub > Themes > Light & glass).
   */
  private _applyUcLight(): void {
    const theme = this.config ? ucThemeService.resolveTheme(this.config) : null;
    const themeLight = theme?.tokens.light;
    const themeLightOnly = theme?.tokens.light_only;
    if (!themeLight && themeLightOnly && this.isConnected) {
      // A metal theme: the shared light (Fixed or Sun), no glass or tint.
      const l = ucThemeService.getGlobalLight();
      const pro = this._hasProAccess();
      const settings = {
        source: l.source === 'sun' ? 'sun' : 'fixed',
        angle: typeof l.angle === 'number' ? l.angle : (themeLightOnly.angle ?? 135),
        sunEntity: l.sun_entity || undefined,
        weatherEntity: l.weather_entity || undefined,
        quality: 'auto',
        glass: false,
      } as const;
      ucLightSourceService.setHass(this.hass);
      const key = `${JSON.stringify(settings)}|${pro}`;
      if (key !== this._ucLightKey) {
        this._ucLightKey = key;
        ucLightSourceService.register(this, settings, pro);
      }
      if (this._ucTintKey) {
        this.style.removeProperty('--uc-lg-tint');
        this.style.removeProperty('--uc-lg-wash');
        this._ucTintKey = '';
      }
      return;
    }
    if (!themeLight || !this.isConnected) {
      if (this._ucLightKey) {
        ucLightSourceService.unregister(this);
        this._ucLightKey = '';
      }
      if (this._ucTintKey) {
        this.style.removeProperty('--uc-lg-tint');
        this.style.removeProperty('--uc-lg-wash');
        this._ucTintKey = '';
      }
      return;
    }
    const l = ucThemeService.getGlobalLight();
    const pro = this._hasProAccess();
    const settings = {
      source: l.source ?? 'fixed',
      angle: typeof l.angle === 'number' ? l.angle : themeLight.angle,
      sunEntity: l.sun_entity || undefined,
      weatherEntity: l.weather_entity || undefined,
      quality: l.quality ?? 'auto',
      opacity: l.opacity,
      blur: l.blur,
      refraction: l.refraction,
      rim: l.rim,
    } as const;
    ucLightSourceService.setHass(this.hass);
    const key = `${JSON.stringify(settings)}|${pro}`;
    if (key !== this._ucLightKey) {
      this._ucLightKey = key;
      ucLightSourceService.register(this, settings, pro);
    }

    // The glass is clear unless asked: the entity's colour while it is on,
    // else the tint colour set by hand, else no tint at all.
    let tint = '';
    const frost = 'var(--uc-lg-matte-tint, rgba(var(--rgb-card-background-color, 255, 255, 255), 0.62))';
    if (l.tint_entity) {
      const st = this.hass?.states?.[l.tint_entity];
      const off = !st || ['off', 'unavailable', 'unknown', 'closed', 'idle', 'standby'].includes(st.state);
      const color = off ? null : entityOwnColor(st);
      if (color) {
        const pct = Math.max(0, Math.min(100, l.tint_strength ?? 35));
        tint = `color-mix(in srgb, ${color} ${pct}%, ${frost})`;
      }
    }
    if (!tint && l.tint_color) {
      const pct = Math.max(0, Math.min(100, l.tint_opacity ?? LG_TINT_OPACITY_DEFAULT));
      if (pct > 0) tint = `color-mix(in srgb, ${l.tint_color} ${pct}%, ${frost})`;
    }
    if (tint !== this._ucTintKey) {
      if (tint) {
        this.style.setProperty('--uc-lg-tint', tint);
        // The neutral wash would dilute the tint; the tint already frosts.
        this.style.setProperty('--uc-lg-wash', 'linear-gradient(transparent, transparent)');
      } else {
        this.style.removeProperty('--uc-lg-tint');
        this.style.removeProperty('--uc-lg-wash');
      }
      this._ucTintKey = tint;
    }
  }

  /** Module CSS first, theme CSS second, so the theme still wins as it did with <style>s. */
  private _syncAdoptedSheets(): void {
    if (!this.shadowRoot) return;
    const wanted = [this._moduleSheet, this._themeSheet].filter(
      (sheet): sheet is CSSStyleSheet => !!sheet
    );
    adoptLeadingStyleSheets(this.shadowRoot, wanted, this._adoptedSheets);
    this._adoptedSheets = wanted;
  }

  private _injectModuleStyles(): void {
    if (!this.shadowRoot) return;

    const moduleCss = getModuleRegistry().getAllModuleStyles();
    if (!moduleCss.trim()) return;

    if (supportsAdoptedStyleSheets) {
      // One parsed sheet for every card on the page instead of a copy per card.
      this._moduleSheet = getSharedStyleSheet('uc-modules', moduleCss);
      if (!this._adoptedSheets.includes(this._moduleSheet)) this._syncAdoptedSheets();
      return;
    }

    if (this._moduleStylesElement?.isConnected) {
      this._moduleStylesElement.textContent = moduleCss;
      return;
    }

    const styleEl = document.createElement('style');
    styleEl.textContent = moduleCss;
    this.shadowRoot.appendChild(styleEl);
    this._moduleStylesElement = styleEl;
  }

  static override get styles() {
    return css`
      :host {
        display: block;
        /* Ensure card adapts to container size in sections view */
        container-type: inline-size;
        width: 100%;
        min-width: 0;
        overflow-anchor: none; /* Prevent scroll anchoring on mobile when 3rd party cards update */
      }
      :host([uc-light]) {
        --uc-ink-shade: 35%;
        /* HA's light-blue primary is about 2.6:1 as text on white; text and icons
           drawn in the primary colour use this deeper shade in light mode. */
        --uc-primary-ink: color-mix(in srgb, var(--primary-color) 68%, #000);
      }

      /* Hide the entire card when it only contains invisible modules (navigation, video_bg, etc.) */
      :host([data-invisible]) {
        display: none !important;
        height: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        border: none !important;
        overflow: hidden !important;
      }

      .card-container {
        /* Match ha-card's own HA theme var set so the shell follows any theme
           (and the demo/test ha-card shim stays visually consistent). */
        background: var(--ha-card-background, var(--card-background-color, white));
        border-radius: var(--ha-card-border-radius, 12px);
        border: var(--ha-card-border-width, 1px)
          solid var(--ha-card-border-color, var(--divider-color, #e0e0e0));
        box-shadow: var(--ha-card-box-shadow, none);
        backdrop-filter: var(--ha-card-backdrop-filter, none);
        -webkit-backdrop-filter: var(--ha-card-backdrop-filter, none);
        padding: 16px;
        transition: all 0.3s ease;
        /* Responsive sizing for sections view */
        width: 100%;
        box-sizing: border-box;
        overflow-anchor: none; /* Prevent scroll anchoring on mobile when 3rd party cards update */
        /* Ultra Card theme tokens (set on :host by the theme engine; inherit when absent) */
        font-family: var(--uc-font-family, inherit);
        /* Text follows the card's theme, as HA's own ha-card does. Without this a
           theme that pins a dark card in HA's light mode (or the reverse) keeps the
           page's text colour: dark text on a dark card. */
        color: var(--primary-text-color);
      }

      /* Card picker showcase (see _renderPickerShowcase) */
      .uc-picker-showcase {
        position: relative;
        height: 150px;
        border-radius: var(--ha-card-border-radius, 12px);
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, #0d1b3d 0%, #14245c 30%, #4527a0 60%, #7b1fa2 85%, #2196f3 100%);
        background-size: 300% 300%;
        animation: uc-showcase-pan 18s ease-in-out infinite;
      }

      .uc-picker-showcase__glow {
        position: absolute;
        inset: -40%;
        background:
          radial-gradient(circle at 30% 30%, rgba(33, 150, 243, 0.4), transparent 55%),
          radial-gradient(circle at 70% 65%, rgba(156, 39, 176, 0.4), transparent 55%);
        animation: uc-showcase-drift 10s ease-in-out infinite alternate;
      }

      .uc-picker-showcase__content {
        position: relative;
        text-align: center;
        color: #fff;
        padding: 12px 16px;
      }

      .uc-picker-showcase__title {
        font-size: 24px;
        font-weight: 700;
        letter-spacing: 0.4px;
        text-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);
      }

      .uc-picker-showcase__chips {
        display: flex;
        gap: 8px;
        justify-content: center;
        margin-top: 12px;
      }

      .uc-picker-showcase__chips .uc-chip {
        width: 30px;
        height: 30px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.14);
        --mdc-icon-size: 18px;
        color: #fff;
      }

      @keyframes uc-showcase-pan {
        0%,
        100% {
          background-position: 0% 0%;
        }
        25% {
          background-position: 100% 25%;
        }
        50% {
          background-position: 100% 100%;
        }
        75% {
          background-position: 0% 75%;
        }
      }

      @keyframes uc-showcase-drift {
        from {
          transform: translate3d(-4%, -3%, 0) scale(1);
        }
        to {
          transform: translate3d(4%, 3%, 0) scale(1.08);
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .uc-picker-showcase,
        .uc-picker-showcase__glow {
          animation: none;
        }
      }

      .welcome-text {
        text-align: center;
        padding: 24px;
      }

      .welcome-text h2 {
        margin: 0 0 16px 0;
        color: var(--primary-text-color);
      }

      .welcome-text p {
        margin: 8px 0;
        color: var(--secondary-text-color);
      }

      @keyframes connectorBannerPulse {
        0%, 100% { box-shadow: 0 0 0 0 rgba(var(--rgb-primary-color, 33, 150, 243), 0.4); }
        50% { box-shadow: 0 0 0 6px rgba(var(--rgb-primary-color, 33, 150, 243), 0); }
      }

      @keyframes connectorIconPulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.25); opacity: 0.75; }
      }

      .connector-banner {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 10px 12px;
        margin: -16px -16px 16px -16px;
        background: linear-gradient(
          135deg,
          rgba(var(--rgb-primary-color, 33, 150, 243), 0.15),
          rgba(var(--rgb-accent-color, 255, 152, 0), 0.1)
        );
        border-radius: var(--ha-card-border-radius, 8px) var(--ha-card-border-radius, 8px) 0 0;
        border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.12));
        animation: connectorBannerPulse 2.5s ease-in-out 3;
      }

      .connector-banner-content {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        max-width: 100%;
      }

      .connector-banner-pulse-icon {
        --mdc-icon-size: 20px;
        color: var(--primary-color);
        flex-shrink: 0;
        animation: connectorIconPulse 2s ease-in-out 3;
      }

      .connector-banner-text {
        flex: 1;
        font-size: 13px;
        color: var(--primary-text-color);
      }

      .connector-banner-text a {
        color: var(--primary-color);
        text-decoration: underline;
        font-weight: 600;
      }

      .connector-banner-dismiss {
        flex-shrink: 0;
        background: none;
        border: none;
        padding: 4px;
        cursor: pointer;
        color: var(--secondary-text-color);
        border-radius: 4px;
      }

      .connector-banner-dismiss:hover {
        color: var(--primary-text-color);
        background: rgba(0, 0, 0, 0.05);
      }

      .connector-banner-dismiss ha-icon {
        --mdc-icon-size: 20px;
        display: block;
      }

      .card-row {
        /* No default margins - spacing controlled by individual modules */
        min-width: 0; /* allow columns to shrink inside row */
        width: 100%;
        overflow-anchor: none; /* Prevent scroll anchoring on mobile when 3rd party cards update */
      }

      /* Background blur support - use pseudo-element to avoid blurring content */
      .card-row.has-background-filter,
      .card-column.has-background-filter {
        position: relative;
        isolation: isolate; /* Create new stacking context */
      }

      .card-row.has-background-filter::before,
      .card-column.has-background-filter::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: inherit;
        background-image: var(--bg-image);
        background-size: var(--bg-size);
        background-position: var(--bg-position);
        background-repeat: var(--bg-repeat);
        filter: var(--bg-filter);
        border-radius: inherit;
        z-index: -1; /* Place behind content */
        pointer-events: none;
      }

      .card-row:last-child {
        /* No default margins - spacing controlled by individual modules */
      }

      .card-column {
        display: flex;
        flex-direction: column;
        /* gap is applied via inline styles from design.gap when configured */
        box-sizing: border-box;
        min-width: 0; /* critical: prevent overflow from long content */
        width: 100%;
        max-width: 100%;
        /* overflow: visible allows child modules to extend beyond bounds (e.g., for negative gap, gauges) */
        /* Inline styles from _generateColumnStyles can override this when design.overflow is set */
        overflow: visible;
        overflow-anchor: none; /* Prevent scroll anchoring on mobile when 3rd party cards update */
      }

      /* Ensure media inside columns never exceed the column width */
      .card-column img,
      .card-column svg {
        max-width: 100%;
        height: auto;
      }

      /* Row/Column Action Override System - When containers have actions, they override children */
      .card-row.has-row-actions {
        position: relative;
      }

      /* When row has actions, disable pointer events on all child columns so row action takes precedence */
      .card-row.has-row-actions > .card-column {
        pointer-events: none;
      }

      /* When column has actions, disable pointer events on child modules so column action takes precedence */
      .card-column.has-column-actions {
        position: relative;
      }

      .card-column.has-column-actions > * {
        pointer-events: none;
      }

      .unknown-module {
        padding: 16px;
        background: var(--error-color);
        color: white;
        border-radius: 4px;
        text-align: center;
        font-size: 14px;
      }

      /* Animation Wrappers */
      .module-animation-wrapper,
      .row-animation-wrapper,
      .column-animation-wrapper {
        animation-duration: var(--animation-duration, 2s);
        animation-delay: var(--animation-delay, 0s);
        animation-timing-function: var(--animation-timing, ease);
        animation-fill-mode: both;
        /* Inherit alignment from content */
        display: inherit;
        height: inherit;
        flex: inherit;
        align-self: inherit;
        justify-self: inherit;
      }

      /* Intro Animations */
      .animation-fadeIn {
        animation-name: fadeIn;
      }

      .animation-slideInUp {
        animation-name: slideInUp;
      }

      .animation-slideInDown {
        animation-name: slideInDown;
      }

      .animation-slideInLeft {
        animation-name: slideInLeft;
      }

      .animation-slideInRight {
        animation-name: slideInRight;
      }

      .animation-zoomIn {
        animation-name: zoomIn;
      }

      .animation-bounceIn {
        animation-name: bounceIn;
      }

      .animation-flipInX {
        animation-name: flipInX;
      }

      .animation-flipInY {
        animation-name: flipInY;
      }

      .animation-rotateIn {
        animation-name: rotateIn;
      }

      /* Outro Animations */
      .animation-fadeOut {
        animation-name: fadeOut;
      }

      .animation-slideOutUp {
        animation-name: slideOutUp;
      }

      .animation-slideOutDown {
        animation-name: slideOutDown;
      }

      .animation-slideOutLeft {
        animation-name: slideOutLeft;
      }

      .animation-slideOutRight {
        animation-name: slideOutRight;
      }

      .animation-zoomOut {
        animation-name: zoomOut;
      }

      .animation-bounceOut {
        animation-name: bounceOut;
      }

      .animation-flipOutX {
        animation-name: flipOutX;
      }

      .animation-flipOutY {
        animation-name: flipOutY;
      }

      .animation-rotateOut {
        animation-name: rotateOut;
      }

      /* State-based Animations */
      .animation-pulse {
        animation-name: pulse;
        animation-iteration-count: infinite;
      }

      .animation-vibrate {
        animation-name: vibrate;
        animation-iteration-count: infinite;
      }

      .animation-rotate-left {
        animation-name: rotateLeft;
        animation-iteration-count: infinite;
      }

      .animation-rotate-right {
        animation-name: rotateRight;
        animation-iteration-count: infinite;
      }

      .animation-hover {
        animation-name: hover;
        animation-iteration-count: infinite;
      }

      .animation-fade {
        animation-name: fadeInOut;
        animation-iteration-count: infinite;
      }

      .animation-scale {
        animation-name: scale;
        animation-iteration-count: infinite;
      }

      .animation-bounce {
        animation-name: bounce;
        animation-iteration-count: infinite;
      }

      .animation-shake {
        animation-name: shake;
        animation-iteration-count: infinite;
      }

      .animation-tada {
        animation-name: tada;
        animation-iteration-count: infinite;
      }

      /* Animation Keyframes */
      @keyframes fadeIn {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }

      @keyframes fadeOut {
        from {
          opacity: 1;
        }
        to {
          opacity: 0;
        }
      }

      @keyframes slideInUp {
        from {
          transform: translateY(100%);
          opacity: 0;
        }
        to {
          transform: translateY(0);
          opacity: 1;
        }
      }

      @keyframes slideInDown {
        from {
          transform: translateY(-100%);
          opacity: 0;
        }
        to {
          transform: translateY(0);
          opacity: 1;
        }
      }

      @keyframes slideInLeft {
        from {
          transform: translateX(-100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }

      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }

      @keyframes zoomIn {
        from {
          transform: scale(0);
          opacity: 0;
        }
        to {
          transform: scale(1);
          opacity: 1;
        }
      }

      @keyframes bounceIn {
        0% {
          transform: scale(0.3);
          opacity: 0;
        }
        50% {
          transform: scale(1.05);
        }
        70% {
          transform: scale(0.9);
        }
        100% {
          transform: scale(1);
          opacity: 1;
        }
      }

      @keyframes flipInX {
        from {
          transform: perspective(400px) rotateX(90deg);
          opacity: 0;
        }
        to {
          transform: perspective(400px) rotateX(0deg);
          opacity: 1;
        }
      }

      @keyframes flipInY {
        from {
          transform: perspective(400px) rotateY(90deg);
          opacity: 0;
        }
        to {
          transform: perspective(400px) rotateY(0deg);
          opacity: 1;
        }
      }

      @keyframes rotateIn {
        from {
          transform: rotate(-200deg);
          opacity: 0;
        }
        to {
          transform: rotate(0deg);
          opacity: 1;
        }
      }

      @keyframes slideOutUp {
        from {
          transform: translateY(0);
          opacity: 1;
        }
        to {
          transform: translateY(-100%);
          opacity: 0;
        }
      }

      @keyframes slideOutDown {
        from {
          transform: translateY(0);
          opacity: 1;
        }
        to {
          transform: translateY(100%);
          opacity: 0;
        }
      }

      @keyframes slideOutLeft {
        from {
          transform: translateX(0);
          opacity: 1;
        }
        to {
          transform: translateX(-100%);
          opacity: 0;
        }
      }

      @keyframes slideOutRight {
        from {
          transform: translateX(0);
          opacity: 1;
        }
        to {
          transform: translateX(100%);
          opacity: 0;
        }
      }

      @keyframes zoomOut {
        from {
          transform: scale(1);
          opacity: 1;
        }
        to {
          transform: scale(0);
          opacity: 0;
        }
      }

      @keyframes bounceOut {
        0% {
          transform: scale(1);
          opacity: 1;
        }
        25% {
          transform: scale(0.95);
        }
        50% {
          transform: scale(1.1);
        }
        100% {
          transform: scale(0);
          opacity: 0;
        }
      }

      @keyframes flipOutX {
        from {
          transform: perspective(400px) rotateX(0deg);
          opacity: 1;
        }
        to {
          transform: perspective(400px) rotateX(90deg);
          opacity: 0;
        }
      }

      @keyframes flipOutY {
        from {
          transform: perspective(400px) rotateY(0deg);
          opacity: 1;
        }
        to {
          transform: perspective(400px) rotateY(90deg);
          opacity: 0;
        }
      }

      @keyframes rotateOut {
        from {
          transform: rotate(0deg);
          opacity: 1;
        }
        to {
          transform: rotate(200deg);
          opacity: 0;
        }
      }

      /* State-based Animation Keyframes */
      @keyframes pulse {
        0%,
        100% {
          transform: scale(1);
        }
        50% {
          transform: scale(1.05);
        }
      }

      @keyframes vibrate {
        0%,
        100% {
          transform: translateX(0);
        }
        10%,
        30%,
        50%,
        70%,
        90% {
          transform: translateX(-2px);
        }
        20%,
        40%,
        60%,
        80% {
          transform: translateX(2px);
        }
      }

      @keyframes rotateLeft {
        from {
          transform: rotate(0deg);
        }
        to {
          transform: rotate(-360deg);
        }
      }

      @keyframes rotateRight {
        from {
          transform: rotate(0deg);
        }
        to {
          transform: rotate(360deg);
        }
      }

      @keyframes hover {
        0%,
        100% {
          transform: translateY(0);
        }
        50% {
          transform: translateY(-10px);
        }
      }

      @keyframes fadeInOut {
        0%,
        100% {
          opacity: 1;
        }
        50% {
          opacity: 0.5;
        }
      }

      @keyframes scale {
        0%,
        100% {
          transform: scale(1);
        }
        50% {
          transform: scale(1.1);
        }
      }

      @keyframes bounce {
        0%,
        20%,
        53%,
        80%,
        100% {
          transform: translateY(0);
        }
        40%,
        43% {
          transform: translateY(-15px);
        }
        70% {
          transform: translateY(-7px);
        }
        90% {
          transform: translateY(-3px);
        }
      }

      @keyframes shake {
        0%,
        100% {
          transform: translateX(0);
        }
        10%,
        30%,
        50%,
        70%,
        90% {
          transform: translateX(-5px);
        }
        20%,
        40%,
        60%,
        80% {
          transform: translateX(5px);
        }
      }

      @keyframes tada {
        0% {
          transform: scale(1);
        }
        10%,
        20% {
          transform: scale(0.9) rotate(-3deg);
        }
        30%,
        50%,
        70%,
        90% {
          transform: scale(1.1) rotate(3deg);
        }
        40%,
        60%,
        80% {
          transform: scale(1.1) rotate(-3deg);
        }
        100% {
          transform: scale(1) rotate(0);
        }
      }

      @keyframes slideOutUp {
        from {
          transform: translateY(0);
          opacity: 1;
        }
        to {
          transform: translateY(-100%);
          opacity: 0;
        }
      }

      @keyframes slideInDown {
        from {
          transform: translateY(-100%);
          opacity: 0;
        }
        to {
          transform: translateY(0);
          opacity: 1;
        }
      }

      @keyframes slideOutDown {
        from {
          transform: translateY(0);
          opacity: 1;
        }
        to {
          transform: translateY(100%);
          opacity: 0;
        }
      }

      @keyframes slideInLeft {
        from {
          transform: translateX(-100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }

      @keyframes slideOutLeft {
        from {
          transform: translateX(0);
          opacity: 1;
        }
        to {
          transform: translateX(-100%);
          opacity: 0;
        }
      }

      @keyframes slideInRight {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }

      @keyframes slideOutRight {
        from {
          transform: translateX(0);
          opacity: 1;
        }
        to {
          transform: translateX(100%);
          opacity: 0;
        }
      }

      @keyframes zoomIn {
        from {
          transform: scale(0.3);
          opacity: 0;
        }
        to {
          transform: scale(1);
          opacity: 1;
        }
      }

      @keyframes zoomOut {
        from {
          transform: scale(1);
          opacity: 1;
        }
        to {
          transform: scale(0.3);
          opacity: 0;
        }
      }

      @keyframes bounceIn {
        0% {
          transform: scale(0.3);
          opacity: 0;
        }
        50% {
          transform: scale(1.05);
        }
        70% {
          transform: scale(0.9);
        }
        100% {
          transform: scale(1);
          opacity: 1;
        }
      }

      @keyframes bounceOut {
        20% {
          transform: scale(0.9);
        }
        50%,
        55% {
          transform: scale(1.05);
          opacity: 1;
        }
        100% {
          transform: scale(0.3);
          opacity: 0;
        }
      }

      @keyframes flipInX {
        from {
          transform: perspective(400px) rotateX(90deg);
          opacity: 0;
        }
        40% {
          transform: perspective(400px) rotateX(-20deg);
        }
        60% {
          transform: perspective(400px) rotateX(10deg);
        }
        80% {
          transform: perspective(400px) rotateX(-5deg);
        }
        to {
          transform: perspective(400px) rotateX(0deg);
          opacity: 1;
        }
      }

      @keyframes flipOutX {
        from {
          transform: perspective(400px) rotateX(0deg);
          opacity: 1;
        }
        to {
          transform: perspective(400px) rotateX(90deg);
          opacity: 0;
        }
      }

      @keyframes flipInY {
        from {
          transform: perspective(400px) rotateY(90deg);
          opacity: 0;
        }
        40% {
          transform: perspective(400px) rotateY(-20deg);
        }
        60% {
          transform: perspective(400px) rotateY(10deg);
        }
        80% {
          transform: perspective(400px) rotateY(-5deg);
        }
        to {
          transform: perspective(400px) rotateY(0deg);
          opacity: 1;
        }
      }

      @keyframes flipOutY {
        from {
          transform: perspective(400px) rotateY(0deg);
          opacity: 1;
        }
        to {
          transform: perspective(400px) rotateY(90deg);
          opacity: 0;
        }
      }

      @keyframes rotateIn {
        from {
          transform: rotate(-200deg);
          opacity: 0;
        }
        to {
          transform: rotate(0);
          opacity: 1;
        }
      }

      @keyframes rotateOut {
        from {
          transform: rotate(0);
          opacity: 1;
        }
        to {
          transform: rotate(200deg);
          opacity: 0;
        }
      }

      /* Popup Module Styles */
      .ultra-popup-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 8000;
        backdrop-filter: blur(2px);
        -webkit-backdrop-filter: blur(2px);
      }

      /* Ensure popup appears above HA edit outlines in preview contexts */
      ha-preview .ultra-popup-overlay,
      .live-preview .ultra-popup-overlay,
      [data-preview-context='ha-preview'] .ultra-popup-overlay,
      [data-preview-context='live'] .ultra-popup-overlay {
        z-index: 2147483647 !important;
      }

      .ultra-popup-container {
        position: relative;
        max-height: 90vh;
        overflow-y: auto;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
      }

      .ultra-popup-close-button {
        cursor: pointer;
        transition:
          transform 0.2s ease,
          opacity 0.2s ease;
        user-select: none;
      }

      .ultra-popup-close-button:hover {
        transform: scale(1.1);
        opacity: 0.8;
      }

      /* Popup Layout Variations */
      .ultra-popup-layout-full_screen {
        width: 100vw;
        height: 100vh;
        max-width: 100vw;
        max-height: 100vh;
      }

      .ultra-popup-layout-left_panel {
        position: absolute;
        left: 0;
        top: 0;
        height: 100vh;
        max-height: 100vh;
      }

      .ultra-popup-layout-right_panel {
        position: absolute;
        right: 0;
        top: 0;
        height: 100vh;
        max-height: 100vh;
      }

      .ultra-popup-layout-top_panel {
        position: absolute;
        top: 0;
        left: 0;
        width: 100vw;
        max-width: 100vw;
      }

      .ultra-popup-layout-bottom_panel {
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100vw;
        max-width: 100vw;
      }

      /* Container queries for responsive behavior in sections view */
      @container (max-width: 300px) {
        .card-row {
          margin-bottom: 8px;
        }

        .card-column {
          gap: 8px;
        }
      }

      /* Pro Module Locked Overlay */
      .pro-module-locked {
        position: relative;
        width: 100%;
        min-height: 200px;
        isolation: isolate;
        display: block !important;
      }

      .pro-module-locked > *:first-child {
        position: relative;
        z-index: 1;
        filter: blur(3px);
        opacity: 0.4;
        pointer-events: none;
        user-select: none;
      }

      .pro-module-overlay {
        position: absolute !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100% !important;
        height: 100% !important;
        background: rgba(20, 20, 20, 0.85) !important;
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        z-index: ${Z_INDEX.DIALOG_OVERLAY} !important;
        border-radius: 8px;
        cursor: not-allowed !important;
        pointer-events: all !important;
        user-select: none !important;
      }

      .pro-module-message {
        display: flex !important;
        align-items: center;
        gap: 8px;
        padding: 12px 16px;
        background: linear-gradient(
          135deg,
          rgba(var(--rgb-primary-color, 33, 150, 243), 0.95),
          rgba(var(--rgb-accent-color, 255, 152, 0), 0.85)
        );
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
        color: white !important;
        position: relative;
        z-index: ${Z_INDEX.DIALOG_CONTENT};
        pointer-events: none;
        user-select: none;
        max-width: 95%;
      }

      .pro-module-message ha-icon {
        --mdc-icon-size: 24px;
        color: white !important;
        flex-shrink: 0;
        filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.3));
      }

      .pro-module-text {
        display: flex;
        flex-direction: column;
        gap: 4px;
        user-select: none;
        min-width: 0;
        flex: 1;
      }

      .pro-module-text strong {
        font-size: 13px;
        font-weight: 700;
        line-height: 1.2;
        color: white !important;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .pro-module-text span {
        font-size: 11px;
        opacity: 0.95;
        line-height: 1.3;
        color: white !important;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* Compact view for smaller containers */
      @container (max-width: 250px) {
        .pro-module-message {
          padding: 8px 10px;
          gap: 6px;
          border-radius: 8px;
        }

        .pro-module-message ha-icon {
          --mdc-icon-size: 18px;
        }

        .pro-module-text strong {
          font-size: 11px;
        }

        .pro-module-text span {
          font-size: 9px;
        }
      }

      /* Extra compact for very small containers */
      @container (max-width: 180px) {
        .pro-module-message {
          flex-direction: column;
          padding: 6px;
          gap: 4px;
        }

        .pro-module-message ha-icon {
          --mdc-icon-size: 16px;
        }

        .pro-module-text {
          align-items: center;
          text-align: center;
          gap: 2px;
        }

        .pro-module-text strong {
          font-size: 10px;
        }

        .pro-module-text span {
          display: none;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        *,
        *::before,
        *::after {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
        }
      }
    `;
  }
}

// Immediate fallback registration to ensure element is always available
setTimeout(() => {
  if (!customElements.get('ultra-card')) {
    try {
      customElements.define('ultra-card', UltraCard);
    } catch (error) {
      // Silent fallback
    }
  }
}, 0);
