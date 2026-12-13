import { TemplateResult, html } from 'lit';
import type { HomeAssistant } from '../ha/types';
import { CardModule, UltraCardConfig } from '../types';
import { GlobalActionsTab } from '../tabs/global-actions-tab';
import { GlobalDesignTab } from '../tabs/global-design-tab';
import { GlobalLogicTab } from '../tabs/global-logic-tab';
import { UcFormUtils } from '../utils/uc-form-utils';
import { UltraLinkComponent, TapActionConfig } from '../components/ultra-link';
import { ucGestureService, GestureConfig } from '../services/uc-gesture-service';
import { computeBackgroundStyles } from '../utils/uc-color-utils';
import { getImageUrl, SUPPORTED_IMAGE_ACCEPT } from '../utils/image-upload';
import { renderTemplateKeyWarning } from '../utils/template-key-warning';
import { requestPreviewUpdate } from '../utils/uc-preview-update';
import { UcHoverEffectsService } from '../services/uc-hover-effects-service';
import { build3dTransformStyles } from '../utils/transform-3d-utils';
import type { UltraSegmentedOption } from '../components/ultra-segmented';
import { localize } from '../localize/localize';
import { ucThemeService } from '../services/uc-theme-service';
import { UC_THEME_INHERIT } from '../themes/uc-theme-types';
import { ucCustomVariablesService } from '../services/uc-custom-variables-service';
import {
  addPixelUnit as addPixelUnitToValue,
  styleObjectToCss as styleObjectToCssText,
} from '../utils/uc-css-text';

// Module metadata interface
/** True when a colour value is fully transparent ("transparent", #0000 / #rrggbb00, rgba/hsla with alpha 0). */
export function isExplicitTransparent(color: unknown): boolean {
  if (typeof color !== 'string') return false;
  const c = color.trim().toLowerCase();
  if (!c) return false;
  if (c === 'transparent') return true;
  if (/^#[0-9a-f]{3}0$/.test(c) || /^#[0-9a-f]{6}00$/.test(c)) return true;
  const m = c.match(/^(?:rgba|hsla|rgb|hsl)\((.*)\)$/);
  if (!m) return false;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length === 4 && parseFloat(parts[3]) === 0;
}

export interface ModuleMetadata {
  type: string;
  title: string;
  description: string;
  author: string;
  version: string;
  icon: string;
  category: 'content' | 'layout' | 'media' | 'data' | 'interactive' | 'input';
  tags: string[];
}

// Base module interface that all modules must implement
export interface UltraModule {
  // Module identification
  metadata: ModuleMetadata;

  /**
   * Set to true if this module's renderPreview() already applies design styles
   * (buildDesignStyles) and animation wrappers to its outermost container.
   *
   * When true, the centralized UcModulePreviewService will skip the outer design
   * wrapper so that styles are not applied twice.  Default: false (service handles it).
   */
  handlesOwnDesignStyles?: boolean | undefined;

  // Create a default instance of this module
  createDefault(id?: string, hass?: HomeAssistant): CardModule;

  /**
   * Optional: tear down anything this module rendered outside the card's
   * shadow root (document.body portals such as popups and drawers) for the
   * given module id. The host card calls this when the module becomes
   * logic-hidden, because renderPreview is skipped for hidden modules.
   * Reached through the registry so the host never imports the module file.
   */
  closePortalsForModule?(moduleId: string): void;

  /**
   * Optional: true when the module has nothing to show right now (e.g. a battery
   * list with no matches). With the module's `hide_when_empty` option on, the card
   * hides it on the dashboard and collapses a column, row or the whole card left empty.
   */
  isEmpty?(module: CardModule, hass: HomeAssistant): boolean;

  /**
   * Optional: fetch the module's settings UI ahead of time. Modules that ship in
   * the core bundle keep their settings tabs in a separate chunk (see
   * uc-lazy-settings.ts); the editor calls this when it opens so the first
   * settings panel renders without a placeholder.
   */
  preloadSettings?(): Promise<void>;

  // Render the module's general settings tab (`null` = tab not shown)
  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult | null;

  // Optional: Render the module's actions settings tab
  renderActionsTab?(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void,
    updateConfig?: (updates: Partial<UltraCardConfig>) => void
  ): TemplateResult | null;

  // Optional: Render the module's other settings tab
  renderOtherTab?(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult | null;

  // Optional: Render the module's design settings tab
  renderDesignTab?(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult | null;

  // Optional: Render the module's YAML settings tab (for external cards)
  renderYamlTab?(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult | null;

  // Render the module preview/content
  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult;

  // Validate module configuration
  validate(module: CardModule): { valid: boolean; errors: string[] };

  // Optional: Custom CSS for this module type
  getStyles?(): string;

  // Optional: Module-specific migrations for config updates
  migrate?(module: any, fromVersion: string, toVersion: string): CardModule;

  /**
   * Optional: Return entity IDs the module renders that are NOT statically present
   * in its config (i.e. discovered at runtime — area registry joins, template
   * results, etc.). The host card merges these into its `shouldUpdate` filter so
   * external state changes on those entities trigger a re-render.
   *
   * Returning an empty array (or omitting the method) means: "no runtime entities
   * to track beyond what's already in this module's config".
   */
  getRuntimeEntityIds?(module: CardModule): string[];
}

// Base abstract class that provides common functionality
export abstract class BaseUltraModule implements UltraModule {
  /**
   * All existing modules handle design-tab styles in their own renderPreview()
   * containerStyles, so the centralized _wrapWithDesignStyles in
   * uc-module-preview-service should NOT add a second wrapper.
   * Override to false only for new minimal modules that want automatic wrapping.
   */
  handlesOwnDesignStyles = true;

  abstract metadata: ModuleMetadata;

  abstract createDefault(id?: string, hass?: HomeAssistant): CardModule;
  abstract renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult | null;
  abstract renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult;

  // Default Actions tab implementation - can be overridden
  renderActionsTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void,
    updateConfig?: (updates: Partial<UltraCardConfig>) => void
  ): TemplateResult | null {
    return GlobalActionsTab.render(module, hass, updates => updateModule(updates));
  }

  // Default Other/Logic tab implementation - can be overridden
  renderOtherTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult | null {
    return GlobalLogicTab.render(module, hass, updates => updateModule(updates));
  }

  // Default Design tab implementation - can be overridden
  renderDesignTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult | null {
    return GlobalDesignTab.render(module, hass, updates => updateModule(updates));
  }

  // Default validation - can be overridden
  validate(module: CardModule): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!module.id) {
      errors.push('Module ID is required');
    }

    if (!module.type) {
      errors.push('Module type is required');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Default: no runtime-discovered entities. Modules that render entities not
   * stored in their config (e.g. area_summary's auto-discovered lights / sensors)
   * should override this so the host card's shouldUpdate filter sees external
   * state changes on those entities.
   */
  getRuntimeEntityIds(_module: CardModule): string[] {
    return [];
  }

  // Helper method to generate unique IDs
  protected generateId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Resolve an entity field that may contain a variable reference
   * If the value starts with $, it resolves to the variable's entity
   * Otherwise returns the value as-is
   *
   * Use this in render methods to support variable indirection:
   * - User selects $myvar in the entity picker
   * - Config stores "$myvar"
   * - At render time, this resolves to the actual entity ID
   * - User can change $myvar's entity in settings, all uses update
   *
   * @param entityValue The entity field value (could be "$varname" or "sensor.temp")
   * @param config The card configuration
   * @returns The resolved entity ID
   */
  protected resolveEntity(
    entityValue: string | undefined,
    config?: UltraCardConfig
  ): string | undefined {
    if (!entityValue) {
      return entityValue;
    }

    return ucCustomVariablesService.resolveEntityField(entityValue, config);
  }

  /**
   * Check if an entity field is using a variable reference
   */
  protected isVariableReference(entityValue: string | undefined): boolean {
    return !!entityValue && entityValue.startsWith('$');
  }

  /**
   * Centralized action handler for all modules
   * This ensures confirmation dialogs work consistently across all modules
   * Modules should use this method instead of calling UltraLinkComponent.handleAction directly
   *
   * @param action The action to execute
   * @param hass Home Assistant instance
   * @param element The element that triggered the action
   * @param config Ultra Card config
   * @param moduleEntity The module's entity (if any)
   * @param module The module instance (required for confirmation dialogs)
   */
  async handleModuleAction(
    action: TapActionConfig | undefined,
    hass: HomeAssistant,
    element?: HTMLElement,
    config?: UltraCardConfig,
    moduleEntity?: string,
    module?: CardModule
  ): Promise<void> {
    // Always pass the module to ensure confirmation dialogs work
    await UltraLinkComponent.handleAction(action, hass, element, config, moduleEntity, module);
  }

  /**
   * Create gesture handlers for module interactions
   *
   * This is a convenience wrapper around ucGestureService.createGestureHandlers
   * that all modules can use for consistent gesture handling.
   *
   * Prevents double-click bugs by properly handling event propagation and timing.
   *
   * @param elementId - Unique identifier for this element (use module.id or icon.id)
   * @param gestureConfig - Configuration including tap_action, hold_action, double_tap_action
   * @param hass - Home Assistant instance
   * @param cardConfig - Ultra Card configuration
   * @param excludeSelectors - Additional CSS selectors to exclude from gesture handling
   *
   * @returns Object with onPointerDown, onPointerUp, onPointerLeave, and onPointerCancel handlers
   *
   * @example
   * ```typescript
   * const handlers = this.createGestureHandlers(
   *   module.id,
   *   {
   *     tap_action: module.tap_action,
   *     hold_action: module.hold_action,
   *     double_tap_action: module.double_tap_action,
   *     entity: module.entity,
   *     module: module
   *   },
   *   hass,
   *   config
   * );
   *
   * return html`
   *   <div
   *     @pointerdown=${handlers.onPointerDown}
   *     @pointermove=${handlers.onPointerMove}
   *     @pointerup=${handlers.onPointerUp}
   *     @pointerleave=${handlers.onPointerLeave}
   *     @pointercancel=${handlers.onPointerCancel}
   *     @keydown=${handlers.onKeyDown}
   *     role=${handlers.isActionable ? 'button' : nothing}
   *     tabindex=${handlers.isActionable ? '0' : nothing}
   *   >
   *     Content here
   *   </div>
   * `;
   * ```
   *
   * Bind `@keydown` on anything activatable, or keyboard users cannot reach it at
   * all. `role` and `tabindex` belong on plain elements only — not on a native
   * `<button>`, and not on a layout container. See ucGestureService for details.
   */
  protected createGestureHandlers(
    elementId: string,
    gestureConfig: GestureConfig,
    hass: HomeAssistant,
    cardConfig?: UltraCardConfig,
    excludeSelectors?: string[]
  ) {
    return ucGestureService.createGestureHandlers(
      elementId,
      gestureConfig,
      hass,
      cardConfig,
      excludeSelectors
    );
  }

  // Helper method to render form fields
  protected renderFormField(
    label: string,
    input: TemplateResult,
    description?: string
  ): TemplateResult {
    return html`
      <div class="form-field">
        <label class="form-label">${label}</label>
        ${input} ${description ? html`<div class="form-description">${description}</div>` : ''}
      </div>
    `;
  }

  // Helper method to render color picker
  protected renderColorPicker(
    label: string,
    value: string,
    onChange: (color: string) => void,
    description?: string
  ): TemplateResult {
    return this.renderFormField(
      label,
      html`
        <input
          type="color"
          .value=${value || '#000000'}
          @change=${(e: Event) => onChange((e.target as HTMLInputElement).value)}
        />
      `,
      description
    );
  }

  // Helper method to render number input
  protected renderNumberInput(
    label: string,
    value: number,
    onChange: (value: number) => void,
    options: { min?: number; max?: number; step?: number; defaultValue?: number } = {},
    description?: string
  ): TemplateResult {
    const defaultVal = options.defaultValue ?? 0;
    return this.renderFormField(
      label,
      html`
        <input
          type="number"
          .value=${value ?? ''}
          placeholder=${defaultVal.toString()}
          min=${options.min || 0}
          max=${options.max || 1000}
          step=${options.step || 1}
          @input=${(e: Event) => {
            const target = e.target as HTMLInputElement;
            const inputValue = target.value.trim();
            onChange(inputValue === '' ? defaultVal : Number(inputValue));
          }}
        />
      `,
      description
    );
  }

  // Helper method to render text input
  protected renderTextInput(
    label: string,
    value: string,
    onChange: (value: string) => void,
    placeholder?: string,
    description?: string
  ): TemplateResult {
    return this.renderFormField(
      label,
      html`
        <input
          type="text"
          .value=${value || ''}
          placeholder=${placeholder || ''}
          @input=${(e: Event) => onChange((e.target as HTMLInputElement).value)}
        />
      `,
      description
    );
  }

  // Helper method to render entity picker
  protected renderEntityPicker(
    label: string,
    value: string,
    onChange: (value: string) => void,
    hass: HomeAssistant,
    placeholder?: string,
    description?: string,
    entityFilter?: (entityId: string) => boolean
  ): TemplateResult {
    return this.renderFormField(
      '',
      html`
        <ha-form
          .hass=${hass}
          .data=${{ entity: value || '' }}
          .schema=${[
            {
              name: 'entity',
              selector: { entity: {} },
              label: label,
              description: description || '',
            },
          ]}
          .computeLabel=${(schema: { label?: string; name?: string }) => schema.label || schema.name}
          .computeDescription=${(schema: { description?: string }) => schema.description || ''}
          @value-changed=${(e: CustomEvent) => onChange(e.detail.value.entity)}
        ></ha-form>
      `,
      ''
    );
  }

  // Helper method to render textarea
  protected renderTextArea(
    label: string,
    value: string,
    onChange: (value: string) => void,
    placeholder?: string,
    description?: string
  ): TemplateResult {
    return this.renderFormField(
      label,
      html`
        <textarea
          .value=${value || ''}
          placeholder=${placeholder || ''}
          rows="3"
          @input=${(e: Event) => onChange((e.target as HTMLTextAreaElement).value)}
        ></textarea>
      `,
      description
    );
  }

  // Helper method to render select dropdown
  protected renderSelect(
    label: string,
    value: string,
    options: { value: string; label: string }[],
    onChange: (value: string) => void,
    description?: string
  ): TemplateResult {
    return this.renderFormField(
      label,
      html`
        <select
          .value=${value || ''}
          @change=${(e: Event) => onChange((e.target as HTMLSelectElement).value)}
        >
          ${options.map(option => html`<option value="${option.value}">${option.label}</option>`)}
        </select>
      `,
      description
    );
  }

  // Helper method to render checkbox
  protected renderCheckbox(
    label: string,
    checked: boolean,
    onChange: (checked: boolean) => void,
    description?: string
  ): TemplateResult {
    return this.renderFormField(
      '',
      html`
        <label class="checkbox-wrapper">
          <input
            type="checkbox"
            .checked=${checked || false}
            @change=${(e: Event) => onChange((e.target as HTMLInputElement).checked)}
          />
          ${label}
        </label>
      `,
      description
    );
  }

  /**
   * Helper method to wrap conditional fields in a visually grouped container
   * This creates a consistent UI pattern for fields that appear/disappear based on selections
   * Features a primary-color left border, header, and subtle background highlighting
   *
   * @param header - The header text for the conditional group
   * @param content - The content (fields) to display inside the group
   * @returns TemplateResult with the wrapped content
   *
   * Usage example:
   * ```
   * ${condition ? this.renderConditionalFieldsGroup('Template Configuration', html`
   *   <div class="field-title">Template</div>
   *   <ha-form ...></ha-form>
   * `) : ''}
   * ```
   *
   * Required CSS (add to your module's getStyles() method):
   * ```css
   * .conditional-fields-group {
   *   margin-top: 16px;
   *   border-left: 4px solid var(--primary-color);
   *   background: rgba(var(--rgb-primary-color), 0.08);
   *   border-radius: 0 8px 8px 0;
   *   overflow: hidden;
   *   transition: all 0.2s ease;
   * }
   *
   * .conditional-fields-group:hover {
   *   background: rgba(var(--rgb-primary-color), 0.12);
   * }
   *
   * .conditional-fields-header {
   *   background: rgba(var(--rgb-primary-color), 0.15);
   *   padding: 12px 16px;
   *   font-size: 14px;
   *   font-weight: 600;
   *   color: var(--uc-primary-ink, var(--primary-color));
   *   color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color));
   *   border-bottom: 1px solid rgba(var(--rgb-primary-color), 0.2);
   *   text-transform: uppercase;
   *   letter-spacing: 0.5px;
   * }
   *
   * .conditional-fields-content {
   *   padding: 16px;
   * }
   *
   * .conditional-fields-content > .field-title:first-child {
   *   margin-top: 0 !important;
   * }
   *
   * .conditional-fields-group {
   *   animation: slideInFromLeft 0.3s ease-out;
   * }
   *
   * @keyframes slideInFromLeft {
   *   from { opacity: 0; transform: translateX(-10px); }
   *   to { opacity: 1; transform: translateX(0); }
   * }
   * ```
   */
  protected renderConditionalFieldsGroup(header: string, content: TemplateResult): TemplateResult {
    return html`
      <div class="conditional-fields-group">
        ${header ? html`<div class="conditional-fields-header">${header}</div>` : ''}
        <div class="conditional-fields-content">${content}</div>
      </div>
    `;
  }

  /**
   * Inline warning for unified-template JSON keys the module doesn't support.
   * Unsupported keys are silently ignored at render time, which users mistake
   * for "the template doesn't work" — surface them while editing instead.
   *
   * Render directly below the module's `<ultra-template-editor>`:
   * ```
   * ${this.renderTemplateKeyWarning(entity.unified_template, ['icon', 'icon_color', ...], lang)}
   * ```
   */
  protected renderTemplateKeyWarning(
    template: string | undefined,
    validKeys: readonly string[],
    lang: string
  ): TemplateResult | '' {
    return renderTemplateKeyWarning(template, validKeys, lang);
  }

  // ======== ULTRA CARD FORM UTILITIES ========
  // Clean form rendering without CSS label hiding

  /**
   * Ultra Card form renderer.
   *
   * NOTE: the 5th arg is `showLabels` (matches `UcFormUtils.renderForm`). When
   * `false` (the default) HA's form labels are suppressed — recommended for
   * compact / inline use cases (e.g. the boolean toggle inside a renderFieldSection).
   * Set `showLabels: true` ONLY when the field's `schema.label` provides a
   * friendly human-readable label; otherwise the raw underscored field name
   * leaks into the UI.
   */
  protected renderUcForm = (
    hass: HomeAssistant,
    data: Record<string, any>,
    schema: any[],
    onChange: (e: CustomEvent) => void,
    showLabels: boolean = false
  ) => UcFormUtils.renderForm(hass, data, schema, onChange, showLabels);

  /**
   * Field section with custom title/description + clean form
   */
  protected renderFieldSection = (
    title: string,
    description: string,
    hass: HomeAssistant,
    data: Record<string, any>,
    schema: any[],
    onChange: (e: CustomEvent) => void
  ) => UcFormUtils.renderFieldSection(title, description, hass, data, schema, onChange);

  /**
   * Settings section with multiple fields
   */
  protected renderSettingsSection = (
    title: string,
    description: string,
    fields: Array<{
      title: string;
      description: string;
      hass: HomeAssistant;
      data: Record<string, any>;
      schema: any[];
      onChange: (e: CustomEvent) => void;
    }>,
    extra?: unknown
  ) => UcFormUtils.renderSettingsSection(title, description, fields, extra);

  /**
   * Inject clean form styles
   */
  protected injectUcFormStyles = () => UcFormUtils.injectCleanFormStyles();

  // Schema shortcuts for common field types
  protected entityField = UcFormUtils.entity;
  protected textField = UcFormUtils.text;
  protected conditionValueField = UcFormUtils.conditionValue;
  protected selectField = UcFormUtils.select;
  protected iconField = UcFormUtils.icon;
  protected booleanField = UcFormUtils.boolean;
  protected numberField = UcFormUtils.number;
  protected colorField = UcFormUtils.color;
  protected gridField = UcFormUtils.grid;
  protected expandableField = UcFormUtils.expandable;

  /**
   * "Inherit from theme" option for a module style select. Shows what the
   * active theme resolves it to (e.g. "Inherit from theme (Glass)") so the
   * user sees the outcome without leaving the module editor.
   *
   * @param options the module's own style options; used to label the resolved value
   */
  protected themeInheritOption(
    lang: string,
    config: UltraCardConfig | undefined,
    moduleType: string,
    key: string,
    fallback: string,
    options: ReadonlyArray<{ value: string; label: string }>
  ): { value: string; label: string } {
    const resolved = ucThemeService.resolveModuleStyle<string>(config, moduleType, key, 'theme', fallback);
    const resolvedLabel = options.find(o => o.value === resolved)?.label ?? resolved;
    const themeName = ucThemeService.resolveTheme(config)?.name;
    const base = localize('editor.theme.inherit', lang, 'Inherit from theme');
    const suffix = themeName ? `${themeName}: ${resolvedLabel}` : resolvedLabel;
    return { value: UC_THEME_INHERIT, label: `${base} (${suffix})` };
  }

  /**
   * Prepend the inherit option to a style option list. Modules call this from
   * their settings tab so every style select gets the same first entry.
   */
  protected withThemeInheritOption(
    lang: string,
    config: UltraCardConfig | undefined,
    moduleType: string,
    key: string,
    fallback: string,
    options: ReadonlyArray<{ value: string; label: string }>
  ): Array<{ value: string; label: string }> {
    return [this.themeInheritOption(lang, config, moduleType, key, fallback, options), ...options];
  }

  /**
   * Render a consistent slider control with HA-native slider + number input + reset button.
   *
   * Uses `<ha-slider>` so the slider track and thumb visually match every other slider
   * in Home Assistant (settings dialogs, light brightness, etc.). A type-in number box
   * sits next to it for precise entry, plus a reset button.
   *
   * @param title - Display title for the field
   * @param description - Description text below the title
   * @param value - Current value
   * @param defaultValue - Default value (used for reset)
   * @param min - Minimum slider/input value
   * @param max - Maximum slider/input value
   * @param step - Step increment
   * @param onChange - Callback when value changes (receives new numeric value)
   * @param unit - Optional unit label (default: 'px')
   */
  protected renderSliderField(
    title: string,
    description: string,
    value: number,
    defaultValue: number,
    min: number,
    max: number,
    step: number,
    onChange: (value: number) => void,
    unit: string = 'px'
  ): TemplateResult {
    const commit = (next: number) => {
      onChange(next);
      setTimeout(() => this.triggerPreviewUpdate(), 50);
    };
    return html`
      <div class="field-container" style="margin-bottom: 16px;">
        <div class="field-title">${title} (${value}${unit})</div>
        ${description ? html`<div class="field-description">${description}</div>` : ''}
        <div
          class="gap-control-container"
          style="display: flex; align-items: center; gap: 12px;"
        >
          <ha-slider
            class="uc-ha-slider"
            style="flex: 1;"
            labeled
            pin
            .min=${min}
            .max=${max}
            .step=${step}
            .value=${value}
            @change=${(e: Event) => {
              const v = Number((e.target as HTMLInputElement).value);
              if (!isNaN(v)) commit(v);
            }}
          ></ha-slider>
          <input
            type="number"
            class="gap-input"
            min="${min}"
            max="${max}"
            step="${step}"
            .value="${String(value)}"
            @input=${(e: Event) => {
              const v = Number((e.target as HTMLInputElement).value);
              if (!isNaN(v)) commit(v);
            }}
            @keydown=${(e: KeyboardEvent) => {
              if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
                const target = e.target as HTMLInputElement;
                const currentValue = Number(target.value) || defaultValue;
                const increment = e.key === 'ArrowUp' ? step : -step;
                const newValue = Math.max(min, Math.min(max, currentValue + increment));
                commit(newValue);
              }
            }}
          />
          <button
            class="reset-btn"
            type="button"
            @click=${() => commit(defaultValue)}
            title="Reset to default (${defaultValue})"
          >
            <ha-icon icon="mdi:refresh"></ha-icon>
          </button>
        </div>
      </div>
    `;
  }

  /**
   * File upload field (uses {@link UltraFilePicker} + HA media upload).
   */
  protected renderFileField(
    title: string,
    description: string,
    hass: HomeAssistant,
    value: string,
    onChange: (path: string) => void,
    accept: string = SUPPORTED_IMAGE_ACCEPT,
    filePickerLabels?: { chooseFile?: string; clear?: string }
  ): TemplateResult {
    return html`
      <div class="field-container uc-ultra-field-wrap" style="margin-bottom: 16px;">
        <ultra-file-picker
          .hass=${hass}
          .accept=${accept}
          .label=${title}
          .description=${description}
          .value=${value || ''}
          .chooseFileLabel=${filePickerLabels?.chooseFile ?? 'Choose file'}
          .clearLabel=${filePickerLabels?.clear ?? 'Remove'}
          @value-changed=${(e: CustomEvent<{ value: string }>) => {
            onChange(e.detail?.value ?? '');
            setTimeout(() => this.triggerPreviewUpdate(), 50);
          }}
        ></ultra-file-picker>
      </div>
    `;
  }

  /**
   * Chip list for strings or entity ids (uses {@link UltraChipList}).
   *
   * Modes:
   *  - `'free-text'`: text input + Enter to add (e.g. keywords)
   *  - `'entity'`: `ha-entity-picker` for the add control (e.g. entity ids)
   *  - `'select'`: dropdown of `selectOptions` for the add control (e.g. domain list)
   */
  protected renderChipListField(
    title: string,
    description: string,
    hass: HomeAssistant,
    values: string[],
    onChange: (next: string[]) => void,
    options: {
      mode: 'free-text' | 'entity' | 'select';
      placeholder?: string;
      variant?: 'primary' | 'exclude';
      entityDomains?: string[];
      selectOptions?: Array<{ value: string; label: string }>;
      selectAddLabel?: string;
    }
  ): TemplateResult {
    return html`
      <div class="field-container uc-ultra-field-wrap" style="margin-bottom: 16px;">
        <ultra-chip-list
          .hass=${hass}
          .label=${title}
          .description=${description}
          .values=${values || []}
          .placeholder=${options.placeholder ?? ''}
          .variant=${options.variant ?? 'primary'}
          .mode=${options.mode}
          .entityDomains=${options.entityDomains}
          .selectOptions=${options.selectOptions}
          .selectAddLabel=${options.selectAddLabel}
          @value-changed=${(e: CustomEvent<{ value: string[] }>) => {
            // Only the chip list's own events carry an array. Anything else is a
            // stray event from a nested HA control and must not clobber the list.
            if (!Array.isArray(e.detail?.value)) return;
            onChange(e.detail.value);
            setTimeout(() => this.triggerPreviewUpdate(), 50);
          }}
        ></ultra-chip-list>
      </div>
    `;
  }

  /**
   * Segmented control for a single string value (replaces many source-type dropdowns).
   *
   * @param columns Optional explicit columns count. If omitted, the component
   *   picks a sensible default (4 options → 2x2 grid, 6 → 3 cols, 9 → 3 cols,
   *   etc.) to avoid ugly "3 + 1 leftover" wrap patterns.
   * @param dropdown Show a dropdown instead of buttons (long option lists).
   *   Buttons also switch to a dropdown by themselves when a label doesn't fit.
   */
  protected renderSegmentedField(
    title: string,
    description: string,
    value: string,
    segments: UltraSegmentedOption[],
    onChange: (next: string) => void,
    columns?: number,
    dropdown = false
  ): TemplateResult {
    return html`
      <div class="field-container uc-ultra-field-wrap" style="margin-bottom: 16px;">
        <ultra-segmented
          .label=${title}
          .description=${description}
          .value=${value}
          .options=${segments}
          .columns=${columns as number | undefined}
          .dropdown=${dropdown}
          @value-changed=${(e: CustomEvent<{ value: string }>) => {
            onChange(e.detail?.value ?? '');
            setTimeout(() => this.triggerPreviewUpdate(), 50);
          }}
        ></ultra-segmented>
      </div>
    `;
  }

  /**
   * Icon picker framed like other editor fields.
   */
  protected renderIconField(
    title: string,
    description: string,
    hass: HomeAssistant,
    value: string,
    onChange: (next: string) => void
  ): TemplateResult {
    return html`
      <div class="field-container uc-ultra-field-wrap" style="margin-bottom: 16px;">
        <ultra-icon-field
          .hass=${hass}
          .label=${title}
          .description=${description}
          .value=${value || ''}
          @value-changed=${(e: CustomEvent<{ value: string }>) => {
            onChange(e.detail?.value ?? '');
            setTimeout(() => this.triggerPreviewUpdate(), 50);
          }}
        ></ultra-icon-field>
      </div>
    `;
  }

  /**
   * Color picker with consistent field spacing (wraps {@link UltraColorPicker}).
   */
  protected renderColorField(
    title: string,
    description: string,
    hass: HomeAssistant,
    value: string,
    defaultValue: string,
    onChange: (next: string) => void
  ): TemplateResult {
    return html`
      <div class="field-container uc-ultra-field-wrap" style="margin-bottom: 16px;">
        ${title ? html`<div class="field-title">${title}</div>` : ''}
        ${description ? html`<div class="field-description">${description}</div>` : ''}
        <ultra-color-picker
          .label=${''}
          .value=${value || ''}
          .defaultValue=${defaultValue}
          .hass=${hass}
          @value-changed=${(e: CustomEvent<{ value: string }>) => {
            onChange(e.detail?.value ?? '');
            setTimeout(() => this.triggerPreviewUpdate(), 50);
          }}
        ></ultra-color-picker>
      </div>
    `;
  }

  /**
   * Unit-aware slider for fields that accept EITHER a plain number (interpreted in
   * the default unit) OR a CSS string with an explicit unit (e.g. "200px" / "50%").
   * Used by separator-module for its width / height controls, which can mix
   * percentage and pixel values.
   *
   * Behaviour:
   *  - When the value is a number or a string suffixed with `sliderUnit` → show the
   *    HA-native slider + text input + reset (slider stays in sync).
   *  - When the value is a string with a DIFFERENT suffix → hide the slider and
   *    show only the text input + reset (so the user can type "200px" or "auto").
   *  - Empty input clears the value to `undefined`.
   *
   * @param sliderUnit  the unit the slider operates in (e.g. `'%'`, `'px'`)
   * @param defaultValue used by the reset button (number or string)
   */
  protected renderUnitAwareSliderField(
    title: string,
    description: string,
    value: number | string | undefined,
    defaultValue: number | string,
    sliderMin: number,
    sliderMax: number,
    sliderStep: number,
    sliderUnit: string,
    placeholder: string,
    onChange: (next: number | string | undefined) => void
  ): TemplateResult {
    const isString = typeof value === 'string';
    const trimmed = isString ? (value as string).trim() : '';
    const matchesSliderUnit =
      isString && sliderUnit && trimmed.endsWith(sliderUnit);
    const numericForSlider = (() => {
      if (typeof value === 'number' && !isNaN(value)) return value;
      if (matchesSliderUnit) {
        const n = parseFloat(trimmed);
        return isNaN(n) ? Number(defaultValue) || sliderMin : n;
      }
      return Number(defaultValue) || sliderMin;
    })();
    const showSlider = !isString || !!matchesSliderUnit;
    const displayText = (() => {
      if (isString) return value as string;
      if (typeof value === 'number') return `${value}${sliderUnit}`;
      return '';
    })();
    const parseTextInput = (raw: string): number | string | undefined => {
      const v = raw.trim();
      if (v === '') return undefined;
      // Anything ending in % or px (or anything letter) → store as the unit-suffixed string
      if (/[a-z%]+$/i.test(v)) return v;
      const num = parseFloat(v);
      return isNaN(num) ? undefined : num;
    };
    const resetLabel = typeof defaultValue === 'number'
      ? `${defaultValue}${sliderUnit}`
      : String(defaultValue);
    const commit = (next: number | string | undefined) => {
      onChange(next);
      setTimeout(() => this.triggerPreviewUpdate(), 50);
    };
    return html`
      <div class="field-container" style="margin-bottom: 16px;">
        <div class="field-title">${title}${showSlider ? ` (${numericForSlider}${sliderUnit})` : ''}</div>
        ${description ? html`<div class="field-description">${description}</div>` : ''}
        <div
          class="gap-control-container"
          style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;"
        >
          ${showSlider
            ? html`
                <ha-slider
                  class="uc-ha-slider"
                  style="flex: 1; min-width: 140px;"
                  labeled
                  pin
                  .min=${sliderMin}
                  .max=${sliderMax}
                  .step=${sliderStep}
                  .value=${numericForSlider}
                  @change=${(e: Event) => {
                    const v = Number((e.target as HTMLInputElement).value);
                    if (!isNaN(v)) commit(v);
                  }}
                ></ha-slider>
              `
            : ''}
          <input
            type="text"
            class="gap-input"
            .value=${displayText}
            placeholder=${placeholder}
            style="flex: 1; min-width: 0;"
            @change=${(e: Event) => {
              const next = parseTextInput((e.target as HTMLInputElement).value);
              commit(next);
            }}
          />
          <button
            class="reset-btn"
            type="button"
            @click=${() => commit(defaultValue)}
            title="Reset to default (${resetLabel})"
          >
            <ha-icon icon="mdi:refresh"></ha-icon>
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Numeric slider + unit selector + reset, intended for gap/padding controls that
   * support multiple CSS units (px, rem, em, %, vw, vh, etc.). Visually matches
   * `renderSliderField` so layout modules look identical to other modules' sliders.
   */
  protected renderGapWithUnitField(
    title: string,
    description: string,
    hass: HomeAssistant,
    value: number,
    defaultValue: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    unitOptions: Array<{ value: string; label: string }>,
    onValueChange: (next: number) => void,
    onUnitChange: (nextUnit: string, currentValue: number) => void
  ): TemplateResult {
    return html`
      <div class="field-container uc-gap-with-unit" style="margin-bottom: 16px;">
        <div class="field-title">${title} (${value}${unit})</div>
        ${description ? html`<div class="field-description">${description}</div>` : ''}
        <div
          class="gap-control-container"
          style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;"
        >
          <ha-slider
            class="uc-ha-slider"
            style="flex: 1; min-width: 140px;"
            labeled
            pin
            .min=${min}
            .max=${max}
            .step=${step}
            .value=${value}
            @change=${(e: Event) => {
              const v = Number((e.target as HTMLInputElement).value);
              if (!isNaN(v)) {
                onValueChange(v);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }
            }}
          ></ha-slider>
          <input
            type="number"
            class="gap-input"
            min=${String(min)}
            max=${String(max)}
            step=${String(step)}
            .value=${String(value)}
            @input=${(e: Event) => {
              const next = Number((e.target as HTMLInputElement).value);
              if (!isNaN(next)) {
                onValueChange(next);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }
            }}
          />
          <div style="min-width: 72px;">
            ${this.renderUcForm(
              hass,
              { _unit: unit },
              [this.selectField('_unit', unitOptions)],
              (e: CustomEvent) => {
                const newUnit = e.detail.value._unit;
                if (newUnit && newUnit !== unit) {
                  onUnitChange(newUnit, value);
                  setTimeout(() => this.triggerPreviewUpdate(), 50);
                }
              }
            )}
          </div>
          <button
            class="reset-btn"
            @click=${() => {
              onValueChange(defaultValue);
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }}
            title="Reset to default (${defaultValue}${unit})"
          >
            <ha-icon icon="mdi:refresh"></ha-icon>
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Returns the shared CSS for gap-slider controls.
   * Include in your module's getStyles() method:
   *   ${BaseUltraModule.getSliderStyles()}
   */
  static getSliderStyles(): string {
    return `
      .gap-control-container {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .gap-slider {
        flex: 1;
        height: 6px;
        background: var(--divider-color);
        border-radius: var(--uc-r-3, 3px);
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
        border-radius: var(--uc-r-4, 4px);
        background: var(--secondary-background-color);
        color: var(--primary-text-color);
        font-size: 13px;
        text-align: center;
        transition: all 0.2s ease;
        flex-shrink: 0;
        box-sizing: border-box;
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

      .reset-btn {
        width: 36px;
        height: 36px;
        padding: 0;
        border: 1px solid var(--divider-color);
        border-radius: var(--uc-r-4, 4px);
        background: var(--secondary-background-color);
        color: var(--primary-text-color);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s ease;
        flex-shrink: 0;
      }

      .reset-btn:hover {
        background: var(--primary-color);
        color: var(--text-primary-color);
        border-color: var(--primary-color);
      }

      .reset-btn ha-icon {
        font-size: 16px;
      }
    `;
  }

  /**
   * Render variable quick-select chips above entity pickers
   * Shows both global and card-specific custom variables as clickable chips
   * When a chip is clicked, the variable's entity is selected
   */
  protected renderVariableChips = (
    hass: HomeAssistant,
    config: UltraCardConfig | undefined,
    currentValue: string,
    onSelect: (entityId: string) => void
  ) => UcFormUtils.renderVariableChips(hass, config, currentValue, onSelect);

  /**
   * Render entity picker with variable chips above it
   * Combines variable quick-select with the native ha-form entity picker
   */
  protected renderEntityPickerWithVariables = (
    hass: HomeAssistant,
    config: UltraCardConfig | undefined,
    fieldName: string,
    currentValue: string,
    onChange: (value: string) => void,
    domain?: string[],
    label?: string
  ) =>
    UcFormUtils.renderEntityPickerWithVariables(
      hass,
      config,
      fieldName,
      currentValue,
      onChange,
      domain,
      label
    );

  /**
   * Trigger a preview update event
   *
   * Call this method after making changes that should update the Live Preview
   * (e.g., template evaluation, dynamic content updates)
   *
   * This dispatches a global event that both the editor popup preview
   * and the actual card listen for to trigger re-renders.
   *
   * @param immediate - If true, triggers update immediately without debouncing
   * @param scoped - If true, only cards that contain this module type repaint.
   *   Use for periodic ticks (clock, timer) that change nothing outside the module.
   */
  protected triggerPreviewUpdate(immediate: boolean = false, scoped: boolean = false): void {
    // Coalesce bursts of template callbacks (many modules can fire within the same
    // websocket tick). Never "skip" updates: a second callback while the debounce
    // timer is armed must reschedule so the final paint includes the latest
    // `hass.__uvc_template_strings` writes (skipping caused stale icon colors).
    // Rescheduling is bounded so a stream of callbacks cannot postpone the paint
    // forever — see `uc-preview-update`.
    requestPreviewUpdate({
      source: 'module-update',
      immediate,
      scopeModuleType: scoped ? this.metadata?.type : undefined,
    });
  }

  /**
   * Render a beautiful gradient error state for incomplete module configuration
   * Matches the website's gradient aesthetic (purple → pink → blue)
   *
   * @param title - Main error title (e.g., "Configure Entities")
   * @param subtitle - Helpful subtitle text (e.g., "Select an entity in the General tab")
   * @param icon - Icon to display (defaults to alert circle)
   * @returns TemplateResult with gradient error state
   */
  protected renderGradientErrorState(
    title: string,
    subtitle: string,
    icon: string = 'mdi:alert-circle-outline'
  ): TemplateResult {
    return html`
      <style>
        ${this.getGradientErrorStateStyles()}
      </style>
      <div class="ultra-config-needed">
        <div class="ultra-config-gradient"></div>
        <div class="ultra-config-content">
          <ha-icon icon="${icon}"></ha-icon>
          <div class="ultra-config-text">
            <div class="ultra-config-title">${title}</div>
            <div class="ultra-config-subtitle">${subtitle}</div>
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render a compact warning banner for partial configuration issues
   * Shows when some items are valid but others need configuration
   *
   * @param message - Warning message to display
   * @param count - Optional count to display (e.g., "2 items need configuration")
   * @returns TemplateResult with gradient warning banner
   */
  protected renderGradientWarningBanner(message: string, count?: number): TemplateResult {
    const displayMessage = count !== undefined ? `${count} ${message}` : message;

    return html`
      <style>
        ${this.getGradientErrorStateStyles()}
      </style>
      <div class="ultra-config-banner">
        <div class="ultra-config-banner-gradient"></div>
        <div class="ultra-config-banner-content">
          <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
          <span>${displayMessage}</span>
        </div>
      </div>
    `;
  }

  /**
   * Get shared CSS styles for gradient error states
   * Called by renderGradientErrorState and renderGradientWarningBanner
   *
   * @returns CSS string with gradient error state styles
   */
  protected getGradientErrorStateStyles(): string {
    return `
      /* Ultra Card Modern Gradient Error State */
      .ultra-config-needed {
        position: relative;
        padding: 16px;
        border-radius: var(--uc-r-12, 12px);
        overflow: hidden;
        backdrop-filter: blur(10px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
      }

      .ultra-config-gradient {
        position: absolute;
        inset: 0;
        background: linear-gradient(135deg, 
          rgba(168, 85, 247, 0.15) 0%, 
          rgba(236, 72, 153, 0.15) 50%, 
          rgba(59, 130, 246, 0.15) 100%);
        z-index: 0;
      }

      .ultra-config-content {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .ultra-config-content ha-icon {
        flex-shrink: 0;
        color: var(--uc-primary-ink, var(--primary-color));
        --mdc-icon-size: 24px;
      }

      .ultra-config-text {
        flex: 1;
        min-width: 0;
      }

      .ultra-config-title {
        font-size: 14px;
        font-weight: 600;
        color: var(--primary-text-color);
        margin-bottom: 2px;
      }

      .ultra-config-subtitle {
        font-size: 12px;
        color: var(--secondary-text-color);
        opacity: 0.8;
        /* Wrap instead of cutting the hint off (longer in German and other languages). */
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.35;
      }

      /* Compact Warning Banner */
      .ultra-config-banner {
        position: relative;
        padding: 10px 14px;
        border-radius: var(--uc-r-8, 8px);
        overflow: hidden;
        margin-bottom: 12px;
        backdrop-filter: blur(10px);
      }

      .ultra-config-banner-gradient {
        position: absolute;
        inset: 0;
        background: linear-gradient(135deg, 
          rgba(168, 85, 247, 0.12) 0%, 
          rgba(236, 72, 153, 0.12) 100%);
        z-index: 0;
      }

      .ultra-config-banner-content {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 12px;
        color: var(--primary-text-color);
      }

      .ultra-config-banner-content ha-icon {
        flex-shrink: 0;
        color: var(--uc-primary-ink, var(--primary-color));
        --mdc-icon-size: 18px;
      }
    `;
  }

  // ============================================
  // DESIGN PROPERTY UTILITIES
  // ============================================

  /** Inline CSS text from a style object (shared helper; see utils/uc-css-text). */
  protected styleObjectToCss(styles: Record<string, unknown>): string {
    return styleObjectToCssText(styles);
  }

  /** Add `px` to unitless numbers (shared helper; see utils/uc-css-text). */
  protected addPixelUnit(value: string | number | undefined | null): string | undefined {
    return addPixelUnitToValue(value);
  }

  /**
   * Convert a style object to an inline CSS string
   * Use this for converting buildDesignStyles() output to a style attribute string
   * @param styles - Object with camelCase or kebab-case property names
   * @returns CSS string suitable for style attribute
   */
  public buildStyleString(styles: Record<string, string | number | undefined>): string {
    return Object.entries(styles)
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([key, value]) => {
        const cssKey = this._camelToKebab(key);
        return `${cssKey}: ${value}`;
      })
      .join('; ');
  }

  /**
   * Convert camelCase to kebab-case
   */
  private _camelToKebab(str: string): string {
    return str.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  }

  /**
   * Add pixel unit to a value if it's a number
   */
  protected _addPixelUnit(value: string | number | undefined): string {
    if (value === undefined || value === null || value === '') return '';
    if (typeof value === 'number') return `${value}px`;
    if (typeof value === 'string' && !isNaN(Number(value))) return `${value}px`;
    return String(value);
  }


  /**
   * Get padding CSS string from module design properties
   */
  protected getPaddingCss(effective: any): string {
    if (
      effective.padding_top ||
      effective.padding_right ||
      effective.padding_bottom ||
      effective.padding_left
    ) {
      const top = this._addPixelUnit(effective.padding_top) || '0';
      const right = this._addPixelUnit(effective.padding_right) || '0';
      const bottom = this._addPixelUnit(effective.padding_bottom) || '0';
      const left = this._addPixelUnit(effective.padding_left) || '0';
      return `${top} ${right} ${bottom} ${left}`;
    }
    return '';
  }

  /**
   * Get margin CSS string from module design properties
   */
  protected getMarginCss(effective: any): string {
    if (
      effective.margin_top ||
      effective.margin_right ||
      effective.margin_bottom ||
      effective.margin_left
    ) {
      const top = this._addPixelUnit(effective.margin_top) || '0';
      const right = this._addPixelUnit(effective.margin_right) || '0';
      const bottom = this._addPixelUnit(effective.margin_bottom) || '0';
      const left = this._addPixelUnit(effective.margin_left) || '0';
      return `${top} ${right} ${bottom} ${left}`;
    }
    return '';
  }

  /**
   * Get border CSS string from module design properties
   */
  protected getBorderCss(effective: any): string {
    if (effective.border_width) {
      const width = this._addPixelUnit(effective.border_width) || '0';
      const style = effective.border_style || 'solid';
      const color = effective.border_color || 'transparent';
      return `${width} ${style} ${color}`;
    }
    return '';
  }

  /**
   * Get background image CSS string from module design properties
   */
  protected getBackgroundImageCss(effective: any, hass?: HomeAssistant): string {
    if (!effective.background_image_type || effective.background_image_type === 'none') {
      // Fallback to legacy background_image if present
      if (effective.background_image) {
        return `url("${effective.background_image}")`;
      }
      return 'none';
    }

    switch (effective.background_image_type) {
      case 'upload': {
        if (effective.background_image && hass) {
          const resolved = getImageUrl(hass, effective.background_image);
          return `url("${resolved}")`;
        }
        break;
      }
      case 'url': {
        if (effective.background_image) {
          return `url("${effective.background_image}")`;
        }
        break;
      }
      case 'entity':
        if (effective.background_image_entity && hass?.states[effective.background_image_entity]) {
          const entityState = hass.states[effective.background_image_entity];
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

  /**
   * Build container styles from module design properties
   * This is the main method modules should use to apply all Design tab properties
   *
   * Handles: background (color, gradient, image, filter), padding, margin, border,
   * size (width, height, min/max), shadow, backdrop filter, position, overflow
   *
   * @param module - The module configuration
   * @param hass - Home Assistant instance (needed for entity-based images)
   * @returns Style object ready to be converted to CSS string via buildStyleString()
   */
  public buildDesignStyles(
    module: CardModule,
    hass?: HomeAssistant
  ): Record<string, string | undefined> {
    const mod = module as any;
    // Merge design properties with module root properties (design takes precedence)
    const effective = { ...mod, ...(mod.design || {}) } as any;

    const styles: Record<string, string | undefined> = {};

    // Get background image CSS
    const bgImage = this.getBackgroundImageCss(effective, hass);

    // Check if background filter is present - requires pseudo-element approach
    const hasBackgroundFilter =
      effective.background_filter && effective.background_filter !== 'none';

    if (hasBackgroundFilter) {
      // Use CSS variables for pseudo-element background filter approach
      styles.position = 'relative';
      styles.isolation = 'isolate';

      if (bgImage && bgImage !== 'none') {
        styles['--bg-image'] = bgImage;
      }
      if (effective.background_color) {
        styles['--bg-color'] = effective.background_color;
      }
      styles['--bg-size'] = effective.background_size || 'cover';
      styles['--bg-position'] = effective.background_position || 'center';
      styles['--bg-repeat'] = effective.background_repeat || 'no-repeat';
      styles['--bg-filter'] = effective.background_filter;
    } else {
      // Use computeBackgroundStyles for proper gradient and image layer handling
      const bgResult = computeBackgroundStyles({
        color: effective.background_color,
        fallback: 'transparent',
        image: bgImage !== 'none' ? bgImage : undefined,
        imageSize: effective.background_size || 'cover',
        imagePosition: effective.background_position || 'center',
        imageRepeat: effective.background_repeat || 'no-repeat',
      });

      // Apply background styles from the utility
      if (bgResult.styles.background && bgResult.styles.background !== 'transparent') {
        styles.background = bgResult.styles.background;
      }
      if (bgResult.styles.backgroundSize) {
        styles.backgroundSize = bgResult.styles.backgroundSize;
      }
      if (bgResult.styles.backgroundPosition) {
        styles.backgroundPosition = bgResult.styles.backgroundPosition;
      }
      if (bgResult.styles.backgroundRepeat) {
        styles.backgroundRepeat = bgResult.styles.backgroundRepeat;
      }
      if (bgResult.styles.backgroundColor && bgResult.styles.backgroundColor !== 'transparent') {
        styles.backgroundColor = bgResult.styles.backgroundColor;
      }
      // An explicit "transparent" must win over the pane background that card-style
      // modules (lock, alarm, climate...) paint by default.
      if (!styles.background && (!bgImage || bgImage === 'none') && isExplicitTransparent(effective.background_color)) {
        styles.background = 'transparent';
      }
    }

    // A module that paints its own background is a "surface". Flag it so the
    // active Ultra Card theme's stylesheet can hand it the theme radius when the
    // Design tab left border-radius empty. The flag is a no-op custom property
    // under HA Native (no theme stylesheet is injected), so nothing changes there.
    // "transparent" paints nothing, so it is not a surface (a theme would
    // otherwise frost an empty box).
    if (
      (effective.background_color && !isExplicitTransparent(effective.background_color)) ||
      (bgImage && bgImage !== 'none')
    ) {
      styles['--uc-design-surface'] = '1';
    }

    // Padding
    const padding = this.getPaddingCss(effective);
    if (padding) {
      styles.padding = padding;
    }

    // Margin
    const margin = this.getMarginCss(effective);
    if (margin) {
      styles.margin = margin;
    }

    // Border
    const border = this.getBorderCss(effective);
    if (border) {
      styles.border = border;
    }

    // Border radius
    if (effective.border_radius) {
      styles.borderRadius = this._addPixelUnit(effective.border_radius);
    }

    // Size properties
    if (effective.width) {
      styles.width = this._addPixelUnit(effective.width);
    }
    if (effective.height) {
      styles.height = this._addPixelUnit(effective.height);
    }
    if (effective.max_width) {
      styles.maxWidth = this._addPixelUnit(effective.max_width);
    }
    if (effective.max_height) {
      styles.maxHeight = this._addPixelUnit(effective.max_height);
    }
    if (effective.min_width) {
      styles.minWidth = this._addPixelUnit(effective.min_width);
    }
    if (effective.min_height) {
      styles.minHeight = this._addPixelUnit(effective.min_height);
    }

    // Backdrop filter
    if (effective.backdrop_filter) {
      styles.backdropFilter = effective.backdrop_filter;
      styles.webkitBackdropFilter = effective.backdrop_filter;
    }

    // Box shadow (support both h/v naming and x/y naming)
    const shadowH = effective.box_shadow_h ?? effective.box_shadow_x;
    const shadowV = effective.box_shadow_v ?? effective.box_shadow_y;
    if (
      shadowH !== undefined ||
      shadowV !== undefined ||
      effective.box_shadow_blur ||
      effective.box_shadow_spread ||
      effective.box_shadow_color
    ) {
      const x = shadowH || 0;
      const y = shadowV || 0;
      const blur = effective.box_shadow_blur || 0;
      const spread = effective.box_shadow_spread || 0;
      const color = effective.box_shadow_color || 'rgba(0,0,0,0.2)';
      const inset = effective.box_shadow_inset ? 'inset ' : '';
      styles.boxShadow = `${inset}${x}px ${y}px ${blur}px ${spread}px ${color}`;
    }

    // Position properties
    if (effective.position && effective.position !== 'static') {
      styles.position = effective.position;
    }
    if (effective.top !== undefined && effective.top !== '') {
      styles.top = this._addPixelUnit(effective.top);
    }
    if (effective.right !== undefined && effective.right !== '') {
      styles.right = this._addPixelUnit(effective.right);
    }
    if (effective.bottom !== undefined && effective.bottom !== '') {
      styles.bottom = this._addPixelUnit(effective.bottom);
    }
    if (effective.left !== undefined && effective.left !== '') {
      styles.left = this._addPixelUnit(effective.left);
    }
    if (effective.z_index !== undefined && effective.z_index !== '') {
      styles.zIndex = String(effective.z_index);
    }

    // Overflow
    if (effective.overflow) {
      styles.overflow = effective.overflow;
    }

    // 3D Transform (perspective + rotateX/Y/Z) — shared util keeps logic identical
    // across base modules, bar module, and row/column rendering.
    Object.assign(styles, build3dTransformStyles(effective));

    return styles;
  }

  /**
   * Compare state or attribute value with target; use numeric equality when both parse as numbers
   * (e.g. input_number 1 matches target "1.0").
   */
  protected _stateOrAttributeEquals(current: unknown, target: string): boolean {
    const curNum = this._parseNumber(current);
    const tgtNum = this._parseNumber(target);
    if (curNum !== null && tgtNum !== null) {
      return curNum === tgtNum;
    }
    return String(current) === String(target);
  }

  private _parseNumber(value: unknown): number | null {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const n = parseFloat(value);
      return !isNaN(n) ? n : null;
    }
    return null;
  }

  /**
   * Get animation configuration if conditions are met
   * Returns animation class and CSS variables for the animation wrapper, or null if no animation
   *
   * Handles:
   * - animation_type - the animation class (fadeIn, slideUp, pulse, etc.)
   * - animation_entity - entity to watch for state
   * - animation_trigger_type - 'state' or 'attribute'
   * - animation_attribute - attribute name if trigger type is 'attribute'
   * - animation_state - value to match
   * - animation_duration, animation_delay, animation_timing - CSS variables
   * - intro_animation, outro_animation - entry/exit animations
   *
   * @param module - The module configuration
   * @param hass - Home Assistant instance
   * @returns Object with class and styles, or null if no animation should be applied
   */
  protected getAnimationConfig(
    module: CardModule,
    hass: HomeAssistant
  ): { class: string; styles: Record<string, string> } | null {
    const mod = module as any;
    const effective = { ...mod, ...(mod.design || {}) } as any;

    // Get animation type (check both root and design)
    const animationType = effective.animation_type;

    // No animation configured
    if (!animationType || animationType === 'none') {
      return null;
    }

    // Get animation parameters
    const animationDuration = effective.animation_duration || '2s';
    const animationDelay = effective.animation_delay || '0s';
    const animationTiming = effective.animation_timing || 'ease';

    // Entity-based conditional animation
    const entityId = effective.animation_entity;
    const triggerType = effective.animation_trigger_type || 'state';
    const attribute = effective.animation_attribute;
    const targetState = effective.animation_state;

    // Evaluate if animation should be active
    let shouldAnimate = false;

    if (!entityId) {
      // No entity specified - always animate
      shouldAnimate = true;
    } else if (targetState && hass && hass.states[entityId]) {
      const entity = hass.states[entityId];
      if (triggerType === 'attribute' && attribute) {
        // Attribute-based trigger (numeric equality for input_number etc.)
        shouldAnimate = this._stateOrAttributeEquals(
          entity.attributes[attribute],
          targetState
        );
      } else {
        // State-based trigger (numeric equality for input_number etc.)
        shouldAnimate = this._stateOrAttributeEquals(entity.state, targetState);
      }
    }

    if (!shouldAnimate) {
      return null;
    }

    return {
      class: `animation-${animationType}`,
      styles: {
        '--animation-duration': animationDuration,
        '--animation-delay': animationDelay,
        '--animation-timing': animationTiming,
      },
    };
  }

  /**
   * Get intro animation configuration if configured
   * Returns animation class and CSS variables for intro animation, or null if none
   *
   * Intro animations play once on initial render (entry animation)
   * Uses separate timing properties from continuous animations:
   * - intro_animation_duration, intro_animation_delay, intro_animation_timing
   *
   * @param module - The module configuration
   * @returns Object with class and styles, or null if no intro animation
   */
  protected getIntroAnimationConfig(
    module: CardModule
  ): { class: string; styles: Record<string, string> } | null {
    const mod = module as any;
    const effective = { ...mod, ...(mod.design || {}) } as any;

    // Get intro animation type
    const introAnimation = effective.intro_animation;

    // No intro animation configured
    if (!introAnimation || introAnimation === 'none') {
      return null;
    }

    // Get intro animation parameters (separate from continuous animation)
    const duration = effective.intro_animation_duration || '0.5s';
    const delay = effective.intro_animation_delay || '0s';
    const timing = effective.intro_animation_timing || 'ease';

    return {
      class: `intro-animation-${introAnimation}`,
      styles: {
        '--intro-animation-duration': duration,
        '--intro-animation-delay': delay,
        '--intro-animation-timing': timing,
      },
    };
  }

  /**
   * Get hover effect class from module design properties
   * Uses the UcHoverEffectsService for consistent hover effects across all modules
   *
   * @param module - The module configuration
   * @returns CSS class string for hover effect, or empty string if none
   */
  public getHoverEffectClass(module: CardModule): string {
    const mod = module as any;
    const hoverEffect = mod.hover_effect || mod.design?.hover_effect;

    if (!hoverEffect || hoverEffect === 'none') {
      return '';
    }

    return UcHoverEffectsService.getHoverEffectClass(hoverEffect);
  }

  /**
   * Helper method to wrap content with animation wrapper if animation is configured
   * Use this in renderPreview() to easily add animation support
   *
   * Handles both:
   * - Continuous animations (animation_type with animation_duration/delay/timing)
   * - Intro animations (intro_animation with intro_animation_duration/delay/timing)
   *
   * @param content - The module content to potentially wrap
   * @param module - The module configuration
   * @param hass - Home Assistant instance
   * @returns The content, optionally wrapped in an animation div
   *
   * @example
   * ```typescript
   * const content = html`<div class="my-module">...</div>`;
   * return this.wrapWithAnimation(content, module, hass);
   * ```
   */
  protected wrapWithAnimation(
    content: TemplateResult,
    module: CardModule,
    hass: HomeAssistant
  ): TemplateResult {
    const continuousConfig = this.getAnimationConfig(module, hass);
    const introConfig = this.getIntroAnimationConfig(module);

    // No animations configured
    if (!continuousConfig && !introConfig) {
      return content;
    }

    // Build combined classes and styles
    const classes: string[] = ['module-animation-wrapper'];
    const combinedStyles: Record<string, string> = {};

    if (continuousConfig) {
      classes.push(continuousConfig.class);
      Object.assign(combinedStyles, continuousConfig.styles);
    }

    if (introConfig) {
      classes.push(introConfig.class);
      Object.assign(combinedStyles, introConfig.styles);
    }

    return html`
      <div class="${classes.join(' ')}" style="${this.buildStyleString(combinedStyles)}">
        ${content}
      </div>
    `;
  }
}
