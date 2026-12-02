import type { HomeAssistant } from '../ha/types';

/**
 * Home Assistant 2026.11 serves integration logos at /api/brands/... and add-on icons at
 * /api/hassio/... behind sign-in, so a plain <img src> gets a 403 and shows a broken image
 * (e.g. update.* entity pictures). HA's own frontend signs these paths; this helper does the
 * same for Ultra Card: when such an image fails, it asks HA for a signed path and swaps it in.
 */

const SIGN_EXPIRES_S = 24 * 60 * 60;
const REUSE_MS = 23 * 60 * 60 * 1000;

interface CacheEntry {
  at: number;
  url?: string;
  pending?: Promise<string | undefined>;
}

const cache = new Map<string, CacheEntry>();

/** Path + query of an HA API image URL that still needs signing, or undefined. */
export function unsignedApiPath(url: string | undefined | null, base?: string): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  let parsed: URL;
  try {
    const origin = base || (typeof location !== 'undefined' ? location.href : 'http://localhost/');
    parsed = new URL(url, origin);
    const baseOrigin = new URL(origin).origin;
    if (parsed.origin !== baseOrigin) return undefined;
  } catch {
    return undefined;
  }
  if (!parsed.pathname.startsWith('/api/')) return undefined;
  if (parsed.searchParams.has('authSig') || parsed.searchParams.has('token')) return undefined;
  return parsed.pathname + parsed.search;
}

/** Signed URL from the cache, if one was already fetched for this picture. */
export function cachedSignedImageUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const entry = cache.get(url);
  if (entry?.url && Date.now() - entry.at < REUSE_MS) return entry.url;
  return undefined;
}

/** Ask HA to sign an API image path. Resolves to undefined when it can't. */
export function signImageUrl(
  hass: HomeAssistant | undefined,
  url: string,
  base?: string
): Promise<string | undefined> {
  const cached = cachedSignedImageUrl(url);
  if (cached) return Promise.resolve(cached);
  const existing = cache.get(url);
  if (existing?.pending) return existing.pending;

  const path = unsignedApiPath(url, base);
  const callWS = (hass as any)?.callWS;
  if (!path || typeof callWS !== 'function') return Promise.resolve(undefined);

  const pending = (async () => {
    try {
      const res = await callWS.call(hass, {
        type: 'auth/sign_path',
        path,
        expires: SIGN_EXPIRES_S,
      });
      if (!res?.path) return undefined;
      const signed =
        typeof (hass as any).hassUrl === 'function' ? (hass as any).hassUrl(res.path) : res.path;
      cache.set(url, { at: Date.now(), url: signed });
      return signed as string;
    } catch {
      cache.delete(url);
      return undefined;
    }
  })();
  cache.set(url, { at: Date.now(), pending });
  return pending;
}

const inflight = new WeakMap<HTMLImageElement, Array<() => void>>();

/**
 * Retry a broken HA API image through a signed path. Returns true when a retry is running
 * (callers should not show their own error state yet); `onFail` runs if signing fails.
 * Safe to call from several error handlers for the same image.
 */
export function retryWithSignedPath(
  img: HTMLImageElement,
  hass: HomeAssistant | undefined,
  onFail?: () => void
): boolean {
  if (img.dataset.ucSigned === 'done') return false;
  const waiting = inflight.get(img);
  if (waiting) {
    if (onFail) waiting.push(onFail);
    return true;
  }
  const src = img.getAttribute('src') || '';
  if (!unsignedApiPath(src, img.baseURI)) return false;
  const fails: Array<() => void> = onFail ? [onFail] : [];
  inflight.set(img, fails);
  void signImageUrl(hass, src, img.baseURI).then(signed => {
    inflight.delete(img);
    img.dataset.ucSigned = 'done';
    if (signed && img.getAttribute('src') === src) {
      img.src = signed;
    } else {
      fails.forEach(f => f());
    }
  });
  return true;
}

/**
 * Listen (capture phase) for broken <img> elements inside `root` and retry HA API images
 * through a signed path. Returns a function that removes the listener.
 */
export function installAuthImageFallback(
  root: EventTarget,
  getHass: () => HomeAssistant | undefined
): () => void {
  const onError = (ev: Event) => {
    const img = ev.target;
    if (img instanceof HTMLImageElement) retryWithSignedPath(img, getHass());
  };
  root.addEventListener('error', onError, true);
  return () => root.removeEventListener('error', onError, true);
}

/** Test hook. */
export function _clearAuthImageCache(): void {
  cache.clear();
}
