import { TemplateResult, html } from 'lit';
import type { HomeAssistant } from '../ha/types';
import { BaseUltraModule, ModuleMetadata } from './base-module';
import { createLazySettings } from './uc-lazy-settings';
import { CardModule, ButtonModule, UltraCardConfig } from '../types';
import { GlobalActionsTab } from '../tabs/global-actions-tab';
import { GlobalLogicTab } from '../tabs/global-logic-tab';
import { UltraLinkComponent } from '../components/ultra-link';
import { getImageUrl } from '../utils/image-upload';
import { getControlSurfaceStyles } from '../utils/uc-surface-recipes';
import { resolveThemedModuleStyle } from '../services/uc-theme-service';

const buttonSettings = createLazySettings(
  () => import(/* webpackChunkName: "core-settings" */ './settings/button-module-settings'),
  'button settings'
);

export class UltraButtonModule extends BaseUltraModule {
  metadata: ModuleMetadata = {
    type: 'button',
    title: 'Button',
    description: 'Interactive buttons with actions',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:gesture-tap-button',
    category: 'interactive',
    tags: ['button', 'action', 'click', 'interactive'],
  };

  createDefault(id?: string, hass?: HomeAssistant): ButtonModule {
    return {
      id: id || this.generateId('button'),
      type: 'button',
      // A new button needs visible text; an empty label rendered a bare coloured box.
      label: 'Button',
      // New buttons follow the active Ultra Card theme; resolves to 'flat' without one.
      style: 'theme',
      // alignment: undefined, // No default alignment to allow Global Design tab control
      icon: '',
      icon_position: 'before',
      show_icon: false,
      icon_size: '24px',
      background_color: 'var(--primary-color)',
      text_color: 'white',
      // Additional action configuration for future upgrade
      tap_action: { action: 'nothing' },
      hold_action: { action: 'nothing' },
      double_tap_action: { action: 'nothing' },
      // Logic (visibility) defaults
      display_mode: 'always',
      display_conditions: [],
    };
  }

  preloadSettings(): Promise<void> {
    return buttonSettings.prefetch();
  }

  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    return buttonSettings(s => s.renderButtonGeneralTab(this, module, hass, config, updateModule));
  }

  override renderActionsTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const buttonModule = module as ButtonModule;

    return GlobalActionsTab.render(buttonModule as any, hass, updates => updateModule(updates));
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const buttonModule = module as ButtonModule;

    const moduleWithDesign = buttonModule as any;
    const designProperties = (buttonModule as any).design || {};

    const mirroredFontSize =
      typeof moduleWithDesign.font_size === 'string' ? moduleWithDesign.font_size : undefined;
    const rawFontSize =
      (typeof designProperties.font_size === 'string' && designProperties.font_size.trim() !== ''
        ? designProperties.font_size
        : mirroredFontSize) || '14px';
    const fontSize = this.addPixelUnit(rawFontSize) || '14px';

    const backgroundColor =
      designProperties.background_color || buttonModule.background_color || 'var(--primary-color)';

    // New buttons store text_color 'white' as a default. That suits filled
    // styles; Outline and Metallic pick their own readable ink unless the
    // colour was really changed.
    const isDefaultWhite = (c: unknown) => typeof c === 'string' && c.trim().toLowerCase() === 'white';
    const hasCustomTextColor =
      !!designProperties.color ||
      !!moduleWithDesign.color ||
      (!!buttonModule.text_color && !isDefaultWhite(buttonModule.text_color)) ||
      (!!moduleWithDesign.text_color && !isDefaultWhite(moduleWithDesign.text_color));

    // On the theme's own primary fill, the default ink is the theme's
    // on-primary (HA --text-primary-color), so a light primary in a dark
    // scheme (Material dark) gets dark text. A colour set in General or the
    // Design tab still wins.
    const isPrimaryFill = (c: unknown) =>
      !c || (typeof c === 'string' && c.replace(/\s+/g, '') === 'var(--primary-color)');
    const usesThemeFill =
      isPrimaryFill(designProperties.background_color) && isPrimaryFill(buttonModule.background_color);
    const textColor = hasCustomTextColor
      ? designProperties.color ||
        moduleWithDesign.color ||
        buttonModule.text_color ||
        moduleWithDesign.text_color
      : usesThemeFill
        ? 'var(--text-primary-color, white)'
        : 'white';

    // A theme may emphasise button labels (Material Expressive: bold) without
    // touching a weight the user set.
    const fontWeight =
      designProperties.font_weight || moduleWithDesign.font_weight || 'var(--uc-button-weight, 500)';
    const fontFamily = designProperties.font_family || moduleWithDesign.font_family || 'inherit';
    const fontStyle = designProperties.font_style || moduleWithDesign.font_style || 'normal';
    const textTransform =
      designProperties.text_transform || moduleWithDesign.text_transform || 'none';
    const letterSpacingRaw =
      designProperties.letter_spacing || moduleWithDesign.letter_spacing || undefined;
    const letterSpacing =
      letterSpacingRaw !== undefined &&
      letterSpacingRaw !== null &&
      `${letterSpacingRaw}`.trim() !== ''
        ? `${letterSpacingRaw}`
        : undefined;
    const lineHeightRaw = designProperties.line_height || moduleWithDesign.line_height;
    const lineHeight =
      lineHeightRaw !== undefined && lineHeightRaw !== null && `${lineHeightRaw}`.trim() !== ''
        ? `${lineHeightRaw}`
        : undefined;

    const moduleAlignment = buttonModule.alignment || 'center';
    const containerJustify = this.getFlexJustify(moduleAlignment);

    const textAlignValue =
      designProperties.text_align || moduleWithDesign.text_align || moduleAlignment;
    const contentJustify = this.getFlexJustify(textAlignValue, true);

    const textShadow = this.resolveTextShadow(designProperties, moduleWithDesign);

    const styleClass = resolveThemedModuleStyle(
      config,
      'button',
      'style',
      buttonModule.style,
      'flat'
    );

    const baseButtonStyle: Record<string, string> = {
      color: textColor,
      padding: '12px 24px',
      fontSize,
      fontWeight: String(fontWeight),
      fontFamily,
      fontStyle,
      textTransform,
      borderRadius:
        this.addPixelUnit(designProperties.border_radius || moduleWithDesign.border_radius) ||
        // A theme may round buttons (Material: pill) without touching a radius the user set.
        'var(--uc-button-radius, 8px)',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      display: 'flex',
      alignItems: 'center',
      justifyContent: contentJustify,
      gap: '8px',
      minHeight: '40px',
      textShadow,
    };

    if (letterSpacing) {
      baseButtonStyle.letterSpacing = letterSpacing;
    }

    if (lineHeight) {
      baseButtonStyle.lineHeight = lineHeight;
    }

    const mergedButtonStyle: Record<string, string> = {
      ...baseButtonStyle,
      ...getControlSurfaceStyles(styleClass, {
        background: backgroundColor,
        hasCustomTextColor,
      }),
    };

    const dimensions = [
      ['width', designProperties.width ?? moduleWithDesign.width],
      ['height', designProperties.height ?? moduleWithDesign.height],
      ['maxWidth', designProperties.max_width ?? moduleWithDesign.max_width],
      ['maxHeight', designProperties.max_height ?? moduleWithDesign.max_height],
      ['minWidth', designProperties.min_width ?? moduleWithDesign.min_width],
      ['minHeight', designProperties.min_height ?? moduleWithDesign.min_height],
    ] as Array<[string, unknown]>;

    dimensions.forEach(([key, value]) => {
      const normalized = this.addPixelUnit(value as string | number | undefined | null);
      if (normalized) {
        mergedButtonStyle[key] = normalized;
      }
    });

    if (!mergedButtonStyle.width && moduleAlignment === 'justify') {
      mergedButtonStyle.width = '100%';
    }

    // Prefer design / module size fields (same pattern as image-module). Hardcoding
    // height:auto here previously broke percentage heights inside Stack Overlay —
    // the container interrupted the definite-height chain so the <button>'s
    // height:100% resolved to content size (#132).
    const resolvedWidth =
      this.addPixelUnit(designProperties.width ?? moduleWithDesign.width) || '100%';
    const resolvedHeight = this.addPixelUnit(
      designProperties.height ?? moduleWithDesign.height
    );
    const resolvedMaxWidth = this.addPixelUnit(
      designProperties.max_width ?? moduleWithDesign.max_width
    );
    const resolvedMaxHeight = this.addPixelUnit(
      designProperties.max_height ?? moduleWithDesign.max_height
    );
    const resolvedMinWidth = this.addPixelUnit(
      designProperties.min_width ?? moduleWithDesign.min_width
    );
    const resolvedMinHeight = this.addPixelUnit(
      designProperties.min_height ?? moduleWithDesign.min_height
    );
    const hasExplicitHeight = !!resolvedHeight;

    const alignmentStyles: Record<string, string> = {
      display: 'flex',
      justifyContent: containerJustify,
      // Stretch when filling a definite height so the button can grow; otherwise
      // keep content vertically centered for natural-sized buttons.
      alignItems: hasExplicitHeight ? 'stretch' : 'center',
      width: '100%',
      ...(hasExplicitHeight ? { height: '100%', alignSelf: 'stretch' } : {}),
    };

    const paddingTop = this.addPixelUnit(
      designProperties.padding_top || moduleWithDesign.padding_top
    );
    const paddingRight = this.addPixelUnit(
      designProperties.padding_right || moduleWithDesign.padding_right
    );
    const paddingBottom = this.addPixelUnit(
      designProperties.padding_bottom || moduleWithDesign.padding_bottom
    );
    const paddingLeft = this.addPixelUnit(
      designProperties.padding_left || moduleWithDesign.padding_left
    );
    const hasPadding = paddingTop || paddingRight || paddingBottom || paddingLeft;

    const marginTop = this.addPixelUnit(designProperties.margin_top || moduleWithDesign.margin_top);
    const marginRight = this.addPixelUnit(
      designProperties.margin_right || moduleWithDesign.margin_right
    );
    const marginBottom = this.addPixelUnit(
      designProperties.margin_bottom || moduleWithDesign.margin_bottom
    );
    const marginLeft = this.addPixelUnit(
      designProperties.margin_left || moduleWithDesign.margin_left
    );
    const hasMargin = marginTop || marginRight || marginBottom || marginLeft;

    const containerStyles = {
      width: resolvedWidth,
      // Omit height when unset so Stack Overlay's `.stack-layer-child > *`
      // height:100% stylesheet rule can apply for full-tile hit targets.
      ...(hasExplicitHeight && resolvedHeight ? { height: resolvedHeight } : {}),
      maxWidth: resolvedMaxWidth || 'none',
      maxHeight: resolvedMaxHeight || 'none',
      minWidth: resolvedMinWidth || 'auto',
      minHeight: resolvedMinHeight || 'auto',
      padding: hasPadding
        ? `${paddingTop || '0'} ${paddingRight || '0'} ${paddingBottom || '0'} ${paddingLeft || '0'}`
        : '0',
      margin: hasMargin
        ? `${marginTop || '0'} ${marginRight || '0'} ${marginBottom || '0'} ${marginLeft || '0'}`
        : '0',
      background: designProperties.background_color || 'transparent',
      backgroundImage: this.getBackgroundImageCSS(
        { ...moduleWithDesign, ...designProperties },
        hass,
        config
      ),
      backgroundSize:
        designProperties.background_size || moduleWithDesign.background_size || 'cover',
      backgroundPosition:
        designProperties.background_position || moduleWithDesign.background_position || 'center',
      backgroundRepeat:
        designProperties.background_repeat || moduleWithDesign.background_repeat || 'no-repeat',
      borderRadius:
        this.addPixelUnit(designProperties.border_radius || moduleWithDesign.border_radius) ||
        '8px',
      border:
        designProperties.border_style && designProperties.border_style !== 'none'
          ? `${this.addPixelUnit(designProperties.border_width) || '1px'} ${designProperties.border_style} ${designProperties.border_color || 'var(--divider-color)'}`
          : 'none',
      boxShadow:
        designProperties.box_shadow_h ||
        designProperties.box_shadow_v ||
        designProperties.box_shadow_blur ||
        designProperties.box_shadow_spread
          ? `${this.addPixelUnit(designProperties.box_shadow_h) || '0px'} ${this.addPixelUnit(designProperties.box_shadow_v) || '0px'} ${this.addPixelUnit(designProperties.box_shadow_blur) || '0px'} ${this.addPixelUnit(designProperties.box_shadow_spread) || '0px'} ${designProperties.box_shadow_color || 'rgba(0,0,0,.2)'}`
          : 'none',
      boxSizing: 'border-box',
    } as Record<string, string>;

    // Create gesture handlers using centralized service
    const handlers = this.createGestureHandlers(
      buttonModule.id,
      {
        tap_action: buttonModule.tap_action,
        hold_action: buttonModule.hold_action,
        double_tap_action: buttonModule.double_tap_action,
        entity: (buttonModule as any).entity,
        module: buttonModule,
      },
      hass,
      config
    );

    const hoverEffect = (buttonModule as any).design?.hover_effect;
    const hoverEffectClass = this.getHoverEffectClass(module);
    // The Design background colours the button itself; the wrapper stays
    // transparent, so it is not a surface (themes would frost a strip behind it).
    const designStyleMap = { ...this.buildDesignStyles(module, hass) } as Record<string, string>;
    delete designStyleMap['--uc-design-surface'];
    const designStyles = this.buildStyleString(designStyleMap);

    // Calculate icon size
    const iconSize = this.addPixelUnit(buttonModule.icon_size) || '24px';

    return this.wrapWithAnimation(
      html`
        <div
          class="button-module-container"
          style="${designStyles}; ${this.buildStyleString(containerStyles)}"
        >
          <div class="button-module-preview" style="${this.buildStyleString(alignmentStyles)}">
            <button
              class="ultra-button ${styleClass} ${moduleAlignment === 'justify'
                ? 'justify'
                : ''} ${hoverEffectClass}"
              data-uc-surface="${styleClass}"
              data-uc-role="control"
              style="${this.buildStyleString(mergedButtonStyle)}"
              aria-label="${(buttonModule.label || 'Button').trim() || 'Button'}"
              @pointerdown=${handlers.onPointerDown}
              @pointermove=${handlers.onPointerMove}
              @pointerup=${handlers.onPointerUp}
              @pointerleave=${handlers.onPointerLeave}
              @pointercancel=${handlers.onPointerCancel}
              @keydown=${handlers.onKeyDown}
            >
              ${buttonModule.show_icon &&
              buttonModule.icon &&
              buttonModule.icon_position === 'before'
                ? html`<ha-icon
                    icon="${buttonModule.icon}"
                    style="--mdc-icon-size: ${iconSize}; width: ${iconSize}; height: ${iconSize};"
                  ></ha-icon>`
                : ''}
              ${buttonModule.label ?? ''}
              ${buttonModule.show_icon &&
              buttonModule.icon &&
              buttonModule.icon_position === 'after'
                ? html`<ha-icon
                    icon="${buttonModule.icon}"
                    style="--mdc-icon-size: ${iconSize}; width: ${iconSize}; height: ${iconSize};"
                  ></ha-icon>`
                : ''}
            </button>
          </div>
        </div>
      `,
      module,
      hass
    );
  }

  private getFlexJustify(
    alignment: string | undefined,
    allowSpaceBetween: boolean = false
  ): string {
    switch (alignment) {
      case 'left':
        return 'flex-start';
      case 'right':
        return 'flex-end';
      case 'justify':
        return allowSpaceBetween ? 'space-between' : 'center';
      default:
        return 'center';
    }
  }

  private resolveTextShadow(
    design: Record<string, any>,
    moduleWithDesign: Record<string, any>
  ): string {
    const designHasShadow = [
      'text_shadow_h',
      'text_shadow_v',
      'text_shadow_blur',
      'text_shadow_color',
    ].some(key => {
      const value = design[key];
      return value !== undefined && value !== null && `${value}`.trim() !== '';
    });

    if (designHasShadow) {
      return `${this.addPixelUnit(design.text_shadow_h) || '0px'} ${this.addPixelUnit(design.text_shadow_v) || '0px'} ${this.addPixelUnit(design.text_shadow_blur) || '0px'} ${design.text_shadow_color || 'rgba(0,0,0,.2)'}`;
    }

    const moduleHasShadow = [
      'text_shadow_h',
      'text_shadow_v',
      'text_shadow_blur',
      'text_shadow_color',
    ].some(key => {
      const value = moduleWithDesign[key];
      return value !== undefined && value !== null && `${value}`.trim() !== '';
    });

    if (moduleHasShadow) {
      return `${this.addPixelUnit(moduleWithDesign.text_shadow_h) || '0px'} ${this.addPixelUnit(moduleWithDesign.text_shadow_v) || '0px'} ${this.addPixelUnit(moduleWithDesign.text_shadow_blur) || '0px'} ${moduleWithDesign.text_shadow_color || 'rgba(0,0,0,.2)'}`;
    }

    return 'none';
  }

  // Trigger preview update for reactive UI

  // Resolve background images from global design (upload/url/entity)
  private getBackgroundImageCSS(
    moduleWithDesign: any,
    hass: HomeAssistant,
    config?: UltraCardConfig
  ): string {
    const imageType = moduleWithDesign.background_image_type;
    const backgroundImage = moduleWithDesign.background_image;
    const backgroundEntity = moduleWithDesign.background_image_entity;

    if (!imageType || imageType === 'none') return 'none';

    switch (imageType) {
      case 'upload': {
        if (backgroundImage) {
          const resolved = getImageUrl(hass, backgroundImage);
          return `url("${resolved}")`;
        }
        break;
      }
      case 'url': {
        if (backgroundImage) {
          return `url("${backgroundImage}")`;
        }
        break;
      }
      case 'entity': {
        if (backgroundEntity && hass) {
          const resolvedEntity = this.resolveEntity(backgroundEntity, config) || backgroundEntity;
          const entityState = hass.states[resolvedEntity];
          if (entityState) {
            const imageUrl =
              (entityState.attributes as any)?.entity_picture ||
              (entityState.attributes as any)?.image ||
              (typeof entityState.state === 'string' ? entityState.state : '');
            if (imageUrl && imageUrl !== 'unknown' && imageUrl !== 'unavailable') {
              const resolved = getImageUrl(hass, imageUrl);
              return `url("${resolved}")`;
            }
          }
        }
        break;
      }
    }

    return 'none';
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

  getStyles(): string {
    return `
      /* State color editor styles */
      .state-color-editor {
        width: 100%;
      }

      .state-color-row {
        width: 100%;
        min-width: 0;
        overflow: hidden;
      }

      .state-color-row ultra-color-picker {
        min-width: 0;
        flex: 1;
      }

      ${BaseUltraModule.getSliderStyles()}
    `;
  }
}
