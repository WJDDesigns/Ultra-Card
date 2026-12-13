import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type {
  CardModule,
  ModuleActionConfig,
  UltraCardConfig,
  VehicleBar,
  VehicleIcon,
  VehicleInfoEntity,
  VehicleModule,
  VehicleStateImage,
} from '../types';
import { UltraLinkComponent } from '../components/ultra-link';
import { parseUvcConfig, uvcToVehicle } from '../utils/uvc-import';
import { localize } from '../localize/localize';
import { getImageUrl } from '../utils/image-upload';
import { UcKitModule } from './shared/uc-kit-module';
import {
  batteryColor,
  batteryIcon,
  findSibling,
  friendlyName,
  haptic,
  ink,
  kitId,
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

const ACTIVE_STATES = new Set([
  'on',
  'open',
  'opening',
  'closing',
  'unlocked',
  'unlocking',
  'home',
  'true',
  'charging',
  'active',
  'heat',
  'cool',
  'heat_cool',
  'auto',
  'dry',
  'fan_only',
  'detected',
  'playing',
]);

function stateIn(state: string | null, list: string): boolean {
  if (state === null) return false;
  const s = state.toLowerCase();
  return list
    .split(',')
    .map(x => x.trim().toLowerCase())
    .filter(Boolean)
    .includes(s);
}

/** True when a vehicle icon's entity counts as active. */
export function isVehicleIconActive(state: string | null, activeState?: string): boolean {
  if (state === null) return false;
  if (activeState && activeState.trim()) return stateIn(state, activeState);
  return ACTIVE_STATES.has(state.toLowerCase());
}

/** A state shown the way HA shows it (translated, with units) where possible. */
function formatState(hass: HomeAssistant, entityId?: string): string {
  if (!entityId) return '';
  const st = hass.states?.[entityId];
  if (!st) return '';
  const fmt = (hass as unknown as { formatEntityState?: (s: unknown) => string }).formatEntityState;
  if (typeof fmt === 'function') {
    try {
      const out = fmt(st);
      if (out) return out;
    } catch {
      /* fall through */
    }
  }
  const n = numericState(hass, entityId);
  const u = unitOf(hass, entityId);
  if (n !== null) return `${Math.round(n * 10) / 10}${u ? ` ${u}` : ''}`;
  return String(st.state).replace(/_/g, ' ');
}

/** Picture of an entity: image.* / camera.* / person-style entity_picture. */
function entityPicture(hass: HomeAssistant, entityId?: string): string {
  if (!entityId) return '';
  const st = hass.states?.[entityId];
  if (!st) return '';
  const pic = st.attributes?.entity_picture as string | undefined;
  if (pic) return pic;
  if (entityId.startsWith('camera.')) return `/api/camera_proxy/${entityId}`;
  // input_text / sensor holding a path or URL.
  const v = String(st.state || '');
  return /^(https?:|\/|media-source:)/.test(v) ? v : '';
}

/** The car picture to show right now: a matching state picture, the upload, or an entity picture. */
export function resolveVehiclePicture(hass: HomeAssistant, m: VehicleModule): string {
  for (const si of m.state_images || []) {
    if (!si.entity || !si.state) continue;
    if (!stateIn(liveState(hass, si.entity), si.state)) continue;
    const url = si.image ? getImageUrl(hass, si.image) : entityPicture(hass, si.image_entity);
    if (url) return url;
  }
  if (m.image) return getImageUrl(hass, m.image);
  const fromEntity = entityPicture(hass, m.image_entity);
  return fromEntity ? getImageUrl(hass, fromEntity) : '';
}

/** Percent fill of a custom bar. */
export function vehicleBarPercent(hass: HomeAssistant, bar: VehicleBar): number | null {
  if (bar.percentage_type === 'difference') {
    const amount = numericState(hass, bar.amount_entity || bar.entity);
    const total = numericState(hass, bar.total_entity);
    if (amount === null || !total) return null;
    return Math.max(0, Math.min(100, (amount / total) * 100));
  }
  const v = numericState(hass, bar.entity);
  return v === null ? null : Math.max(0, Math.min(100, v));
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

  /** Pasted Ultra Vehicle Card YAML and the last import result, per module. */
  private _importText = new Map<string, string>();
  private _importResult = new Map<string, { ok: boolean; text: string }>();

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
    const entityField = (
      title: string,
      value: string | undefined,
      domain: string[] | undefined,
      onChange: (v: string) => void
    ) =>
      this.renderFieldSection(
        title,
        '',
        hass,
        { entity: value || '' },
        [{ name: 'entity', selector: { entity: domain ? { domain } : {} } }],
        (e: CustomEvent) => onChange(e.detail.value?.entity ?? '')
      );
    const textRow = (title: string, value: string | undefined, onChange: (v: string) => void) =>
      this.renderFieldSection(title, '', hass, { v: value || '' }, [this.textField('v')], (e: CustomEvent) =>
        onChange(e.detail.value?.v ?? '')
      );

    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        <div data-uc-start-collapsed>${this._renderImportSection(m, lang, set)}</div>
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
          localize('editor.vehicle.picture_more', lang, 'More picture options'),
          '',
          [
            {
              title: localize('editor.vehicle.image_entity', lang, 'Picture from an entity'),
              description: localize(
                'editor.vehicle.image_entity_desc',
                lang,
                'Used when no picture is uploaded, e.g. an image or camera entity from your car integration.'
              ),
              hass,
              data: { image_entity: m.image_entity || '' },
              schema: [{ name: 'image_entity', selector: { entity: {} } }],
              onChange: (e: CustomEvent) => set({ image_entity: e.detail.value?.image_entity ?? '' }),
            },
          ],
          html`
            ${this.renderSliderField(
              localize('editor.vehicle.image_width', lang, 'Picture width'),
              '',
              m.image_width ?? 100,
              100,
              20,
              100,
              5,
              (v: number) => set({ image_width: v }),
              '%'
            )}
            <div class="field-title" style="margin-top:8px;">
              ${localize('editor.vehicle.state_images', lang, 'Pictures by state')}
            </div>
            <div class="field-description">
              ${localize(
                'editor.vehicle.state_images_desc',
                lang,
                'Swap the picture while an entity is in a state, e.g. charging or a door open. Several states can be separated with commas. The first match wins.'
              )}
            </div>
            ${this._listEditor<VehicleStateImage>(
              m.state_images || [],
              items => set({ state_images: items }),
              (si, patch) => html`
                ${entityField(localize('editor.vehicle.when_entity', lang, 'When this entity'), si.entity, undefined, v =>
                  patch({ entity: v })
                )}
                ${textRow(localize('editor.vehicle.is_state', lang, 'Is in state'), si.state, v => patch({ state: v }))}
                ${this.renderFileField(
                  localize('editor.vehicle.show_picture', lang, 'Show this picture'),
                  '',
                  hass,
                  si.image || '',
                  (path: string) => patch({ image: path })
                )}
                ${entityField(
                  localize('editor.vehicle.or_picture_entity', lang, 'Or a picture from an entity'),
                  si.image_entity,
                  undefined,
                  v => patch({ image_entity: v })
                )}
              `,
              si => (si.entity ? `${friendlyName(hass, si.entity)} = ${si.state || '…'}` : ''),
              () => ({ id: kitId('img'), entity: m.charging_entity || '', state: 'on' }),
              localize('editor.vehicle.add_state_image', lang, 'Add state picture'),
              lang
            )}
          `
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
            entityRow(
              'car_state_entity',
              localize('editor.vehicle.car_state', lang, 'Car state'),
              localize('editor.vehicle.car_state_desc', lang, 'Shown under the name, e.g. Parked or Driving.'),
              ['sensor', 'binary_sensor', 'device_tracker', 'input_select', 'select']
            ),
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
            { value: 'side', label: localize('editor.vehicle.layout_side', lang, 'Side by side') },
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
        ${this.renderSettingsSection(
          localize('editor.vehicle.bars_section', lang, 'Extra bars'),
          localize(
            'editor.vehicle.bars_section_desc',
            lang,
            'More progress bars under the battery, e.g. fuel, a second battery or tyre pressure.'
          ),
          [],
          this._listEditor<VehicleBar>(
            m.bars || [],
            items => set({ bars: items }),
            (bar, patch) => html`
              ${entityField(localize('editor.vehicle.bar_entity', lang, 'Value (percent)'), bar.entity, undefined, v =>
                patch({ entity: v })
              )}
              ${textRow(localize('editor.vehicle.bar_label', lang, 'Label'), bar.label, v => patch({ label: v }))}
              ${this.renderIconField(localize('editor.vehicle.icon', lang, 'Icon'), '', hass, bar.icon || '', (v: string) =>
                patch({ icon: v })
              )}
              ${this.renderSegmentedField(
                localize('editor.vehicle.bar_percent', lang, 'Percent from'),
                '',
                bar.percentage_type || 'entity',
                [
                  { value: 'entity', label: localize('editor.vehicle.bar_percent_entity', lang, 'The value') },
                  { value: 'difference', label: localize('editor.vehicle.bar_percent_diff', lang, 'Amount ÷ total') },
                ],
                (v: string) => patch({ percentage_type: v as VehicleBar['percentage_type'] })
              )}
              ${bar.percentage_type === 'difference'
                ? html`${entityField(localize('editor.vehicle.bar_amount', lang, 'Amount'), bar.amount_entity, undefined, v =>
                    patch({ amount_entity: v })
                  )}
                  ${entityField(localize('editor.vehicle.bar_total', lang, 'Total'), bar.total_entity, undefined, v =>
                    patch({ total_entity: v })
                  )}`
                : ''}
              ${entityField(
                localize('editor.vehicle.bar_limit', lang, 'Limit marker'),
                bar.limit_entity,
                ['number', 'input_number', 'sensor'],
                v => patch({ limit_entity: v })
              )}
              ${entityField(localize('editor.vehicle.bar_left', lang, 'Left value'), bar.left_entity, undefined, v =>
                patch({ left_entity: v })
              )}
              ${textRow(localize('editor.vehicle.bar_left_title', lang, 'Left title'), bar.left_title, v =>
                patch({ left_title: v })
              )}
              ${entityField(localize('editor.vehicle.bar_right', lang, 'Right value'), bar.right_entity, undefined, v =>
                patch({ right_entity: v })
              )}
              ${textRow(localize('editor.vehicle.bar_right_title', lang, 'Right title'), bar.right_title, v =>
                patch({ right_title: v })
              )}
              ${this.renderSegmentedField(
                localize('editor.vehicle.bar_size', lang, 'Thickness'),
                '',
                bar.size || 'regular',
                [
                  { value: 'thin', label: localize('editor.vehicle.bar_thin', lang, 'Thin') },
                  { value: 'regular', label: localize('editor.vehicle.bar_regular', lang, 'Regular') },
                  { value: 'thick', label: localize('editor.vehicle.bar_thick', lang, 'Thick') },
                ],
                (v: string) => patch({ size: v as VehicleBar['size'] })
              )}
              ${this.renderFieldSection(
                localize('editor.vehicle.bar_gradient', lang, 'Color by level'),
                localize('editor.vehicle.bar_gradient_desc', lang, 'Uses the battery colors (red, orange, green).'),
                hass,
                { gradient: !!bar.gradient },
                [this.booleanField('gradient')],
                (e: CustomEvent) => patch({ gradient: !!e.detail.value?.gradient })
              )}
              ${bar.gradient
                ? ''
                : this.renderColorField(
                    localize('editor.vehicle.bar_color', lang, 'Bar color'),
                    '',
                    hass,
                    bar.color || '',
                    '',
                    (v: string) => patch({ color: v })
                  )}
              ${this.renderFieldSection(
                localize('editor.vehicle.bar_show_pct', lang, 'Show percent'),
                '',
                hass,
                { show_percentage: bar.show_percentage !== false },
                [this.booleanField('show_percentage')],
                (e: CustomEvent) => patch({ show_percentage: !!e.detail.value?.show_percentage })
              )}
            `,
            bar => bar.label || (bar.entity ? friendlyName(hass, bar.entity) : ''),
            () => ({ id: kitId('bar'), entity: '' }),
            localize('editor.vehicle.add_bar', lang, 'Add bar'),
            lang
          )
        )}
        ${this.renderSettingsSection(
          localize('editor.vehicle.icons_section', lang, 'Status icons'),
          localize(
            'editor.vehicle.icons_section_desc',
            lang,
            'A row of icons that light up when active, e.g. doors, windows, trunk, sentry mode or tyre warnings. Tap one to run its action.'
          ),
          [],
          html`
            ${this._listEditor<VehicleIcon>(
              m.icons || [],
              items => set({ icons: items }),
              (ic, patch) => html`
                ${entityField(localize('editor.vehicle.icon_entity', lang, 'Entity'), ic.entity, undefined, v =>
                  patch({ entity: v })
                )}
                ${textRow(localize('editor.vehicle.name', lang, 'Name'), ic.name, v => patch({ name: v }))}
                ${this.renderIconField(localize('editor.vehicle.icon_inactive', lang, 'Icon'), '', hass, ic.icon || '', (v: string) =>
                  patch({ icon: v })
                )}
                ${this.renderIconField(
                  localize('editor.vehicle.icon_active', lang, 'Icon when active'),
                  '',
                  hass,
                  ic.icon_active || '',
                  (v: string) => patch({ icon_active: v })
                )}
                ${textRow(
                  localize('editor.vehicle.active_state', lang, 'Active when state is (optional)'),
                  ic.active_state,
                  v => patch({ active_state: v })
                )}
                ${this.renderColorField(localize('editor.vehicle.color', lang, 'Color'), '', hass, ic.color || '', '', (v: string) =>
                  patch({ color: v })
                )}
                ${this.renderColorField(
                  localize('editor.vehicle.color_active', lang, 'Color when active'),
                  '',
                  hass,
                  ic.color_active || '',
                  '',
                  (v: string) => patch({ color_active: v })
                )}
                ${this.renderFieldSection(
                  localize('editor.vehicle.show_name', lang, 'Show name'),
                  '',
                  hass,
                  { show_name: ic.show_name !== false },
                  [this.booleanField('show_name')],
                  (e: CustomEvent) => patch({ show_name: !!e.detail.value?.show_name })
                )}
                ${this.renderFieldSection(
                  localize('editor.vehicle.show_state', lang, 'Show state'),
                  '',
                  hass,
                  { show_state: !!ic.show_state },
                  [this.booleanField('show_state')],
                  (e: CustomEvent) => patch({ show_state: !!e.detail.value?.show_state })
                )}
                ${this.renderFieldSection(
                  localize('editor.vehicle.icon_tap', lang, 'Tap action'),
                  localize('editor.vehicle.icon_tap_desc', lang, 'Default opens the entity details.'),
                  hass,
                  { tap_action: ic.tap_action || { action: 'default' } },
                  [{ name: 'tap_action', selector: { ui_action: {} } }],
                  (e: CustomEvent) => patch({ tap_action: e.detail.value?.tap_action as ModuleActionConfig })
                )}
              `,
              ic => ic.name || (ic.entity ? friendlyName(hass, ic.entity) : ''),
              () => ({ id: kitId('icon'), entity: '' }),
              localize('editor.vehicle.add_icon', lang, 'Add icon'),
              lang
            )}
            ${this.renderSliderField(
              localize('editor.vehicle.icon_columns', lang, 'Icons per row (0 = auto)'),
              '',
              m.icon_columns ?? 0,
              0,
              0,
              8,
              1,
              (v: number) => set({ icon_columns: v }),
              ''
            )}
          `
        )}
        ${this.renderSettingsSection(
          localize('editor.vehicle.info_section', lang, 'Extra info'),
          localize('editor.vehicle.info_section_desc', lang, 'More values shown as chips with the details, e.g. tyre pressure or inside temperature.'),
          [],
          this._listEditor<VehicleInfoEntity>(
            m.info_entities || [],
            items => set({ info_entities: items }),
            (inf, patch) => html`
              ${entityField(localize('editor.vehicle.icon_entity', lang, 'Entity'), inf.entity, undefined, v =>
                patch({ entity: v })
              )}
              ${textRow(localize('editor.vehicle.name', lang, 'Name'), inf.name, v => patch({ name: v }))}
              ${this.renderIconField(localize('editor.vehicle.icon', lang, 'Icon'), '', hass, inf.icon || '', (v: string) =>
                patch({ icon: v })
              )}
            `,
            inf => inf.name || (inf.entity ? friendlyName(hass, inf.entity) : ''),
            () => ({ id: kitId('info'), entity: '' }),
            localize('editor.vehicle.add_info', lang, 'Add info'),
            lang
          )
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

  /** Repeating list editor: one collapsible group per item, with move and remove. */
  private _listEditor<T extends { id: string }>(
    items: T[],
    save: (items: T[]) => void,
    fields: (item: T, patch: (p: Partial<T>) => void) => TemplateResult,
    title: (item: T) => string,
    create: () => T,
    addLabel: string,
    lang: string
  ): TemplateResult {
    const patchAt = (i: number) => (p: Partial<T>) => save(items.map((it, idx) => (idx === i ? { ...it, ...p } : it)));
    const move = (i: number, d: number) => {
      const j = i + d;
      if (j < 0 || j >= items.length) return;
      const next = items.slice();
      [next[i], next[j]] = [next[j] as T, next[i] as T];
      save(next);
    };
    return html`
      ${items.map(
        (item, i) => html`${this.renderConditionalFieldsGroup(
          `${i + 1}. ${title(item) || addLabel}`,
          html`
            ${fields(item, patchAt(i))}
            <div class="uc-kit-row">
              <button class="uc-kit-btn" ?disabled=${i === 0} @click=${() => move(i, -1)}>
                <ha-icon icon="mdi:arrow-up"></ha-icon>${localize('editor.uc_kit.move_up', lang, 'Up')}
              </button>
              <button class="uc-kit-btn" ?disabled=${i === items.length - 1} @click=${() => move(i, 1)}>
                <ha-icon icon="mdi:arrow-down"></ha-icon>${localize('editor.uc_kit.move_down', lang, 'Down')}
              </button>
              <button class="uc-kit-btn" @click=${() => save(items.filter((_, idx) => idx !== i))}>
                <ha-icon icon="mdi:delete-outline"></ha-icon>${localize('editor.uc_kit.remove', lang, 'Remove')}
              </button>
            </div>
          `
        )}`
      )}
      <div class="uc-kit-row" style="margin:8px 0 4px;">
        <button class="uc-kit-btn" @click=${() => save([...items, create()])}>
          <ha-icon icon="mdi:plus"></ha-icon>${addLabel}
        </button>
      </div>
    `;
  }

  /** Paste an Ultra Vehicle Card config and turn it into these settings. */
  private _renderImportSection(
    m: VehicleModule,
    lang: string,
    set: (updates: Partial<VehicleModule>) => void
  ): TemplateResult {
    const result = this._importResult.get(m.id);
    return this.renderSettingsSection(
      localize('editor.vehicle.import_section', lang, 'Import from Ultra Vehicle Card'),
      localize(
        'editor.vehicle.import_section_desc',
        lang,
        'Paste the YAML of an Ultra Vehicle Card (from its code editor) to bring over its entities, picture, bars, icons and info.'
      ),
      [],
      html`
        <textarea
          class="uc-veh-import"
          rows="5"
          spellcheck="false"
          placeholder="type: custom:ultra-vehicle-card"
          .value=${this._importText.get(m.id) || ''}
          @input=${(e: Event) => this._importText.set(m.id, (e.target as HTMLTextAreaElement).value)}
        ></textarea>
        <div class="uc-kit-row" style="margin-top:8px;align-items:center;">
          <button
            class="uc-kit-btn primary"
            @click=${() => {
              const card = parseUvcConfig(this._importText.get(m.id) || '');
              if (!card) {
                this._importResult.set(m.id, {
                  ok: false,
                  text: localize(
                    'editor.vehicle.import_failed',
                    lang,
                    'That does not look like an Ultra Vehicle Card config. Copy it from the card code editor and try again.'
                  ),
                });
                this.triggerPreviewUpdate(true);
                set({});
                return;
              }
              const updates = uvcToVehicle(card);
              const count =
                (updates.bars?.length || 0) + (updates.icons?.length || 0) + (updates.info_entities?.length || 0);
              this._importText.delete(m.id);
              this._importResult.set(m.id, {
                ok: true,
                text: localize('editor.vehicle.import_done', lang, 'Imported. {n} bars, icons and info items were added.').replace(
                  '{n}',
                  String(count)
                ),
              });
              set(updates);
            }}
          >
            <ha-icon icon="mdi:import"></ha-icon>${localize('editor.vehicle.import_button', lang, 'Import')}
          </button>
          ${result
            ? html`<span style="font-size:13px;color:${result.ok ? 'var(--success-color, #4CAF50)' : 'var(--error-color, #F44336)'};"
                >${result.text}</span
              >`
            : ''}
        </div>
        <style>
          .uc-veh-import {
            width: 100%;
            box-sizing: border-box;
            font-family: var(--code-font-family, monospace);
            font-size: 12px;
            padding: 8px;
            border-radius: 8px;
            border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.4));
            background: var(--code-editor-background-color, var(--secondary-background-color));
            color: var(--primary-text-color);
            resize: vertical;
          }
        </style>
      `
    );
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
    const side = m.layout === 'side';
    const picture = m.show_image !== false ? resolveVehiclePicture(hass, m) : '';
    const imgWidth = Math.max(20, Math.min(100, m.image_width ?? 100));

    const range = m.show_range !== false ? numericState(hass, m.range_entity) : null;
    const rangeUnit = unitOf(hass, m.range_entity) || 'km';
    const limitId = m.show_charge_limit !== false ? m.charge_limit_entity : undefined;
    const limitAttrs = limitId ? hass.states[limitId]?.attributes || {} : {};
    let limit = limitId ? numericState(hass, limitId) : null;
    const pending = limitId ? this._pendingLimit.get(limitId) : undefined;
    if (pending && Date.now() - pending.ts < 6000 && pending.value !== limit) limit = pending.value;
    else if (limitId) this._pendingLimit.delete(limitId);

    const location = this._locationLabel(hass, m.location_entity, lang);
    const carState = formatState(hass, m.car_state_entity);
    const statusLine = [
      carState,
      charging
        ? localize('editor.vehicle.status_charging', lang, 'Charging')
        : liveState(hass, m.charging_entity) === 'off' && m.charging_entity
          ? localize('editor.vehicle.status_not_charging', lang, 'Not charging')
          : '',
      location,
    ]
      .filter(Boolean)
      .join(' · ');

    const pictureOrIcon = picture
        ? html`<img
            class="uc-veh-img"
            src=${picture}
            alt=""
            loading="lazy"
            style=${compact ? '' : `width:${imgWidth}%;`}
          />`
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

    const header = html`
      <div class="uc-kit-head">
        <div class="uc-kit-grow">
          <div class="uc-kit-title" style="font-size:17px;">${name}</div>
          ${statusLine
            ? html`<div class="uc-kit-sub" style="color:${charging ? ink(chargingColor) : look.secondary};">
                ${charging
                  ? html`<ha-icon icon="mdi:lightning-bolt" class="uc-veh-bolt" style="--mdc-icon-size:14px;vertical-align:-2px;"></ha-icon>`
                  : nothing}
                ${statusLine}
              </div>`
            : nothing}
        </div>
        ${picture || side ? nothing : pictureOrIcon}
      </div>
    `;
    const mainBlock = html`
      <div class="uc-veh-main">
        <div>
          ${pct} ${range !== null ? html`<span class="uc-veh-range">${Math.round(range)} ${rangeUnit}</span>` : nothing}
        </div>
        <ha-icon icon=${batteryIcon(level, charging)} style="color:${levelColor};--mdc-icon-size:22px;"></ha-icon>
      </div>
      ${bar}
    `;
    const limitRow =
      limitId && limit !== null
        ? html`<div class="uc-veh-ctl uc-veh-limit-row">
            <span class="uc-kit-muted">${localize('editor.vehicle.charge_limit', lang, 'Charge limit')}</span>
            <input
              type="range"
              class="uc-veh-slider"
              style="--p:${Math.max(0, Math.min(100, ((limit - Number(limitAttrs.min ?? 50)) / Math.max(1, Number(limitAttrs.max ?? 100) - Number(limitAttrs.min ?? 50))) * 100))}%"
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
        : nothing;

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
          ${side ? nothing : header}
          ${side
            ? html`<div class="uc-veh-side">
                <div class="uc-veh-side-pic">
                  ${picture
                    ? pictureOrIcon
                    : html`<ha-icon
                        icon=${m.icon || (charging ? 'mdi:car-electric' : 'mdi:car')}
                        style="color:${charging ? chargingColor : look.accent};--mdc-icon-size:64px;"
                      ></ha-icon>`}
                </div>
                <div class="uc-veh-side-info">${header} ${mainBlock}</div>
              </div>`
            : html`${picture ? html`<div class="uc-veh-hero">${pictureOrIcon}</div>` : nothing} ${mainBlock}`}
          ${limitRow}
          ${m.show_controls !== false ? this._renderControls(m, hass, lang, charging, look.accent) : nothing}
          ${this._renderBars(m, hass, look.accent)}
          ${this._renderIcons(m, hass, config, look)}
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

  private _renderBars(m: VehicleModule, hass: HomeAssistant, accent: string): TemplateResult | typeof nothing {
    const bars = (m.bars || []).filter(b => b.entity && hass.states?.[b.entity]);
    if (!bars.length) return nothing;
    return html`<div class="uc-veh-bars">
      ${bars.map(b => {
        const pctVal = vehicleBarPercent(hass, b);
        const color = b.gradient ? batteryColor(pctVal, m) : b.color || accent;
        const limit = b.limit_entity ? numericState(hass, b.limit_entity) : null;
        const label = b.label || friendlyName(hass, b.entity);
        const height = b.size === 'thin' ? 6 : b.size === 'thick' ? 18 : 10;
        const side = (entity?: string, title?: string) =>
          entity || title
            ? html`<span class="uc-veh-bar-side">
                ${title ? html`<span class="uc-kit-muted">${title}</span>` : nothing}
                ${entity ? html`<strong>${formatState(hass, entity)}</strong>` : nothing}
              </span>`
            : html`<span></span>`;
        return html`<div
          class="uc-veh-xbar uc-veh-ctl"
          @click=${(ev: Event) => {
            ev.stopPropagation();
            openMoreInfo(ev.currentTarget, b.entity);
          }}
        >
          <div class="uc-veh-xbar-top">
            <span>${b.icon ? html`<ha-icon icon=${b.icon} style="--mdc-icon-size:16px;color:${color};"></ha-icon>` : nothing}${label}</span>
            ${b.show_percentage !== false && pctVal !== null ? html`<strong>${Math.round(pctVal)}%</strong>` : nothing}
          </div>
          <div class="uc-veh-bar" style="--uc-veh-fill:${color};height:${height}px;border-radius:${height / 2}px;">
            <div class="uc-veh-fill" style="width:${pctVal ?? 0}%;border-radius:${height / 2}px;"></div>
            ${limit !== null
              ? html`<div class="uc-veh-limit" style="left:${Math.max(0, Math.min(100, limit))}%;"></div>`
              : nothing}
          </div>
          ${b.left_entity || b.left_title || b.right_entity || b.right_title
            ? html`<div class="uc-veh-xbar-bottom">${side(b.left_entity, b.left_title)}${side(b.right_entity, b.right_title)}</div>`
            : nothing}
        </div>`;
      })}
    </div>`;
  }

  private _renderIcons(
    m: VehicleModule,
    hass: HomeAssistant,
    config: UltraCardConfig | undefined,
    look: { accent: string; secondary: string }
  ): TemplateResult | typeof nothing {
    const icons = (m.icons || []).filter(ic => ic.entity);
    if (!icons.length) return nothing;
    const cols = m.icon_columns && m.icon_columns > 0 ? m.icon_columns : 0;
    const grid = cols
      ? `grid-template-columns:repeat(${cols}, minmax(0, 1fr));`
      : 'grid-template-columns:repeat(auto-fit, minmax(64px, 1fr));';
    return html`<div class="uc-veh-icons" style=${grid}>
      ${icons.map(ic => {
        const state = liveState(hass, ic.entity);
        const active = isVehicleIconActive(state, ic.active_state);
        const stObj = hass.states?.[ic.entity];
        const fallbackIcon = (stObj?.attributes?.icon as string | undefined) || 'mdi:circle-outline';
        const icon = active ? ic.icon_active || ic.icon || fallbackIcon : ic.icon || fallbackIcon;
        const color = active ? ic.color_active || look.accent : ic.color || look.secondary;
        const name = ic.name || friendlyName(hass, ic.entity);
        return html`<button
          class="uc-veh-icon uc-veh-ctl ${active ? 'active' : ''}"
          style="--uc-veh-icon-color:${color};"
          title=${name}
          aria-label=${name}
          @click=${(ev: Event) => {
            ev.stopPropagation();
            haptic(ev.currentTarget);
            const action = ic.tap_action;
            if (!action || action.action === 'default' || action.action === 'more-info') {
              openMoreInfo(ev.currentTarget, ic.entity);
              return;
            }
            if (action.action === 'nothing') return;
            void UltraLinkComponent.handleAction(
              { ...action, entity: action.entity || ic.entity } as ModuleActionConfig,
              hass,
              ev.currentTarget as HTMLElement,
              config,
              ic.entity
            );
          }}
        >
          <span class="uc-veh-icon-dot"><ha-icon icon=${icon}></ha-icon></span>
          ${ic.show_name !== false ? html`<span class="uc-veh-icon-name">${name}</span>` : nothing}
          ${ic.show_state ? html`<span class="uc-veh-icon-state">${formatState(hass, ic.entity)}</span>` : nothing}
        </button>`;
      })}
    </div>`;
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
    for (const inf of m.info_entities || []) {
      if (!inf.entity || !hass.states?.[inf.entity]) continue;
      const value = formatState(hass, inf.entity);
      const icon = inf.icon || (hass.states[inf.entity]?.attributes?.icon as string | undefined) || 'mdi:information-outline';
      chips.push(chip(icon, inf.name ? `${inf.name}: ${value}` : value, inf.entity));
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
      m.car_state_entity,
      m.image_entity,
      ...(m.state_images || []).flatMap(si => [si.entity, si.image_entity]),
      ...(m.bars || []).flatMap(b => [b.entity, b.limit_entity, b.left_entity, b.right_entity, b.amount_entity, b.total_entity]),
      ...(m.icons || []).map(ic => ic.entity),
      ...(m.info_entities || []).map(inf => inf.entity),
    ].filter((id): id is string => !!id);
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-veh-img { width:100%; max-height:150px; object-fit:contain; display:block; margin:0 auto; }
      .uc-veh-side { display:grid; grid-template-columns: minmax(0, 45%) minmax(0, 1fr); gap:14px; align-items:center; }
      .uc-veh-side-pic { display:flex; align-items:center; justify-content:center; min-width:0; }
      .uc-veh-side-pic .uc-veh-img { max-height:170px; }
      .uc-veh-side-info { min-width:0; }
      .uc-veh-bars { display:flex; flex-direction:column; gap:12px; margin-top:14px; }
      .uc-veh-xbar { cursor:pointer; }
      .uc-veh-xbar-top, .uc-veh-xbar-bottom { display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:13px; }
      .uc-veh-xbar-top { margin-bottom:6px; color: var(--uc-kit-text); }
      .uc-veh-xbar-top span { display:inline-flex; align-items:center; gap:6px; min-width:0; }
      .uc-veh-xbar-bottom { margin-top:6px; }
      .uc-veh-bar-side { display:inline-flex; gap:6px; align-items:baseline; }
      .uc-veh-bar-side:last-child { text-align:right; }
      .uc-veh-icons { display:grid; gap:8px; margin-top:14px; }
      .uc-veh-icon { display:flex; flex-direction:column; align-items:center; gap:4px; padding:6px 2px; border:none; background:none;
        cursor:pointer; color: var(--uc-kit-text); font: inherit; border-radius:12px; min-width:0; }
      .uc-veh-icon:focus-visible { outline:2px solid var(--uc-kit-accent); outline-offset:2px; }
      .uc-veh-icon-dot { width:40px; height:40px; border-radius:50%; display:flex; align-items:center; justify-content:center;
        color: var(--uc-veh-icon-color); background: color-mix(in srgb, var(--uc-veh-icon-color) 14%, transparent); transition: background .2s, color .2s; }
      .uc-veh-icon.active .uc-veh-icon-dot { background: color-mix(in srgb, var(--uc-veh-icon-color) 26%, transparent); }
      .uc-veh-icon-dot ha-icon { --mdc-icon-size:22px; }
      .uc-veh-icon-name { font-size:11px; line-height:1.2; text-align:center; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .uc-veh-icon-state { font-size:11px; color: var(--uc-kit-secondary); text-align:center; }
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
      .uc-veh-slider { flex:1; height:6px; -webkit-appearance:none; appearance:none; border-radius:4px; background: linear-gradient(to right, var(--uc-kit-accent) var(--p, 0%), rgba(127,127,127,.25) var(--p, 0%)); outline:none; cursor:pointer; }
      .uc-veh-slider::-webkit-slider-thumb { -webkit-appearance:none; appearance:none; width:20px; height:20px; border-radius:50%; background: var(--uc-kit-accent); border:2px solid var(--uc-kit-bg); box-shadow:0 1px 4px rgba(0,0,0,.3); }
      .uc-veh-slider::-moz-range-thumb { width:20px; height:20px; border-radius:50%; background: var(--uc-kit-accent); border:2px solid var(--uc-kit-bg); }
      .uc-veh-slider:focus-visible { outline:2px solid var(--uc-kit-accent); outline-offset:2px; }
    `;
  }
}
