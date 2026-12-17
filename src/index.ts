import './public-path';
import './cards/ultra-card';
import { CustomCard } from './types';
import { VERSION } from './version';
import { preloadDefaultLocale } from './localize/localize';

// Initialize the module registry (manifest-first; no module implementations loaded yet)
import { getModuleRegistry } from './modules';
import { scheduleBackgroundModulePreloads } from './utils/uc-module-preload-scheduler';
import { isLazyEditorEnabled } from './utils/uc-lazy-load-flags';
import { loadUltraCardEditor } from './editor/load-ultra-card-editor';
import {
  UC_ULTRA_CARD_HASS_READY,
  runUltraCardVersionBanner,
} from './utils/uc-pro-banner';
import { registerUltraDashboardStrategy } from './strategy/ultra-dashboard-strategy';
import { registerUltraFreeSpaceView } from './freespace/ultra-freespace-view';
import { installFreeSpaceViewEditorPatch } from './freespace/uc-freespace-view-editor-patch';
import { ucSectionsLayoutService } from './services/uc-sections-layout-service';
import { getUltraCardEntitySuggestions } from './services/uc-entity-suggestions';
import { ucCloudAuthService } from './services/uc-cloud-auth-service';
import { restoreRememberedNavigation } from './services/uc-navigation-bootstrap';
import { STUDIO_PROTOCOL } from './studio/studio-protocol';

// Custom view/strategy tags must be defined before anything below can throw:
// Home Assistant shows "Configuration error" for a view whose element never
// gets defined.
registerUltraFreeSpaceView();
registerUltraDashboardStrategy();

// The English dictionary is its own chunk; start it now so it is in memory
// before the first card renders (call sites carry the same text as fallbacks).
void preloadDefaultLocale();

// Editor is lazy-loaded via getConfigElement() unless rollback flag is set.
if (!isLazyEditorEnabled()) {
  void loadUltraCardEditor();
}

// Bring back "All views" / "Current dashboard only" navbars after a reload on a
// view that doesn't hold the card (only runs if this browser has seen one).
restoreRememberedNavigation();

const moduleRegistry = getModuleRegistry();
// Default preload is `minimal` so lazy chunks are not burst-loaded at startup.
scheduleBackgroundModulePreloads(moduleRegistry);

const __ucModuleCount = moduleRegistry.getAllModuleMetadata().length;

// UI harness hook (scripts/ui-harness): read-only access to the module registry
// so the harness can build each module's default config against the live hass.
// Only exposed when the harness opts in through localStorage.
try {
  if (localStorage.getItem('uc-ui-harness') === '1') {
    (window as Window & { __UC_HARNESS__?: object }).__UC_HARNESS__ = {
      registry: moduleRegistry,
      version: VERSION,
    };
  }
} catch {
  /* storage blocked: no harness */
}

// One-shot Pro/Free console banner: prefer first hass (event) so we do not print "Free" before integration resolves.
window.addEventListener(UC_ULTRA_CARD_HASS_READY, () =>
  runUltraCardVersionBanner(__ucModuleCount, { requireHass: false })
);
queueMicrotask(() => runUltraCardVersionBanner(__ucModuleCount, { requireHass: true }));
setTimeout(() => runUltraCardVersionBanner(__ucModuleCount, { requireHass: false }), 8000);

// Export the template service and module system
export { TemplateService } from './services/template-service';
export * from './modules';

// Initialize customCards array if it doesn't exist
window.customCards = window.customCards || [];

// Add our card to the list (matching Ultra Vehicle Card 2's pattern)
window.customCards.push({
  type: 'ultra-card',
  name: 'Ultra Card',
  description:
    'A modular card system for Home Assistant with dynamic layouts and powerful customization options.',
  preview: true,
  documentationURL: 'https://github.com/WJDDesigns/Ultra-Card',
  version: VERSION,
  // UC Studio (in Connect) checks this to tell which part needs updating.
  studioProtocol: STUDIO_PROTOCOL,
  // "Add to dashboard > By entity" (HA 2026.6+) lists these under Community.
  getEntitySuggestion: (hass, entityId) => {
    const user = ucCloudAuthService.checkIntegrationAuth(hass);
    const pro = user?.subscription?.tier === 'pro' && user?.subscription?.status === 'active';
    return getUltraCardEntitySuggestions(hass, entityId, { pro });
  },
} as CustomCard);

installFreeSpaceViewEditorPatch();

// Hub > Themes "Sections view width": widens Sections views on every dashboard,
// including views that have no Ultra Card on them.
ucSectionsLayoutService.start();
