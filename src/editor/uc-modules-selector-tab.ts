/**
 * Modules tab body for the module selector: layout and content modules with search and Standard/PRO tabs.
 * Add-module mutations stay in the parent (layout-tab); this component only emits module-selected.
 */
import { getModuleFamily, RETIRED_MODULE_TYPES } from '../modules/module-families';
import { LitElement, html, css, TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant } from '../ha/types';
import type { ModuleManifest } from '../modules/module-registry';
import { VERSION } from '../version';
import { localize } from '../localize/localize';

const UC_DENSITY_KEY = 'ultra-card-module-picker-density';
const UC_COLLAPSED_KEY = 'ultra-card-module-picker-collapsed';

const UC_PREVIEW_REPO = 'https://cdn.jsdelivr.net/gh/WJDDesigns/Ultra-Card';

/**
 * Module screenshots are generated in CI and published with the repo, read
 * from the tag this build was cut at. A tagged path never changes, so the
 * browser can hold it forever and still be right, and every release moves the
 * whole gallery to fresh URLs. Reading from a branch instead meant a stale
 * screenshot stuck around for jsDelivr's seven-day max-age, which a refresh
 * could not clear because the tiles lazy-load after the page settles.
 */
const UC_PREVIEW_TAG_BASE = `${UC_PREVIEW_REPO}@v${VERSION}/docs/previews/`;

/**
 * Builds whose tag predates the screenshots, or which run ahead of a release,
 * read from the branch instead. That path is mutable, so it carries the
 * version to keep a cached copy from outliving the build that requested it.
 */
const UC_PREVIEW_BRANCH_BASE = `${UC_PREVIEW_REPO}@main/docs/previews/`;

function previewUrl(type: string, ext: 'png' | 'webp'): string {
  return `${UC_PREVIEW_TAG_BASE}${type}.${ext}`;
}

function previewFallbackUrl(type: string, ext: 'png' | 'webp'): string {
  return `${UC_PREVIEW_BRANCH_BASE}${type}.${ext}?v=${encodeURIComponent(VERSION)}`;
}

/**
 * Retries a preview against the branch once before giving up, so a release
 * tagged without screenshots still shows a gallery.
 */
function retryFromBranch(img: HTMLImageElement, type: string, ext: 'png' | 'webp'): boolean {
  if (img.dataset.fallback) return false;
  img.dataset.fallback = '1';
  img.src = previewFallbackUrl(type, ext);
  return true;
}

function readStoredDensity(): 'gallery' | 'list' {
  try {
    return localStorage.getItem(UC_DENSITY_KEY) === 'list' ? 'list' : 'gallery';
  } catch {
    return 'gallery';
  }
}

/** Category ids the user folded away in the Add Module picker. */
function readStoredCollapsed(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(UC_COLLAPSED_KEY) || '[]');
    return new Set(Array.isArray(raw) ? raw.filter(v => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

/**
 * Collapses module families (src/modules/module-families.ts) to one tile: the
 * first member present, titled after the family. A family with only one member
 * in this library keeps that module's own title.
 */
function groupModuleFamilies(modules: ModuleManifest[]): ModuleManifest[] {
  const out: ModuleManifest[] = [];
  const seen = new Set<string>();
  for (const meta of modules) {
    const family = getModuleFamily(meta.type);
    if (!family) {
      out.push(meta);
      continue;
    }
    if (seen.has(family.id)) continue;
    seen.add(family.id);
    const present = family.members
      .map(type => modules.find(m => m.type === type))
      .filter((m): m is ModuleManifest => !!m);
    const primary = present[0] || meta;
    out.push(
      present.length > 1
        ? { ...primary, title: family.title, description: family.description }
        : primary
    );
  }
  return out;
}

@customElement('uc-modules-selector-tab')
export class UcModulesSelectorTab extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public allModules: ModuleManifest[] = [];
  @property({ type: Boolean }) public isAddingToLayoutModule = false;
  @property({ type: String }) public parentLayoutType: string | null = null;
  @property({ type: Boolean }) public isPro = false;
  @property({ type: Boolean }) public isLoggedIn = false;

  @state() private _moduleSearchQuery = '';
  @state() private _activeModuleCategoryTab: 'standard' | 'pro' = 'standard';
  /** Gallery shows a picture of each module; list is the original compact rows. */
  @state() private _density: 'gallery' | 'list' = readStoredDensity();
  /** Categories folded to their heading. Everything starts open. */
  @state() private _collapsed: Set<string> = readStoredCollapsed();

  private readonly _reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  override connectedCallback(): void {
    super.connectedCallback();
  }

  focusSearchInput(): void {
    requestAnimationFrame(() => {
      const input = this.shadowRoot?.getElementById('module-search-input') as HTMLInputElement;
      if (input) input.focus();
    });
  }

  private _filterBySearch(modules: ModuleManifest[], query: string): ModuleManifest[] {
    if (!query || query.trim() === '') return modules;
    const searchLower = query.toLowerCase().trim();
    // Rank so a module named after the search ("light" -> Light Control) comes
    // before ones that only mention it in their description (Slider).
    const score = (meta: ModuleManifest): number => {
      const name = meta.title?.toLowerCase() || '';
      const description = meta.description?.toLowerCase() || '';
      const type = meta.type?.toLowerCase() || '';
      const tags = (meta.tags || []).join(' ').toLowerCase();
      if (name === searchLower || type === searchLower) return 0;
      if (name.startsWith(searchLower)) return 1;
      if (name.split(/[\s_-]+/).some(word => word.startsWith(searchLower))) return 2;
      if (name.includes(searchLower) || type.includes(searchLower)) return 3;
      if (tags.includes(searchLower)) return 4;
      if (description.includes(searchLower)) return 5;
      return -1;
    };
    return modules
      .map((meta, index) => ({ meta, index, rank: score(meta) }))
      .filter(entry => entry.rank >= 0)
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map(entry => entry.meta);
  }

  private _emitModuleSelected(type: string): void {
    this.dispatchEvent(
      new CustomEvent('module-selected', { detail: { type }, bubbles: true, composed: true })
    );
    this._moduleSearchQuery = '';
  }

  private _emitUpgradeClick(): void {
    this.dispatchEvent(
      new CustomEvent('upgrade-click', { bubbles: true, composed: true })
    );
  }

  protected override render(): TemplateResult {
    const hasSearchQuery = this._moduleSearchQuery.trim() !== '';
    const offered = this.allModules.filter(m => !RETIRED_MODULE_TYPES.has(m.type));
    const standardModules = offered.filter(m => !m.tags?.includes('pro'));
    const proModules = offered.filter(m => m.tags?.includes('pro'));
    // Search is scoped to the selected module type so Standard/PRO behave like
    // two distinct libraries rather than a display filter.
    const tierModules =
      this._activeModuleCategoryTab === 'standard' ? standardModules : proModules;
    // Search lists every module; browsing shows one tile per module family.
    const filteredModules = hasSearchQuery
      ? this._filterBySearch(tierModules, this._moduleSearchQuery)
      : groupModuleFamilies(tierModules);

    const sortByTitle = (a: ModuleManifest, b: ModuleManifest) =>
      (a.title || '').localeCompare(b.title || '');

    const layoutModules = filteredModules
      .filter(m => m.category === 'layout' && m.type !== 'pagebreak')
      .sort(sortByTitle);

    const dataModules = filteredModules
      .filter(m => m.category === 'data')
      .sort(sortByTitle);

    let contentMediaModules = filteredModules
      .filter(m => m.category === 'content' || m.category === 'media')
      .sort(sortByTitle);

    const controlModules = filteredModules
      .filter(m => m.category === 'interactive')
      .sort(sortByTitle);

    const inputModules = filteredModules
      .filter(m => m.category === 'input')
      .sort(sortByTitle);

    // When the user is adding a module inside a Slider, surface "Page Break"
    // at the top of Content & Media (it has no meaning outside that flow).
    if (this.isAddingToLayoutModule && this.parentLayoutType === 'slider') {
      const pageBreakMeta = this.allModules.find(m => m.type === 'pagebreak');
      if (pageBreakMeta) contentMediaModules = [pageBreakMeta, ...contentMediaModules];
    }

    let allowedLayoutModules: ModuleManifest[] = [];
    if (this.isAddingToLayoutModule && this.parentLayoutType) {
      allowedLayoutModules = layoutModules;
    } else if (!this.isAddingToLayoutModule) {
      allowedLayoutModules = layoutModules;
    }

    return html`
      <div class="modules-tab-container">
        ${this._renderTypeSwitch(standardModules.length, proModules.length)}
        ${this._renderSearchBar()}
        ${hasSearchQuery
          ? this._renderSearchResults(filteredModules)
          : html`
              ${this._activeModuleCategoryTab === 'pro' && !this.isPro
                ? this._renderProUpgradePrompt()
                : html`
                    ${allowedLayoutModules.length > 0
                      ? html`
                          ${this._renderCategory(
                            'layout',
                            html`${localize('editor.ui.modules_selector_tab.layout_containers', this.hass?.locale?.language || 'en', 'Layout Containers')}`,
                            this.isAddingToLayoutModule
                              ? 'Add layout or content modules at any nesting level'
                              : 'Create containers to organize your modules',
                            allowedLayoutModules,
                            'layout',
                            'layout-containers'
                          )}
                        `
                      : ''}
                    ${this._renderModuleGroup(
                      'data',
                      'Data & Lists',
                      'Entities, sensors, lists, and smart auto-discovered widgets',
                      'mdi:format-list-bulleted-square',
                      dataModules
                    )}
                    ${this._renderModuleGroup(
                      'content',
                      'Content & Media',
                      'Text, images, backgrounds, and visual elements',
                      'mdi:image-multiple-outline',
                      contentMediaModules
                    )}
                    ${this._renderModuleGroup(
                      'controls',
                      'Controls',
                      'Buttons, switches, lights, climate, and interactive controls',
                      'mdi:gesture-tap-button',
                      controlModules
                    )}
                    ${this._renderModuleGroup(
                      'input',
                      'Input Helpers',
                      'Link to Home Assistant input helpers for interactive control',
                      'mdi:form-textbox',
                      inputModules,
                      'input-modules-category'
                    )}
                  `}
            `}
      </div>
    `;
  }

  /**
   * Render a content-module sub-group inside the selector. Shared by Data &
   * Lists, Content & Media, Controls, and Input Helpers so the look stays
   * consistent and the layout is easy to evolve.
   */
  private _renderModuleGroup(
    id: string,
    title: string,
    description: string,
    headerIcon: string,
    modules: ModuleManifest[],
    extraClass: string = ''
  ): TemplateResult {
    if (!modules || modules.length === 0) return html``;
    return this._renderCategory(
      id,
      html`<ha-icon
          icon="${headerIcon}"
          style="--mdc-icon-size: 18px; margin-right: 6px; vertical-align: middle; opacity: 0.7;"
        ></ha-icon
        >${title}`,
      description,
      modules,
      'content',
      extraClass
    );
  }

  /**
   * One category of the picker with a fold toggle at the right of its
   * heading. Folded categories are remembered across sessions, in both the
   * gallery and list views, and the whole heading is a click target.
   */
  private _renderCategory(
    id: string,
    title: TemplateResult,
    description: string,
    modules: ModuleManifest[],
    variant: 'layout' | 'content',
    extraClass: string = ''
  ): TemplateResult {
    const lang = this.hass?.locale?.language || 'en';
    const collapsed = this._collapsed.has(id);
    const toggleLabel = collapsed
      ? localize('editor.ui.modules_selector_tab.expand_category', lang, 'Expand')
      : localize('editor.ui.modules_selector_tab.collapse_category', lang, 'Collapse');
    const bodyId = `uc-module-category-${id}`;
    return html`
      <div class="module-category ${extraClass} ${collapsed ? 'collapsed' : ''}">
        <div role="button" tabindex="0" data-uc-activate class="category-header" @click=${() => this._toggleCategory(id)}>
          <div class="category-heading">
            <h4 class="category-title">${title}</h4>
            <p class="category-description">${description}</p>
          </div>
          <span class="category-count" aria-hidden="true">${modules.length}</span>
          <button
            class="category-toggle"
            type="button"
            aria-expanded="${collapsed ? 'false' : 'true'}"
            aria-controls="${bodyId}"
            aria-label="${toggleLabel}"
            title="${toggleLabel}"
            @click=${(e: Event) => {
              e.stopPropagation();
              this._toggleCategory(id);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z"></path>
            </svg>
          </button>
        </div>
        ${collapsed
          ? ''
          : html`<div
              id="${bodyId}"
              class="module-types ${variant === 'layout' ? 'layout-modules' : 'content-modules'} ${this
                ._density === 'gallery'
                ? 'gallery'
                : ''}"
            >
              ${modules.map(meta => this._renderModuleTile(meta, variant))}
            </div>`}
      </div>
    `;
  }

  private _toggleCategory(id: string): void {
    const next = new Set(this._collapsed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this._collapsed = next;
    try {
      localStorage.setItem(UC_COLLAPSED_KEY, JSON.stringify([...next]));
    } catch {
      /* private browsing — the choice just won't persist */
    }
  }

  /**
   * Hovering a gallery tile plays that module's animation loop. The WebP is
   * only fetched on the first hover, so a full grid costs nothing to scroll.
   */
  private _playPreview = (e: Event): void => {
    if (this._reducedMotion) return;
    const shot = (e.currentTarget as HTMLElement).querySelector('.tile-shot');
    const anim = shot?.querySelector('.tile-anim') as HTMLImageElement | null;
    if (!anim || anim.dataset.failed) return;
    if (!anim.getAttribute('src')) anim.src = anim.dataset.src || '';
    shot?.classList.add('playing');
  };

  private _stopPreview = (e: Event): void => {
    (e.currentTarget as HTMLElement).querySelector('.tile-shot')?.classList.remove('playing');
  };

  /**
   * One pickable module. Gallery leads with the screenshot; list keeps the
   * original compact row. Layout containers carry their green accent in both
   * views so the two libraries stay visually distinct.
   */
  private _renderModuleTile(
    meta: ModuleManifest,
    variant: 'layout' | 'content'
  ): TemplateResult {
    const isLayout = variant === 'layout';

    if (this._density === 'gallery') {
      return html`
        <button
          class="module-tile ${isLayout ? 'layout-tile' : ''}"
          @click=${() => this._emitModuleSelected(meta.type)}
          @pointerenter=${this._playPreview}
          @pointerleave=${this._stopPreview}
          @focus=${this._playPreview}
          @blur=${this._stopPreview}
          title="${meta.description}"
        >
          <span class="tile-shot">
            <img
              loading="lazy"
              src="${previewUrl(meta.type, 'png')}"
              alt=""
              @error=${(e: Event) => {
                // No screenshot yet (e.g. a brand-new module): fall back to
                // the icon rather than an empty frame.
                if (retryFromBranch(e.target as HTMLImageElement, meta.type, 'png')) return;
                const img = e.target as HTMLImageElement;
                img.style.display = 'none';
                (img.parentElement as HTMLElement)?.classList.add('no-shot');
              }}
            />
            <img
              class="tile-anim"
              alt=""
              data-src="${previewUrl(meta.type, 'webp')}"
              @error=${(e: Event) => {
                // Module captured before animations existed: keep the still.
                const img = e.target as HTMLImageElement;
                if (retryFromBranch(img, meta.type, 'webp')) return;
                img.dataset.failed = '1';
                (img.parentElement as HTMLElement)?.classList.remove('playing');
              }}
            />
            <ha-icon class="tile-shot-fallback" icon="${meta.icon}"></ha-icon>
          </span>
          <span class="tile-meta">
            <ha-icon icon="${meta.icon}"></ha-icon>
            <span class="module-info">
              <span class="module-title">${meta.title}</span>
              <span class="module-description">${meta.description}</span>
            </span>
          </span>
        </button>
      `;
    }

    const isHorizontal = meta.type === 'horizontal';
    const isVertical = meta.type === 'vertical';
    const listClasses = isLayout
      ? `layout-module ${isHorizontal ? 'horizontal-layout' : ''} ${isVertical ? 'vertical-layout' : ''}`
      : 'content-module';

    return html`
      <button
        class="module-type-btn ${listClasses}"
        @click=${() => this._emitModuleSelected(meta.type)}
        title="${meta.description}"
      >
        <ha-icon icon="${meta.icon}"></ha-icon>
        <div class="module-info">
          <span class="module-title">${meta.title}</span>
          <span class="module-description">${meta.description}</span>
        </div>
      </button>
    `;
  }

  /**
   * Segmented Standard / PRO switcher. Rendered above the search bar so the
   * two module libraries read as distinct types; search and category content
   * below are always scoped to the selected type.
   */
  private _renderTypeSwitch(standardCount: number, proCount: number): TemplateResult {
    const active = this._activeModuleCategoryTab;
    return html`
      <div class="module-type-switch" role="tablist" aria-label=${localize('editor.ui.modules_selector_tab.module_type', this.hass?.locale?.language || 'en', 'Module type')}>
        <button
          class="type-option ${active === 'standard' ? 'active' : ''}"
          role="tab"
          aria-selected=${active === 'standard' ? 'true' : 'false'}
          @click=${() => (this._activeModuleCategoryTab = 'standard')}
        >
          <ha-icon icon="mdi:puzzle"></ha-icon>
          <span class="type-label">${localize('editor.ui.modules_selector_tab.standard', this.hass?.locale?.language || 'en', 'Standard')}</span>
          <span class="type-count">${standardCount}</span>
        </button>
        <button
          class="type-option pro ${active === 'pro' ? 'active' : ''}"
          role="tab"
          aria-selected=${active === 'pro' ? 'true' : 'false'}
          @click=${() => (this._activeModuleCategoryTab = 'pro')}
        >
          <ha-icon icon="mdi:star-circle"></ha-icon>
          <span class="type-label">${localize('editor.ui.modules_selector_tab.pro', this.hass?.locale?.language || 'en', 'PRO')}</span>
          <span class="type-count">${proCount}</span>
        </button>
      </div>
      <p class="type-caption">
        ${active === 'standard'
          ? 'Core modules included with Ultra Card'
          : 'Premium modules included with an Ultra Card PRO subscription'}
      </p>
    `;
  }

  private _setDensity(mode: 'gallery' | 'list'): void {
    this._density = mode;
    try {
      localStorage.setItem(UC_DENSITY_KEY, mode);
    } catch {
      /* private browsing — the choice just won't persist */
    }
  }

  private _renderDensityToggle(): TemplateResult {
    const opt = (mode: 'gallery' | 'list', icon: string, label: string) => html`
      <button
        class="density-btn ${this._density === mode ? 'active' : ''}"
        @click=${() => this._setDensity(mode)}
        aria-pressed="${this._density === mode}"
        aria-label=${label}
        title=${label}
      >
        <ha-icon icon="${icon}"></ha-icon>
        <span class="density-label">${label}</span>
      </button>
    `;
    return html`<div class="density-toggle" role="group" aria-label=${localize('editor.ui.modules_selector_tab.module_layout', this.hass?.locale?.language || 'en', 'Module layout')}>
      ${opt('gallery', 'mdi:view-grid-outline', 'Gallery View')}${opt(
        'list',
        'mdi:view-list-outline',
        'List View'
      )}
    </div>`;
  }

  private _renderSearchBar(): TemplateResult {
    const tierLabel = this._activeModuleCategoryTab === 'pro' ? 'PRO' : 'Standard';
    return html`
      <div class="search-bar-container">
        <div class="search-bar">
          <ha-icon icon="mdi:magnify"></ha-icon>
          <input
            id="module-search-input"
            type="text"
            placeholder="Search ${tierLabel} modules..."
            .value=${this._moduleSearchQuery}
            @input=${(e: Event) => {
              const target = e.target as HTMLInputElement;
              this._moduleSearchQuery = target.value;
            }}
          />
          ${this._moduleSearchQuery
            ? html`
                <button
                  class="clear-search-btn"
                  @click=${() => {
                    this._moduleSearchQuery = '';
                    this.focusSearchInput();
                  }}
                  title=${localize('editor.ui.modules_selector_tab.clear_search_2', this.hass?.locale?.language || 'en', 'Clear search')}
                >
                  <ha-icon icon="mdi:close"></ha-icon>
                </button>
              `
            : ''}
        </div>
        ${this._renderDensityToggle()}
      </div>
    `;
  }

  private _renderSearchResults(modules: ModuleManifest[]): TemplateResult {
    const tierLabel = this._activeModuleCategoryTab === 'pro' ? 'PRO' : 'Standard';
    if (modules.length === 0) {
      return html`
        <div class="search-results-empty">
          <ha-icon icon="mdi:magnify-close"></ha-icon>
          <p>No ${tierLabel} modules found matching "${this._moduleSearchQuery}"</p>
          <button class="clear-search-btn-large" @click=${() => (this._moduleSearchQuery = '')}>
            ${localize('editor.ui.modules_selector_tab.clear_search', this.hass?.locale?.language || 'en', 'Clear Search')}
          </button>
        </div>
      `;
    }
    return html`
      <div class="search-results-container">
        <div class="search-results-header">
          <span>
            ${modules.length} ${tierLabel} module${modules.length !== 1 ? 's' : ''} found
          </span>
        </div>
        <div class="search-results-list">
          ${modules.map(meta => {
            const isProModule = meta.tags?.includes('pro') || false;
            const hasAccess = !isProModule || this.isPro;
            const tierLabel = isProModule ? 'PRO' : 'Standard';
            return html`
              <div
                role="button"
                tabindex="0"
                data-uc-activate
                class="search-result-item ${!hasAccess ? 'locked' : ''}"
                @click=${() => {
                  if (hasAccess) this._emitModuleSelected(meta.type);
                }}
              >
                <div class="search-result-icon">
                  <ha-icon icon="${meta.icon}"></ha-icon>
                </div>
                <div class="search-result-content">
                  <div class="search-result-header-row">
                    <span class="search-result-title">${meta.title}</span>
                    <span class="search-result-tier ${isProModule ? 'pro' : 'standard'}">
                      ${isProModule ? '⭐ ' : ''}${tierLabel}
                    </span>
                  </div>
                  <p class="search-result-description">${meta.description}</p>
                </div>
                ${!hasAccess
                  ? html`<ha-icon class="lock-icon" icon="mdi:lock"></ha-icon>`
                  : html`<ha-icon class="add-icon" icon="mdi:plus-circle"></ha-icon>`}
              </div>
            `;
          })}
        </div>
      </div>
    `;
  }

  private _renderProUpgradePrompt(): TemplateResult {
    return html`
      <div class="pro-upgrade-prompt">
        <div class="pro-icon">
          <ha-icon icon="mdi:star-circle"></ha-icon>
        </div>
        <h3>${localize('editor.ui.modules_selector_tab.ultra_card_pro', this.hass?.locale?.language || 'en', 'Ultra Card PRO')}</h3>
        <p>
          ${localize('editor.ui.modules_selector_tab.access_premium_modules_like_weather_forecast', this.hass?.locale?.language || 'en', 'Access premium modules like Weather Forecast, advanced animations, and more exclusive features.')}
        </p>
        <ul class="pro-features">
          <li><ha-icon icon="mdi:check-circle"></ha-icon> ${localize('editor.ui.modules_selector_tab.premium_modules', this.hass?.locale?.language || 'en', 'Premium Modules')}</li>
          <li><ha-icon icon="mdi:check-circle"></ha-icon> ${localize('editor.ui.modules_selector_tab.cloud_backups', this.hass?.locale?.language || 'en', 'Cloud Backups')}</li>
          <li><ha-icon icon="mdi:check-circle"></ha-icon> ${localize('editor.ui.modules_selector_tab.auto_snapshots', this.hass?.locale?.language || 'en', 'Auto Snapshots')}</li>
          <li><ha-icon icon="mdi:check-circle"></ha-icon> ${localize('editor.ui.modules_selector_tab.priority_support', this.hass?.locale?.language || 'en', 'Priority Support')}</li>
        </ul>
        <button class="upgrade-btn" @click=${this._emitUpgradeClick}>
          ${this.isLoggedIn ? 'Upgrade to PRO' : 'Login or Upgrade'}
        </button>
      </div>
    `;
  }

  static override styles = css`
    .modules-tab-container {
      padding: 20px;
    }
    .module-type-switch {
      display: flex;
      gap: 4px;
      padding: 4px;
      background: var(--secondary-background-color);
      border-radius: 14px;
      margin-bottom: 8px;
    }
    .type-option {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 12px 16px;
      border: none;
      border-radius: 10px;
      background: transparent;
      color: var(--secondary-text-color);
      font-size: 14px;
      font-weight: 600;
      font-family: inherit;
      cursor: pointer;
      transition:
        background 0.2s ease,
        color 0.2s ease,
        box-shadow 0.2s ease;
    }
    .type-option ha-icon {
      --mdc-icon-size: 20px;
    }
    .type-option:hover:not(.active) {
      color: var(--primary-text-color);
      background: color-mix(in srgb, var(--card-background-color) 60%, transparent);
    }
    .type-option.active {
      background: var(--card-background-color);
      color: var(--primary-color);
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.18);
    }
    .type-option.pro.active {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }
    .type-count {
      min-width: 22px;
      padding: 2px 7px;
      border-radius: 11px;
      background: var(--secondary-background-color);
      color: var(--secondary-text-color);
      font-size: 11px;
      font-weight: 700;
      line-height: 1.4;
      text-align: center;
    }
    .type-option.active .type-count {
      background: color-mix(in srgb, var(--primary-color) 15%, transparent);
      color: var(--primary-color);
    }
    .type-option.pro.active .type-count {
      background: rgba(255, 255, 255, 0.25);
      color: white;
    }
    .type-caption {
      margin: 0 0 14px 0;
      padding: 0 6px;
      font-size: 12px;
      color: var(--secondary-text-color);
      text-align: center;
    }
    .pro-upgrade-prompt {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 32px;
      border-radius: 16px;
      text-align: center;
    }
    .pro-upgrade-prompt .pro-icon {
      font-size: 64px;
      margin-bottom: 16px;
    }
    .pro-upgrade-prompt .pro-icon ha-icon {
      --mdc-icon-size: 64px;
    }
    .pro-upgrade-prompt h3 {
      font-size: 24px;
      margin: 0 0 12px 0;
      font-weight: 700;
    }
    .pro-upgrade-prompt p {
      opacity: 0.95;
      margin: 0 0 20px 0;
      font-size: 16px;
    }
    .pro-features {
      list-style: none;
      padding: 0;
      margin: 24px auto;
      display: grid;
      gap: 12px;
      text-align: left;
      max-width: 300px;
    }
    .pro-features li {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 15px;
      font-weight: 500;
    }
    .pro-features li ha-icon {
      --mdc-icon-size: 20px;
    }
    .upgrade-btn {
      padding: 14px 32px;
      background: rgba(255, 255, 255, 0.25);
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-radius: 8px;
      color: white;
      font-weight: 700;
      font-size: 16px;
      cursor: pointer;
      backdrop-filter: blur(10px);
      transition: all 0.3s;
      font-family: inherit;
    }
    .upgrade-btn:hover {
      background: rgba(255, 255, 255, 0.35);
      transform: translateY(-2px);
    }
    .module-category {
      margin-bottom: 24px;
    }
    .module-category.collapsed {
      margin-bottom: 12px;
    }
    .category-header {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      margin-bottom: 16px;
      cursor: pointer;
      user-select: none;
    }
    .module-category.collapsed .category-header {
      margin-bottom: 0;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--divider-color);
    }
    .category-heading {
      flex: 1;
      min-width: 0;
    }
    .category-title {
      font-size: 16px;
      font-weight: 600;
      margin: 0 0 8px 0;
      color: var(--primary-text-color);
    }
    .category-description {
      font-size: 14px;
      color: var(--secondary-text-color);
      margin: 0;
      line-height: 1.4;
    }
    .category-count {
      display: none;
      align-self: center;
      min-width: 22px;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--secondary-background-color, rgba(127, 127, 127, 0.15));
      color: var(--secondary-text-color);
      font-size: 12px;
      font-weight: 600;
      text-align: center;
    }
    .module-category.collapsed .category-count {
      display: inline-block;
    }
    .category-toggle {
      flex: 0 0 auto;
      align-self: center;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      padding: 0;
      border: 1px solid var(--divider-color);
      border-radius: 50%;
      background: transparent;
      color: var(--secondary-text-color);
      cursor: pointer;
      transition: background 0.15s, color 0.15s;
    }
    .category-toggle:hover,
    .category-toggle:focus-visible {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
      color: var(--primary-color);
      outline: none;
    }
    .category-toggle svg {
      width: 20px;
      height: 20px;
      fill: currentColor;
      transition: transform 0.2s ease;
    }
    .module-category.collapsed .category-toggle svg {
      transform: rotate(-90deg);
    }
    @media (prefers-reduced-motion: reduce) {
      .category-toggle svg {
        transition: none;
      }
    }
    .module-types {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }

    /* ── Gallery view ──────────────────────────────────────────────
       Leads with a picture of the module, the way Home Assistant's own
       card picker does. Screenshots are generated in CI, so nothing is
       rendered live here and the grid stays cheap to scroll. */
    .module-types.gallery {
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
    }
    @media (max-width: 500px) {
      .module-types.gallery {
        grid-template-columns: 1fr;
      }
    }
    .module-tile {
      display: flex;
      flex-direction: column;
      padding: 0;
      border: 1px solid var(--divider-color);
      border-radius: 10px;
      background: var(--card-background-color);
      cursor: pointer;
      overflow: hidden;
      text-align: left;
      width: 100%;
      font-family: inherit;
      transition:
        border-color 0.2s ease,
        transform 0.15s ease;
    }
    .module-tile:hover {
      border-color: var(--primary-color);
      transform: translateY(-2px);
    }
    .module-tile:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    /* Wider tiles at two per row, so the shot gets the height to match and
       more of each module is actually visible before it crops. */
    .tile-shot {
      position: relative;
      display: block;
      aspect-ratio: 16 / 9;
      background: var(--primary-background-color, #111);
      border-bottom: 1px solid var(--divider-color);
      overflow: hidden;
    }
    /* Screenshots share a width but not a height (a bar is ~5:1, an accordion
       ~1.7:1), so cover magnified the short ones to fill the frame. contain
       shows each module whole and letterboxes the difference instead. */
    .tile-shot img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      object-position: center;
      display: block;
      padding: 8px;
      box-sizing: border-box;
    }
    /* The animation sits over the still and fades in on hover. Its src stays
       empty until then, so nothing downloads while the grid is just scrolled. */
    .tile-anim {
      position: absolute;
      inset: 0;
      opacity: 0;
      transition: opacity 0.18s ease;
      pointer-events: none;
    }
    .tile-shot.playing .tile-anim {
      opacity: 1;
    }

    /* The icon only appears if the screenshot is missing. */
    .tile-shot-fallback {
      display: none;
      position: absolute;
      inset: 0;
      margin: auto;
      width: 34px;
      height: 34px;
      --mdc-icon-size: 34px;
      color: var(--primary-color);
      opacity: 0.55;
    }
    .tile-shot.no-shot .tile-shot-fallback {
      display: block;
    }
    .tile-meta {
      display: flex;
      align-items: flex-start;
      gap: 9px;
      padding: 10px 11px 12px;
    }
    .tile-meta ha-icon {
      flex-shrink: 0;
      --mdc-icon-size: 18px;
      color: var(--primary-color);
      margin-top: 1px;
    }
    .module-tile .module-info {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .module-tile .module-title {
      font-size: 13.5px;
      font-weight: 600;
      color: var(--primary-text-color);
      line-height: 1.25;
    }
    .module-tile .module-description {
      font-size: 11.5px;
      color: var(--secondary-text-color);
      line-height: 1.35;
      margin-top: 2px;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    /* Layout containers keep their green accent in the gallery too. */
    .module-tile.layout-tile {
      border-color: var(--success-color, #4caf50);
    }
    .module-tile.layout-tile:hover {
      border-color: var(--success-color, #4caf50);
      box-shadow: 0 4px 12px rgba(76, 175, 80, 0.3);
    }
    .module-tile.layout-tile .tile-meta ha-icon {
      color: var(--success-color, #4caf50);
    }

    /* ── Gallery / list toggle ── */
    .density-toggle {
      display: inline-flex;
      flex-shrink: 0;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      overflow: hidden;
      margin-top: 12px;
    }
    .density-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      height: 34px;
      padding: 0 14px;
      border: 0;
      background: transparent;
      color: var(--secondary-text-color);
      cursor: pointer;
      font-family: inherit;
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
      transition:
        background 0.2s ease,
        color 0.2s ease;
    }
    .density-btn + .density-btn {
      border-left: 1px solid var(--divider-color);
    }
    .density-btn ha-icon {
      --mdc-icon-size: 18px;
    }
    .density-btn:hover {
      color: var(--primary-text-color);
    }
    .density-btn.active {
      background: color-mix(in srgb, var(--primary-color) 18%, transparent);
      color: var(--primary-color);
    }
    .module-type-btn {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color);
      cursor: pointer;
      transition: all 0.2s ease;
      text-align: left;
      width: 100%;
      min-height: 60px;
    }
    .module-type-btn:hover {
      border-color: var(--primary-color);
      background: var(--primary-color);
      color: var(--text-primary-color, white);
    }
    .module-type-btn:hover .module-title,
    .module-type-btn:hover .module-description {
      color: var(--text-primary-color, white) !important;
    }
    .module-type-btn ha-icon {
      font-size: 32px;
      flex-shrink: 0;
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--primary-color);
      color: var(--text-primary-color, white);
      border-radius: 8px;
    }
    .module-type-btn:hover ha-icon {
      background: var(--text-primary-color, white);
      color: var(--primary-color);
    }
    .module-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
      flex: 1;
    }
    .module-title {
      font-weight: 500;
      font-size: 16px;
      color: var(--primary-text-color);
    }
    .module-description {
      font-size: 14px;
      color: var(--secondary-text-color);
      line-height: 1.3;
    }
    .layout-modules .module-type-btn.layout-module {
      position: relative;
      border: 2px solid var(--success-color, #4caf50);
      background: linear-gradient(135deg, rgba(76, 175, 80, 0.1), rgba(76, 175, 80, 0.1));
    }
    .layout-modules .module-type-btn.layout-module:hover {
      border-color: var(--success-color, #4caf50);
      background: var(--success-color, #4caf50);
      color: white;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(76, 175, 80, 0.3);
    }
    .layout-modules .module-type-btn.layout-module:hover .module-title,
    .layout-modules .module-type-btn.layout-module:hover .module-description {
      color: white !important;
    }
    .layout-modules .module-type-btn.layout-module ha-icon {
      background: var(--success-color, #4caf50);
      color: white;
      border: 2px solid rgba(255, 255, 255, 0.2);
    }
    .layout-modules .module-type-btn.layout-module:hover ha-icon {
      background: white;
      color: var(--success-color, #4caf50);
    }
    .content-modules .module-type-btn.content-module {
      border: 1px solid var(--divider-color);
    }
    .content-modules .module-type-btn.content-module:hover {
      border-color: var(--primary-color);
      background: var(--primary-color);
      color: var(--text-primary-color, white);
    }
    .content-modules .module-type-btn.content-module:hover .module-title,
    .content-modules .module-type-btn.content-module:hover .module-description {
      color: var(--text-primary-color, white) !important;
    }
    .search-bar-container {
      padding: 16px;
      background: var(--secondary-background-color);
      border-radius: 8px;
      margin-bottom: 16px;
    }
    .search-bar {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      background: var(--card-background-color);
      border: 2px solid var(--divider-color);
      border-radius: 8px;
      transition: all 0.2s;
    }
    .search-bar:focus-within {
      border-color: var(--primary-color);
    }
    .search-bar ha-icon {
      color: var(--secondary-text-color);
      --mdc-icon-size: 20px;
      flex-shrink: 0;
    }
    .search-bar input {
      flex: 1;
      border: none;
      background: none;
      outline: none;
      font-size: 14px;
      font-family: inherit;
      color: var(--primary-text-color);
    }
    /* The bar itself shows focus (:focus-within), so the input needs no ring
       of its own; two rings read as a doubled border. */
    .search-bar input:focus,
    .search-bar input:focus-visible {
      outline: none !important;
    }
    .search-bar input::placeholder {
      color: var(--secondary-text-color);
      opacity: 0.7;
    }
    .clear-search-btn {
      padding: 4px;
      background: transparent;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
    }
    .clear-search-btn:hover {
      background: var(--divider-color);
    }
    .clear-search-btn ha-icon {
      --mdc-icon-size: 18px;
    }
    .search-results-container {
      padding: 16px;
    }
    .search-results-header {
      margin-bottom: 16px;
      padding: 8px 12px;
      background: var(--secondary-background-color);
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      color: var(--secondary-text-color);
    }
    .search-results-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .search-result-item {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px;
      background: var(--card-background-color);
      border: 2px solid var(--divider-color);
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s;
    }
    .search-result-item:hover {
      border-color: var(--primary-color);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      transform: translateY(-2px);
    }
    .search-result-item.locked {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .search-result-item.locked:hover {
      border-color: var(--divider-color);
      transform: none;
    }
    .search-result-icon {
      width: 48px;
      height: 48px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--primary-color);
      color: var(--text-primary-color, white);
      border-radius: 8px;
      flex-shrink: 0;
    }
    .search-result-icon ha-icon {
      --mdc-icon-size: 28px;
    }
    .search-result-content {
      flex: 1;
      min-width: 0;
    }
    .search-result-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 6px;
      gap: 12px;
    }
    .search-result-title {
      font-size: 15px;
      font-weight: 600;
      color: var(--primary-text-color);
    }
    .search-result-tier {
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      flex-shrink: 0;
    }
    .search-result-tier.standard {
      background: var(--primary-color);
      color: var(--text-primary-color, white);
    }
    .search-result-tier.pro {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }
    .search-result-description {
      font-size: 13px;
      color: var(--secondary-text-color);
      margin: 0;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .add-icon,
    .lock-icon {
      --mdc-icon-size: 24px;
      flex-shrink: 0;
      color: var(--primary-color);
    }
    .lock-icon {
      color: var(--secondary-text-color);
    }
    .search-results-empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 60px 20px;
      text-align: center;
    }
    .search-results-empty ha-icon {
      --mdc-icon-size: 64px;
      color: var(--secondary-text-color);
      opacity: 0.5;
      margin-bottom: 16px;
    }
    .search-results-empty p {
      font-size: 15px;
      color: var(--secondary-text-color);
      margin: 0 0 20px 0;
    }
    .clear-search-btn-large {
      padding: 12px 24px;
      background: var(--primary-color);
      color: var(--text-primary-color, white);
      border: none;
      border-radius: 8px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      font-family: inherit;
    }
    .clear-search-btn-large:hover {
      background: var(--primary-color-hover);
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    }
    /* Phones: keep the Standard/PRO switch, search and view toggle to two
       short rows so modules start near the top of the sheet. */
    @media (max-width: 600px) {
      .modules-tab-container {
        padding: 8px 0 0;
      }
      .module-type-switch {
        padding: 3px;
        border-radius: 12px;
        margin-bottom: 8px;
      }
      .type-option {
        padding: 8px 10px;
        font-size: 13px;
        gap: 6px;
      }
      .type-option ha-icon {
        --mdc-icon-size: 18px;
      }
      .type-caption {
        display: none;
      }
      .search-bar-container {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0;
        background: none;
        margin-bottom: 12px;
      }
      .search-bar {
        flex: 1;
        min-width: 0;
        padding: 8px 12px;
        gap: 8px;
      }
      .search-bar input {
        min-width: 0;
        font-size: 16px; /* 16px stops iOS zooming the page on focus */
      }
      .density-toggle {
        margin-top: 0;
      }
      .density-btn {
        height: 40px;
        padding: 0 10px;
      }
      .density-label {
        display: none;
      }
    }
  `;
}
