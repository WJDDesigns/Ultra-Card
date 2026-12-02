// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  unsignedApiPath,
  signImageUrl,
  cachedSignedImageUrl,
  installAuthImageFallback,
  _clearAuthImageCache,
} from '../uc-auth-image';

const BASE = 'http://ha.local:8123/lovelace/0';

describe('uc-auth-image', () => {
  beforeEach(() => _clearAuthImageCache());

  it('flags same-origin /api/ pictures that are not signed', () => {
    expect(unsignedApiPath('/api/brands/integration/peloton/icon.png', BASE)).toBe(
      '/api/brands/integration/peloton/icon.png'
    );
    expect(unsignedApiPath('/api/brands/integration/x/icon.png?placeholder=no', BASE)).toBe(
      '/api/brands/integration/x/icon.png?placeholder=no'
    );
    expect(unsignedApiPath('/api/image_proxy/image.a?token=abc', BASE)).toBeUndefined();
    expect(unsignedApiPath('/api/x?authSig=abc', BASE)).toBeUndefined();
    expect(unsignedApiPath('https://example.com/api/x.png', BASE)).toBeUndefined();
    expect(unsignedApiPath('/local/pic.png', BASE)).toBeUndefined();
  });

  it('signs once and caches the result', async () => {
    const callWS = vi.fn().mockResolvedValue({ path: '/api/brands/x.png?authSig=s' });
    const hass = { callWS } as any;
    const a = await signImageUrl(hass, '/api/brands/x.png', BASE);
    const b = await signImageUrl(hass, '/api/brands/x.png', BASE);
    expect(a).toBe('/api/brands/x.png?authSig=s');
    expect(b).toBe(a);
    expect(callWS).toHaveBeenCalledTimes(1);
    expect(callWS.mock.calls[0][0]).toMatchObject({ type: 'auth/sign_path', path: '/api/brands/x.png' });
    expect(cachedSignedImageUrl('/api/brands/x.png')).toBe(a);
  });

  it('swaps a broken image for the signed path', async () => {
    const callWS = vi.fn().mockResolvedValue({ path: '/api/brands/p.png?authSig=s' });
    const root = document.createElement('div');
    document.body.appendChild(root);
    const off = installAuthImageFallback(root, () => ({ callWS }) as any);
    const img = document.createElement('img');
    img.setAttribute('src', '/api/brands/p.png');
    root.appendChild(img);
    img.dispatchEvent(new Event('error'));
    await new Promise(r => setTimeout(r, 0));
    expect(img.getAttribute('src')).toBe('/api/brands/p.png?authSig=s');
    // A second failure does not loop.
    img.dispatchEvent(new Event('error'));
    expect(callWS).toHaveBeenCalledTimes(1);
    off();
  });
});

describe('retryWithSignedPath', () => {
  beforeEach(() => _clearAuthImageCache());

  it('holds back the caller error state until signing fails', async () => {
    const { retryWithSignedPath } = await import('../uc-auth-image');
    const callWS = vi.fn().mockRejectedValue(new Error('no'));
    const img = document.createElement('img');
    img.setAttribute('src', '/api/brands/q.png');
    const fail = vi.fn();
    expect(retryWithSignedPath(img, { callWS } as any, fail)).toBe(true);
    // A second handler for the same failure joins the same retry.
    const fail2 = vi.fn();
    expect(retryWithSignedPath(img, { callWS } as any, fail2)).toBe(true);
    await new Promise(r => setTimeout(r, 0));
    expect(fail).toHaveBeenCalledTimes(1);
    expect(fail2).toHaveBeenCalledTimes(1);
    expect(callWS).toHaveBeenCalledTimes(1);
    // After one attempt, later errors are the caller's to show.
    expect(retryWithSignedPath(img, { callWS } as any, fail)).toBe(false);
  });

  it('returns false for images that are not HA API paths', async () => {
    const { retryWithSignedPath } = await import('../uc-auth-image');
    const img = document.createElement('img');
    img.setAttribute('src', 'https://example.com/a.png');
    expect(retryWithSignedPath(img, {} as any)).toBe(false);
  });
});
