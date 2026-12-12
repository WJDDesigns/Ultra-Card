/**
 * <uc-light-settings>: the "Light & glass" form for themes with a rim light
 * (Liquid Glass). Edits the global light in ucThemeService, so every card on
 * every dashboard shares one light, one glass quality and one tint.
 */
import { LitElement, css, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { UcCardLightConfig } from '../types';
import { localize } from '../localize/localize';
import { ucThemeService } from '../services/uc-theme-service';
import { ucLightSourceService } from '../services/uc-light-source-service';
import { hasProAccess } from '../utils/uc-pro-access';
import { LG_DEFAULTS } from '../themes/uc-liquid-glass-filter';

export class UcLightSettings extends LitElement {
  static override properties = {
    hass: { attribute: false },
  };

  declare hass: HomeAssistant | undefined;

  private _unsub: (() => void) | null = null;

  static override styles = css`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      gap: 12px;
    }
    label {
      display: block;
      font-weight: 500;
      margin-bottom: 4px;
      color: var(--primary-text-color);
    }
    .desc {
      font-size: 12px;
      line-height: 1.4;
      color: var(--secondary-text-color);
      margin-top: 4px;
    }
    select {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid var(--divider-color);
      background: var(--card-background-color);
      color: var(--primary-text-color);
      font: inherit;
    }
    input[type='range'] {
      width: 100%;
    }
    ha-entity-picker {
      display: block;
    }
      .reset-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .reset {
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.2));
      background: transparent;
      color: var(--primary-color);
      border-radius: 8px;
      padding: 6px 14px;
      font: inherit;
      cursor: pointer;
    }
    .reset:disabled {
      opacity: 0.45;
      cursor: default;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this._unsub = ucThemeService.subscribe(() => this.requestUpdate());
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._unsub?.();
    this._unsub = null;
  }

  private _set(patch: Partial<UcCardLightConfig>): void {
    ucThemeService.setGlobalLight(patch);
  }

  private _slider(
    label: string,
    desc: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    onChange: (v: number) => void
  ) {
    return html`<div>
      <label>${label}: ${value}${unit}</label>
      <input
        type="range"
        min=${min}
        max=${max}
        step=${step}
        .value=${String(value)}
        @change=${(e: Event) => onChange(Number((e.target as HTMLInputElement).value))}
      />
      ${desc ? html`<div class="desc">${desc}</div>` : nothing}
    </div>`;
  }

  override render() {
    const lang = this.hass?.locale?.language || 'en';
    const t = (k: string, f: string): string => localize(`editor.light.${k}`, lang, f);
    const l = ucThemeService.getGlobalLight();
    const source = l.source ?? 'fixed';
    const pro = hasProAccess(this.hass);
    const proTag = pro ? '' : ` (${t('pro', 'Pro')})`;
    const sources = [
      { value: 'fixed', label: t('source_fixed', 'Fixed angle'), pro: false },
      { value: 'sun', label: t('source_sun', 'Real sun (follows sun.sun and the weather)'), pro: true },
      { value: 'pointer', label: t('source_pointer', 'Follow the pointer'), pro: true },
      { value: 'tilt', label: t('source_tilt', 'Follow phone tilt'), pro: true },
    ];
    const qualities = [
      { value: 'auto', label: t('quality_auto', 'Auto (no refraction on weak devices)') },
      { value: 'full', label: t('quality_full', 'Full (blur + refraction)') },
      { value: 'matte', label: t('quality_matte', 'Matte (fastest, no blur)') },
    ];
    const angle = typeof l.angle === 'number' ? l.angle : 135;

    return html`
      <div class="grid">
        <div>
          <label>${t('source', 'Light source')}</label>
          <select
            .value=${source}
            @change=${(e: Event) => {
              const v = (e.target as HTMLSelectElement).value as UcCardLightConfig['source'];
              this._set({ source: v === 'fixed' ? undefined : v });
              if (v === 'tilt') void ucLightSourceService.requestTiltPermission();
            }}
          >
            ${sources.map(
              o => html`<option value=${o.value} ?selected=${o.value === source} ?disabled=${o.pro && !pro}>
                ${o.label}${o.pro ? proTag : ''}
              </option>`
            )}
          </select>
          ${!pro
            ? html`<div class="desc">
                ${t('pro_note', 'Moving light (sun, pointer, tilt) needs Ultra Card Pro. Fixed angle is free.')}
              </div>`
            : nothing}
        </div>
        ${source === 'fixed'
          ? html`<div>
              <label>${t('angle', 'Light angle')}: ${angle}°</label>
              <input
                type="range"
                min="0"
                max="359"
                step="1"
                .value=${String(angle)}
                @change=${(e: Event) => this._set({ angle: Number((e.target as HTMLInputElement).value) })}
              />
            </div>`
          : nothing}
        ${source === 'sun'
          ? html`
              <ha-entity-picker
                .hass=${this.hass}
                .value=${l.sun_entity || ''}
                .includeDomains=${['sun']}
                .label=${t('sun_entity', 'Sun entity (default sun.sun)')}
                allow-custom-entity
                @value-changed=${(e: CustomEvent) => this._set({ sun_entity: e.detail.value || undefined })}
              ></ha-entity-picker>
              <ha-entity-picker
                .hass=${this.hass}
                .value=${l.weather_entity || ''}
                .includeDomains=${['weather']}
                .label=${t('weather_entity', 'Weather (dims the light when cloudy)')}
                allow-custom-entity
                @value-changed=${(e: CustomEvent) => this._set({ weather_entity: e.detail.value || undefined })}
              ></ha-entity-picker>
            `
          : nothing}
        <div>
          <label>${t('quality', 'Glass quality')}</label>
          <select
            .value=${l.quality ?? 'auto'}
            @change=${(e: Event) => {
              const v = (e.target as HTMLSelectElement).value as UcCardLightConfig['quality'];
              this._set({ quality: v === 'auto' ? undefined : v });
            }}
          >
            ${qualities.map(
              o => html`<option value=${o.value} ?selected=${o.value === (l.quality ?? 'auto')}>${o.label}</option>`
            )}
          </select>
        </div>
        ${this._slider(t('opacity', 'Glass opacity'), t('opacity_desc', 'Lower shows more of the wallpaper through the glass.'), l.opacity ?? LG_DEFAULTS.opacity, 10, 100, 5, '%', v => this._set({ opacity: v === LG_DEFAULTS.opacity ? undefined : v }))}
        ${this._slider(t('blur', 'Blur'), '', l.blur ?? LG_DEFAULTS.blur, 0, 40, 1, 'px', v => this._set({ blur: v === LG_DEFAULTS.blur ? undefined : v }))}
        <div>
          <label>${t('refraction', 'Edge refraction')}</label>
          <select
            .value=${l.refraction ?? LG_DEFAULTS.refraction}
            @change=${(e: Event) => {
              const v = (e.target as HTMLSelectElement).value as UcCardLightConfig['refraction'];
              this._set({ refraction: v === LG_DEFAULTS.refraction ? undefined : v });
            }}
          >
            ${(['off', 'soft', 'normal', 'strong'] as const).map(
              v => html`<option value=${v} ?selected=${v === (l.refraction ?? LG_DEFAULTS.refraction)}>
                ${t(`refraction_${v}`, { off: 'Off', soft: 'Soft', normal: 'Normal', strong: 'Strong' }[v])}
              </option>`
            )}
          </select>
          <div class="desc">
            ${t('refraction_desc', 'How much the glass edge bends what is behind it. Chrome, Edge and the Android app only.')}
          </div>
        </div>
        ${this._slider(t('rim', 'Rim light brightness'), '', l.rim ?? LG_DEFAULTS.rim, 0, 200, 10, '%', v => this._set({ rim: v === LG_DEFAULTS.rim ? undefined : v }))}
        <div>
          <ha-entity-picker
            .hass=${this.hass}
            .value=${l.tint_entity || ''}
            .label=${t('tint_entity', 'Tint the glass with an entity colour (optional)')}
            allow-custom-entity
            @value-changed=${(e: CustomEvent) => this._set({ tint_entity: e.detail.value || undefined })}
          ></ha-entity-picker>
          ${l.tint_entity
            ? html`<label style="margin-top: 8px;">${t('tint_strength', 'Tint strength')}: ${l.tint_strength ?? 35}%</label>
                <input
                  type="range"
                  min="5"
                  max="80"
                  step="5"
                  .value=${String(l.tint_strength ?? 35)}
                  @change=${(e: Event) => this._set({ tint_strength: Number((e.target as HTMLInputElement).value) })}
                />`
            : nothing}
        </div>
        <div class="reset-row">
          <span class="desc">${t('defaults_note', 'Defaults match Apple\'s Liquid Glass: mostly clear, light frost, bent edges.')}</span>
          <button
            type="button"
            class="reset"
            ?disabled=${Object.keys(l).length === 0}
            @click=${() => ucThemeService.resetGlobalLight()}
          >
            ${t('reset', 'Reset to defaults')}
          </button>
        </div>
      </div>
    `;
  }
}

if (!customElements.get('uc-light-settings')) customElements.define('uc-light-settings', UcLightSettings);
