import { PresetDefinition, LayoutConfig } from '../types';
import { VERSION } from '../version';
import { directoriesProPresetsAPI, WordPressPreset } from './directories-pro-presets-api';
import * as pako from 'pako';

/**
 * Service for managing built-in presets, user presets, and WordPress presets
 * Built-in presets are hardcoded, user presets can be imported/exported,
 * WordPress presets are fetched from ultracard.io using Directories Pro
 */
class UcPresetsService {
  private static readonly STORAGE_KEY = 'ultra-card-presets';
  private static readonly SYNC_EVENT = 'ultra-card-presets-changed';
  private static readonly FORCED_REFRESH_MIN_GAP = 60 * 1000;

  private _userPresets: PresetDefinition[] = [];
  private _wordpressPresets: PresetDefinition[] = [];
  private _wordpressLoading = false;
  private _lastForcedRefresh = 0;
  private _wordpressError: string | null = null;
  private _listeners: Set<(presets: PresetDefinition[]) => void> = new Set();
  private _statusListeners: Set<(status: { loading: boolean; error: string | null }) => void> =
    new Set();
  /** True after ensureWordPressLoaded() has been called once (lazy load on first Presets tab use). */
  private _wordpressLoadTriggered = false;

  constructor() {
    this._loadFromStorage();
    this._setupStorageListener();
    // WordPress presets are loaded lazily via ensureWordPressLoaded() when Presets tab is first opened
  }

  /**
   * Ensure WordPress presets are loaded (once). Call when the Presets tab is first opened
   * so network work does not run until the user opens that tab.
   */
  ensureWordPressLoaded(): void {
    if (this._wordpressLoadTriggered) return;
    this._wordpressLoadTriggered = true;
    this._loadWordPressPresets();
  }

  /**
   * Get all presets (built-in + user presets + WordPress presets)
   */
  getAllPresets(): PresetDefinition[] {
    return [...this._getBuiltInPresets(), ...this._userPresets, ...this._wordpressPresets];
  }

  /**
   * Get presets by category
   */
  getPresetsByCategory(category: PresetDefinition['category'] | 'all'): PresetDefinition[] {
    const allPresets = this.getAllPresets();
    if (category === 'all') {
      return allPresets;
    }
    const filtered = allPresets.filter(preset => preset.category === category);
    return filtered;
  }

  /**
   * Get a specific preset by ID
   */
  getPreset(id: string): PresetDefinition | undefined {
    return this.getAllPresets().find(preset => preset.id === id);
  }

  /**
   * Add a user preset
   */
  addUserPreset(preset: Omit<PresetDefinition, 'id' | 'metadata'>): PresetDefinition {
    const newPreset: PresetDefinition = {
      ...preset,
      id: this._generateId(),
      metadata: {
        created: new Date().toISOString(),
        updated: new Date().toISOString(),
      },
    };

    this._userPresets.push(newPreset);
    this._saveToStorage();
    this._notifyListeners();
    this._broadcastChange();
    return newPreset;
  }

  /**
   * Remove a user preset
   */
  removeUserPreset(id: string): boolean {
    const index = this._userPresets.findIndex(p => p.id === id);
    if (index === -1) return false;

    this._userPresets.splice(index, 1);
    this._saveToStorage();
    this._notifyListeners();
    this._broadcastChange();
    return true;
  }

  /**
   * Export a preset for sharing
   * Reverses entity mappings to restore original entity names
   */
  exportPreset(preset: PresetDefinition): PresetDefinition {
    // If preset has entity mappings, reverse them before export
    if (preset.metadata.entityMappings && preset.metadata.entityMappings.length > 0) {
      // Import entity mapper to reverse mappings
      return this._reversePresetMappings(preset);
    }

    // No mappings, return as-is
    return preset;
  }

  /**
   * Reverse entity mappings in a preset (for export)
   */
  private _reversePresetMappings(preset: PresetDefinition): PresetDefinition {
    // Import dynamically to avoid circular dependencies
    // eslint-disable-next-line @typescript-eslint/no-var-requires -- runtime require breaks circular import with uc-entity-mapper
    const { entityMapper } = require('./uc-entity-mapper');
    const reversedMappings = entityMapper.reverseMappings(preset.metadata.entityMappings!);

    // Apply reversed mappings to the layout
    const restoredLayout = entityMapper.applyMappingToLayout(preset.layout, reversedMappings);

    // Return preset with restored layout and cleared mappings
    return {
      ...preset,
      layout: restoredLayout,
      metadata: {
        ...preset.metadata,
        entityMappings: undefined, // Clear mappings in exported version
      },
    };
  }

  /**
   * Subscribe to preset changes
   */
  subscribe(callback: (presets: PresetDefinition[]) => void): () => void {
    this._listeners.add(callback);
    return () => this._listeners.delete(callback);
  }

  /**
   * Subscribe to WordPress preset loading status
   */
  subscribeToStatus(
    callback: (status: { loading: boolean; error: string | null }) => void
  ): () => void {
    this._statusListeners.add(callback);
    return () => this._statusListeners.delete(callback);
  }

  /**
   * Get WordPress preset loading status
   */
  getWordPressStatus(): { loading: boolean; error: string | null } {
    return {
      loading: this._wordpressLoading,
      error: this._wordpressError,
    };
  }

  /**
   * Refresh WordPress presets.
   *
   * `force` (the refresh button) drops the API cache; otherwise the cached
   * catalog is reused, so opening a tab never refetches from ultracard.io.
   * Forced refreshes are limited to one per minute.
   */
  async refreshWordPressPresets(force = false): Promise<void> {
    if (force && Date.now() - this._lastForcedRefresh >= UcPresetsService.FORCED_REFRESH_MIN_GAP) {
      this._lastForcedRefresh = Date.now();
      directoriesProPresetsAPI.clearCache();
    }
    await this._loadWordPressPresets(true);
    try {
      localStorage.setItem('ultra_card_presets_last_refresh', new Date().toISOString());
    } catch {
      /* ignore */
    }
  }

  /**
   * Get WordPress presets count
   */
  getWordPressPresetsCount(): number {
    return this._wordpressPresets.length;
  }

  /**
   * Track preset download (for WordPress presets)
   */
  async trackPresetDownload(presetId: string): Promise<void> {
    // Check if it's a WordPress preset
    if (presetId.startsWith('wp-')) {
      const wpId = parseInt(presetId.replace('wp-', ''));
      if (!isNaN(wpId)) {
        await directoriesProPresetsAPI.trackDownload(wpId);
      }
    }
  }

  /**
   * Built-in presets - removed stock presets, only WordPress presets now
   */
  private _getBuiltInPresets(): PresetDefinition[] {
    // All presets now come from WordPress - no built-in presets
    return [];
  }

  private _generateId(): string {
    return `preset-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private _loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(UcPresetsService.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          this._userPresets = parsed.filter(this._isValidPreset.bind(this));
        }
      }
    } catch (error) {
      console.warn('Failed to load user presets from storage:', error);
      this._userPresets = [];
    }
  }

  private _saveToStorage(): void {
    try {
      localStorage.setItem(UcPresetsService.STORAGE_KEY, JSON.stringify(this._userPresets));
    } catch (error) {
      console.warn('Failed to save user presets to storage:', error);
    }
  }

  private _setupStorageListener(): void {
    window.addEventListener('storage', event => {
      if (event.key === UcPresetsService.STORAGE_KEY) {
        this._loadFromStorage();
        this._notifyListeners();
      }
    });

    window.addEventListener(UcPresetsService.SYNC_EVENT, () => {
      this._loadFromStorage();
      this._notifyListeners();
    });
  }

  private _notifyListeners(): void {
    const allPresets = this.getAllPresets();
    this._listeners.forEach(callback => callback(allPresets));
  }

  private _notifyStatusListeners(): void {
    const status = this.getWordPressStatus();
    this._statusListeners.forEach(callback => callback(status));
  }

  /**
   * Load WordPress presets from Directories Pro API
   */
  private async _loadWordPressPresets(force = false): Promise<void> {
    if (this._wordpressLoading && !force) return;

    this._wordpressLoading = true;
    this._wordpressError = null;
    this._notifyStatusListeners();

    try {
      const response = await directoriesProPresetsAPI.fetchPresets({
        per_page: 50, // Load up to 50 presets initially
        sort: 'popular', // Sort by most popular first
      });

      this._wordpressPresets = response.presets.map(this._convertWordPressPreset.bind(this));
      this._wordpressError = null;

      // Notify listeners of new presets
      this._notifyListeners();
    } catch (error) {
      console.error('Failed to load WordPress presets from Directories Pro:', error);

      // Provide more specific error messages
      let errorMessage = 'Unable to load presets from ultracard.io';

      if (error instanceof Error) {
        if (error.message.includes('CORS')) {
          errorMessage = 'Network access blocked. Using cached presets if available.';
        } else if (error.message.includes('timeout')) {
          errorMessage = 'Connection timeout. Please check your internet connection.';
        } else if (error.message.includes('Failed to fetch')) {
          errorMessage = 'Network error. Using cached presets if available.';
        } else {
          errorMessage = `Connection error: ${error.message}`;
        }
      }

      this._wordpressError = errorMessage;

      // If we have cached presets, don't treat this as a fatal error
      if (this._wordpressPresets.length > 0) {
        console.warn('Using previously loaded presets due to network error');
        this._wordpressError = `${errorMessage} (Using cached presets)`;
      }
    } finally {
      this._wordpressLoading = false;
      this._notifyStatusListeners();
    }
  }

  /**
   * Decode base64 (or compressed C:-prefixed) payload to a UTF-8 string.
   *
   * Handles two formats:
   *   "C:<base64>" — new compressed format: base64 → pako.inflate → UTF-8
   *   "<base64>"   — legacy format: base64 → UTF-8 (TextDecoder)
   *
   * Plain atob() returns a binary string interpreted as Latin-1 and corrupts
   * UTF-8 characters, so TextDecoder is used in both paths.
   */
  private _decodeBase64Utf8(base64: string): string {
    if (base64.startsWith('C:')) {
      const raw = atob(base64.slice(2));
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) {
        bytes[i] = raw.charCodeAt(i);
      }
      const inflated = pako.inflate(bytes);
      return new TextDecoder('utf-8').decode(inflated);
    }
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  /**
   * Convert WordPress preset to Ultra Card PresetDefinition
   */
  private _convertWordPressPreset(wpPreset: WordPressPreset): PresetDefinition {
    try {
      // Parse the shortcode as JSON layout configuration
      let layout: LayoutConfig;
      let cardSettings: PresetDefinition['cardSettings'] | undefined;
      let customVariables: PresetDefinition['customVariables'] | undefined;
      let wizard: PresetDefinition['wizard'];

      try {
        // Try to parse as direct JSON first (pure layout or bundle with wizard / cardSettings)
        const raw = JSON.parse(wpPreset.shortcode) as Record<string, unknown>;
        wizard = this._tryExtractWizard(raw);

        if (raw && typeof raw === 'object' && raw.layout && Array.isArray((raw.layout as LayoutConfig).rows)) {
          layout = raw.layout as LayoutConfig;
          if (raw.cardSettings && typeof raw.cardSettings === 'object') {
            cardSettings = raw.cardSettings as PresetDefinition['cardSettings'];
          }
          if (Array.isArray(raw.customVariables)) {
            customVariables = raw.customVariables as PresetDefinition['customVariables'];
          }
        } else if (raw && typeof raw === 'object' && Array.isArray(raw.rows)) {
          layout = {
            rows: raw.rows as LayoutConfig['rows'],
            ...(typeof raw.gap === 'number' ? { gap: raw.gap } : {}),
          };
          if (raw.cardSettings && typeof raw.cardSettings === 'object') {
            cardSettings = raw.cardSettings as PresetDefinition['cardSettings'];
          }
          if (Array.isArray(raw.customVariables)) {
            customVariables = raw.customVariables as PresetDefinition['customVariables'];
          }
        } else {
          throw new Error('Layout has no rows');
        }

        // Validate that the layout has rows with actual content
        if (!layout.rows || !Array.isArray(layout.rows) || layout.rows.length === 0) {
          throw new Error('Layout has no rows');
        }

        // Check if rows have actual modules (not just empty structure)
        const hasModules = layout.rows.some(
          row => row.columns && row.columns.some(col => col.modules && col.modules.length > 0)
        );

        if (!hasModules) {
          console.warn(`Preset ${wpPreset.id} has no modules, skipping...`);
          throw new Error('Layout has no modules');
        }
      } catch (parseError) {
        // Failed to parse layout from direct JSON; will attempt shortcode fallback (silent)

        // Try to extract JSON from Ultra Card shortcode format [ultra_card]...content...[/ultra_card]
        // Also support [ultra-card] format with hyphen
        try {
          const shortcodeMatch = wpPreset.shortcode.match(
            /\[ultra[_-]card\]([\s\S]*?)\[\/ultra[_-]card\]/
          );
          if (shortcodeMatch) {
            const encodedData = shortcodeMatch[1].trim();
            const jsonData = this._decodeBase64Utf8(encodedData);
            const importData = JSON.parse(jsonData);
            customVariables =
              Array.isArray(importData.customVariables)
                ? importData.customVariables
                : Array.isArray(importData.data?._customVariables)
                  ? importData.data._customVariables
                  : undefined;

            // Decoded shortcode (silent)

            if (importData.type === 'ultra-card-row' && importData.data) {
              // This is a row export, wrap it in a layout structure
              layout = {
                rows: [importData.data],
              };
              // Converted row export to layout (silent)
            } else if (importData.type === 'ultra-card-full' && importData.data?.layout?.rows) {
              // This is a full card export - layout is nested inside data.layout
              layout = importData.data.layout;
              // Extract card-level settings from full card export
              cardSettings = this._extractCardSettings(importData.data);
            } else if (importData.data && importData.data.layout && importData.data.layout.rows) {
              // Alternative full card structure - layout nested in data
              layout = importData.data.layout;
              // Extract card-level settings
              cardSettings = this._extractCardSettings(importData.data);
            } else if (importData.data && importData.data.rows) {
              layout = importData.data;
            } else if (importData.layout && importData.layout.rows) {
              // Direct layout object with nested rows
              layout = importData.layout;
            } else if (importData.rows) {
              layout = importData;
            } else {
              throw new Error('No valid layout found in shortcode');
            }

            wizard =
              this._tryExtractWizard(importData) ||
              this._tryExtractWizard(importData.data) ||
              wizard;
          } else {
            throw new Error('No shortcode format found');
          }
        } catch (shortcodeError) {
          // Failed to parse shortcode - throw error to trigger error preset handling
          console.error(`Failed to parse shortcode for preset ${wpPreset.id}:`, shortcodeError);
          console.error('Raw shortcode:', wpPreset.shortcode?.substring(0, 200) + '...');
          throw new Error(`Failed to parse preset shortcode: ${shortcodeError instanceof Error ? shortcodeError.message : 'Unknown error'}`);
        }
      }

      // Map WordPress category to Ultra Card category
      const category = this._mapWordPressCategory(wpPreset.category);

      // Determine if this is a standard preset from WJD Designs
      const isStandardPreset =
        wpPreset.author &&
        (wpPreset.author.toLowerCase().includes('wayne@wjddesigns.com') ||
          wpPreset.author.toLowerCase().includes('wjddesigns'));

      // Create appropriate tags
      const baseTags = wpPreset.tags || [];
      const additionalTags = isStandardPreset ? ['standard'] : ['community'];

      const presetDefinition = {
        id: `wp-${wpPreset.id}`,
        name: wpPreset.name,
        description: wpPreset.description || 'No description provided',
        category,
        icon: this._getPresetIcon(wpPreset.category, wpPreset.tags),
        author: wpPreset.author || 'Community',
        version: '1.0.0',
        tags: [...baseTags, ...additionalTags],
        integrations: wpPreset.integrations || [],
        thumbnail: wpPreset.featured_image,
        gallery: wpPreset.gallery || [],
        layout,
        // Include card-level settings if this is a full card export
        ...(cardSettings && { cardSettings }),
        ...(customVariables && customVariables.length > 0 ? { customVariables } : {}),
        ...(wizard ? { wizard } : {}),
        metadata: {
          created: wpPreset.created,
          updated: wpPreset.updated || wpPreset.created,
          downloads: wpPreset.downloads,
          rating: wpPreset.rating,
          rating_count: wpPreset.rating_count || wpPreset.reviews_count || 0,
          featured_image: wpPreset.featured_image,
          gallery: wpPreset.gallery || [],
          date: wpPreset.created,
        },
      } as any;

      // Add WordPress-specific data for Read More functionality
      presetDefinition.preset_url = wpPreset.preset_url;
      presetDefinition.description_full = wpPreset.description_full;
      presetDefinition.rating_count = wpPreset.rating_count || wpPreset.reviews_count || 0;

      return presetDefinition;
    } catch (error) {
      console.error(`Error converting WordPress preset ${wpPreset.id}:`, error);
      // Return a basic error preset
      return {
        id: `wp-error-${wpPreset.id}`,
        name: wpPreset.name || 'Error Preset',
        description: 'This preset could not be loaded properly',
        category: 'content',
        icon: 'mdi:alert-circle',
        author: wpPreset.author || 'Community',
        version: '1.0.0',
        tags: ['error', 'community'],
        layout: {
          rows: [
            {
              id: `error-row-${wpPreset.id}`,
              columns: [
                {
                  id: `error-col-${wpPreset.id}`,
                  modules: [
                    {
                      id: `error-text-${wpPreset.id}`,
                      type: 'text',
                      text: 'Preset Loading Error',
                      font_size: 14,
                      alignment: 'center',
                      color: 'var(--error-color)',
                    } as any,
                  ],
                },
              ],
              column_layout: '1-col',
            },
          ],
        },
        metadata: {
          created: wpPreset.created || new Date().toISOString(),
          updated: wpPreset.updated || new Date().toISOString(),
        },
      };
    }
  }

  /**
   * Map WordPress category to Ultra Card category (aligned with /modules).
   */
  private _mapWordPressCategory(wpCategory: string): PresetDefinition['category'] {
    const moduleCats: PresetDefinition['category'][] = [
      'layout',
      'content',
      'data',
      'interactive',
      'input',
      'media',
    ];
    const normalized = wpCategory.toLowerCase().trim();
    if ((moduleCats as string[]).includes(normalized)) {
      return normalized as PresetDefinition['category'];
    }

    const legacyMap: Record<string, PresetDefinition['category']> = {
      badges: 'content',
      badge: 'content',
      layouts: 'layout',
      layout: 'layout',
      widgets: 'content',
      widget: 'content',
      custom: 'content',
      dashboard: 'layout',
      dashboards: 'layout',
      theme: 'content',
      themes: 'content',
      scenes: 'content',
      climate: 'interactive',
      energy: 'data',
      security: 'data',
      lights: 'interactive',
    };

    return legacyMap[normalized] || 'content';
  }

  /**
   * Get appropriate icon for preset based on category and tags
   */
  private _getPresetIcon(category: string, tags: string[]): string {
    // Check tags first for specific icons
    if (tags.includes('person') || tags.includes('user')) return 'mdi:account-circle';
    if (tags.includes('weather')) return 'mdi:weather-partly-cloudy';
    if (tags.includes('energy')) return 'mdi:lightning-bolt';
    if (tags.includes('climate')) return 'mdi:thermostat';
    if (tags.includes('security')) return 'mdi:shield-home';
    if (tags.includes('lights') || tags.includes('lighting')) return 'mdi:lightbulb';
    if (tags.includes('vehicle') || tags.includes('car')) return 'mdi:car';
    if (tags.includes('location')) return 'mdi:map-marker';

    // Fallback to category-based icons (aligned with /modules)
    const categoryIcons: Record<string, string> = {
      layout: 'mdi:view-dashboard-outline',
      layouts: 'mdi:view-dashboard-outline',
      content: 'mdi:text-box-outline',
      data: 'mdi:chart-box-outline',
      interactive: 'mdi:gesture-tap',
      input: 'mdi:form-textbox',
      media: 'mdi:image-multiple-outline',
      // Legacy
      badge: 'mdi:text-box-outline',
      badges: 'mdi:text-box-outline',
      widget: 'mdi:chart-box-outline',
      widgets: 'mdi:chart-box-outline',
      dashboard: 'mdi:view-dashboard',
      dashboards: 'mdi:view-dashboard',
    };

    const normalized = category.toLowerCase().trim();
    return categoryIcons[normalized] || 'mdi:card';
  }

  /**
   * Extract card-level settings from a full card export
   */
  private _extractCardSettings(cardData: any): PresetDefinition['cardSettings'] | undefined {
    if (!cardData) return undefined;

    const settings: PresetDefinition['cardSettings'] = {};
    let hasSettings = false;

    // Card background
    if (cardData.card_unified_template_mode !== undefined) {
      settings.card_unified_template_mode = cardData.card_unified_template_mode;
      hasSettings = true;
    }
    if (cardData.card_unified_template !== undefined) {
      settings.card_unified_template = cardData.card_unified_template;
      hasSettings = true;
    }
    if (cardData.card_transparent !== undefined) {
      settings.card_transparent = cardData.card_transparent;
      hasSettings = true;
    }
    if (cardData.card_background !== undefined) {
      settings.card_background = cardData.card_background;
      hasSettings = true;
    }

    // Card border settings
    if (cardData.card_border_radius !== undefined) {
      settings.card_border_radius = cardData.card_border_radius;
      hasSettings = true;
    }
    if (cardData.card_border_color !== undefined) {
      settings.card_border_color = cardData.card_border_color;
      hasSettings = true;
    }
    if (cardData.card_border_width !== undefined) {
      settings.card_border_width = cardData.card_border_width;
      hasSettings = true;
    }

    // Card padding/margin
    if (cardData.card_padding !== undefined) {
      settings.card_padding = cardData.card_padding;
      hasSettings = true;
    }
    if (cardData.card_margin !== undefined) {
      settings.card_margin = cardData.card_margin;
      hasSettings = true;
    }

    // Card overflow
    if (cardData.card_overflow !== undefined) {
      settings.card_overflow = cardData.card_overflow;
      hasSettings = true;
    }

    // Card shadow settings
    if (cardData.card_shadow_enabled !== undefined) {
      settings.card_shadow_enabled = cardData.card_shadow_enabled;
      hasSettings = true;
    }
    if (cardData.card_shadow_color !== undefined) {
      settings.card_shadow_color = cardData.card_shadow_color;
      hasSettings = true;
    }
    if (cardData.card_shadow_horizontal !== undefined) {
      settings.card_shadow_horizontal = cardData.card_shadow_horizontal;
      hasSettings = true;
    }
    if (cardData.card_shadow_vertical !== undefined) {
      settings.card_shadow_vertical = cardData.card_shadow_vertical;
      hasSettings = true;
    }
    if (cardData.card_shadow_blur !== undefined) {
      settings.card_shadow_blur = cardData.card_shadow_blur;
      hasSettings = true;
    }
    if (cardData.card_shadow_spread !== undefined) {
      settings.card_shadow_spread = cardData.card_shadow_spread;
      hasSettings = true;
    }

    // Background image settings
    if (cardData.card_background_image_type !== undefined) {
      settings.card_background_image_type = cardData.card_background_image_type;
      hasSettings = true;
    }
    if (cardData.card_background_image !== undefined) {
      settings.card_background_image = cardData.card_background_image;
      hasSettings = true;
    }
    if (cardData.card_background_size !== undefined) {
      settings.card_background_size = cardData.card_background_size;
      hasSettings = true;
    }
    if (cardData.card_background_repeat !== undefined) {
      settings.card_background_repeat = cardData.card_background_repeat;
      hasSettings = true;
    }
    if (cardData.card_background_position !== undefined) {
      settings.card_background_position = cardData.card_background_position;
      hasSettings = true;
    }

    return hasSettings ? settings : undefined;
  }

  private _broadcastChange(): void {
    window.dispatchEvent(new CustomEvent(UcPresetsService.SYNC_EVENT));
  }

  /** Optional guided setup bundled with preset export JSON / shortcode. */
  private _tryExtractWizard(source: unknown): PresetDefinition['wizard'] {
    if (!source || typeof source !== 'object') {
      return undefined;
    }
    const w = (source as { wizard?: unknown }).wizard;
    if (
      w &&
      typeof w === 'object' &&
      Array.isArray((w as { steps?: unknown }).steps) &&
      (w as { steps: unknown[] }).steps.length > 0
    ) {
      return w as NonNullable<PresetDefinition['wizard']>;
    }
    return undefined;
  }

  private _isValidPreset(preset: any): preset is PresetDefinition {
    return (
      preset &&
      typeof preset.id === 'string' &&
      typeof preset.name === 'string' &&
      typeof preset.description === 'string' &&
      typeof preset.category === 'string' &&
      typeof preset.icon === 'string' &&
      preset.layout &&
      Array.isArray(preset.layout.rows)
    );
  }
}

// Export singleton instance
export const ucPresetsService = new UcPresetsService();
