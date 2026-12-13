import type { HomeAssistant } from '../ha/types';

/**
 * Targets a Light preset can point at. `entities` is the original list of
 * picked lights; `areas` and `labels` are Home Assistant area / label ids whose
 * lights are looked up live, so lights added to that area or label later are
 * picked up without editing the card.
 */
export interface LightTargetSpec {
  entities?: string[] | undefined;
  areas?: string[] | undefined;
  labels?: string[] | undefined;
}

interface RegistryEntity {
  entity_id?: string;
  area_id?: string | null;
  device_id?: string | null;
  labels?: string[];
  hidden?: boolean;
  hidden_by?: string | null;
  entity_category?: string | null;
}

interface RegistryHass {
  entities?: Record<string, RegistryEntity>;
  devices?: Record<string, { area_id?: string | null; labels?: string[] }>;
  areas?: Record<string, { labels?: string[] }>;
  states?: Record<string, unknown>;
}

const cleanList = (list: unknown): string[] =>
  Array.isArray(list) ? list.filter((v): v is string => typeof v === 'string' && v !== '') : [];

/** True when the preset has anything to control (entities, areas or labels). */
export function hasLightTargets(spec: LightTargetSpec | undefined): boolean {
  if (!spec) return false;
  return (
    cleanList(spec.entities).length > 0 ||
    cleanList(spec.areas).length > 0 ||
    cleanList(spec.labels).length > 0
  );
}

/** Entity's own area wins; otherwise the area of its device (HA's rule). */
function entityAreaId(h: RegistryHass, reg: RegistryEntity): string | undefined {
  if (reg.area_id) return reg.area_id;
  if (reg.device_id) return h.devices?.[reg.device_id]?.area_id || undefined;
  return undefined;
}

/**
 * Labels count when they sit on the entity, its device, or its area, the same
 * way a Home Assistant `label_id` service target expands.
 */
function entityHasLabel(h: RegistryHass, reg: RegistryEntity, labels: Set<string>): boolean {
  const hit = (list?: string[]) => Array.isArray(list) && list.some(l => labels.has(l));
  if (hit(reg.labels)) return true;
  if (reg.device_id && hit(h.devices?.[reg.device_id]?.labels)) return true;
  const areaId = entityAreaId(h, reg);
  return !!(areaId && hit(h.areas?.[areaId]?.labels));
}

/**
 * Lights in the given areas or carrying the given labels. Like Home Assistant's
 * own area/label targets, hidden entities and config/diagnostic entities are
 * skipped, and only lights that currently exist in the state machine count.
 */
export function lightsForAreasAndLabels(
  hass: HomeAssistant | undefined,
  areas: string[] | undefined,
  labels: string[] | undefined
): string[] {
  const areaSet = new Set(cleanList(areas));
  const labelSet = new Set(cleanList(labels));
  if (!hass || (areaSet.size === 0 && labelSet.size === 0)) return [];

  const h = hass as unknown as RegistryHass;
  const registry = h.entities;
  if (!registry) return [];

  const out: string[] = [];
  for (const [entityId, reg] of Object.entries(registry)) {
    if (!entityId.startsWith('light.') || !reg) continue;
    if (reg.hidden || reg.hidden_by || reg.entity_category) continue;
    if (!h.states?.[entityId]) continue;

    const areaId = areaSet.size > 0 ? entityAreaId(h, reg) : undefined;
    const inArea = !!areaId && areaSet.has(areaId);
    if (inArea || (labelSet.size > 0 && entityHasLabel(h, reg, labelSet))) {
      out.push(entityId);
    }
  }
  return out.sort();
}

/**
 * Every light a preset controls: the picked entities first (run through
 * `resolve` so $variables become real ids), then any extra lights from its
 * areas and labels. Duplicates are removed.
 */
export function resolveLightTargets(
  spec: LightTargetSpec | undefined,
  hass: HomeAssistant | undefined,
  resolve?: (entity: string) => string | undefined
): string[] {
  if (!spec) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (id: string | undefined) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push(id);
  };
  for (const raw of cleanList(spec.entities)) push(resolve ? resolve(raw) || raw : raw);
  for (const id of lightsForAreasAndLabels(hass, spec.areas, spec.labels)) push(id);
  return out;
}
