#!/usr/bin/env node
/**
 * UI gallery: every module (and its style variants) under every theme, in HA
 * light and dark side by side, over the theme's wallpaper, a busy photo or
 * plain HA. Static files, no Home Assistant needed (simulated hass).
 *
 *   npm run build:ui-gallery   → .harness-output/ui-gallery/index.html
 * Serve the folder (or copy it to HA's www/ and open /local/<folder>/index.html).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import os from 'node:os';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const BUNDLE = path.join(ROOT, '.harness-output', 'theme-bundle');
const OUT = path.join(ROOT, '.harness-output', 'ui-gallery');
if (!fs.existsSync(path.join(BUNDLE, 'theme-harness.js'))) {
  console.error('Missing bundle: run `npm run build:theme-harness` first.');
  process.exit(2);
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(BUNDLE)) fs.copyFileSync(path.join(BUNDLE, f), path.join(OUT, f));
for (const f of ['index.html', 'frame.html']) fs.copyFileSync(path.join(HERE, f), path.join(OUT, f));
// Icons: ship the MDI webfont with the gallery, so it works where the page's
// sandbox blocks the CDN (claude.ai artifacts allow only the page's own files
// to be fetched). Falls back to the CDN when npm can't fetch the package.
try {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'uc-mdi-'));
  execFileSync('npm', ['pack', '@mdi/font@7.4.47', '--silent'], { cwd: tmp, stdio: ['ignore', 'pipe', 'inherit'] });
  const tgz = fs.readdirSync(tmp).find(f => f.endsWith('.tgz'));
  execFileSync('tar', ['-xzf', tgz], { cwd: tmp });
  const pkg = path.join(tmp, 'package');
  fs.mkdirSync(path.join(OUT, 'mdi', 'css'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'mdi', 'fonts'), { recursive: true });
  fs.copyFileSync(path.join(pkg, 'css', 'materialdesignicons.min.css'), path.join(OUT, 'mdi', 'css', 'materialdesignicons.min.css'));
  fs.copyFileSync(path.join(pkg, 'fonts', 'materialdesignicons-webfont.woff2'), path.join(OUT, 'mdi', 'fonts', 'materialdesignicons-webfont.woff2'));
  fs.rmSync(tmp, { recursive: true, force: true });
  const frame = path.join(OUT, 'frame.html');
  fs.writeFileSync(frame, fs.readFileSync(frame, 'utf8').replace('<!--MDI-->', '<script>window.__UC_MDI_BASE = "mdi/";</script>'));
} catch (e) {
  console.warn(`MDI font not bundled (${e.message}); icons will load from the CDN.`);
}
console.log(`UI gallery: ${OUT}/index.html`);
