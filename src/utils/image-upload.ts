import type { HomeAssistant } from '../ha/types';
import { getResolvedMediaUrlSync, isMediaSourceUri, normalizeMediaSourceUri } from './media-resolver';
import { UC_DEBUG } from './uc-debug';
import { fetchFromHomeAssistant } from './ha-fetch';

export interface ImageUploadResponse {
  path: string;
  file_id: string;
  success: boolean;
  error?: string | undefined;
  warning?: string | undefined;
}

/**
 * Canonical `accept` string for image upload inputs across Ultra Card.
 *
 * `image/*` is a wildcard that *should* cover every format the browser
 * recognises as an image — but in practice some file pickers (notably iOS
 * Safari, Android intents, certain Linux file managers, and a handful of HA
 * companion-app webviews) only show files whose MIME type they auto-detected,
 * and they sometimes fail to detect modern formats like WebP / AVIF / HEIC /
 * JPEG XL. Listing the MIME types *and* the file extensions explicitly makes
 * every modern image format selectable in every environment.
 *
 * Server-side, Home Assistant's `/api/media_source/local_source/upload` endpoint
 * accepts image, video and audio files (stored under /media), so any image format
 * the browser lets the user pick uploads (needs a "local" media folder).
 *
 * All file pickers (`<ultra-file-picker>`, `renderFileField`, and the few
 * remaining hand-rolled `<input type="file">` elements) reference this
 * constant so they stay in sync.
 */
export const SUPPORTED_IMAGE_ACCEPT = [
  // Broad wildcard — primary filter for browsers that auto-detect MIME types.
  'image/*',
  // Explicit MIME types — belt-and-suspenders for pickers that won't show a
  // file unless its MIME is whitelisted by name.
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/svg+xml',
  'image/bmp',
  'image/tiff',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'image/heic',
  'image/heif',
  'image/jxl',
  'image/apng',
  // Extension fallbacks — some pickers filter purely on extension when the
  // file's MIME isn't reported (common with HEIC/AVIF/JXL on older OSes).
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.avif',
  '.svg',
  '.bmp',
  '.tif',
  '.tiff',
  '.ico',
  '.heic',
  '.heif',
  '.jxl',
  '.apng',
].join(',');

/**
 * Uploads a file to Home Assistant using the best available method.
 * Tries local media source first, falls back to image API if needed.
 * @param hass The Home Assistant object.
 * @param file The file to upload.
 * @returns The path of the uploaded file.
 * @throws An error if all upload methods fail.
 */
/** Home Assistant's media_source upload endpoint and its default folder. */
export const LOCAL_MEDIA_UPLOAD_URL = '/api/media_source/local_source/upload';
export const LOCAL_MEDIA_UPLOAD_DIR = 'media-source://media_source/local/.';
/** Largest SVG kept inline as a data: URL when the media folder can't be used. */
export const SVG_INLINE_MAX_BYTES = 512 * 1024;

function isSvgFile(file: File): boolean {
  return file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}

export async function uploadImage(hass: HomeAssistant, file: File): Promise<string> {
  if (!file) {
    console.error('[UPLOAD] Missing file.');
    throw new Error('No file provided for upload.');
  }
  if (!hass || typeof hass.fetchWithAuth !== 'function') {
    console.error('[UPLOAD] Home Assistant connection is not available.');
    throw new Error('Authentication details are missing.');
  }

  // Uploads always go to this Home Assistant through hass.fetchWithAuth, which
  // adds the login itself. The card never reads or forwards the token.

  // Try the local media folder first (preferred). This is Home Assistant's
  // media_source upload: any image/video/audio type, stored under /media.
  // Before Dec 2026 the card posted to a URL that does not exist, so every
  // upload fell through to the image API, which only takes JPEG/PNG/GIF and
  // rejected SVG and WebP with "Bad Request".
  try {
    UC_DEBUG && console.log('[UPLOAD] Attempting upload to local media source...');
    const formData = new FormData();
    formData.append('media_content_id', LOCAL_MEDIA_UPLOAD_DIR);
    formData.append('file', file);
    const response = await fetchFromHomeAssistant(hass, LOCAL_MEDIA_UPLOAD_URL, {
      method: 'POST',
      body: formData,
    });

    if (response.ok) {
      const result = await response.json();
      const imagePath = normalizeMediaSourceUri(
        result.media_content_id || `media-source://media_source/local/${file.name}`
      );
      UC_DEBUG && console.log(`[UPLOAD] Successfully uploaded to local media source: ${imagePath}`);
      return imagePath;
    } else {
      console.warn(
        `[UPLOAD] Local media source failed (${response.status}), trying fallback method...`
      );
    }
  } catch (error) {
    console.warn('[UPLOAD] Local media source not available, trying fallback method...', error);
  }

  // The image API can't read SVG. A small SVG is stored in the config itself.
  if (isSvgFile(file)) {
    if (file.size <= SVG_INLINE_MAX_BYTES) {
      return await fileToDataUrl(file);
    }
    throw new Error(
      'Upload failed: this SVG is too large to store in the card and the media folder upload did not work. Put it in /config/www and use /local/<name>.svg as the image URL.'
    );
  }

  // Fallback to image API
  try {
    UC_DEBUG && console.log('[UPLOAD] Attempting upload to image API...');
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetchFromHomeAssistant(hass, '/api/image/upload', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(
        `[UPLOAD] Image API upload failed: ${response.status} ${response.statusText}`,
        errorText
      );
      throw new Error(
        response.status === 400
          ? 'Home Assistant only accepts JPEG, PNG or GIF here, and the media folder upload did not work'
          : `Image API upload failed: ${response.statusText}`
      );
    }

    const result = await response.json();
    if (!result || !result.id) {
      console.error(`[UPLOAD] Invalid response from image API: missing id`, result);
      throw new Error(`Invalid response from image API: missing id`);
    }

    const imagePath = `/api/image/serve/${result.id}`;
    UC_DEBUG && console.log(`[UPLOAD] Successfully uploaded to image API: ${imagePath}`);
    return imagePath;
  } catch (error) {
    console.error(`[UPLOAD] All upload methods failed:`, error);
    throw new Error(
      `Upload failed: ${error instanceof Error ? error.message : 'Unknown network error'}`
    );
  }
}

/**
 * Gets the full URL for an uploaded image
 * @param hass - Home Assistant instance
 * @param path - Image path returned from upload
 * @returns Full URL to the image
 */
export function getImageUrl(hass: HomeAssistant, path: string): string {
  if (!path) {
    return '';
  }

  // Resolve Home Assistant media-source URIs (e.g. images picked from the
  // /media browser). These cannot be string-rewritten because the `local`
  // media source ID points to /media — not /config/www. We dispatch an
  // async WS call (`media_source/resolve_media`) and re-render the card
  // when the signed URL is ready.
  if (isMediaSourceUri(path)) {
    return getResolvedMediaUrlSync(hass, path);
  }

  // Return absolute and inline URLs as-is
  if (path.startsWith('http') || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }

  // Handle image API paths (from /api/image/upload fallback)
  if (path.includes('/api/image/serve/')) {
    const matches = path.match(/\/api\/image\/serve\/([^\/]+)/);
    if (matches && matches[1]) {
      const imageId = matches[1];
      try {
        const baseUrl = (hass as any).hassUrl ? (hass as any).hassUrl() : '';
        const finalUrl = `${baseUrl.replace(/\/$/, '')}/api/image/serve/${imageId}/original`;
        return finalUrl;
      } catch (e) {
        return path;
      }
    }
    return path;
  }

  // Handle local media source paths (primary format used by this utility)
  if (
    path.startsWith('/media/local/') ||
    path.startsWith('media/local/') ||
    path.startsWith('local/') ||
    path.includes('/local/')
  ) {
    const relativePath = path
      .replace(/^\/media\/local\//, '')
      .replace(/^media\/local\//, '')
      .replace(/^\/?local\//, '');

    try {
      const baseUrl = (hass as any).hassUrl ? (hass as any).hassUrl() : '';
      const finalUrl = `${baseUrl.replace(/\/$/, '')}/local/${relativePath}`;
      return finalUrl;
    } catch (e) {
      // Fallback to relative path if baseUrl extraction fails
      return `/local/${relativePath}`;
    }
  }

  // Handle general relative URLs that start with '/'
  if (path.startsWith('/')) {
    try {
      const baseUrl = (hass as any).hassUrl ? (hass as any).hassUrl() : '';
      const finalUrl = `${baseUrl.replace(/\/$/, '')}${path}`;
      return finalUrl;
    } catch (e) {
      return path;
    }
  }

  return path;
}
