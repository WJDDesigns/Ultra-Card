import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import type { HomeAssistant } from '../ha/types';
import type { HoverEffectConfig } from '../types';
import { localize } from '../localize/localize';
import { UcFormUtils } from '../utils/uc-form-utils';
import { requestPreviewUpdate } from '../utils/uc-preview-update';

/**
 * `<uc-hover-effects-editor>`: hover effect settings (design.hover_effect).
 *
 * Lives in the Design tab's Animations section. It used to sit at the bottom of
 * the Actions tab; the stored key is unchanged. Fires `hover-design-changed`
 * with the whole next `design` object, which the host writes back.
 */
@customElement('uc-hover-effects-editor')
export class UcHoverEffectsEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public design: Record<string, any> | undefined;

  private _triggerPreviewUpdate(): void {
    requestPreviewUpdate({ source: 'global-actions' });
  }

  protected override render() {
    if (!this.hass) return html``;
    // Get the current design properties
    const design = this.design || {};
    const hoverEffect = design.hover_effect || { effect: 'none' };

    const updateHoverEffect = (updates: Partial<HoverEffectConfig>) => {
      const newHoverEffect = { ...hoverEffect, ...updates };

      // Clean up undefined/empty values
      Object.keys(newHoverEffect).forEach(key => {
        const val = (newHoverEffect as any)[key];
        if (val === '' || val === undefined || val === null) {
          delete (newHoverEffect as any)[key];
        }
      });

      // If effect is 'none', clear all hover effect properties
      let updatedDesign;
      if (newHoverEffect.effect === 'none') {
        updatedDesign = { ...design };
        delete updatedDesign.hover_effect;
      } else {
        updatedDesign = { ...design, hover_effect: newHoverEffect };
      }

      // Fire event for parent to handle
      this.design = updatedDesign;
      this.dispatchEvent(
        new CustomEvent('hover-design-changed', {
          detail: { design: updatedDesign },
          bubbles: false,
          composed: false,
        })
      );
    };

    const lang = this.hass?.locale?.language || 'en';

    // Effect options based on Hover.css and custom effects
    const effectOptions = [
      { value: 'none', label: localize('editor.hover_effects.effects.none', lang, 'None') },
      {
        value: 'highlight',
        label: localize('editor.hover_effects.effects.highlight', lang, 'Highlight'),
      },
      {
        value: 'outline',
        label: localize('editor.hover_effects.effects.outline', lang, 'Outline'),
      },
      { value: 'grow', label: localize('editor.hover_effects.effects.grow', lang, 'Grow') },
      { value: 'shrink', label: localize('editor.hover_effects.effects.shrink', lang, 'Shrink') },
      { value: 'pulse', label: localize('editor.hover_effects.effects.pulse', lang, 'Pulse') },
      { value: 'bounce', label: localize('editor.hover_effects.effects.bounce', lang, 'Bounce') },
      { value: 'float', label: localize('editor.hover_effects.effects.float', lang, 'Float') },
      { value: 'glow', label: localize('editor.hover_effects.effects.glow', lang, 'Glow') },
      { value: 'shadow', label: localize('editor.hover_effects.effects.shadow', lang, 'Shadow') },
      { value: 'rotate', label: localize('editor.hover_effects.effects.rotate', lang, 'Rotate') },
      { value: 'skew', label: localize('editor.hover_effects.effects.skew', lang, 'Skew') },
      { value: 'wobble', label: localize('editor.hover_effects.effects.wobble', lang, 'Wobble') },
      { value: 'buzz', label: localize('editor.hover_effects.effects.buzz', lang, 'Buzz') },
      { value: 'fade', label: localize('editor.hover_effects.effects.fade', lang, 'Fade') },
    ];

    const timingOptions = [
      { value: 'ease', label: 'Ease' },
      { value: 'ease-in', label: 'Ease In' },
      { value: 'ease-out', label: 'Ease Out' },
      { value: 'ease-in-out', label: 'Ease In Out' },
      { value: 'linear', label: 'Linear' },
    ];

    const intensityOptions = [
      { value: 'subtle', label: 'Subtle' },
      { value: 'normal', label: 'Normal' },
      { value: 'strong', label: 'Strong' },
    ];

    return html`
      <div class="hover-section">
        <div class="section-header">
          <h4>
            <ha-icon icon="mdi:cursor-default-gesture"></ha-icon>
            ${localize('editor.hover_effects.title', lang, 'Hover Effects')}
          </h4>
          <p>
            ${localize(
              'editor.hover_effects.description',
              lang,
              'Configure visual effects that appear when hovering over this module, row, or column.'
            )}
          </p>
        </div>

        <!-- Effect Type Selection -->
        <div class="action-form">
          <div class="field-title" style="font-size: 16px; font-weight: 600; margin-bottom: 4px;">
            ${localize('editor.hover_effects.effect', lang, 'Hover Effect')}
          </div>
          <div
            class="field-description"
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 12px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.hover_effects.effect_desc',
              lang,
              'Select the visual effect to apply when hovering'
            )}
          </div>
          ${UcFormUtils.renderForm(
            this.hass,
            { effect: hoverEffect.effect || 'none' },
            [UcFormUtils.select('effect', effectOptions)],
            (e: CustomEvent) => {
              const next = e.detail.value.effect;
              const current = hoverEffect.effect || 'none';
              if (next === current) return;
              updateHoverEffect({ effect: next });
              setTimeout(() => {
                this._triggerPreviewUpdate();
              }, 50);
            },
            false
          )}
        </div>

        ${hoverEffect.effect && hoverEffect.effect !== 'none'
          ? html`
              <!-- Timing and Duration Settings -->
              <div
                class="conditional-fields-group"
                style="margin-top: 16px; border-left: 4px solid var(--primary-color); background: rgba(var(--rgb-primary-color), 0.08); border-radius: 0 8px 8px 0; overflow: hidden;"
              >
                <div
                  class="conditional-fields-header"
                  style="background: rgba(var(--rgb-primary-color), 0.15); padding: 12px 16px; font-size: 14px; font-weight: 600; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); border-bottom: 1px solid rgba(var(--rgb-primary-color), 0.2); text-transform: uppercase; letter-spacing: 0.5px;"
                >
                  ${localize('editor.hover_effects.animation_settings', lang, 'Animation Settings')}
                </div>
                <div class="conditional-fields-content" style="padding: 16px;">
                  <!-- Duration Field (HA-native slider — matches every other slider in the editor) -->
                  <div class="field-container" style="margin-bottom: 16px;">
                    <div
                      class="field-title"
                      style="font-size: 16px; font-weight: 600; margin-bottom: 4px;"
                    >
                      ${localize('editor.hover_effects.duration', lang, 'Duration')}
                      (${hoverEffect.duration || 300}ms)
                    </div>
                    <div
                      class="gap-control-container"
                      style="display: flex; align-items: center; gap: 12px;"
                    >
                      <ha-slider
                        class="uc-ha-slider"
                        style="flex: 1;"
                        labeled
                        pin
                        .min=${100}
                        .max=${2000}
                        .step=${50}
                        .value=${hoverEffect.duration || 300}
                        @change=${(e: Event) => {
                          const v = Number((e.target as HTMLInputElement).value);
                          if (!isNaN(v)) {
                            updateHoverEffect({ duration: v });
                            setTimeout(() => this._triggerPreviewUpdate(), 50);
                          }
                        }}
                      ></ha-slider>
                      <input
                        type="number"
                        class="gap-input"
                        min="100"
                        max="2000"
                        step="50"
                        .value="${String(hoverEffect.duration || 300)}"
                        @input=${(e: Event) => {
                          const target = e.target as HTMLInputElement;
                          const val = Number(target.value);
                          if (!isNaN(val)) {
                            updateHoverEffect({ duration: val });
                            setTimeout(() => this._triggerPreviewUpdate(), 50);
                          }
                        }}
                        @keydown=${(e: KeyboardEvent) => {
                          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                            e.preventDefault();
                            const target = e.target as HTMLInputElement;
                            const currentValue = Number(target.value) || 300;
                            const increment = e.key === 'ArrowUp' ? 50 : -50;
                            const newValue = Math.max(
                              100,
                              Math.min(2000, currentValue + increment)
                            );
                            updateHoverEffect({ duration: newValue });
                            setTimeout(() => this._triggerPreviewUpdate(), 50);
                          }
                        }}
                      />
                      <button
                        class="reset-btn"
                        type="button"
                        @click=${() => {
                          updateHoverEffect({ duration: 300 });
                          setTimeout(() => this._triggerPreviewUpdate(), 50);
                        }}
                        title="Reset to default (300)"
                      >
                        <ha-icon icon="mdi:refresh"></ha-icon>
                      </button>
                    </div>
                  </div>

                  <!-- Timing Function Field -->
                  <div style="margin-bottom: 16px;">
                    <div
                      class="field-title"
                      style="font-size: 16px; font-weight: 600; margin-bottom: 4px;"
                    >
                      ${localize('editor.hover_effects.timing', lang, 'Timing Function')}
                    </div>
                    ${UcFormUtils.renderForm(
                      this.hass,
                      { timing: hoverEffect.timing || 'ease' },
                      [UcFormUtils.select('timing', timingOptions)],
                      (e: CustomEvent) => {
                        const next = e.detail.value.timing;
                        const current = hoverEffect.timing || 'ease';
                        if (next === current) return;
                        updateHoverEffect({ timing: next });
                        setTimeout(() => {
                          this._triggerPreviewUpdate();
                        }, 50);
                      },
                      false
                    )}
                  </div>

                  <!-- Intensity Field -->
                  <div style="margin-bottom: 16px;">
                    <div
                      class="field-title"
                      style="font-size: 16px; font-weight: 600; margin-bottom: 4px;"
                    >
                      ${localize('editor.hover_effects.intensity', lang, 'Intensity')}
                    </div>
                    ${UcFormUtils.renderForm(
                      this.hass,
                      { intensity: hoverEffect.intensity || 'normal' },
                      [UcFormUtils.select('intensity', intensityOptions)],
                      (e: CustomEvent) => {
                        const next = e.detail.value.intensity;
                        const current = hoverEffect.intensity || 'normal';
                        if (next === current) return;
                        updateHoverEffect({ intensity: next });
                        setTimeout(() => {
                          this._triggerPreviewUpdate();
                        }, 50);
                      },
                      false
                    )}
                  </div>
                </div>
              </div>
            `
          : ''}
      </div>
    `;
  }

  static override get styles() {
    return css`
      :host {
        display: block;
      }
      .section-header {
        margin-bottom: 12px;
      }
      .section-header h4 {
        margin: 0;
        color: var(--primary-text-color);
        font-size: 14px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .section-header p {
        margin: 6px 0 0 0;
        color: var(--secondary-text-color);
        font-size: 13px;
        line-height: 1.4;
      }
      ha-form {
        display: block;
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'uc-hover-effects-editor': UcHoverEffectsEditor;
  }
}
