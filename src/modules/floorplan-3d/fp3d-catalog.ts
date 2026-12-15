/**
 * The 3D object catalogue for the Floorplan's 3D view: what can be placed,
 * how big it is in real life and which entities it suits. No three.js here,
 * so the editor can use it without loading the 3D chunk.
 */
import type { FloorplanFloorMaterial, FloorplanObjectKind, FloorplanWallMaterial } from '../../types';

export interface Fp3dCatalogEntry {
  kind: FloorplanObjectKind;
  icon: string;
  /** English label (localized as editor.floorplan.obj_<kind>). */
  label: string;
  group: 'smart' | 'furniture';
  /** Real size in metres: width (x), depth (z), height (y). */
  size: [number, number, number];
  /** Default height above the floor in centimetres. */
  lift?: number;
  /** Hangs from the top of the walls instead of standing on the floor. */
  ceiling?: boolean;
  /** Entity domains it suits (first match wins when making objects from markers). */
  domains?: string[];
}

export const FP3D_CATALOG: Fp3dCatalogEntry[] = [
  { kind: 'floor_lamp', icon: 'mdi:floor-lamp', label: 'Floor lamp', group: 'smart', size: [0.45, 0.45, 1.6], domains: ['light'] },
  { kind: 'table_lamp', icon: 'mdi:lamp', label: 'Table lamp', group: 'smart', size: [0.32, 0.32, 0.5], domains: ['light'] },
  { kind: 'ceiling_light', icon: 'mdi:ceiling-light', label: 'Ceiling light', group: 'smart', size: [0.5, 0.5, 0.35], ceiling: true, domains: ['light'] },
  { kind: 'tv', icon: 'mdi:television', label: 'TV', group: 'smart', size: [1.45, 0.4, 1.05], domains: ['media_player', 'remote'] },
  { kind: 'speaker', icon: 'mdi:speaker', label: 'Speaker', group: 'smart', size: [0.22, 0.22, 0.95], domains: ['media_player'] },
  { kind: 'ceiling_fan', icon: 'mdi:ceiling-fan', label: 'Ceiling fan', group: 'smart', size: [1.3, 1.3, 0.35], ceiling: true, domains: ['fan'] },
  { kind: 'standing_fan', icon: 'mdi:fan', label: 'Standing fan', group: 'smart', size: [0.45, 0.4, 1.2], domains: ['fan'] },
  { kind: 'bin', icon: 'mdi:delete-variant', label: 'Wheelie bin', group: 'smart', size: [0.58, 0.72, 1.07] },
  { kind: 'door', icon: 'mdi:door', label: 'Door', group: 'smart', size: [0.9, 0.12, 2.05], domains: ['lock', 'binary_sensor'] },
  { kind: 'window_blind', icon: 'mdi:roller-shade', label: 'Window blind', group: 'smart', size: [1.2, 0.12, 1.4], lift: 80, domains: ['cover'] },
  { kind: 'washer', icon: 'mdi:washing-machine', label: 'Washer / dryer', group: 'smart', size: [0.6, 0.6, 0.85] },
  { kind: 'fridge', icon: 'mdi:fridge', label: 'Fridge', group: 'smart', size: [0.7, 0.7, 1.8] },
  { kind: 'robot_vacuum', icon: 'mdi:robot-vacuum', label: 'Robot vacuum', group: 'smart', size: [0.35, 0.35, 0.1], domains: ['vacuum'] },
  { kind: 'sofa', icon: 'mdi:sofa', label: 'Sofa', group: 'furniture', size: [2.1, 0.92, 0.82] },
  { kind: 'armchair', icon: 'mdi:sofa-single', label: 'Armchair', group: 'furniture', size: [0.85, 0.85, 0.82] },
  { kind: 'bed', icon: 'mdi:bed', label: 'Bed', group: 'furniture', size: [1.6, 2.1, 0.95] },
  { kind: 'table', icon: 'mdi:table-furniture', label: 'Table', group: 'furniture', size: [1.6, 0.9, 0.75] },
  { kind: 'chair', icon: 'mdi:chair-rolling', label: 'Chair', group: 'furniture', size: [0.45, 0.5, 0.9] },
  { kind: 'desk', icon: 'mdi:desk', label: 'Desk', group: 'furniture', size: [1.4, 0.7, 0.75] },
  { kind: 'cabinet', icon: 'mdi:dresser', label: 'Cabinet', group: 'furniture', size: [1.2, 0.45, 0.8] },
  { kind: 'plant', icon: 'mdi:flower', label: 'Plant', group: 'furniture', size: [0.5, 0.5, 1.1] },
  { kind: 'rug', icon: 'mdi:rug', label: 'Rug', group: 'furniture', size: [2.0, 1.4, 0.02] },
  { kind: 'box', icon: 'mdi:cube-outline', label: 'Block', group: 'furniture', size: [1, 1, 1] },
];

export function catalogEntry(kind: string | undefined): Fp3dCatalogEntry {
  return FP3D_CATALOG.find(e => e.kind === kind) || FP3D_CATALOG[FP3D_CATALOG.length - 1];
}

/** The object that best shows an entity, or null when none fits. */
export function kindForEntity(entityId: string, deviceClass?: string): FloorplanObjectKind | null {
  const domain = entityId.split('.')[0] || '';
  const dc = (deviceClass || '').toLowerCase();
  const id = entityId.toLowerCase();
  if (domain === 'light') return /ceiling|pendant|spot|downlight/.test(id) ? 'ceiling_light' : 'floor_lamp';
  if (domain === 'fan') return /ceiling/.test(id) ? 'ceiling_fan' : 'standing_fan';
  if (domain === 'media_player') return dc === 'speaker' || /speaker|sonos|echo|homepod|nest_audio/.test(id) ? 'speaker' : 'tv';
  if (domain === 'remote') return 'tv';
  if (domain === 'vacuum') return 'robot_vacuum';
  if (domain === 'lock') return 'door';
  if (domain === 'cover') return dc === 'door' || dc === 'garage' || dc === 'gate' ? 'door' : 'window_blind';
  if (domain === 'binary_sensor' && (dc === 'door' || dc === 'garage_door' || dc === 'opening')) return 'door';
  if (domain === 'binary_sensor' && dc === 'window') return 'window_blind';
  if (/washer|washing|dryer|laundry/.test(id)) return 'washer';
  if (/fridge|refrigerator|freezer/.test(id)) return 'fridge';
  if (/bin|waste|trash|garbage|recycl|rubbish|refuse/.test(id)) return 'bin';
  return null;
}

/** Floor finishes, in picker order ('plan' = the plan picture). */
export const FLOOR_MATERIALS: FloorplanFloorMaterial[] = [
  'plan',
  'plain',
  'wood',
  'light_wood',
  'dark_wood',
  'herringbone',
  'tile',
  'marble',
  'carpet',
  'concrete',
];
/** Wall finishes, in picker order. */
export const WALL_MATERIALS: FloorplanWallMaterial[] = [
  'paint',
  'plaster',
  'brick',
  'stone',
  'wood_panel',
  'concrete',
  'glass',
];
/** English names for the finishes (translated under editor.floorplan.mat_<kind>). */
export const FINISH_LABELS: Record<string, string> = {
  plan: 'Plan picture',
  plain: 'Plain color',
  wood: 'Wood',
  light_wood: 'Light wood',
  dark_wood: 'Dark wood',
  herringbone: 'Herringbone',
  tile: 'Tile',
  marble: 'Marble',
  carpet: 'Carpet',
  concrete: 'Concrete',
  paint: 'Paint',
  plaster: 'Plaster',
  brick: 'Brick',
  stone: 'Stone',
  wood_panel: 'Wood panels',
  glass: 'Glass',
};
