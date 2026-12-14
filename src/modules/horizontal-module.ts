import { TemplateResult, html } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import type { HomeAssistant } from '../ha/types';
import { BaseUltraModule, ModuleMetadata } from './base-module';
import { wrapChildModuleAnimation } from './layout-container-utils';
import { createLazySettings } from './uc-lazy-settings';
import { CardModule, UltraCardConfig } from '../types';
import { getImageUrl } from '../utils/image-upload';
import { getModuleRegistry } from './module-registry';
import { GlobalLogicTab } from '../tabs/global-logic-tab';
import { localize } from '../localize/localize';
import { logicService } from '../services/logic-service';
import { ucCloudAuthService } from '../services/uc-cloud-auth-service';
import { ucModulePreviewService } from '../services/uc-module-preview-service';
import { generateCSSVariables } from '../utils/css-variable-utils';
import { computeBackgroundStyles } from '../utils/uc-color-utils';
import { autoMigrateCardModule } from '../utils/template-migration';
// Use the existing HorizontalModule and VerticalModule interfaces from types
import { HorizontalModule, VerticalModule } from '../types';

// Interactive elements inside child modules that must keep working even when the
// layout container itself has tap/hold/double-tap actions configured. Passed to
// createGestureHandlers as exclude selectors (matched via target.closest()).
// Child modules with their own gesture handlers already stop propagation.
const INTERACTIVE_CHILD_SELECTORS = [
  'button',
  'input',
  'select',
  'textarea',
  'a[href]',
  'ha-switch',
  'ha-slider',
  'ha-control-slider',
  'ha-control-select',
  '[role="button"]',
  '[role="slider"]',
  '[role="switch"]',
];

/**
 * Negative gap is an overlap control. Spreading those children with
 * space-between / space-around makes overlay controls (for example a mode
 * chevron next to a state label) drift apart as the column gets wider.
 */
export function resolveHorizontalMainAxisAlignment(
  alignment: string | undefined,
  gapValue: number
): string | undefined {
  if (gapValue < 0 && (alignment === 'space-between' || alignment === 'space-around')) {
    return 'center';
  }
  return alignment;
}

export function shouldClusterOverlappingHorizontalChildren(gapValue: number): boolean {
  return gapValue < 0;
}

/**
 * space-between + a negative gap is a compensatory hack: the negative gap
 * pulls together items that space-between just pushed apart. Once we cluster
 * those children, applying the same negative gap stacks the chevron on the
 * label. Treat the overlap as 0 in that case; real overlay rows that chose
 * left/center/right keep their negative gap.
 */
export function resolveHorizontalClusterGap(
  alignment: string | undefined,
  gapValue: number
): number {
  if (gapValue < 0 && (alignment === 'space-between' || alignment === 'space-around')) {
    return 0;
  }
  return gapValue;
}

const horizontalSettings = createLazySettings(
  () => import(/* webpackChunkName: "core-settings" */ './settings/horizontal-module-settings'),
  'horizontal settings'
);

export class UltraHorizontalModule extends BaseUltraModule {
  metadata: ModuleMetadata = {
    type: 'horizontal',
    title: 'Horizontal Layout',
    description:
      'Arrange modules in rows with flexible horizontal and vertical alignment and spacing',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:view-column',
    category: 'layout',
    tags: ['layout', 'horizontal', 'vertical', 'alignment', 'container', 'flexbox'],
  };

  /**
   * Same reasoning as UltraVerticalModule — the horizontal module manages all its own
   * design-tab styles in containerStyles / renderPreview so we skip the outer
   * uc-module-design-wrapper to prevent double application of margin/padding.
   */
  override handlesOwnDesignStyles = true;

  createDefault(id?: string, hass?: HomeAssistant): HorizontalModule {
    return {
      id: id || this.generateId('horizontal'),
      type: 'horizontal',
      alignment: 'center', // Default to center alignment for better UX
      vertical_alignment: undefined, // No default - let flexbox work naturally
      gap: 8,
      gap_unit: 'px',
      wrap: false,
      modules: [],
      // Global action configuration
      tap_action: { action: 'nothing' },
      hold_action: { action: 'nothing' },
      double_tap_action: { action: 'nothing' },
      // Logic (visibility) defaults
      display_mode: 'always',
      display_conditions: [],
    };
  }

  preloadSettings(): Promise<void> {
    return horizontalSettings.prefetch();
  }

  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    return horizontalSettings(s =>
      s.renderHorizontalGeneralTab(this, module, hass, config, updateModule)
    );
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const horizontalModule = module as HorizontalModule;
    // Store config and previewContext for child rendering
    (this as any)._currentConfig = config;
    (this as any)._currentPreviewContext = previewContext;
    const lang = hass?.locale?.language || 'en';
    const moduleWithDesign = horizontalModule as any;
    // Merge global design properties over module props for container rendering
    const effective = { ...moduleWithDesign, ...(moduleWithDesign.design || {}) } as any;
    const hasChildren = horizontalModule.modules && horizontalModule.modules.length > 0;
    // Wrapping should use flexbox wrap, not force column mode

    // Filter children hidden by logic up-front so we can detect an entirely-hidden layout
    logicService.setHass(hass);
    const visibleChildren = hasChildren
      ? horizontalModule.modules!.filter(cm => {
          const m: any = cm as any;
          const visibleByModule = logicService.evaluateModuleVisibility(m);
          const visibleByGlobal = logicService.evaluateLogicProperties({
            logic_entity: m?.design?.logic_entity,
            logic_attribute: m?.design?.logic_attribute,
            logic_operator: m?.design?.logic_operator,
            logic_value: m?.design?.logic_value,
          });
          return visibleByModule && visibleByGlobal;
        })
      : [];
    const allChildrenHiddenByLogic = hasChildren && visibleChildren.length === 0;
    const isEditorPreview = previewContext === 'live' || previewContext === 'ha-preview';

    // Container styles for positioning and effects
    const gapUnit: string = (horizontalModule as any).gap_unit || 'rem';
    const isPxUnit = gapUnit === 'px';
    const gapValue =
      horizontalModule.gap !== undefined && horizontalModule.gap !== null
        ? Number(horizontalModule.gap)
        : isPxUnit
          ? 8
          : 0.7;
    // Only use alignment if user explicitly sets it - let flexbox work naturally
    const rawAlign = horizontalModule.alignment;
    const horizontalAlign = resolveHorizontalMainAxisAlignment(rawAlign, gapValue);
    const clusterOverlappingChildren = shouldClusterOverlappingHorizontalChildren(gapValue);
    const layoutGap = resolveHorizontalClusterGap(rawAlign, gapValue);

    // Width: only set if user explicitly controls it, otherwise let flexbox handle sizing naturally
    // Default behavior: fill container (100% width) like WPBakery columns
    const width =
      (effective as any).width !== undefined &&
      (effective as any).width !== null &&
      (effective as any).width !== ''
        ? (effective as any).width
        : undefined; // No default - let flexbox handle it naturally

    // Margin is applied on the inner content container (containerStyles.margin),
    // matching the vertical module so nested spacing behaves identically.

    // When design.background_filter is set the background must be rendered via a ::before
    // pseudo-element so the filter only affects the background without blurring the content.
    const hasBackgroundFilter =
      (effective as any).background_filter && (effective as any).background_filter !== 'none';

    // Use computeBackgroundStyles for consistent background handling (fixes themed colors with opacity)
    // This utility properly sets both 'background' and 'backgroundColor' which ensures
    // CSS variables like var(--ha-card-background) with rgba values render correctly
    const bgResult = hasBackgroundFilter
      ? { styles: {} as Record<string, string> }
      : computeBackgroundStyles({
          color: effective.background_color,
          fallback: 'transparent',
          image: this.getBackgroundImageCSS(effective, hass),
          imageSize: effective.background_size || 'cover',
          imagePosition: effective.background_position || 'center',
          imageRepeat: effective.background_repeat || 'no-repeat',
        });

    // Get border radius from multiple possible sources:
    // 1. design.border_radius (via effective spread)
    // 2. module root border_radius
    // 3. border.radius nested object (from module or design)
    const borderRadiusValue =
      effective.border_radius ||
      moduleWithDesign.border_radius ||
      (effective.border?.radius !== undefined ? effective.border.radius : undefined) ||
      (moduleWithDesign.border?.radius !== undefined ? moduleWithDesign.border.radius : undefined);

    const containerStyles: any = {
      padding: this.getPaddingCSS(effective),
      margin: this.getMarginCSS(effective),
      ...bgResult.styles,
      border:
        effective.border_width ||
        effective.border?.width ||
        effective.border_color ||
        effective.border?.color ||
        (effective.border_style && effective.border_style !== 'none') ||
        (effective.border?.style && effective.border.style !== 'none')
          ? this.getBorderCSS(effective)
          : 'none',
      borderRadius: this.addPixelUnit(borderRadiusValue) || '0',
      // Respect explicit positioning/z-index so the entire row can overlay siblings (e.g., camera)
      // If a z-index is provided but no position, use relative so z-index takes effect
      position: (effective as any).position || ((effective as any).z_index ? 'relative' : 'static'),
      zIndex: (effective as any).z_index || 'auto',
      // background_filter requires isolation so the ::before pseudo-element stays clipped
      ...(hasBackgroundFilter ? { isolation: 'isolate' } : {}),
      // Respect sizing controls from design/global design
      // Only set width if user explicitly controls it, otherwise let flexbox handle sizing
      width: width,
      height: (effective as any).height || undefined,
      maxWidth: (effective as any).max_width || undefined,
      minWidth: (effective as any).min_width || undefined,
      maxHeight: (effective as any).max_height || undefined,
      boxShadow: (effective as any).box_shadow || undefined,
      backdropFilter: (effective as any).backdrop_filter || undefined,
      clipPath: (effective as any).clip_path || undefined,
      display: 'flex',
      // Always use row direction for horizontal layout
      flexDirection: 'row',
      // Only apply justify-content if user explicitly sets alignment
      justifyContent: horizontalAlign ? this.getJustifyContent(horizontalAlign) : undefined,
      // Only use gap for positive values, use negative margins for negative values
      // space-between and space-around handle their own spacing (mirrors vertical module)
      gap:
        gapValue >= 0 && horizontalAlign !== 'space-between' && horizontalAlign !== 'space-around'
          ? `${gapValue}${gapUnit}`
          : '0',
      // Enable wrapping when wrap option is true
      flexWrap: horizontalModule.wrap ? 'wrap' : 'nowrap',
      // Only apply align-items if user explicitly sets vertical alignment
      alignItems: horizontalModule.vertical_alignment
        ? this.getAlignItems(horizontalModule.vertical_alignment)
        : undefined,
      // width is set above via design props with sensible default
      // Allow fully collapsed layouts when designers set 0 padding/margin
      // Only set min-height if explicitly specified by user, otherwise let content determine height
      minHeight: (effective as any).min_height || 'auto',
      // Respect overflow settings from design properties
      // Default to 'hidden' when border-radius is set to clip children to rounded corners
      // Otherwise default to 'visible' for negative margin overlaps
      overflow: (() => {
        const explicitOverflow = (effective as any).overflow;
        // Respect explicit non-visible overflow settings
        if (explicitOverflow && explicitOverflow !== 'visible') {
          return explicitOverflow;
        }
        // If there's a border-radius, use hidden to clip corners
        if (
          borderRadiusValue &&
          String(borderRadiusValue) !== '0' &&
          String(borderRadiusValue) !== '0px'
        ) {
          return 'hidden';
        }
        // Default to visible for negative margin overlaps
        return explicitOverflow || 'visible';
      })(),
      boxSizing: 'border-box',
    };

    // Create gesture handlers using centralized service
    // Service automatically handles nested module editor control exclusion.
    // Interactive elements inside child modules are excluded so the parent
    // action doesn't swallow taps on nested buttons/sliders/toggles.
    const handlers = this.createGestureHandlers(
      horizontalModule.id,
      {
        tap_action: horizontalModule.tap_action,
        hold_action: horizontalModule.hold_action,
        double_tap_action: horizontalModule.double_tap_action,
        entity: (horizontalModule as any).entity,
        module: horizontalModule,
      },
      hass,
      config,
      INTERACTIVE_CHILD_SELECTORS
    );

    // Get hover effect configuration from module design
    const hoverEffect = (horizontalModule as any).design?.hover_effect;
    const hoverEffectClass = this.getHoverEffectClass(module);

    // Build design styles but strip visual-surface properties from the outer wrapper.
    // border, borderRadius, background*, padding, boxShadow, backdropFilter, clipPath and
    // overflow are already applied on the inner .horizontal-preview-content div via
    // containerStyles.  Margin is also stripped — it is handled in containerStyles,
    // matching the vertical module.
    const _allDesignStyles = this.buildDesignStyles(module, hass);
    const VISUAL_SURFACE_PROPS = new Set([
      'border',
      'borderRadius',
      'padding',
      'paddingTop',
      'paddingBottom',
      'paddingLeft',
      'paddingRight',
      'background',
      'backgroundColor',
      'backgroundImage',
      'backgroundSize',
      'backgroundPosition',
      'backgroundRepeat',
      'boxShadow',
      'backdropFilter',
      'webkitBackdropFilter',
      'clipPath',
      'overflow',
      'isolation',
      'filter',
      'margin',
      'marginTop',
      'marginBottom',
      'marginLeft',
      'marginRight',
    ]);
    const _wrapperOnlyStyles = Object.fromEntries(
      Object.entries(_allDesignStyles).filter(([k]) => !VISUAL_SURFACE_PROPS.has(k))
    ) as Record<string, string | undefined>;
    const designStyles = this.buildStyleString(_wrapperOnlyStyles);

    // Design-tab box shadow (box_shadow_h/v/blur/spread/color) is stripped from the
    // outer wrapper above, so apply it on the inner surface where background/border
    // render. Legacy `box_shadow` (already in containerStyles) remains the fallback.
    if (_allDesignStyles.boxShadow) {
      containerStyles.boxShadow = _allDesignStyles.boxShadow;
    }

    // Extract CSS variable prefix for Shadow DOM styling
    const cssVarPrefix = (horizontalModule as any).design?.css_variable_prefix;

    // Apply CSS variables if prefix is provided (allows Shadow DOM override)
    if (cssVarPrefix) {
      const cssVars = generateCSSVariables(cssVarPrefix, (horizontalModule as any).design);
      Object.assign(containerStyles, cssVars);
    }

    // When background_filter is set, inject CSS variables for the ::before pseudo-element
    if (hasBackgroundFilter) {
      const bgImageCSS = this.getBackgroundImageCSS(effective, hass);
      if (bgImageCSS && bgImageCSS !== 'none') {
        containerStyles['--bg-image'] = bgImageCSS;
      }
      if (effective.background_color) {
        containerStyles['--bg-color'] = effective.background_color;
      }
      containerStyles['--bg-size'] = effective.background_size || 'cover';
      containerStyles['--bg-position'] = effective.background_position || 'center';
      containerStyles['--bg-repeat'] = effective.background_repeat || 'no-repeat';
      containerStyles['--bg-filter'] = (effective as any).background_filter;
      if (!containerStyles.position || containerStyles.position === 'static') {
        containerStyles.position = 'relative';
      }
    }

    // Check if actions are configured
    const hasActions =
      (horizontalModule.tap_action && horizontalModule.tap_action.action !== 'nothing') ||
      (horizontalModule.hold_action && horizontalModule.hold_action.action !== 'nothing') ||
      (horizontalModule.double_tap_action &&
        horizontalModule.double_tap_action.action !== 'nothing');

    // When every child is hidden by logic, render nothing on the dashboard so no
    // blank container (padding/border/background) is left behind. Editor previews
    // still show an informative empty state below.
    if (allChildrenHiddenByLogic && !isEditorPreview) {
      return html``;
    }

    return this.wrapWithAnimation(
      html`
        <style>
          ${this.getStyles()}
        </style>
        <div
          class="horizontal-module-preview"
          style="${designStyles}; ${
            containerStyles.width ? `width: ${containerStyles.width};` : ''
          }"
        >
          <div
            class="horizontal-preview-content ${hoverEffectClass}"
            style="${this.styleObjectToCss(containerStyles)}; cursor: ${
              hasActions ? 'pointer' : 'default'
            }; ${hasActions ? 'pointer-events: auto;' : ''}"
            data-wrap=${horizontalModule.wrap ? 'true' : 'false'}
            @pointerdown=${hasActions ? handlers.onPointerDown : null}
            @pointermove=${hasActions ? handlers.onPointerMove : null}
            @pointerup=${hasActions ? handlers.onPointerUp : null}
            @pointercancel=${hasActions ? handlers.onPointerCancel : null}
            @pointerleave=${hasActions ? handlers.onPointerLeave : null}
          >
            ${
              visibleChildren.length > 0
                ? (() => {
                    return repeat(
                      visibleChildren,
                      cm => cm.id || cm.type,
                      (rawChildModule, index) => {
                        const childModule = this.releaseStockCameraMaxWidth(rawChildModule);
                        const childMargin =
                          layoutGap < 0 && index > 0 ? `0 0 0 ${layoutGap}${gapUnit}` : '0';
                        const isNegativeGap = layoutGap < 0;

                        const layoutShouldGrow =
                          !clusterOverlappingChildren && horizontalModule.alignment === 'justify';
                        const childShouldGrow =
                          !clusterOverlappingChildren &&
                          this.childShouldFillAvailableSpace(childModule);

                        const childPreferredWidth =
                          !layoutShouldGrow && !childShouldGrow && !clusterOverlappingChildren
                            ? this.getChildPreferredWidth(childModule)
                            : null;

                        const fluidMediaFlex =
                          !layoutShouldGrow &&
                          !childShouldGrow &&
                          !clusterOverlappingChildren &&
                          !childPreferredWidth
                            ? this.getFluidMediaFlex(childModule)
                            : null;

                        const flexSegments = [
                          layoutShouldGrow ? 'flex-grow: 1; flex-shrink: 1; flex-basis: 0;' : '',
                          childShouldGrow
                            ? 'flex-grow: 1; flex-shrink: 1; flex-basis: auto; min-width: 10%;'
                            : '',
                          clusterOverlappingChildren
                            ? 'flex: 0 0 auto; width: max-content; max-width: 100%;'
                            : '',
                          !layoutShouldGrow && !childShouldGrow && childPreferredWidth
                            ? `flex: 0 0 ${childPreferredWidth}; max-width: ${childPreferredWidth}; width: ${childPreferredWidth};`
                            : '',
                          fluidMediaFlex || '',
                        ].filter(Boolean);

                        const baseStyles = `
                      overflow: visible;
                      ${flexSegments.join(' ')}
                      box-sizing: border-box;
                      margin: ${childMargin};
                    `;
                        const negativeGapStyles = isNegativeGap
                          ? 'padding: 0; border: none; background: transparent;'
                          : '';

                        return html`
                          <div
                            class="child-module-preview ${isNegativeGap ? 'negative-gap' : ''} ${clusterOverlappingChildren ? 'uc-overlap-child' : ''}"
                            data-flex-constrained="${childPreferredWidth ? 'true' : 'false'}"
                            style="${baseStyles} ${negativeGapStyles}"
                          >
                            ${this._renderChildModulePreview(
                              childModule,
                              hass,
                              moduleWithDesign,
                              (this as any)._currentConfig,
                              (this as any)._currentPreviewContext
                            )}
                          </div>
                        `;
                      }
                    );
                  })()
                : html`
                    <div class="empty-layout-message">
                      ${
                        allChildrenHiddenByLogic
                          ? html`
                              <span
                                >${localize(
                                  'editor.horizontal.empty.all_hidden',
                                  lang,
                                  'All modules hidden by logic'
                                )}</span
                              >
                              <small
                                >${localize(
                                  'editor.horizontal.empty.all_hidden_desc',
                                  lang,
                                  'Every module in this layout is hidden by its display conditions'
                                )}</small
                              >
                            `
                          : html`
                              <span
                                >${localize(
                                  'editor.horizontal.empty.no_modules',
                                  lang,
                                  'No modules added yet'
                                )}</span
                              >
                              <small
                                >${localize(
                                  'editor.horizontal.empty.add_modules',
                                  lang,
                                  'Add modules in the layout builder to see them here'
                                )}</small
                              >
                            `
                      }
                    </div>
                  `
            }
          </div>
        </div>
      `,
      module,
      hass
    );
  }

  private _renderChildModulePreview(
    childModule: CardModule,
    hass: HomeAssistant,
    layoutDesign?: any,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    // Apply layout design properties to child modules by creating a merged module
    let moduleToRender = childModule;

    if (layoutDesign) {
      moduleToRender = this.applyLayoutDesignToChild(childModule, layoutDesign);
    }

    // Pass the horizontal layout's alignment to child modules if they don't have their own.
    // Only cross-axis-safe values are inherited: distribution modes like
    // 'space-between'/'space-around' describe how the parent spaces its children and are
    // invalid as a child's own content alignment, so they must not leak down.
    const INHERITABLE_ALIGNMENTS = ['left', 'center', 'right', 'justify'];
    const horizontalModule = layoutDesign as any;
    if (
      horizontalModule &&
      horizontalModule.alignment &&
      INHERITABLE_ALIGNMENTS.includes(horizontalModule.alignment)
    ) {
      const childAsAny = moduleToRender as any;
      // Only override child alignment if it's not explicitly set
      if (!childAsAny.alignment) {
        childAsAny.alignment = horizontalModule.alignment;
      }
    }

    // Respect logic visibility for child modules (same rules as top-level)
    logicService.setHass(hass);
    const childWithDesign: any = moduleToRender as any;
    const shouldShow = logicService.evaluateModuleVisibility(childWithDesign);
    const globalLogicVisible = logicService.evaluateLogicProperties({
      logic_entity: childWithDesign?.design?.logic_entity,
      logic_attribute: childWithDesign?.design?.logic_attribute,
      logic_operator: childWithDesign?.design?.logic_operator,
      logic_value: childWithDesign?.design?.logic_value,
    });

    if (!shouldShow || !globalLogicVisible) {
      return html``;
    }

    // Check if this is a pro module and if user has access (imported from ultra-card.ts logic)
    const registry = getModuleRegistry();
    const moduleHandler = registry.getModule(moduleToRender.type);

    if (!moduleHandler) {
      return ucModulePreviewService.renderModuleLoadingState(moduleToRender);
    }

    // Check Pro access for child modules
    const isProModule =
      moduleHandler.metadata?.tags?.includes('pro') ||
      moduleHandler.metadata?.tags?.includes('premium') ||
      false;

    // Check for Pro access using the same logic as ultra-card.ts
    let hasProAccess = false;
    const integrationUser = ucCloudAuthService.checkIntegrationAuth(hass);
    if (
      integrationUser?.subscription?.tier === 'pro' &&
      integrationUser?.subscription?.status === 'active'
    ) {
      hasProAccess = true;
    } else if (ucCloudAuthService.isAuthenticated()) {
      const cloudUser = ucCloudAuthService.getCurrentUser();
      if (cloudUser?.subscription?.tier === 'pro' && cloudUser?.subscription?.status === 'active') {
        hasProAccess = true;
      }
    }

    const shouldShowProOverlay = isProModule && !hasProAccess;

    if (moduleHandler) {
      const migratedChild = autoMigrateCardModule(moduleToRender);
      const moduleContent = moduleHandler.renderPreview(
        migratedChild,
        hass,
        config,
        previewContext
      );

      // If this is a pro module and user doesn't have access, show overlay
      if (shouldShowProOverlay) {
        return html`
          <div class="pro-module-locked" style="position: relative;">
            ${moduleContent}
            <div
              class="pro-module-overlay"
              style="
              position: absolute;
              top: 0;
              left: 0;
              right: 0;
              bottom: 0;
              background: rgba(0, 0, 0, 0.8);
              backdrop-filter: blur(8px);
              display: flex;
              align-items: center;
              justify-content: center;
              border-radius: var(--uc-r-12, 12px);
              z-index: 10;
            "
            >
              <div
                class="pro-module-message"
                style="
                text-align: center;
                color: white;
                padding: 6px;
                max-width: 95%;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 4px;
              "
              >
                <ha-icon icon="mdi:lock" style="font-size: 20px; flex-shrink: 0;"></ha-icon>
                <div
                  style="font-size: 11px; font-weight: 600; line-height: 1.2; white-space: nowrap;"
                >
                  Pro Module
                </div>
                <div style="font-size: 9px; opacity: 0.8; line-height: 1.2; display: none;">
                  Login to view
                </div>
              </div>
            </div>
          </div>
        `;
      }

      return wrapChildModuleAnimation(moduleToRender, hass, moduleContent);
    }

    // Fallback for unknown module types
    return html`
      <div class="unknown-child-module">
        <ha-icon icon="mdi:help-circle"></ha-icon>
        <span>Unknown Module: ${moduleToRender.type}</span>
      </div>
    `;
  }

  /**
   * Apply layout module design properties to child modules
   * Layout properties override child module properties
   */
  private applyLayoutDesignToChild(childModule: CardModule, layoutDesign: any): CardModule {
    const mergedModule = { ...childModule } as any;

    // ── Margin zeroing ──────────────────────────────────────────────────────
    // Inside a horizontal layout the parent gap controls spacing between
    // children.  Modules with migrated design.margin_* values keep them,
    // but children without explicit margins stay at 0 so gap is the sole
    // spacing source.
    const childDesign = (childModule as any).design || {};
    const hasExplicitMargin =
      childDesign.margin_top !== undefined ||
      childDesign.margin_bottom !== undefined ||
      childDesign.margin_left !== undefined ||
      childDesign.margin_right !== undefined ||
      (childModule as any).margin_top !== undefined ||
      (childModule as any).margin_bottom !== undefined ||
      (childModule as any).margin_left !== undefined ||
      (childModule as any).margin_right !== undefined;

    if (!hasExplicitMargin) {
      mergedModule.margin_top = '0';
      mergedModule.margin_bottom = '0';
      mergedModule.margin_left = '0';
      mergedModule.margin_right = '0';
    }
    // ── End margin zeroing ──────────────────────────────────────────────────

    // Apply text properties if they exist in layout design
    if (layoutDesign.color) mergedModule.color = layoutDesign.color;
    if (layoutDesign.font_size) mergedModule.font_size = layoutDesign.font_size;
    if (layoutDesign.font_family) mergedModule.font_family = layoutDesign.font_family;
    if (layoutDesign.font_weight) mergedModule.font_weight = layoutDesign.font_weight;
    if (layoutDesign.text_align) mergedModule.text_align = layoutDesign.text_align;
    if (layoutDesign.line_height) mergedModule.line_height = layoutDesign.line_height;
    if (layoutDesign.letter_spacing) mergedModule.letter_spacing = layoutDesign.letter_spacing;
    if (layoutDesign.text_transform) mergedModule.text_transform = layoutDesign.text_transform;
    if (layoutDesign.font_style) mergedModule.font_style = layoutDesign.font_style;
    if (layoutDesign.white_space) mergedModule.white_space = layoutDesign.white_space;

    // Do NOT propagate container background styling to children.
    // Backgrounds belong to the container surface. If we pass them down,
    // child modules (e.g., icons) get their own backgrounds unintentionally.
    // Keeping children transparent allows the container background to show
    // through naturally without overwriting child design.
    // Intentionally skip: background_color, background_image, backdrop_filter

    // IMPORTANT: Do not propagate container sizing/spacing/positioning to children.
    // These cause double-negative margins and width constraints on child modules.
    // Intentionally skip width/height/max/min, margins, padding, absolute offsets, z-index, etc.

    // Do NOT propagate borders to children. Border radii and borders define the
    // container shape; copying them to children causes double rounding and
    // visual artifacts. Children should control their own borders.
    // Intentionally skip: border_radius, border_style, border_width, border_color

    // Allow text shadows/box shadows to pass through for consistent style
    if (layoutDesign.text_shadow_h) mergedModule.text_shadow_h = layoutDesign.text_shadow_h;
    if (layoutDesign.text_shadow_v) mergedModule.text_shadow_v = layoutDesign.text_shadow_v;
    if (layoutDesign.text_shadow_blur)
      mergedModule.text_shadow_blur = layoutDesign.text_shadow_blur;
    if (layoutDesign.text_shadow_color)
      mergedModule.text_shadow_color = layoutDesign.text_shadow_color;
    if (layoutDesign.box_shadow_h) mergedModule.box_shadow_h = layoutDesign.box_shadow_h;
    if (layoutDesign.box_shadow_v) mergedModule.box_shadow_v = layoutDesign.box_shadow_v;
    if (layoutDesign.box_shadow_blur) mergedModule.box_shadow_blur = layoutDesign.box_shadow_blur;
    if (layoutDesign.box_shadow_spread)
      mergedModule.box_shadow_spread = layoutDesign.box_shadow_spread;
    if (layoutDesign.box_shadow_color)
      mergedModule.box_shadow_color = layoutDesign.box_shadow_color;

    // Skip propagating overflow/clip-path to avoid clipping child interactions

    // Apply animation properties
    if (layoutDesign.animation_type) mergedModule.animation_type = layoutDesign.animation_type;
    if (layoutDesign.animation_entity)
      mergedModule.animation_entity = layoutDesign.animation_entity;
    if (layoutDesign.animation_trigger_type)
      mergedModule.animation_trigger_type = layoutDesign.animation_trigger_type;
    if (layoutDesign.animation_attribute)
      mergedModule.animation_attribute = layoutDesign.animation_attribute;
    if (layoutDesign.animation_state) mergedModule.animation_state = layoutDesign.animation_state;
    if (layoutDesign.intro_animation) mergedModule.intro_animation = layoutDesign.intro_animation;
    if (layoutDesign.outro_animation) mergedModule.outro_animation = layoutDesign.outro_animation;
    if (layoutDesign.animation_duration)
      mergedModule.animation_duration = layoutDesign.animation_duration;
    if (layoutDesign.animation_delay) mergedModule.animation_delay = layoutDesign.animation_delay;
    if (layoutDesign.animation_timing)
      mergedModule.animation_timing = layoutDesign.animation_timing;

    // NOTE: We intentionally do NOT inherit alignment from parent to child layout modules.
    // The child module's alignment controls its own internal content distribution (e.g., left/center/right/justify).
    // The parent's alignment controls the parent's own content distribution, which is a different concept.
    // Inheriting these would incorrectly override the child's own alignment settings and break features like negative gap.

    return mergedModule;
  }

  // Explicit Logic tab renderer (some editors call this directly)
  renderLogicTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    return GlobalLogicTab.render(module as any, hass, updates => updateModule(updates));
  }

  override validate(module: CardModule): { valid: boolean; errors: string[] } {
    const baseValidation = super.validate(module);
    const horizontalModule = module as HorizontalModule;
    const errors = [...baseValidation.errors];

    // Gap validation removed - users can set any value they want

    // Validate vertical alignment value
    if (
      horizontalModule.vertical_alignment &&
      !['top', 'center', 'bottom', 'stretch', 'baseline'].includes(
        horizontalModule.vertical_alignment
      )
    ) {
      errors.push('Vertical alignment must be one of: top, center, bottom, stretch, baseline');
    }

    // Note: Nesting depth validation removed - users can nest layouts as deep as they want

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  private childShouldFillAvailableSpace(childModule: CardModule): boolean {
    // Any child module with alignment "justify" should fill available horizontal space
    const childAsAny = childModule as any;
    if (childAsAny.alignment === 'justify') {
      return true;
    }

    if (childModule.type === 'separator') {
      const separator = childModule as any;
      const orientation = separator.orientation || 'horizontal';

      if (orientation === 'vertical') {
        return false;
      }

      const sizeCandidates = [
        separator.width_percent,
        separator.width,
        separator?.design?.width,
        separator?.design?.width_percent,
      ];

      for (const candidate of sizeCandidates) {
        if (candidate === undefined || candidate === null || candidate === '') {
          continue;
        }

        const normalized = this.normalizeSizeValue(candidate);

        if (!normalized) {
          continue;
        }

        if (normalized.unit === '%') {
          if (normalized.value >= 100) {
            return true;
          }
        } else if (normalized.unit === 'px') {
          // Explicit pixel width - treat as fixed-sized spacer
          return false;
        }
      }

      // Default separator width is 100%, so grow when no explicit width is provided
      const hasExplicitWidth =
        separator.width_percent !== undefined ||
        separator.width !== undefined ||
        (separator.design &&
          (separator.design.width !== undefined || separator.design.width_percent !== undefined));

      return !hasExplicitWidth;
    }

    if (childModule.type === 'bar') {
      const bar = childModule as any;

      const widthCandidates = [
        bar?.design?.width,
        bar?.design?.width_percent,
        bar?.width,
        bar?.width_percent,
      ];
      const explicitWidthValue = widthCandidates.find(
        candidate =>
          candidate !== undefined && candidate !== null && String(candidate).trim() !== ''
      );

      if (explicitWidthValue !== undefined && explicitWidthValue !== null) {
        const normalizedExplicit = this.normalizeSizeValue(explicitWidthValue);

        if (normalizedExplicit) {
          if (normalizedExplicit.unit === '%' && normalizedExplicit.value >= 100) {
            const maxWidthCandidate = bar?.design?.max_width ?? bar?.max_width;
            const normalizedMaxWidth =
              maxWidthCandidate !== undefined &&
              maxWidthCandidate !== null &&
              String(maxWidthCandidate).trim() !== ''
                ? this.normalizeSizeValue(maxWidthCandidate)
                : null;

            if (!normalizedMaxWidth) {
              return true;
            }

            if (normalizedMaxWidth.unit === '%' && normalizedMaxWidth.value >= 100) {
              return true;
            }

            return false;
          }

          return false;
        }
      }

      const normalizedBarWidth = this.normalizeSizeValue(
        bar.bar_width !== undefined && bar.bar_width !== null ? bar.bar_width : 100
      );

      if (!normalizedBarWidth) {
        return true;
      }

      if (normalizedBarWidth.unit === '%' && normalizedBarWidth.value >= 100) {
        const maxWidthCandidate = bar?.design?.max_width ?? bar?.max_width;
        const normalizedMaxWidth =
          maxWidthCandidate !== undefined &&
          maxWidthCandidate !== null &&
          String(maxWidthCandidate).trim() !== ''
            ? this.normalizeSizeValue(maxWidthCandidate)
            : null;

        if (!normalizedMaxWidth) {
          return true;
        }

        if (normalizedMaxWidth.unit === '%' && normalizedMaxWidth.value >= 100) {
          return true;
        }

        return false;
      }

      return false;
    }

    return false;
  }

  /**
   * Cameras, maps, radar, camera grids and stacks size themselves to their parent and have no
   * content width of their own (the media is absolutely positioned inside an aspect-ratio box).
   * A flex item sized by its content therefore collapses to 0px and the module vanishes. Give
   * them a real basis to grow from, so they share the row and wrap onto their own line when it
   * gets too narrow. A fixed design width (e.g. 320px) already gives them a size, so leave
   * those alone.
   */
  private getFluidMediaFlex(childModule: CardModule): string | null {
    const child = childModule as any;
    const fluidTypes = ['camera', 'camera_grid', 'map', 'rain_radar', 'stack'];
    if (!fluidTypes.includes(childModule.type)) {
      return null;
    }

    const designWidth = child?.design?.width;
    const hasWidth =
      designWidth !== undefined && designWidth !== null && String(designWidth).trim() !== '';
    // Without a design width the camera falls back to its own pixel width.
    if (!hasWidth && childModule.type === 'camera') {
      return null;
    }
    if (hasWidth && /^\s*[\d.]+\s*(px|em|rem|vw|vh)\s*$/i.test(String(designWidth))) {
      return null;
    }

    const maxWidth = child?.design?.max_width;
    const maxWidthCss =
      maxWidth !== undefined && maxWidth !== null && String(maxWidth).trim() !== ''
        ? `max-width: min(${/^[\d.]+$/.test(String(maxWidth).trim()) ? `${maxWidth}px` : maxWidth}, 100%);`
        : 'max-width: 100%;';

    return `flex: 1 1 240px; min-width: 0; ${maxWidthCss}`;
  }

  /**
   * New Camera modules start with a 500px max width so a lone camera doesn't blow up on a wide
   * dashboard. Side by side in a row that cap is what stops two cameras from filling the row:
   * on anything wider than about 1,000px they stop at 500px each and leave empty space. Inside
   * a Horizontal layout the row already sizes them, so drop that stock cap. Any other max width
   * the user typed is kept.
   */
  private releaseStockCameraMaxWidth(childModule: CardModule): CardModule {
    if (childModule.type !== 'camera') {
      return childModule;
    }
    type Capped = CardModule & { max_width?: unknown; design?: Record<string, unknown> };
    const child = childModule as Capped;
    const isStock = (v: unknown) => typeof v === 'string' && v.trim().toLowerCase() === '500px';
    const designCap = isStock(child.design?.max_width);
    const rootCap = isStock(child.max_width);
    if (!designCap && !rootCap) {
      return childModule;
    }
    const released: Capped = { ...child };
    if (designCap) {
      released.design = { ...child.design, max_width: '' };
    }
    if (rootCap) {
      released.max_width = '';
    }
    return released;
  }

  private getChildPreferredWidth(childModule: CardModule): string | null {
    if (childModule.type === 'bar') {
      const bar = childModule as any;

      const widthCandidates = [
        bar?.design?.width,
        bar?.design?.width_percent,
        bar?.width,
        bar?.width_percent,
      ];

      for (const candidate of widthCandidates) {
        if (candidate === undefined || candidate === null || String(candidate).trim() === '') {
          continue;
        }

        const normalized = this.normalizeSizeValue(candidate);
        if (!normalized) {
          continue;
        }

        if (normalized.unit === '%' && normalized.value < 100) {
          const clamped = Math.max(1, Math.min(100, normalized.value));
          return `${clamped}%`;
        }

        if (normalized.unit === 'px') {
          return `${Math.max(0, normalized.value)}px`;
        }
      }

      const normalizedBarWidth = this.normalizeSizeValue(bar.bar_width ?? 100);
      if (normalizedBarWidth) {
        if (normalizedBarWidth.unit === '%' && normalizedBarWidth.value < 100) {
          const clamped = Math.max(1, Math.min(100, normalizedBarWidth.value));
          return `${clamped}%`;
        }

        if (normalizedBarWidth.unit === 'px') {
          return `${Math.max(0, normalizedBarWidth.value)}px`;
        }
      }
    }

    if (childModule.type === 'separator') {
      const separator = childModule as any;

      // Check design width first
      const widthCandidates = [separator?.design?.width, separator?.width_percent];

      for (const candidate of widthCandidates) {
        if (candidate === undefined || candidate === null || String(candidate).trim() === '') {
          continue;
        }

        const normalized = this.normalizeSizeValue(candidate);
        if (!normalized) {
          continue;
        }

        if (normalized.unit === '%' && normalized.value < 100) {
          const clamped = Math.max(1, Math.min(100, normalized.value));
          return `${clamped}%`;
        }

        if (normalized.unit === 'px') {
          return `${Math.max(0, normalized.value)}px`;
        }
      }
    }

    return null;
  }

  private normalizeSizeValue(value: string | number): { value: number; unit: '%' | 'px' } | null {
    if (typeof value === 'number') {
      return { value, unit: '%' };
    }

    const str = String(value).trim();

    if (!str) {
      return null;
    }

    if (str.endsWith('%')) {
      const numeric = parseFloat(str.slice(0, -1));
      return Number.isNaN(numeric) ? null : { value: numeric, unit: '%' };
    }

    if (str.endsWith('px')) {
      const numeric = parseFloat(str.slice(0, -2));
      return Number.isNaN(numeric) ? null : { value: numeric, unit: 'px' };
    }

    const numeric = parseFloat(str);
    return Number.isNaN(numeric) ? null : { value: numeric, unit: '%' };
  }

  private getPaddingCSS(moduleWithDesign: any): string {
    // Layout containers should have no default padding - only apply if explicitly set
    return moduleWithDesign.padding_top ||
      moduleWithDesign.padding_bottom ||
      moduleWithDesign.padding_left ||
      moduleWithDesign.padding_right
      ? `${this.addPixelUnit(moduleWithDesign.padding_top) || '0px'} ${this.addPixelUnit(moduleWithDesign.padding_right) || '0px'} ${this.addPixelUnit(moduleWithDesign.padding_bottom) || '0px'} ${this.addPixelUnit(moduleWithDesign.padding_left) || '0px'}`
      : '0';
  }

  private getMarginCSS(moduleWithDesign: any): string {
    return moduleWithDesign.margin_top ||
      moduleWithDesign.margin_bottom ||
      moduleWithDesign.margin_left ||
      moduleWithDesign.margin_right
      ? `${this.addPixelUnit(moduleWithDesign.margin_top) || '0'} ${this.addPixelUnit(moduleWithDesign.margin_right) || '0'} ${this.addPixelUnit(moduleWithDesign.margin_bottom) || '0'} ${this.addPixelUnit(moduleWithDesign.margin_left) || '0'}`
      : '0';
  }

  private getBackgroundCSS(moduleWithDesign: any): string {
    return moduleWithDesign.background_color || 'transparent';
  }

  private getBackgroundImageCSS(moduleWithDesign: any, hass: HomeAssistant): string {
    if (
      !moduleWithDesign.background_image_type ||
      moduleWithDesign.background_image_type === 'none'
    ) {
      // Fallback to legacy background_image if present
      if (moduleWithDesign.background_image) {
        return `url("${moduleWithDesign.background_image}")`;
      }
      return 'none';
    }

    switch (moduleWithDesign.background_image_type) {
      case 'upload': {
        if (moduleWithDesign.background_image) {
          const resolved = getImageUrl(hass, moduleWithDesign.background_image);
          return `url("${resolved}")`;
        }
        break;
      }
      case 'url': {
        if (moduleWithDesign.background_image) {
          return `url("${moduleWithDesign.background_image}")`;
        }
        break;
      }

      case 'entity':
        if (
          moduleWithDesign.background_image_entity &&
          hass?.states[moduleWithDesign.background_image_entity]
        ) {
          const entityState = hass.states[moduleWithDesign.background_image_entity];
          let imageUrl = '';

          if (entityState.attributes?.entity_picture) {
            imageUrl = entityState.attributes.entity_picture;
          } else if (entityState.attributes?.image) {
            imageUrl = entityState.attributes.image;
          } else if (entityState.state && typeof entityState.state === 'string') {
            if (entityState.state.startsWith('/') || entityState.state.startsWith('http')) {
              imageUrl = entityState.state;
            }
          }

          if (imageUrl) {
            const resolved = getImageUrl(hass, imageUrl);
            return `url("${resolved}")`;
          }
        }
        break;
    }

    return 'none';
  }

  private getBorderCSS(moduleWithDesign: any): string {
    // Support both flat properties (legacy) and nested border object (current editor format)
    const width = moduleWithDesign.border_width ?? moduleWithDesign.border?.width;
    const style = moduleWithDesign.border_style ?? moduleWithDesign.border?.style ?? 'solid';
    const color = moduleWithDesign.border_color ?? moduleWithDesign.border?.color ?? 'transparent';
    const hasStyle = style && style !== 'none';
    const resolvedWidth = this.addPixelUnit(String(width ?? '')) || (hasStyle ? '1px' : '0');
    return `${resolvedWidth} ${style} ${color}`;
  }

  private getJustifyContent(alignment: string): string {
    switch (alignment) {
      case 'left':
        return 'flex-start';
      case 'center':
        return 'center';
      case 'right':
        return 'flex-end';
      case 'space-between':
        return 'space-between';
      case 'space-around':
        return 'space-around';
      case 'justify':
        return 'space-between';
      default:
        return 'flex-start';
    }
  }

  private getAlignItems(verticalAlignment: string): string {
    switch (verticalAlignment) {
      case 'top':
        return 'flex-start';
      case 'center':
        return 'center';
      case 'bottom':
        return 'flex-end';
      case 'stretch':
        return 'stretch';
      case 'baseline':
        return 'baseline';
      default:
        return 'flex-start';
    }
  }

  getStyles(): string {
    return `
      /* Horizontal Module Styles */
      .horizontal-module-preview {
        /* Let flexbox handle width naturally - no forced width */
        /* No forced min-height - let content and user design properties control height */
      }

      .horizontal-preview-content {
        background: transparent;
        border-radius: var(--uc-r-6, 6px);
        border: none;
        transition: all 0.2s ease;
        position: relative;
      }

      /* Background-filter pseudo-element — filters only the background, not the content */
      .horizontal-preview-content[style*="--bg-filter"]::before {
        content: '';
        position: absolute;
        inset: 0;
        background-color: var(--bg-color, transparent);
        background-image: var(--bg-image, none);
        background-size: var(--bg-size, cover);
        background-position: var(--bg-position, center);
        background-repeat: var(--bg-repeat, no-repeat);
        filter: var(--bg-filter);
        border-radius: inherit;
        z-index: -1;
        pointer-events: none;
      }

      /* Child modules keep their pointer events even when the container has actions.
         Interactive child elements are excluded from the container gesture handlers
         (see INTERACTIVE_CHILD_SELECTORS) so both parent actions and nested
         buttons/sliders remain usable. */
      .child-module-preview {
        pointer-events: auto;
        background: transparent;
        border: none;
        border-radius: var(--uc-r-4, 4px);
        padding: 0;
        transition: all 0.2s ease, transform 0.3s ease;
        /* Child modules should respect parent container bounds */
        min-height: 0;
        overflow: visible;
        box-sizing: border-box;
      }

      /* Ensure external card wrappers handle scaling properly */
      .child-module-preview:has(.external-card-container) {
        overflow: visible;
        transform-origin: center center;
      }

      .child-module-preview.negative-gap {
        background: transparent !important;
        border: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
      }

      /* Overlapping (negative-gap) rows must shrink-wrap. Child modules default
         to width:100%, which otherwise turns space-between into two stretching
         columns and the overlay controls drift apart as the card gets wider. */
      .child-module-preview.uc-overlap-child {
        flex: 0 0 auto;
        width: max-content;
        max-width: 100%;
        min-width: 0;
      }

      .child-module-preview.uc-overlap-child > *:not(style) {
        width: max-content !important;
        max-width: 100% !important;
        min-width: 0 !important;
        padding: 0 !important;
      }

      /* Info/dropdown roots also force width:100% on nested wrappers. Pierce
         those so Off and the mode chevron sit on their content boxes. */
      .child-module-preview.uc-overlap-child .info-module-container,
      .child-module-preview.uc-overlap-child .info-module-preview,
      .child-module-preview.uc-overlap-child .info-entities,
      .child-module-preview.uc-overlap-child .info-entity-item,
      .child-module-preview.uc-overlap-child .info-entity-clickable,
      .child-module-preview.uc-overlap-child .entity-content,
      .child-module-preview.uc-overlap-child .dropdown-module-container,
      .child-module-preview.uc-overlap-child .dropdown-module-preview,
      .child-module-preview.uc-overlap-child .custom-dropdown,
      .child-module-preview.uc-overlap-child .dropdown-selected {
        width: max-content !important;
        max-width: 100% !important;
        min-width: 0 !important;
        flex: 0 0 auto !important;
      }

      /* Legacy hover effects removed - now handled by new hover effects system */

      .empty-layout-message {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        color: var(--secondary-text-color);
        font-style: italic;
        text-align: center;
        width: 100%;
        padding: 20px;
      }

      .empty-layout-message span {
        font-size: 14px;
        font-weight: 500;
      }

      .empty-layout-message small {
        font-size: 12px;
        opacity: 0.8;
      }

      .unknown-child-module {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px;
        color: var(--secondary-text-color);
        font-style: italic;
      }

      /* Icon modules - let them size naturally, only prevent overflow */
      .child-module-preview .icon-module-preview {
        max-width: 100%;
      }

      .child-module-preview .icon-module-container {
        /* Let flexbox handle sizing naturally */
        max-width: 100%;
      }

      .child-module-preview .bar-module-preview {
        /* Bars expand via flex-grow, only prevent overflow */
        max-width: 100%;
      }

      /* When wrapping is enabled, allow items to shrink naturally */
      /* flex-shrink: 1 is already the default, so we don't need to set it */
      .horizontal-preview-content[data-wrap="true"] .child-module-preview {
        min-width: 0; /* Allow text truncation */
      }

      /* When wrapping is disabled, items can shrink to fit */
      /* flex-shrink: 1 is already the default, so we don't need to set it */
      .horizontal-preview-content:not([data-wrap="true"]) .child-module-preview {
        min-width: 0; /* Allow text truncation */
      }

      /* CRITICAL: Minimal constraints for nested layout modules - prevent overflow only */
      /* Like WPBakery, we only use max-width: 100% to prevent overflow, let flexbox handle sizing */
      .child-module-preview .horizontal-module-preview,
      .child-module-preview .vertical-module-preview,
      .child-module-preview .slider-module {
        max-width: 100%;
        box-sizing: border-box;
      }

      /* Ensure images and media elements don't overflow (like WPBakery does) */
      .child-module-preview img,
      .child-module-preview .image-module-container,
      .child-module-preview .image-module-preview {
        max-width: 100%;
        box-sizing: border-box;
      }

      /* Standard field styling */
      .field-title {
        font-size: 16px !important;
        font-weight: 600 !important;
        
        margin-bottom: 4px !important;
      }

      .field-description {
        font-size: 13px !important;
        color: var(--secondary-text-color) !important;
        margin-bottom: 12px !important;
        opacity: 0.8 !important;
        line-height: 1.4 !important;
      }

      .section-title {
        font-size: 18px !important;
        font-weight: 700 !important;
        color: var(--uc-primary-ink, var(--primary-color)) !important;
        color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)) !important;
        text-transform: uppercase !important;
        letter-spacing: 0.5px !important;
      }

      /* Custom Range Slider Styling */
      :where(input[type="range"]) {
        -webkit-appearance: none;
        appearance: none;
        height: 6px;
        border-radius: var(--uc-r-3, 3px);
        background: var(--disabled-color, rgba(127, 127, 127, 0.3));
        outline: none;
        transition: opacity 0.2s;
      }
      :where(input[type="range"]):focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }

      :where(input[type="range"]):hover {
        opacity: 1;
      }

      :where(input[type="range"])::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--primary-color);
        cursor: pointer;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        transition: all 0.2s ease;
      }

      :where(input[type="range"])::-webkit-slider-thumb:hover {
        transform: scale(1.1);
        box-shadow: 0 3px 6px rgba(0, 0, 0, 0.3);
      }

      :where(input[type="range"])::-moz-range-thumb {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--primary-color);
        cursor: pointer;
        border: none;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        transition: all 0.2s ease;
      }

      :where(input[type="range"])::-moz-range-thumb:hover {
        transform: scale(1.1);
        box-shadow: 0 3px 6px rgba(0, 0, 0, 0.3);
      }

      :where(input[type="range"])::-moz-range-track {
        height: 6px;
        border-radius: var(--uc-r-3, 3px);
        background: var(--disabled-color, rgba(127, 127, 127, 0.3));
        border: none;
      }

      ${BaseUltraModule.getSliderStyles()}
    `;
  }
}
