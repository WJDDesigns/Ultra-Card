import { tabGlide, TAB_GLIDE_CSS } from '../utils/uc-tab-glide';
import { TemplateResult, html } from 'lit';
import type { HomeAssistant } from '../ha/types';
import { BaseUltraModule, ModuleMetadata } from './base-module';
import { CardModule, UltraCardConfig, TabsModule, TabSection } from '../types';
import { getModuleRegistry } from './module-registry';
import { logicService } from '../services/logic-service';
import { ucCloudAuthService } from '../services/uc-cloud-auth-service';
import { ucModulePreviewService } from '../services/uc-module-preview-service';
import { localize } from '../localize/localize';
import { autoMigrateCardModule } from '../utils/template-migration';
import { ucThemeService, withThemedStyles } from '../services/uc-theme-service';
import { getControlSurfaceStyleString, type UcSurfaceRecipe } from '../utils/uc-surface-recipes';
import '../components/ultra-icon-field';

export class UltraTabsModule extends BaseUltraModule {
  metadata: ModuleMetadata = {
    type: 'tabs',
    title: 'Tabs',
    description: 'Tabbed container for organizing modules into switchable sections',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:tab',
    category: 'layout',
    tags: ['layout', 'tabs', 'organization', 'container', 'sections'],
  };

  // Track the active tab for each tabs module instance
  private activeTabStates = new Map<string, string>();

  // Track dragged section for reordering
  private _draggedSection: TabSection | null = null;

  createDefault(id?: string, hass?: HomeAssistant): TabsModule {
    const moduleId = id || this.generateId('tabs');
    const section1Id = this.generateId('section');
    const section2Id = this.generateId('section');

    return {
      id: moduleId,
      type: 'tabs',
      sections: [
        { id: section1Id, title: 'Section 1', modules: [] },
        { id: section2Id, title: 'Section 2', modules: [] },
      ],
      orientation: 'horizontal',
      style: 'theme',
      alignment: 'left',
      switch_on_hover: false,
      default_tab: section1Id,
      // Responsive options
      wrap_tabs: false,
      mobile_icons_only: false,
      mobile_breakpoint: 600,
      // Typography
      font_size: '14px',
      font_weight: '500',
      text_transform: 'none',
      // Tab design
      tab_gap: 4,
      tab_padding: '10px 16px',
      active_tab_color: 'var(--primary-text-color)',
      active_tab_background: 'var(--primary-color)',
      inactive_tab_color: 'var(--secondary-text-color)',
      inactive_tab_background: 'var(--secondary-background-color)',
      hover_tab_color: 'var(--primary-text-color)',
      hover_tab_background: 'rgba(var(--rgb-primary-color), 0.1)',
      tab_border_radius: '8px',
      tab_border_width: 0,
      // Content area
      content_background: 'transparent',
      content_padding: '16px',
      content_border_radius: '0',
      // Animation
      transition_duration: '0.2s',
      // Global action configuration
      tap_action: { action: 'nothing' },
      hold_action: { action: 'nothing' },
      double_tap_action: { action: 'nothing' },
      // Logic (visibility) defaults
      display_mode: 'always',
      display_conditions: [],
    };
  }

  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const tabsModule = module as TabsModule;
    const lang = hass?.locale?.language || 'en';

    return html`
      ${this.injectUcFormStyles()}
      <style>
        .section-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px;
          border: 1px solid var(--divider-color);
          border-radius: var(--uc-r-8, 8px);
          background: var(--uc-pane-bg, var(--card-background-color));
          margin-bottom: 8px;
          transition: all 0.2s ease;
          overflow: visible;
          position: relative;
        }
        .section-item:hover {
          border-color: var(--primary-color);
        }
        .section-item.dragging {
          opacity: 0.5;
          border-style: dashed;
        }
        .section-item.drop-target {
          border-color: var(--primary-color);
          background: rgba(var(--rgb-primary-color), 0.1);
        }
        .drag-handle {
          flex-shrink: 0;
          cursor: grab;
          color: var(--secondary-text-color);
          padding: 4px;
        }
        .drag-handle:active {
          cursor: grabbing;
        }
        .section-title-input {
          /* Keep the title editable even when a long custom icon id is selected */
          flex: 1 1 0%;
          min-width: 4.5rem;
          width: 0;
          border: none;
          background: transparent;
          font-size: 14px;
          color: var(--primary-text-color);
          padding: 4px 8px;
        }
        .section-title-input:focus {
          outline: none;
          background: var(--secondary-background-color);
          border-radius: var(--uc-r-4, 4px);
        }
        .section-actions {
          display: flex;
          flex-shrink: 0;
          gap: 4px;
        }
        .section-action-btn {
          flex-shrink: 0;
          background: none;
          border: none;
          padding: 4px;
          cursor: pointer;
          color: var(--secondary-text-color);
          border-radius: var(--uc-r-4, 4px);
          transition: all 0.2s;
        }
        .section-action-btn:hover {
          background: var(--secondary-background-color);
          color: var(--primary-text-color);
        }
        .section-action-btn.delete:hover {
          color: var(--error-color);
        }
        /* Cap the icon picker so long custom icon ids cannot push the title out */
        .section-icon-picker {
          flex: 0 0 48px;
          width: 48px;
          max-width: 48px;
          min-width: 48px;
          overflow: hidden;
        }
        .section-icon-picker ha-icon-picker {
          --mdc-icon-size: 20px;
          --text-field-padding: 0 8px;
          --ha-icon-picker-width: 48px;
          width: 48px;
          max-width: 48px;
          display: block;
        }
        /* Target the vaadin combo box overlay for wider dropdown */
        .section-icon-picker vaadin-combo-box-overlay {
          width: 320px !important;
          min-width: 320px !important;
        }
        .sections-list {
          overflow: visible;
        }
        .section-item {
          overflow: visible !important;
        }
        /* Ensure parent containers don't clip the dropdown */
        .sections-manager-container {
          overflow: visible !important;
        }
        .module-general-settings {
          overflow: visible !important;
        }
        .add-section-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          padding: 12px;
          border: 1px dashed var(--primary-color);
          border-radius: var(--uc-r-8, 8px);
          background: none;
          color: var(--uc-primary-ink, var(--primary-color));
          cursor: pointer;
          font-size: 14px;
          transition: all 0.2s;
        }
        .add-section-btn:hover {
          background: rgba(var(--rgb-primary-color), 0.1);
        }
        .orientation-btn,
        .style-btn {
          flex: 1;
          padding: 12px;
          border: 1px solid var(--divider-color);
          border-radius: var(--uc-r-4, 4px);
          background: var(--uc-pane-bg, var(--card-background-color));
          color: var(--primary-text-color);
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }
        .orientation-btn.active,
        .style-btn.active {
          background: var(--primary-color);
          color: var(--text-primary-color, #fff);
          border-color: var(--primary-color);
        }
      </style>

      <div class="module-general-settings" style="overflow: visible;">
        <!-- Inject global style for icon picker dropdown width -->
        ${this._injectIconPickerStyles()}

        <!-- Orientation Section -->
        ${this.renderSettingsSection(
          localize('editor.tabs_module.orientation.title', lang, 'Tab Orientation'),
          localize(
            'editor.tabs_module.orientation.desc',
            lang,
            'Choose how the tabs are arranged.'
          ),
          []
        )}
        <div style="margin-bottom: 32px;">
          ${this.renderSegmentedField(
            '',
            '',
            tabsModule.orientation || 'horizontal',
            [
              {
                value: 'horizontal',
                label: localize(
                  'editor.tabs_module.orientation.horizontal',
                  lang,
                  'Horizontal'
                ),
                icon: 'mdi:view-column',
              },
              {
                value: 'vertical',
                label: localize(
                  'editor.tabs_module.orientation.vertical',
                  lang,
                  'Vertical'
                ),
                icon: 'mdi:view-sequential',
              },
            ],
            next => updateModule({ orientation: next as 'horizontal' | 'vertical' })
          )}
        </div>

        <!-- Style Section -->
        ${this.renderSettingsSection(
          localize('editor.tabs_module.style.title', lang, 'Tab Style'),
          localize('editor.tabs_module.style.desc', lang, 'Choose the visual style for the tabs.'),
          [
            {
              title: localize('editor.tabs_module.style.type', lang, 'Style'),
              description: '',
              hass,
              data: { style: tabsModule.style || 'theme' },
              schema: [
                this.selectField('style', this.withThemeInheritOption(lang, config, 'tabs', 'style', 'switch_1', [
                  { value: 'default', label: 'Default' },
                  { value: 'simple', label: 'Simple' },
                  { value: 'simple_2', label: 'Simple 2' },
                  { value: 'simple_3', label: 'Simple 3' },
                  { value: 'switch_1', label: 'Switch 1' },
                  { value: 'switch_2', label: 'Switch 2' },
                  { value: 'switch_3', label: 'Switch 3' },
                  { value: 'modern', label: 'Modern' },
                  { value: 'trendy', label: 'Trendy' },
                ])),
              ],
              onChange: (e: CustomEvent) => {
                const next = e.detail.value.style;
                if (next === (tabsModule.style || 'theme')) return;
                updateModule(e.detail.value);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              },
            },
          ]
        )}

        <!-- Alignment Section -->
        ${this.renderSettingsSection(
          localize('editor.tabs_module.alignment.title', lang, 'Tab Alignment'),
          localize(
            'editor.tabs_module.alignment.desc',
            lang,
            'Choose how tabs are aligned within their container.'
          ),
          [
            {
              title: localize('editor.tabs_module.alignment.alignment', lang, 'Alignment'),
              description: '',
              hass,
              data: { alignment: tabsModule.alignment || 'left' },
              schema: [
                this.selectField('alignment', [
                  { value: 'left', label: localize('editor.common.left', lang, 'Left') },
                  { value: 'center', label: localize('editor.common.center', lang, 'Center') },
                  { value: 'right', label: localize('editor.common.right', lang, 'Right') },
                  { value: 'stretch', label: localize('editor.common.stretch', lang, 'Stretch') },
                ]),
              ],
              onChange: (e: CustomEvent) => {
                const next = e.detail.value.alignment;
                if (next === tabsModule.alignment) return;
                updateModule(e.detail.value);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              },
            },
          ]
        )}

        <!-- Position Section -->
        ${this.renderSettingsSection(
          localize('editor.tabs_module.position.title', lang, 'Tab Position'),
          localize(
            'editor.tabs_module.position.desc',
            lang,
            'Choose where the tabs appear relative to the content.'
          ),
          [
            {
              title: localize('editor.tabs_module.position.position', lang, 'Position'),
              description: '',
              hass,
              data: {
                tab_position:
                  tabsModule.tab_position ||
                  (tabsModule.orientation === 'vertical' ? 'left' : 'top'),
              },
              schema: [
                this.selectField(
                  'tab_position',
                  tabsModule.orientation === 'vertical'
                    ? [
                        { value: 'left', label: localize('editor.common.left', lang, 'Left') },
                        { value: 'right', label: localize('editor.common.right', lang, 'Right') },
                      ]
                    : [
                        { value: 'top', label: localize('editor.common.top', lang, 'Top') },
                        {
                          value: 'bottom',
                          label: localize('editor.common.bottom', lang, 'Bottom'),
                        },
                      ]
                ),
              ],
              onChange: (e: CustomEvent) => {
                const next = e.detail.value.tab_position;
                if (next === tabsModule.tab_position) return;
                updateModule(e.detail.value);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              },
            },
          ]
        )}

        <!-- Colors Section -->
        <div
          class="settings-section"
          style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 16px;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 8px; letter-spacing: 0.5px;"
          >
            ${localize('editor.tabs_module.colors.title', lang, 'Colors')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.tabs_module.colors.desc',
              lang,
              'Customize the colors for your tabs.'
            )}
          </div>

          <style>
            .color-section-title {
              font-size: 15px;
              font-weight: 700;
              color: var(--primary-text-color);
              margin-bottom: 10px;
              text-transform: uppercase;
              letter-spacing: 0.3px;
            }
            .color-grid {
              display: flex;
              gap: 16px;
            }
            .color-picker-wrapper {
              flex: 1;
              min-width: 0;
              overflow: hidden;
            }
            .color-picker-wrapper ultra-color-picker {
              --ha-select-min-width: 100%;
              width: 100%;
              display: block;
            }
            .color-picker-wrapper ultra-color-picker ha-select {
              width: 100% !important;
              max-width: 100% !important;
            }
            .color-picker-wrapper .mdc-select__selected-text {
              max-width: calc(100% - 40px) !important;
              overflow: hidden !important;
              text-overflow: ellipsis !important;
              white-space: nowrap !important;
            }
            .color-picker-wrapper .mdc-text-field--with-leading-icon {
              padding-inline-start: var(--text-field-suffix-padding-left, 0px);
              padding-inline-end: var(--text-field-suffix-padding-right, 0px);
            }
          </style>

          <!-- Active Tab Colors -->
          <div style="margin-bottom: 20px;">
            <div class="color-section-title">
              ${localize('editor.tabs_module.colors.active', lang, 'Active Tab')}
            </div>
            <div class="color-grid">
              <div class="color-picker-wrapper">
                <ultra-color-picker
                  .label=${localize('editor.tabs_module.colors.text', lang, 'Text')}
                  .value=${tabsModule.active_tab_color || ''}
                  .defaultValue=${'var(--primary-text-color)'}
                  .hass=${hass}
                  @value-changed=${(e: CustomEvent) => {
                    updateModule({ active_tab_color: e.detail.value });
                    setTimeout(() => this.triggerPreviewUpdate(), 50);
                  }}
                ></ultra-color-picker>
              </div>
              <div class="color-picker-wrapper">
                <ultra-color-picker
                  .label=${localize('editor.tabs_module.colors.background', lang, 'Background')}
                  .value=${tabsModule.active_tab_background || ''}
                  .defaultValue=${'var(--primary-color)'}
                  .hass=${hass}
                  @value-changed=${(e: CustomEvent) => {
                    updateModule({ active_tab_background: e.detail.value });
                    setTimeout(() => this.triggerPreviewUpdate(), 50);
                  }}
                ></ultra-color-picker>
              </div>
            </div>
          </div>

          <!-- Inactive Tab Colors -->
          <div style="margin-bottom: 20px;">
            <div class="color-section-title">
              ${localize('editor.tabs_module.colors.inactive', lang, 'Inactive Tab')}
            </div>
            <div class="color-grid">
              <div class="color-picker-wrapper">
                <ultra-color-picker
                  .label=${localize('editor.tabs_module.colors.text', lang, 'Text')}
                  .value=${tabsModule.inactive_tab_color || ''}
                  .defaultValue=${'var(--secondary-text-color)'}
                  .hass=${hass}
                  @value-changed=${(e: CustomEvent) => {
                    updateModule({ inactive_tab_color: e.detail.value });
                    setTimeout(() => this.triggerPreviewUpdate(), 50);
                  }}
                ></ultra-color-picker>
              </div>
              <div class="color-picker-wrapper">
                <ultra-color-picker
                  .label=${localize('editor.tabs_module.colors.background', lang, 'Background')}
                  .value=${tabsModule.inactive_tab_background || ''}
                  .defaultValue=${'var(--secondary-background-color)'}
                  .hass=${hass}
                  @value-changed=${(e: CustomEvent) => {
                    updateModule({ inactive_tab_background: e.detail.value });
                    setTimeout(() => this.triggerPreviewUpdate(), 50);
                  }}
                ></ultra-color-picker>
              </div>
            </div>
          </div>

          <!-- Track & Icon Colors -->
          <div>
            <div class="color-section-title">
              ${localize('editor.tabs_module.colors.other', lang, 'Track & Icons')}
            </div>
            <div class="color-grid">
              <div class="color-picker-wrapper">
                <ultra-color-picker
                  .label=${localize('editor.tabs_module.colors.track', lang, 'Track')}
                  .value=${tabsModule.track_background || ''}
                  .defaultValue=${'var(--secondary-background-color)'}
                  .hass=${hass}
                  @value-changed=${(e: CustomEvent) => {
                    updateModule({ track_background: e.detail.value });
                    setTimeout(() => this.triggerPreviewUpdate(), 50);
                  }}
                ></ultra-color-picker>
              </div>
              <div class="color-picker-wrapper">
                <ultra-color-picker
                  .label=${localize('editor.tabs_module.colors.icon', lang, 'Icon')}
                  .value=${tabsModule.icon_color || ''}
                  .defaultValue=${'inherit'}
                  .hass=${hass}
                  @value-changed=${(e: CustomEvent) => {
                    updateModule({ icon_color: e.detail.value });
                    setTimeout(() => this.triggerPreviewUpdate(), 50);
                  }}
                ></ultra-color-picker>
              </div>
            </div>
          </div>
        </div>

        <!-- Switch Behavior Section -->
        ${this.renderFieldSection(
          localize('editor.tabs_module.behavior.switch_on_hover', lang, 'Switch on Hover'),
          localize('editor.tabs.behavior.switch_on_hover_desc', lang, 'Switch tabs when hovering over them instead of clicking.'),
          hass,
          { switch_on_hover: tabsModule.switch_on_hover || false },
          [this.booleanField('switch_on_hover')],
          (e: CustomEvent) => {
            updateModule({ switch_on_hover: e.detail.value.switch_on_hover });
            setTimeout(() => this.triggerPreviewUpdate(), 50);
          }
        )}

        <!-- Responsive Options Section -->
        <div
          class="settings-section"
          style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 16px;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 8px; letter-spacing: 0.5px;"
          >
            ${localize('editor.tabs_module.responsive.title', lang, 'Responsive')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.tabs_module.responsive.desc',
              lang,
              'Control how tabs behave on smaller screens or when space is limited.'
            )}
          </div>

          <!-- Wrap Tabs Toggle -->
          ${this.renderFieldSection(
            localize('editor.tabs_module.responsive.wrap_tabs', lang, 'Wrap Tabs'),
            localize('editor.tabs_module.responsive.wrap_tabs_desc', lang, 'Allow tabs to wrap to multiple lines instead of overflowing.'),
            hass,
            { wrap_tabs: tabsModule.wrap_tabs || false },
            [this.booleanField('wrap_tabs')],
            (e: CustomEvent) => {
              updateModule({ wrap_tabs: e.detail.value.wrap_tabs });
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }
          )}

          <!-- Mobile Icons Only Toggle -->
          ${this.renderFieldSection(
            localize('editor.tabs_module.responsive.mobile_icons_only', lang, 'Icons Only on Mobile'),
            localize('editor.tabs_module.responsive.mobile_icons_only_desc', lang, 'Only show icons (hide text) on screens narrower than the breakpoint. Requires icons on tabs.'),
            hass,
            { mobile_icons_only: tabsModule.mobile_icons_only || false },
            [this.booleanField('mobile_icons_only')],
            (e: CustomEvent) => {
              updateModule({ mobile_icons_only: e.detail.value.mobile_icons_only });
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }
          )}

          <!-- Mobile Breakpoint (conditional on mobile_icons_only) -->
          ${tabsModule.mobile_icons_only
            ? html`
                <div
                  style="border-left: 3px solid var(--primary-color); padding-left: 16px; margin-top: 8px;"
                >
                  ${this.renderSliderField(
                    localize(
                      'editor.tabs_module.responsive.mobile_breakpoint',
                      lang,
                      'Mobile Breakpoint'
                    ),
                    localize(
                      'editor.tabs_module.responsive.mobile_breakpoint_desc',
                      lang,
                      'Screen width in pixels below which tabs collapse to icons only.'
                    ),
                    tabsModule.mobile_breakpoint ?? 600,
                    600,
                    320,
                    1200,
                    10,
                    (value: number) => updateModule({ mobile_breakpoint: value }),
                    'px'
                  )}
                </div>
              `
            : ''}
        </div>

        <!-- Sections Manager -->
        <div
          class="settings-section sections-manager-container"
          style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 32px; overflow: visible;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 8px; letter-spacing: 0.5px;"
          >
            ${localize('editor.tabs_module.sections.title', lang, 'Sections')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.tabs.sections.desc',
              lang,
              'Manage your tab sections. Drag to reorder, click to edit titles.'
            )}
          </div>

          <!-- Section List -->
          <div class="sections-list">
            ${(tabsModule.sections || []).map((section, index) =>
              this._renderSectionItem(section, index, tabsModule, hass, updateModule)
            )}
          </div>

          <!-- Add Section Button -->
          <button
            class="add-section-btn"
            @click=${() => {
              const newSection: TabSection = {
                id: this.generateId('section'),
                title: `Section ${(tabsModule.sections?.length || 0) + 1}`,
                modules: [],
              };
              const sections = [...(tabsModule.sections || []), newSection];
              updateModule({ sections });
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }}
          >
            <ha-icon icon="mdi:plus" style="--mdc-icon-size: 20px;"></ha-icon>
            ${localize('editor.tabs_module.sections.add', lang, 'Add Section')}
          </button>
        </div>

        <!-- Typography Section -->
        ${this.renderSettingsSection(
          localize('editor.tabs_module.typography.title', lang, 'Typography'),
          localize(
            'editor.tabs_module.typography.desc',
            lang,
            'Configure the font settings for tab labels.'
          ),
          [
            {
              title: localize('editor.tabs_module.typography.font_size', lang, 'Font Size'),
              description: '',
              hass,
              data: { font_size: tabsModule.font_size || '14px' },
              schema: [this.textField('font_size')],
              onChange: (e: CustomEvent) => {
                updateModule(e.detail.value);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              },
            },
            {
              title: localize('editor.tabs_module.typography.font_weight', lang, 'Font Weight'),
              description: '',
              hass,
              data: { font_weight: tabsModule.font_weight || '500' },
              schema: [
                this.selectField('font_weight', [
                  { value: '300', label: 'Light' },
                  { value: '400', label: 'Normal' },
                  { value: '500', label: 'Medium' },
                  { value: '600', label: 'Semi-Bold' },
                  { value: '700', label: 'Bold' },
                ]),
              ],
              onChange: (e: CustomEvent) => {
                const next = e.detail.value.font_weight;
                if (next === tabsModule.font_weight) return;
                updateModule(e.detail.value);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              },
            },
            {
              title: localize(
                'editor.tabs_module.typography.text_transform',
                lang,
                'Text Transform'
              ),
              description: '',
              hass,
              data: { text_transform: tabsModule.text_transform || 'none' },
              schema: [
                this.selectField('text_transform', [
                  { value: 'none', label: 'None' },
                  { value: 'uppercase', label: 'Uppercase' },
                  { value: 'lowercase', label: 'Lowercase' },
                  { value: 'capitalize', label: 'Capitalize' },
                ]),
              ],
              onChange: (e: CustomEvent) => {
                const next = e.detail.value.text_transform;
                if (next === tabsModule.text_transform) return;
                updateModule(e.detail.value);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              },
            },
          ]
        )}
      </div>
    `;
  }

  /**
   * Injects global styles for the icon picker dropdown width
   */
  private _injectIconPickerStyles(): TemplateResult {
    // Only inject once
    if (!document.getElementById('ultra-icon-picker-styles')) {
      const style = document.createElement('style');
      style.id = 'ultra-icon-picker-styles';
      style.textContent = `
        vaadin-combo-box-overlay {
          --vaadin-combo-box-overlay-width: 320px !important;
          min-width: 320px !important;
        }
        vaadin-combo-box-overlay [part="content"] {
          width: 320px !important;
        }
        vaadin-combo-box-overlay vaadin-combo-box-item {
          padding: 8px !important;
        }
      `;
      document.head.appendChild(style);
    }
    return html``;
  }

  private _renderSectionItem(
    section: TabSection,
    index: number,
    tabsModule: TabsModule,
    hass: HomeAssistant,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const lang = hass?.locale?.language || 'en';
    const sections = tabsModule.sections || [];
    const canDelete = sections.length > 1;
    const isDefault = tabsModule.default_tab === section.id;

    return html`
      <div
        class="section-item ${this._draggedSection?.id === section.id ? 'dragging' : ''}"
        draggable="true"
        @dragstart=${(e: DragEvent) => this._handleDragStart(e, section)}
        @dragover=${(e: DragEvent) => this._handleDragOver(e, section)}
        @dragend=${() => this._handleDragEnd()}
        @drop=${(e: DragEvent) => this._handleDrop(e, section, tabsModule, updateModule)}
      >
        <!-- Drag Handle -->
        <div class="drag-handle">
          <ha-icon icon="mdi:drag" style="--mdc-icon-size: 20px;"></ha-icon>
        </div>

        <!-- Title Input -->
        <input
          type="text"
          class="section-title-input"
          .value=${section.title}
          placeholder=${localize(
            'editor.tabs_module.sections.title_placeholder',
            lang,
            'Section Title'
          )}
          @input=${(e: Event) => {
            const target = e.target as HTMLInputElement;
            const updatedSections = [...sections];
            updatedSections[index] = { ...section, title: target.value };
            updateModule({ sections: updatedSections });
          }}
          @blur=${() => this.triggerPreviewUpdate()}
        />

        <!-- Icon Picker (optional) -->
        <div class="section-icon-picker">
          <ultra-icon-field
            .hass=${hass}
            .value=${section.icon || ''}
            @value-changed=${(e: CustomEvent) => {
              const updatedSections = [...sections];
              updatedSections[index] = { ...section, icon: e.detail.value };
              updateModule({ sections: updatedSections });
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }}
          ></ultra-icon-field>
        </div>

        <!-- Default Tab Indicator -->
        <button
          class="section-action-btn"
          title=${isDefault
            ? localize('editor.tabs_module.sections.is_default', lang, 'Default Tab')
            : localize('editor.tabs_module.sections.set_default', lang, 'Set as Default')}
          @click=${() => {
            updateModule({ default_tab: section.id });
            // Also switch the live active tab so the preview reflects the new default immediately
            this.activeTabStates.set(tabsModule.id, section.id);
            setTimeout(() => this.triggerPreviewUpdate(), 50);
          }}
          style="color: ${isDefault ? 'var(--primary-color)' : 'var(--secondary-text-color)'}"
        >
          <ha-icon
            icon=${isDefault ? 'mdi:star' : 'mdi:star-outline'}
            style="--mdc-icon-size: 18px;"
          ></ha-icon>
        </button>

        <!-- Section Actions -->
        <div class="section-actions">
          <!-- Duplicate -->
          <button
            class="section-action-btn"
            title=${localize('editor.tabs_module.sections.duplicate', lang, 'Duplicate')}
            @click=${() => {
              const duplicatedSection: TabSection = {
                ...section,
                id: this.generateId('section'),
                title: `${section.title} (Copy)`,
                modules: JSON.parse(JSON.stringify(section.modules)),
              };
              const updatedSections = [...sections];
              updatedSections.splice(index + 1, 0, duplicatedSection);
              updateModule({ sections: updatedSections });
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }}
          >
            <ha-icon icon="mdi:content-copy" style="--mdc-icon-size: 18px;"></ha-icon>
          </button>

          <!-- Delete -->
          <button
            class="section-action-btn delete"
            title=${localize('editor.tabs_module.sections.delete', lang, 'Delete')}
            ?disabled=${!canDelete}
            @click=${() => {
              if (!canDelete) return;
              const updatedSections = sections.filter((_, i) => i !== index);
              const updates: Partial<TabsModule> = { sections: updatedSections };
              // If we're deleting the default tab, set the first section as default
              if (tabsModule.default_tab === section.id && updatedSections.length > 0) {
                updates.default_tab = updatedSections[0].id;
              }
              updateModule(updates);
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }}
            style="opacity: ${canDelete ? 1 : 0.3}; cursor: ${canDelete
              ? 'pointer'
              : 'not-allowed'};"
          >
            <ha-icon icon="mdi:trash-can-outline" style="--mdc-icon-size: 18px;"></ha-icon>
          </button>
        </div>
      </div>
    `;
  }

  // Drag and drop handlers
  private _handleDragStart(e: DragEvent, section: TabSection): void {
    this._draggedSection = section;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', section.id);
    }
    const target = e.target as HTMLElement;
    setTimeout(() => target.classList.add('dragging'), 0);
  }

  private _handleDragOver(e: DragEvent, section: TabSection): void {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'move';
    }
    const target = e.currentTarget as HTMLElement;
    if (this._draggedSection && this._draggedSection.id !== section.id) {
      target.classList.add('drop-target');
    }
  }

  private _handleDragEnd(): void {
    this._draggedSection = null;
    document.querySelectorAll('.section-item').forEach(el => {
      el.classList.remove('dragging', 'drop-target');
    });
  }

  private _handleDrop(
    e: DragEvent,
    targetSection: TabSection,
    tabsModule: TabsModule,
    updateModule: (updates: Partial<CardModule>) => void
  ): void {
    e.preventDefault();
    if (!this._draggedSection || this._draggedSection.id === targetSection.id) return;

    const sections = [...(tabsModule.sections || [])];
    const dragIndex = sections.findIndex(s => s.id === this._draggedSection!.id);
    const dropIndex = sections.findIndex(s => s.id === targetSection.id);

    if (dragIndex === -1 || dropIndex === -1) return;

    // Remove from old position and insert at new position
    const [removed] = sections.splice(dragIndex, 1);
    sections.splice(dropIndex, 0, removed);

    updateModule({ sections });
    this._handleDragEnd();
    setTimeout(() => this.triggerPreviewUpdate(), 50);
  }

  override renderDesignTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const tabsModule = module as TabsModule;
    const lang = hass?.locale?.language || 'en';

    return html`
      ${this.injectUcFormStyles()}
      <style>
        .design-subsection {
          background: rgba(var(--rgb-primary-color), 0.05);
          border-left: 3px solid var(--primary-color);
          padding: 16px;
          margin-bottom: 24px;
          border-radius: 0 var(--uc-r-8, 8px) var(--uc-r-8, 8px) 0;
        }
        .subsection-title {
          font-size: 16px;
          font-weight: 600;
          color: var(--uc-primary-ink, var(--primary-color));
          margin-bottom: 12px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
      </style>

      <div class="module-design-settings">
        <!-- Active Tab Design -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.tabs_module.design.active_title', lang, 'Active Tab Design')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.tabs.design.active_desc',
              lang,
              'Customize the appearance of the currently selected tab.'
            )}
          </div>

          <!-- Active Tab Text Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize('editor.tabs_module.design.active_text_color', lang, 'Text Color')}
              .value=${tabsModule.active_tab_color || ''}
              .defaultValue=${'var(--primary-text-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                updateModule({ active_tab_color: e.detail.value });
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>

          <!-- Active Tab Background Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize(
                'editor.tabs_module.design.active_bg_color',
                lang,
                'Background Color'
              )}
              .value=${tabsModule.active_tab_background || ''}
              .defaultValue=${'var(--primary-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                updateModule({ active_tab_background: e.detail.value });
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>

          <!-- Active Tab Border Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize(
                'editor.tabs_module.design.active_border_color',
                lang,
                'Border Color'
              )}
              .value=${tabsModule.active_tab_border_color || ''}
              .defaultValue=${'transparent'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const updates: Partial<TabsModule> = { active_tab_border_color: e.detail.value };
                // A border color is invisible while width is 0, so give it a visible width
                if (
                  e.detail.value &&
                  e.detail.value !== 'transparent' &&
                  (tabsModule.tab_border_width ?? 0) === 0
                ) {
                  updates.tab_border_width = 1;
                }
                updateModule(updates);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>
        </div>

        <!-- Inactive Tab Design -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.tabs_module.design.inactive_title', lang, 'Inactive Tab Design')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.tabs.design.inactive_desc',
              lang,
              'Customize the appearance of tabs that are not selected.'
            )}
          </div>

          <!-- Inactive Tab Text Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize(
                'editor.tabs_module.design.inactive_text_color',
                lang,
                'Text Color'
              )}
              .value=${tabsModule.inactive_tab_color || ''}
              .defaultValue=${'var(--secondary-text-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                updateModule({ inactive_tab_color: e.detail.value });
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>

          <!-- Inactive Tab Background Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize(
                'editor.tabs_module.design.inactive_bg_color',
                lang,
                'Background Color'
              )}
              .value=${tabsModule.inactive_tab_background || ''}
              .defaultValue=${'var(--secondary-background-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                updateModule({ inactive_tab_background: e.detail.value });
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>

          <!-- Inactive Tab Border Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize(
                'editor.tabs_module.design.inactive_border_color',
                lang,
                'Border Color'
              )}
              .value=${tabsModule.inactive_tab_border_color || ''}
              .defaultValue=${'transparent'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const updates: Partial<TabsModule> = { inactive_tab_border_color: e.detail.value };
                // A border color is invisible while width is 0, so give it a visible width
                if (
                  e.detail.value &&
                  e.detail.value !== 'transparent' &&
                  (tabsModule.tab_border_width ?? 0) === 0
                ) {
                  updates.tab_border_width = 1;
                }
                updateModule(updates);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>
        </div>

        <!-- Hover State Design -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.tabs_module.design.hover_title', lang, 'Hover State')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.tabs.design.hover_desc',
              lang,
              'Customize the appearance when hovering over inactive tabs.'
            )}
          </div>

          <!-- Hover Tab Text Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize('editor.tabs_module.design.hover_text_color', lang, 'Text Color')}
              .value=${tabsModule.hover_tab_color || ''}
              .defaultValue=${'var(--primary-text-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                updateModule({ hover_tab_color: e.detail.value });
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>

          <!-- Hover Tab Background Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize(
                'editor.tabs_module.design.hover_bg_color',
                lang,
                'Background Color'
              )}
              .value=${tabsModule.hover_tab_background || ''}
              .defaultValue=${'rgba(var(--rgb-primary-color), 0.1)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                updateModule({ hover_tab_background: e.detail.value });
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>
        </div>

        <!-- Tab Styling -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.tabs_module.design.tab_styling_title', lang, 'Tab Styling')}
          </div>

          <!-- Tab Gap -->
          ${this.renderSliderField(
            localize('editor.tabs_module.design.tab_gap', lang, 'Gap Between Tabs'),
            localize(
              'editor.tabs_module.design.tab_gap_desc',
              lang,
              'Space between individual tabs (in pixels).'
            ),
            tabsModule.tab_gap ?? 4,
            4,
            0,
            32,
            1,
            (value: number) => updateModule({ tab_gap: value }),
            'px'
          )}

          <!-- Tab Padding -->
          ${this.renderFieldSection(
            localize('editor.tabs_module.design.tab_padding', lang, 'Tab Padding'),
            localize(
              'editor.tabs_module.design.tab_padding_desc',
              lang,
              'Padding inside each tab (CSS value, e.g. "10px 16px").'
            ),
            hass,
            { tab_padding: tabsModule.tab_padding || '10px 16px' },
            [this.textField('tab_padding')],
            (e: CustomEvent) => {
              updateModule(e.detail.value);
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }
          )}

          <!-- Tab Border Radius -->
          ${this.renderFieldSection(
            localize('editor.tabs_module.design.tab_border_radius', lang, 'Tab Border Radius'),
            localize(
              'editor.tabs_module.design.tab_border_radius_desc',
              lang,
              'Border radius for tabs (CSS value, e.g. "8px" or "50%").'
            ),
            hass,
            { tab_border_radius: tabsModule.tab_border_radius || '8px' },
            [this.textField('tab_border_radius')],
            (e: CustomEvent) => {
              updateModule(e.detail.value);
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }
          )}

          <!-- Tab Border Width -->
          ${this.renderSliderField(
            localize('editor.tabs_module.design.tab_border_width', lang, 'Tab Border Width'),
            localize(
              'editor.tabs_module.design.tab_border_width_desc',
              lang,
              'Border width for tabs (in pixels).'
            ),
            tabsModule.tab_border_width ?? 0,
            0,
            0,
            10,
            1,
            (value: number) => updateModule({ tab_border_width: value }),
            'px'
          )}
        </div>

        <!-- Content Area Design -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.tabs_module.design.content_title', lang, 'Content Area Design')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.tabs.design.content_desc',
              lang,
              'Customize the appearance of the content area below/beside the tabs.'
            )}
          </div>

          <!-- Content Background Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize(
                'editor.tabs_module.design.content_bg_color',
                lang,
                'Background Color'
              )}
              .value=${tabsModule.content_background || ''}
              .defaultValue=${'transparent'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                updateModule({ content_background: e.detail.value });
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>

          <!-- Content Padding -->
          ${this.renderFieldSection(
            localize('editor.tabs_module.design.content_padding', lang, 'Content Padding'),
            localize(
              'editor.tabs_module.design.content_padding_desc',
              lang,
              'Padding around the content area (CSS value).'
            ),
            hass,
            { content_padding: tabsModule.content_padding || '16px' },
            [this.textField('content_padding')],
            (e: CustomEvent) => {
              updateModule(e.detail.value);
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }
          )}

          <!-- Content Border Radius -->
          ${this.renderFieldSection(
            localize(
              'editor.tabs_module.design.content_border_radius',
              lang,
              'Content Border Radius'
            ),
            localize(
              'editor.tabs_module.design.content_border_radius_desc',
              lang,
              'Border radius for content area (CSS value).'
            ),
            hass,
            { content_border_radius: tabsModule.content_border_radius || '0' },
            [this.textField('content_border_radius')],
            (e: CustomEvent) => {
              updateModule(e.detail.value);
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }
          )}

          <!-- Content Border Color -->
          <div style="margin-bottom: 16px;">
            <ultra-color-picker
              .label=${localize(
                'editor.tabs_module.design.content_border_color',
                lang,
                'Border Color'
              )}
              .value=${tabsModule.content_border_color || ''}
              .defaultValue=${'transparent'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const updates: Partial<TabsModule> = { content_border_color: e.detail.value };
                // A border color is invisible while width is 0, so give it a visible width
                if (
                  e.detail.value &&
                  e.detail.value !== 'transparent' &&
                  (tabsModule.content_border_width ?? 0) === 0
                ) {
                  updates.content_border_width = 1;
                }
                updateModule(updates);
                setTimeout(() => this.triggerPreviewUpdate(), 50);
              }}
            ></ultra-color-picker>
          </div>

          <!-- Content Border Width -->
          ${this.renderSliderField(
            localize(
              'editor.tabs_module.design.content_border_width',
              lang,
              'Content Border Width'
            ),
            localize(
              'editor.tabs_module.design.content_border_width_desc',
              lang,
              'Border width for content area (in pixels).'
            ),
            tabsModule.content_border_width ?? 0,
            0,
            0,
            10,
            1,
            (value: number) => updateModule({ content_border_width: value }),
            'px'
          )}
        </div>

        <!-- Animation -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.tabs_module.design.animation_title', lang, 'Animation')}
          </div>

          ${this.renderFieldSection(
            localize('editor.tabs_module.design.transition_duration', lang, 'Transition Duration'),
            localize(
              'editor.tabs_module.design.transition_duration_desc',
              lang,
              'How long tab transitions take (CSS value, e.g. "0.2s").'
            ),
            hass,
            { transition_duration: tabsModule.transition_duration || '0.2s' },
            [this.textField('transition_duration')],
            (e: CustomEvent) => {
              updateModule(e.detail.value);
              setTimeout(() => this.triggerPreviewUpdate(), 50);
            }
          )}
        </div>

        <!-- Standard Design Tab Content (from GlobalDesignTab) -->
        <div style="margin-top: 24px;">
          <div
            style="font-size: 14px; font-weight: 600; color: var(--secondary-text-color); margin-bottom: 16px; text-transform: uppercase; letter-spacing: 0.5px;"
          >
            ${localize('editor.tabs_module.design.general_title', lang, 'General Container Design')}
          </div>
          ${super.renderDesignTab(module, hass, config, updateModule)}
        </div>
      </div>
    `;
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const tabsModule = withThemedStyles(module as TabsModule, config, 'tabs', { style: 'switch_1' });
    const lang = hass?.locale?.language || 'en';
    const sections = tabsModule.sections || [];

    if (sections.length === 0) {
      return this.renderGradientErrorState(
        localize('editor.tabs_module.preview.no_sections', lang, 'No Sections'),
        localize(
          'editor.tabs_module.preview.no_sections_desc',
          lang,
          'Add sections in the General tab to get started.'
        )
      );
    }

    // Get or initialize active tab
    let activeTabId = this.activeTabStates.get(tabsModule.id);
    if (!activeTabId || !sections.find(s => s.id === activeTabId)) {
      activeTabId = tabsModule.default_tab || sections[0]?.id;
      if (activeTabId) {
        this.activeTabStates.set(tabsModule.id, activeTabId);
      }
    }

    const activeSection = sections.find(s => s.id === activeTabId) || sections[0];
    const orientation = tabsModule.orientation || 'horizontal';
    const style = tabsModule.style || 'switch';
    const alignment = tabsModule.alignment || 'left';

    // Build styles
    const containerStyles = this._buildContainerStyles(tabsModule);
    const tabsContainerStyles = this._buildTabsContainerStyles(tabsModule, orientation, alignment);
    const controlRecipe = ucThemeService.getRecipes(config).control;
    const contentStyles = this._buildContentStyles(tabsModule);

    const position = tabsModule.tab_position || (orientation === 'vertical' ? 'left' : 'top');
    let flexDirection = 'column';
    if (orientation === 'horizontal') {
      flexDirection = position === 'bottom' ? 'column-reverse' : 'column';
    } else {
      flexDirection = position === 'right' ? 'row-reverse' : 'row';
    }

    // Build mobile icons-only CSS if enabled
    const mobileBreakpoint = tabsModule.mobile_breakpoint ?? 600;
    const uniqueContainerClass = `ultra-tabs-${tabsModule.id}`;
    const mobileIconsOnlyCSS = tabsModule.mobile_icons_only
      ? `
        @media (max-width: ${mobileBreakpoint}px) {
          .${uniqueContainerClass} .ultra-tab-btn .tab-text {
            display: none !important;
          }
          .${uniqueContainerClass} .ultra-tab-btn {
            padding: 10px !important;
            min-width: unset !important;
          }
          .${uniqueContainerClass} .ultra-tab-btn.has-icon {
            aspect-ratio: 1;
          }
        }
      `
      : '';

    const hoverClass = this.getHoverEffectClass(module);
    const designStyles = this.buildStyleString(this.buildDesignStyles(module, hass));

    // Global tap/hold/double-tap actions on the container; the tab header is
    // excluded so clicking a tab only switches tabs and never fires actions.
    const gestureHandlers = this.createGestureHandlers(
      tabsModule.id,
      {
        tap_action: tabsModule.tap_action,
        hold_action: tabsModule.hold_action,
        double_tap_action: tabsModule.double_tap_action,
        entity: (tabsModule as any).entity,
        module: tabsModule,
      },
      hass,
      config,
      ['.ultra-tabs-header']
    );
    const isActionConfigured = (action?: { action?: string }) =>
      !!action && action.action !== 'nothing' && action.action !== 'default';
    const hasModuleActions =
      isActionConfigured(tabsModule.tap_action) ||
      isActionConfigured(tabsModule.hold_action) ||
      isActionConfigured(tabsModule.double_tap_action);

    return this.wrapWithAnimation(html`
      <style>
        .ultra-tabs-container {
          display: flex;
          flex-direction: ${flexDirection};
        }
        .ultra-tabs-header {
          display: flex;
          flex-direction: ${orientation === 'horizontal' ? 'row' : 'column'};
          flex-wrap: ${tabsModule.wrap_tabs ? 'wrap' : 'nowrap'};
          /* When not wrapping, keep overflowing tabs reachable by scroll/swipe */
          ${tabsModule.wrap_tabs
            ? 'overflow: visible;'
            : orientation === 'horizontal'
              ? 'overflow-x: auto; overflow-y: hidden;'
              : 'overflow-y: auto; overflow-x: hidden;'}
          /* Hide scrollbar by default (still scrollable) */
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .ultra-tabs-header::-webkit-scrollbar {
          display: none;
        }
        .ultra-tab-btn {
          border: none;
          cursor: pointer;
          white-space: nowrap;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: all ${tabsModule.transition_duration || '0.2s'} ease;
          flex-shrink: 0;
        }
        .ultra-tab-btn.icon-only {
          width: fit-content;
          min-width: unset;
          aspect-ratio: 1;
        }
        .ultra-tab-btn:hover:not(.active) {
          color: ${tabsModule.hover_tab_color || 'var(--primary-text-color)'};
          background: ${tabsModule.hover_tab_background || 'rgba(var(--rgb-primary-color), 0.1)'};
        }
        ${TAB_GLIDE_CSS}
        ${mobileIconsOnlyCSS}
      </style>

      <div
        class="ultra-tabs-container ${uniqueContainerClass} ${hoverClass}"
        style="${designStyles}; ${containerStyles}${hasModuleActions ? '; cursor: pointer' : ''}"
        @pointerdown=${hasModuleActions ? gestureHandlers.onPointerDown : null}
        @pointermove=${hasModuleActions ? gestureHandlers.onPointerMove : null}
        @pointerup=${hasModuleActions ? gestureHandlers.onPointerUp : null}
        @pointercancel=${hasModuleActions ? gestureHandlers.onPointerCancel : null}
        @pointerleave=${hasModuleActions ? gestureHandlers.onPointerLeave : null}
      >
        <!-- Tabs Header -->
        <div
          class="ultra-tabs-header"
          data-uc-role="pane"
          style="${tabsContainerStyles}"
          role="tablist"
          aria-label="Tabs"
          aria-orientation="${orientation}"
          ${tabGlide({
            activeKey: activeTabId || '',
            ownerKey: tabsModule.id,
            duration: tabsModule.transition_duration,
            lens: controlRecipe === 'glass',
          })}
          @keydown=${(e: KeyboardEvent) => this._handleTablistKeydown(e, tabsModule, sections)}
        >
          ${sections.map(section => this._renderTabButton(section, activeTabId!, tabsModule, hass, controlRecipe))}
        </div>

        <!-- Tab Content -->
        <div class="ultra-tabs-content" style="${contentStyles}">
          ${previewContext === 'live' || previewContext === 'ha-preview'
            ? activeSection
              ? html`
                  <div
                    class="ultra-tab-panel"
                    role="tabpanel"
                    id="${tabsModule.id}-panel-${activeSection.id}"
                    aria-labelledby="${tabsModule.id}-tab-${activeSection.id}"
                  >
                    ${this._renderSectionContent(activeSection, hass, config, previewContext, lang)}
                  </div>
                `
              : ''
            : sections.map(
                section => html`
                  <div
                    class="ultra-tab-panel"
                    role="tabpanel"
                    id="${tabsModule.id}-panel-${section.id}"
                    aria-labelledby="${tabsModule.id}-tab-${section.id}"
                    aria-hidden="${section.id !== activeTabId}"
                    style="${section.id === activeTabId ? '' : 'display: none;'}"
                  >
                    ${this._renderSectionContent(section, hass, config, previewContext, lang)}
                  </div>
                `
              )}
        </div>
      </div>
    `, module, hass);
  }

  private _renderTabButton(
    section: TabSection,
    activeTabId: string,
    tabsModule: TabsModule,
    hass: HomeAssistant,
    controlRecipe: UcSurfaceRecipe = 'flat'
  ): TemplateResult {
    const isActive = section.id === activeTabId;
    const style = tabsModule.style || 'switch';
    const hasIcon = !!section.icon;
    const hasTitle = !!section.title?.trim();
    const isIconOnly = hasIcon && !hasTitle;

    let buttonStyles = this._buildTabButtonStyles(tabsModule, isActive, style, isIconOnly);
    // The active tab of a switch is a control: under a theme whose controls are
    // glass, glossy, etc. it takes that recipe. Flat is the no-op so unthemed
    // cards and layout styles that draw their own chrome are untouched.
    const isSwitch = style === 'switch_1' || style === 'switch_2' || style === 'switch_3' || style === 'switch';
    if (isActive && isSwitch && controlRecipe !== 'flat') {
      buttonStyles += getControlSurfaceStyleString(controlRecipe, {
        background: tabsModule.active_tab_background || 'var(--primary-color)',
        hasCustomTextColor: !!tabsModule.active_tab_color,
      });
    }

    const handleClick = (e: Event) => {
      e.stopPropagation();
      this.activeTabStates.set(tabsModule.id, section.id);
      this.triggerPreviewUpdate(true);
    };

    const handleHover = tabsModule.switch_on_hover ? handleClick : undefined;

    // Get icon color - use custom color if set, otherwise inherit from text color
    const iconColor = tabsModule.icon_color || 'inherit';
    const iconStyle = `--mdc-icon-size: 18px; ${iconColor !== 'inherit' ? `color: ${iconColor};` : ''}`;

    return html`
      <button
        class="ultra-tab-btn ${isActive ? 'active' : ''} ${isIconOnly ? 'icon-only' : ''} ${hasIcon
          ? 'has-icon'
          : ''}"
        style="${buttonStyles}"
        ?data-uc-square=${style === 'simple_2'}
        data-uc-role="control"
        data-uc-surface="${isActive && controlRecipe !== 'flat' ? controlRecipe : 'flat'}"
        role="tab"
        id="${tabsModule.id}-tab-${section.id}"
        aria-controls="${tabsModule.id}-panel-${section.id}"
        aria-selected="${isActive}"
        aria-label="${(section.title || 'Tab').trim() || 'Tab'}"
        tabindex="${isActive ? 0 : -1}"
        @click=${handleClick}
        @mouseenter=${handleHover}
      >
        ${hasIcon ? html`<ha-icon icon="${section.icon}" style="${iconStyle}"></ha-icon>` : ''}
        ${hasTitle ? html`<span class="tab-text">${section.title}</span>` : ''}
      </button>
    `;
  }

  /**
   * WAI-ARIA roving-tabindex keyboard support for the tablist.
   * Arrow keys (per orientation), Home and End move focus AND activate the tab.
   */
  private _handleTablistKeydown(
    e: KeyboardEvent,
    tabsModule: TabsModule,
    sections: TabSection[]
  ): void {
    if (sections.length === 0) return;

    const orientation = tabsModule.orientation || 'horizontal';
    const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight';
    const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft';

    const activeTabId =
      this.activeTabStates.get(tabsModule.id) || tabsModule.default_tab || sections[0]?.id;
    const currentIndex = Math.max(
      0,
      sections.findIndex(s => s.id === activeTabId)
    );

    let targetIndex = -1;
    if (e.key === nextKey) {
      targetIndex = (currentIndex + 1) % sections.length;
    } else if (e.key === prevKey) {
      targetIndex = (currentIndex - 1 + sections.length) % sections.length;
    } else if (e.key === 'Home') {
      targetIndex = 0;
    } else if (e.key === 'End') {
      targetIndex = sections.length - 1;
    }

    if (targetIndex < 0 || !sections[targetIndex]) return;

    e.preventDefault();
    e.stopPropagation();

    this.activeTabStates.set(tabsModule.id, sections[targetIndex].id);

    // Move focus to the newly active tab (buttons are reused by Lit, so the
    // element keeps focus across the re-render triggered below).
    const tablist = e.currentTarget as HTMLElement;
    const buttons = tablist?.querySelectorAll<HTMLButtonElement>('.ultra-tab-btn');
    buttons?.[targetIndex]?.focus();

    this.triggerPreviewUpdate(true);
  }

  private _renderSectionContent(
    section: TabSection,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard',
    lang: string = 'en'
  ): TemplateResult {
    const hasModules = section.modules && section.modules.length > 0;
    const registry = getModuleRegistry();

    if (!hasModules) {
      return html`
        <div
          style="padding: 24px; text-align: center; color: var(--secondary-text-color); font-style: italic;"
        >
          ${localize(
            'editor.tabs.preview.no_modules',
            lang,
            'No modules added. Add modules to this section in the Layout tab.'
          )}
        </div>
      `;
    }

    return html`
      ${section.modules.map(childModule => {
        const childModuleHandler = registry.getModule(childModule.type);
        if (!childModuleHandler) {
          return ucModulePreviewService.renderModuleLoadingState(childModule);
        }

        // Check visibility (module-level conditions AND design-tab logic_*
        // properties, matching horizontal/vertical/stack/accordion)
        logicService.setHass(hass);
        const childWithDesign = childModule as CardModule & {
          design?: Record<string, unknown>;
        };
        const isVisible = logicService.evaluateModuleVisibility(childModule);
        const globalLogicVisible = logicService.evaluateLogicProperties({
          logic_entity: childWithDesign?.design?.logic_entity,
          logic_attribute: childWithDesign?.design?.logic_attribute,
          logic_operator: childWithDesign?.design?.logic_operator,
          logic_value: childWithDesign?.design?.logic_value,
        } as any);
        if (!isVisible || !globalLogicVisible) return '';

        // Check Pro access for child modules
        const isProModule =
          childModuleHandler.metadata?.tags?.includes('pro') ||
          childModuleHandler.metadata?.tags?.includes('premium') ||
          false;

        let hasProAccess = false;
        const integrationUser = ucCloudAuthService.checkIntegrationAuth(hass);
        if (
          integrationUser?.subscription?.tier === 'pro' &&
          integrationUser?.subscription?.status === 'active'
        ) {
          hasProAccess = true;
        }

        if (isProModule && !hasProAccess) {
          return html`
            <div
              style="padding: 16px; text-align: center; color: var(--secondary-text-color); font-style: italic; background: rgba(var(--rgb-warning-color), 0.1); border: 1px dashed var(--warning-color); border-radius: var(--uc-r-8, 8px); margin: 8px 0;"
            >
              🔒 ${childModuleHandler.metadata.title} - Pro Feature
            </div>
          `;
        }

        // Build design styles from child module config
        // Use type assertion to access dynamic properties that may be present on modules
        const childAny = childModule as any;
        const childDesign = childAny.design || {};
        const bgColor = childAny.background_color || childDesign.background_color || '';
        const borderRadius = childAny.border_radius || childDesign.border_radius || '';
        const border = childAny.border || childDesign.border || null;
        const backdropFilter = childAny.backdrop_filter || childDesign.backdrop_filter || '';

        let childDesignStyle = 'margin-bottom: 8px;';
        if (bgColor) childDesignStyle += ` background: ${bgColor};`;
        if (borderRadius) childDesignStyle += ` border-radius: ${borderRadius};`;
        if (border && border.style && border.style !== 'none') {
          childDesignStyle += ` border: ${border.width || '1px'} ${border.style} ${border.color || 'var(--divider-color)'};`;
          if (border.radius)
            childDesignStyle += ` border-radius: ${typeof border.radius === 'number' ? border.radius + 'px' : border.radius};`;
        }
        if (backdropFilter) childDesignStyle += ` backdrop-filter: ${backdropFilter};`;

        return html`
          <div class="tab-child-module" style="${childDesignStyle}">
            ${childModuleHandler.renderPreview(
              autoMigrateCardModule(childModule),
              hass,
              config,
              previewContext
            )}
          </div>
        `;
      })}
    `;
  }

  // Style building helpers
  private _buildContainerStyles(tabsModule: TabsModule): string {
    const orientation = tabsModule.orientation || 'horizontal';
    const position = tabsModule.tab_position || (orientation === 'vertical' ? 'left' : 'top');

    let flexDirection = 'column'; // default for horizontal top
    if (orientation === 'horizontal') {
      flexDirection = position === 'bottom' ? 'column-reverse' : 'column';
    } else {
      flexDirection = position === 'right' ? 'row-reverse' : 'row';
    }

    // Get background from module config or design
    // Use type assertion to access dynamic properties
    const tabsAny = tabsModule as any;
    const design = tabsAny.design || {};
    const bgColor = tabsAny.background_color || design.background_color || '';
    const borderRadius = tabsAny.border_radius || design.border_radius || '';
    const border = tabsAny.border || design.border || null;
    const backdropFilter = tabsAny.backdrop_filter || design.backdrop_filter || '';

    let styles = `
      display: flex;
      flex-direction: ${flexDirection};
      width: 100%;
    `;

    // Apply design styles
    if (bgColor) styles += ` background: ${bgColor};`;
    if (borderRadius) styles += ` border-radius: ${borderRadius};`;
    if (border && border.style && border.style !== 'none') {
      styles += ` border: ${border.width || '1px'} ${border.style} ${border.color || 'var(--divider-color)'};`;
      if (border.radius)
        styles += ` border-radius: ${typeof border.radius === 'number' ? border.radius + 'px' : border.radius};`;
    }
    if (backdropFilter) styles += ` backdrop-filter: ${backdropFilter};`;

    return styles;
  }

  private _buildTabsContainerStyles(
    tabsModule: TabsModule,
    orientation: string,
    alignment: string
  ): string {
    const gap = tabsModule.tab_gap ?? 4;
    const style = tabsModule.style || 'switch_1';
    const wrapTabs = tabsModule.wrap_tabs || false;

    let justifyContent = 'flex-start';
    if (alignment === 'center') justifyContent = 'center';
    else if (alignment === 'right') justifyContent = 'flex-end';
    // For stretch, we don't use justify-content, we use flex: 1 on children

    // Style-specific container backgrounds
    // Use track_background if set, otherwise use style-specific defaults
    const trackBg = tabsModule.track_background || '';
    let containerBg = trackBg || 'var(--uc-pane-bg, var(--secondary-background-color))';
    let containerPadding = '4px';
    let containerRadius = tabsModule.tab_border_radius || '8px';
    // Switch-style tracks are inner panes: they take the theme's pane border
    // and shadow unless the user painted the track themselves.
    let paneChrome = trackBg ? '' : 'border: var(--uc-pane-border, none); box-shadow: var(--uc-pane-shadow, none);';
    // Underline styles have no track: keep the theme's glass blur and rim light off
    // them too, or glass themes draw a square strip behind the tabs.
    const NO_PANE_CHROME = 'box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none;';

    if (style === 'default' || style === 'simple' || style === 'simple_2' || style === 'simple_3') {
      containerBg = trackBg || 'transparent';
      containerPadding = '0';
      containerRadius = '0';
      paneChrome = NO_PANE_CHROME;
    } else if (style === 'switch_2') {
      // Pill style - match the container radius to the button radius
      containerRadius = '50px';
    } else if (style === 'switch_3') {
      containerBg = trackBg || 'var(--uc-pane-bg, rgba(0, 0, 0, 0.1))';
    } else if (style === 'modern') {
      containerBg = trackBg || 'transparent';
      containerPadding = '0';
      paneChrome = NO_PANE_CHROME;
    } else if (style === 'trendy') {
      containerBg = trackBg || 'transparent';
      containerPadding = '0';
      paneChrome = NO_PANE_CHROME;
    }

    // Check if all sections are icon-only (have icon but no title)
    const sections = tabsModule.sections || [];
    const allIconOnly = sections.length > 0 && sections.every(s => !!s.icon && !s.title?.trim());

    // For vertical orientation, use smaller width if all tabs are icon-only
    let verticalWidthStyle = '';
    if (orientation === 'vertical') {
      if (allIconOnly) {
        verticalWidthStyle = 'width: fit-content;';
      } else {
        verticalWidthStyle = 'min-width: 120px; max-width: 200px;';
      }
    }

    // Flex wrap for responsive tabs
    const flexWrap = wrapTabs ? 'flex-wrap: wrap;' : 'flex-wrap: nowrap;';

    // In vertical orientation the cross axis is horizontal, so alignment maps to
    // align-items. 'left' is the long-standing default and historically rendered
    // as stretched (full-width) tabs, so it is intentionally left unchanged to
    // keep existing configs rendering identically.
    let verticalAlignItems = '';
    if (orientation === 'vertical') {
      if (alignment === 'center') verticalAlignItems = 'align-items: center;';
      else if (alignment === 'right') verticalAlignItems = 'align-items: flex-end;';
      else if (alignment === 'stretch') verticalAlignItems = 'align-items: stretch;';
    }

    return `
      display: flex;
      flex-direction: ${orientation === 'horizontal' ? 'row' : 'column'};
      gap: ${gap}px;
      ${flexWrap}
      ${orientation === 'horizontal' && alignment !== 'stretch' ? `justify-content: ${justifyContent};` : ''}
      ${verticalAlignItems}
      ${verticalWidthStyle}
      padding: ${containerPadding};
      background: ${containerBg};
      border-radius: ${containerRadius};
      ${paneChrome}
      ${style === 'simple' || style === 'default' ? 'border-bottom: 1px solid var(--divider-color);' : ''}
      ${style === 'simple_2' ? 'border-top: 1px solid var(--divider-color); border-bottom: 1px solid var(--divider-color);' : ''}
    `;
  }

  private _buildContentStyles(tabsModule: TabsModule): string {
    const padding = tabsModule.content_padding || '16px';
    const background = tabsModule.content_background || 'transparent';
    const borderRadius = tabsModule.content_border_radius || '0';
    const borderColor = tabsModule.content_border_color || 'transparent';
    const borderWidth = tabsModule.content_border_width ?? 0;

    return `
      flex: 1;
      padding: ${padding};
      background: ${background};
      border-radius: ${borderRadius};
      ${borderWidth > 0 ? `border: ${borderWidth}px solid ${borderColor};` : ''}
    `;
  }

  private _buildTabButtonStyles(
    tabsModule: TabsModule,
    isActive: boolean,
    style: string,
    isIconOnly: boolean = false
  ): string {
    // For icon-only tabs, use square padding; otherwise use configured padding
    const padding = isIconOnly ? '10px' : tabsModule.tab_padding || '10px 16px';
    const fontSize = tabsModule.font_size || '14px';
    const fontWeight = tabsModule.font_weight || '500';
    const textTransform = tabsModule.text_transform || 'none';
    const borderRadius = tabsModule.tab_border_radius || '8px';
    const borderWidth = tabsModule.tab_border_width ?? 0;
    const transition = tabsModule.transition_duration || '0.2s';
    const alignment = tabsModule.alignment || 'left';

    const activeColor = tabsModule.active_tab_color || 'var(--primary-text-color)';
    // Text sitting on the filled active tab reads on the accent, not on the card.
    // createDefault() pre-fills primary-text-color, which is the old dark-on-accent default.
    const onFill =
      tabsModule.active_tab_color && tabsModule.active_tab_color !== 'var(--primary-text-color)'
        ? tabsModule.active_tab_color
        : 'var(--text-primary-color, #fff)';
    const activeBg = tabsModule.active_tab_background || 'var(--primary-color)';
    // Accent-coloured text on the card itself: pulled toward the text colour so it reads in light and dark.
    const accentText = `color-mix(in srgb, ${activeBg} 65%, var(--primary-text-color))`;
    const activeBorder = tabsModule.active_tab_border_color || 'transparent';
    const inactiveColor = tabsModule.inactive_tab_color || 'var(--secondary-text-color)';
    const inactiveBg = tabsModule.inactive_tab_background || 'var(--secondary-background-color)';
    const inactiveBorder = tabsModule.inactive_tab_border_color || 'transparent';

    // Only honor an explicitly customized inactive background in the style branches below.
    // createDefault() historically pre-populates 'var(--secondary-background-color)' on every
    // module, so that sentinel (like an unset value) must keep each branch's hardcoded
    // default to leave existing/default renders unchanged.
    const customInactiveBg =
      tabsModule.inactive_tab_background &&
      tabsModule.inactive_tab_background !== 'var(--secondary-background-color)'
        ? tabsModule.inactive_tab_background
        : undefined;

    // Base styles
    let bgColor = isActive ? activeBg : inactiveBg;
    let textColor = isActive ? activeColor : inactiveColor;
    let border =
      borderWidth > 0
        ? `${borderWidth}px solid ${isActive ? activeBorder : inactiveBorder}`
        : 'none';
    let radius = borderRadius;
    let extraStyles = '';

    // Apply style-specific modifications
    switch (style) {
      case 'default':
        // Minimal underline style
        bgColor = isActive ? 'transparent' : customInactiveBg || 'transparent';
        textColor = isActive ? accentText : inactiveColor;
        border = 'none';
        radius = '0';
        extraStyles = isActive
          ? `border-bottom: 2px solid ${activeBg}; margin-bottom: -1px;`
          : 'border-bottom: 2px solid transparent;';
        break;

      case 'simple':
        // Clean underline
        bgColor = isActive ? 'transparent' : customInactiveBg || 'transparent';
        textColor = isActive ? activeColor : inactiveColor;
        border = 'none';
        radius = '0';
        extraStyles = isActive
          ? `border-bottom: 2px solid ${activeBg}; margin-bottom: -1px; font-weight: 600;`
          : 'border-bottom: 2px solid transparent;';
        break;

      case 'simple_2':
        // Top and bottom border style
        bgColor = isActive
          ? 'rgba(var(--rgb-primary-color), 0.1)'
          : customInactiveBg || 'transparent';
        textColor = isActive ? accentText : inactiveColor;
        border = 'none';
        radius = '0';
        extraStyles = isActive
          ? `border-top: 2px solid ${activeBg}; border-bottom: 2px solid ${activeBg};`
          : 'border-top: 2px solid transparent; border-bottom: 2px solid transparent;';
        break;

      case 'simple_3':
        // Full border box
        bgColor = isActive ? 'var(--card-background-color)' : customInactiveBg || 'transparent';
        textColor = isActive ? activeColor : inactiveColor;
        radius = '4px';
        extraStyles = isActive
          ? `border: 1px solid var(--divider-color); border-bottom-color: var(--card-background-color); margin-bottom: -1px; position: relative; z-index: 1;`
          : 'border: 1px solid transparent;';
        break;

      case 'switch_1':
        // Solid background switch (default)
        bgColor = isActive ? activeBg : customInactiveBg || 'transparent';
        textColor = isActive ? onFill : inactiveColor;
        break;

      case 'switch_2':
        // Rounded pill switch
        radius = '50px';
        bgColor = isActive ? activeBg : customInactiveBg || 'transparent';
        textColor = isActive ? onFill : inactiveColor;
        break;

      case 'switch_3':
        // Dark background container switch
        bgColor = isActive ? activeBg : customInactiveBg || 'transparent';
        textColor = isActive ? onFill : inactiveColor;
        break;

      case 'modern':
        // Clean modern style with subtle indicator
        bgColor = isActive ? 'transparent' : customInactiveBg || 'transparent';
        textColor = isActive ? accentText : inactiveColor;
        radius = '0';
        extraStyles = isActive
          ? `position: relative; &::after { content: ''; position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); width: 20px; height: 3px; background: ${activeBg}; border-radius: var(--uc-r-3, 3px); }`
          : '';
        // Fallback for modern without pseudo-elements
        if (isActive) {
          extraStyles = `border-bottom: 3px solid ${activeBg}; padding-bottom: 7px;`;
        }
        break;

      case 'trendy':
        // Stylized with gradient-like accent
        bgColor = isActive
          ? `linear-gradient(135deg, ${activeBg}, color-mix(in srgb, ${activeBg} 70%, white))`
          : customInactiveBg || 'transparent';
        textColor = isActive ? onFill : inactiveColor;
        radius = '8px';
        extraStyles = isActive ? 'box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);' : '';
        break;

      default:
        // Fallback to switch_1 style
        bgColor = isActive ? activeBg : customInactiveBg || 'transparent';
        textColor = isActive ? onFill : inactiveColor;
    }

    // Handle stretch alignment
    const flexStyle = alignment === 'stretch' ? 'flex: 1; justify-content: center;' : '';

    return `
      padding: ${padding};
      font-size: ${fontSize};
      font-weight: ${fontWeight};
      text-transform: ${textTransform};
      color: ${textColor};
      background: ${bgColor};
      border-radius: ${radius};
      border: ${border};
      transition: all ${transition} ease;
      ${extraStyles}
      ${flexStyle}
    `;
  }

  getStyles(): string {
    return `
      ${BaseUltraModule.getSliderStyles()}
    `;
  }

  override validate(module: CardModule): { valid: boolean; errors: string[] } {
    const baseValidation = super.validate(module);
    const tabsModule = module as TabsModule;
    const errors = [...baseValidation.errors];

    // Validate sections array exists and has at least one section
    if (!tabsModule.sections || tabsModule.sections.length === 0) {
      errors.push('At least one section is required');
    }

    // Validate each section has an id and either a title or icon
    if (tabsModule.sections) {
      tabsModule.sections.forEach((section, index) => {
        if (!section.id) {
          errors.push(`Section ${index + 1} is missing an ID`);
        }
        // Section must have either a title or an icon (or both)
        const hasTitle = !!section.title?.trim();
        const hasIcon = !!section.icon;
        if (!hasTitle && !hasIcon) {
          errors.push(`Section ${index + 1} needs a title or an icon`);
        }
      });
    }

    // Validate default_tab references a valid section
    if (tabsModule.default_tab && tabsModule.sections) {
      const defaultTabExists = tabsModule.sections.some(s => s.id === tabsModule.default_tab);
      if (!defaultTabExists) {
        errors.push('Default tab references a non-existent section');
      }
    }

    // Prevent tabs-in-tabs nesting
    if (tabsModule.sections) {
      for (const section of tabsModule.sections) {
        if (section.modules) {
          for (const childModule of section.modules) {
            if (childModule.type === 'tabs') {
              errors.push('Tabs modules cannot be nested inside other tabs');
            }
          }
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }
}
