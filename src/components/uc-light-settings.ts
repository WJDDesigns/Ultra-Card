/**
 * <uc-light-settings>: the Liquid Glass settings in Hub > Themes. Edits the
 * global light in ucThemeService, so every Liquid Glass card on every
 * dashboard shares one glass, one light and one tint.
 *
 * Layout: a live preview (glass over the theme's wallpaper plus a few shapes,
 * so blur and refraction are easy to see) beside three groups: Glass, Light,
 * Tint. Sliders update the preview while dragging and save on release.
 */
import { LitElement, css, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { UcCardLightConfig } from '../types';
import { localize } from '../localize/localize';
import { ucThemeService } from '../services/uc-theme-service';
import { fixedLight, ucLightSourceService } from '../services/uc-light-source-service';
import { metallicPreviewStyle } from '../themes/builtin-themes';
import { hasProAccess } from '../utils/uc-pro-access';
import { LG_DEFAULTS, LG_TINT_OPACITY_DEFAULT, lgRefractionUrls, type LgRefraction } from '../themes/uc-liquid-glass-filter';
import { LG_RIM, LG_RIM_MASK, LG_WALLPAPER_BOX } from '../themes/builtin-themes';

type Light = UcCardLightConfig;

const SUPPORTS_REFRACTION =
  typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('-webkit-app-region', 'no-drag');

export class UcLightSettings extends LitElement {
  static override properties = {
    hass: { attribute: false },
    _draft: { state: true },
    _previewMode: { state: true },
    metal: { type: Boolean },
  };

  declare hass: HomeAssistant | undefined;
  /** Values being dragged, not saved yet. */
  declare _draft: Partial<Light>;
  /** Preview in light or dark; null follows Home Assistant's mode. */
  declare _previewMode: 'light' | 'dark' | null;
  /** Metallic: light only (Fixed or Sun), a metal preview, no glass or tint. */
  declare metal: boolean;

  private _unsub: (() => void) | null = null;

  constructor() {
    super();
    this._draft = {};
    this._previewMode = null;
    this.metal = false;
  }

  private get _dark(): boolean {
    return this._previewMode ? this._previewMode === 'dark' : (this.hass?.themes as { darkMode?: boolean } | undefined)?.darkMode === true;
  }

  static override styles = css`
    :host {
      display: block;
      color: var(--primary-text-color);
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(260px, 380px) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 820px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .preview-col {
      position: sticky;
      top: 12px;
      display: grid;
      gap: 10px;
    }
    .stage {
      position: relative;
      height: 240px;
      border-radius: 18px;
      overflow: hidden;
      isolation: isolate;
    }
    .shape {
      position: absolute;
      border-radius: 50%;
    }
    .s1 {
      width: 110px;
      height: 110px;
      left: 14px;
      top: 20px;
      background: #ff7a59;
    }
    .s2 {
      width: 80px;
      height: 80px;
      right: 24px;
      bottom: 18px;
      background: #22c55e;
    }
    .s3 {
      left: 0;
      right: 0;
      top: 112px;
      height: 14px;
      border-radius: 0;
      background: repeating-linear-gradient(90deg, #1b5fd6 0 14px, #fff 14px 28px);
    }
    .bigword {
      position: absolute;
      left: 18px;
      bottom: 10px;
      font: 800 54px/1 -apple-system, BlinkMacSystemFont, 'SF Pro Display', Inter, system-ui, sans-serif;
      color: #10224d;
      letter-spacing: -1px;
    }
    .glass {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 64%;
      height: 62%;
      transform: translate(-50%, -50%);
      border-radius: 28px;
      padding: 16px 18px;
      box-sizing: border-box;
      color: #10224d;
      font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', Inter, system-ui, sans-serif;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.5),
        inset 0 -1px 0 rgba(255, 255, 255, 0.14),
        0 14px 36px rgba(30, 60, 140, 0.22),
        0 2px 6px rgba(30, 60, 140, 0.12);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .glass::before {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      padding: 1.5px;
      pointer-events: none;
      background: var(--lg-rim);
      -webkit-mask: var(--lg-rim-mask);
      -webkit-mask-composite: xor;
      mask: var(--lg-rim-mask);
      mask-composite: exclude;
    }
    .stage.dark .bigword {
      color: #f4f6ff;
    }
    .stage.dark .glass {
      color: #f4f6ff;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.22),
        inset 0 -1px 0 rgba(255, 255, 255, 0.06),
        0 14px 36px rgba(0, 0, 0, 0.45),
        0 2px 6px rgba(0, 0, 0, 0.3);
    }
    .mode-row {
      display: flex;
      justify-content: flex-end;
    }
    .seg.small button {
      padding: 4px 10px;
      font-size: 12px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .seg.small ha-icon {
      --mdc-icon-size: 15px;
    }
    .glass .t1 {
      font-size: 13px;
      opacity: 0.75;
    }
    .glass .t2 {
      font-size: 26px;
      font-weight: 600;
    }
    .glass .t3 {
      font-size: 12px;
      opacity: 0.7;
    }
    .preview-note {
      font-size: 12px;
      color: var(--secondary-text-color);
      line-height: 1.4;
    }
    .reset {
      justify-self: start;
      border: 1px solid var(--divider-color, rgba(0, 0, 0, 0.2));
      background: transparent;
      color: var(--primary-color);
      border-radius: 999px;
      padding: 6px 14px;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .reset:disabled {
      opacity: 0.45;
      cursor: default;
    }
    .reset ha-icon {
      --mdc-icon-size: 16px;
    }
    .groups {
      display: grid;
      gap: 14px;
    }
    .group {
      border: 1px solid var(--divider-color, rgba(255, 255, 255, 0.12));
      border-radius: 14px;
      padding: 14px 16px;
      display: grid;
      gap: 14px;
    }
    .group-head {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
      font-size: 14px;
    }
    .group-head ha-icon {
      --mdc-icon-size: 18px;
      color: var(--primary-color);
    }
    .row-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 4px;
    }
    .row-head .val {
      font-variant-numeric: tabular-nums;
      color: var(--secondary-text-color);
      font-weight: 400;
    }
    .desc {
      font-size: 12px;
      line-height: 1.4;
      color: var(--secondary-text-color);
      margin-top: 4px;
    }
    input[type='range'] {
      width: 100%;
      margin: 0;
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
    .seg {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: 1fr;
      border: 1px solid var(--divider-color);
      border-radius: 10px;
      overflow: hidden;
    }
    .seg button {
      border: none;
      background: transparent;
      color: var(--primary-text-color);
      font: inherit;
      font-size: 13px;
      padding: 7px 4px;
      cursor: pointer;
    }
    .seg button + button {
      border-left: 1px solid var(--divider-color);
    }
    .seg button[aria-pressed='true'] {
      background: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .two {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 14px;
    }
    ha-entity-picker {
      display: block;
    }
    .tint-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .tint-row input[type='color'] {
      width: 44px;
      height: 32px;
      padding: 0;
      border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.3));
      border-radius: 8px;
      background: none;
      cursor: pointer;
    }
    .tint-row .clear {
      font: inherit;
      padding: 4px 12px;
      border-radius: 999px;
      border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.3));
      background: transparent;
      color: var(--primary-text-color);
      cursor: pointer;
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

  private _set(patch: Partial<Light>): void {
    ucThemeService.setGlobalLight(patch);
    const next = { ...this._draft };
    for (const k of Object.keys(patch)) delete (next as Record<string, unknown>)[k];
    this._draft = next;
  }

  /** A slider: previews while dragging, saves on release. Default values are stored as "unset". */
  private _slider(
    key: 'opacity' | 'blur' | 'rim' | 'angle' | 'tint_strength' | 'tint_opacity',
    label: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit: string,
    def: number | undefined,
    desc = ''
  ) {
    return html`<div>
      <div class="row-head"><span>${label}</span><span class="val">${value}${unit}</span></div>
      <input
        type="range"
        min=${min}
        max=${max}
        step=${step}
        .value=${String(value)}
        @input=${(e: Event) => (this._draft = { ...this._draft, [key]: Number((e.target as HTMLInputElement).value) })}
        @change=${(e: Event) => {
          const v = Number((e.target as HTMLInputElement).value);
          this._set({ [key]: v === def ? undefined : v });
        }}
      />
      ${desc ? html`<div class="desc">${desc}</div>` : nothing}
    </div>`;
  }

  private _metalPreviewStyle(l: Light, dark: boolean): string {
    const lit =
      (l.source ?? 'fixed') === 'sun' && ucLightSourceService.active?.source === 'sun'
        ? ucLightSourceService.currentLight()
        : fixedLight(typeof l.angle === 'number' ? l.angle : 135);
    return metallicPreviewStyle(dark, lit.angle, lit.x, lit.y);
  }

  private _previewStyle(l: Light, dark: boolean): string {
    const opacity = (l.opacity ?? LG_DEFAULTS.opacity) / 100;
    const blur = l.blur ?? LG_DEFAULTS.blur;
    const level = (l.refraction ?? LG_DEFAULTS.refraction) as LgRefraction;
    const matte = l.quality === 'matte';
    const rim = (l.rim ?? LG_DEFAULTS.rim) / 100;
    const angle = typeof l.angle === 'number' && (l.source ?? 'fixed') === 'fixed' ? l.angle : 135;
    let filter = `blur(${blur}px) saturate(150%)`;
    if (matte) filter = 'none';
    else if (SUPPORTS_REFRACTION && level !== 'off') {
      const urls = lgRefractionUrls(level, blur);
      if (urls) filter = `saturate(150%) ${urls.card}`;
    }
    // Same numbers as the theme's lgCss(LG_LIGHT / LG_DARK).
    const bg = matte
      ? dark
        ? 'rgba(30, 32, 44, 0.94)'
        : 'rgba(244, 246, 252, 0.94)'
      : dark
        ? `rgba(18, 20, 28, ${Math.max(0.25, 0.9 * opacity).toFixed(3)})`
        : `rgba(255, 255, 255, ${Math.max(0.22, 0.62 * opacity).toFixed(3)})`;
    // Clear glass: a neutral wash, no colour unless a tint colour is set.
    const w = dark ? '30, 32, 40' : '255, 255, 255';
    const tintPct = l.tint_color ? (l.tint_opacity ?? LG_TINT_OPACITY_DEFAULT) : 0;
    const tinted = !matte && tintPct > 0;
    const wash = tinted ? 'linear-gradient(transparent, transparent)' : `linear-gradient(rgba(${w}, ${opacity}), rgba(${w}, ${opacity}))`;
    const spec = `radial-gradient(120% 70% at 8% 0%, rgba(255, 255, 255, ${((dark ? 0.22 : 0.55) * rim).toFixed(3)}) 0%, rgba(255, 255, 255, 0) 48%)`;
    return [
      `--uc-light-angle: ${angle}deg`,
      `--uc-light-intensity: ${dark ? rim * 0.55 : rim}`,
      `--lg-rim: ${LG_RIM}`,
      `--lg-rim-mask: ${LG_RIM_MASK}`,
      `background-color: ${tinted ? `color-mix(in srgb, ${l.tint_color} ${tintPct}%, rgba(${dark ? '28, 30, 40' : '255, 255, 255'}, 0.62))` : bg}`,
      `background-image: ${matte ? 'none' : `${spec}, ${wash}`}`,
      `backdrop-filter: ${filter}`,
      `-webkit-backdrop-filter: ${filter}`,
    ].join('; ');
  }

  override render() {
    const lang = this.hass?.locale?.language || 'en';
    const t = (k: string, f: string): string => localize(`editor.light.${k}`, lang, f);
    const saved = ucThemeService.getGlobalLight();
    const l: Light = { ...saved, ...this._draft };
    const source = l.source ?? 'fixed';
    const pro = hasProAccess(this.hass);
    const proTag = pro ? '' : ` (${t('pro', 'Pro')})`;
    const sources = [
      { value: 'fixed', label: t('source_fixed', 'Fixed angle'), pro: false },
      { value: 'sun', label: t('source_sun', 'Real sun (follows sun.sun and the weather)'), pro: true },
      { value: 'pointer', label: t('source_pointer', 'Follow the pointer'), pro: true },
      { value: 'tilt', label: t('source_tilt', 'Follow phone tilt'), pro: true },
    ].filter(o => !this.metal || o.value === 'fixed' || o.value === 'sun');
    const qualities = [
      { value: 'auto', label: t('quality_auto', 'Auto (no refraction on weak devices)') },
      { value: 'full', label: t('quality_full', 'Full (blur + refraction)') },
      { value: 'matte', label: t('quality_matte', 'Matte (fastest, no blur)') },
    ];
    const refraction = l.refraction ?? LG_DEFAULTS.refraction;
    const refractions: { v: LgRefraction; label: string }[] = [
      { v: 'off', label: t('refraction_off', 'Off') },
      { v: 'soft', label: t('refraction_soft', 'Soft') },
      { v: 'normal', label: t('refraction_normal', 'Normal') },
      { v: 'strong', label: t('refraction_strong', 'Strong') },
    ];
    const angle = typeof l.angle === 'number' ? l.angle : 135;
    const dark = this._dark;

    return html`
      <div class="layout">
        <div class="preview-col">
          <div class="mode-row">
            <div class="seg small" role="group">
              ${(['light', 'dark'] as const).map(
                mode => html`<button
                  type="button"
                  aria-pressed=${String((mode === 'dark') === dark)}
                  @click=${() => (this._previewMode = mode)}
                >
                  <ha-icon icon=${mode === 'dark' ? 'mdi:weather-night' : 'mdi:white-balance-sunny'}></ha-icon>
                  ${mode === 'dark' ? t('preview_dark', 'Dark') : t('preview_light', 'Light')}
                </button>`
              )}
            </div>
          </div>
          <div class="stage ${dark ? 'dark' : ''}" style="background: ${LG_WALLPAPER_BOX(dark)}">
            ${this.metal
              ? nothing
              : html`<div class="shape s1"></div>
                  <div class="shape s2"></div>
                  <div class="shape s3"></div>
                  <div class="bigword">Aa 21°</div>`}
            <div class="glass" style=${this.metal ? this._metalPreviewStyle(l, dark) : this._previewStyle(l, dark)}>
              <div class="t1">${t('preview_room', 'Living Room')}</div>
              <div class="t2">21.5°</div>
              <div class="t3">${t('preview_sub', 'Humidity 44% · Lights on')}</div>
            </div>
          </div>
          <div class="preview-note">
            ${this.metal
              ? t('metal_preview_note', 'The bright sectors of the spun metal face the light.')
              : html`${t('defaults_note', "Defaults match Apple's Liquid Glass: mostly clear, light frost, bent edges.")}
                ${SUPPORTS_REFRACTION ? nothing : html` ${t('preview_no_refraction', 'This browser does not show edge refraction.')}`}`}
          </div>
          <button
            type="button"
            class="reset"
            ?disabled=${Object.keys(saved).length === 0}
            @click=${() => {
              this._draft = {};
              ucThemeService.resetGlobalLight();
            }}
          >
            <ha-icon icon="mdi:restore"></ha-icon>${t('reset', 'Reset to defaults')}
          </button>
        </div>

        <div class="groups">
          ${this.metal
            ? nothing
            : html`          <section class="group">
            <div class="group-head"><ha-icon icon="mdi:water-opacity"></ha-icon>${t('group_glass', 'Glass')}</div>
            <div class="two">
              ${this._slider('opacity', t('opacity', 'Opacity'), l.opacity ?? LG_DEFAULTS.opacity, 10, 100, 5, '%', LG_DEFAULTS.opacity, t('opacity_desc', 'Lower shows more of the wallpaper. Text keeps a readable minimum of tint.'))}
              ${this._slider('blur', t('blur', 'Blur'), l.blur ?? LG_DEFAULTS.blur, 0, 40, 1, 'px', LG_DEFAULTS.blur, t('blur_desc', 'How frosted the glass is.'))}
            </div>
            <div>
              <div class="row-head"><span>${t('refraction', 'Edge refraction')}</span></div>
              <div class="seg" role="group">
                ${refractions.map(
                  r => html`<button
                    type="button"
                    aria-pressed=${String(r.v === refraction)}
                    @click=${() => this._set({ refraction: r.v === LG_DEFAULTS.refraction ? undefined : r.v })}
                  >
                    ${r.label}
                  </button>`
                )}
              </div>
              <div class="desc">
                ${t('refraction_desc', 'How much the glass edge bends what is behind it. Chrome, Edge and the Android app only.')}
              </div>
            </div>
            <div>
              <div class="row-head"><span>${t('quality', 'Quality')}</span></div>
              <select
                .value=${l.quality ?? 'auto'}
                @change=${(e: Event) => {
                  const v = (e.target as HTMLSelectElement).value as Light['quality'];
                  this._set({ quality: v === 'auto' ? undefined : v });
                }}
              >
                ${qualities.map(
                  o => html`<option value=${o.value} ?selected=${o.value === (l.quality ?? 'auto')}>${o.label}</option>`
                )}
              </select>
            </div>
          </section>`}

          <section class="group">
            <div class="group-head"><ha-icon icon="mdi:white-balance-sunny"></ha-icon>${this.metal ? t('group_metal_light', 'Light') : t('group_light', 'Rim light')}</div>
            <div class="two">
              <div>
                <div class="row-head"><span>${t('source', 'Light source')}</span></div>
                <select
                  .value=${source}
                  @change=${(e: Event) => {
                    const v = (e.target as HTMLSelectElement).value as Light['source'];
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
                      ${this.metal
                        ? t('pro_note_metal', 'The real sun needs Ultra Card Pro. A fixed angle is free.')
                        : t('pro_note', 'Moving light (sun, pointer, tilt) needs Ultra Card Pro. Fixed angle is free.')}
                    </div>`
                  : nothing}
              </div>
              ${source === 'fixed'
                ? this._slider('angle', t('angle', 'Angle'), angle, 0, 359, 1, '°', undefined)
                : nothing}
              ${this.metal
                ? nothing
                : this._slider('rim', t('rim', 'Brightness'), l.rim ?? LG_DEFAULTS.rim, 0, 200, 10, '%', LG_DEFAULTS.rim)}
            </div>
            ${source === 'sun'
              ? html`<div class="two">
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
                </div>`
              : nothing}
          </section>

          ${this.metal
            ? nothing
            : html`          <section class="group">
            <div class="group-head"><ha-icon icon="mdi:palette-outline"></ha-icon>${t('group_tint', 'Tint (optional)')}</div>
            <div class="desc">${t('tint_desc', 'The glass is clear by default. Add a colour of your own, or let an entity colour it while it is on.')}</div>
            <div class="tint-row">
              <span>${t('tint_color', 'Tint colour')}</span>
              <input
                type="color"
                aria-label=${t('tint_color', 'Tint colour')}
                .value=${l.tint_color || '#7aa7ff'}
                @input=${(e: Event) => (this._draft = { ...this._draft, tint_color: (e.target as HTMLInputElement).value })}
                @change=${(e: Event) => this._set({ tint_color: (e.target as HTMLInputElement).value })}
              />
              ${l.tint_color
                ? html`<button class="clear" @click=${() => this._set({ tint_color: undefined, tint_opacity: undefined })}>
                    ${t('tint_none', 'No tint')}
                  </button>`
                : html`<span class="val">${t('tint_none', 'No tint')}</span>`}
            </div>
            ${l.tint_color
              ? this._slider('tint_opacity', t('tint_opacity', 'Tint opacity'), l.tint_opacity ?? LG_TINT_OPACITY_DEFAULT, 5, 90, 5, '%', LG_TINT_OPACITY_DEFAULT)
              : nothing}
            <ha-entity-picker
              .hass=${this.hass}
              .value=${l.tint_entity || ''}
              .label=${t('tint_entity', 'Tint with an entity colour (overrides the colour while on)')}
              allow-custom-entity
              @value-changed=${(e: CustomEvent) => this._set({ tint_entity: e.detail.value || undefined })}
            ></ha-entity-picker>
            ${l.tint_entity
              ? this._slider('tint_strength', t('tint_strength', 'Tint strength'), l.tint_strength ?? 35, 5, 80, 5, '%', undefined)
              : nothing}
          </section>`}
        </div>
      </div>
    `;
  }
}

if (!customElements.get('uc-light-settings')) customElements.define('uc-light-settings', UcLightSettings);
