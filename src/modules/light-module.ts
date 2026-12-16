import { TemplateResult, html } from 'lit';
import { hasLightTargets, resolveLightTargets } from '../utils/uc-light-targets';
import { localize } from '../localize/localize';
import type { HomeAssistant } from '../ha/types';
import { BaseUltraModule, ModuleMetadata } from './base-module';
import { CardModule, LightModule, UltraCardConfig, EntityMapping, EntityReference } from '../types';
import { UltraLinkComponent } from '../components/ultra-link';
import '../components/ultra-color-picker';
import '../components/uc-light-color-picker';
import { Z_INDEX } from '../utils/uc-z-index';
import { simpleEntityMapper } from '../components/uc-simple-entity-mapper';
import { entityMapper } from '../services/uc-entity-mapper';
import { ucConfirmService } from '../services/uc-confirm-service';
import { resolveThemedModuleStyle } from '../services/uc-theme-service';
import { UC_CONTROL_RECIPES, surfaceAttrs } from '../utils/uc-surface-recipes';
import {
  controlRecipeFromButtonStyle,
  isTextLikeButtonStyle,
  resolveControlButtonStyleString,
} from '../utils/uc-control-style-resolve';

import { UC_DEBUG } from '../utils/uc-debug';
import '../components/uc-textfield';
// Light color mode types based on Home Assistant's supported modes
export type LightColorMode =
  'onoff' | 'brightness' | 'color_temp' | 'hs' | 'xy' | 'rgb' | 'rgbw' | 'rgbww' | 'white';

// Light preset interface for saving/loading color configurations
export interface LightPreset {
  id: string;
  name: string; // Display name/label for the preset
  action?: 'turn_on' | 'turn_off' | 'toggle' | undefined; // Action type for this preset
  icon?: string | undefined; // Optional icon for button/icon display
  entities: string[]; // Entities this preset applies to
  areas?: string[] | undefined; // HA areas: every light in them is controlled (looked up live)
  labels?: string[] | undefined; // HA labels: every light carrying them is controlled (looked up live)
  brightness?: number | undefined; // 0-255
  color_temp?: number | undefined; // Mired value
  rgb_color?: number[] | undefined; // [r, g, b]
  hs_color?: number[] | undefined; // [hue, saturation]
  xy_color?: number[] | undefined; // [x, y]
  rgbw_color?: number[] | undefined; // [r, g, b, w]
  rgbww_color?: number[] | undefined; // [r, g, b, ww, cw]
  white?: number | undefined; // White value 0-255
  effect?: string | undefined; // Effect name
  effect_speed?: number | undefined; // Effect speed (WLED: 0-255)
  effect_intensity?: number | undefined; // Effect intensity (WLED: 0-255)
  effect_reverse?: boolean | undefined; // Reverse effect direction (WLED)
  transition_time?: number | undefined; // Override transition time for this preset
  // Visual customization
  text_color?: string | undefined; // Custom text color
  icon_color?: string | undefined; // Custom icon color
  button_color?: string | undefined; // Custom button background color
  use_light_color_for_icon?: boolean | undefined; // Use current light color for icon
  use_light_color_for_button?: boolean | undefined; // Use current light color for button
  use_icon_color_for_text?: boolean | undefined; // Use icon color for text
  smart_color?: boolean | undefined; // Auto-contrast text based on button background
  // Per-preset styling (recipes + legacy filled/outlined/text + 'theme')
  button_style?: string | undefined;
  show_label?: boolean | undefined; // Show preset name for this preset
  border_radius?: number | undefined; // Button border radius (0-50)
  // Color control toggles
  enable_color?: boolean | undefined; // Controls whether color values (RGB/HS/XY) are sent (default: true)
  enable_color_temp?: boolean | undefined; // Controls whether color_temp (MIRED) is sent (default: true)
}

// Color conversion utilities
export class ColorUtils {
  /**
   * Convert RGB to HEX
   */
  static rgbToHex(r: number, g: number, b: number): string {
    return (
      '#' +
      [r, g, b]
        .map(x => {
          const hex = x.toString(16);
          return hex.length === 1 ? '0' + hex : hex;
        })
        .join('')
    );
  }

  /**
   * Convert HEX to RGB
   */
  static hexToRgb(hex: string): number[] | null {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
      : null;
  }

  /**
   * Convert RGB to HSV
   */
  static rgbToHsv(r: number, g: number, b: number): number[] {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    const v = max;
    const d = max - min;
    const s = max === 0 ? 0 : d / max;

    if (max !== min) {
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }

    return [Math.round(h * 360), Math.round(s * 100), Math.round(v * 100)];
  }

  /**
   * Convert HSV to RGB
   */
  static hsvToRgb(h: number, s: number, v: number): number[] {
    h /= 360;
    s /= 100;
    v /= 100;

    const i = Math.floor(h * 6);
    const f = h * 6 - i;
    const p = v * (1 - s);
    const q = v * (1 - f * s);
    const t = v * (1 - (1 - f) * s);

    let r: number, g: number, b: number;

    switch (i % 6) {
      case 0:
        [r, g, b] = [v, t, p];
        break;
      case 1:
        [r, g, b] = [q, v, p];
        break;
      case 2:
        [r, g, b] = [p, v, t];
        break;
      case 3:
        [r, g, b] = [p, q, v];
        break;
      case 4:
        [r, g, b] = [t, p, v];
        break;
      case 5:
        [r, g, b] = [v, p, q];
        break;
      default:
        [r, g, b] = [0, 0, 0];
    }

    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  /**
   * Convert RGB to XY color space (CIE 1931)
   */
  static rgbToXy(r: number, g: number, b: number): number[] {
    // Normalize RGB values
    r = r / 255;
    g = g / 255;
    b = b / 255;

    // Apply gamma correction
    r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
    g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
    b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;

    // Convert to XYZ using sRGB matrix
    const X = r * 0.4124 + g * 0.3576 + b * 0.1805;
    const Y = r * 0.2126 + g * 0.7152 + b * 0.0722;
    const Z = r * 0.0193 + g * 0.1192 + b * 0.9505;

    // Calculate xy coordinates
    const sum = X + Y + Z;
    if (sum === 0) return [0.3127, 0.329]; // White point

    return [X / sum, Y / sum];
  }

  /**
   * Convert XY to RGB
   */
  static xyToRgb(x: number, y: number, brightness: number = 1): number[] {
    const z = 1 - x - y;
    const Y = brightness;
    const X = (Y / y) * x;
    const Z = (Y / y) * z;

    // Convert XYZ to RGB using sRGB matrix
    let r = X * 3.2406 + Y * -1.5372 + Z * -0.4986;
    let g = X * -0.9689 + Y * 1.8758 + Z * 0.0415;
    let b = X * 0.0557 + Y * -0.204 + Z * 1.057;

    // Apply gamma correction
    r = r <= 0.0031308 ? 12.92 * r : 1.055 * Math.pow(r, 1 / 2.4) - 0.055;
    g = g <= 0.0031308 ? 12.92 * g : 1.055 * Math.pow(g, 1 / 2.4) - 0.055;
    b = b <= 0.0031308 ? 12.92 * b : 1.055 * Math.pow(b, 1 / 2.4) - 0.055;

    // Clamp values
    r = Math.max(0, Math.min(1, r));
    g = Math.max(0, Math.min(1, g));
    b = Math.max(0, Math.min(1, b));

    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  /**
   * Convert Kelvin to Mired
   */
  static kelvinToMired(kelvin: number): number {
    return Math.round(1000000 / kelvin);
  }

  /**
   * Convert Mired to Kelvin
   */
  static miredToKelvin(mired: number): number {
    return Math.round(1000000 / mired);
  }

  /**
   * Calculate warm/cool white mix for RGBWW lights
   */
  static calculateWwCwMix(
    colorTemp: number,
    minMired: number,
    maxMired: number
  ): { ww: number; cw: number } {
    const clampedTemp = Math.max(minMired, Math.min(maxMired, colorTemp));
    const ratio = (clampedTemp - minMired) / (maxMired - minMired);

    return {
      ww: Math.round((1 - ratio) * 255),
      cw: Math.round(ratio * 255),
    };
  }
}

export class UltraLightModule extends BaseUltraModule {
  metadata: ModuleMetadata = {
    type: 'light',
    title: 'Light Control',
    description: 'Advanced light control with color, brightness, and effects',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:lightbulb',
    category: 'interactive',
    tags: ['light', 'color', 'brightness', 'control', 'smart'],
  };

  createDefault(id?: string, hass?: HomeAssistant): LightModule {
    return {
      id: id || this.generateId('light'),
      type: 'light',
      presets: [
        {
          id: this.generateId('preset'),
          // A new Light Control starts as a plain on/off button for one light
          // (named after it once a light is picked); scenes with colours and
          // effects are opt-in via the Color toggles below or extra presets.
          name: 'Light',
          action: 'toggle' as const,
          entities: [],
          brightness: 255,
          rgb_color: [255, 255, 255],
          effect: '', // Initialize effect property
          effect_speed: 128, // Default WLED speed (middle value)
          effect_intensity: 128, // Default WLED intensity (middle value)
          effect_reverse: false, // Default direction
          // Visual defaults
          text_color: 'var(--text-primary-color)',
          icon_color: 'var(--primary-color)',
          button_color: 'var(--primary-color)',
          use_light_color_for_icon: false,
          use_light_color_for_button: true,
          use_icon_color_for_text: false,
          smart_color: true, // Enable smart contrast by default
          button_style: 'theme',
          show_label: true,
          border_radius: 8,
          enable_color: false, // Keep the light's own colour unless the user opts in
          enable_color_temp: false,
        } as LightPreset,
      ],
      layout: 'buttons', // buttons, grid
      button_alignment: 'center', // center, left, right, space-between, space-around, space-evenly
      allow_wrapping: true, // Allow buttons to wrap by default
      button_gap: 0.8, // Gap between buttons in rem
      columns: 3, // For grid layout
      show_labels: true,
      // Defer to the active theme's control recipe (same as Button Input).
      button_style: 'theme',
      default_transition_time: 0.5,
      // Standard action configuration
      tap_action: { action: 'nothing' },
      hold_action: { action: 'nothing' },
      double_tap_action: { action: 'nothing' },
      // Logic (visibility) defaults
      display_mode: 'always',
      display_conditions: [],
    };
  }

  private getButtonStyleOptions(lang: string): Array<{ value: string; label: string }> {
    const title = (s: string) => s.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    return [
      ...UC_CONTROL_RECIPES.map(v => ({ value: v, label: title(v) })),
      { value: 'filled', label: 'Filled (solid background)' },
      { value: 'outlined', label: 'Outlined (border only)' },
      { value: 'text', label: 'Text (minimal style)' },
    ];
  }

  private getSupportedColorModes(entityId: string, hass: HomeAssistant): LightColorMode[] {
    const entity = hass.states[entityId];
    if (!entity || !entity.attributes.supported_color_modes) {
      return ['onoff'];
    }
    return entity.attributes.supported_color_modes as LightColorMode[];
  }

  private hasRgbwwSupport(entities: string[], hass: HomeAssistant): boolean {
    if (!entities || entities.length === 0) return false;
    return entities.some(entityId => {
      const entity = hass.states[entityId];
      const modes = entity?.attributes.supported_color_modes || [];

      // True RGBWW lights
      const hasRgbww = modes.some(
        (mode: string) => mode === 'rgbww' || mode === 'rgbcct' || mode === 'rgbww_color'
      );

      // OR lights that support BOTH color AND temperature
      const hasColor = modes.some(
        (mode: string) => mode === 'xy' || mode === 'hs' || mode === 'rgb'
      );
      const hasColorTemp = modes.includes('color_temp');
      const hasBothModes = hasColor && hasColorTemp;

      return hasRgbww || hasBothModes;
    });
  }

  private getCurrentColorMode(entityId: string, hass: HomeAssistant): LightColorMode {
    const entity = hass.states[entityId];
    return (entity?.attributes.color_mode as LightColorMode) || 'onoff';
  }

  private getEffectList(entityId: string, hass: HomeAssistant): string[] {
    const entity = hass.states[entityId];
    const effectList = entity?.attributes.effect_list || [];
    return effectList;
  }

  private findSimilarEffect(targetEffect: string, availableEffects: string[]): string | null {
    const target = targetEffect.toLowerCase();

    // Direct match first
    const directMatch = availableEffects.find(effect => effect.toLowerCase() === target);
    if (directMatch) return directMatch;

    // Partial match - look for similar effects
    const partialMatch = availableEffects.find(effect => {
      const effectLower = effect.toLowerCase();
      return effectLower.includes(target) || target.includes(effectLower);
    });
    if (partialMatch) return partialMatch;

    // Semantic matching for common effect types
    const semanticMappings: Record<string, string[]> = {
      colorloop: ['rainbow', 'color_loop', 'colorloop'],
      rainbow: ['colorloop', 'rainbow', 'color_loop'],
      strobe: ['blink', 'flash', 'strobe'],
      blink: ['strobe', 'flash', 'blink'],
      breathe: ['fade', 'breathing', 'breathe'],
      fade: ['breathe', 'breathing', 'fade'],
      solid: ['static', 'solid', 'none'],
    };

    const mappings = semanticMappings[target] || [];
    for (const mapping of mappings) {
      const semanticMatch = availableEffects.find(effect => effect.toLowerCase().includes(mapping));
      if (semanticMatch) return semanticMatch;
    }

    return null;
  }

  private getCommonSupportedEffects(entities: string[], hass: HomeAssistant): string[] {
    if (entities.length === 0) {
      return ['colorloop', 'random']; // Fallback common effects
    }

    // Get effect lists from all entities
    const allEffectLists = entities.map(entityId => this.getEffectList(entityId, hass));

    // Find effects supported by all entities
    if (allEffectLists.length === 1) {
      return allEffectLists[0];
    }

    // Find intersection of all effect lists (case-insensitive)
    const commonEffects = allEffectLists.reduce((common, current) => {
      return common.filter(effect =>
        current.some(currentEffect => effect.toLowerCase() === currentEffect.toLowerCase())
      );
    });

    // If no common effects, return a curated list of universal effects that most devices support
    if (commonEffects.length === 0) {
      // Try to find effects with similar names across devices (case-insensitive partial matching)
      const universalEffects: string[] = [];
      const searchTerms = [
        'colorloop',
        'color_loop',
        'rainbow',
        'strobe',
        'flash',
        'blink',
        'fade',
        'breathe',
        'breathing',
        'solid',
        'static',
      ];

      for (const term of searchTerms) {
        for (const effectList of allEffectLists) {
          const matchingEffect = effectList.find(effect =>
            effect.toLowerCase().includes(term.toLowerCase())
          );
          if (matchingEffect && !universalEffects.includes(matchingEffect)) {
            // Check if this effect (or similar) exists in ALL device lists
            const existsInAll = allEffectLists.every(list =>
              list.some(
                effect =>
                  effect.toLowerCase().includes(term.toLowerCase()) ||
                  effect.toLowerCase() === matchingEffect.toLowerCase()
              )
            );
            if (existsInAll) {
              universalEffects.push(matchingEffect);
            }
          }
        }
      }

      // If still no universal effects, return basic fallback
      if (universalEffects.length === 0) {
        return ['colorloop', 'strobe', 'fade']; // Basic effects most devices should support
      }

      return universalEffects;
    }

    return commonEffects;
  }

  private getColorTempRange(entityId: string, hass: HomeAssistant): { min: number; max: number } {
    const entity = hass.states[entityId];
    return {
      min: entity?.attributes.min_mireds || 153, // ~6500K
      max: entity?.attributes.max_mireds || 500, // ~2000K
    };
  }

  /**
   * Returns the most restrictive Mired range across all entities in a preset so the
   * color-picker slider only allows values every entity in the preset can actually handle.
   */
  private getPresetColorTempRange(
    preset: LightPreset,
    hass: HomeAssistant
  ): { min: number; max: number } {
    const entities = resolveLightTargets(preset, hass);
    if (entities.length === 0) return { min: 153, max: 500 };

    let min = 153;
    let max = 500;
    for (const entityId of entities) {
      const entity = hass.states[entityId];
      if (!entity) continue;
      // Higher minimum = more restrictive (cooler limit moves down)
      min = Math.max(min, entity.attributes.min_mireds || 153);
      // Lower maximum = more restrictive (warmer limit moves up)
      max = Math.min(max, entity.attributes.max_mireds || 500);
    }
    // Guard against degenerate ranges
    return min < max ? { min, max } : { min: 153, max: 500 };
  }

  private async callLightService(
    action: string,
    entityId: string,
    serviceData: any,
    hass: HomeAssistant
  ): Promise<void> {
    try {
      await hass.callService('light', action, {
        entity_id: entityId,
        ...serviceData,
      });
    } catch (error) {
      console.error(`Failed to call light.${action} for ${entityId}:`, error);
      console.error('Service data was:', serviceData);

      // Show toast notification for errors
      const event = new CustomEvent('hass-notification', {
        detail: { message: `Failed to control light ${entityId}: ${error}` },
      });
      document.dispatchEvent(event);
    } finally {
      // Keep live card / preview in sync even when nested under tabs/containers.
      this.triggerPreviewUpdate(true);
    }
  }

  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const lightModule = module as LightModule;
    const lang = hass?.locale?.language || 'en';

    return html`
      ${this.injectUcFormStyles()}
      <div class="general-tab">
        <!-- Preset Configuration -->
        <div class="presets-configuration">
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
          >
            ${localize('editor.light.section_presets', lang, 'Light Presets')}
          </div>
          <div class="field-description" style="margin-bottom: 16px;">
            ${localize('editor.light.section_presets_desc', lang, 'Configure light presets with specific colors, brightness, and effects. Each preset can control different entities.')}
          </div>

          ${(lightModule.presets || []).map((preset, index) =>
            this.renderPresetEditor(preset, index, lightModule, hass, updateModule, config)
          )}

          <button
            class="add-preset-btn"
            @click=${() => this.addPreset(lightModule, updateModule)}
            style="width: 100%; padding: 12px; border: 2px dashed var(--primary-color); background: transparent; color: var(--uc-primary-ink, var(--primary-color)); border-radius: var(--uc-r-8, 8px); cursor: pointer; font-size: 14px; font-weight: 500; margin-top: 16px;"
          >
            ${localize('editor.light.add_preset', lang, '+ Add New Preset')}
          </button>
        </div>

        <!-- Layout Configuration -->
        <div
          class="settings-section"
          style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 16px; margin-top: 32px;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
          >
            ${localize('editor.light.section_layout', lang, 'Layout Configuration')}
          </div>
          <div class="field-description" style="margin-bottom: 16px;">
            Configure how preset buttons are arranged and displayed
          </div>

          <!-- Layout Style -->
          ${this.renderFieldSection(
            'Layout Style',
            'Choose the overall arrangement style for preset buttons',
            hass,
            { layout: lightModule.layout || 'buttons' },
            [
              this.selectField('layout', [
                { value: 'buttons', label: 'Flexible Buttons' },
                { value: 'grid', label: 'Grid Layout' },
              ]),
            ],
            (e: CustomEvent) => {
              const next = e.detail.value.layout;
              if (next === lightModule.layout) return;
              updateModule({ layout: next });
              this.triggerPreviewUpdate();
            }
          )}

          <!-- Button Alignment -->
          ${this.renderFieldSection(
            'Button Alignment',
            'Choose how buttons are aligned within the container',
            hass,
            { button_alignment: lightModule.button_alignment || 'center' },
            [
              this.selectField('button_alignment', [
                { value: 'left', label: 'Left' },
                { value: 'center', label: 'Center' },
                { value: 'right', label: 'Right' },
                { value: 'space-between', label: 'Space Between' },
                { value: 'space-around', label: 'Space Around' },
                { value: 'space-evenly', label: 'Space Evenly' },
              ]),
            ],
            (e: CustomEvent) => {
              const next = e.detail.value.button_alignment;
              if (next === lightModule.button_alignment) return;
              updateModule({ button_alignment: next });
              this.triggerPreviewUpdate();
            }
          )}
          </div>
        </div>

        <!-- Allow Wrapping Toggle -->
        ${this.renderSettingsSection(
          localize('editor.light.section_wrapping', lang, 'Button Wrapping'),
          localize(
            'editor.light.section_wrapping_desc',
            lang,
            'Control whether buttons wrap to the next line'
          ),
          [
            {
              title: 'Allow Button Wrapping',
              description:
                'Allow buttons to wrap to the next line when they exceed the container width',
              hass,
              data: { allow_wrapping: lightModule.allow_wrapping ?? true },
              schema: [this.booleanField('allow_wrapping')],
              onChange: (e: CustomEvent) => {
                updateModule({ allow_wrapping: e.detail.value.allow_wrapping });
                this.triggerPreviewUpdate();
              },
            },
          ]
        )}

        <!-- Gap Configuration -->
        <div
          class="settings-section"
          style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 16px;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
          >
            Gap Configuration
          </div>

          ${this.renderSliderField(
            'Gap Between Buttons',
            'Set the spacing between preset buttons (in rem units)',
            lightModule.button_gap || 0.8,
            0.8,
            0,
            5,
            0.1,
            (value: number) => {
              updateModule({ button_gap: value });
              this.triggerPreviewUpdate();
            },
            'rem'
          )}
        </div>
        ${
          lightModule.layout === 'grid'
            ? html`
                <div
                  class="settings-section"
                  style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 16px;"
                >
                  <div
                    class="section-title"
                    style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
                  >
                    Grid Settings
                  </div>
                  <div class="field-description" style="margin-bottom: 16px;">
                    Configure grid layout options
                  </div>

                  ${this.renderFieldSection(
                    'Columns',
                    'Number of columns in grid layout',
                    hass,
                    { columns: lightModule.columns || 3 },
                    [
                      this.selectField('columns', [
                        { value: '1', label: '1 Column' },
                        { value: '2', label: '2 Columns' },
                        { value: '3', label: '3 Columns' },
                        { value: '4', label: '4 Columns' },
                        { value: '5', label: '5 Columns' },
                        { value: '6', label: '6 Columns' },
                      ]),
                    ],
                    (e: CustomEvent) => {
                      const next = Number(e.detail.value.columns);
                      if (isNaN(next) || next === lightModule.columns) return;
                      updateModule({ columns: next });
                      this.triggerPreviewUpdate();
                    }
                  )}
                </div>
              `
            : ''
        }

        <!-- Global Settings -->
        <div
          class="settings-section"
          style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 16px;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
          >
            Global Settings
          </div>
          <div class="field-description" style="margin-bottom: 16px;">
            Settings that apply to all presets
          </div>

          ${this.renderSliderField(
            'Default Transition Time',
            'Default transition time for all presets (can be overridden per preset)',
            lightModule.default_transition_time ?? 0.5,
            0.5,
            0,
            10,
            0.1,
            (value: number) => {
              if (value === lightModule.default_transition_time) return;
              updateModule({ default_transition_time: value });
              this.triggerPreviewUpdate();
            },
            's'
          )}

          ${this.renderFieldSection(
            'Button Style',
            'Default visual style for preset buttons. Theme inherits the card theme control recipe. Per-preset styles can override this.',
            hass,
            { button_style: lightModule.button_style || 'theme' },
            [
              this.selectField(
                'button_style',
                this.withThemeInheritOption(
                  lang,
                  config,
                  'light',
                  'button_style',
                  'flat',
                  this.getButtonStyleOptions(lang)
                )
              ),
            ],
            (e: CustomEvent) => {
              updateModule({ button_style: e.detail.value.button_style });
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }
          )}
          </div>
        </div>

        <!-- Preset Configuration -->
        <div class="presets-configuration">
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
          >
            Light Presets
          </div>
          <div class="field-description" style="margin-bottom: 16px;">
            Configure light presets with specific colors, brightness, and effects. Each preset can
            control different entities.
          </div>

          ${(lightModule.presets || []).map((preset, index) =>
            this.renderPresetEditor(preset, index, lightModule, hass, updateModule, config)
          )}

          <button
            class="add-preset-btn"
            @click=${() => this.addPreset(lightModule, updateModule)}
            style="width: 100%; padding: 12px; border: 2px dashed var(--primary-color); background: transparent; color: var(--uc-primary-ink, var(--primary-color)); border-radius: var(--uc-r-8, 8px); cursor: pointer; font-size: 14px; font-weight: 500; margin-top: 16px;"
          >
            + Add New Preset
          </button>
        </div>
        ${this.renderLightExtraSettings(module, hass, updateModule)}
      </div>
    `;
  }

  /** Import/Export + Advanced options, shown at the end of the General tab. */
  private renderLightExtraSettings(
    module: CardModule,
    hass: HomeAssistant,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const lightModule = module as LightModule;
    const lang = hass?.locale?.language || 'en';

    return html`
      <div class="light-extra-settings">
        <!-- Import/Export Presets -->
        ${this.renderSettingsSection(
          localize('editor.light.section_import_export', lang, 'Import/Export'),
          localize(
            'editor.light.section_import_export_desc',
            lang,
            'Save and share your preset configurations'
          ),
          [
            {
              title: 'Export Presets',
              description: 'Export all presets as JSON for backup or sharing',
              hass,
              data: { export_ready: (lightModule.presets || []).length > 0 },
              schema: [
                {
                  name: 'export_ready',
                  label: 'Export Configuration',
                  selector: {
                    action: {
                      text: 'Export JSON',
                    },
                  },
                },
              ],
              onChange: () => this.exportPresets(lightModule),
            },
            {
              title: 'Import Presets',
              description: 'Import presets from JSON configuration',
              hass,
              data: { import_data: '' },
              schema: [
                {
                  name: 'import_data',
                  label: 'Paste JSON Configuration',
                  selector: {
                    text: {
                      multiline: true,
                      placeholder: 'Paste exported JSON here...',
                    },
                  },
                },
              ],
              onChange: (e: CustomEvent) =>
                this.importPresets(e.detail.value.import_data, lightModule, updateModule, hass),
            },
          ]
        )}

        <!-- Advanced Options -->
        ${this.renderSettingsSection(
          localize('editor.light.section_advanced', lang, 'Advanced Options'),
          localize('editor.light.section_advanced_desc', lang, 'Fine-tune module behavior'),
          [
            {
              title: 'Confirm Actions',
              description: 'Show confirmation dialog before applying presets',
              hass,
              data: { confirm_actions: lightModule.confirm_actions ?? false },
              schema: [this.booleanField('confirm_actions')],
              onChange: (e: CustomEvent) => {
                updateModule({ confirm_actions: e.detail.value.confirm_actions });
                this.triggerPreviewUpdate();
              },
            },
            {
              title: 'Show Status Feedback',
              description: 'Show visual feedback when presets are applied',
              hass,
              data: { show_feedback: lightModule.show_feedback ?? true },
              schema: [this.booleanField('show_feedback')],
              onChange: (e: CustomEvent) => {
                updateModule({ show_feedback: e.detail.value.show_feedback });
                this.triggerPreviewUpdate();
              },
            },
          ]
        )}
      </div>
    `;
  }

  // Track expanded presets (similar to dropdown module)
  private expandedPresets: Set<string> = new Set();
  private draggedPresetIndex: number | null = null;

  // Preset editor for individual presets (mimicking dropdown module structure)
  private renderPresetEditor(
    preset: LightPreset,
    index: number,
    lightModule: LightModule,
    hass: HomeAssistant,
    updateModule: (updates: Partial<CardModule>) => void,
    config?: UltraCardConfig
  ): TemplateResult {
    const updatePreset = (updates: Partial<LightPreset>) => {
      const newPresets = [...(lightModule.presets || [])];
      newPresets[index] = { ...preset, ...updates };
      updateModule({ presets: newPresets });
      this.triggerPreviewUpdate();
    };

    const deletePreset = () => {
      const newPresets = [...(lightModule.presets || [])];
      newPresets.splice(index, 1);
      updateModule({ presets: newPresets });
      this.triggerPreviewUpdate();
    };

    const duplicatePreset = () => {
      const newPreset = {
        ...preset,
        id: this.generateId('preset'),
        name: `${preset.name} Copy`,
      };
      const newPresets = [...(lightModule.presets || []), newPreset];
      updateModule({ presets: newPresets });
      this.triggerPreviewUpdate();
    };

    const movePreset = (fromIndex: number, toIndex: number) => {
      const newPresets = [...(lightModule.presets || [])];
      const [movedPreset] = newPresets.splice(fromIndex, 1);
      newPresets.splice(toIndex, 0, movedPreset);
      updateModule({ presets: newPresets });
      this.triggerPreviewUpdate();
    };

    return html`
      <div
        class="preset-item"
        style="margin-bottom: 24px; background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); border: 1px solid var(--divider-color); overflow: hidden;"
        data-preset-id="${preset.id}"
        data-preset-index="${index}"
        @dragover=${(e: DragEvent) => this.handlePresetDragOver(e)}
        @dragenter=${(e: DragEvent) => this.handlePresetDragEnter(e)}
        @dragleave=${(e: DragEvent) => this.handlePresetDragLeave(e)}
        @drop=${(e: DragEvent) => this.handlePresetDrop(e, index, movePreset)}
      >
        <div
          class="preset-header"
          style="display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; background: rgba(var(--rgb-primary-color), 0.05); border-bottom: 1px solid var(--divider-color); cursor: pointer;"
          @click=${(e: Event) => this.togglePresetHeader(e)}
        >
          <div style="display: flex; align-items: center; gap: 12px;">
            <div
              class="drag-handle"
              style="padding: 8px; margin: -8px; cursor: grab; border-radius: var(--uc-r-4, 4px); transition: background-color 0.2s ease;"
              draggable="true"
              @dragstart=${(e: DragEvent) => this.handlePresetDragStart(e, index)}
              @dragend=${(e: DragEvent) => this.handlePresetDragEnd(e)}
              @click=${(e: Event) => e.stopPropagation()}
              @mousedown=${(e: Event) => e.stopPropagation()}
              .title=${'Drag to reorder'}
              @mouseenter=${(e: Event) => {
                const target = e.target as HTMLElement;
                target.style.backgroundColor = 'rgba(var(--rgb-primary-color), 0.1)';
              }}
              @mouseleave=${(e: Event) => {
                const target = e.target as HTMLElement;
                target.style.backgroundColor = 'transparent';
              }}
            >
              <ha-icon
                icon="mdi:drag"
                style="color: var(--secondary-text-color); pointer-events: none;"
              ></ha-icon>
            </div>
            <div style="font-weight: 600; color: var(--primary-text-color);">
              ${preset.name || `Preset ${index + 1}`}
            </div>
            ${
              preset.icon
                ? html`<ha-icon
                    icon="${preset.icon}"
                    style="color: var(--uc-primary-ink, var(--primary-color));"
                  ></ha-icon>`
                : ''
            }
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <ha-icon-button
              @click=${(e: Event) => {
                e.stopPropagation();
                duplicatePreset();
              }}
              .title=${'Duplicate preset'}
            >
              <ha-icon icon="mdi:content-duplicate"></ha-icon>
            </ha-icon-button>
            <ha-icon-button
              @click=${(e: Event) => {
                e.stopPropagation();
                deletePreset();
              }}
              .title=${'Delete preset'}
              .disabled=${(lightModule.presets || []).length <= 1}
            >
              <ha-icon icon="mdi:delete"></ha-icon>
            </ha-icon-button>
            <ha-icon
              class="expand-caret"
              icon="mdi:chevron-down"
              style="color: var(--secondary-text-color); transition: transform 0.2s ease; transform: ${
                this.expandedPresets.has(preset.id) ? 'rotate(180deg)' : 'rotate(0deg)'
              }; cursor: pointer; padding: 8px; margin: -8px;"
              @click=${(e: Event) => {
                e.stopPropagation();

                // Find elements directly from the event
                const caret = e.target as HTMLElement;
                const card = caret.closest('.preset-item') as HTMLElement;
                const content = card?.querySelector('.preset-content') as HTMLElement;

                if (card && content && caret) {
                  const id = card.getAttribute('data-preset-id') || '';

                  // Toggle state
                  if (this.expandedPresets.has(id)) {
                    this.expandedPresets.delete(id);
                    content.style.display = 'none';
                    caret.style.transform = 'rotate(0deg)';
                  } else {
                    this.expandedPresets.add(id);
                    content.style.display = 'block';
                    caret.style.transform = 'rotate(180deg)';
                  }
                }
              }}
            ></ha-icon>
          </div>
        </div>

        <div
          class="preset-content"
          style="padding: 16px; display: ${this.expandedPresets.has(preset.id) ? 'block' : 'none'};"
        >
          ${this.renderPresetConfiguration(preset, hass, updatePreset, lightModule, config)}
        </div>
      </div>
    `;
  }

  // Preset configuration content (the rich light controls)
  private renderPresetConfiguration(
    preset: LightPreset,
    hass: HomeAssistant,
    updatePreset: (updates: Partial<LightPreset>) => void,
    lightModule: LightModule,
    config?: UltraCardConfig
  ): TemplateResult {
    const lang = hass?.locale?.language || 'en';
    return html`
      <!-- Action Selection -->
      <div class="field-group" style="margin-bottom: 16px;">
        ${this.renderFieldSection(
          'Preset Action',
          'Choose what this preset should do',
          hass,
          { action: preset.action || 'turn_on' },
          [
            this.selectField('action', [
              { value: 'turn_on', label: 'Turn On (with settings)' },
              { value: 'turn_off', label: 'Turn Off' },
              { value: 'toggle', label: 'Toggle' },
            ]),
          ],
          (e: CustomEvent) => updatePreset({ action: e.detail.value.action })
        )}
      </div>

      <!-- Preset Name -->
      <div class="field-group" style="margin-bottom: 16px;">
        <div class="field-title" style="font-size: 16px; font-weight: 600; margin-bottom: 4px;">
          Preset Name
        </div>
        <div class="field-description" style="margin-bottom: 12px;">
          Display name for this preset
        </div>
        <uc-textfield
          .value=${preset.name || ''}
          placeholder="Enter preset name"
          @input=${(e: Event) => {
            const target = e.target as any;
            const input = target.shadowRoot?.querySelector('input') || target;
            const value = target.value;
            const cursorPosition = input.selectionStart;
            const cursorEnd = input.selectionEnd;

            // Update immediately
            updatePreset({ name: value });

            // Preserve cursor position after re-render
            requestAnimationFrame(() => {
              if (input && typeof cursorPosition === 'number') {
                target.value = value;
                input.value = value;
                input.setSelectionRange(cursorPosition, cursorEnd || cursorPosition);
              }
            });
            setTimeout(() => {
              if (input && typeof cursorPosition === 'number') {
                target.value = value;
                input.value = value;
                input.setSelectionRange(cursorPosition, cursorEnd || cursorPosition);
              }
            }, 0);
            setTimeout(() => {
              if (input && typeof cursorPosition === 'number') {
                target.value = value;
                input.value = value;
                input.setSelectionRange(cursorPosition, cursorEnd || cursorPosition);
              }
            }, 10);
          }}
          style="width: 100%; --mdc-theme-primary: var(--primary-color);"
        ></uc-textfield>
      </div>

      <!-- Preset Icon -->
      <div class="field-group" style="margin-bottom: 16px;">
        <div class="field-title" style="font-size: 16px; font-weight: 600; margin-bottom: 4px;">
          Preset Icon
        </div>
        <div class="field-description" style="margin-bottom: 12px;">
          Optional icon for this preset (e.g., mdi:lightbulb)
        </div>
        ${this.renderUcForm(
          hass,
          { icon: preset.icon || '' },
          [this.iconField('icon')],
          (e: CustomEvent) => updatePreset(e.detail.value),
          false
        )}
      </div>

      <!-- Entity Selection -->
      <div class="field-group" style="margin-bottom: 16px;">
        ${this.renderFieldSection(
          localize('editor.light.target_entities', lang, 'Target Entities'),
          localize(
            'editor.light.target_entities_desc',
            lang,
            'Select which lights this preset will control'
          ),
          hass,
          { entities: preset.entities || [] },
          [
            {
              name: 'entities',
              selector: {
                entity: {
                  domain: ['light', 'group'],
                  multiple: true,
                },
              },
            },
          ],
          (e: CustomEvent) => updatePreset({ entities: e.detail.value.entities })
        )}

        <div style="margin-top: 16px;">
          ${this.renderFieldSection(
            localize('editor.light.target_areas', lang, 'Target Areas'),
            localize(
              'editor.light.target_areas_desc',
              lang,
              'Control every light in these areas. Lights added to an area later are included automatically.'
            ),
            hass,
            { areas: preset.areas || [] },
            [{ name: 'areas', selector: { area: { multiple: true } } }],
            (e: CustomEvent) => {
              const v = e.detail.value.areas;
              const areas = Array.isArray(v) ? v : v ? [v] : [];
              updatePreset({ areas: areas.length ? areas : undefined });
            }
          )}
        </div>

        <div style="margin-top: 16px;">
          ${this.renderFieldSection(
            localize('editor.light.target_labels', lang, 'Target Labels'),
            localize(
              'editor.light.target_labels_desc',
              lang,
              'Control every light with these labels (on the light, its device, or its area). Newly labelled lights are included automatically.'
            ),
            hass,
            { labels: preset.labels || [] },
            [{ name: 'labels', selector: { label: { multiple: true } } }],
            (e: CustomEvent) => {
              const v = e.detail.value.labels;
              const labels = Array.isArray(v) ? v : v ? [v] : [];
              updatePreset({ labels: labels.length ? labels : undefined });
            }
          )}
        </div>

        ${
          preset.areas?.length || preset.labels?.length
            ? (() => {
                const count = resolveLightTargets(preset, hass).length;
                return html`
                  <div
                    class="light-target-count"
                    style="margin-top: 8px; font-size: 13px; color: var(--secondary-text-color);"
                  >
                    ${
                      count === 1
                        ? localize(
                            'editor.light.target_count_one',
                            lang,
                            'This preset controls 1 light right now.'
                          )
                        : localize(
                            'editor.light.target_count',
                            lang,
                            'This preset controls {count} lights right now.'
                          ).replace('{count}', String(count))
                    }
                  </div>
                `;
              })()
            : ''
        }

        ${
          (preset.action || 'turn_on') !== 'turn_off'
            ? html`
                <!-- Light Controls: Color, White, Effects & Test -->
                <div class="light-controls-section" style="margin-top: 20px; margin-bottom: 20px;">
                  <div
                    style="font-weight: 600; margin-bottom: 16px; color: var(--primary-text-color); font-size: 16px;"
                  >
                    ${localize('editor.light.light_controls', lang, 'Light Controls')}
                  </div>

                  <uc-light-color-picker
                    .hass=${hass}
                    .rgb_color=${preset.rgb_color}
                    .hs_color=${preset.hs_color}
                    .xy_color=${preset.xy_color}
                    .color_temp=${preset.color_temp}
                    .effect=${preset.effect}
                    .effect_speed=${preset.effect_speed}
                    .effect_intensity=${preset.effect_intensity}
                    .effect_reverse=${preset.effect_reverse}
                    .effect_list=${this.getCommonSupportedEffects(resolveLightTargets(preset, hass), hass)}
                    .mode=${
                      this.getPresetLightMode(preset) === 'effect'
                        ? 'effect'
                        : this.getPresetColorMode(preset)
                    }
                    .min_mireds=${this.getPresetColorTempRange(preset, hass).min}
                    .max_mireds=${this.getPresetColorTempRange(preset, hass).max}
                    .rgbww_mode=${this.hasRgbwwSupport(resolveLightTargets(preset, hass), hass)}
                    .enable_color=${preset.enable_color ?? true}
                    .enable_color_temp=${preset.enable_color_temp ?? true}
                    @color-changed=${(e: CustomEvent) => {
                      const detail = e.detail;
                      const updates: Partial<LightPreset> = {};

                      if (detail.mode === 'effect') {
                        updates.effect = detail.effect || '';
                        // Clear ALL color parameters when effect is set
                        updates.color_temp = undefined;
                        updates.rgb_color = undefined;
                        updates.hs_color = undefined;
                        updates.xy_color = undefined;
                        updates.rgbw_color = undefined;
                        updates.rgbww_color = undefined;
                        updates.white = undefined;
                      } else if (detail.mode === 'rgbww') {
                        // RGBWW mode: Keep BOTH color and temperature
                        updates.rgb_color = detail.rgb_color;
                        updates.hs_color = detail.hs_color;
                        updates.xy_color = detail.xy_color;
                        updates.color_temp = detail.color_temp;
                        updates.effect = ''; // Clear effect when setting color
                      } else if (detail.mode === 'color_temp') {
                        updates.color_temp = detail.color_temp;
                        updates.rgb_color = undefined;
                        updates.hs_color = undefined;
                        updates.xy_color = undefined;
                        updates.rgbw_color = undefined;
                        updates.rgbww_color = undefined;
                        updates.white = undefined;
                        updates.effect = ''; // Clear effect when setting color
                      } else {
                        updates.rgb_color = detail.rgb_color;
                        updates.hs_color = detail.hs_color;
                        updates.xy_color = detail.xy_color;
                        updates.color_temp = undefined;
                        updates.rgbw_color = undefined;
                        updates.rgbww_color = undefined;
                        updates.white = undefined;
                        updates.effect = ''; // Clear effect when setting color
                      }

                      updatePreset(updates);
                    }}
                    @enable-color-changed=${(e: CustomEvent) => {
                      updatePreset({ enable_color: e.detail.value });
                    }}
                    @enable-color-temp-changed=${(e: CustomEvent) => {
                      updatePreset({ enable_color_temp: e.detail.value });
                    }}
                    @test-preset=${() => {
                      this.applyPreset(preset, lightModule, hass, config);
                    }}
                  ></uc-light-color-picker>
                </div>
              `
            : ''
        }

        <!-- Button Style (moved here from global settings) -->
        <div
          style="margin-top: 16px; background: rgba(var(--rgb-accent-color), 0.05); border-radius: var(--uc-r-6, 6px); padding: 12px;"
        >
          <div style="font-weight: 500; margin-bottom: 12px; color: var(--primary-text-color);">
            Button Appearance
          </div>

          ${this.renderFieldSection(
            'Button Style',
            'Visual style for this preset button. Theme inherits the card theme control recipe.',
            hass,
            { button_style: preset.button_style || lightModule.button_style || 'theme' },
            [
              this.selectField(
                'button_style',
                this.withThemeInheritOption(
                  hass?.locale?.language || 'en',
                  config,
                  'light',
                  'button_style',
                  'flat',
                  this.getButtonStyleOptions(hass?.locale?.language || 'en')
                )
              ),
            ],
            (e: CustomEvent) => updatePreset({ button_style: e.detail.value.button_style })
          )}

          <!-- Border Radius (hidden for text-like / minimal styles) -->
          ${
            !isTextLikeButtonStyle(preset.button_style || lightModule.button_style || 'filled')
              ? html`
                  <div style="margin-top: 12px;">
                    ${this.renderSliderField(
                      'Border Radius',
                      'Adjust button roundness (0 = square, 50 = circle)',
                      preset.border_radius || 8,
                      8,
                      0,
                      50,
                      1,
                      (value: number) => updatePreset({ border_radius: value }),
                      'px'
                    )}
                  </div>
                `
              : ''
          }

          ${this.renderFieldSection(
            'Show Label',
            'Display preset name on this button',
            hass,
            { show_label: preset.show_label ?? true },
            [this.booleanField('show_label')],
            (e: CustomEvent) => updatePreset({ show_label: e.detail.value.show_label })
          )}
        </div>
      </div>

      ${
        (preset.action || 'turn_on') !== 'turn_off'
          ? html`
              <!-- Light Controls Section -->
              <div class="light-controls-section" style="margin-top: 20px;">
                <div
                  style="font-weight: 600; margin-bottom: 16px; color: var(--primary-text-color); font-size: 16px;"
                >
                  Light Controls
                </div>

                <!-- Brightness Control -->
                <div class="brightness-control" style="margin-bottom: 20px;">
                  ${this.renderSliderField(
                    'Brightness',
                    '',
                    preset.brightness ? Math.round((preset.brightness / 255) * 100) : 100,
                    100,
                    1,
                    100,
                    1,
                    (value: number) =>
                      updatePreset({ brightness: Math.round((value / 100) * 255) }),
                    '%'
                  )}
                </div>

                <!-- Visual Customization -->
                <div
                  class="visual-customization"
                  style="margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--divider-color);"
                ></div>
              </div>
            `
          : html`
              <div
                style="padding: 20px; text-align: center; color: var(--secondary-text-color); background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); font-style: italic; margin-top: 20px;"
              >
                Light controls are not available for "Turn Off" action
              </div>
            `
      }

      ${
        (preset.action || 'turn_on') !== 'turn_off'
          ? html`
          <div
            style="font-weight: 600; margin-bottom: 16px; color: var(--primary-text-color); font-size: 16px;"
          >
            Visual Customization
          </div>

          <!-- Smart Color Toggles -->
          <div
            class="smart-color-toggles"
            style="margin-bottom: 16px; background: rgba(var(--rgb-primary-color), 0.05); border-radius: var(--uc-r-6, 6px); padding: 12px;"
          >
            <div style="font-weight: 500; margin-bottom: 12px; color: var(--primary-text-color);">
              Smart Color Options
            </div>

            <!-- Smart Contrast Mode (Top Priority) -->
            ${this.renderFieldSection(
              'Smart Contrast Mode',
              'Auto-contrast text & icon (white/black) based on button background',
              hass,
              { smart_color: preset.smart_color ?? true },
              [this.booleanField('smart_color')],
              (e: CustomEvent) => updatePreset({ smart_color: e.detail.value.smart_color })
            )}

            <!-- Use Light Color for Icon (disabled if smart contrast is on) -->
            <div style="${preset.smart_color ? 'opacity: 0.5; pointer-events: none;' : ''}">
              ${this.renderFieldSection(
                'Use Light Color for Icon',
                "Icon color matches the preset's light color",
                hass,
                { use_light_color_for_icon: preset.use_light_color_for_icon || false },
                [this.booleanField('use_light_color_for_icon')],
                (e: CustomEvent) => {
                  if (preset.smart_color) return;
                  updatePreset({
                    use_light_color_for_icon: e.detail.value.use_light_color_for_icon,
                  });
                }
              )}
            </div>

            <!-- Use Light Color for Button (disabled if smart contrast is on) -->
            <div style="${preset.smart_color ? 'opacity: 0.5; pointer-events: none;' : ''}">
              ${this.renderFieldSection(
                'Use Light Color for Button',
                "Button background matches the preset's light color",
                hass,
                { use_light_color_for_button: preset.use_light_color_for_button || false },
                [this.booleanField('use_light_color_for_button')],
                (e: CustomEvent) => {
                  if (preset.smart_color) return;
                  updatePreset({
                    use_light_color_for_button: e.detail.value.use_light_color_for_button,
                  });
                }
              )}
            </div>

            <!-- Use Icon Color for Text (disabled if smart contrast is on) -->
            <div style="${preset.smart_color ? 'opacity: 0.5; pointer-events: none;' : ''}">
              ${this.renderFieldSection(
                'Use Icon Color for Text',
                'Text color matches the icon color',
                hass,
                { use_icon_color_for_text: preset.use_icon_color_for_text || false },
                [this.booleanField('use_icon_color_for_text')],
                (e: CustomEvent) => {
                  if (preset.smart_color) return;
                  updatePreset({ use_icon_color_for_text: e.detail.value.use_icon_color_for_text });
                }
              )}
            </div>
          </div>

          <!-- Custom Colors (only show when smart contrast is disabled) -->
          ${
            !preset.smart_color
              ? html`
                  <div
                    class="custom-colors"
                    style="display: flex; flex-direction: column; gap: 16px;"
                  >
                    <!-- Text Color -->
                    ${
                      !preset.use_icon_color_for_text
                        ? html`
                            <div class="color-field">
                              <div
                                style="font-size: 14px; font-weight: 500; margin-bottom: 8px; color: var(--primary-text-color);"
                              >
                                Text Color
                              </div>
                              <ultra-color-picker
                                .hass=${hass}
                                .value=${preset.text_color || 'var(--primary-text-color)'}
                                @value-changed=${(e: CustomEvent) =>
                                  updatePreset({ text_color: e.detail.value })}
                              ></ultra-color-picker>
                            </div>
                          `
                        : html`
                            <div class="color-field disabled">
                              <div
                                style="font-size: 14px; font-weight: 500; margin-bottom: 8px; color: var(--secondary-text-color);"
                              >
                                Text Color
                              </div>
                              <div
                                style="padding: 20px; text-align: center; color: var(--secondary-text-color); font-style: italic; background: var(--secondary-background-color); border-radius: var(--uc-r-4, 4px);"
                              >
                                Using icon color
                              </div>
                            </div>
                          `
                    }

                    <!-- Icon Color -->
                    ${
                      !preset.use_light_color_for_icon
                        ? html`
                            <div class="color-field">
                              <div
                                style="font-size: 14px; font-weight: 500; margin-bottom: 8px; color: var(--primary-text-color);"
                              >
                                Icon Color
                              </div>
                              <ultra-color-picker
                                .hass=${hass}
                                .value=${preset.icon_color || 'var(--primary-color)'}
                                @value-changed=${(e: CustomEvent) =>
                                  updatePreset({ icon_color: e.detail.value })}
                              ></ultra-color-picker>
                            </div>
                          `
                        : html`
                            <div class="color-field disabled">
                              <div
                                style="font-size: 14px; font-weight: 500; margin-bottom: 8px; color: var(--secondary-text-color);"
                              >
                                Icon Color
                              </div>
                              <div
                                style="padding: 20px; text-align: center; color: var(--secondary-text-color); font-style: italic; background: var(--secondary-background-color); border-radius: var(--uc-r-4, 4px);"
                              >
                                Using light color
                              </div>
                            </div>
                          `
                    }

                    <!-- Button Color -->
                    ${
                      !preset.use_light_color_for_button
                        ? html`
                            <div class="color-field">
                              <div
                                style="font-size: 14px; font-weight: 500; margin-bottom: 8px; color: var(--primary-text-color);"
                              >
                                Button Color
                              </div>
                              <ultra-color-picker
                                .hass=${hass}
                                .value=${preset.button_color || 'var(--primary-color)'}
                                @value-changed=${(e: CustomEvent) =>
                                  updatePreset({ button_color: e.detail.value })}
                              ></ultra-color-picker>
                            </div>
                          `
                        : html`
                            <div class="color-field disabled">
                              <div
                                style="font-size: 14px; font-weight: 500; margin-bottom: 8px; color: var(--secondary-text-color);"
                              >
                                Button Color
                              </div>
                              <div
                                style="padding: 20px; text-align: center; color: var(--secondary-text-color); font-style: italic; background: var(--secondary-background-color); border-radius: var(--uc-r-4, 4px);"
                              >
                                Using light color
                              </div>
                            </div>
                          `
                    }
                  </div>
                `
              : html`
                  <div
                    style="text-align: center; padding: 24px; color: var(--secondary-text-color); font-style: italic; background: rgba(var(--rgb-primary-color), 0.05); border-radius: var(--uc-r-6, 6px);"
                  >
                    Smart Contrast Mode is enabled - colors are automatically optimized
                  </div>
                `
          }
        </div>
            `
          : ''
      }

        <!-- Advanced Settings -->
        <div
          class="advanced-settings"
          style="margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--divider-color);"
        >
          <div style="font-weight: 500; margin-bottom: 12px; color: var(--primary-text-color);">
            Advanced Settings
          </div>
          ${this.renderSliderField(
            'Transition Time (seconds)',
            'Override default transition time for this preset',
            preset.transition_time || lightModule.default_transition_time || 0.5,
            lightModule.default_transition_time || 0.5,
            0,
            10,
            0.1,
            (value: number) => updatePreset({ transition_time: value }),
            's'
          )}
        </div>

        <!-- Test Preset -->
        <div
          style="margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--divider-color);"
        >
          <button
            @click=${() => this.applyPreset(preset, lightModule, hass)}
            style="width: 100%; padding: 12px; background: var(--primary-color); color: var(--text-primary-color); border: none; border-radius: var(--uc-r-6, 6px); cursor: pointer; font-weight: 500; font-size: 14px;"
            .disabled=${!hasLightTargets(preset)}
          >
            <ha-icon icon="mdi:play" style="margin-right: 8px;"></ha-icon>
            ${localize('editor.light.test_preset', lang, 'Test Preset')}
          </button>
        </div>
      </div>
    `;
  }

  // Preset drag and drop handlers (copied from dropdown module)
  private handlePresetDragStart(e: DragEvent, index: number): void {
    this.draggedPresetIndex = index;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', index.toString());
    }
    const dragHandle = e.target as HTMLElement;
    const presetItem = dragHandle.closest('.preset-item') as HTMLElement;
    if (presetItem) {
      presetItem.classList.add('dragging');
    }
  }

  private handlePresetDragOver(e: DragEvent): void {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
  }

  private handlePresetDragEnter(e: DragEvent): void {
    e.preventDefault();
    const presetItem = e.currentTarget as HTMLElement;
    if (presetItem && !presetItem.classList.contains('dragging')) {
      presetItem.style.borderTop = '3px solid var(--primary-color)';
      presetItem.style.backgroundColor = 'rgba(var(--rgb-primary-color), 0.1)';
    }
  }

  private handlePresetDragLeave(e: DragEvent): void {
    const presetItem = e.currentTarget as HTMLElement;
    if (presetItem) {
      presetItem.style.borderTop = '';
      presetItem.style.backgroundColor = '';
    }
  }

  private handlePresetDrop(
    e: DragEvent,
    dropIndex: number,
    movePreset: (from: number, to: number) => void
  ): void {
    e.preventDefault();
    const presetItem = e.currentTarget as HTMLElement;
    presetItem.style.borderTop = '';
    presetItem.style.backgroundColor = '';

    if (this.draggedPresetIndex !== null && this.draggedPresetIndex !== dropIndex) {
      movePreset(this.draggedPresetIndex, dropIndex);
    }

    document.querySelectorAll('.preset-item').forEach(item => {
      (item as HTMLElement).style.borderTop = '';
      (item as HTMLElement).style.backgroundColor = '';
      (item as HTMLElement).classList.remove('dragging');
    });

    this.draggedPresetIndex = null;
  }

  private handlePresetDragEnd(e: DragEvent): void {
    const target = (e.target as HTMLElement)?.closest('.preset-item') as HTMLElement;
    if (target) {
      target.classList.remove('dragging');
    }
    document.querySelectorAll('.preset-item').forEach(item => {
      (item as HTMLElement).style.borderTop = '';
    });
    this.draggedPresetIndex = null;
  }

  private togglePresetHeader(e: Event): void {
    const header = e.currentTarget as HTMLElement;
    const card = header.closest('.preset-item') as HTMLElement;
    if (!card) return;

    const id = card.getAttribute('data-preset-id') || '';
    if (!id) return;

    const content = card.querySelector('.preset-content') as HTMLElement;
    const caret = card.querySelector('.expand-caret') as HTMLElement;

    if (this.expandedPresets.has(id)) {
      this.expandedPresets.delete(id);
    } else {
      this.expandedPresets.add(id);
    }

    if (content && caret) {
      const isExpanded = this.expandedPresets.has(id);
      if (isExpanded) {
        content.style.display = 'block';
        caret.style.transform = 'rotate(180deg)';
      } else {
        content.style.display = 'none';
        caret.style.transform = 'rotate(0deg)';
      }
    }
  }

  private togglePresetExpanded(presetId: string): void {
    const presetElement = document.querySelector(`[data-preset-id="${presetId}"]`);
    if (presetElement) {
      const content = presetElement.querySelector('.preset-content') as HTMLElement;
      const caret = presetElement.querySelector('.expand-caret') as HTMLElement;

      if (content && caret) {
        if (this.expandedPresets.has(presetId)) {
          this.expandedPresets.delete(presetId);
          content.style.display = 'none';
          caret.style.transform = 'rotate(0deg)';
        } else {
          this.expandedPresets.add(presetId);
          content.style.display = 'block';
          caret.style.transform = 'rotate(180deg)';
        }
      }
    }
  }

  // Helper methods for preset management
  private addPreset(
    lightModule: LightModule,
    updateModule: (updates: Partial<CardModule>) => void
  ): void {
    const newPresetId = this.generateId('preset');
    const newPreset: LightPreset = {
      id: newPresetId,
      name: `Preset ${(lightModule.presets || []).length + 1}`,
      action: 'turn_on' as const,
      entities: [],
      brightness: 255,
      hs_color: [0, 0], // Default to white in HS mode
      // Visual defaults
      text_color: 'var(--text-primary-color)',
      icon_color: 'var(--primary-color)',
      button_color: 'var(--primary-color)',
      use_light_color_for_icon: false,
      use_light_color_for_button: true, // Default to using light color for button
      use_icon_color_for_text: false,
      smart_color: true, // Enable smart contrast by default
      button_style: 'theme',
      show_label: true,
      border_radius: 8,
      enable_color: true, // Enable color by default
      enable_color_temp: true, // Enable color temperature by default
    };

    // Add to expanded presets so new presets start expanded
    this.expandedPresets.add(newPresetId);
    const newPresets = [...(lightModule.presets || []), newPreset];
    updateModule({ presets: newPresets });
    this.triggerPreviewUpdate();
  }

  private getPresetColorMode(preset: LightPreset): 'rgb' | 'hs' | 'xy' | 'color_temp' {
    // Check if this is RGBWW mode (both color and color_temp are set)
    const hasColorRgb = preset.rgb_color || preset.hs_color || preset.xy_color;
    const isRgbwwMode = hasColorRgb && preset.color_temp !== undefined;

    // In RGBWW mode, prioritize color mode (don't switch to color_temp tab)
    if (isRgbwwMode) {
      if (preset.hs_color) return 'hs';
      if (preset.rgb_color) return 'rgb';
      if (preset.xy_color) return 'xy';
    }

    // Not RGBWW mode - use normal priority
    if (preset.color_temp) return 'color_temp';
    if (preset.hs_color) return 'hs';
    if (preset.xy_color) return 'xy';
    if (preset.rgb_color) return 'rgb';
    return 'hs'; // Default to HS mode
  }

  private getPresetLightMode(preset: LightPreset): 'color' | 'white' | 'effect' {
    if (preset.effect && preset.effect.trim() !== '') return 'effect';
    if (preset.color_temp) return 'white';
    if (preset.rgb_color || preset.hs_color || preset.xy_color) return 'color';
    return 'color'; // Default to color mode
  }

  private exportPresets(lightModule: LightModule): void {
    const data = {
      presets: lightModule.presets || [],
      exported_at: new Date().toISOString(),
      version: '1.0',
    };

    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'ultra-card-light-presets.json';
    a.click();

    URL.revokeObjectURL(url);
  }

  private importPresets(
    jsonData: string,
    lightModule: LightModule,
    updateModule: (updates: Partial<CardModule>) => void,
    hass: HomeAssistant
  ): void {
    try {
      if (!jsonData.trim()) return;

      const data = JSON.parse(jsonData);
      if (data.presets && Array.isArray(data.presets)) {
        // Regenerate IDs to avoid conflicts
        const importedPresets = data.presets.map((preset: any) => ({
          ...preset,
          id: this.generateId('preset'),
        }));

        // Detect entities in imported presets
        const entityReferences = this._detectLightPresetEntities(importedPresets);

        if (entityReferences.length > 0 && hass) {
          // Show entity mapping dialog
          this._showLightPresetMappingDialog(
            importedPresets,
            entityReferences,
            lightModule,
            updateModule,
            hass
          );
        } else {
          // No entities or no hass, import directly
          const newPresets = [...(lightModule.presets || []), ...importedPresets];
          updateModule({ presets: newPresets });
          this.triggerPreviewUpdate();

          // Show success message
          const event = new CustomEvent('hass-notification', {
            detail: { message: `Successfully imported ${importedPresets.length} presets` },
          });
          document.dispatchEvent(event);
        }
      }
    } catch (error) {
      // Show error message
      const event = new CustomEvent('hass-notification', {
        detail: { message: 'Failed to import presets: Invalid JSON format' },
      });
      document.dispatchEvent(event);
    }
  }

  private _detectLightPresetEntities(presets: any[]): EntityReference[] {
    const references: Map<string, EntityReference> = new Map();

    presets.forEach((preset, presetIndex) => {
      if (preset.entities && Array.isArray(preset.entities)) {
        preset.entities.forEach((entity: string, entityIndex: number) => {
          if (references.has(entity)) {
            const existing = references.get(entity)!;
            existing.locations.push(`presets[${presetIndex}].entities[${entityIndex}]`);
            if (preset.name && !existing.context?.includes(preset.name)) {
              existing.context = existing.context
                ? `${existing.context}, ${preset.name}`
                : preset.name;
            }
          } else {
            references.set(entity, {
              entityId: entity,
              locations: [`presets[${presetIndex}].entities[${entityIndex}]`],
              moduleType: 'light',
              context: preset.name,
            });
          }
        });
      }
    });

    return Array.from(references.values());
  }

  private _showLightPresetMappingDialog(
    importedPresets: any[],
    entityReferences: EntityReference[],
    lightModule: LightModule,
    updateModule: (updates: Partial<CardModule>) => void,
    hass: HomeAssistant
  ): void {
    if (!hass) return;

    // Show the simple entity mapper dialog
    simpleEntityMapper.show(
      hass,
      `Map Entities for Light Presets`,
      entityReferences,
      (mappings: EntityMapping[]) => {
        UC_DEBUG && console.log('✅ Apply light preset mappings:', mappings);
        // Apply mappings to presets
        const mappedPresets = this._applyMappingsToLightPresets(importedPresets, mappings);

        // Add mapped presets
        const newPresets = [...(lightModule.presets || []), ...mappedPresets];
        updateModule({ presets: newPresets });
        this.triggerPreviewUpdate();

        // Show success message
        const event = new CustomEvent('hass-notification', {
          detail: {
            message: `Successfully imported ${mappedPresets.length} presets with ${mappings.length} entity mapping(s)`,
          },
        });
        document.dispatchEvent(event);
      },
      () => {
        UC_DEBUG && console.log('❌ Cancel light preset mapping');
        // Cancel - add presets with original entities (no mappings)
        const newPresets = [...(lightModule.presets || []), ...importedPresets];
        updateModule({ presets: newPresets });
        this.triggerPreviewUpdate();

        // Show success message
        const event = new CustomEvent('hass-notification', {
          detail: { message: `Successfully imported ${importedPresets.length} presets` },
        });
        document.dispatchEvent(event);
      }
    );
  }

  private _applyMappingsToLightPresets(presets: any[], mappings: EntityMapping[]): any[] {
    if (mappings.length === 0) return presets;

    const mappingMap = new Map<string, string>();
    mappings.forEach(m => mappingMap.set(m.original, m.mapped));

    return presets.map(preset => ({
      ...preset,
      entities: preset.entities?.map((entity: string) => mappingMap.get(entity) || entity) || [],
    }));
  }

  private async applyPreset(
    preset: LightPreset,
    lightModule: LightModule,
    hass: HomeAssistant,
    config?: UltraCardConfig
  ): Promise<void> {
    // Confirm before applying when enabled (Other tab → Advanced Options)
    if (lightModule.confirm_actions) {
      const confirmed = await ucConfirmService.confirm(
        'Apply Preset',
        `Apply preset "${preset.name}"?`,
        { confirmText: 'Apply' }
      );
      if (!confirmed) return;
    }

    // Trigger haptic feedback for preset button press
    const hapticEnabled = config?.haptic_feedback !== false;
    if (hapticEnabled) {
      const { forwardHaptic } = await import('../ha/helpers');
      forwardHaptic('medium'); // Use medium haptic for preset actions
    }

    // Picked entities ($variables resolved) plus every light currently in the
    // preset's areas / labels, so newly added lights are included automatically.
    const entities = resolveLightTargets(
      preset,
      hass,
      raw => this.resolveEntity(raw, config) || raw
    );

    if (entities.length === 0) {
      const event = new CustomEvent('hass-notification', {
        detail: {
          message: hasLightTargets(preset)
            ? 'No lights found in the areas or labels of this preset'
            : 'No entities configured for this preset',
        },
      });
      document.dispatchEvent(event);
      return;
    }

    const action = preset.action || 'turn_on';

    for (const rawEntityId of entities) {
      // Resolve $variable references to real entity IDs
      const entityId = this.resolveEntity(rawEntityId, config) || rawEntityId;

      // Handle turn_off action - simple, no parameters needed
      if (action === 'turn_off') {
        await this.callLightService('turn_off', entityId, {}, hass);
        continue;
      }

      // For turn_on and toggle, build service data with settings
      const serviceData: any = {};

      // Check if this is a WLED device early for special handling
      const entity = hass.states[entityId];
      const isWLED =
        entity?.attributes.integration === 'wled' ||
        entity?.attributes.device_class === 'wled' ||
        (entity?.attributes.effect_list && entity.attributes.effect_list.length > 50) ||
        (entity?.entity_id && entity.entity_id.toLowerCase().includes('wled')) ||
        (entity?.attributes.friendly_name &&
          entity.attributes.friendly_name.toLowerCase().includes('wled')) ||
        (entity?.attributes.friendly_name &&
          entity.attributes.friendly_name.toLowerCase().includes('glorb'));

      // Add transition time if specified (but not for WLED effects)
      const transitionTime = preset.transition_time || lightModule.default_transition_time;
      if (
        transitionTime &&
        transitionTime > 0 &&
        !(isWLED && preset.effect && preset.effect.trim() !== '')
      ) {
        serviceData.transition = transitionTime;
      }

      // Add brightness
      if (preset.brightness !== undefined) {
        serviceData.brightness = preset.brightness;
      }

      // Prevent conflicts: Home Assistant requires mutually exclusive color descriptors
      // IMPORTANT: Home Assistant does NOT allow multiple color descriptors in one service call,
      // even if the device supports both (like RGBWW lights). Send them sequentially instead.

      // Detect which descriptor types are present (respect toggle states)
      const enableColor = preset.enable_color ?? true;
      const enableColorTemp = preset.enable_color_temp ?? true;
      const hasColorRgb =
        enableColor &&
        (preset.rgb_color !== undefined ||
          preset.hs_color !== undefined ||
          preset.xy_color !== undefined);
      const hasColorTemp = enableColorTemp && preset.color_temp !== undefined;
      const hasWhite = preset.white !== undefined;
      const hasRgbw = preset.rgbw_color !== undefined;
      const hasRgbww = preset.rgbww_color !== undefined;
      const hasEffect = preset.effect && preset.effect.trim() !== '';

      // Check if this is RGBWW mode (both color and temp defined)
      const isRgbwwMode = hasColorRgb && hasColorTemp && !hasEffect;

      // Handle RGBWW mode with sequential calls (Home Assistant doesn't allow both in one call)
      if (isRgbwwMode) {
        // RGBWW mode: Send color first, then color_temp in a second call
        // This matches Home Assistant's behavior where values persist across mode changes

        // First call: Set color (RGB/HS/XY) - priority: RGB > HS > XY
        const colorServiceData: any = { ...serviceData };
        if (enableColor) {
          if (preset.rgb_color !== undefined) {
            colorServiceData.rgb_color = preset.rgb_color;
          } else if (preset.hs_color !== undefined) {
            colorServiceData.hs_color = preset.hs_color;
          } else if (preset.xy_color !== undefined) {
            colorServiceData.xy_color = preset.xy_color;
          } else {
            // Color enabled but no color set - use white
            colorServiceData.rgb_color = [255, 255, 255];
          }
        } else {
          // Color disabled - force white RGB
          colorServiceData.rgb_color = [255, 255, 255];
        }
        // Ensure NO color_temp in the first call
        delete colorServiceData.color_temp;
        delete colorServiceData.white;
        delete colorServiceData.rgbw_color;
        delete colorServiceData.rgbww_color;

        if (isWLED) {
          colorServiceData.effect = 'Solid'; // Clear effects for WLED devices
        }

        // Second call: Set color temperature
        const tempServiceData: any = { ...serviceData };
        if (enableColorTemp && preset.color_temp) {
          // HA 2024+ removed color_temp (Mireds) from light.turn_on; use color_temp_kelvin instead
          tempServiceData.color_temp_kelvin = Math.round(1000000 / preset.color_temp);
        }
        // Ensure NO color descriptors in the second call
        delete tempServiceData.rgb_color;
        delete tempServiceData.hs_color;
        delete tempServiceData.xy_color;
        delete tempServiceData.rgbw_color;
        delete tempServiceData.rgbww_color;
        delete tempServiceData.white;

        if (isWLED) {
          tempServiceData.effect = 'Solid'; // Clear effects for WLED devices
        }

        // Honor toggle semantics: if the light is currently on, just turn it off.
        // (Calling light.toggle twice for the sequential color + temp calls would
        // cancel itself out, so we resolve the toggle to turn_off/turn_on here.)
        if (action === 'toggle' && hass.states[entityId]?.state === 'on') {
          await this.callLightService('turn_off', entityId, {}, hass);
          continue;
        }

        // Send both calls sequentially (only if enabled)
        const serviceName = 'turn_on';
        if (enableColor) {
          await this.callLightService(serviceName, entityId, colorServiceData, hass);
        }
        if (enableColorTemp) {
          // Small delay to ensure first call completes before second
          if (enableColor) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }
          await this.callLightService(serviceName, entityId, tempServiceData, hass);
        }
        continue; // Skip the normal single-call logic below
      }

      // Normal mode: enforce single descriptor per call.
      // Work on a per-call copy so the saved preset config is never mutated.
      const presetData: LightPreset = { ...preset };
      if (!hasEffect) {
        // Not in RGBWW mode and no effect - enforce single descriptor
        if (hasRgbww) {
          // Use rgbww_color exclusively
          delete presetData.rgb_color;
          delete presetData.hs_color;
          delete presetData.xy_color;
          delete presetData.color_temp;
          delete presetData.rgbw_color;
          delete presetData.white;
        } else if (hasRgbw) {
          // Use rgbw_color exclusively
          delete presetData.rgb_color;
          delete presetData.hs_color;
          delete presetData.xy_color;
          delete presetData.color_temp;
          delete presetData.white;
        } else if (hasWhite) {
          // Use white exclusively - clear all other color descriptors
          delete presetData.rgb_color;
          delete presetData.hs_color;
          delete presetData.xy_color;
          delete presetData.color_temp;
        } else if (hasColorTemp && hasColorRgb) {
          // Both color_temp and RGB set but not RGBWW mode - prioritize color_temp
          delete presetData.rgb_color;
          delete presetData.hs_color;
          delete presetData.xy_color;
        } else if (hasColorRgb) {
          // RGB/HS/XY mode - clear white
          delete presetData.white;
        }
      }

      // Add color - handle effects and single descriptor modes
      if (preset.effect && preset.effect.trim() !== '') {
        // Check if this entity supports the selected effect
        const entityEffectList = this.getEffectList(entityId, hass);
        const effectSupported = entityEffectList.includes(preset.effect);

        if (effectSupported) {
          // Effect mode - ONLY effect, no color parameters
          serviceData.effect = preset.effect;

          // Ensure no color parameters interfere with effects
          delete serviceData.rgb_color;
          delete serviceData.hs_color;
          delete serviceData.xy_color;
          delete serviceData.color_temp;
          delete serviceData.rgbw_color;
          delete serviceData.rgbww_color;
          delete serviceData.white;

          if (isWLED) {
            // Remove transition for WLED effects
            delete serviceData.transition;

            // Add WLED-specific effect parameters (only those supported by HA)
            // Note: effect_speed, effect_intensity, effect_reverse are not supported by HA's light service
            // These parameters would need to be sent via WLED's native API, not through HA
          }
        } else {
          // Try to find a similar effect on this device
          const entityEffectList = this.getEffectList(entityId, hass);
          const fallbackEffect = this.findSimilarEffect(preset.effect, entityEffectList);

          if (fallbackEffect) {
            serviceData.effect = fallbackEffect;
            // Clear all color parameters when effect is set
            delete serviceData.rgb_color;
            delete serviceData.hs_color;
            delete serviceData.xy_color;
            delete serviceData.color_temp;
            delete serviceData.rgbw_color;
            delete serviceData.rgbww_color;
            delete serviceData.white;
          } else {
            // Skip effect for this device, but continue with other settings like brightness
          }
        }
      } else if (presetData.color_temp !== undefined && !hasColorRgb && enableColorTemp) {
        // Color temperature mode only (when no color is set and enabled)
        // HA 2024+ removed color_temp (Mireds) from light.turn_on; use color_temp_kelvin instead
        serviceData.color_temp_kelvin = Math.round(1000000 / presetData.color_temp);
      } else if (isWLED && presetData.rgb_color !== undefined && enableColor) {
        // For WLED devices, prioritize RGB color mode and clear effects
        serviceData.rgb_color = presetData.rgb_color;
        serviceData.effect = 'Solid'; // Explicitly set to Solid effect to clear any active effects
      } else if (presetData.hs_color !== undefined && enableColor) {
        // HS color mode (preferred for Home Assistant)
        serviceData.hs_color = presetData.hs_color;
        if (isWLED) {
          serviceData.effect = 'Solid'; // Clear effects for WLED devices
        }
      } else if (presetData.xy_color !== undefined && enableColor) {
        // XY color mode
        serviceData.xy_color = presetData.xy_color;
        if (isWLED) {
          serviceData.effect = 'Solid'; // Clear effects for WLED devices
        }
      } else if (presetData.rgb_color !== undefined && enableColor) {
        // RGB color mode - fallback for non-WLED devices
        serviceData.rgb_color = presetData.rgb_color;
        if (isWLED) {
          serviceData.effect = 'Solid'; // Clear effects for WLED devices
        }
      } else if (presetData.rgbw_color !== undefined) {
        // RGBW color mode
        serviceData.rgbw_color = presetData.rgbw_color;
      } else if (presetData.rgbww_color !== undefined) {
        // RGBWW color mode
        serviceData.rgbww_color = presetData.rgbww_color;
      } else if (presetData.white !== undefined) {
        // White value mode
        serviceData.white = presetData.white;
      }

      // Use the appropriate service based on action
      const serviceName = action === 'toggle' ? 'toggle' : 'turn_on';
      await this.callLightService(serviceName, entityId, serviceData, hass);
    }

    // Show feedback if enabled
    if (lightModule.show_feedback !== false) {
      const event = new CustomEvent('hass-notification', {
        detail: {
          message: `Applied preset "${preset.name}" to ${entities.length} ${entities.length === 1 ? 'entity' : 'entities'}`,
        },
      });
      document.dispatchEvent(event);
    }
  }

  private deletePreset(
    index: number,
    lightModule: LightModule,
    updateModule: (updates: Partial<CardModule>) => void
  ): void {
    const presets = [...(lightModule.presets || [])];
    presets.splice(index, 1);
    updateModule({ presets });
    this.triggerPreviewUpdate();
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const lightModule = module as LightModule;
    const presets = lightModule.presets || [];

    // Design tab styles (shared by happy path and error/empty states)
    const hoverClass = this.getHoverEffectClass(module);
    const designStyles = this.buildStyleString(this.buildDesignStyles(module, hass));

    // GRACEFUL RENDERING: Show helpful placeholders for incomplete configurations

    if (presets.length === 0) {
      return html`
        <div
          class="light-module-container ${hoverClass}"
          data-uc-role="pane"
          style="${designStyles}"
        >
          <div class="no-presets-preview">
            <ha-icon icon="mdi:lightbulb-group"></ha-icon>
            <div>No presets configured</div>
            <div class="config-hint">Add presets in the General tab</div>
          </div>
        </div>
      `;
    }

    // Check if any presets are missing entities
    const validPresets = presets.filter(p => hasLightTargets(p));
    const incompletePresets = presets.filter(p => !hasLightTargets(p));

    // If ALL presets are incomplete, show a sleek, compact error state
    if (validPresets.length === 0 && presets.length > 0) {
      const presetList = incompletePresets.map((p, i) => p.name || `Preset ${i + 1}`).join(', ');

      return html`
        <div
          class="light-module-container ${hoverClass}"
          data-uc-role="pane"
          style="${designStyles}"
        >
          <div class="ultra-config-needed">
            <div class="ultra-config-gradient"></div>
            <div class="ultra-config-content">
              <ha-icon icon="mdi:lightbulb-alert-outline"></ha-icon>
              <div class="ultra-config-text">
                <div class="ultra-config-title">Configure Entities</div>
                <div class="ultra-config-subtitle">${presetList}</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const layout = lightModule.layout || 'buttons';
    const showLabels = lightModule.show_labels ?? true;
    const buttonStyle = lightModule.button_style || 'theme';
    const columns = lightModule.columns || 3;
    const buttonAlignment = lightModule.button_alignment || 'center';
    const allowWrapping = lightModule.allow_wrapping ?? true;
    const buttonGap = lightModule.button_gap || 0.8;

    // Build container styles based on layout type
    let containerLayoutStyles = '';
    if (layout === 'grid') {
      containerLayoutStyles = `
        display: grid;
        grid-template-columns: repeat(${columns}, 1fr);
        grid-auto-flow: ${allowWrapping === false ? 'column' : 'row'};
        gap: ${buttonGap}rem;
      `;
    } else {
      // Flexible buttons layout
      containerLayoutStyles = `
        display: flex;
        flex-wrap: ${allowWrapping ? 'wrap' : 'nowrap'};
        justify-content: ${this.getJustifyContent(buttonAlignment)};
        align-items: center;
        gap: ${buttonGap}rem;
      `;
    }

    // Show sleek warning banner if some presets are incomplete (but render valid ones)
    const warningBanner =
      incompletePresets.length > 0
        ? html`
            <div class="ultra-config-banner">
              <div class="ultra-config-banner-gradient"></div>
              <div class="ultra-config-banner-content">
                <ha-icon icon="mdi:alert-circle-outline"></ha-icon>
                <span
                  >${incompletePresets.length} preset${incompletePresets.length > 1 ? 's' : ''} need
                  configuration</span
                >
              </div>
            </div>
          `
        : '';

    return this.wrapWithAnimation(
      html`
        <div
          class="light-module-container ${hoverClass}"
          data-uc-role="pane"
          style="${designStyles}"
        >
          ${warningBanner}
          <div class="presets-container ${layout}" style="${containerLayoutStyles}">
            ${validPresets.map(preset =>
              this.renderPresetButton(preset, lightModule, hass, showLabels, buttonStyle, config)
            )}
          </div>
        </div>
      `,
      module,
      hass
    );
  }

  // Helper methods for design properties (consistent with other modules)
  private getPaddingCSS(moduleWithDesign: any): string {
    return moduleWithDesign.padding_top ||
      moduleWithDesign.padding_bottom ||
      moduleWithDesign.padding_left ||
      moduleWithDesign.padding_right
      ? `${this.addPixelUnit(moduleWithDesign.padding_top) || '8px'} ${this.addPixelUnit(moduleWithDesign.padding_right) || '8px'} ${this.addPixelUnit(moduleWithDesign.padding_bottom) || '8px'} ${this.addPixelUnit(moduleWithDesign.padding_left) || '8px'}`
      : '16px';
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
    return moduleWithDesign.background_color || 'var(--card-background-color)';
  }

  private getBackgroundImageCSS(
    moduleWithDesign: any,
    hass: HomeAssistant,
    config?: UltraCardConfig
  ): string {
    if (moduleWithDesign.background_image_type === 'url' && moduleWithDesign.background_image) {
      return `url(${moduleWithDesign.background_image})`;
    }
    if (
      moduleWithDesign.background_image_type === 'entity' &&
      moduleWithDesign.background_image_entity
    ) {
      const entityId =
        this.resolveEntity(moduleWithDesign.background_image_entity, config) ||
        moduleWithDesign.background_image_entity;
      const entity = hass.states[entityId];
      if (entity && entity.attributes.entity_picture) {
        return `url(${entity.attributes.entity_picture})`;
      }
    }
    return 'none';
  }

  private getBorderCSS(moduleWithDesign: any): string {
    if (moduleWithDesign.border_style && moduleWithDesign.border_style !== 'none') {
      return `${this.addPixelUnit(moduleWithDesign.border_width) || '1px'} ${moduleWithDesign.border_style} ${moduleWithDesign.border_color || 'var(--divider-color)'}`;
    }
    return 'none';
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
      case 'space-evenly':
        return 'space-evenly';
      default:
        return 'center';
    }
  }

  private getDefaultIconForAction(action?: string): string {
    switch (action) {
      case 'turn_off':
        return 'mdi:lightbulb-off';
      case 'toggle':
        return 'mdi:lightbulb-auto';
      default:
        return 'mdi:lightbulb';
    }
  }

  private renderPresetButton(
    preset: LightPreset,
    lightModule: LightModule,
    hass: HomeAssistant,
    globalShowLabels: boolean,
    globalButtonStyle: string,
    config?: UltraCardConfig
  ): TemplateResult {
    const hasEntities = hasLightTargets(preset);

    // Use per-preset styling if available, otherwise fall back to global; theme resolves last.
    const buttonStyle = resolveThemedModuleStyle(
      config,
      'light',
      'button_style',
      preset.button_style || lightModule.button_style || globalButtonStyle,
      'flat'
    );
    const recipe = controlRecipeFromButtonStyle(buttonStyle);
    const showLabels = preset.show_label ?? globalShowLabels;

    // Get colors based on toggles and settings
    const colors = this.getPresetColors(preset, hass, buttonStyle);

    // Build button style with proper color application and all critical styles inline
    const borderRadius = preset.border_radius ?? 8;
    const surfaceCss = resolveControlButtonStyleString(buttonStyle, {
      background: colors.buttonColor,
      textColor: colors.textColor,
      hasCustomTextColor: !!preset.text_color || !!preset.smart_color,
    });
    const roleAttrs = surfaceAttrs(recipe as any, 'control');
    const buttonStyles = `
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 12px 16px;
      border-radius: ${borderRadius}px;
      cursor: pointer;
      font-size: 14px;
      font-weight: 500;
      transition: all 0.2s ease;
      min-height: 48px;
      position: relative;
      overflow: hidden;
      box-sizing: border-box;
      ${surfaceCss}
    `;

    return html`
      <div class="preset-button-container">
        <button
          class="preset-button ${buttonStyle} ${!hasEntities ? 'disabled' : ''}"
          data-uc-surface="${roleAttrs['data-uc-surface']}"
          data-uc-role="${roleAttrs['data-uc-role']}"
          @click=${
            hasEntities ? () => this.applyPreset(preset, lightModule, hass, config) : undefined
          }
          style="
            ${buttonStyles}
            ${!hasEntities ? 'opacity: 0.5; cursor: not-allowed;' : ''}
          "
          title="${hasEntities ? `Apply preset: ${preset.name}` : 'No entities configured'}"
        >
          <ha-icon
            icon="${preset.icon || this.getDefaultIconForAction(preset.action)}"
            style="color: ${colors.iconColor};"
          ></ha-icon>
          ${showLabels ? html`<span class="preset-label">${preset.name}</span>` : ''}
        </button>
      </div>
    `;
  }

  // Get the effective colors for a preset based on toggles and light state
  private getPresetColors(
    preset: LightPreset,
    hass: HomeAssistant,
    resolvedButtonStyle?: string
  ): {
    textColor: string;
    iconColor: string;
    buttonColor: string;
  } {
    // Get the light color from the preset configuration (not live state)
    const lightColor = this.getPresetColorPreview(preset);

    // Note: We use the preset's configured color, not the live entity state,
    // so buttons show the colors they will set, not the current light color

    // Determine icon color
    let iconColor: string;
    if (preset.use_light_color_for_icon && lightColor) {
      iconColor = lightColor;
    } else {
      iconColor = preset.icon_color || 'var(--primary-color)';
    }

    // Determine button color (legacy fill modes + surface recipes)
    let buttonColor: string;
    const buttonStyle = resolvedButtonStyle || preset.button_style || 'filled';
    const recipe = controlRecipeFromButtonStyle(buttonStyle);
    const textLike = isTextLikeButtonStyle(buttonStyle);
    const outlinedLike = buttonStyle === 'outlined' || recipe === 'outline';

    if (!textLike && !outlinedLike) {
      // Filled / solid recipes: Use light color for background unless overridden
      if (preset.use_light_color_for_button && lightColor) {
        buttonColor = lightColor;
      } else {
        buttonColor = preset.button_color || lightColor || 'var(--primary-color)';
      }
    } else {
      // Outlined, text, and minimal: Always use light color unless custom color is set
      buttonColor = preset.button_color || lightColor || 'var(--primary-color)';
    }

    // Determine text color and icon color with smart logic
    let textColor: string;

    if (preset.smart_color && (textLike || outlinedLike)) {
      // Outlined and text styles sit on the card itself, so the card's text colour reads.
      textColor = 'var(--primary-text-color)';
    } else if (preset.smart_color) {
      // Smart contrast mode: both text and icon use contrasting color
      const contrastColor = this.getContrastColor(buttonColor);
      textColor = contrastColor;
      iconColor = contrastColor; // Icon also uses contrast color
    } else if (textLike) {
      // For text style, use the light color by default
      if (preset.use_icon_color_for_text) {
        textColor = iconColor;
      } else {
        textColor = preset.text_color || lightColor || iconColor;
      }
    } else if (outlinedLike) {
      // For outlined style, use the light color for text by default
      if (preset.use_icon_color_for_text) {
        textColor = iconColor;
      } else {
        textColor = preset.text_color || lightColor || buttonColor;
      }
    } else if (preset.use_icon_color_for_text) {
      textColor = iconColor;
    } else {
      textColor = preset.text_color || 'var(--text-primary-color)';
    }

    return { textColor, iconColor, buttonColor };
  }

  // Calculate contrasting text color (white or black) based on background
  private getContrastColor(backgroundColor: string): string {
    // Handle CSS variables and gradients
    if (backgroundColor.startsWith('var(') || backgroundColor.includes('gradient')) {
      return 'var(--text-primary-color, white)'; // Theme's text-on-accent for CSS variables and gradients
    }

    // Parse RGB color
    let r = 0,
      g = 0,
      b = 0;

    if (backgroundColor.startsWith('#')) {
      // Hex color
      const rgb = ColorUtils.hexToRgb(backgroundColor);
      if (rgb) [r, g, b] = rgb;
    } else if (backgroundColor.startsWith('rgb(')) {
      // RGB color
      const match = backgroundColor.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
      if (match) {
        r = parseInt(match[1]);
        g = parseInt(match[2]);
        b = parseInt(match[3]);
      }
    }

    // Calculate luminance using relative luminance formula
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return white for dark backgrounds, black for light backgrounds
    return luminance > 0.5 ? 'black' : 'white';
  }

  // Get current light color from entity state
  private getCurrentLightColor(entity: any): string | null {
    if (!entity || !entity.attributes) return null;

    // Check for RGB color attributes (most common for lights)
    if (entity.attributes.rgb_color && Array.isArray(entity.attributes.rgb_color)) {
      return `rgb(${entity.attributes.rgb_color.join(',')})`;
    }

    // Check for HS color attributes and convert to RGB
    if (entity.attributes.hs_color && Array.isArray(entity.attributes.hs_color)) {
      const [h, s] = entity.attributes.hs_color;
      const rgb = ColorUtils.hsvToRgb(h, s, 100);
      return `rgb(${rgb.join(',')})`;
    }

    // Check for XY color and convert to RGB
    if (entity.attributes.xy_color && Array.isArray(entity.attributes.xy_color)) {
      const [x, y] = entity.attributes.xy_color;
      const rgb = ColorUtils.xyToRgb(x, y);
      return `rgb(${rgb.join(',')})`;
    }

    // Check for color temperature (HA 2024+ may only expose color_temp_kelvin)
    if (entity.attributes.color_temp || entity.attributes.color_temp_kelvin) {
      const kelvin =
        entity.attributes.color_temp_kelvin ||
        ColorUtils.miredToKelvin(entity.attributes.color_temp);
      if (kelvin < 3000) {
        return '#ffb366'; // Warm white
      } else if (kelvin > 5000) {
        return '#cce6ff'; // Cool white
      } else {
        return '#fff2e6'; // Neutral white
      }
    }

    return null;
  }

  private getPresetColorPreview(preset: LightPreset): string | null {
    // Priority: RGB > HS > XY > Color Temp > Effect
    if (preset.rgb_color) {
      return `rgb(${preset.rgb_color.join(',')})`;
    }
    if (preset.hs_color) {
      const rgb = ColorUtils.hsvToRgb(preset.hs_color[0], preset.hs_color[1], 100);
      return `rgb(${rgb.join(',')})`;
    }
    if (preset.xy_color) {
      const rgb = ColorUtils.xyToRgb(preset.xy_color[0], preset.xy_color[1]);
      return `rgb(${rgb.join(',')})`;
    }
    if (preset.color_temp) {
      // Convert color temperature to approximate RGB for preview
      const kelvin = ColorUtils.miredToKelvin(preset.color_temp);
      if (kelvin < 3000) {
        return '#ffb366'; // Warm white
      } else if (kelvin > 5000) {
        return '#cce6ff'; // Cool white
      } else {
        return '#fff2e6'; // Neutral white
      }
    }
    if (preset.effect) {
      return 'linear-gradient(45deg, #ff0000, #00ff00, #0000ff, #ff0000)'; // Rainbow gradient for effects
    }
    return null;
  }

  // Simplified validation for preset-based system
  private validatePreset(preset: LightPreset): string[] {
    const errors: string[] = [];

    if (!preset.name || preset.name.trim() === '') {
      errors.push('Preset name is required');
    }

    if (!hasLightTargets(preset)) {
      errors.push('At least one entity must be selected for each preset');
    }

    const action = preset.action || 'turn_on';

    // Only require light settings for turn_on and toggle actions
    if (action !== 'turn_off') {
      const enableColor = preset.enable_color ?? true;
      const enableColorTemp = preset.enable_color_temp ?? true;
      const hasBrightness = preset.brightness !== undefined;
      const hasEffect = preset.effect && preset.effect.trim() !== '';
      const hasColor =
        enableColor &&
        (preset.rgb_color !== undefined ||
          preset.hs_color !== undefined ||
          preset.xy_color !== undefined);
      const hasColorTemp = enableColorTemp && preset.color_temp !== undefined;

      // At least one toggle must be ON, or brightness/effect must be set
      if (!enableColor && !enableColorTemp && !hasBrightness && !hasEffect) {
        errors.push(
          'At least one of the following must be enabled: Color, Color Temperature, Brightness, or Effect'
        );
      }
    }

    return errors;
  }

  override validate(module: CardModule): { valid: boolean; errors: string[] } {
    const baseValidation = super.validate(module);
    const lightModule = module as LightModule;
    const errors = [...baseValidation.errors];

    // LENIENT VALIDATION: Allow empty/incomplete presets - they will show helpful placeholders
    // Don't fail validation for missing presets or entities - let the UI handle it gracefully
    // Only validate presets that have been started (have a name or entities)

    // Validate each preset - but only for truly breaking configuration errors
    (lightModule.presets || []).forEach((preset, index) => {
      // Only validate presets that have some content (started configuration)
      const hasContent = (preset.name && preset.name.trim() !== '') || hasLightTargets(preset);

      if (hasContent) {
        // Only check for truly critical errors that would break functionality
        // Don't fail on missing entities - the UI will show a helpful placeholder
        const presetErrors = this.validatePreset(preset);

        // Filter out non-critical errors that can be shown in the UI instead
        const criticalErrors = presetErrors.filter(err => {
          // Allow missing entities - UI will show placeholder
          if (err.includes('At least one entity must be selected')) return false;
          // Allow missing light settings - user might be configuring turn_off
          if (err.includes('At least one light setting')) return false;
          return true;
        });

        criticalErrors.forEach(error => {
          errors.push(`Preset ${index + 1}: ${error}`);
        });
      }
    });

    // Validate transition time (truly breaking if invalid)
    if (
      lightModule.default_transition_time !== undefined &&
      lightModule.default_transition_time !== null &&
      (lightModule.default_transition_time < 0 || lightModule.default_transition_time > 10)
    ) {
      errors.push('Default transition time must be between 0 and 10 seconds');
    }

    // Validate grid columns (truly breaking if invalid)
    if (
      lightModule.layout === 'grid' &&
      lightModule.columns &&
      (lightModule.columns < 1 || lightModule.columns > 6)
    ) {
      errors.push('Grid columns must be between 1 and 6');
    }

    // Always return valid unless there are CRITICAL errors
    // This allows the module to render with helpful placeholders for incomplete config
    return { valid: errors.length === 0, errors };
  }

  getStyles(): string {
    return `
      ${BaseUltraModule.getSliderStyles()}
      .light-module-container {
        padding: 16px;
        background: var(--uc-pane-bg, var(--card-background-color));
        border: var(--uc-pane-border, none);
        box-shadow: var(--uc-pane-shadow, none);
        border-radius: var(--uc-r-8, 8px);
      }

      .no-presets-preview {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 32px;
        color: var(--secondary-text-color);
        text-align: center;
      }

      .no-presets-preview ha-icon {
        font-size: 48px;
        margin-bottom: 16px;
        opacity: 0.5;
      }

      .config-hint {
        font-size: 12px;
        opacity: 0.7;
        margin-top: 8px;
      }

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
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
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

      .presets-container {
        /* Base container - specific layout styles applied inline */
      }

      .presets-container.buttons {
        /* Flexible button layout - styles applied inline */
      }

      .presets-container.grid {
        /* Grid layout - styles applied inline */
      }


      .preset-button-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
      }

      /* Preset button styles - work in both card and editor contexts */
      .preset-button,
      .module-preview .preset-button,
      .light-module-container .preset-button {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 8px !important;
        padding: 12px 16px !important;
        border-radius: var(--uc-r-8, 8px) !important;
        border: none !important;
        cursor: pointer !important;
        font-size: 14px !important;
        font-weight: 500 !important;
        transition: all 0.2s ease !important;
        min-height: 48px !important;
        position: relative !important;
        overflow: hidden !important;
        box-sizing: border-box !important;
      }

      .preset-button ha-icon,
      .module-preview .preset-button ha-icon,
      .light-module-container .preset-button ha-icon {
        font-size: 20px !important;
      }

      .preset-button.filled,
      .module-preview .preset-button.filled,
      .light-module-container .preset-button.filled {
        border: 2px solid transparent !important;
      }

      .preset-button.filled:hover:not(.disabled),
      .module-preview .preset-button.filled:hover:not(.disabled),
      .light-module-container .preset-button.filled:hover:not(.disabled) {
        transform: translateY(-2px) !important;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3) !important;
        filter: brightness(1.1) !important;
      }

      .preset-button.outlined,
      .module-preview .preset-button.outlined,
      .light-module-container .preset-button.outlined {
        background: transparent !important;
        border: 2px solid !important;
      }

      .preset-button.outlined:hover:not(.disabled),
      .module-preview .preset-button.outlined:hover:not(.disabled),
      .light-module-container .preset-button.outlined:hover:not(.disabled) {
        filter: brightness(1.1) !important;
      }

      .preset-button.text,
      .module-preview .preset-button.text,
      .light-module-container .preset-button.text {
        background: transparent !important;
        border: 2px solid transparent !important;
      }

      .preset-button.text:hover:not(.disabled),
      .module-preview .preset-button.text:hover:not(.disabled),
      .light-module-container .preset-button.text:hover:not(.disabled) {
        background: rgba(var(--rgb-primary-color), 0.1) !important;
      }

      .preset-button.disabled,
      .module-preview .preset-button.disabled,
      .light-module-container .preset-button.disabled {
        opacity: 0.5 !important;
        cursor: not-allowed !important;
      }

      .preset-label {
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 120px;
      }

      .preset-name {
        font-size: 12px;
        color: var(--secondary-text-color);
        text-align: center;
        max-width: 80px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* Layout-specific styles */
      .presets-container.icons .preset-button {
        width: 56px;
        height: 56px;
        border-radius: 50%;
        padding: 0;
      }

      .presets-container.icons .preset-button ha-icon {
        font-size: 24px;
      }

      .presets-container.list .preset-button-container {
        flex-direction: row;
        justify-content: flex-start;
        align-items: center;
        width: 100%;
        gap: 12px;
      }

      .presets-container.list .preset-button {
        flex: 1;
        justify-content: flex-start;
        text-align: left;
        min-height: 56px;
      }

      .presets-container.list .preset-name {
        flex: 1;
        text-align: left;
        max-width: none;
        font-size: 14px;
        color: var(--primary-text-color);
      }

      /* Preset editor styles (mimicking dropdown module) */
      .preset-item {
        transition: all 0.2s ease;
        position: relative;
        cursor: default;
      }

      .preset-item:hover {
        background: rgba(var(--rgb-primary-color), 0.05);
      }

      .preset-item.dragging {
        opacity: 0.7;
        transform: rotate(2deg) scale(0.95);
        box-shadow: 0 8px 16px rgba(0,0,0,0.2);
        z-index: ${Z_INDEX.POPUP_TABS + 10};
        position: relative;
      }

      .preset-header {
        user-select: none;
        transition: background-color 0.2s ease;
      }

      .preset-header:hover {
        background: rgba(var(--rgb-primary-color), 0.1) !important;
      }

      .drag-handle {
        transition: all 0.2s ease;
      }

      .drag-handle:hover {
        background: rgba(var(--rgb-primary-color), 0.15) !important;
        transform: scale(1.1);
      }

      .drag-handle:active {
        cursor: grabbing !important;
        transform: scale(0.95);
      }

      .expand-caret {
        transition: transform 0.2s ease !important;
      }

      .preset-content {
        transition: all 0.3s ease;
        overflow: hidden;
      }

      /* Light control styles */
      .light-controls-section {
        background: rgba(var(--rgb-primary-color), 0.02);
        border-radius: var(--uc-r-8, 8px);
        padding: 16px;
        border: 1px solid rgba(var(--rgb-primary-color), 0.1);
      }

      .brightness-control,
      .color-picker-section,
      .effects-control {
        background: var(--uc-pane-bg, var(--card-background-color));
        border-radius: var(--uc-r-6, 6px);
        padding: 12px;
        border: var(--uc-pane-border, 1px solid var(--divider-color));
        box-shadow: var(--uc-pane-shadow, none);
      }

      /* Brightness slider styling */
      .brightness-slider {
        flex: 1;
        height: 6px;
        background: linear-gradient(to right, #333, #fff);
        border-radius: var(--uc-r-3, 3px);
        outline: none;
        appearance: none;
        cursor: pointer;
      }
      .brightness-slider:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 2px;
      }

      .brightness-slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        appearance: none;
        height: 20px;
        width: 20px;
        border-radius: 50%;
        background: var(--primary-color);
        cursor: pointer;
        border: 2px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.2);
      }

      .brightness-slider::-moz-range-thumb {
        height: 20px;
        width: 20px;
        border-radius: 50%;
        background: var(--primary-color);
        cursor: pointer;
        border: 2px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.2);
      }

      .color-preview {
        margin-top: 8px;
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .color-preview div {
        width: 32px;
        height: 32px;
        border-radius: var(--uc-r-4, 4px);
        border: 1px solid var(--divider-color);
      }

      /* Responsive design */
      @media (max-width: 600px) {
        .presets-container.buttons,
        .presets-container.icons {
          justify-content: center;
        }

        .presets-container.grid {
          grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
        }

        .preset-button {
          min-width: 80px;
        }

        .preset-label {
          max-width: 70px;
        }
      }

      /* Animation for smooth transitions */
      .preset-button {
        transition: all 0.2s ease;
      }

      .preset-button:active:not(.disabled) {
        transform: scale(0.95);
      }

      .presets-container {
        animation: fadeIn 0.3s ease-out;
      }

      @keyframes fadeIn {
        from {
          opacity: 0;
          transform: translateY(10px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      /* Visual customization styles */
      .visual-customization {
        background: rgba(var(--rgb-primary-color), 0.02);
        border-radius: var(--uc-r-8, 8px);
        padding: 16px;
        border: 1px solid rgba(var(--rgb-primary-color), 0.1);
      }

      .smart-color-toggles {
        background: rgba(var(--rgb-primary-color), 0.05);
        border-radius: var(--uc-r-6, 6px);
        padding: 12px;
        margin-bottom: 16px;
      }

      .custom-colors {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .color-field {
        background: var(--uc-pane-bg, var(--card-background-color));
        border-radius: var(--uc-r-6, 6px);
        padding: 12px;
        border: 1px solid var(--divider-color);
      }

      .color-field.disabled {
        background: var(--secondary-background-color);
        opacity: 0.7;
      }

      /* Gap control styles (from horizontal module) */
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

      /* Responsive design for color fields */
      @media (max-width: 600px) {
        .custom-colors {
          gap: 12px;
        }

        .presets-container.buttons {
          justify-content: center;
        }

        .gap-control-container {
          flex-direction: column;
          align-items: stretch;
          gap: 8px;
        }

        .gap-input {
          width: 100% !important;
          max-width: 100% !important;
          min-width: 100% !important;
        }
      }
    `;
  }
}
