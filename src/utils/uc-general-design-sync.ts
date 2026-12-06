import type { CardModule } from '../types';

/**
 * Style keys that a module's General tab and the Design tab both write to the
 * same place (top-level on the module). The Design tab can also hold its own
 * copy in `design` (or `design.base` when responsive), and that copy wins at
 * render time, so a later General edit looked like it did nothing.
 */
export const GENERAL_DESIGN_SHARED_KEYS: ReadonlySet<string> = new Set([
  'color',
  'font_size',
  'font_family',
  'font_weight',
  'line_height',
  'letter_spacing',
  'text_align',
  'background_color',
  'border_radius',
]);

/**
 * Gives each shared style one home: when a General tab edit sets one of the
 * shared keys, the Design tab's desktop copy of that key is dropped so the new
 * value shows. Per-device overrides (design.mobile etc.) are kept on purpose.
 * Returns `updates` unchanged when nothing needs dropping.
 */
export function syncGeneralEditWithDesign(
  module: CardModule | undefined,
  updates: Partial<CardModule>
): Partial<CardModule> {
  if (!module || !updates) return updates;
  const design = (module as any).design as Record<string, any> | undefined;
  if (!design || typeof design !== 'object') return updates;
  if ((updates as any).design !== undefined) return updates;

  const touched = Object.keys(updates).filter(k => GENERAL_DESIGN_SHARED_KEYS.has(k));
  if (!touched.length) return updates;

  let next: Record<string, any> | null = null;
  for (const key of touched) {
    const inFlat = design[key] !== undefined;
    const inBase = design.base && typeof design.base === 'object' && design.base[key] !== undefined;
    if (!inFlat && !inBase) continue;
    if (!next) next = { ...design, ...(design.base ? { base: { ...design.base } } : {}) };
    if (inFlat) delete next[key];
    if (inBase) delete next.base[key];
  }
  if (!next) return updates;
  if (next.base && Object.keys(next.base).length === 0) delete next.base;
  return { ...updates, design: Object.keys(next).length ? next : undefined } as Partial<CardModule>;
}
