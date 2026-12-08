/**
 * Guarded patch of Home Assistant's view editor so FreeSpace appears in the
 * Layout dropdown (same approach as thomasloven/lovelace-layout-card).
 *
 * Only affects discoverability: YAML `type: custom:ultra-freespace-view` always
 * works. Failures are swallowed so a HA schema change never breaks the card.
 */

import { localize } from '../localize/localize';
import { ucFreeSpaceSettingsService } from '../services/uc-freespace-settings-service';
import { BREAKPOINT_SPECS, type FreeSpaceBreakpoint } from './uc-freespace-breakpoints';
import { DEFAULT_GRID, DEFAULT_MIN_HEIGHT, FREESPACE_VIEW_TYPE } from './types';

const FREESPACE_OPTION = {
  value: FREESPACE_VIEW_TYPE,
  label: 'FreeSpace (Ultra Card)',
};

function lang(): string {
  const ha = document.querySelector('home-assistant') as any;
  return ha?.hass?.locale?.language ?? 'en';
}

function t(key: string, fallback: string): string {
  return localize(`freespace.${key}`, lang(), fallback);
}

function bpLabel(bp: FreeSpaceBreakpoint): string {
  const name = t(`bp_${bp}`, BREAKPOINT_SPECS[bp].label);
  return bp === 'phone' ? name : `${name} (≥ ${BREAKPOINT_SPECS[bp].minWidth}px)`;
}

function defaultNote(bp: FreeSpaceBreakpoint): string {
  return t('editor_default', 'Default {value}.').replace(
    '{value}',
    String(BREAKPOINT_SPECS[bp].canvasWidth)
  );
}

/**
 * Background fields use generic names (`image`, `color`, …), so they are
 * matched by a marker on the schema entry, never by name alone, to avoid
 * relabelling Home Assistant's own fields.
 */
const BG_MARK = '__ucFreeSpaceBg';

function backgroundLabel(name: string): string | undefined {
  switch (name) {
    case 'background':
      return t('editor_background', 'Canvas background');
    case 'image':
      return t('editor_bg_image', 'Image');
    case 'images':
      return t('editor_bg_images', 'Image per screen size (optional)');
    case 'laptop':
    case 'tablet':
    case 'phone':
      return bpLabel(name);
    case 'color':
      return t('editor_bg_color', 'Color');
    case 'size':
      return t('editor_bg_size', 'Image size');
    case 'position':
      return t('editor_bg_position', 'Image position');
    case 'opacity':
      return t('editor_bg_opacity', 'Image opacity (%)');
    default:
      return undefined;
  }
}

function backgroundHelper(name: string): string | undefined {
  switch (name) {
    case 'background':
      return t(
        'editor_background_help',
        'Drawn behind the cards and moves and scales with them, for floorplans or photos. For a wallpaper behind the whole view, use the view’s own Background setting.'
      );
    case 'image':
      return t(
        'editor_bg_image_help',
        'Upload an image or pick one from Media. A URL set in YAML, like /local/floorplan.png, keeps working.'
      );
    case 'images':
      return t('editor_bg_images_help', 'Screen sizes left empty use the image above.');
    case 'color':
      return t(
        'editor_bg_color_help',
        'Pick a theme color, or type any CSS color or gradient, e.g. #1c1c1c or linear-gradient(#123, #345).'
      );
    default:
      return undefined;
  }
}

function label(name: string): string | undefined {
  switch (name) {
    case 'freespace':
      return t('editor_section', 'FreeSpace view specific settings');
    case 'fs_group_size':
      return t('editor_group_size', 'Canvas size');
    case 'fs_group_layout':
      return t('editor_group_layout', 'Layout');
    case 'desktop':
    case 'laptop':
    case 'tablet':
    case 'phone':
      return bpLabel(name);
    case 'min_height':
      return t('editor_min_height_label', 'Minimum height');
    case 'grid':
      return t('editor_grid_label', 'Snap grid (px)');
    case 'narrow':
      return t('editor_narrow_label', 'Phones without their own layout');
    case 'fit':
      return t('editor_fit', 'Fit');
    default:
      return undefined;
  }
}

function helper(name: string): string | undefined {
  switch (name) {
    case 'desktop':
      return `${t('editor_desktop_width_help', 'Width you design at.')} ${defaultNote('desktop')}`;
    case 'laptop':
    case 'tablet':
    case 'phone':
      return defaultNote(name);
    case 'min_height':
      return t('editor_min_height_help2', 'The canvas grows with your cards. Default {value}.').replace(
        '{value}',
        String(DEFAULT_MIN_HEIGHT)
      );
    case 'grid':
      return t('editor_grid_help2', 'Step that cards move and resize in. 0 turns snapping off.');
    case 'narrow':
      return t(
        'editor_narrow_help2',
        'Stack the cards in one column, or shrink the Desktop layout to fit.'
      );
    case 'fit':
      return t(
        'editor_fit_help',
        'Fit to screen scales the whole layout up or down so it fills the screen without scrolling, for wall tablets.'
      );
    default:
      return undefined;
  }
}

let installed = false;

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/**
 * The media picker expects `{ media_content_id }`; older FreeSpace views (and
 * YAML) store a plain URL. Show those in the picker the way the Picture card
 * editor does. The view reads either form.
 */
export function viewConfigForEditor(config: unknown): unknown {
  if (!isObj(config) || config.type !== FREESPACE_VIEW_TYPE) return config;
  const fs = isObj(config.freespace) ? config.freespace : undefined;
  const bg = fs?.background;
  if (!fs || !isObj(bg)) return config;
  const wrap = (v: unknown) => (typeof v === 'string' && v.trim() ? { media_content_id: v.trim() } : v);
  const images = isObj(bg.images)
    ? Object.fromEntries(Object.entries(bg.images).map(([k, v]) => [k, wrap(v)]))
    : bg.images;
  const nextBg = { ...bg, image: wrap(bg.image), ...(images !== undefined ? { images } : {}) };
  if (nextBg.image === undefined) delete nextBg.image;
  return { ...config, freespace: { ...fs, background: nextBg } };
}

function findTypeSelector(schema: unknown[]): any | undefined {
  return schema.find(
    (e: any) => e && typeof e === 'object' && e.name === 'type' && e.selector?.select?.options
  );
}

function numberSelector(min: number, max: number) {
  return {
    number: {
      min,
      max,
      mode: 'box',
      step: 1,
    },
  };
}

/** Marks our own (non-background) fields, so HA's fields keep their labels. */
const FS_MARK = '__ucFreeSpaceField';

function fsField(entry: Record<string, unknown>): Record<string, unknown> {
  return { ...entry, [FS_MARK]: true };
}

/**
 * The FreeSpace section of the view dialog, in three groups: Canvas size,
 * Layout, Canvas background. Every nested group has a form type: Home
 * Assistant 2026.12 renders nothing for an untyped { name, schema } entry.
 * The outer expandable carries `freespace`; the groups inside are flattened
 * so their fields stay directly under it.
 */
function buildFreeSpaceExpandable(): Record<string, unknown> {
  const width = (bp: FreeSpaceBreakpoint, max: number) =>
    fsField({ name: bp, default: BREAKPOINT_SPECS[bp].canvasWidth, selector: numberSelector(280, max) });
  return fsField({
    name: 'freespace',
    type: 'expandable',
    expanded: true,
    visible: { field: 'type', value: FREESPACE_VIEW_TYPE },
    schema: [
      fsField({
        name: 'fs_group_size',
        type: 'expandable',
        flatten: true,
        expanded: true,
        schema: [
          fsField({
            name: 'canvas_widths',
            type: 'grid',
            column_min_width: '160px',
            schema: [width('desktop', 4000), width('laptop', 4000), width('tablet', 2000), width('phone', 1000)],
          }),
          fsField({ name: 'min_height', default: DEFAULT_MIN_HEIGHT, selector: numberSelector(200, 8000) }),
        ],
      }),
      fsField({
        name: 'fs_group_layout',
        type: 'expandable',
        flatten: true,
        expanded: true,
        schema: [
          fsField({
            name: 'fit',
            default: 'width',
            selector: {
              select: {
                mode: 'dropdown',
                options: [
                  { value: 'width', label: t('editor_fit_width', 'Fit width, scroll down (default)') },
                  { value: 'screen', label: t('editor_fit_screen', 'Fit to screen (no scrolling)') },
                ],
              },
            },
          }),
          fsField({
            name: 'narrow',
            default: 'stack',
            selector: {
              select: {
                mode: 'dropdown',
                options: [
                  { value: 'stack', label: t('editor_narrow_stack', 'Stack cards (recommended)') },
                  { value: 'scale', label: t('editor_narrow_scale', 'Keep scaled artboard') },
                ],
              },
            },
          }),
          fsField({ name: 'grid', default: DEFAULT_GRID, selector: numberSelector(0, 64) }),
        ],
      }),
      buildBackgroundSchema(),
    ],
  });
}

function bgField(entry: Record<string, unknown>): Record<string, unknown> {
  return { ...entry, [BG_MARK]: true };
}

/**
 * Home Assistant's media picker with upload (same as the Picture card), so an
 * image can be uploaded or picked from Media instead of typing a URL.
 */
const IMAGE_SELECTOR = { media: { accept: ['image/*'], image_upload: true, clearable: true } };

function buildBackgroundSchema(): Record<string, unknown> {
  return bgField({
    name: 'background',
    type: 'expandable',
    schema: [
      bgField({ name: 'image', selector: IMAGE_SELECTOR }),
      bgField({
        name: 'size',
        default: 'fit_width',
        selector: {
          select: {
            mode: 'dropdown',
            options: [
              { value: 'fit_width', label: t('editor_bg_size_fit_width', 'Fit canvas width') },
              { value: 'cover', label: t('editor_bg_size_cover', 'Cover') },
              { value: 'contain', label: t('editor_bg_size_contain', 'Contain') },
              { value: 'stretch', label: t('editor_bg_size_stretch', 'Stretch') },
              { value: 'repeat', label: t('editor_bg_size_repeat', 'Tile') },
              { value: 'original', label: t('editor_bg_size_original', 'Original size') },
            ],
          },
        },
      }),
      bgField({
        name: 'position',
        default: 'top center',
        selector: {
          select: {
            mode: 'dropdown',
            options: ['top left', 'top center', 'top right', 'center', 'bottom center'].map(v => ({
              value: v,
              label: v,
            })),
          },
        },
      }),
      bgField({
        name: 'opacity',
        default: 100,
        selector: { number: { min: 0, max: 100, mode: 'slider', step: 5 } },
      }),
      // Theme colours from the list, or type any CSS colour or gradient.
      bgField({ name: 'color', selector: { ui_color: {} } }),
      bgField({
        name: 'images',
        type: 'expandable',
        schema: (['laptop', 'tablet', 'phone'] as const).map(bp =>
          bgField({ name: bp, selector: IMAGE_SELECTOR })
        ),
      }),
    ],
  });
}

/**
 * Wrap an editor instance's `_schema` so FreeSpace is listed when discoverable.
 * Called from firstUpdated (or immediately if already updated).
 */
function patchEditorInstance(editor: any): void {
  if (!editor || editor.__ucFreeSpacePatched) return;
  editor.__ucFreeSpacePatched = true;

  const original = editor._schema;
  if (typeof original !== 'function') return;

  editor._schema = function ucFreeSpaceSchema(...args: unknown[]) {
    const retval = original.apply(this, args);
    if (!Array.isArray(retval)) return retval;

    try {
      const ha = document.querySelector('home-assistant') as any;
      const hass = ha?.hass;
      if (!ucFreeSpaceSettingsService.isDiscoverable(hass)) {
        return retval;
      }

      const typeSelector = findTypeSelector(retval);
      if (!typeSelector) return retval;

      const options: any[] = typeSelector.selector.select.options;
      if (!options.find((o: any) => o?.value === FREESPACE_VIEW_TYPE)) {
        options.push({ ...FREESPACE_OPTION });
      }

      if (!retval.find((e: any) => e?.name === 'freespace' || e?.name === 'freespace_specifics')) {
        retval.push(buildFreeSpaceExpandable());
      }
    } catch {
      // Schema shape changed; leave HA's schema alone.
    }
    return retval;
  };

  // Labels / helpers for our custom schema names
  const origLabel = editor._computeLabel?.bind(editor);
  editor._computeLabel = (schema: { name?: string; [BG_MARK]?: boolean; [FS_MARK]?: boolean }) => {
    const ours = schema?.name
      ? schema[BG_MARK]
        ? backgroundLabel(schema.name)
        : schema[FS_MARK]
          ? label(schema.name)
          : undefined
      : undefined;
    if (ours) return ours;
    return origLabel?.(schema) ?? schema?.name;
  };
  const origHelper = editor._computeHelper?.bind(editor);
  editor._computeHelper = (schema: { name?: string; [BG_MARK]?: boolean; [FS_MARK]?: boolean }) => {
    const ours = schema?.name
      ? schema[BG_MARK]
        ? backgroundHelper(schema.name)
        : schema[FS_MARK]
          ? helper(schema.name)
          : undefined
      : undefined;
    if (ours) return ours;
    return origHelper?.(schema);
  };

  try {
    editor.requestUpdate?.();
  } catch {
    // ignore
  }
}

/** Install the hui-view-editor patch once. Idempotent and safe if HA is absent. */
export function installFreeSpaceViewEditorPatch(): void {
  if (installed || typeof customElements === 'undefined') return;
  installed = true;

  const hook = () => {
    try {
      const Ctor = customElements.get('hui-view-editor') as any;
      if (!Ctor?.prototype) return;

      // Show plain image URLs in the media picker.
      const configDesc = Object.getOwnPropertyDescriptor(Ctor.prototype, 'config');
      const setConfig = configDesc?.set;
      if (configDesc && setConfig && !Ctor.prototype.__ucFreeSpaceConfigPatched) {
        Ctor.prototype.__ucFreeSpaceConfigPatched = true;
        Object.defineProperty(Ctor.prototype, 'config', {
          ...configDesc,
          set(this: unknown, value: unknown) {
            let next = value;
            try {
              next = viewConfigForEditor(value);
            } catch {
              // Unexpected shape: pass it through untouched.
            }
            setConfig.call(this, next);
          },
        });
      }

      const originalFirstUpdated = Ctor.prototype.firstUpdated;
      Ctor.prototype.firstUpdated = function ucFreeSpaceFirstUpdated(...args: unknown[]) {
        try {
          originalFirstUpdated?.apply(this, args);
        } catch {
          // ignore
        }
        patchEditorInstance(this);
      };

      document.querySelectorAll('hui-view-editor').forEach(el => patchEditorInstance(el));
    } catch {
      // ignore
    }
  };

  if (customElements.get('hui-view-editor')) {
    hook();
  } else {
    customElements.whenDefined('hui-view-editor').then(hook).catch(() => {
      // HA frontend never loaded the editor; fine.
    });
  }
}

/** For tests: the FreeSpace section added to the view editor. */
export const buildFreeSpaceSchemaForTest = (): Record<string, unknown> => buildFreeSpaceExpandable();
