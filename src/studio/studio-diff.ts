/**
 * UC Studio – "What changed": the differences between the published dashboard
 * and the draft, as a short list a person can read, each with its own undo.
 *
 * Every item's `revert` takes the CURRENT draft and gives it back with only
 * that change undone. After one revert the list is worked out again, so items
 * never act on indexes that a previous undo shifted.
 */
import { getAt, insertAt, removeAt, setAt, type ConfigPath, type Loose } from './studio-config';

export type ChangeKind = 'added' | 'removed' | 'changed' | 'moved' | 'settings';

export interface StudioChange {
  id: string;
  kind: ChangeKind;
  /** Which page it is on (view index), or -1 for dashboard-wide settings. */
  view: number;
  /** What it is about: 'card', 'section', 'page' or 'dashboard'. */
  what: 'card' | 'section' | 'page' | 'dashboard';
  /** The card or section config the item is about, for its name. */
  subject?: Loose;
  /** Section number (0-based) when the item lives in a section. */
  section?: number | undefined;
  revert: (draft: Loose) => Loose;
}

const json = (v: unknown): string => JSON.stringify(v ?? null);

/** Copy only the fields of `from` that are not `skip` onto `to` (others kept). */
function withOwnFields(to: Loose, from: Loose, skip: string[]): Loose {
  const next: Loose = {};
  for (const [k, v] of Object.entries(from ?? {})) if (!skip.includes(k)) next[k] = v;
  for (const k of skip) if (to && k in to) next[k] = to[k];
  return next;
}

function sameOwnFields(a: Loose, b: Loose, skip: string[]): boolean {
  const strip = (o: Loose): Loose => {
    const copy: Loose = { ...(o ?? {}) };
    for (const k of skip) delete copy[k];
    return copy;
  };
  return json(strip(a)) === json(strip(b));
}

/** Differences inside one list of cards (a page's cards or a section's cards). */
function diffList(
  out: StudioChange[],
  listPath: ConfigPath,
  pub: Loose[],
  draft: Loose[],
  view: number,
  section: number | undefined,
  what: 'card' | 'section'
): void {
  const id = listPath.join('.');
  if (json(pub) === json(draft)) return;
  if (pub.length === draft.length) {
    const sameSet = json(pub.map(json).sort()) === json(draft.map(json).sort());
    if (sameSet) {
      out.push({
        id: `${id}:order`,
        kind: 'moved',
        view,
        section,
        what,
        revert: d => setAt(d, listPath, pub),
      });
      return;
    }
    pub.forEach((before, i) => {
      if (json(before) === json(draft[i])) return;
      out.push({
        id: `${id}.${i}`,
        kind: 'changed',
        view,
        section: what === 'section' ? i : section,
        what,
        subject: draft[i],
        revert: d => setAt(d, [...listPath, i], before),
      });
    });
    return;
  }
  // Lengths differ: match items by content, the rest were added or removed.
  const left = draft.map(json);
  const pubLeft = pub.map(json);
  const used = new Set<number>();
  const usedPub = new Set<number>();
  pubLeft.forEach((text, i) => {
    const at = left.findIndex((s, j) => !used.has(j) && s === text);
    if (at < 0) return;
    used.add(at);
    usedPub.add(i);
  });
  draft.forEach((card, j) => {
    if (used.has(j)) return;
    const key = left[j];
    out.push({
      id: `${id}+${j}`,
      kind: 'added',
      view,
      section: what === 'section' ? j : section,
      what,
      subject: card,
      revert: d => {
        const list = getAt(d, listPath);
        const at = Array.isArray(list) ? list.findIndex((c: Loose) => json(c) === key) : -1;
        return at >= 0 ? removeAt(d, [...listPath, at]) : d;
      },
    });
  });
  pub.forEach((before, i) => {
    if (usedPub.has(i)) return;
    out.push({
      id: `${id}-${i}`,
      kind: 'removed',
      view,
      section: what === 'section' ? i : section,
      what,
      subject: before,
      revert: d => insertAt(d, listPath, before, i),
    });
  });
}

/** Everything that differs between `published` and `draft`, in page order. */
export function diffDashboards(published: Loose, draft: Loose): StudioChange[] {
  const out: StudioChange[] = [];
  if (json(published) === json(draft)) return out;
  if (!sameOwnFields(published, draft, ['views'])) {
    out.push({
      id: 'dashboard',
      kind: 'settings',
      view: -1,
      what: 'dashboard',
      revert: d => withOwnFields(d, published, ['views']),
    });
  }
  const pubViews: Loose[] = Array.isArray(published?.views) ? published.views : [];
  const views: Loose[] = Array.isArray(draft?.views) ? draft.views : [];
  if (pubViews.length !== views.length) {
    // Pages added or removed: match them by path/title, then by content.
    const key = (v: Loose, i: number): string => String(v?.path ?? v?.title ?? `#${i}`);
    const pubKeys = pubViews.map(key);
    const keys = views.map(key);
    views.forEach((v, i) => {
      const at = pubKeys.indexOf(keys[i]);
      if (at < 0) {
        const k = keys[i];
        out.push({
          id: `views+${k}`,
          kind: 'added',
          view: i,
          what: 'page',
          subject: v,
          revert: d => {
            const list: Loose[] = d?.views ?? [];
            const j = list.findIndex((x, n) => key(x, n) === k);
            return j >= 0 ? removeAt(d, ['views', j]) : d;
          },
        });
      } else diffView(out, i, pubViews[at], v);
    });
    pubViews.forEach((v, i) => {
      if (keys.includes(pubKeys[i])) return;
      out.push({
        id: `views-${pubKeys[i]}`,
        kind: 'removed',
        view: i,
        what: 'page',
        subject: v,
        revert: d => insertAt(d, ['views'], v, i),
      });
    });
    return out;
  }
  views.forEach((v, i) => diffView(out, i, pubViews[i], v));
  return out;
}

function diffView(out: StudioChange[], index: number, pub: Loose, view: Loose): void {
  if (json(pub) === json(view)) return;
  const base: ConfigPath = ['views', index];
  if (!sameOwnFields(pub, view, ['cards', 'sections'])) {
    out.push({
      id: `${base.join('.')}:settings`,
      kind: 'settings',
      view: index,
      what: 'page',
      subject: view,
      revert: d => setAt(d, base, withOwnFields(getAt(d, base), pub, ['cards', 'sections'])),
    });
  }
  const pubCards: Loose[] = Array.isArray(pub?.cards) ? pub.cards : [];
  const cards: Loose[] = Array.isArray(view?.cards) ? view.cards : [];
  diffList(out, [...base, 'cards'], pubCards, cards, index, undefined, 'card');
  const pubSecs: Loose[] = Array.isArray(pub?.sections) ? pub.sections : [];
  const secs: Loose[] = Array.isArray(view?.sections) ? view.sections : [];
  if (pubSecs.length !== secs.length) {
    diffList(out, [...base, 'sections'], pubSecs, secs, index, undefined, 'section');
    return;
  }
  secs.forEach((sec, s) => {
    const before = pubSecs[s];
    if (json(before) === json(sec)) return;
    const path: ConfigPath = [...base, 'sections', s];
    if (!sameOwnFields(before, sec, ['cards'])) {
      out.push({
        id: `${path.join('.')}:settings`,
        kind: 'settings',
        view: index,
        section: s,
        what: 'section',
        subject: sec,
        revert: d => setAt(d, path, withOwnFields(getAt(d, path), before, ['cards'])),
      });
    }
    diffList(
      out,
      [...path, 'cards'],
      Array.isArray(before?.cards) ? before.cards : [],
      Array.isArray(sec?.cards) ? sec.cards : [],
      index,
      s,
      'card'
    );
  });
}
