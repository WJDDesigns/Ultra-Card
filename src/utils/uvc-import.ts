import yaml from 'js-yaml';
import type {
  ModuleActionConfig,
  VehicleBar,
  VehicleIcon,
  VehicleInfoEntity,
  VehicleModule,
  VehicleStateImage,
} from '../types';

/**
 * Converts an Ultra Vehicle Card config (custom:ultra-vehicle-card) into Vehicle module
 * settings, so people moving from UVC keep their entities, bars, icons and pictures.
 * Styling that only UVC has (fonts per label, section ordering, CSS) is left out.
 */

type Raw = Record<string, unknown>;

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? (v.filter(x => x && typeof x === 'object') as Raw[]) : []);
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);

let seq = 0;
const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Parses pasted YAML or JSON. Accepts a whole card, or a card wrapped in a list. */
export function parseUvcConfig(text: string): Raw | null {
  if (!text || !text.trim()) return null;
  let parsed: unknown;
  try {
    parsed = yaml.load(text);
  } catch {
    return null;
  }
  if (Array.isArray(parsed)) parsed = parsed.find(x => x && typeof x === 'object');
  if (!parsed || typeof parsed !== 'object') return null;
  const card = parsed as Raw;
  const looksLikeUvc =
    str(card.type).includes('ultra-vehicle-card') ||
    'battery_level_entity' in card ||
    'bars' in card ||
    'icon_rows' in card ||
    'vehicle_image_type' in card;
  return looksLikeUvc ? card : null;
}

/** UVC's per-icon click settings to an Ultra Card action. */
function iconAction(icon: Raw): ModuleActionConfig | undefined {
  const kind = str(icon.on_click_action) || str(icon.single_click_action);
  const entity = str(icon.entity);
  switch (kind) {
    case 'toggle':
      return { action: 'toggle', entity };
    case 'more-info':
      return { action: 'more-info', entity };
    case 'navigate': {
      const path = str(icon.navigation_path) || str(icon.single_navigation_path);
      return path ? { action: 'navigate', navigation_path: path } : undefined;
    }
    case 'url': {
      const url = str(icon.url) || str(icon.single_url);
      return url ? { action: 'url', url_path: url } : undefined;
    }
    case 'call-service':
    case 'perform-action': {
      const service = str(icon.service) || str(icon.single_service);
      if (!service) return undefined;
      let data: unknown = icon.service_data ?? icon.single_service_data;
      if (typeof data === 'string') {
        try {
          data = yaml.load(data);
        } catch {
          data = undefined;
        }
      }
      return {
        action: 'perform-action',
        perform_action: service,
        service,
        service_data: data && typeof data === 'object' ? (data as Record<string, unknown>) : undefined,
      } as ModuleActionConfig;
    }
    case 'none':
      return { action: 'nothing' };
    default:
      return undefined;
  }
}

function imageFields(type: string, image: string, entity: string): { image?: string; image_entity?: string } {
  if ((type === 'upload' || type === 'url' || type === '') && image) return { image };
  if (type === 'entity' && entity) return { image_entity: entity };
  return {};
}

/** Vehicle module settings from a UVC card. Only keys UVC had a value for are returned. */
export function uvcToVehicle(card: Raw): Partial<VehicleModule> {
  const out: Partial<VehicleModule> = {};
  const set = <K extends keyof VehicleModule>(key: K, value: VehicleModule[K] | undefined) => {
    if (value !== undefined && value !== '') out[key] = value;
  };

  set('name', str(card.title));

  // Main picture.
  const imgType = str(card.vehicle_image_type);
  if (imgType === 'none') out.show_image = false;
  const main = imageFields(imgType, str(card.vehicle_image), str(card.vehicle_image_entity));
  set('image', main.image);
  set('image_entity', main.image_entity);
  const width = Number(card.vehicle_image_width);
  if (Number.isFinite(width) && width > 0) out.image_width = Math.min(100, Math.round(width));

  // Core entities.
  set('battery_entity', str(card.battery_level_entity));
  set('range_entity', str(card.battery_range_entity));
  set('charging_entity', str(card.charging_status_entity));
  set('charge_limit_entity', str(card.charge_limit_entity));
  set('location_entity', str(card.location_entity));
  set('odometer_entity', str(card.mileage_entity));
  set('car_state_entity', str(card.car_state_entity));
  if (bool(card.show_battery_range) === false) out.show_range = false;
  if (bool(card.show_charge_limit) === false) out.show_charge_limit = false;

  const layout = str(card.layout_type);
  if (layout === 'double' || layout === 'half_full' || layout === 'full_half') out.layout = 'side';

  // Bars. UVC users usually put the battery in the first bar; that one becomes the main battery.
  const bars: VehicleBar[] = [];
  for (const b of arr(card.bars)) {
    const entity = str(b.entity);
    if (!entity) continue;
    if (!out.battery_entity) {
      out.battery_entity = entity;
      if (!out.range_entity && str(b.left_entity)) out.range_entity = str(b.left_entity);
      if (!out.charge_limit_entity && str(b.limit_entity)) out.charge_limit_entity = str(b.limit_entity);
      continue;
    }
    if (entity === out.battery_entity) continue;
    const size = str(b.bar_size);
    const bar: VehicleBar = {
      id: newId('bar'),
      entity,
      left_entity: str(b.left_entity) || undefined,
      left_title: str(b.left_title) || undefined,
      right_entity: str(b.right_entity) || undefined,
      right_title: str(b.right_title) || undefined,
      limit_entity: str(b.limit_entity) || undefined,
      color: str(b.bar_color) || undefined,
      gradient: bool(b.use_gradient) || undefined,
      size: size === 'thin' ? 'thin' : size === 'thick' || size === 'thiccc' ? 'thick' : undefined,
      show_percentage: bool(b.show_percentage),
    };
    if (str(b.percentage_type) === 'difference') {
      bar.percentage_type = 'difference';
      bar.amount_entity = str(b.percentage_amount_entity) || undefined;
      bar.total_entity = str(b.percentage_total_entity) || undefined;
    }
    bars.push(stripUndefined(bar));
  }
  if (bars.length) out.bars = bars;

  // Icon rows, flattened into one icon list.
  const icons: VehicleIcon[] = [];
  for (const row of arr(card.icon_rows)) {
    for (const ic of arr(row.icons)) {
      const entity = str(ic.entity);
      if (!entity) continue;
      icons.push(
        stripUndefined({
          id: newId('icon'),
          entity,
          name: str(ic.name) || undefined,
          icon: str(ic.icon_inactive) || undefined,
          icon_active: str(ic.icon_active) || undefined,
          color: str(ic.color_inactive) || undefined,
          color_active: str(ic.color_active) || undefined,
          active_state: str(ic.active_state) || undefined,
          show_name: bool(ic.show_name),
          show_state: bool(ic.show_state),
          tap_action: iconAction(ic),
        })
      );
    }
    const cols = Number(row.columns);
    if (!out.icon_columns && Number.isFinite(cols) && cols > 0) out.icon_columns = cols;
  }
  if (icons.length) out.icons = icons;

  // Info rows, flattened into chips.
  const info: VehicleInfoEntity[] = [];
  for (const row of arr(card.info_rows)) {
    for (const e of arr(row.info_entities)) {
      const entity = str(e.entity);
      if (!entity) continue;
      info.push(
        stripUndefined({
          id: newId('info'),
          entity,
          name: str(e.name) || undefined,
          icon: str(e.icon) || undefined,
        })
      );
    }
  }
  if (info.length) out.info_entities = info;

  // State pictures: the old single action image, action_images and conditional images.
  const states: VehicleStateImage[] = [];
  const pushState = (entity: string, state: string, type: string, image: string, imageEntity: string) => {
    const pic = imageFields(type, image, imageEntity);
    if (!entity || !state || (!pic.image && !pic.image_entity)) return;
    states.push(stripUndefined({ id: newId('img'), entity, state, ...pic }));
  };
  pushState(
    str(card.action_entity),
    str(card.action_state),
    str(card.action_image_type),
    str(card.action_image),
    str(card.action_image_entity)
  );
  const actionImages = arr(card.action_images)
    .slice()
    .sort((a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0));
  for (const a of actionImages) {
    pushState(str(a.entity), str(a.state), str(a.image_type), str(a.image), str(a.image_entity));
  }
  for (const im of arr(card.images)) {
    if (str(im.conditional_type) === 'hide') continue;
    pushState(
      str(im.conditional_entity),
      str(im.conditional_state),
      str(im.image_type),
      str(im.image),
      str(im.image_entity)
    );
  }
  if (states.length) out.state_images = states;

  return out;
}

function stripUndefined<T extends object>(o: T): T {
  for (const k of Object.keys(o) as Array<keyof T>) if (o[k] === undefined) delete o[k];
  return o;
}
