import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { CardModule, UltraCardConfig, VehicleModule } from '../types';
import { localize } from '../localize/localize';
import { getImageUrl } from '../utils/image-upload';
import { UcKitModule } from './shared/uc-kit-module';
import {
  batteryColor,
  batteryIcon,
  findSibling,
  friendlyName,
  haptic,
  liveState,
  numericState,
  openMoreInfo,
  resolveLook,
  unitOf,
} from '../utils/uc-module-kit';

type VehicleLinkKey =
  | 'range_entity'
  | 'charging_entity'
  | 'charger_power_entity'
  | 'charge_limit_entity'
  | 'charge_switch_entity'
  | 'lock_entity'
  | 'climate_entity'
  | 'location_entity'
  | 'odometer_entity'
  | 'doors_entity'
  | 'time_to_full_entity';

/** Where each linked entity is usually found on the same car device. */
const LINK_RULES: Array<{
  key: VehicleLinkKey;
  domains: string[];
  keywords: string[];
  deviceClasses?: string[];
}> = [
  { key: 'range_entity', domains: ['sensor'], keywords: ['range', 'autonomy', 'remaining_distance'] },
  {
    key: 'charging_entity',
    domains: ['binary_sensor', 'sensor'],
    keywords: ['charging_state', 'charging', 'charge_state', 'charger', 'plugged'],
    deviceClasses: ['battery_charging'],
  },
  {
    key: 'charger_power_entity',
    domains: ['sensor'],
    keywords: ['charger_power', 'charging_power', 'charge_power', 'charge_rate'],
  },
  {
    key: 'charge_limit_entity',
    domains: ['number'],
    keywords: ['charge_limit', 'charge_target', 'target_soc', 'soc_limit', 'max_charge', 'charging_limit'],
  },
  { key: 'charge_switch_entity', domains: ['switch', 'button'], keywords: ['charge', 'charger', 'charging'] },
  { key: 'lock_entity', domains: ['lock'], keywords: ['door', 'lock', ''] },
  { key: 'climate_entity', domains: ['climate'], keywords: ['climate', 'hvac', ''] },
  { key: 'location_entity', domains: ['device_tracker'], keywords: ['location', 'position', ''] },
  { key: 'odometer_entity', domains: ['sensor'], keywords: ['odometer', 'mileage', 'total_distance'] },
  {
    key: 'doors_entity',
    domains: ['binary_sensor'],
    keywords: ['doors', 'door'],
    deviceClasses: ['door'],
  },
  {
    key: 'time_to_full_entity',
    domains: ['sensor'],
    keywords: ['time_to_full', 'time_to_charge', 'charge_time', 'charging_time', 'remaining_charge'],
  },
];

/** Fills empty link fields from entities on the same device as the battery sensor. */
export function autofillVehicleLinks(
  hass: HomeAssistant | undefined,
  m: Partial<VehicleModule>,
  overwrite = false
): Partial<VehicleModule> {
  const anchor = m.battery_entity || '';
  if (!hass || !anchor) return {};
  const out: Partial<VehicleModule> = {};
  for (const rule of LINK_RULES) {
    if (!overwrite && m[rule.key]) continue;
    const hit = findSibling(hass, anchor, rule.domains, rule.keywords, rule.deviceClasses || []);
    if (hit) out[rule.key] = hit;
  }
  return out;
}

/** True when a charging indicator reads as "charging right now". */
export function isVehicleCharging(state: string | null): boolean {
  if (!state) return false;
  const s = state.toLowerCase();
  return s === 'on' || s === 'charging' || s === 'true' || s === 'starting';
}

export class UltraVehicleModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'vehicle',
    title: 'Vehicle',
    description: 'Car or EV status: battery or fuel, range, charging with a charge limit, lock, climate and location',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:car-electric',
    category: 'interactive',
    tags: ['vehicle', 'car', 'ev', 'tesla', 'charging', 'battery', 'range', 'fuel', 'interactive'],
  };

  /** Optimistic charge limit while HA confirms the new value. */
  private _pendingLimit = new Map<string, { value: number; ts: number }>();

  constructor() {
    super();
    this.kitControlSelectors = ['.uc-kit-ctl', '.uc-veh-ctl'];
  }

  createDefault(id?: string, _hass?: HomeAssistant): VehicleModule {
    return {
      id: id || this.generateId('vehicle'),
      type: 'vehicle',
      name: '',
      icon: '',
      image: '',
      battery_entity: '',
      layout: 'standard',
      show_image: true,
      show_range: true,
      show_charge_limit: true,
      show_controls: true,
      show_details: true,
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
    const m = module as VehicleModule;
    const lang = hass?.locale?.language || 'en';
    const set = (updates: Partial<VehicleModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const entityRow = (key: keyof VehicleModule, title: string, desc: string, domain: string[]) => ({
      title,
      description: desc,
      hass,
      data: { [key]: (m[key] as string) || '' },
      schema: [{ name: key, selector: { entity: { domain } } }],
      onChange: (e: CustomEvent) => set({ [key]: e.detail.value?.[key] ?? '' } as Partial<VehicleModule>),
    });
    const filled = autofillVehicleLinks(hass, m, false);
    const canFill = Object.keys(filled).length > 0;

    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSettingsSection(
          localize('editor.vehicle.car_section', lang, 'Car'),
          localize(
            'editor.vehicle.car_section_desc',
            lang,
            'Pick the battery (or fuel) level sensor. Range, charging, lock and the rest fill in from the same car.'
          ),
          [
            {
              title: localize('editor.vehicle.battery_entity', lang, 'Battery or fuel level'),
              description: localize(
                'editor.vehicle.battery_entity_desc',
                lang,
                'A sensor in percent, e.g. sensor.model_y_battery.'
              ),
              hass,
              data: { battery_entity: m.battery_entity || '' },
              schema: [{ name: 'battery_entity', selector: { entity: { domain: ['sensor', 'number'] } } }],
              onChange: (e: CustomEvent) => {
                const battery_entity = e.detail.value?.battery_entity ?? '';
                set({ battery_entity, ...autofillVehicleLinks(hass, { ...m, battery_entity }, false) });
              },
            },
            {
              title: localize('editor.vehicle.name', lang, 'Name'),
              description: localize('editor.vehicle.name_desc', lang, 'Leave blank to use the car name.'),
              hass,
              data: { name: m.name || '' },
              schema: [this.textField('name')],
              onChange: (e: CustomEvent) => set({ name: e.detail.value?.name ?? '' }),
            },
          ],
          canFill
            ? html`<button
                class="uc-kit-btn"
                style="margin-top:4px;"
                @click=${() => set(filled)}
              >
                <ha-icon icon="mdi:auto-fix"></ha-icon>
                ${localize('editor.vehicle.autofill', lang, 'Fill in from the same car')}
              </button>`
            : ''
        )}
        ${this.renderIconField(
          localize('editor.vehicle.icon', lang, 'Icon'),
          localize('editor.vehicle.icon_desc', lang, 'Shown when there is no picture.'),
          hass,
          m.icon || '',
          (value: string) => set({ icon: value })
        )}
        ${this.renderFileField(
          localize('editor.vehicle.image', lang, 'Car picture'),
          localize('editor.vehicle.image_desc', lang, 'Optional photo or render of your car (transparent PNG looks best).'),
          hass,
          m.image || '',
          (path: string) => set({ image: path })
        )}
        ${this.renderSettingsSection(
          localize('editor.vehicle.links_section', lang, 'Linked entities'),
          localize('editor.vehicle.links_section_desc', lang, 'All optional. Anything left empty is simply not shown.'),
          [
            entityRow('range_entity', localize('editor.vehicle.range', lang, 'Range'), '', ['sensor']),
            entityRow(
              'charging_entity',
              localize('editor.vehicle.charging', lang, 'Charging state'),
              localize('editor.vehicle.charging_desc', lang, 'On, or a state like "charging".'),
              ['binary_sensor', 'sensor', 'switch']
            ),
            entityRow('charger_power_entity', localize('editor.vehicle.charger_power', lang, 'Charging power'), '', ['sensor']),
            entityRow(
              'charge_limit_entity',
              localize('editor.vehicle.charge_limit', lang, 'Charge limit'),
              localize('editor.vehicle.charge_limit_desc', lang, 'A number entity; drag the marker on the bar to change it.'),
              ['number', 'input_number']
            ),
            entityRow(
              'charge_switch_entity',
              localize('editor.vehicle.charge_switch', lang, 'Start / stop charging'),
              '',
              ['switch', 'button', 'input_boolean']
            ),
            entityRow('time_to_full_entity', localize('editor.vehicle.time_to_full', lang, 'Time to full'), '', ['sensor']),
            entityRow('lock_entity', localize('editor.vehicle.lock', lang, 'Lock'), '', ['lock']),
            entityRow('climate_entity', localize('editor.vehicle.climate', lang, 'Climate'), '', ['climate', 'switch']),
            entityRow('location_entity', localize('editor.vehicle.location', lang, 'Location'), '', ['device_tracker', 'sensor']),
            entityRow('odometer_entity', localize('editor.vehicle.odometer', lang, 'Odometer'), '', ['sensor']),
            entityRow('doors_entity', localize('editor.vehicle.doors', lang, 'Doors'), '', ['binary_sensor', 'sensor']),
          ]
        )}
        ${this.renderSegmentedField(
          localize('editor.vehicle.layout', lang, 'Layout'),
          '',
          m.layout || 'standard',
          [
            { value: 'standard', label: localize('editor.vehicle.layout_standard', lang, 'Standard') },
            { value: 'compact', label: localize('editor.vehicle.layout_compact', lang, 'Compact') },
          ],
          (v: string) => set({ layout: v as VehicleModule['layout'] })
        )}
        ${this.renderSettingsSection(
          localize('editor.vehicle.display_section', lang, 'Display'),
          '',
          [
            ['show_image', localize('editor.vehicle.show_image', lang, 'Show picture')],
            ['show_range', localize('editor.vehicle.show_range', lang, 'Show range')],
            ['show_charge_limit', localize('editor.vehicle.show_charge_limit', lang, 'Show charge limit')],
            ['show_controls', localize('editor.vehicle.show_controls', lang, 'Show lock, climate and charge buttons')],
            ['show_details', localize('editor.vehicle.show_details', lang, 'Show odometer, power and doors')],
          ].map(([key, title]) => ({
            title: title as string,
            description: '',
            hass,
            data: { [key as string]: (m as unknown as Record<string, unknown>)[key as string] !== false },
            schema: [this.booleanField(key as string)],
            onChange: (e: CustomEvent) => set({ [key as string]: e.detail.value?.[key as string] } as Partial<VehicleModule>),
          }))
        )}
        ${this.renderLookSection(
          m,
          hass,
          updateModule,
          lang,
          html`
            ${this.kitColor(m, 'charging_color', localize('editor.vehicle.charging_color', lang, 'Charging color'), '', '#2196F3', hass, updateModule)}
            ${this.kitColor(m, 'battery_color_high', localize('editor.vehicle.battery_high', lang, 'Battery high'), '', '#4CAF50', hass, updateModule)}
            ${this.kitColor(m, 'battery_color_medium', localize('editor.vehicle.battery_medium', lang, 'Battery medium'), '', '#FF9800', hass, updateModule)}
            ${this.kitColor(m, 'battery_color_low', localize('editor.vehicle.battery_low', lang, 'Battery low'), '', '#F44336', hass, updateModule)}
          `
        )}
      </div>
    `;
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    _previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as VehicleModule;
    const lang = hass?.locale?.language || 'en';
    const batteryId = this.resolveEntity(m.battery_entity, config) || m.battery_entity || '';

    if (!batteryId || !hass?.states?.[batteryId]) {
      return this.renderGradientErrorState(
        localize('editor.vehicle.config_needed', lang, 'Pick your car'),
        localize('editor.vehicle.config_needed_desc', lang, 'Choose its battery or fuel level sensor in the General tab'),
        'mdi:car-electric'
      );
    }

    const look = resolveLook(m);
    const level = numericState(hass, batteryId);
    const charging = isVehicleCharging(liveState(hass, m.charging_entity));
    const chargingColor = m.charging_color || '#2196F3';
    const levelColor = charging ? chargingColor : batteryColor(level, m);
    const name = m.name?.trim() || this._carName(hass, batteryId);
    const compact = m.layout === 'compact';

    const range = m.show_range !== false ? numericState(hass, m.range_entity) : null;
    const rangeUnit = unitOf(hass, m.range_entity) || 'km';
    const limitId = m.show_charge_limit !== false ? m.charge_limit_entity : undefined;
    const limitAttrs = limitId ? hass.states[limitId]?.attributes || {} : {};
    let limit = limitId ? numericState(hass, limitId) : null;
    const pending = limitId ? this._pendingLimit.get(limitId) : undefined;
    if (pending && Date.now() - pending.ts < 6000 && pending.value !== limit) limit = pending.value;
    else if (limitId) this._pendingLimit.delete(limitId);

    const location = this._locationLabel(hass, m.location_entity, lang);
    const statusLine = [
      charging
        ? localize('editor.vehicle.status_charging', lang, 'Charging')
        : liveState(hass, m.charging_entity) === 'off' && m.charging_entity
          ? localize('editor.vehicle.status_not_charging', lang, 'Not charging')
          : '',
      location,
    ]
      .filter(Boolean)
      .join(' · ');

    const pictureOrIcon =
      m.show_image !== false && m.image
        ? html`<img class="uc-veh-img" src=${getImageUrl(hass, m.image)} alt="" loading="lazy" />`
        : html`<ha-icon
            icon=${m.icon || (charging ? 'mdi:car-electric' : 'mdi:car')}
            style="color:${charging ? chargingColor : look.accent};--mdc-icon-size:${compact ? 26 : 30}px;"
          ></ha-icon>`;

    const bar = html`
      <div class="uc-veh-bar ${charging ? 'charging' : ''}" style="--uc-veh-fill:${levelColor};">
        <div class="uc-veh-fill" style="width:${Math.max(0, Math.min(100, level ?? 0))}%;"></div>
        ${limit !== null
          ? html`<div class="uc-veh-limit" style="left:${Math.max(0, Math.min(100, limit))}%;" title="${localize('editor.vehicle.charge_limit', lang, 'Charge limit')} ${Math.round(limit)}%"></div>`
          : nothing}
      </div>
    `;

    const pct = html`<span class="uc-veh-pct">${level === null ? '—' : Math.round(level)}<small>%</small></span>`;

    const content = compact
      ? html`
          <div class="uc-kit-head">
            ${pictureOrIcon}
            <div class="uc-kit-grow">
              <div class="uc-kit-title">${name}</div>
              <div style="margin-top:6px;">${bar}</div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              ${pct}
              ${range !== null ? html`<div class="uc-kit-sub">${Math.round(range)} ${rangeUnit}</div>` : nothing}
            </div>
          </div>
        `
      : html`
          <div class="uc-kit-head">
            <div class="uc-kit-grow">
              <div class="uc-kit-title" style="font-size:17px;">${name}</div>
              ${statusLine
                ? html`<div class="uc-kit-sub" style="color:${charging ? chargingColor : look.secondary};">
                    ${charging ? html`<ha-icon icon="mdi:lightning-bolt" class="uc-veh-bolt" style="--mdc-icon-size:14px;vertical-align:-2px;"></ha-icon>` : nothing}
                    ${statusLine}
                  </div>`
                : nothing}
            </div>
            ${m.show_image !== false && m.image ? nothing : pictureOrIcon}
          </div>
          ${m.show_image !== false && m.image ? html`<div class="uc-veh-hero">${pictureOrIcon}</div>` : nothing}
          <div class="uc-veh-main">
            <div>
              ${pct}
              ${range !== null
                ? html`<span class="uc-veh-range">${Math.round(range)} ${rangeUnit}</span>`
                : nothing}
            </div>
            <ha-icon icon=${batteryIcon(level, charging)} style="color:${levelColor};--mdc-icon-size:22px;"></ha-icon>
          </div>
          ${bar}
          ${limitId && limit !== null
            ? html`<div class="uc-veh-ctl uc-veh-limit-row">
                <span class="uc-kit-muted">${localize('editor.vehicle.charge_limit', lang, 'Charge limit')}</span>
                <input
                  type="range"
                  class="uc-veh-slider"
                  aria-label=${localize('editor.vehicle.charge_limit', lang, 'Charge limit')}
                  min=${String(limitAttrs.min ?? 50)}
                  max=${String(limitAttrs.max ?? 100)}
                  step=${String(limitAttrs.step ?? 1)}
                  .value=${String(Math.round(limit))}
                  @click=${(ev: Event) => ev.stopPropagation()}
                  @change=${(ev: Event) => {
                    ev.stopPropagation();
                    const value = Number((ev.target as HTMLInputElement).value);
                    this._pendingLimit.set(limitId, { value, ts: Date.now() });
                    const domain = limitId.split('.')[0] || 'number';
                    hass.callService(domain, 'set_value', { entity_id: limitId, value });
                    this.triggerPreviewUpdate();
                  }}
                />
                <strong>${Math.round(limit)}%</strong>
              </div>`
            : nothing}
          ${m.show_controls !== false ? this._renderControls(m, hass, lang, charging, look.accent) : nothing}
          ${m.show_details !== false ? this._renderDetails(m, hass, lang) : nothing}
        `;

    return this.renderKitPane(module, hass, config, content, {
      className: 'uc-vehicle',
      entity: batteryId,
      padding: compact ? '12px 14px' : '16px',
    });
  }

  private _carName(hass: HomeAssistant, batteryId: string): string {
    const full = friendlyName(hass, batteryId);
    return full.replace(/\s*(battery( level)?|state of charge|soc|fuel( level)?)$/i, '').trim() || full;
  }

  private _locationLabel(hass: HomeAssistant, entityId: string | undefined, lang: string): string {
    const state = liveState(hass, entityId);
    if (!state) return '';
    if (state === 'home') return localize('editor.vehicle.at_home', lang, 'Home');
    if (state === 'not_home') return localize('editor.vehicle.away', lang, 'Away');
    return state.replace(/_/g, ' ');
  }

  private _renderControls(
    m: VehicleModule,
    hass: HomeAssistant,
    lang: string,
    charging: boolean,
    accent: string
  ): TemplateResult | typeof nothing {
    const buttons: TemplateResult[] = [];
    const lockState = liveState(hass, m.lock_entity);
    if (m.lock_entity && lockState) {
      const locked = lockState === 'locked';
      buttons.push(html`<button
        class="uc-kit-btn uc-veh-ctl ${locked ? '' : 'primary'}"
        @click=${(ev: Event) => {
          ev.stopPropagation();
          haptic(ev.currentTarget);
          hass.callService('lock', locked ? 'unlock' : 'lock', { entity_id: m.lock_entity });
        }}
      >
        <ha-icon icon=${locked ? 'mdi:lock' : 'mdi:lock-open-variant'}></ha-icon>
        ${locked ? localize('editor.vehicle.locked', lang, 'Locked') : localize('editor.vehicle.unlocked', lang, 'Unlocked')}
      </button>`);
    }
    const climateState = liveState(hass, m.climate_entity);
    if (m.climate_entity && climateState) {
      const on = climateState !== 'off';
      const domain = m.climate_entity.split('.')[0] || 'climate';
      buttons.push(html`<button
        class="uc-kit-btn uc-veh-ctl ${on ? 'primary' : ''}"
        @click=${(ev: Event) => {
          ev.stopPropagation();
          haptic(ev.currentTarget);
          hass.callService(domain, on ? 'turn_off' : 'turn_on', { entity_id: m.climate_entity });
        }}
      >
        <ha-icon icon="mdi:fan"></ha-icon>
        ${localize('editor.vehicle.climate', lang, 'Climate')}
      </button>`);
    }
    if (m.charge_switch_entity && hass.states[m.charge_switch_entity]) {
      const id = m.charge_switch_entity;
      const domain = id.split('.')[0] || 'switch';
      const on = domain === 'button' ? charging : liveState(hass, id) === 'on';
      buttons.push(html`<button
        class="uc-kit-btn uc-veh-ctl ${on ? 'primary' : ''}"
        style=${on ? `background:${m.charging_color || '#2196F3'};border-color:${m.charging_color || '#2196F3'};` : ''}
        @click=${(ev: Event) => {
          ev.stopPropagation();
          haptic(ev.currentTarget);
          if (domain === 'button') hass.callService('button', 'press', { entity_id: id });
          else hass.callService(domain, on ? 'turn_off' : 'turn_on', { entity_id: id });
        }}
      >
        <ha-icon icon=${on ? 'mdi:ev-plug-type2' : 'mdi:ev-station'}></ha-icon>
        ${on ? localize('editor.vehicle.stop_charging', lang, 'Stop charging') : localize('editor.vehicle.start_charging', lang, 'Start charging')}
      </button>`);
    }
    if (!buttons.length) return nothing;
    return html`<div class="uc-kit-row" style="margin-top:14px;--uc-kit-accent:${accent};">${buttons}</div>`;
  }

  private _renderDetails(m: VehicleModule, hass: HomeAssistant, lang: string): TemplateResult | typeof nothing {
    const chips: TemplateResult[] = [];
    const chip = (icon: string, text: string, entityId: string) =>
      html`<button
        class="uc-kit-chip uc-veh-ctl"
        @click=${(ev: Event) => {
          ev.stopPropagation();
          openMoreInfo(ev.currentTarget, entityId);
        }}
      >
        <ha-icon icon=${icon}></ha-icon>${text}
      </button>`;
    const val = (id?: string) => {
      const n = numericState(hass, id);
      const u = unitOf(hass, id);
      return n === null ? liveState(hass, id) : `${Math.round(n * 10) / 10}${u ? ` ${u}` : ''}`;
    };
    if (m.charger_power_entity && val(m.charger_power_entity))
      chips.push(chip('mdi:flash', val(m.charger_power_entity) as string, m.charger_power_entity));
    if (m.time_to_full_entity && val(m.time_to_full_entity))
      chips.push(chip('mdi:timer-sand', val(m.time_to_full_entity) as string, m.time_to_full_entity));
    if (m.odometer_entity && numericState(hass, m.odometer_entity) !== null) {
      const n = numericState(hass, m.odometer_entity) as number;
      chips.push(chip('mdi:counter', `${Math.round(n).toLocaleString(lang)} ${unitOf(hass, m.odometer_entity)}`.trim(), m.odometer_entity));
    }
    const doors = liveState(hass, m.doors_entity);
    if (m.doors_entity && doors) {
      const open = doors === 'on' || doors === 'open';
      chips.push(
        chip(
          open ? 'mdi:car-door' : 'mdi:car-door-lock',
          open ? localize('editor.vehicle.doors_open', lang, 'Door open') : localize('editor.vehicle.doors_closed', lang, 'Doors closed'),
          m.doors_entity
        )
      );
    }
    if (!chips.length) return nothing;
    return html`<div class="uc-kit-row" style="margin-top:10px;">${chips}</div>`;
  }

  override getRuntimeEntityIds(module: CardModule): string[] {
    const m = module as VehicleModule;
    return [
      m.battery_entity,
      m.range_entity,
      m.charging_entity,
      m.charger_power_entity,
      m.charge_limit_entity,
      m.charge_switch_entity,
      m.lock_entity,
      m.climate_entity,
      m.location_entity,
      m.odometer_entity,
      m.doors_entity,
      m.time_to_full_entity,
    ].filter((id): id is string => !!id);
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-veh-img { width:100%; max-height:150px; object-fit:contain; display:block; }
      .uc-kit-head .uc-veh-img { width:56px; height:40px; max-height:40px; }
      .uc-veh-hero { margin:8px 0 4px; }
      .uc-veh-main { display:flex; align-items:flex-end; justify-content:space-between; margin:10px 0 8px; }
      .uc-veh-pct { font-size:34px; font-weight:700; line-height:1; color: var(--uc-kit-text); }
      .uc-veh-pct small { font-size:15px; font-weight:600; color: var(--uc-kit-secondary); margin-left:2px; }
      .uc-kit-head .uc-veh-pct { font-size:22px; }
      .uc-veh-range { margin-left:10px; font-size:15px; font-weight:600; color: var(--uc-kit-secondary); }
      .uc-veh-bar { position:relative; height:12px; border-radius:6px; background: rgba(127,127,127,.2); overflow:visible; }
      .uc-veh-fill { position:absolute; inset:0 auto 0 0; border-radius:6px; background: var(--uc-veh-fill); transition: width .6s ease; }
      .uc-veh-bar.charging .uc-veh-fill {
        background-image: linear-gradient(110deg, transparent 0 30%, rgba(255,255,255,.35) 45%, transparent 60%);
        background-color: var(--uc-veh-fill); background-size: 200% 100%;
        animation: uc-veh-flow 1.8s linear infinite;
      }
      @keyframes uc-veh-flow { from { background-position: 200% 0; } to { background-position: -200% 0; } }
      .uc-veh-limit { position:absolute; top:-4px; bottom:-4px; width:3px; margin-left:-1.5px; border-radius:2px; background: var(--uc-kit-text); opacity:.75; }
      .uc-veh-bolt { animation: uc-kit-pulse 1.6s ease-in-out infinite; }
      .uc-veh-limit-row { display:flex; align-items:center; gap:10px; margin-top:12px; font-size:13px; }
      .uc-veh-slider { flex:1; height:6px; -webkit-appearance:none; appearance:none; border-radius:4px; background: rgba(127,127,127,.25); outline:none; cursor:pointer; }
      .uc-veh-slider::-webkit-slider-thumb { -webkit-appearance:none; appearance:none; width:20px; height:20px; border-radius:50%; background: var(--uc-kit-accent); border:2px solid var(--uc-kit-bg); box-shadow:0 1px 4px rgba(0,0,0,.3); }
      .uc-veh-slider::-moz-range-thumb { width:20px; height:20px; border-radius:50%; background: var(--uc-kit-accent); border:2px solid var(--uc-kit-bg); }
      .uc-veh-slider:focus-visible { outline:2px solid var(--uc-kit-accent); outline-offset:2px; }
    `;
  }
}
