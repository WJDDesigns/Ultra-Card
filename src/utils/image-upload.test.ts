// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getImageUrl } from './image-upload';
import {
  __resetMediaResolverForTests,
  resolveMediaSource,
} from './media-resolver';

function makeHass(callWS: (msg: any) => Promise<any>) {
  return {
    callWS,
    hassUrl: () => 'https://hass.example.com',
  } as any;
}

beforeEach(() => {
  __resetMediaResolverForTests();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('getImageUrl', () => {
  const hass = makeHass(async () => ({ url: '/x.png' }));

  it('returns empty string for empty input', () => {
    expect(getImageUrl(hass, '')).toBe('');
  });

  it('returns absolute http(s) URLs unchanged', () => {
    expect(getImageUrl(hass, 'https://example.com/foo.png')).toBe(
      'https://example.com/foo.png'
    );
    expect(getImageUrl(hass, 'http://example.com/foo.png')).toBe(
      'http://example.com/foo.png'
    );
  });

  it('expands /api/image/serve/<id> paths to /original on hassUrl', () => {
    expect(getImageUrl(hass, '/api/image/serve/abc123')).toBe(
      'https://hass.example.com/api/image/serve/abc123/original'
    );
  });

  it('rewrites /local/, media/local/, /media/local/ to /local/<rel> on hassUrl', () => {
    expect(getImageUrl(hass, '/local/foo.png')).toBe(
      'https://hass.example.com/local/foo.png'
    );
    expect(getImageUrl(hass, 'media/local/foo.png')).toBe(
      'https://hass.example.com/local/foo.png'
    );
    expect(getImageUrl(hass, '/media/local/foo.png')).toBe(
      'https://hass.example.com/local/foo.png'
    );
  });

  it('routes media-source:// URIs through the resolver and returns the resolved URL once cached', async () => {
    const callWS = vi.fn().mockResolvedValue({
      url: '/media/local/photo.png?authSig=token',
    });
    const liveHass = makeHass(callWS);
    const uri = 'media-source://media_source/local/photo.png';

    expect(getImageUrl(liveHass, uri)).toBe('');

    await resolveMediaSource(liveHass, uri);

    expect(getImageUrl(liveHass, uri)).toBe(
      'https://hass.example.com/media/local/photo.png?authSig=token'
    );
    expect(callWS).toHaveBeenCalledTimes(1);
  });

  it('falls back to /local/ rewrite when media-source resolution fails', async () => {
    const callWS = vi.fn().mockRejectedValue(new Error('not registered'));
    const liveHass = makeHass(callWS);
    const uri = 'media-source://media_source/local/photo.png';

    await resolveMediaSource(liveHass, uri);

    expect(getImageUrl(liveHass, uri)).toBe('https://hass.example.com/local/photo.png');
  });
});

describe('uploadImage', () => {
  const json = (status: number, body: unknown) =>
    ({ ok: status < 400, status, statusText: status === 400 ? 'Bad Request' : 'OK', json: async () => body, text: async () => JSON.stringify(body) }) as any;

  it('uploads to the media folder with a target directory and returns its media-source id', async () => {
    const { uploadImage, LOCAL_MEDIA_UPLOAD_URL, LOCAL_MEDIA_UPLOAD_DIR } = await import('./image-upload');
    const fetchWithAuth = vi.fn().mockResolvedValue(json(200, { media_content_id: 'media-source://media_source/local/plan.webp' }));
    const file = new File(['x'], 'plan.webp', { type: 'image/webp' });
    expect(await uploadImage({ fetchWithAuth } as any, file)).toBe('media-source://media_source/local/plan.webp');
    const [url, init] = fetchWithAuth.mock.calls[0];
    expect(url).toBe(LOCAL_MEDIA_UPLOAD_URL);
    expect((init.body as FormData).get('media_content_id')).toBe(LOCAL_MEDIA_UPLOAD_DIR);
    expect((init.body as FormData).get('file')).toBeInstanceOf(File);
  });

  it('keeps a small SVG inline when the media folder is not available', async () => {
    const { uploadImage } = await import('./image-upload');
    const fetchWithAuth = vi.fn().mockResolvedValue(json(404, {}));
    const file = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'plan.svg', { type: 'image/svg+xml' });
    const out = await uploadImage({ fetchWithAuth } as any, file);
    expect(out.startsWith('data:image/svg+xml;base64,')).toBe(true);
    expect(fetchWithAuth).toHaveBeenCalledTimes(1);
    expect(getImageUrl({} as any, out)).toBe(out);
  });

  it('explains the accepted types when the image API rejects a file', async () => {
    const { uploadImage } = await import('./image-upload');
    const fetchWithAuth = vi.fn().mockResolvedValueOnce(json(404, {})).mockResolvedValueOnce(json(400, {}));
    const file = new File(['x'], 'plan.webp', { type: 'image/webp' });
    await expect(uploadImage({ fetchWithAuth } as any, file)).rejects.toThrow(/JPEG, PNG or GIF/);
  });
});

describe('media-source ids from the upload', () => {
  it('drops the "/./" HA adds for the root folder, on upload and when resolving saved configs', async () => {
    const { uploadImage } = await import('./image-upload');
    const fetchWithAuth = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ media_content_id: 'media-source://media_source/local/./plan.svg' }),
    });
    const file = new File(['<svg/>'], 'plan.svg', { type: 'image/svg+xml' });
    expect(await uploadImage({ fetchWithAuth } as any, file)).toBe('media-source://media_source/local/plan.svg');

    const callWS = vi.fn().mockResolvedValue({ url: '/media/local/plan.svg?authSig=x' });
    const hass = makeHass(callWS);
    await resolveMediaSource(hass, 'media-source://media_source/local/./plan.svg');
    expect(callWS).toHaveBeenCalledWith({
      type: 'media_source/resolve_media',
      media_content_id: 'media-source://media_source/local/plan.svg',
    });
    expect(getImageUrl(hass, 'media-source://media_source/local/./plan.svg')).toBe(
      'https://hass.example.com/media/local/plan.svg?authSig=x'
    );
  });
});
