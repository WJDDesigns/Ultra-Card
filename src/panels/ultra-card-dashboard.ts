/**
 * Ultra Card Hub - Home Assistant sidebar panel (grouped navigation).
 */
import '../public-path';
import { LitElement, html, css, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { HomeAssistant } from '../ha/types';
import { panelStyles } from './panel-styles';
import { ucCloudAuthService, CloudUser } from '../services/uc-cloud-auth-service';
import { enableEditorLocales, localize, onLocaleLoaded } from '../localize/localize';
import { reportChunkLoadFailure } from '../utils/uc-chunk-load-error';
import type { HubProTab } from './tabs/hub-pro-tab';
import type { HubTab, HubTabDef } from './ultra-card-dashboard-types';
import {
  HUB_NAVIGATE_EVENT,
  PENDING_DOCS_SLUG_KEY,
  type HubNavigateDetail,
} from './hub-navigation';
import { installKeyboardActivation } from '../utils/uc-keyboard-activation';

installKeyboardActivation();

// English is a chunk; the panel re-renders via onLocaleLoaded when it lands.
// The Hub is an editing surface, so it wants the editor strings too.
void enableEditorLocales();

const SENSOR_ENTITY = 'sensor.ultra_card_pro_cloud_authentication_status';
const STORAGE_TAB_KEY = 'ultra_card_hub_tab';
/** Set once Studio has been shown, so it is the landing page the first time. */
const STUDIO_SEEN_KEY = 'ultra_card_studio_seen';

export type { HubTab } from './ultra-card-dashboard-types';

const TAB_LOADERS: Record<HubTab, () => Promise<unknown>> = {
  studio: () => import(/* webpackChunkName: "studio" */ '../studio/uc-studio'),
  dashboard: () => import('./tabs/hub-dashboard-tab'),
  account: () => import('./tabs/hub-account-tab'),
  favorites: () => import('./tabs/hub-favorites-tab'),
  presets: () => import('./tabs/hub-presets-tab'),
  themes: () => import('./tabs/hub-themes-tab'),
  colors: () => import('./tabs/hub-colors-tab'),
  variables: () => import('./tabs/hub-variables-tab'),
  templates: () => import('./tabs/hub-templates-tab'),
  docs: () => import('./tabs/hub-docs-tab'),
};

const HUB_TABS: HubTabDef[] = [
  { key: 'studio', labelKey: 'hub.tabs.studio', icon: 'mdi:pencil-ruler' },
  { key: 'dashboard', labelKey: 'hub.groups.home', icon: 'mdi:home' },
  { key: 'favorites', labelKey: 'hub.tabs.favorites', icon: 'mdi:heart' },
  { key: 'presets', labelKey: 'hub.tabs.presets', icon: 'mdi:palette' },
  { key: 'themes', labelKey: 'hub.tabs.themes', icon: 'mdi:palette-swatch' },
  { key: 'colors', labelKey: 'hub.tabs.colors', icon: 'mdi:eyedropper-variant' },
  { key: 'variables', labelKey: 'hub.tabs.variables', icon: 'mdi:variable' },
  { key: 'templates', labelKey: 'hub.tabs.templates', icon: 'mdi:code-tags' },
  { key: 'account', labelKey: 'hub.tabs.account', icon: 'mdi:account-circle' },
  { key: 'docs', labelKey: 'hub.tabs.docs', icon: 'mdi:book-open-page-variant' },
];

/** Map legacy tab ids (pre-flattened nav) to their new home. */
function normalizeHubTab(tab: string | null): HubTab | null {
  if (!tab) return null;
  if (tab === 'pro') return 'account';
  if (tab === 'about') return 'docs';
  return HUB_TABS.some(t => t.key === tab) ? (tab as HubTab) : null;
}

export class UltraCardPanel extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _activeTab: HubTab = 'studio';
  /** A dashboard is open in Studio: it takes the whole page. */
  @state() private _studioOpen = false;
  @state() private _pendingDocsSlug = '';
  @state() private _pendingPresetsView: 'browse' | 'mine' | '' = '';
  @state() private _pendingThemesView: 'browse' | 'mine' | '' = '';
  @state() private _proAuth: HubProTab['auth'] = null;
  @state() private _cloudUser: CloudUser | null = null;
  @state() private _narrow = window.matchMedia('(max-width: 870px)').matches;
  @state() private _loadedTabs = new Set<HubTab>();
  @state() private _showShortcuts = false;
  private _tabLoadPromises = new Map<HubTab, Promise<void>>();

  private _authListener: ((user: CloudUser | null) => void) | undefined;
  private _localeUnsub: (() => void) | undefined;
  private _hubKeydownHandler = (e: KeyboardEvent): void => {
    if (e.key !== '?') return;
    const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || (e.target as HTMLElement)?.isContentEditable) {
      return;
    }
    e.preventDefault();
    this._showShortcuts = !this._showShortcuts;
  };
  private _mql: MediaQueryList | undefined;
  private _onMqlChange = (e: MediaQueryListEvent) => {
    this._narrow = e.matches;
  };

  static override styles = [
    panelStyles,
    css`
      .hub-nav {
        display: flex;
        flex-direction: column;
        gap: 0;
        flex-shrink: 0;
        border-bottom: 1px solid var(--uc-hub-border);
        background: var(--uc-hub-surface);
        box-shadow: var(--uc-hub-shadow-sm);
        position: relative;
        z-index: 1;
      }

      .tab-strip {
        display: flex;
        gap: 2px;
        padding: 0 16px;
        overflow-x: auto;
        scrollbar-width: none;
      }

      .tab-strip::-webkit-scrollbar {
        display: none;
      }

      .tab-strip button {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 12px 14px;
        border: none;
        background: none;
        color: var(--secondary-text-color);
        font: inherit;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        border-radius: 8px 8px 0 0;
        transition:
          color 0.15s ease,
          background 0.15s ease;
      }

      .tab-strip button::after {
        content: '';
        position: absolute;
        left: 10px;
        right: 10px;
        bottom: 0;
        height: 2px;
        border-radius: 2px 2px 0 0;
        background: var(--primary-color);
        opacity: 0;
        transform: scaleX(0.6);
        transition:
          opacity 0.15s ease,
          transform 0.2s ease;
      }

      .tab-strip button:hover {
        color: var(--primary-text-color);
        background: var(--uc-hub-surface-2);
      }

      .tab-strip button.active {
        color: var(--primary-color);
        font-weight: 600;
      }

      .tab-strip button.active::after {
        opacity: 1;
        transform: scaleX(1);
      }

      .tab-strip button ha-icon {
        --mdc-icon-size: 18px;
      }

      @media (max-width: 870px) {
        .tab-strip {
          padding: 0 8px;
        }
        .tab-strip button {
          padding: 10px 12px;
          font-size: 13px;
        }
      }

      .mobile-menu-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 40px;
        flex-shrink: 0;
        border: none;
        background: none;
        color: var(--primary-text-color);
        cursor: pointer;
        border-radius: 50%;
        padding: 0;
        margin-left: -8px;
      }

      /* An open Studio workspace is an app screen: it fills the window and
         scrolls inside its own panes. */
      :host([studio-open]) {
        height: 100vh;
        height: 100dvh;
      }

      .studio-full {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }

      .studio-full > uc-studio {
        flex: 1;
        min-height: 0;
      }

      .hub-header--narrow {
        padding: 8px 12px 8px 8px;
        gap: 8px;
      }

      .tab-loading {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 48px 24px;
        color: var(--secondary-text-color);
        font-size: 14px;
      }

      .tab-loading ha-icon {
        --mdc-icon-size: 24px;
        margin-right: 8px;
        animation: spin 1s linear infinite;
      }

      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }

      .shortcuts-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
        z-index: 100;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
      }

      .shortcuts-panel {
        max-width: 400px;
        width: 100%;
        background: var(--ha-card-background, var(--card-background-color));
        border-radius: 14px;
        padding: 20px 24px;
        border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.08));
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      }

      .shortcuts-panel h2 {
        margin: 0 0 12px;
        font-size: 18px;
      }

      .shortcuts-panel ul {
        margin: 0;
        padding: 0;
        list-style: none;
        font-size: 14px;
        color: var(--secondary-text-color);
      }

      .shortcuts-panel li {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 8px 0;
        border-bottom: 1px solid var(--divider-color, rgba(0, 0, 0, 0.06));
      }

      .shortcuts-panel kbd {
        font-family: inherit;
        padding: 2px 8px;
        border-radius: 6px;
        background: var(--secondary-background-color);
        color: var(--primary-text-color);
        font-size: 12px;
      }

      .shortcuts-panel button.close {
        margin-top: 16px;
        width: 100%;
        padding: 10px;
        border-radius: 8px;
        border: none;
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
        cursor: pointer;
        font: inherit;
      }
    `,
  ];

  override connectedCallback(): void {
    super.connectedCallback();
    this._restoreNavState();
    this._mql = window.matchMedia('(max-width: 870px)');
    this._mql.addEventListener('change', this._onMqlChange);
    this._updateProState();
    this._cloudUser = ucCloudAuthService.getCurrentUser();
    this._authListener = (user: CloudUser | null) => {
      this._cloudUser = user;
    };
    ucCloudAuthService.addListener(this._authListener);
    this._localeUnsub = onLocaleLoaded(() => this.requestUpdate());
    this.addEventListener(HUB_NAVIGATE_EVENT, this._onNavigateTab as EventListener);
    document.addEventListener(HUB_NAVIGATE_EVENT, this._onNavigateTab as EventListener);
    document.addEventListener('keydown', this._hubKeydownHandler);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._localeUnsub?.();
    this._localeUnsub = undefined;
    this._mql?.removeEventListener('change', this._onMqlChange);
    this._mql = undefined;
    if (this._authListener) {
      ucCloudAuthService.removeListener(this._authListener);
      this._authListener = undefined;
    }
    this.removeEventListener(HUB_NAVIGATE_EVENT, this._onNavigateTab as EventListener);
    document.removeEventListener(HUB_NAVIGATE_EVENT, this._onNavigateTab as EventListener);
    document.removeEventListener('keydown', this._hubKeydownHandler);
  }

  private _restoreNavState(): void {
    try {
      const tab = normalizeHubTab(localStorage.getItem(STORAGE_TAB_KEY));
      const deepLink = new URLSearchParams(window.location.search).has('studio');
      // Studio is the landing page: the first visit after it arrives opens it
      // (unless a link asked for the docs or themes), then the last tab sticks.
      const firstStudioVisit = !localStorage.getItem(STUDIO_SEEN_KEY);
      if (firstStudioVisit) localStorage.setItem(STUDIO_SEEN_KEY, '1');
      if (deepLink) {
        this._activeTab = 'studio';
      } else if (tab && !(firstStudioVisit && tab === 'dashboard')) {
        this._activeTab = tab;
      }
      const pendingDocs = localStorage.getItem(PENDING_DOCS_SLUG_KEY);
      if (pendingDocs) {
        this._pendingDocsSlug = pendingDocs;
        localStorage.removeItem(PENDING_DOCS_SLUG_KEY);
      }
    } catch {
      /* ignore */
    }
  }

  private _persistNavState(): void {
    try {
      localStorage.setItem(STORAGE_TAB_KEY, this._activeTab);
    } catch {
      /* ignore */
    }
  }

  private _onNavigateTab(e: CustomEvent<HubNavigateDetail>): void {
    const detail = e.detail;
    if (!detail?.tab) return;
    const options: {
      docsSlug?: string;
      presetsView?: 'browse' | 'mine';
      themesView?: 'browse' | 'mine';
    } = {};
    if (detail.slug) options.docsSlug = detail.slug;
    if (detail.presetsView) options.presetsView = detail.presetsView;
    if (detail.themesView) options.themesView = detail.themesView;
    this._selectTab(detail.tab, options);
  }

  private _selectTab(
    tab: HubTab,
    options?: { docsSlug?: string; presetsView?: 'browse' | 'mine'; themesView?: 'browse' | 'mine' }
  ): void {
    this._activeTab = normalizeHubTab(tab) ?? 'studio';
    if (this._activeTab !== 'studio') this._studioOpen = false;
    if (options?.docsSlug) {
      this._pendingDocsSlug = options.docsSlug;
    }
    if (options?.presetsView) {
      this._pendingPresetsView = options.presetsView;
    }
    if (options?.themesView) {
      this._pendingThemesView = options.themesView;
    }
    this._persistNavState();
    this._onTabActivated(this._activeTab);
  }

  private _onTabActivated(tab: HubTab): void {
    if (tab === 'presets') {
      void this._refreshPresetsTab();
    }
    if (tab === 'docs') {
      void this._refreshDocsTab();
    }
  }

  private async _refreshPresetsTab(): Promise<void> {
    const { ucPresetsService } = await import('../services/uc-presets-service');
    ucPresetsService.ensureWordPressLoaded();
    await ucPresetsService.refreshWordPressPresets();
    await import('./tabs/hub-presets-tab');
    requestAnimationFrame(() => {
      const el = this.renderRoot?.querySelector('hub-presets-tab') as {
        refresh?: () => void;
      } | null;
      el?.refresh?.();
    });
  }

  private async _refreshDocsTab(): Promise<void> {
    const slug = this._pendingDocsSlug;
    await import('./tabs/hub-docs-tab');
    requestAnimationFrame(() => {
      const el = this.renderRoot?.querySelector('hub-docs-tab') as {
        reload?: () => void;
        openSlug?: (s: string) => void;
      } | null;
      if (slug && el?.openSlug) {
        void el.openSlug(slug);
        this._pendingDocsSlug = '';
      } else {
        el?.reload?.();
      }
    });
  }

  override updated(changed: Map<string, unknown>): void {
    if (changed.has('hass')) {
      this._updateProState();
    }
    if (changed.has('_studioOpen') || changed.has('_activeTab')) {
      this.toggleAttribute('studio-open', this._studioOpen && this._activeTab === 'studio');
    }
    if (changed.has('_activeTab')) {
      // Keep the active tab visible when the strip scrolls horizontally (mobile, deep links).
      const btn = this.renderRoot?.querySelector<HTMLButtonElement>(`#hub-tab-${this._activeTab}`);
      btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  private _updateProState(): void {
    if (!this.hass?.states) {
      this._proAuth = null;
      return;
    }
    const sensor = this.hass.states[SENSOR_ENTITY];
    if (!sensor) {
      this._proAuth = null;
      return;
    }
    const attrs = sensor.attributes as Record<string, unknown>;
    this._proAuth = {
      authenticated: sensor.state === 'connected' && !!attrs?.authenticated,
      user_id: attrs?.user_id as number | undefined,
      username: attrs?.username as string | undefined,
      email: attrs?.email as string | undefined,
      display_name: attrs?.display_name as string | undefined,
      subscription_tier: attrs?.subscription_tier as string | undefined,
      subscription_status: attrs?.subscription_status as string | undefined,
      subscription_expires: attrs?.subscription_expires as number | undefined,
    };
    const integrationUser = ucCloudAuthService.checkIntegrationAuth(this.hass);
    if (integrationUser) {
      ucCloudAuthService.setIntegrationUser(integrationUser, this.hass);
    }
  }

  private _toggleSidebar(): void {
    this.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true }));
  }

  /** Roving-tabindex keyboard navigation for the tab strip (WAI-ARIA tabs pattern). */
  private _onTabStripKeydown = (e: KeyboardEvent): void => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    const idx = HUB_TABS.findIndex(t => t.key === this._activeTab);
    if (idx < 0) return;
    let next = idx;
    if (e.key === 'ArrowLeft') next = (idx - 1 + HUB_TABS.length) % HUB_TABS.length;
    else if (e.key === 'ArrowRight') next = (idx + 1) % HUB_TABS.length;
    else if (e.key === 'Home') next = 0;
    else next = HUB_TABS.length - 1;
    e.preventDefault();
    const key = HUB_TABS[next].key;
    this._selectTab(key);
    void this.updateComplete.then(() => {
      const btn = this.renderRoot?.querySelector<HTMLButtonElement>(`#hub-tab-${key}`);
      btn?.focus();
      btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  };

  private _renderAccountChip(): unknown {
    const user = this._proAuth?.authenticated
      ? {
          name: this._proAuth.display_name || this._proAuth.username || 'Account',
          tier: this._proAuth.subscription_tier,
        }
      : this._cloudUser
        ? {
            name: this._cloudUser.displayName || this._cloudUser.username || 'Account',
            tier: this._cloudUser.subscription?.tier,
          }
        : null;

    if (user) {
      const isPro = user.tier === 'pro';
      return html`
        <button
          class="hub-account-chip"
          @click=${() => this._selectTab('account')}
          title="View account"
          aria-label="View account"
        >
          <ha-icon icon="mdi:account-circle"></ha-icon>
          <span>Hi, ${user.name}</span>
          <span class="hub-tier-badge ${isPro ? 'pro' : 'free'}">
            ${isPro ? html`<ha-icon icon="mdi:star" style="--mdc-icon-size:10px"></ha-icon>` : ''}
            ${isPro ? 'PRO' : 'Free'}
          </span>
        </button>
      `;
    }

    return html`
      <button
        class="hub-sign-in-btn"
        @click=${() => this._selectTab('account')}
        aria-label="Sign in"
      >
        <ha-icon icon="mdi:login"></ha-icon>
        Sign In
      </button>
    `;
  }

  private _ensureTabLoaded(tab: HubTab): void {
    if (this._loadedTabs.has(tab)) return;
    let promise = this._tabLoadPromises.get(tab);
    if (!promise) {
      const loader = TAB_LOADERS[tab];
      promise = (loader ? loader() : Promise.resolve())
        .then((): void => {
          this._loadedTabs = new Set(this._loadedTabs);
          this._loadedTabs.add(tab);
          this._tabLoadPromises.delete(tab);
          this.requestUpdate();
        })
        .catch((err: unknown): void => {
          this._tabLoadPromises.delete(tab);
          reportChunkLoadFailure(err, `hub tab ${tab}`);
        }) as Promise<void>;
      this._tabLoadPromises.set(tab, promise);
    }
  }

  private _renderTabContent(): unknown {
    const tab = this._activeTab;
    const lang = this.hass?.locale?.language ?? 'en';
    this._ensureTabLoaded(tab);

    if (!this._loadedTabs.has(tab)) {
      return html`
        <div class="tab-loading" aria-busy="true">
          <ha-icon icon="mdi:loading"></ha-icon>
          <span>${localize('hub.loading', lang, 'Loading…')}</span>
        </div>
      `;
    }

    switch (tab) {
      case 'studio':
        return html`<uc-studio
          .hass=${this.hass}
          @studio-open-changed=${(e: CustomEvent<{ open: boolean }>) => {
            this._studioOpen = !!e.detail?.open;
          }}
        ></uc-studio>`;
      case 'dashboard':
        return html`<hub-dashboard-tab .hass=${this.hass}></hub-dashboard-tab>`;
      case 'account':
        return html`<hub-account-tab
          .hass=${this.hass}
          .auth=${this._proAuth}
          .cloudUser=${this._cloudUser}
        ></hub-account-tab>`;
      case 'favorites':
        return html`<hub-favorites-tab></hub-favorites-tab>`;
      case 'presets':
        return html`<hub-presets-tab
          .hass=${this.hass}
          .initialView=${this._pendingPresetsView || 'browse'}
          @presets-view-applied=${() => {
            this._pendingPresetsView = '';
          }}
        ></hub-presets-tab>`;
      case 'themes':
        return html`<hub-themes-tab
          .hass=${this.hass}
          .initialView=${this._pendingThemesView || 'browse'}
          @themes-view-applied=${() => {
            this._pendingThemesView = '';
          }}
        ></hub-themes-tab>`;
      case 'colors':
        return html`<hub-colors-tab .hass=${this.hass}></hub-colors-tab>`;
      case 'variables':
        return html`<hub-variables-tab .hass=${this.hass}></hub-variables-tab>`;
      case 'templates':
        return html`<hub-templates-tab></hub-templates-tab>`;
      case 'docs':
        return html`<hub-docs-tab
          .hass=${this.hass}
          .initialSlug=${this._pendingDocsSlug}
        ></hub-docs-tab>`;
      default:
        return html`<hub-dashboard-tab .hass=${this.hass}></hub-dashboard-tab>`;
    }
  }

  override render() {
    const lang = this.hass?.locale?.language ?? 'en';

    if (this._studioOpen && this._activeTab === 'studio') {
      return html`<div class="hub-container">
        <div class="studio-full">${this._renderTabContent()}</div>
      </div>`;
    }

    return html`
      <div class="hub-container">
        <header class="hub-header ${this._narrow ? 'hub-header--narrow' : ''}">
          ${
            this._narrow
              ? html`
                  <button
                    class="mobile-menu-btn"
                    @click=${this._toggleSidebar}
                    aria-label="Toggle sidebar"
                  >
                    <ha-icon icon="mdi:menu"></ha-icon>
                  </button>
                `
              : ''
          }
          <div class="hub-brand">
            <div class="hub-brand-mark" aria-hidden="true">
              <ha-icon icon="mdi:cards"></ha-icon>
            </div>
            <div class="hub-brand-text">
              <h1>UC Studio</h1>
              <span class="hub-brand-sub"
                >${localize('hub.subtitle_studio', lang, 'Ultra Card')}</span
              >
            </div>
          </div>
          ${this._renderAccountChip()}
        </header>

        <nav class="hub-nav" aria-label="Hub navigation">
          <div class="tab-strip" role="tablist" @keydown=${this._onTabStripKeydown}>
            ${HUB_TABS.map(
              tab => html`
                <button
                  role="tab"
                  id="hub-tab-${tab.key}"
                  aria-selected=${this._activeTab === tab.key ? 'true' : 'false'}
                  aria-controls="hub-tabpanel-${tab.key}"
                  tabindex=${this._activeTab === tab.key ? '0' : '-1'}
                  class=${this._activeTab === tab.key ? 'active' : ''}
                  @click=${() => this._selectTab(tab.key)}
                >
                  <ha-icon icon=${tab.icon}></ha-icon>
                  ${localize(tab.labelKey, lang, tab.key)}
                </button>
              `
            )}
          </div>
        </nav>

        <div
          class="hub-content"
          role="tabpanel"
          id="hub-tabpanel-${this._activeTab}"
          aria-labelledby="hub-tab-${this._activeTab}"
        >
          <div class="hub-page">${this._renderTabContent()}</div>
        </div>
      </div>

      ${
        this._showShortcuts
          ? html`
              <div
                class="shortcuts-backdrop"
                role="dialog"
                aria-label="Keyboard shortcuts"
                @click=${() => {
                  this._showShortcuts = false;
                }}
              >
                <div class="shortcuts-panel" @click=${(e: Event) => e.stopPropagation()}>
                  <h2>Keyboard shortcuts</h2>
                  <ul>
                    <li><span>Toggle this help</span><kbd>?</kbd></li>
                    <li><span>Focus docs search (Docs tab)</span><kbd>/</kbd></li>
                  </ul>
                  <button
                    type="button"
                    class="close"
                    @click=${() => {
                      this._showShortcuts = false;
                    }}
                  >
                    Close
                  </button>
                </div>
              </div>
            `
          : nothing
      }
    `;
  }
}

// Defined only once: when Connect is upgraded while HA stays open, the frontend
// loads the new panel module URL into a page that already has the old element,
// and a second define() throws (seen as "ultra-card-panel has already been used").
if (!customElements.get('ultra-card-panel')) {
  customElements.define('ultra-card-panel', UltraCardPanel);
}

declare global {
  interface HTMLElementTagNameMap {
    'ultra-card-panel': UltraCardPanel;
  }
}
