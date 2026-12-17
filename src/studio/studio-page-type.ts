/**
 * Page layouts in UC Studio: which kind a page is, and turning one kind
 * into another without losing a card.
 */
import { parseViewLayoutStore } from '../freespace/uc-freespace-config';

type Loose = any; // eslint-disable-line @typescript-eslint/no-explicit-any

export const FREESPACE_VIEW = 'custom:ultra-freespace-view';

export type PageKind = 'sections' | 'masonry' | 'sidebar' | 'panel' | 'freespace';

/** The layouts Home Assistant offers, in the order its own editor lists them. */
export const PAGE_KINDS: PageKind[] = ['sections', 'masonry', 'sidebar', 'panel', 'freespace'];

export function pageKind(view: Loose): PageKind {
  const type = view?.type;
  if (type === FREESPACE_VIEW) return 'freespace';
  if (type === 'sections') return 'sections';
  if (type === 'sidebar' || type === 'panel' || type === 'masonry') return type;
  if (!type && Array.isArray(view?.sections)) return 'sections';
  return 'masonry';
}

/** Options that only mean something on one kind of page. */
const SECTIONS_ONLY = [
  'sections',
  'max_columns',
  'dense_section_placement',
  'top_margin',
  'header',
  'badges',
];
const FREESPACE_ONLY = ['freespace'];

/**
 * Every card of a page in reading order. A FreeSpace page's cards are
 * sorted top to bottom, then left to right, and lose their placement.
 */
export function pageCards(view: Loose): Loose[] {
  const kind = pageKind(view);
  if (kind === 'sections') {
    const out: Loose[] = [];
    for (const section of Array.isArray(view?.sections) ? view.sections : []) {
      for (const card of Array.isArray(section?.cards) ? section.cards : []) out.push(card);
    }
    if (Array.isArray(view?.cards)) out.push(...view.cards);
    return out;
  }
  const cards: Loose[] = Array.isArray(view?.cards) ? view.cards : [];
  if (kind !== 'freespace') return cards.slice();
  return cards
    .map((card, i) => {
      const at = parseViewLayoutStore(card?.view_layout).desktop;
      return { card, i, y: at?.y ?? Infinity, x: at?.x ?? 0 };
    })
    .sort((a, b) => (Math.abs(a.y - b.y) < 24 ? a.x - b.x : a.y - b.y) || a.i - b.i)
    .map(({ card }) => {
      if (!card || typeof card !== 'object') return card;
      const copy = { ...card };
      delete copy.view_layout;
      return copy;
    });
}

/**
 * The same page as another kind (not FreeSpace: Studio measures the cards
 * on screen for that). Name, icon, path, theme, background stay.
 */
export function convertPage(view: Loose, target: Exclude<PageKind, 'freespace'>): Loose {
  const from = pageKind(view);
  if (from === target) return view;
  const cards = pageCards(view);
  const next: Loose = { ...view };
  for (const key of [...SECTIONS_ONLY, ...FREESPACE_ONLY]) delete next[key];
  delete next.cards;
  if (target === 'sections') {
    next.type = 'sections';
    next.sections = [{ type: 'grid', cards }];
  } else {
    if (target === 'masonry') delete next.type;
    else next.type = target;
    next.cards = cards;
  }
  return next;
}

/** Home Assistant's screen sizes for card and section visibility. */
export type ScreenSize = 'mobile' | 'tablet' | 'desktop' | 'wide';
export const SCREEN_SIZES: ScreenSize[] = ['mobile', 'tablet', 'desktop', 'wide'];
const SIZE_FROM = [0, 768, 1024, 1280, Infinity];

function sizeQuery(size: ScreenSize): string {
  const i = SCREEN_SIZES.indexOf(size);
  const min = SIZE_FROM[i];
  const max = SIZE_FROM[i + 1];
  return `(min-width: ${min}px)` + (max !== Infinity ? ` and (max-width: ${max - 1}px)` : '');
}

/** The media query Home Assistant writes for these sizes. */
export function screenQuery(sizes: ScreenSize[]): string {
  return SCREEN_SIZES.filter(s => sizes.includes(s))
    .map(sizeQuery)
    .join(', ');
}

/** Sizes a media query stands for, or null when it is not one Home Assistant writes. */
export function screenSizesOf(query: unknown): ScreenSize[] | null {
  if (typeof query !== 'string' || !query.trim()) return null;
  const parts = query.split(',').map(p => p.trim());
  const out: ScreenSize[] = [];
  for (const part of parts) {
    const size = SCREEN_SIZES.find(s => sizeQuery(s) === part);
    if (!size) return null;
    out.push(size);
  }
  return out;
}
