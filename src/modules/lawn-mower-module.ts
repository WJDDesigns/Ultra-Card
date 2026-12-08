import { TemplateResult, html, nothing, svg } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { CardModule, LawnMowerModule, LawnMowerStat, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { hasProAccess, renderProLockUI } from '../utils/uc-pro-access';
import { UcKitModule } from './shared/uc-kit-module';
import {
  batteryColor,
  batteryIcon,
  findSibling,
  friendlyName,
  haptic,
  kitId,
  liveState,
  numericState,
  openMoreInfo,
  resolveLook,
  unitOf,
} from '../utils/uc-module-kit';

/** lawn_mower supported_features bits. */
const FEATURE_START = 1;
const FEATURE_PAUSE = 2;
const FEATURE_DOCK = 4;

/** Battery, error and next-start sensors on the same mower device. */
export function autofillMowerLinks(
  hass: HomeAssistant | undefined,
  mowerId: string
): Partial<LawnMowerModule> {
  if (!hass || !mowerId) return {};
  const out: Partial<LawnMowerModule> = {};
  const battery = findSibling(hass, mowerId, ['sensor'], ['battery'], ['battery']);
  if (battery) out.battery_entity = battery;
  const error = findSibling(hass, mowerId, ['sensor'], ['error', 'fault', 'problem']);
  if (error) out.error_entity = error;
  const next = findSibling(hass, mowerId, ['sensor'], ['next_start', 'next_schedule', 'next_mow', 'next_run']);
  if (next) out.next_start_entity = next;
  const blade = findSibling(hass, mowerId, ['sensor'], ['blade', 'cutting_blade']);
  const area = findSibling(hass, mowerId, ['sensor', 'select'], ['work_area', 'zone', 'area']);
  const stats: LawnMowerStat[] = [];
  if (blade) stats.push({ id: kitId('stat'), entity: blade, icon: 'mdi:saw-blade' });
  if (area) stats.push({ id: kitId('stat'), entity: area, icon: 'mdi:texture-box' });
  if (stats.length) out.stats = stats;
  return out;
}

export function mowerStateKey(state: string | null): 'mowing' | 'docked' | 'paused' | 'returning' | 'error' | 'unknown' {
  switch ((state || '').toLowerCase()) {
    case 'mowing':
      return 'mowing';
    case 'docked':
    case 'charging':
      return 'docked';
    case 'paused':
      return 'paused';
    case 'returning':
      return 'returning';
    case 'error':
      return 'error';
    default:
      return 'unknown';
  }
}

export class UltraLawnMowerModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'lawn_mower',
    title: 'Lawn Mower',
    description: 'Robot lawn mower control with live status, battery, start / pause / dock and blade stats',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:robot-mower',
    category: 'interactive',
    tags: ['pro', 'premium', 'lawn mower', 'mower', 'robot', 'garden', 'husqvarna', 'automower', 'worx', 'interactive'],
  };

  constructor() {
    super();
    this.kitControlSelectors = ['.uc-kit-ctl', '.uc-mow-ctl'];
  }

  createDefault(id?: string, hass?: HomeAssistant): LawnMowerModule {
    const entity = hass ? Object.keys(hass.states || {}).find(e => e.startsWith('lawn_mower.')) || '' : '';
    return {
      id: id || this.generateId('lawn_mower'),
      type: 'lawn_mower',
      entity,
      ...(entity ? autofillMowerLinks(hass, entity) : {}),
      name: '',
      layout: 'standard',
      show_name: true,
      show_status: true,
      show_battery: true,
      show_controls: true,
      show_stats: true,
      enable_animations: true,
      tap_action: { action: 'nothing' },
      hold_action: { action: 'nothing' },
      double_tap_action: { action: 'nothing' },
      display_mode: 'always',
      display_conditions: [],
    };
  }

  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    _config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const m = module as LawnMowerModule;
    const lang = hass?.locale?.language || 'en';
    if (!hasProAccess(hass)) {
      return renderProLockUI(
        lang,
        localize(
          'editor.lawn_mower.pro_description',
          lang,
          'Lawn Mower is a Pro feature: an animated robot mower card with live status, battery, start / pause / dock and blade stats.'
        )
      );
    }
    const set = (updates: Partial<LawnMowerModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const stats = m.stats || [];
    const toggles: Array<[keyof LawnMowerModule, string]> = [
      ['show_name', localize('editor.lawn_mower.show_name', lang, 'Show name')],
      ['show_status', localize('editor.lawn_mower.show_status', lang, 'Show status')],
      ['show_battery', localize('editor.lawn_mower.show_battery', lang, 'Show battery')],
      ['show_controls', localize('editor.lawn_mower.show_controls', lang, 'Show start, pause and dock')],
      ['show_stats', localize('editor.lawn_mower.show_stats', lang, 'Show stats')],
      ['enable_animations', localize('editor.lawn_mower.animations', lang, 'Animate while mowing')],
    ];

    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSettingsSection(
          localize('editor.lawn_mower.mower_section', lang, 'Mower'),
          localize(
            'editor.lawn_mower.mower_section_desc',
            lang,
            'Pick your mower. Battery and other sensors on the same device are found for you.'
          ),
          [
            {
              title: localize('editor.lawn_mower.entity', lang, 'Lawn mower'),
              description: '',
              hass,
              data: { entity: m.entity || '' },
              schema: [{ name: 'entity', selector: { entity: { domain: 'lawn_mower' } } }],
              onChange: (e: CustomEvent) => {
                const entity = e.detail.value?.entity ?? '';
                set({ entity, ...autofillMowerLinks(hass, entity) });
              },
            },
            {
              title: localize('editor.lawn_mower.name', lang, 'Name'),
              description: localize('editor.lawn_mower.name_desc', lang, 'Leave blank to use the mower name.'),
              hass,
              data: { name: m.name || '' },
              schema: [this.textField('name')],
              onChange: (e: CustomEvent) => set({ name: e.detail.value?.name ?? '' }),
            },
            {
              title: localize('editor.lawn_mower.battery', lang, 'Battery'),
              description: '',
              hass,
              data: { battery_entity: m.battery_entity || '' },
              schema: [{ name: 'battery_entity', selector: { entity: { domain: 'sensor' } } }],
              onChange: (e: CustomEvent) => set({ battery_entity: e.detail.value?.battery_entity ?? '' }),
            },
            {
              title: localize('editor.lawn_mower.error', lang, 'Error sensor'),
              description: '',
              hass,
              data: { error_entity: m.error_entity || '' },
              schema: [{ name: 'error_entity', selector: { entity: { domain: 'sensor' } } }],
              onChange: (e: CustomEvent) => set({ error_entity: e.detail.value?.error_entity ?? '' }),
            },
            {
              title: localize('editor.lawn_mower.next_start', lang, 'Next start'),
              description: '',
              hass,
              data: { next_start_entity: m.next_start_entity || '' },
              schema: [{ name: 'next_start_entity', selector: { entity: { domain: 'sensor' } } }],
              onChange: (e: CustomEvent) => set({ next_start_entity: e.detail.value?.next_start_entity ?? '' }),
            },
          ]
        )}
        ${this.renderSegmentedField(
          localize('editor.lawn_mower.layout', lang, 'Layout'),
          '',
          m.layout || 'standard',
          [
            { value: 'standard', label: localize('editor.lawn_mower.layout_standard', lang, 'Standard') },
            { value: 'compact', label: localize('editor.lawn_mower.layout_compact', lang, 'Compact') },
          ],
          (v: string) => set({ layout: v as LawnMowerModule['layout'] })
        )}
        ${this.renderSettingsSection(
          localize('editor.lawn_mower.display_section', lang, 'Display'),
          '',
          toggles.map(([key, title]) => ({
            title,
            description: '',
            hass,
            data: { [key]: m[key] !== false },
            schema: [this.booleanField(key as string)],
            onChange: (e: CustomEvent) => set({ [key]: e.detail.value?.[key] } as Partial<LawnMowerModule>),
          }))
        )}
        ${this.renderChipListField(
          localize('editor.lawn_mower.stats', lang, 'Stats'),
          localize('editor.lawn_mower.stats_desc', lang, 'Extra sensors shown as chips, like blade time or work area.'),
          hass,
          stats.map(s => s.entity),
          (next: string[]) =>
            set({
              stats: next.map(entity => stats.find(s => s.entity === entity) || { id: kitId('stat'), entity }),
            }),
          { mode: 'entity', entityDomains: ['sensor', 'select', 'binary_sensor', 'number'] }
        )}
        ${this.renderLookSection(
          m,
          hass,
          updateModule,
          lang,
          html`
            ${this.kitColor(m, 'status_color_mowing', localize('editor.lawn_mower.color_mowing', lang, 'Mowing'), '', '#4CAF50', hass, updateModule)}
            ${this.kitColor(m, 'status_color_returning', localize('editor.lawn_mower.color_returning', lang, 'Returning'), '', '#2196F3', hass, updateModule)}
            ${this.kitColor(m, 'status_color_docked', localize('editor.lawn_mower.color_docked', lang, 'Docked'), '', '#9E9E9E', hass, updateModule)}
            ${this.kitColor(m, 'status_color_paused', localize('editor.lawn_mower.color_paused', lang, 'Paused'), '', '#FF9800', hass, updateModule)}
            ${this.kitColor(m, 'status_color_error', localize('editor.lawn_mower.color_error', lang, 'Error'), '', '#F44336', hass, updateModule)}
          `
        )}
      </div>
    `;
  }

  private _statusColor(key: ReturnType<typeof mowerStateKey>, m: LawnMowerModule): string {
    switch (key) {
      case 'mowing':
        return m.status_color_mowing || '#4CAF50';
      case 'returning':
        return m.status_color_returning || '#2196F3';
      case 'docked':
        return m.status_color_docked || '#9E9E9E';
      case 'paused':
        return m.status_color_paused || '#FF9800';
      case 'error':
        return m.status_color_error || '#F44336';
      default:
        return 'var(--secondary-text-color)';
    }
  }

  private _statusLabel(key: ReturnType<typeof mowerStateKey>, lang: string, raw: string | null): string {
    switch (key) {
      case 'mowing':
        return localize('editor.lawn_mower.state_mowing', lang, 'Mowing');
      case 'docked':
        return localize('editor.lawn_mower.state_docked', lang, 'Docked');
      case 'paused':
        return localize('editor.lawn_mower.state_paused', lang, 'Paused');
      case 'returning':
        return localize('editor.lawn_mower.state_returning', lang, 'Returning');
      case 'error':
        return localize('editor.lawn_mower.state_error', lang, 'Error');
      default:
        return raw ? raw.replace(/_/g, ' ') : localize('editor.lawn_mower.state_unavailable', lang, 'Unavailable');
    }
  }

  private _mowerArt(color: string, active: boolean, animate: boolean): TemplateResult {
    return html`<svg class="uc-mow-art ${active && animate ? 'active' : ''}" viewBox="0 0 220 96" aria-hidden="true">
      <defs>
        <pattern id="uc-mow-stripes" width="28" height="96" patternUnits="userSpaceOnUse">
          <rect width="14" height="96" fill="rgba(76,175,80,0.20)"></rect>
          <rect x="14" width="14" height="96" fill="rgba(76,175,80,0.10)"></rect>
        </pattern>
      </defs>
      <rect class="uc-mow-grass" x="0" y="58" width="440" height="38" fill="url(#uc-mow-stripes)"></rect>
      ${svg`<g class="uc-mow-body">
        <rect x="70" y="24" width="84" height="40" rx="18" fill="${color}"></rect>
        <rect x="88" y="16" width="44" height="16" rx="8" fill="${color}" opacity="0.75"></rect>
        <rect x="96" y="34" width="30" height="8" rx="4" fill="rgba(255,255,255,0.55)"></rect>
        <circle cx="86" cy="66" r="11" fill="#37474F"></circle>
        <circle cx="86" cy="66" r="4" fill="#90A4AE"></circle>
        <circle cx="140" cy="68" r="8" fill="#37474F"></circle>
        <circle cx="140" cy="68" r="3" fill="#90A4AE"></circle>
      </g>`}
    </svg>`;
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    _previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as LawnMowerModule;
    const lang = hass?.locale?.language || 'en';
    const entityId = this.resolveEntity(m.entity, config) || m.entity;
    if (!entityId || !hass?.states?.[entityId]) {
      return this.renderGradientErrorState(
        localize('editor.lawn_mower.config_needed', lang, 'Pick your mower'),
        localize('editor.lawn_mower.config_needed_desc', lang, 'Choose a lawn mower in the General tab'),
        'mdi:robot-mower'
      );
    }

    const look = resolveLook(m);
    const raw = liveState(hass, entityId);
    const key = mowerStateKey(raw);
    const color = this._statusColor(key, m);
    const name = m.name?.trim() || friendlyName(hass, entityId);
    const features = Number(hass.states[entityId]?.attributes?.supported_features ?? 7);
    const level = numericState(hass, m.battery_entity);
    const charging = key === 'docked' && level !== null && level < 100;
    const errorText = key === 'error' ? liveState(hass, m.error_entity) : null;
    const nextStart = liveState(hass, m.next_start_entity);
    const compact = m.layout === 'compact';

    const statusChip =
      m.show_status !== false
        ? html`<span class="uc-mow-status" style="color:${color};background:color-mix(in srgb, ${color} 16%, transparent);">
            <span class="uc-mow-dot" style="background:${color};"></span>${this._statusLabel(key, lang, raw)}
          </span>`
        : nothing;

    const battery =
      m.show_battery !== false && level !== null
        ? html`<span class="uc-kit-chip" style="color:${batteryColor(level, m)};border-color:transparent;">
            <ha-icon icon=${batteryIcon(level, charging)}></ha-icon>${Math.round(level)}%
          </span>`
        : nothing;

    const call = (service: string) => (ev: Event) => {
      ev.stopPropagation();
      haptic(ev.currentTarget);
      hass.callService('lawn_mower', service, { entity_id: entityId });
    };
    const controls =
      m.show_controls === false
        ? nothing
        : html`<div class="uc-kit-row" style="margin-top:12px;${compact ? '' : 'justify-content:center;'}">
            ${features & FEATURE_START
              ? html`<button class="uc-kit-btn uc-mow-ctl ${key === 'mowing' ? 'primary' : ''}" @click=${call('start_mowing')} ?disabled=${key === 'mowing'}>
                  <ha-icon icon="mdi:play"></ha-icon>${compact ? nothing : localize('editor.lawn_mower.start', lang, 'Mow')}
                </button>`
              : nothing}
            ${features & FEATURE_PAUSE
              ? html`<button class="uc-kit-btn uc-mow-ctl" @click=${call('pause')} ?disabled=${key !== 'mowing' && key !== 'returning'}>
                  <ha-icon icon="mdi:pause"></ha-icon>${compact ? nothing : localize('editor.lawn_mower.pause', lang, 'Pause')}
                </button>`
              : nothing}
            ${features & FEATURE_DOCK
              ? html`<button class="uc-kit-btn uc-mow-ctl" @click=${call('dock')} ?disabled=${key === 'docked' || key === 'returning'}>
                  <ha-icon icon="mdi:home-import-outline"></ha-icon>${compact ? nothing : localize('editor.lawn_mower.dock', lang, 'Dock')}
                </button>`
              : nothing}
          </div>`;

    const stats =
      m.show_stats === false
        ? nothing
        : html`<div class="uc-kit-row" style="margin-top:10px;${compact ? '' : 'justify-content:center;'}">
            ${nextStart
              ? html`<span class="uc-kit-chip"><ha-icon icon="mdi:calendar-clock"></ha-icon>${this._formatNext(nextStart, lang)}</span>`
              : nothing}
            ${(m.stats || [])
              .filter(s => s.entity && hass.states[s.entity])
              .map(s => {
                const n = numericState(hass, s.entity);
                const value = n === null ? liveState(hass, s.entity) || '—' : `${Math.round(n * 10) / 10} ${unitOf(hass, s.entity)}`.trim();
                const label = s.label || friendlyName(hass, s.entity).replace(name, '').trim();
                return html`<button
                  class="uc-kit-chip uc-mow-ctl"
                  title=${label}
                  @click=${(ev: Event) => {
                    ev.stopPropagation();
                    openMoreInfo(ev.currentTarget, s.entity);
                  }}
                >
                  <ha-icon icon=${s.icon || 'mdi:information-outline'}></ha-icon>${label ? `${label}: ` : ''}${value}
                </button>`;
              })}
          </div>`;

    const content = compact
      ? html`
          <div class="uc-kit-head">
            <ha-icon icon="mdi:robot-mower" style="color:${color};${key === 'mowing' && m.enable_animations !== false ? 'animation:uc-kit-pulse 2s ease-in-out infinite;' : ''}"></ha-icon>
            <div class="uc-kit-grow">
              ${m.show_name !== false ? html`<div class="uc-kit-title">${name}</div>` : nothing}
              <div class="uc-kit-row" style="gap:6px;margin-top:2px;">${statusChip}${battery}</div>
            </div>
            ${controls}
          </div>
          ${errorText ? html`<div class="uc-mow-error">${errorText}</div>` : nothing}
        `
      : html`
          <div class="uc-kit-head">
            <div class="uc-kit-grow">
              ${m.show_name !== false ? html`<div class="uc-kit-title" style="font-size:17px;">${name}</div>` : nothing}
            </div>
            ${battery}
          </div>
          ${this._mowerArt(color, key === 'mowing' || key === 'returning', m.enable_animations !== false)}
          <div style="display:flex;justify-content:center;">${statusChip}</div>
          ${errorText ? html`<div class="uc-mow-error">${errorText}</div>` : nothing}
          ${controls}${stats}
        `;

    return this.renderKitPane(module, hass, config, html`<div style="--uc-kit-accent:${look.accent};">${content}</div>`, {
      className: 'uc-lawn-mower',
      entity: entityId,
      padding: compact ? '12px 14px' : '16px',
    });
  }

  private _formatNext(raw: string, lang: string): string {
    const t = Date.parse(raw);
    if (!Number.isFinite(t)) return raw;
    const d = new Date(t);
    try {
      return d.toLocaleString(lang, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    } catch {
      return d.toLocaleString();
    }
  }

  override getRuntimeEntityIds(module: CardModule): string[] {
    const m = module as LawnMowerModule;
    return [m.entity, m.battery_entity, m.error_entity, m.next_start_entity, ...(m.stats || []).map(s => s.entity)].filter(
      (id): id is string => !!id
    );
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-mow-art { display:block; width:100%; max-width:320px; height:auto; margin: 4px auto 8px; overflow:hidden; }
      .uc-mow-art.active .uc-mow-grass { animation: uc-mow-grass 1.4s linear infinite; }
      .uc-mow-art.active .uc-mow-body { animation: uc-mow-bob .5s ease-in-out infinite alternate; transform-origin: center; }
      @keyframes uc-mow-grass { from { transform: translateX(0); } to { transform: translateX(-28px); } }
      @keyframes uc-mow-bob { from { transform: translateY(0); } to { transform: translateY(-1.5px); } }
      .uc-mow-status { display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:14px; font-size:12px; font-weight:700; }
      .uc-mow-dot { width:7px; height:7px; border-radius:50%; }
      .uc-mow-error { margin-top:8px; padding:8px 10px; border-radius:8px; font-size:12px; color:#F44336; background: rgba(244,67,54,.1); text-align:center; }
    `;
  }
}
