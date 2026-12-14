import { TemplateResult, html } from 'lit';
import type { HomeAssistant } from '../ha/types';
import { BaseUltraModule, ModuleMetadata } from './base-module';
import { wrapChildModuleAnimation } from './layout-container-utils';
import { CardModule, UltraCardConfig, AccordionModule } from '../types';
import { getModuleRegistry } from './module-registry';
import { logicService } from '../services/logic-service';
import { ucCloudAuthService } from '../services/uc-cloud-auth-service';
import { ucModulePreviewService } from '../services/uc-module-preview-service';
import { localize } from '../localize/localize';
import { autoMigrateCardModule } from '../utils/template-migration';
import { ref } from 'lit/directives/ref.js';
import { liftStackingContexts } from '../utils/uc-stacking-lift';

export class UltraAccordionModule extends BaseUltraModule {
  metadata: ModuleMetadata = {
    type: 'accordion',
    title: 'Accordion',
    description: 'Collapsible container with customizable header for organizing modules',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:chevron-down',
    category: 'layout',
    tags: ['layout', 'accordion', 'collapsible', 'container', 'organization'],
  };

  createDefault(id?: string, hass?: HomeAssistant): AccordionModule {
    return {
      id: id || this.generateId('accordion'),
      type: 'accordion',
      modules: [],
      title_mode: 'custom',
      title_text: 'Accordion Title',
      title_entity: '',
      show_entity_name: false,
      icon: 'mdi:chevron-down',
      header_alignment: 'apart',
      icon_side: 'right',
      default_open: false,
      // Expand behavior
      expand_direction: 'down',
      expand_style: 'push',
      close_on_outside_click: false,
      // Open/Close Logic
      open_mode: 'manual',
      open_conditions: [],
      // Global action configuration
      tap_action: { action: 'nothing' },
      hold_action: { action: 'nothing' },
      double_tap_action: { action: 'nothing' },
      // Logic (visibility) defaults
      display_mode: 'always',
      display_conditions: [],
    };
  }

  override renderDesignTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const accordionModule = module as AccordionModule;
    const lang = hass?.locale?.language || 'en';

    return html`
      ${this.injectUcFormStyles()}

      <div class="module-design-settings">
        <!-- Standard Design Tab Content (from GlobalDesignTab) -->
        <div
          style="font-size: 14px; font-weight: 600; color: var(--secondary-text-color); margin-bottom: 16px; text-transform: uppercase; letter-spacing: 0.5px;"
        >
          ${localize('editor.accordion.design.general_title', lang, 'General Module Design')}
        </div>
        ${super.renderDesignTab(module, hass, config, updateModule)}
      </div>
    `;
  }

  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const accordionModule = module as AccordionModule;
    const lang = hass?.locale?.language || 'en';
    const moduleWithDesign = accordionModule as any;
    const d = moduleWithDesign.design || {};

    return html`
      ${this.injectUcFormStyles()}
      <style>
        .color-row {
          display: flex;
          flex-direction: column;
          gap: 16px;
          margin-bottom: 16px;
        }
        .color-row > * {
          width: 100%;
          min-width: 0;
        }
        .design-field {
          margin-bottom: 16px;
        }
        .field-row {
          display: flex;
          flex-direction: column;
          gap: 16px;
          margin-bottom: 16px;
        }
        .field-row > * {
          width: 100%;
          min-width: 0;
        }
        .design-subsection {
          background: rgba(var(--rgb-primary-color), 0.05);
          border-left: 3px solid var(--primary-color);
          padding: 16px;
          margin-bottom: 24px;
          border-radius: 0 var(--uc-r-8, 8px) var(--uc-r-8, 8px) 0;
          overflow: visible;
        }
        .design-subsection ultra-color-picker {
          width: 100%;
          display: block;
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

      <div class="module-general-settings">
        <!-- Title Configuration Section -->
        ${this.renderSettingsSection(
          localize('editor.accordion.title.section_title', lang, 'Title Configuration'),
          localize(
            'editor.accordion.title.section_desc',
            lang,
            'Configure the accordion header title source and content.'
          ),
          [
            {
              title: localize('editor.accordion.title.mode', lang, 'Title Mode'),
              description: localize(
                'editor.accordion.title.mode_desc',
                lang,
                'Choose whether to use custom text or entity state as title.'
              ),
              hass,
              data: { title_mode: accordionModule.title_mode || 'custom' },
              schema: [
                this.selectField('title_mode', [
                  {
                    value: 'custom',
                    label: localize('editor.common.custom_text', lang, 'Custom Text'),
                  },
                  {
                    value: 'entity',
                    label: localize('editor.common.entity_state', lang, 'Entity State'),
                  },
                ]),
              ],
              onChange: (e: CustomEvent) => {
                const next = e.detail.value.title_mode;
                const prev = accordionModule.title_mode || 'custom';
                if (next === prev) return;
                updateModule(e.detail.value);
                setTimeout(() => {
                  this.triggerPreviewUpdate();
                }, 50);
              },
            },
          ]
        )}

        <!-- Conditional: Custom Title Text -->
        ${accordionModule.title_mode === 'custom'
          ? html`
              <div style="margin-top: -16px; margin-bottom: 32px;">
                ${this.renderConditionalFieldsGroup(
                  localize(
                    'editor.accordion.title.custom_config',
                    lang,
                    'Custom Title Configuration'
                  ),
                  this.renderFieldSection(
                    localize('editor.accordion.title.custom_text', lang, 'Title Text'),
                    localize(
                      'editor.accordion.title.custom_text_desc',
                      lang,
                      'Enter the custom text to display in the accordion header.'
                    ),
                    hass,
                    { title_text: accordionModule.title_text || '' },
                    [this.textField('title_text')],
                    (e: CustomEvent) => {
                      updateModule({ title_text: e.detail.value.title_text });
                      this.triggerPreviewUpdate();
                    }
                  )
                )}
              </div>
            `
          : ''}

        <!-- Conditional: Entity Title -->
        ${accordionModule.title_mode === 'entity'
          ? html`
              <div style="margin-top: -16px; margin-bottom: 32px;">
                ${this.renderConditionalFieldsGroup(
                  localize(
                    'editor.accordion.title.entity_config',
                    lang,
                    'Entity Title Configuration'
                  ),
                  html`
                    ${this.renderEntityPickerWithVariables(
                      hass, config, 'title_entity', accordionModule.title_entity || '',
                      (value: string) => {
                        updateModule({ title_entity: value });
                        setTimeout(() => { this.triggerPreviewUpdate(); }, 50);
                      },
                      undefined,
                      localize('editor.accordion.title.entity', lang, 'Title Entity')
                    )}
                    <div class="field-description" style="font-size: 13px !important; font-weight: 400 !important; margin-top: 4px; color: var(--secondary-text-color);">
                      ${localize('editor.accordion.title.entity_desc', lang, 'Select an entity whose state will be used as the accordion header title.')}
                    </div>

                    <!-- Show Entity Name Toggle -->
                    ${this.renderSettingsSection(
                      localize('editor.accordion.title.show_name', lang, 'Display Options'),
                      localize(
                        'editor.accordion.title.show_name_desc',
                        lang,
                        'Choose whether to show the entity name along with the state.'
                      ),
                      [
                        {
                          title: localize(
                            'editor.accordion.title.show_entity_name',
                            lang,
                            'Show Entity Name'
                          ),
                          description: localize(
                            'editor.accordion.title.show_entity_name_desc',
                            lang,
                            'Display the entity friendly name before the state value.'
                          ),
                          hass,
                          data: { show_entity_name: accordionModule.show_entity_name || false },
                          schema: [this.booleanField('show_entity_name')],
                          onChange: (e: CustomEvent) => {
                            updateModule(e.detail.value);
                            setTimeout(() => {
                              this.triggerPreviewUpdate();
                            }, 50);
                          },
                        },
                      ]
                    )}
                  `
                )}
              </div>
            `
          : ''}

        <!-- Title Icon (before or after the title text) -->
        <div
          class="settings-section"
          style="background: var(--secondary-background-color); border-radius: 8px; padding: 16px; margin-bottom: 32px;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
          >
            ${localize('editor.accordion.title_icon.section_title', lang, 'Title Icon')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.accordion.title_icon.section_desc',
              lang,
              'Optional icon shown next to the title. Leave empty for none.'
            )}
          </div>
          ${this.renderFieldSection(
            localize('editor.accordion.title_icon.icon', lang, 'Icon'),
            '',
            hass,
            { title_icon: accordionModule.title_icon || '' },
            [this.iconField('title_icon')],
            (e: CustomEvent) => {
              updateModule({ title_icon: e.detail.value?.title_icon || '' });
              setTimeout(() => {
                this.triggerPreviewUpdate();
              }, 50);
            }
          )}
          ${accordionModule.title_icon
            ? html`
                ${this.renderSegmentedField(
                  localize('editor.text.icon_position', lang, 'Icon Position'),
                  '',
                  accordionModule.title_icon_position || 'before',
                  [
                    {
                      value: 'before',
                      label: localize('editor.text.before_text', lang, 'Before Text'),
                      icon: 'mdi:format-align-left',
                    },
                    {
                      value: 'after',
                      label: localize('editor.text.after_text', lang, 'After Text'),
                      icon: 'mdi:format-align-right',
                    },
                  ],
                  next => {
                    updateModule({ title_icon_position: next as 'before' | 'after' });
                    setTimeout(() => this.triggerPreviewUpdate(), 50);
                  }
                )}
                ${this.renderColorField(
                  localize('editor.accordion.title_icon.color', lang, 'Title icon color'),
                  '',
                  hass,
                  accordionModule.title_icon_color || '',
                  '',
                  next => {
                    updateModule({ title_icon_color: next });
                    setTimeout(() => this.triggerPreviewUpdate(), 50);
                  }
                )}
              `
            : ''}
        </div>

        <!-- Icon Configuration Section -->
        ${this.renderSettingsSection(
          localize('editor.accordion.icon.section_title', lang, 'Control Icon'),
          localize(
            'editor.accordion.icon.section_desc',
            lang,
            'Configure the control icon displayed in the accordion header (defaults to chevron-down).'
          ),
          [
            {
              title: localize('editor.accordion.icon.custom', lang, 'Icon'),
              description: localize(
                'editor.accordion.icon.custom_desc',
                lang,
                'Select the icon to display as the control indicator.'
              ),
              hass,
              data: { icon: accordionModule.icon || 'mdi:chevron-down' },
              schema: [this.iconField('icon')],
              onChange: (e: CustomEvent) => {
                updateModule(e.detail.value);
                setTimeout(() => {
                  this.triggerPreviewUpdate();
                }, 50);
              },
            },
          ]
        )}

        <!-- Header Alignment Section -->
        <div
          class="settings-section"
          style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 32px;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
          >
            ${localize('editor.accordion.alignment.section_title', lang, 'Header Alignment')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.accordion.alignment.section_desc',
              lang,
              'Choose how the title and icon are positioned in the header.'
            )}
          </div>

          <!-- Alignment Mode: Center or Apart -->
          ${this.renderSegmentedField(
            localize('editor.accordion.alignment.mode', lang, 'Alignment Mode'),
            '',
            accordionModule.header_alignment || 'apart',
            [
              {
                value: 'center',
                label: localize('editor.common.center', lang, 'Center'),
                icon: 'mdi:align-horizontal-center',
              },
              {
                value: 'apart',
                label: localize('editor.common.apart', lang, 'Apart'),
                icon: 'mdi:arrow-left-right',
              },
            ],
            next => {
              updateModule({ header_alignment: next as 'center' | 'apart' });
              this.triggerPreviewUpdate();
            }
          )}

          <!-- Icon Side: Left or Right -->
          ${this.renderSegmentedField(
            localize('editor.accordion.alignment.icon_side', lang, 'Icon Side'),
            '',
            accordionModule.icon_side || 'right',
            [
              {
                value: 'left',
                label: localize('editor.common.left', lang, 'Left'),
                icon: 'mdi:arrow-left',
              },
              {
                value: 'right',
                label: localize('editor.common.right', lang, 'Right'),
                icon: 'mdi:arrow-right',
              },
            ],
            next => {
              updateModule({ icon_side: next as 'left' | 'right' });
              this.triggerPreviewUpdate();
            }
          )}
        </div>

        <!-- Expand Behavior Section -->
        <div
          class="settings-section"
          style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-bottom: 32px;"
        >
          <div
            class="section-title"
            style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
          >
            ${localize('editor.accordion.behavior.section_title', lang, 'Expand Behavior')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.accordion.behavior.section_desc',
              lang,
              'Control which direction the content opens and how it interacts with the rest of the page.'
            )}
          </div>

          <!-- Expand Direction -->
          ${this.renderSegmentedField(
            localize('editor.accordion.behavior.direction', lang, 'Expand Direction'),
            localize(
              'editor.accordion.behavior.direction_desc',
              lang,
              'Left and Right open the content sideways. Auto opens upward when the accordion sits in the lower half of the screen.'
            ),
            accordionModule.expand_direction || 'down',
            [
              {
                value: 'down',
                label: localize('editor.accordion.behavior.direction_down', lang, 'Down'),
                icon: 'mdi:arrow-down',
              },
              {
                value: 'up',
                label: localize('editor.accordion.behavior.direction_up', lang, 'Up'),
                icon: 'mdi:arrow-up',
              },
              {
                value: 'left',
                label: localize('editor.accordion.behavior.direction_left', lang, 'Left'),
                icon: 'mdi:arrow-left',
              },
              {
                value: 'right',
                label: localize('editor.accordion.behavior.direction_right', lang, 'Right'),
                icon: 'mdi:arrow-right',
              },
              {
                value: 'auto',
                label: localize('editor.accordion.behavior.direction_auto', lang, 'Auto'),
                icon: 'mdi:arrow-up-down',
              },
            ],
            next => {
              updateModule({ expand_direction: next as AccordionModule['expand_direction'] });
              this.triggerPreviewUpdate();
            }
          )}

          ${accordionModule.expand_direction === 'left' ||
          accordionModule.expand_direction === 'right'
            ? html`
                <!-- Side header style (left/right only) -->
                ${this.renderSegmentedField(
                  localize('editor.accordion.behavior.side_header', lang, 'Header Style'),
                  localize(
                    'editor.accordion.behavior.side_header_desc',
                    lang,
                    'Vertical Tab turns the header into a slim strip with the title running sideways. Bar keeps the normal header.'
                  ),
                  accordionModule.side_header_style || 'vertical',
                  [
                    {
                      value: 'vertical',
                      label: localize(
                        'editor.accordion.behavior.side_header_vertical',
                        lang,
                        'Vertical Tab'
                      ),
                      icon: 'mdi:tab',
                    },
                    {
                      value: 'horizontal',
                      label: localize('editor.accordion.behavior.side_header_horizontal', lang, 'Bar'),
                      icon: 'mdi:view-agenda-outline',
                    },
                  ],
                  next => {
                    updateModule({ side_header_style: next as 'vertical' | 'horizontal' });
                    this.triggerPreviewUpdate();
                  }
                )}

                ${(accordionModule.side_header_style || 'vertical') === 'vertical'
                  ? this.renderSegmentedField(
                      localize(
                        'editor.accordion.behavior.side_title_direction',
                        lang,
                        'Title Direction'
                      ),
                      localize(
                        'editor.accordion.behavior.side_title_direction_desc',
                        lang,
                        'Which way the sideways title reads. Auto reads upward on a tab at the left and downward on a tab at the right.'
                      ),
                      accordionModule.side_title_direction || 'auto',
                      [
                        {
                          value: 'auto',
                          label: localize('editor.accordion.behavior.side_title_auto', lang, 'Auto'),
                          icon: 'mdi:auto-fix',
                        },
                        {
                          value: 'up',
                          label: localize(
                            'editor.accordion.behavior.side_title_up',
                            lang,
                            'Reads Up'
                          ),
                          icon: 'mdi:arrow-up',
                        },
                        {
                          value: 'down',
                          label: localize(
                            'editor.accordion.behavior.side_title_down',
                            lang,
                            'Reads Down'
                          ),
                          icon: 'mdi:arrow-down',
                        },
                      ],
                      next => {
                        updateModule({
                          side_title_direction: next as AccordionModule['side_title_direction'],
                        });
                        this.triggerPreviewUpdate();
                      }
                    )
                  : ''}

                <!-- Panel width (left/right only) -->
                ${this.renderSettingsSection('', '', [
                  {
                    title: localize('editor.accordion.behavior.panel_width', lang, 'Panel Width'),
                    description: localize(
                      'editor.accordion.behavior.panel_width_desc',
                      lang,
                      'How wide the content panel is when it opens sideways, in pixels. It never grows wider than the screen.'
                    ),
                    hass,
                    data: { panel_width: accordionModule.panel_width ?? 300 },
                    schema: [this.numberField('panel_width', 80, 1200, 10)],
                    onChange: (e: CustomEvent) => {
                      const next = Number(e.detail.value?.panel_width);
                      updateModule({
                        panel_width: Number.isFinite(next) && next > 0 ? next : undefined,
                      });
                      setTimeout(() => {
                        this.triggerPreviewUpdate();
                      }, 50);
                    },
                  },
                ])}
              `
            : ''}

          <!-- Expand Style -->
          ${this.renderSegmentedField(
            localize('editor.accordion.behavior.style', lang, 'Expand Style'),
            localize(
              'editor.accordion.behavior.style_desc',
              lang,
              'In Place grows the accordion and pushes content aside. Overlay floats the open content over the page like a dropdown menu.'
            ),
            accordionModule.expand_style || 'push',
            [
              {
                value: 'push',
                label: localize('editor.accordion.behavior.style_push', lang, 'In Place'),
                icon: 'mdi:arrow-expand-vertical',
              },
              {
                value: 'overlay',
                label: localize('editor.accordion.behavior.style_overlay', lang, 'Overlay'),
                icon: 'mdi:layers-outline',
              },
            ],
            next => {
              updateModule({ expand_style: next as 'push' | 'overlay' });
              this.triggerPreviewUpdate();
            }
          )}

          <!-- Close on Outside Click -->
          ${this.renderSettingsSection('', '', [
            {
              title: localize(
                'editor.accordion.behavior.outside_click',
                lang,
                'Close on Outside Click'
              ),
              description: localize(
                'editor.accordion.behavior.outside_click_desc',
                lang,
                'Collapse the accordion whenever you click or tap anywhere outside it.'
              ),
              hass,
              data: { close_on_outside_click: accordionModule.close_on_outside_click || false },
              schema: [this.booleanField('close_on_outside_click')],
              onChange: (e: CustomEvent) => {
                updateModule(e.detail.value);
                setTimeout(() => {
                  this.triggerPreviewUpdate();
                }, 50);
              },
            },
          ])}
        </div>

        <!-- Open/Close Logic Section -->
        ${this._renderOpenCloseLogic(accordionModule, hass, updateModule)}

        <!-- Default State Section (only shown when open_mode is manual) -->
        ${(accordionModule.open_mode || 'manual') === 'manual'
          ? this.renderSettingsSection(
              localize('editor.accordion.state.section_title', lang, 'Default State'),
              localize(
                'editor.accordion.state.section_desc',
                lang,
                'Configure whether this accordion starts open or closed when the card loads.'
              ),
              [
                {
                  title: localize('editor.accordion.state.default_open', lang, 'Open by Default'),
                  description: localize(
                    'editor.accordion.state.default_open_desc',
                    lang,
                    'When enabled, the accordion will be expanded when the card initially loads.'
                  ),
                  hass,
                  data: { default_open: accordionModule.default_open || false },
                  schema: [this.booleanField('default_open')],
                  onChange: (e: CustomEvent) => {
                    updateModule(e.detail.value);
                    setTimeout(() => {
                      this.triggerPreviewUpdate();
                    }, 50);
                  },
                },
              ]
            )
          : ''}

        <!-- Container Customization Section -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.accordion.design.container_title', lang, 'Container Customization')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.accordion.design.container_desc',
              lang,
              'Customize the outer wrapper styling of the accordion.'
            )}
          </div>

          <!-- Container Background & Border Color Row -->
          <div class="color-row">
            <ultra-color-picker
              .label=${localize(
                'editor.accordion.design.container_bg_color',
                lang,
                'Background Color'
              )}
              .value=${d.container_background_color || ''}
              .defaultValue=${'var(--card-background-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, container_background_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>

            <ultra-color-picker
              .label=${localize(
                'editor.accordion.design.container_border_color',
                lang,
                'Border Color'
              )}
              .value=${d.container_border_color || ''}
              .defaultValue=${'var(--divider-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, container_border_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>
          </div>

          <!-- Container Border Width & Radius -->
          <div class="field-row">
            <div>
              ${this.renderSliderField(
                localize('editor.accordion.design.container_border_width', lang, 'Border Width'),
                '',
                d.container_border_width ?? 1,
                1,
                0,
                10,
                1,
                (value: number) => {
                  const design = { ...d, container_border_width: value };
                  updateModule({ design } as any);
                  this.triggerPreviewUpdate();
                },
                'px'
              )}
            </div>
            <div>
              ${this.renderSliderField(
                localize('editor.accordion.design.container_border_radius', lang, 'Border Radius'),
                '',
                d.container_border_radius ?? 8,
                8,
                0,
                50,
                1,
                (value: number) => {
                  const design = { ...d, container_border_radius: value };
                  updateModule({ design } as any);
                  this.triggerPreviewUpdate();
                },
                'px'
              )}
            </div>
          </div>

          <!-- Box Shadow -->
          ${this.renderFieldSection(
            localize('editor.accordion.design.container_shadow', lang, 'Box Shadow'),
            localize(
              'editor.accordion.design.container_shadow_desc',
              lang,
              'CSS box-shadow value (e.g., 0 2px 8px rgba(0,0,0,0.1))'
            ),
            hass,
            { container_shadow: d.container_shadow || '' },
            [this.textField('container_shadow')],
            (e: CustomEvent) => {
              const design = { ...d, container_shadow: e.detail.value.container_shadow };
              updateModule({ design } as any);
              this.triggerPreviewUpdate();
            }
          )}
        </div>

        <!-- Header Customization Section -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.accordion.design.header_title', lang, 'Header Customization')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.accordion.design.header_desc',
              lang,
              'Customize the clickable header bar appearance.'
            )}
          </div>

          <!-- Header Text & Background Colors -->
          <div class="color-row">
            <ultra-color-picker
              .label=${localize('editor.accordion.design.header_text_color', lang, 'Text Color')}
              .value=${d.header_text_color || ''}
              .defaultValue=${'var(--primary-text-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, header_text_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>

            <ultra-color-picker
              .label=${localize(
                'editor.accordion.design.header_bg_color',
                lang,
                'Background Color'
              )}
              .value=${d.header_background_color || ''}
              .defaultValue=${'var(--card-background-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, header_background_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>
          </div>

          <!-- Header Hover Background -->
          <div class="design-field">
            <ultra-color-picker
              .label=${localize(
                'editor.accordion.design.header_hover_color',
                lang,
                'Hover Background Color'
              )}
              .value=${d.header_hover_color || ''}
              .defaultValue=${'rgba(var(--rgb-primary-color), 0.1)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, header_hover_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>
          </div>

          <!-- Icon Color & Size -->
          <div class="color-row">
            <ultra-color-picker
              .label=${localize('editor.accordion.design.icon_color', lang, 'Icon Color')}
              .value=${d.icon_color || ''}
              .defaultValue=${'var(--primary-text-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, icon_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>

            <div>
              ${this.renderSliderField(
                localize('editor.accordion.design.icon_size', lang, 'Icon Size'),
                '',
                d.icon_size ?? 24,
                24,
                12,
                48,
                1,
                (value: number) => {
                  const design = { ...d, icon_size: value };
                  updateModule({ design } as any);
                  this.triggerPreviewUpdate();
                },
                'px'
              )}
            </div>
          </div>

          <!-- Header Font Size & Weight -->
          <div class="field-row">
            <div>
              ${this.renderSliderField(
                localize('editor.accordion.design.header_font_size', lang, 'Font Size'),
                '',
                d.header_font_size || 16,
                16,
                8,
                48,
                1,
                (value: number) => {
                  const design = { ...d, header_font_size: value };
                  updateModule({ design } as any);
                  this.triggerPreviewUpdate();
                },
                'px'
              )}
            </div>
            <div>
              ${this.renderFieldSection(
                localize('editor.accordion.design.header_font_weight', lang, 'Font Weight'),
                '',
                hass,
                { header_font_weight: d.header_font_weight || 'normal' },
                [
                  this.selectField('header_font_weight', [
                    { value: 'normal', label: 'Normal' },
                    { value: '300', label: 'Light' },
                    { value: '500', label: 'Medium' },
                    { value: '600', label: 'Semi-Bold' },
                    { value: 'bold', label: 'Bold' },
                    { value: '800', label: 'Extra Bold' },
                  ]),
                ],
                (e: CustomEvent) => {
                  const design = { ...d, header_font_weight: e.detail.value.header_font_weight };
                  updateModule({ design } as any);
                  this.triggerPreviewUpdate();
                }
              )}
            </div>
          </div>

          <!-- Header Padding -->
          ${this.renderSliderField(
            localize('editor.accordion.design.header_padding', lang, 'Header Padding'),
            localize(
              'editor.accordion.design.header_padding_desc',
              lang,
              'Padding inside the header (in pixels).'
            ),
            d.header_padding ?? 12,
            12,
            0,
            48,
            1,
            (value: number) => {
              const design = { ...d, header_padding: value };
              updateModule({ design } as any);
              this.triggerPreviewUpdate();
            },
            'px'
          )}

          <!-- Header Border Bottom -->
          <div class="color-row">
            <ultra-color-picker
              .label=${localize(
                'editor.accordion.design.header_border_color',
                lang,
                'Border Bottom Color'
              )}
              .value=${d.header_border_color || ''}
              .defaultValue=${'var(--divider-color)'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, header_border_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>

            <div>
              ${this.renderSliderField(
                localize('editor.accordion.design.header_border_width', lang, 'Border Width'),
                '',
                d.header_border_width ?? 1,
                1,
                0,
                5,
                1,
                (value: number) => {
                  const design = { ...d, header_border_width: value };
                  updateModule({ design } as any);
                  this.triggerPreviewUpdate();
                },
                'px'
              )}
            </div>
          </div>
        </div>

        <!-- Content Customization Section -->
        <div class="design-subsection">
          <div class="subsection-title">
            ${localize('editor.accordion.design.content_title', lang, 'Content Customization')}
          </div>
          <div
            style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
          >
            ${localize(
              'editor.accordion.design.content_desc',
              lang,
              'Customize the expanded content area appearance.'
            )}
          </div>

          <!-- Content Background Color -->
          <div class="design-field">
            <ultra-color-picker
              .label=${localize(
                'editor.accordion.design.content_bg_color',
                lang,
                'Background Color'
              )}
              .value=${d.content_background_color || ''}
              .defaultValue=${'transparent'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, content_background_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>
          </div>

          <!-- Content Padding -->
          ${this.renderSliderField(
            localize('editor.accordion.design.content_padding', lang, 'Content Padding'),
            localize(
              'editor.accordion.design.content_padding_desc',
              lang,
              'Padding around the content area (in pixels).'
            ),
            d.content_padding || 16,
            16,
            0,
            48,
            1,
            (value: number) => {
              const design = { ...d, content_padding: value };
              updateModule({ design } as any);
              this.triggerPreviewUpdate();
            },
            'px'
          )}

          <!-- Content Border -->
          <div class="color-row">
            <ultra-color-picker
              .label=${localize(
                'editor.accordion.design.content_border_color',
                lang,
                'Border Color'
              )}
              .value=${d.content_border_color || ''}
              .defaultValue=${'transparent'}
              .hass=${hass}
              @value-changed=${(e: CustomEvent) => {
                const design = { ...d, content_border_color: e.detail.value };
                updateModule({ design } as any);
                this.triggerPreviewUpdate();
              }}
            ></ultra-color-picker>

            <div>
              ${this.renderSliderField(
                localize('editor.accordion.design.content_border_width', lang, 'Border Width'),
                '',
                d.content_border_width ?? 0,
                0,
                0,
                5,
                1,
                (value: number) => {
                  const design = { ...d, content_border_width: value };
                  updateModule({ design } as any);
                  this.triggerPreviewUpdate();
                },
                'px'
              )}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private _renderOpenCloseLogic(
    accordionModule: AccordionModule,
    hass: HomeAssistant,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const conditions = accordionModule.open_conditions || [];
    const openMode = accordionModule.open_mode || 'manual';
    const lang = hass?.locale?.language || 'en';

    return html`
      <div
        class="settings-section"
        style="background: var(--secondary-background-color); border-radius: var(--uc-r-8, 8px); padding: 16px; margin-top: 32px;"
      >
        <div
          class="section-title"
          style="font-size: 18px; font-weight: 700; text-transform: uppercase; color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color)); margin-bottom: 16px; letter-spacing: 0.5px;"
        >
          ${localize('editor.accordion.open_logic.section_title', lang, 'Open/Close Logic')}
        </div>
        <div
          style="font-size: 13px; color: var(--secondary-text-color); margin-bottom: 16px; opacity: 0.8; line-height: 1.4;"
        >
          ${localize(
            'editor.accordion.open_logic.section_desc',
            lang,
            'Control when this accordion automatically opens or closes based on conditions.'
          )}
        </div>

        <!-- Open Mode Selection -->
        ${this.renderFieldSection(
          localize('editor.accordion.open_logic.mode_title', lang, 'Accordion State Control'),
          localize(
            'editor.accordion.open_logic.mode_desc',
            lang,
            'Choose how the accordion state is controlled.'
          ),
          hass,
          { open_mode: openMode },
          [
            this.selectField('open_mode', [
              {
                value: 'manual',
                label: localize('editor.accordion.open_logic.mode_manual', lang, 'Manual'),
              },
              {
                value: 'always',
                label: localize('editor.accordion.open_logic.mode_always', lang, 'Always Open'),
              },
              {
                value: 'every',
                label: localize(
                  'editor.accordion.open_logic.mode_every',
                  lang,
                  'Open if EVERY condition is met'
                ),
              },
              {
                value: 'any',
                label: localize(
                  'editor.accordion.open_logic.mode_any',
                  lang,
                  'Open if ANY condition is met'
                ),
              },
            ]),
          ],
          (e: CustomEvent) => {
            updateModule({ open_mode: e.detail.value.open_mode } as any);
            setTimeout(() => {
              this.triggerPreviewUpdate();
            }, 50);
          }
        )}

        <!-- Conditions List -->
        ${openMode !== 'manual' && openMode !== 'always'
          ? html`
              <div style="margin-top: 24px;">
                <div
                  style="display:flex; align-items:center; justify-content: space-between; margin-bottom: 12px;"
                >
                  <div style="font-size: 16px; font-weight: 600;">
                    ${localize('editor.accordion.open_logic.conditions', lang, 'Conditions')}
                  </div>
                  <button
                    @click=${() => {
                      const newCond = {
                        id: `cond_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                        type: 'entity_state',
                        ui_expanded: true,
                        entity: '',
                        operator: '=',
                        value: '',
                      } as any;
                      const next = [...conditions, newCond];
                      updateModule({ open_conditions: next } as any);
                    }}
                    style="display:flex; align-items:center; gap:8px; padding:6px 10px; border:1px dashed var(--primary-color); background:none; color:var(--uc-primary-ink, var(--primary-color)); border-radius:var(--uc-r-6, 6px); cursor:pointer;"
                  >
                    <ha-icon icon="mdi:plus"></ha-icon>
                    ${localize('editor.accordion.open_logic.add_condition', lang, 'Add Condition')}
                  </button>
                </div>

                <div style="display:flex; flex-direction: column; gap: 12px;">
                  ${conditions.length === 0
                    ? html`
                        <div
                          style="text-align: center; padding: 24px; color: var(--secondary-text-color); font-style: italic;"
                        >
                          ${localize(
                            'editor.accordion.open_logic.no_conditions',
                            lang,
                            'No conditions added yet. Click "Add Condition" to get started.'
                          )}
                        </div>
                      `
                    : ''}
                  ${conditions.map((cond, index) =>
                    this._renderOpenCondition(cond, index, conditions, hass, updateModule)
                  )}
                </div>
              </div>
            `
          : openMode === 'always'
            ? html`
                <div
                  style="margin-top: 16px; padding: 16px; background: rgba(var(--rgb-primary-color), 0.1); border-radius: var(--uc-r-8, 8px); text-align: center; color: var(--secondary-text-color); font-style: italic;"
                >
                  ${localize(
                    'editor.accordion.open_logic.always_note',
                    lang,
                    'Accordion will always remain open. Users can still manually close it, but it will reopen automatically.'
                  )}
                </div>
              `
            : html`
                <div
                  style="margin-top: 16px; padding: 16px; background: rgba(var(--rgb-secondary-text-color), 0.05); border-radius: var(--uc-r-8, 8px); text-align: center; color: var(--secondary-text-color); font-style: italic;"
                >
                  ${localize(
                    'editor.accordion.open_logic.manual_note',
                    lang,
                    'Accordion state is controlled manually by user clicks. Set Default State above to choose initial state.'
                  )}
                </div>
              `}
      </div>
    `;
  }

  private _renderOpenCondition(
    cond: any,
    index: number,
    conditions: any[],
    hass: HomeAssistant,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const lang = hass?.locale?.language || 'en';
    const onChange = (updates: Record<string, any>) => {
      const next = [...conditions];
      next[index] = { ...cond, ...updates };
      updateModule({ open_conditions: next } as any);
    };
    const remove = () => {
      const next = conditions.filter((_, i) => i !== index);
      updateModule({ open_conditions: next } as any);
    };

    const expanded = cond.ui_expanded !== false;
    const headerLabel = cond.custom_name || `Condition ${index + 1}`;

    return html`
      <div
        class="uc-condition-item"
        style="border:1px solid var(--divider-color); border-radius: var(--uc-r-8, 8px); background: var(--uc-pane-bg, var(--card-background-color)); overflow: hidden;"
      >
        <div
          class="uc-condition-header"
          style="display:flex; align-items:center; justify-content: space-between; gap:10px; padding: 12px 14px; border-bottom: ${expanded
            ? '1px solid var(--divider-color)'
            : 'none'};"
        >
          <div style="display:flex; align-items:center; gap:10px; min-width:0;">
            <button
              @click=${() => onChange({ ui_expanded: !expanded })}
              title=${expanded ? 'Collapse' : 'Expand'}
              style="background:none; border:none; color:var(--secondary-text-color); cursor:pointer; padding:4px;"
            >
              <ha-icon icon=${expanded ? 'mdi:chevron-down' : 'mdi:chevron-right'}></ha-icon>
            </button>
            <span
              style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"
              >${headerLabel}</span
            >
          </div>
          <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
            <button
              @click=${() => {
                const copy = {
                  ...cond,
                  id: `cond_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                };
                const next = [...conditions];
                next.splice(index + 1, 0, copy);
                updateModule({ open_conditions: next } as any);
              }}
              style="background:none; border:none; padding:4px; cursor:pointer; color: var(--secondary-text-color);"
              title="Duplicate Condition"
            >
              <ha-icon icon="mdi:content-copy" style="--mdc-icon-size: 18px;"></ha-icon>
            </button>
            <button
              @click=${remove}
              style="background:none; border:none; padding:4px; cursor:pointer; color: var(--error-color);"
              title="Remove Condition"
            >
              <ha-icon icon="mdi:trash-can-outline" style="--mdc-icon-size: 18px;"></ha-icon>
            </button>
          </div>
        </div>

        ${expanded
          ? html`
              <div style="padding: 12px 14px; display:flex; flex-direction:column; gap:12px;">
                ${this.renderFieldSection(
                  localize('editor.accordion.open_logic.custom_name', lang, 'Custom Name'),
                  localize(
                    'editor.accordion.open_logic.custom_name_desc',
                    lang,
                    'Optional: Give this condition a custom name'
                  ),
                  hass,
                  { custom_name: cond.custom_name || '' },
                  [this.textField('custom_name')],
                  (e: CustomEvent) => onChange(e.detail.value)
                )}
                ${this.renderFieldSection(
                  localize('editor.accordion.open_logic.condition_type', lang, 'Condition Type'),
                  '',
                  hass,
                  { type: cond.type || 'entity_state' },
                  [
                    this.selectField('type', [
                      {
                        value: 'entity_state',
                        label: localize(
                          'editor.accordion.open_logic.type_entity_state',
                          lang,
                          'Entity State'
                        ),
                      },
                      {
                        value: 'entity_attribute',
                        label: localize(
                          'editor.accordion.open_logic.type_entity_attribute',
                          lang,
                          'Entity Attribute'
                        ),
                      },
                      {
                        value: 'time',
                        label: localize(
                          'editor.accordion.open_logic.type_time',
                          lang,
                          'Time Range'
                        ),
                      },
                      {
                        value: 'template',
                        label: localize(
                          'editor.accordion.open_logic.type_template',
                          lang,
                          'Template'
                        ),
                      },
                    ]),
                  ],
                  (e: CustomEvent) => {
                    const newType = e.detail.value.type;
                    const base: any = { type: newType };
                    if (newType === 'entity_state') {
                      Object.assign(base, { entity: '', operator: '=', value: '' });
                    } else if (newType === 'entity_attribute') {
                      Object.assign(base, { entity: '', attribute: '', operator: '=', value: '' });
                    } else if (newType === 'time') {
                      Object.assign(base, { time_from: '00:00', time_to: '23:59' });
                    } else if (newType === 'template') {
                      Object.assign(base, { template: '' });
                    }
                    onChange(base);
                  }
                )}
                ${(() => {
                  if ((cond.type || 'entity_state') === 'entity_state') {
                    return html`
                      ${this.renderEntityPickerWithVariables(
                        hass, undefined as any, 'entity', cond.entity || '',
                        (value: string) => onChange({ entity: value }),
                        undefined,
                        localize('editor.accordion.open_logic.entity', lang, 'Entity')
                      )}
                      ${this.renderFieldSection(
                        localize('editor.accordion.open_logic.operator', lang, 'Operator'),
                        '',
                        hass,
                        { operator: cond.operator || '=' },
                        [
                          this.selectField('operator', [
                            { value: '=', label: '=' },
                            { value: '!=', label: '!=' },
                            { value: '>', label: '>' },
                            { value: '>=', label: '>=' },
                            { value: '<', label: '<' },
                            { value: '<=', label: '<=' },
                            { value: 'contains', label: 'Contains' },
                            { value: 'not_contains', label: 'Not Contains' },
                            { value: 'has_value', label: 'Has Value' },
                            { value: 'no_value', label: 'No Value' },
                          ]),
                        ],
                        (e: CustomEvent) => onChange(e.detail.value)
                      )}
                      ${this.renderFieldSection(
                        localize('editor.accordion.open_logic.value', lang, 'Value'),
                        '',
                        hass,
                        { value: cond.value || '' },
                        [this.conditionValueField('value', hass, cond)],
                        (e: CustomEvent) => onChange(e.detail.value)
                      )}
                    `;
                  }

                  if (cond.type === 'entity_attribute') {
                    return html`
                      ${this.renderEntityPickerWithVariables(
                        hass, undefined as any, 'entity', cond.entity || '',
                        (value: string) => onChange({ entity: value }),
                        undefined,
                        localize('editor.accordion.open_logic.entity', lang, 'Entity')
                      )}
                      ${this.renderFieldSection(
                        localize('editor.accordion.open_logic.attribute', lang, 'Attribute'),
                        '',
                        hass,
                        { attribute: cond.attribute || '' },
                        [this.textField('attribute')],
                        (e: CustomEvent) => onChange(e.detail.value)
                      )}
                      ${this.renderFieldSection(
                        localize('editor.accordion.open_logic.operator', lang, 'Operator'),
                        '',
                        hass,
                        { operator: cond.operator || '=' },
                        [
                          this.selectField('operator', [
                            { value: '=', label: '=' },
                            { value: '!=', label: '!=' },
                            { value: '>', label: '>' },
                            { value: '>=', label: '>=' },
                            { value: '<', label: '<' },
                            { value: '<=', label: '<=' },
                            { value: 'contains', label: 'Contains' },
                            { value: 'not_contains', label: 'Not Contains' },
                          ]),
                        ],
                        (e: CustomEvent) => onChange(e.detail.value)
                      )}
                      ${this.renderFieldSection(
                        localize('editor.accordion.open_logic.value', lang, 'Value'),
                        '',
                        hass,
                        { value: cond.value || '' },
                        [this.conditionValueField('value', hass, cond)],
                        (e: CustomEvent) => onChange(e.detail.value)
                      )}
                    `;
                  }

                  if (cond.type === 'time') {
                    return html`
                      ${this.renderFieldSection(
                        localize('editor.accordion.open_logic.time_from', lang, 'From'),
                        '',
                        hass,
                        { time_from: cond.time_from || '00:00' },
                        [this.textField('time_from')],
                        (e: CustomEvent) => onChange(e.detail.value)
                      )}
                      ${this.renderFieldSection(
                        localize('editor.accordion.open_logic.time_to', lang, 'To'),
                        '',
                        hass,
                        { time_to: cond.time_to || '23:59' },
                        [this.textField('time_to')],
                        (e: CustomEvent) => onChange(e.detail.value)
                      )}
                    `;
                  }

                  return html`
                    <div class="field-container" style="margin-bottom: 16px;">
                      <div
                        class="field-title"
                        style="font-size: 14px; font-weight: 600; margin-bottom: 8px;"
                      >
                        ${localize('editor.accordion.open_logic.template', lang, 'Template')}
                      </div>
                      <div
                        class="field-description"
                        style="font-size: 12px; margin-bottom: 8px; color: var(--secondary-text-color);"
                      >
                        ${localize(
                          'editor.accordion.open_logic.template_desc',
                          lang,
                          'Jinja2 template that should evaluate to true/false to open the accordion.'
                        )}
                      </div>
                      <ultra-template-editor
                        .hass=${hass}
                        .value=${cond.template || ''}
                        .placeholder=${"{% if states('sensor.example') | int > 50 %}true{% else %}false{% endif %}"}
                        .minHeight=${100}
                        .maxHeight=${300}
                        @value-changed=${(e: CustomEvent) => onChange({ template: e.detail.value })}
                      ></ultra-template-editor>
                    </div>
                  `;
                })()}
              </div>
            `
          : ''}
      </div>
    `;
  }

  private accordionStates = new Map<string, boolean>();

  /** Last logic-determined open state per accordion ID. Used to edge-trigger logic so it only forces the state when its RESULT changes, letting manual toggles persist between logic transitions. */
  private accordionLogicStates = new Map<string, boolean | null>();

  /** The default_open / open_mode values the stored state was initialized with, per accordion ID. If the user changes them in the editor, the stored state is reset so the new config takes effect. */
  private accordionInitConfigs = new Map<string, { defaultOpen: boolean; openMode: string }>();

  /** For expand_direction 'auto': the direction resolved from the header's viewport position at toggle time, per accordion ID. */
  private accordionResolvedDirections = new Map<string, 'down' | 'up'>();

  /** Cleanup callbacks for active document-level outside-click listeners, per accordion ID. */
  private outsideClickCleanups = new Map<string, () => void>();

  /**
   * Overlay panels float over the cards below them, but the card's own
   * stacking context (container-type on the host) traps their z-index, so
   * the next card painted over the open panel. While an overlay is open we
   * lift the stacking contexts around it; these track that per accordion ID.
   */
  private overlayContentEls = new Map<string, HTMLElement | undefined>();
  private overlayLiftWanted = new Map<string, boolean>();
  private overlayLifts = new Map<string, { el: HTMLElement; release: () => void }>();
  private overlayReleaseTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private overlayRefCallbacks = new Map<string, (el?: Element) => void>();

  private _overlayRef(moduleId: string): (el?: Element) => void {
    let cb = this.overlayRefCallbacks.get(moduleId);
    if (!cb) {
      cb = (el?: Element) => {
        this.overlayContentEls.set(moduleId, el instanceof HTMLElement ? el : undefined);
        this._applyOverlayLift(moduleId);
      };
      this.overlayRefCallbacks.set(moduleId, cb);
    }
    return cb;
  }

  private _syncOverlayLift(moduleId: string, wanted: boolean): void {
    this.overlayLiftWanted.set(moduleId, wanted);
    this._applyOverlayLift(moduleId);
  }

  private _applyOverlayLift(moduleId: string): void {
    const el = this.overlayContentEls.get(moduleId);
    const wanted = !!this.overlayLiftWanted.get(moduleId) && !!el;
    const current = this.overlayLifts.get(moduleId);
    const pendingRelease = this.overlayReleaseTimers.get(moduleId);

    if (wanted && el) {
      if (pendingRelease) {
        clearTimeout(pendingRelease);
        this.overlayReleaseTimers.delete(moduleId);
      }
      if (current && current.el === el && el.isConnected) return;
      if (current) {
        current.release();
        this.overlayLifts.delete(moduleId);
      }
      const doLift = () => {
        if (!el.isConnected || !this.overlayLiftWanted.get(moduleId)) return;
        if (this.overlayContentEls.get(moduleId) !== el) return;
        if (this.overlayLifts.get(moduleId)?.el === el) return;
        this.overlayLifts.set(moduleId, { el, release: liftStackingContexts(el) });
      };
      if (el.isConnected) doLift();
      else if (typeof requestAnimationFrame === 'function') requestAnimationFrame(doLift);
      return;
    }

    if (!current || pendingRelease) return;
    // Let the close animation finish above the neighbouring cards first.
    const timer = setTimeout(() => {
      this.overlayReleaseTimers.delete(moduleId);
      const lift = this.overlayLifts.get(moduleId);
      if (lift && !this.overlayLiftWanted.get(moduleId)) {
        lift.release();
        this.overlayLifts.delete(moduleId);
      } else if (lift && this.overlayContentEls.get(moduleId) !== lift.el) {
        lift.release();
        this.overlayLifts.delete(moduleId);
        this._applyOverlayLift(moduleId);
      }
    }, 320);
    this.overlayReleaseTimers.set(moduleId, timer);
  }

  /**
   * Keep a document-level pointerdown listener in sync with the accordion's
   * open state when close_on_outside_click is enabled. The listener closes
   * the accordion (and removes itself) on the first press outside of it.
   */
  private _syncOutsideClickListener(moduleId: string, accordionId: string, active: boolean): void {
    const existing = this.outsideClickCleanups.get(moduleId);
    if (!active) {
      if (existing) {
        existing();
        this.outsideClickCleanups.delete(moduleId);
      }
      return;
    }
    if (existing) return;

    const handler = (e: Event) => {
      const inside = e
        .composedPath()
        .some(t => t instanceof Element && t.classList?.contains(accordionId));
      if (inside) return;
      document.removeEventListener('pointerdown', handler, true);
      this.outsideClickCleanups.delete(moduleId);
      if (this.accordionStates.get(moduleId)) {
        this.accordionStates.set(moduleId, false);
        this.triggerPreviewUpdate(true);
      }
    };
    // Capture phase so stopPropagation() elsewhere on the page can't keep the accordion open.
    document.addEventListener('pointerdown', handler, true);
    this.outsideClickCleanups.set(moduleId, () =>
      document.removeEventListener('pointerdown', handler, true)
    );
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const accordionModule = module as AccordionModule;
    const moduleWithDesign = accordionModule as any;
    const d = moduleWithDesign.design || {};
    const lang = hass?.locale?.language || 'en';
    const designStyles = this.buildStyleString(this.buildDesignStyles(module, hass));
    const hoverClass = this.getHoverEffectClass(module);

    // Evaluate open/close logic
    const openMode = accordionModule.open_mode || 'manual';
    let logicDeterminedState: boolean | null = null;

    if (openMode === 'always') {
      logicDeterminedState = true;
    } else if (openMode === 'every' || openMode === 'any') {
      // Use logic service to evaluate open conditions
      logicService.setHass(hass);
      const conditionsResult = logicService.evaluateDisplayConditions(
        accordionModule.open_conditions || [],
        openMode
      );
      logicDeterminedState = conditionsResult;
    }

    // Reset stored state when the configured default_open / open_mode change
    // (e.g. edited in the editor) so the new configuration takes effect.
    const defaultOpen = accordionModule.default_open || false;
    const initConfig = this.accordionInitConfigs.get(accordionModule.id);
    if (
      initConfig &&
      (initConfig.defaultOpen !== defaultOpen || initConfig.openMode !== openMode)
    ) {
      this.accordionStates.delete(accordionModule.id);
      this.accordionLogicStates.delete(accordionModule.id);
    }
    this.accordionInitConfigs.set(accordionModule.id, { defaultOpen, openMode });

    // Initialize accordion state if not exists
    if (!this.accordionStates.has(accordionModule.id)) {
      // Use logic-determined state if available, otherwise use default_open
      const initialState = logicDeterminedState !== null ? logicDeterminedState : defaultOpen;
      this.accordionStates.set(accordionModule.id, initialState);
    } else if (
      logicDeterminedState !== null &&
      this.accordionLogicStates.get(accordionModule.id) !== logicDeterminedState
    ) {
      // Edge-trigger: only force the state when the logic RESULT changes.
      // This lets manual toggles persist between logic transitions (and lets
      // the user close an 'always' accordion after its one-time open).
      this.accordionStates.set(accordionModule.id, logicDeterminedState);
    }
    this.accordionLogicStates.set(accordionModule.id, logicDeterminedState);

    const isOpen = this.accordionStates.get(accordionModule.id) || false;

    // Expand behavior
    const expandStyle = accordionModule.expand_style || 'push';
    const isOverlay = expandStyle === 'overlay';
    const configuredDirection = accordionModule.expand_direction || 'down';
    const expandUp =
      configuredDirection === 'up' ||
      (configuredDirection === 'auto' &&
        this.accordionResolvedDirections.get(accordionModule.id) === 'up');
    // Left/right: the content panel slides out sideways next to the header.
    const isSide = configuredDirection === 'left' || configuredDirection === 'right';
    const opensRight = configuredDirection === 'right';
    const verticalTab = isSide && (accordionModule.side_header_style || 'vertical') === 'vertical';
    const panelWidthPx = Math.max(80, Number(accordionModule.panel_width) || 300);
    // Never let the panel run wider than the screen (phones).
    const panelWidthCss = `min(${panelWidthPx}px, calc(100vw - 96px))`;

    // Determine title text
    let titleText = '';
    if (accordionModule.title_mode === 'entity' && accordionModule.title_entity) {
      // Resolve $variable references to the actual entity ID before lookup.
      const titleEntityId =
        this.resolveEntity(accordionModule.title_entity, config) || accordionModule.title_entity;
      const entityState = hass?.states[titleEntityId];
      const entityName =
        entityState?.attributes?.friendly_name ||
        titleEntityId.split('.')[1] ||
        titleEntityId;
      const entityStateValue = entityState?.state || titleEntityId;

      if (accordionModule.show_entity_name) {
        titleText = `${entityName}: ${entityStateValue}`;
      } else {
        titleText = entityStateValue;
      }
    } else {
      titleText = accordionModule.title_text || localize('editor.accordion.preview.title_fallback', lang, 'Accordion Title');
    }

    const titleIcon = accordionModule.title_icon?.trim() || '';

    // Get the control icon (chevron)
    const iconToDisplay = accordionModule.icon || 'mdi:chevron-down';
    const headerAlignment = accordionModule.header_alignment || 'apart';
    const iconSide = accordionModule.icon_side || 'right';

    // Calculate header layout based on alignment mode and icon side
    let headerJustifyContent = 'space-between';
    let titleOrder = 1;
    let iconOrder = 2;

    if (headerAlignment === 'center') {
      // Center mode: icon and text together
      headerJustifyContent = 'center';
      if (iconSide === 'left') {
        // Icon on left, text on right, both centered together
        titleOrder = 2;
        iconOrder = 1;
      } else {
        // Text on left, icon on right, both centered together
        titleOrder = 1;
        iconOrder = 2;
      }
    } else {
      // Apart mode: icon and text spread out
      headerJustifyContent = 'space-between';
      if (iconSide === 'left') {
        // Icon on far left, text on far right
        titleOrder = 2;
        iconOrder = 1;
      } else {
        // Text on far left, icon on far right
        titleOrder = 1;
        iconOrder = 2;
      }
    }

    // Container styles - using design properties
    const containerBorderWidth = d.container_border_width ?? 1;
    const containerBorderColor = d.container_border_color || 'var(--divider-color)';
    const containerBorderRadius = d.container_border_radius ?? 8;
    const containerBackground = d.container_background_color || 'var(--uc-pane-bg, var(--card-background-color))';
    const containerStyles = {
      border: `${containerBorderWidth}px solid ${containerBorderColor}`,
      borderRadius: `${containerBorderRadius}px`,
      // Overlay content is absolutely positioned outside the container box,
      // so it must not be clipped.
      overflow: isOverlay ? 'visible' : 'hidden',
      position: 'relative',
      display: 'flex',
      // In-place upward expansion renders the content above the header.
      flexDirection: !isOverlay && expandUp ? 'column-reverse' : 'column',
      background: containerBackground,
      boxShadow: d.container_shadow || 'none',
    };
    if (isSide) {
      Object.assign(containerStyles, {
        // Header and panel sit side by side; opening left puts the panel
        // before the header.
        flexDirection: isOverlay || opensRight ? 'row' : 'row-reverse',
        alignItems: 'stretch',
        width: 'fit-content',
        maxWidth: '100%',
      });
    }

    // Header styles - using design properties
    const headerPadding = d.header_padding ?? 12;
    const headerBorderWidth = d.header_border_width ?? 1;
    const headerBorderColor = d.header_border_color || 'var(--divider-color)';
    const headerBackground = d.header_background_color || 'var(--uc-pane-bg, var(--card-background-color))';
    const headerStyles: Record<string, string> = {
      display: 'flex',
      alignItems: 'center',
      justifyContent: headerJustifyContent,
      padding: `${headerPadding}px 16px`,
      cursor: 'pointer',
      background: headerBackground,
      color: d.header_text_color || 'var(--primary-text-color)',
      fontSize: d.header_font_size ? `${d.header_font_size}px` : '16px',
      fontWeight: d.header_font_weight || 'normal',
      transition: 'background 0.2s',
      userSelect: 'none',
      gap: headerAlignment === 'center' ? '8px' : '0',
    };
    // The header is a box of its own: on a single-module card the container's
    // shell (and its clipping corners) is stripped, so it carries the corners itself.
    {
      const r = `min(calc(${containerBorderRadius}px * var(--uc-radius-scale, 1)), var(--uc-radius-inner, 999px))`;
      headerStyles.borderRadius = isOpen && !isOverlay
        ? isSide
          ? opensRight ? `${r} 0 0 ${r}` : `0 ${r} ${r} 0`
          : expandUp ? `0 0 ${r} ${r}` : `${r} ${r} 0 0`
        : r;
    }
    if (isSide) {
      headerStyles.flexShrink = '0';
      if (verticalTab) {
        Object.assign(headerStyles, {
          flexDirection: 'column',
          padding: `16px ${headerPadding}px`,
          gap: '8px',
        });
      }
      // Divider between the header and the panel beside it (only while open,
      // so a closed tab doesn't show a doubled edge).
      if (!isOverlay && isOpen) {
        headerStyles[opensRight ? 'borderRight' : 'borderLeft'] =
          `${headerBorderWidth}px solid ${headerBorderColor}`;
      }
    } else {
      // The divider sits between header and content, which is above the
      // header when expanding upward in place.
      headerStyles[!isOverlay && expandUp ? 'borderTop' : 'borderBottom'] =
        `${headerBorderWidth}px solid ${headerBorderColor}`;
    }

    // Content styles - using design properties
    const contentBorderWidth = d.content_border_width ?? 0;
    const contentBorderColor = d.content_border_color || 'transparent';
    const contentBackground = d.content_background_color || 'transparent';
    // Floating (overlay) panel colour: the content background if one is set,
    // otherwise the accordion's background.
    const overlayPanelBackground =
      contentBackground !== 'transparent' ? contentBackground : containerBackground;
    const overlayBaseBackground =
      'var(--card-background-color, var(--ha-card-background, var(--primary-background-color, #fff)))';
    const contentStyles: Record<string, string> = {
      // Large cap keeps the max-height open/close transition working while
      // overflow:visible when open ensures even taller content is never
      // clipped (the old 2000px + overflow:hidden combo cut long content off).
      maxHeight: isOpen ? '10000px' : '0',
      overflow: isOpen ? 'visible' : 'hidden',
      transition: 'max-height 0.3s ease-in-out, padding 0.3s ease-in-out',
      background: contentBackground,
      padding: isOpen ? `${d.content_padding || 16}px` : '0',
      borderTop:
        contentBorderWidth > 0 ? `${contentBorderWidth}px solid ${contentBorderColor}` : 'none',
    };
    if (isOverlay) {
      // Float the open content over the page, anchored to the header like a
      // dropdown menu, instead of pushing the modules below it out of the way.
      Object.assign(contentStyles, {
        position: 'absolute',
        left: '0',
        right: '0',
        [expandUp ? 'bottom' : 'top']: '100%',
        [expandUp ? 'marginBottom' : 'marginTop']: '4px',
        zIndex: '1000',
        // Opaque base so the page never shows through the floating panel,
        // even when the pane colour is see-through (outline/minimal themes,
        // rgba or 'transparent' backgrounds). The chosen panel colour is
        // painted on top of it by the ::before rule in the render's <style>.
        background: overlayBaseBackground,
        borderRadius: `${containerBorderRadius}px`,
        border: isOpen ? `${containerBorderWidth}px solid ${containerBorderColor}` : 'none',
        boxShadow: isOpen ? d.container_shadow || '0 4px 16px rgba(0, 0, 0, 0.25)' : 'none',
      });
    }
    if (isSide) {
      // Sideways: animate the width instead of the height. The children live
      // in a fixed-width inner box so they don't squash while it slides.
      Object.assign(contentStyles, {
        maxHeight: 'none',
        width: isOpen ? panelWidthCss : '0',
        flexShrink: '0',
        overflow: 'hidden',
        padding: '0',
        transition: 'width 0.3s ease-in-out',
        borderTop: 'none',
        [opensRight ? 'borderLeft' : 'borderRight']:
          contentBorderWidth > 0 ? `${contentBorderWidth}px solid ${contentBorderColor}` : 'none',
      });
      if (isOverlay) {
        Object.assign(contentStyles, {
          top: '0',
          bottom: 'auto',
          left: opensRight ? '100%' : 'auto',
          right: opensRight ? 'auto' : '100%',
          marginTop: '0',
          marginBottom: '0',
          [opensRight ? 'marginLeft' : 'marginRight']: '4px',
          minHeight: '100%',
        });
      }
    }

    // Chevron icon styles - using design properties
    const iconSize = d.icon_size ?? 24;
    const iconColor = d.icon_color || 'inherit';
    // Sideways the chevron points toward where the panel opens, then flips.
    const sideAngle = opensRight ? -90 : 90;
    const chevronStyles = {
      transform: isSide
        ? `rotate(${isOpen ? -sideAngle : sideAngle}deg)`
        : isOpen
          ? 'rotate(180deg)'
          : 'rotate(0deg)',
      transition: 'transform 0.3s ease',
      order: iconOrder,
      flexShrink: 0,
      color: iconColor,
    };

    // Title styles
    const titleStyles: Record<string, string | number> = {
      order: titleOrder,
      flexShrink: headerAlignment === 'apart' ? 1 : 0,
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap' as const,
    };
    if (verticalTab) {
      // Title runs along the tab: bottom-to-top on a left-hand tab,
      // top-to-bottom on a right-hand one.
      titleStyles.writingMode = 'vertical-rl';
      titleStyles.minHeight = 0;
      // Optional override: 'up' always reads bottom-to-top, 'down' top-to-bottom.
      const titleDirection = accordionModule.side_title_direction || 'auto';
      const readsUp = titleDirection === 'auto' ? opensRight : titleDirection === 'up';
      if (readsUp) titleStyles.transform = 'rotate(180deg)';
    }

    // Hover color for header
    const headerHoverColor = d.header_hover_color || 'rgba(var(--rgb-primary-color), 0.1)';

    // Global tap/hold/double-tap actions on the accordion container (the
    // header keeps its toggle role and never triggers these).
    const gestureHandlers = this.createGestureHandlers(
      accordionModule.id,
      {
        tap_action: accordionModule.tap_action,
        hold_action: accordionModule.hold_action,
        double_tap_action: accordionModule.double_tap_action,
        entity: (accordionModule as any).entity,
        module: accordionModule,
      },
      hass,
      config
    );
    const isActionConfigured = (action?: { action?: string }) =>
      !!action && action.action !== 'nothing' && action.action !== 'default';
    const hasAccordionActions =
      isActionConfigured(accordionModule.tap_action) ||
      isActionConfigured(accordionModule.hold_action) ||
      isActionConfigured(accordionModule.double_tap_action);
    // Keep header pointer events from reaching the container's gesture
    // handlers so a header click only toggles and never double-fires actions.
    const stopHeaderPointer = (e: PointerEvent) => e.stopPropagation();

    // Toggle handler
    const handleToggle = (e: Event) => {
      e.stopPropagation(); // Prevent nested accordion toggles
      const currentState = this.accordionStates.get(accordionModule.id) || false;
      // Auto direction: decide up vs down from the header's viewport position
      // at the moment the accordion is opened.
      if (!currentState && configuredDirection === 'auto') {
        const headerEl = e.currentTarget as HTMLElement | null;
        const rect = headerEl?.getBoundingClientRect?.();
        const viewportH = typeof window !== 'undefined' ? window.innerHeight : 0;
        this.accordionResolvedDirections.set(
          accordionModule.id,
          rect && viewportH && rect.top + rect.height / 2 > viewportH / 2 ? 'up' : 'down'
        );
      }
      this.accordionStates.set(accordionModule.id, !currentState);
      this.triggerPreviewUpdate(true);
    };

    // Render child modules
    const hasChildren = accordionModule.modules && accordionModule.modules.length > 0;

    // Generate unique ID for scoped hover styles
    const accordionId = `accordion-${accordionModule.id.replace(/[^a-zA-Z0-9]/g, '')}`;

    // Close-on-outside-click: attach/detach the document listener based on
    // the current open state.
    this._syncOutsideClickListener(
      accordionModule.id,
      accordionId,
      isOpen && !!accordionModule.close_on_outside_click
    );
    this._syncOverlayLift(accordionModule.id, isOpen && isOverlay);

    const renderBody = () =>
      isOpen && hasChildren
        ? accordionModule.modules.map(childModule =>
            this._renderAccordionChild(childModule, hass, moduleWithDesign, config, previewContext)
          )
        : isOpen && !hasChildren
          ? html`
              <div
                style="padding: 24px; text-align: center; color: var(--secondary-text-color); font-style: italic;"
              >
                ${localize(
                  'editor.accordion.preview.no_modules',
                  lang,
                  'No modules added. Add modules to this accordion in the Layout tab.'
                )}
              </div>
            `
          : '';

    return this.wrapWithAnimation(html`
      <style>
        .${accordionId} .ultra-accordion-header:hover {
          background: ${headerHoverColor} !important;
        }
        ${isOverlay
          ? `.${accordionId} > .ultra-accordion-content::before {
              content: '';
              position: absolute;
              inset: 0;
              z-index: -1;
              border-radius: inherit;
              pointer-events: none;
              background: ${overlayPanelBackground};
            }`
          : ''}
      </style>
      <div
        class="ultra-accordion-container ${hoverClass} ${accordionId}"
        data-uc-role="pane"
        style="${this.buildStyleString(containerStyles)}; ${designStyles}${hasAccordionActions
          ? '; cursor: pointer'
          : ''}"
        @pointerdown=${hasAccordionActions ? gestureHandlers.onPointerDown : null}
        @pointermove=${hasAccordionActions ? gestureHandlers.onPointerMove : null}
        @pointerup=${hasAccordionActions ? gestureHandlers.onPointerUp : null}
        @pointercancel=${hasAccordionActions ? gestureHandlers.onPointerCancel : null}
        @pointerleave=${hasAccordionActions ? gestureHandlers.onPointerLeave : null}
      >
        <!-- Accordion Header -->
        <div
          class="ultra-accordion-header"
          style="${this.buildStyleString(headerStyles)}"
          role="button"
          tabindex="0"
          aria-expanded="${isOpen}"
          aria-label="${titleText}${isOpen ? ', expanded' : ', collapsed'}"
          @pointerdown=${hasAccordionActions ? stopHeaderPointer : null}
          @pointerup=${hasAccordionActions ? stopHeaderPointer : null}
          @click=${handleToggle}
          @keydown=${(e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleToggle(e);
            }
          }}
        >
          <!-- Title -->
          ${titleIcon
            ? html`<span
                class="ultra-accordion-title ultra-accordion-title--with-icon"
                style="${this.buildStyleString({ ...titleStyles, display: 'flex', alignItems: 'center', gap: '8px' })}"
              >
                ${accordionModule.title_icon_position === 'after'
                  ? html`<span style="min-width: 0; overflow: hidden; text-overflow: ellipsis;">${titleText}</span>
                      <ha-icon
                        icon="${titleIcon}"
                        style="flex-shrink: 0; --mdc-icon-size: 1.25em; color: ${accordionModule.title_icon_color || 'inherit'};"
                      ></ha-icon>`
                  : html`<ha-icon
                        icon="${titleIcon}"
                        style="flex-shrink: 0; --mdc-icon-size: 1.25em; color: ${accordionModule.title_icon_color || 'inherit'};"
                      ></ha-icon>
                      <span style="min-width: 0; overflow: hidden; text-overflow: ellipsis;">${titleText}</span>`}
              </span>`
            : html`<span class="ultra-accordion-title" style="${this.buildStyleString(titleStyles)}"
                >${titleText}</span
              >`}

          <!-- Control Icon (Chevron) -->
          <ha-icon
            icon="${iconToDisplay}"
            style="${this.buildStyleString(chevronStyles)}; --mdc-icon-size: ${iconSize}px;"
          ></ha-icon>
        </div>

        <!-- Accordion Content -->
        <div
          class="ultra-accordion-content"
          style="${this.buildStyleString(contentStyles)}"
          ${ref(this._overlayRef(accordionModule.id))}
        >
          ${isSide
            ? html`<div
                class="ultra-accordion-side-panel"
                style="width: ${panelWidthCss}; box-sizing: border-box; padding: ${d.content_padding ||
                16}px;"
              >
                ${renderBody()}
              </div>`
            : renderBody()}
        </div>
      </div>
    `, module, hass);
  }

  private _renderAccordionChild(
    childModule: CardModule,
    hass: HomeAssistant,
    layoutDesign: any,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const registry = getModuleRegistry();
    const childModuleHandler = registry.getModule(childModule.type);
    if (!childModuleHandler) {
      return ucModulePreviewService.renderModuleLoadingState(childModule);
    }

    // Merge the accordion's design into the child, matching what
    // horizontal/vertical/stack layouts do for their children.
    const moduleToRender = this.applyLayoutDesignToChild(childModule, layoutDesign);

    // Check visibility (same rules as horizontal/vertical layouts:
    // module-level conditions AND design-tab logic_* properties)
    logicService.setHass(hass);
    const childWithDesign = moduleToRender as CardModule & {
      design?: Record<string, unknown>;
    };
    const isVisible = logicService.evaluateModuleVisibility(moduleToRender);
    const globalLogicVisible = logicService.evaluateLogicProperties({
      logic_entity: childWithDesign?.design?.logic_entity,
      logic_attribute: childWithDesign?.design?.logic_attribute,
      logic_operator: childWithDesign?.design?.logic_operator,
      logic_value: childWithDesign?.design?.logic_value,
    });
    if (!isVisible || !globalLogicVisible) return html``;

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
    } else if (ucCloudAuthService.isAuthenticated()) {
      const cloudUser = ucCloudAuthService.getCurrentUser();
      if (
        cloudUser?.subscription?.tier === 'pro' &&
        cloudUser?.subscription?.status === 'active'
      ) {
        hasProAccess = true;
      }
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

    const moduleContent = html`
      <div class="accordion-child-module" style="margin-bottom: 8px;">
        ${childModuleHandler.renderPreview(
          autoMigrateCardModule(moduleToRender),
          hass,
          config,
          previewContext
        )}
      </div>
    `;

    return wrapChildModuleAnimation(moduleToRender, hass, moduleContent);
  }

  /**
   * Apply layout module design properties to child modules, mirroring
   * horizontal/vertical/stack layout behavior. Text, shadow, and animation
   * properties pass through; container sizing, backgrounds, and borders are
   * intentionally not propagated.
   */
  private applyLayoutDesignToChild(childModule: CardModule, layoutDesign: any): CardModule {
    const mergedModule = { ...childModule } as any;
    const childDesign = (childModule as any).design || {};
    const hasExplicitMargin =
      childDesign.margin_top !== undefined ||
      childDesign.margin_bottom !== undefined ||
      childDesign.margin_left !== undefined ||
      childDesign.margin_right !== undefined ||
      (childModule as any).margin_top !== undefined ||
      (childModule as any).margin_bottom !== undefined ||
      (childModule as any).margin_left !== undefined ||
      (childModule as any).margin_right !== undefined;

    if (!hasExplicitMargin) {
      mergedModule.margin_top = '0';
      mergedModule.margin_bottom = '0';
      mergedModule.margin_left = '0';
      mergedModule.margin_right = '0';
    }

    if (layoutDesign.color) mergedModule.color = layoutDesign.color;
    if (layoutDesign.font_size) mergedModule.font_size = layoutDesign.font_size;
    if (layoutDesign.font_family) mergedModule.font_family = layoutDesign.font_family;
    if (layoutDesign.font_weight) mergedModule.font_weight = layoutDesign.font_weight;
    if (layoutDesign.text_align) mergedModule.text_align = layoutDesign.text_align;
    if (layoutDesign.line_height) mergedModule.line_height = layoutDesign.line_height;
    if (layoutDesign.letter_spacing) mergedModule.letter_spacing = layoutDesign.letter_spacing;
    if (layoutDesign.text_transform) mergedModule.text_transform = layoutDesign.text_transform;
    if (layoutDesign.font_style) mergedModule.font_style = layoutDesign.font_style;
    if (layoutDesign.white_space) mergedModule.white_space = layoutDesign.white_space;

    if (layoutDesign.text_shadow_h) mergedModule.text_shadow_h = layoutDesign.text_shadow_h;
    if (layoutDesign.text_shadow_v) mergedModule.text_shadow_v = layoutDesign.text_shadow_v;
    if (layoutDesign.text_shadow_blur)
      mergedModule.text_shadow_blur = layoutDesign.text_shadow_blur;
    if (layoutDesign.text_shadow_color)
      mergedModule.text_shadow_color = layoutDesign.text_shadow_color;
    if (layoutDesign.box_shadow_h) mergedModule.box_shadow_h = layoutDesign.box_shadow_h;
    if (layoutDesign.box_shadow_v) mergedModule.box_shadow_v = layoutDesign.box_shadow_v;
    if (layoutDesign.box_shadow_blur) mergedModule.box_shadow_blur = layoutDesign.box_shadow_blur;
    if (layoutDesign.box_shadow_spread)
      mergedModule.box_shadow_spread = layoutDesign.box_shadow_spread;
    if (layoutDesign.box_shadow_color)
      mergedModule.box_shadow_color = layoutDesign.box_shadow_color;

    if (layoutDesign.animation_type) mergedModule.animation_type = layoutDesign.animation_type;
    if (layoutDesign.animation_entity)
      mergedModule.animation_entity = layoutDesign.animation_entity;
    if (layoutDesign.animation_trigger_type)
      mergedModule.animation_trigger_type = layoutDesign.animation_trigger_type;
    if (layoutDesign.animation_attribute)
      mergedModule.animation_attribute = layoutDesign.animation_attribute;
    if (layoutDesign.animation_state) mergedModule.animation_state = layoutDesign.animation_state;
    if (layoutDesign.intro_animation) mergedModule.intro_animation = layoutDesign.intro_animation;
    if (layoutDesign.outro_animation) mergedModule.outro_animation = layoutDesign.outro_animation;
    if (layoutDesign.animation_duration)
      mergedModule.animation_duration = layoutDesign.animation_duration;
    if (layoutDesign.animation_delay) mergedModule.animation_delay = layoutDesign.animation_delay;
    if (layoutDesign.animation_timing)
      mergedModule.animation_timing = layoutDesign.animation_timing;

    return mergedModule as CardModule;
  }

  override validate(module: CardModule): { valid: boolean; errors: string[] } {
    const baseValidation = super.validate(module);
    const accordionModule = module as AccordionModule;
    const errors = [...baseValidation.errors];

    // Validate modules array exists
    if (!accordionModule.modules) {
      errors.push('Modules array is required');
    }

    // Validate title mode and corresponding fields
    if (accordionModule.title_mode === 'custom' && !accordionModule.title_text?.trim()) {
      errors.push('Title text is required when using custom title mode');
    }

    if (accordionModule.title_mode === 'entity' && !accordionModule.title_entity?.trim()) {
      errors.push('Title entity is required when using entity title mode');
    }

    // Note: Removed icon_mode and icon_position validation as they are no longer used

    // Note: Nesting depth validation removed - users can nest layouts as deep as they want

    return { valid: errors.length === 0, errors };
  }

  getStyles(): string {
    return `
      ${BaseUltraModule.getSliderStyles()}
    `;
  }
}
