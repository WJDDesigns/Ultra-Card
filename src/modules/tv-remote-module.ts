import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type {
  CardModule,
  ModuleActionConfig,
  TvRemoteAppShortcut,
  TvRemoteButtonId,
  TvRemoteButtonMap,
  TvRemoteModule,
  UltraCardConfig,
} from '../types';
import { UltraLinkComponent } from '../components/ultra-link';
import { localize } from '../localize/localize';
import { UcKitModule } from './shared/uc-kit-module';
import {
  buildEntityPressCall,
  buildKeyCall,
  buildLaunchCall,
  resolveCommandSet,
  type TvKey,
  type TvServiceCall,
} from '../services/uc-tv-remote-service';
import {
  deviceSiblings,
  entityPlatform,
  friendlyName,
  haptic,
  kitId,
  liveState,
  resolveLook,
} from '../utils/uc-module-kit';

/** First media_player on the same device as the remote (volume, sources, now playing). */
export function findPairedMediaPlayer(hass: HomeAssistant | undefined, remoteId: string): string {
  if (!hass || !remoteId || remoteId.startsWith('media_player.')) return '';
  return deviceSiblings(hass, remoteId).find(id => id.startsWith('media_player.')) || '';
}

/** Buttons in the order the editor lists them, with their default label and icon. */
const MAPPABLE_BUTTONS: Array<[TvRemoteButtonId, string, string]> = [
  ['power', 'Power', 'mdi:power'],
  ['up', 'Up', 'mdi:chevron-up'],
  ['down', 'Down', 'mdi:chevron-down'],
  ['left', 'Left', 'mdi:chevron-left'],
  ['right', 'Right', 'mdi:chevron-right'],
  ['ok', 'OK', 'mdi:circle-medium'],
  ['back', 'Back', 'mdi:arrow-left'],
  ['home', 'Home', 'mdi:home-outline'],
  ['menu', 'Menu', 'mdi:menu'],
  ['play_pause', 'Play / pause', 'mdi:play-pause'],
  ['rewind', 'Rewind', 'mdi:rewind'],
  ['forward', 'Fast forward', 'mdi:fast-forward'],
  ['volume_down', 'Volume down', 'mdi:volume-minus'],
  ['mute', 'Mute', 'mdi:volume-high'],
  ['volume_up', 'Volume up', 'mdi:volume-plus'],
  ['channel_down', 'Channel down', 'mdi:minus'],
  ['channel_up', 'Channel up', 'mdi:plus'],
];

function hasAction(a: ModuleActionConfig | undefined): boolean {
  return !!a && !!a.action && a.action !== 'nothing';
}

/** True when a button is mapped to an entity or action of its own. */
export function isCustomMapped(map: TvRemoteButtonMap | undefined): boolean {
  if (!map) return false;
  if (map.mode === 'entity') return !!map.entity;
  if (map.mode === 'action') return hasAction(map.action);
  return false;
}

/** The remote works without a TV entity as long as something is mapped by hand. */
export function hasCustomControls(m: TvRemoteModule): boolean {
  if (Object.values(m.buttons || {}).some(b => isCustomMapped(b))) return true;
  return (m.apps || []).some(
    a => (a.kind === 'entity' && !!a.entity) || (a.kind === 'action' && hasAction(a.action))
  );
}

const REPEAT_KEYS = new Set<TvKey>([
  'up',
  'down',
  'left',
  'right',
  'volume_up',
  'volume_down',
  'channel_up',
  'channel_down',
]);

export class UltraTvRemoteModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'tv_remote',
    title: 'TV Remote',
    description: 'Full TV remote: d-pad, back and home, volume, channels, inputs and app shortcuts',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:remote-tv',
    category: 'interactive',
    tags: [
      'remote',
      'tv',
      'android tv',
      'apple tv',
      'roku',
      'samsung',
      'lg',
      'harmony',
      'media',
      'interactive',
    ],
  };

  private _repeatTimer: ReturnType<typeof setTimeout> | null = null;
  private _repeatInterval: ReturnType<typeof setInterval> | null = null;
  private _repeated = false;

  constructor() {
    super();
    this.kitControlSelectors = ['.uc-kit-ctl', '.uc-tv-ctl'];
  }

  createDefault(id?: string, hass?: HomeAssistant): TvRemoteModule {
    const remote = hass
      ? Object.keys(hass.states || {}).find(e => e.startsWith('remote.')) || ''
      : '';
    return {
      id: id || this.generateId('tv_remote'),
      type: 'tv_remote',
      entity: remote,
      media_player_entity: remote ? findPairedMediaPlayer(hass, remote) : '',
      name: '',
      command_set: 'auto',
      show_name: true,
      show_now_playing: true,
      show_dpad: true,
      show_navigation: true,
      show_volume: true,
      show_channels: false,
      show_sources: true,
      dpad_style: 'circle',
      apps: [],
      tap_action: { action: 'nothing' },
      hold_action: { action: 'nothing' },
      double_tap_action: { action: 'nothing' },
      display_mode: 'always',
      display_conditions: [],
    };
  }

  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    _config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const m = module as TvRemoteModule;
    const lang = hass?.locale?.language || 'en';
    const set = (updates: Partial<TvRemoteModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const apps = m.apps || [];
    const setApp = (i: number, patch: Partial<TvRemoteAppShortcut>) =>
      set({ apps: apps.map((a, idx) => (idx === i ? { ...a, ...patch } : a)) });
    const toggles: Array<[keyof TvRemoteModule, string]> = [
      ['show_name', localize('editor.tv_remote.show_name', lang, 'Show name')],
      [
        'show_now_playing',
        localize('editor.tv_remote.show_now_playing', lang, 'Show what is playing'),
      ],
      ['show_dpad', localize('editor.tv_remote.show_dpad', lang, 'Show d-pad')],
      [
        'show_navigation',
        localize('editor.tv_remote.show_navigation', lang, 'Show back, home and menu'),
      ],
      ['show_volume', localize('editor.tv_remote.show_volume', lang, 'Show volume')],
      ['show_channels', localize('editor.tv_remote.show_channels', lang, 'Show channel up / down')],
      ['show_media', localize('editor.tv_remote.show_media', lang, 'Show rewind and fast forward')],
      [
        'show_sources',
        localize('editor.tv_remote.show_sources', lang, 'Show inputs and activities'),
      ],
    ];

    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSettingsSection(
          localize('editor.tv_remote.tv_section', lang, 'TV'),
          localize(
            'editor.tv_remote.tv_section_desc',
            lang,
            'Pick the TV remote. The matching media player is found for you so volume, inputs and now playing work.'
          ),
          [
            {
              title: localize('editor.tv_remote.entity', lang, 'Remote'),
              description: localize(
                'editor.tv_remote.entity_desc',
                lang,
                'A remote entity (Android TV, Apple TV, Roku, Samsung, Harmony) or an LG webOS media player. Optional when you map the buttons yourself below.'
              ),
              hass,
              data: { entity: m.entity || '' },
              schema: [
                { name: 'entity', selector: { entity: { domain: ['remote', 'media_player'] } } },
              ],
              onChange: (e: CustomEvent) => {
                const entity = e.detail.value?.entity ?? '';
                set({
                  entity,
                  media_player_entity: m.media_player_entity || findPairedMediaPlayer(hass, entity),
                });
              },
            },
            {
              title: localize('editor.tv_remote.media_player', lang, 'Media player'),
              description: localize(
                'editor.tv_remote.media_player_desc',
                lang,
                'Optional. Used for volume, inputs and what is playing.'
              ),
              hass,
              data: { media_player_entity: m.media_player_entity || '' },
              schema: [
                { name: 'media_player_entity', selector: { entity: { domain: 'media_player' } } },
              ],
              onChange: (e: CustomEvent) =>
                set({ media_player_entity: e.detail.value?.media_player_entity ?? '' }),
            },
            {
              title: localize('editor.tv_remote.name', lang, 'Name'),
              description: localize(
                'editor.tv_remote.name_desc',
                lang,
                'Leave blank to use the TV name.'
              ),
              hass,
              data: { name: m.name || '' },
              schema: [this.textField('name')],
              onChange: (e: CustomEvent) => set({ name: e.detail.value?.name ?? '' }),
            },
          ]
        )}
        ${this.renderSettingsSection(
          localize('editor.tv_remote.display_section', lang, 'Display'),
          '',
          toggles.map(([key, title]) => ({
            title,
            description: '',
            hass,
            data: {
              [key]:
                key === 'show_channels' || key === 'show_media'
                  ? m[key] === true
                  : m[key] !== false,
            },
            schema: [this.booleanField(key as string)],
            onChange: (e: CustomEvent) =>
              set({ [key]: e.detail.value?.[key] } as Partial<TvRemoteModule>),
          }))
        )}
        ${this.renderSegmentedField(
          localize('editor.tv_remote.layout', lang, 'Layout'),
          '',
          m.layout || 'classic',
          [
            {
              value: 'classic',
              label: localize('editor.tv_remote.layout_classic', lang, 'Classic'),
            },
            {
              value: 'compact',
              label: localize('editor.tv_remote.layout_compact', lang, 'Compact'),
            },
            {
              value: 'side',
              label: localize('editor.tv_remote.layout_side', lang, 'Side by side'),
            },
          ],
          (v: string) => set({ layout: v as TvRemoteModule['layout'] })
        )}
        ${this.renderSegmentedField(
          localize('editor.tv_remote.dpad_style', lang, 'D-pad style'),
          '',
          m.dpad_style || 'circle',
          [
            { value: 'circle', label: localize('editor.tv_remote.dpad_circle', lang, 'Circle') },
            { value: 'buttons', label: localize('editor.tv_remote.dpad_buttons', lang, 'Buttons') },
          ],
          (v: string) => set({ dpad_style: v as TvRemoteModule['dpad_style'] })
        )}
        ${this.renderSettingsSection(
          localize('editor.tv_remote.apps_section', lang, 'App shortcuts'),
          localize(
            'editor.tv_remote.apps_section_desc',
            lang,
            'One-tap buttons. The target is an input or app name from the media player, a Harmony activity, or an Android TV app link such as https://www.netflix.com/title.'
          ),
          [],
          html`
            ${apps.map(
              (app, i) =>
                html`${this.renderConditionalFieldsGroup(
                  app.name || localize('editor.tv_remote.app', lang, 'App'),
                  html`
                    ${this.renderFieldSection(
                      localize('editor.tv_remote.app_name', lang, 'Label'),
                      '',
                      hass,
                      { name: app.name || '' },
                      [this.textField('name')],
                      (e: CustomEvent) => setApp(i, { name: e.detail.value?.name ?? '' })
                    )}
                    ${this.renderSegmentedField(
                      localize('editor.tv_remote.app_kind', lang, 'Does'),
                      '',
                      app.kind || 'launch',
                      [
                        {
                          value: 'launch',
                          label: localize(
                            'editor.tv_remote.app_kind_launch',
                            lang,
                            'Open input or app'
                          ),
                        },
                        {
                          value: 'entity',
                          label: localize('editor.tv_remote.map_entity', lang, 'Press entity'),
                        },
                        {
                          value: 'action',
                          label: localize('editor.tv_remote.map_action', lang, 'Run action'),
                        },
                      ],
                      (v: string) => setApp(i, { kind: v as TvRemoteAppShortcut['kind'] })
                    )}
                    ${
                      (app.kind || 'launch') === 'launch'
                        ? this.renderFieldSection(
                            localize('editor.tv_remote.app_target', lang, 'Input, app or activity'),
                            '',
                            hass,
                            { target: app.target || '' },
                            [this.textField('target')],
                            (e: CustomEvent) => setApp(i, { target: e.detail.value?.target ?? '' })
                          )
                        : app.kind === 'entity'
                          ? this.renderFieldSection(
                              localize('editor.tv_remote.map_entity_field', lang, 'Entity'),
                              localize(
                                'editor.tv_remote.map_entity_desc',
                                lang,
                                'Buttons are pressed, scripts and scenes run, automations trigger, anything else toggles.'
                              ),
                              hass,
                              { entity: app.entity || '' },
                              [{ name: 'entity', selector: { entity: {} } }],
                              (e: CustomEvent) =>
                                setApp(i, { entity: e.detail.value?.entity ?? '' })
                            )
                          : this._actionForm(hass, app.action, a => setApp(i, { action: a }))
                    }
                    ${this.renderIconField(
                      localize('editor.tv_remote.app_icon', lang, 'Icon'),
                      '',
                      hass,
                      app.icon || '',
                      (v: string) => setApp(i, { icon: v })
                    )}
                    <button
                      class="uc-kit-btn"
                      @click=${() => set({ apps: apps.filter((_, idx) => idx !== i) })}
                    >
                      <ha-icon icon="mdi:delete-outline"></ha-icon>
                      ${localize('editor.uc_kit.remove', lang, 'Remove')}
                    </button>
                  `
                )}`
            )}
            <button
              class="uc-kit-btn"
              style="margin-top:8px;"
              @click=${() => set({ apps: [...apps, { id: kitId('app'), name: '', target: '', icon: 'mdi:application' }] })}
            >
              <ha-icon icon="mdi:plus"></ha-icon>
              ${localize('editor.tv_remote.add_app', lang, 'Add shortcut')}
            </button>
          `
        )}
        ${this._renderButtonsSection(m, hass, lang, set)}
        ${this.renderSettingsSection(
          localize('editor.tv_remote.advanced_section', lang, 'Advanced'),
          '',
          [
            {
              title: localize('editor.tv_remote.command_set', lang, 'Key names'),
              description: localize(
                'editor.tv_remote.command_set_desc',
                lang,
                'Automatic picks the right names for your TV brand. Change only if buttons do nothing.'
              ),
              hass,
              data: { command_set: m.command_set || 'auto' },
              schema: [
                this.selectField('command_set', [
                  { value: 'auto', label: localize('editor.tv_remote.cs_auto', lang, 'Automatic') },
                  { value: 'android_tv', label: 'Android TV / Google TV' },
                  { value: 'apple_tv', label: 'Apple TV' },
                  { value: 'roku', label: 'Roku' },
                  { value: 'samsung', label: 'Samsung' },
                  { value: 'lg_webos', label: 'LG webOS' },
                  { value: 'harmony', label: 'Logitech Harmony' },
                  {
                    value: 'generic',
                    label: localize('editor.tv_remote.cs_generic', lang, 'Generic'),
                  },
                ]),
              ],
              onChange: (e: CustomEvent) =>
                set({
                  command_set: (e.detail.value?.command_set ||
                    'auto') as TvRemoteModule['command_set'],
                }),
            },
          ]
        )}
        ${this.renderLookSection(
          m,
          hass,
          updateModule,
          lang,
          this.kitColor(
            m,
            'button_color',
            localize('editor.tv_remote.button_color', lang, 'Button color'),
            localize(
              'editor.tv_remote.button_color_desc',
              lang,
              'Fill of the round remote buttons.'
            ),
            'rgba(127,127,127,0.14)',
            hass,
            updateModule
          )
        )}
      </div>
    `;
  }

  private _actionForm(
    hass: HomeAssistant,
    value: ModuleActionConfig | undefined,
    onChange: (a: ModuleActionConfig) => void
  ): TemplateResult {
    return html`<div class="field-container" style="margin-bottom:12px;">
      <ha-form
        .hass=${hass}
        .data=${{ action: value || { action: 'nothing' } }}
        .schema=${[{ name: 'action', selector: { ui_action: {} } }]}
        .computeLabel=${() => localize('editor.tv_remote.map_action_field', hass?.locale?.language || 'en', 'Action')}
        @value-changed=${(e: CustomEvent) => {
          const v = e.detail.value?.action;
          if (v) onChange(v as ModuleActionConfig);
        }}
      ></ha-form>
    </div>`;
  }

  private _renderButtonsSection(
    m: TvRemoteModule,
    hass: HomeAssistant,
    lang: string,
    set: (updates: Partial<TvRemoteModule>) => void
  ): TemplateResult {
    const buttons = m.buttons || {};
    const setButton = (id: TvRemoteButtonId, patch: Partial<TvRemoteButtonMap>) => {
      const next = { ...(buttons[id] || {}), ...patch };
      const all = { ...buttons, [id]: next };
      if (!next.mode || next.mode === 'auto') delete all[id];
      set({ buttons: all });
    };
    const modes = [
      { value: 'auto', label: localize('editor.tv_remote.map_auto', lang, 'Automatic') },
      { value: 'entity', label: localize('editor.tv_remote.map_entity', lang, 'Press entity') },
      { value: 'action', label: localize('editor.tv_remote.map_action', lang, 'Run action') },
      { value: 'hidden', label: localize('editor.tv_remote.map_hidden', lang, 'Hide') },
    ];
    return this.renderSettingsSection(
      localize('editor.tv_remote.buttons_section', lang, 'Buttons'),
      localize(
        'editor.tv_remote.buttons_section_desc',
        lang,
        'Automatic sends the key to your TV. Point any button at your own button entity, script or action instead, for IR blasters, rooted TVs, projectors or receivers, or hide the ones you never use.'
      ),
      [],
      html`${MAPPABLE_BUTTONS.map(([id, label]) => {
        const b = buttons[id] || {};
        const mode = b.mode || 'auto';
        const title = localize(`editor.tv_remote.${id === 'ok' ? 'ok' : id}`, lang, label);
        return html`<div class="uc-tv-map-row">
          ${this.renderFieldSection(
            title,
            '',
            hass,
            { mode },
            [this.selectField('mode', modes)],
            (e: CustomEvent) =>
              setButton(id, { mode: (e.detail.value?.mode || 'auto') as TvRemoteButtonMap['mode'] })
          )}
          ${
            mode === 'entity'
              ? this.renderFieldSection(
                  localize('editor.tv_remote.map_entity_field', lang, 'Entity'),
                  '',
                  hass,
                  { entity: b.entity || '' },
                  [{ name: 'entity', selector: { entity: {} } }],
                  (e: CustomEvent) => setButton(id, { entity: e.detail.value?.entity ?? '' })
                )
              : mode === 'action'
                ? this._actionForm(hass, b.action, a => setButton(id, { action: a }))
                : nothing
          }
        </div>`;
      })}`
    );
  }

  private _press(hass: HomeAssistant, call: TvServiceCall | null): void {
    if (!call) return;
    hass.callService(call.domain, call.service, call.data);
  }

  private _stopRepeat(): void {
    if (this._repeatTimer) clearTimeout(this._repeatTimer);
    if (this._repeatInterval) clearInterval(this._repeatInterval);
    this._repeatTimer = null;
    this._repeatInterval = null;
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    _previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as TvRemoteModule;
    const lang = hass?.locale?.language || 'en';
    const resolved = this.resolveEntity(m.entity, config) || m.entity || '';
    const custom = hasCustomControls(m);
    if ((!resolved || !hass?.states?.[resolved]) && !custom) {
      return this.renderGradientErrorState(
        localize('editor.tv_remote.config_needed', lang, 'Pick your TV'),
        localize(
          'editor.tv_remote.config_needed_desc',
          lang,
          'Choose its remote in the General tab'
        ),
        'mdi:remote-tv'
      );
    }

    const entityId = resolved && hass.states[resolved] ? resolved : '';
    const look = resolveLook(m);
    const mp =
      m.media_player_entity && hass.states[m.media_player_entity]
        ? m.media_player_entity
        : undefined;
    const mpState = mp ? hass.states[mp] : undefined;
    const set = resolveCommandSet(
      m.command_set,
      entityId ? entityPlatform(hass, entityId) : '',
      entityId
    );
    const muted = mpState?.attributes?.is_volume_muted === true;
    const powerState = entityId ? liveState(hass, entityId) : mp ? liveState(hass, mp) : null;
    const known = powerState !== null && powerState !== 'unavailable' && powerState !== 'unknown';
    const isOn = known && powerState !== 'off' && powerState !== 'standby';
    const layout = m.layout || 'classic';

    /** What pressing a button does: the hand mapping wins, else the TV's own key. */
    const fireFor = (
      id: TvRemoteButtonId,
      auto: TvServiceCall | null
    ): ((el: HTMLElement) => void) | null => {
      const map = m.buttons?.[id];
      const mode = map?.mode || 'auto';
      if (mode === 'hidden') return null;
      if (mode === 'entity') {
        const call = buildEntityPressCall(map?.entity || '');
        return call ? () => this._press(hass, call) : null;
      }
      if (mode === 'action') {
        const action = map?.action;
        if (!action || !hasAction(action)) return null;
        return (el: HTMLElement) =>
          void UltraLinkComponent.handleAction(
            action as never,
            hass,
            el,
            config,
            map?.entity || entityId || undefined,
            module
          );
      }
      return auto && entityId ? () => this._press(hass, auto) : null;
    };
    const btnBg = m.button_color || 'rgba(127,127,127,0.14)';

    const key = (k: TvKey, icon: string, label: string, extraClass = '') => {
      const auto = entityId ? buildKeyCall(set, k, entityId, mp, muted) : null;
      const press = fireFor(k as TvRemoteButtonId, auto);
      if (!press) return nothing;
      let target: HTMLElement | null = null;
      const fire = () => press(target as HTMLElement);
      const repeat = REPEAT_KEYS.has(k);
      return html`<button
        class="uc-tv-key uc-tv-ctl ${extraClass}"
        style="background:${btnBg};"
        aria-label=${label}
        title=${label}
        @pointerdown=${(ev: PointerEvent) => {
          ev.stopPropagation();
          target = ev.currentTarget as HTMLElement;
          if (!repeat) return;
          this._stopRepeat();
          this._repeated = false;
          this._repeatTimer = setTimeout(() => {
            this._repeatInterval = setInterval(() => {
              this._repeated = true;
              fire();
            }, 160);
          }, 420);
        }}
        @pointerup=${() => this._stopRepeat()}
        @pointerleave=${() => this._stopRepeat()}
        @pointercancel=${() => this._stopRepeat()}
        @click=${(ev: Event) => {
          ev.stopPropagation();
          this._stopRepeat();
          if (this._repeated) {
            this._repeated = false;
            return;
          }
          target = ev.currentTarget as HTMLElement;
          haptic(ev.currentTarget, 'selection');
          fire();
        }}
      >
        <ha-icon icon=${icon}></ha-icon>
      </button>`;
    };

    const title =
      m.name?.trim() ||
      (mp || entityId
        ? friendlyName(hass, mp || entityId)
        : localize('editor.tv_remote.title', lang, 'TV Remote'));
    const nowPlaying = (() => {
      if (!mpState || m.show_now_playing === false) return '';
      const a = mpState.attributes || {};
      return String(a.media_title || a.app_name || a.source || '');
    })();
    const artwork = mpState?.attributes?.entity_picture as string | undefined;

    const sources: string[] = (() => {
      if (m.show_sources === false) return [];
      const fromMp = Array.isArray(mpState?.attributes?.source_list)
        ? (mpState?.attributes?.source_list as string[])
        : [];
      const remoteAttrs = entityId ? hass.states[entityId]?.attributes : undefined;
      const fromRemote = Array.isArray(remoteAttrs?.activity_list)
        ? (remoteAttrs?.activity_list as string[])
        : [];
      return [...fromMp, ...fromRemote.filter(a => a !== 'PowerOff')].slice(0, 16);
    })();
    const sourceList = Array.isArray(mpState?.attributes?.source_list)
      ? (mpState?.attributes?.source_list as string[])
      : [];
    const currentSource = String(
      mpState?.attributes?.source ||
        (entityId ? hass.states[entityId]?.attributes?.current_activity : '') ||
        ''
    );
    const powerFire = fireFor(
      'power',
      entityId
        ? {
            domain: entityId.split('.')[0] || 'remote',
            service: isOn ? 'turn_off' : 'turn_on',
            data: { entity_id: entityId },
          }
        : null
    );

    const header = html`
      <div class="uc-kit-head" style="margin-bottom:12px;">
        ${
          artwork && nowPlaying
            ? html`<img class="uc-tv-art" src=${artwork} alt="" />`
            : html`<ha-icon
                icon="mdi:television"
                style="color:${isOn ? look.accent : look.secondary};"
              ></ha-icon>`
        }
        <div class="uc-kit-grow">
          ${m.show_name !== false ? html`<div class="uc-kit-title">${title}</div>` : nothing}
          ${
            known
              ? html`<div class="uc-kit-sub">
                  ${isOn ? nowPlaying || localize('editor.tv_remote.on', lang, 'On') : localize('editor.tv_remote.off', lang, 'Off')}
                </div>`
              : nothing
          }
        </div>
        ${
          powerFire
            ? html`<button
                class="uc-kit-btn round uc-tv-ctl ${isOn ? 'primary' : ''}"
                aria-label=${localize('editor.tv_remote.power', lang, 'Power')}
                @click=${(ev: Event) => {
                  ev.stopPropagation();
                  haptic(ev.currentTarget);
                  powerFire(ev.currentTarget as HTMLElement);
                }}
              >
                <ha-icon icon="mdi:power"></ha-icon>
              </button>`
            : nothing
        }
      </div>
    `;

    const dpad =
      m.show_dpad === false
        ? nothing
        : m.dpad_style === 'buttons'
          ? html`<div class="uc-tv-grid3">
              <span></span
              >${key('up', 'mdi:chevron-up', localize('editor.tv_remote.up', lang, 'Up'))}<span
              ></span>
              ${key('left', 'mdi:chevron-left', localize('editor.tv_remote.left', lang, 'Left'))}
              ${key('ok', 'mdi:circle-medium', localize('editor.tv_remote.ok', lang, 'OK'), 'ok')}
              ${key('right', 'mdi:chevron-right', localize('editor.tv_remote.right', lang, 'Right'))}
              <span></span
              >${key('down', 'mdi:chevron-down', localize('editor.tv_remote.down', lang, 'Down'))}<span
              ></span>
            </div>`
          : html`<div class="uc-tv-ring" style="background:${btnBg};">
              ${key('up', 'mdi:chevron-up', localize('editor.tv_remote.up', lang, 'Up'), 'ring up')}
              ${key('left', 'mdi:chevron-left', localize('editor.tv_remote.left', lang, 'Left'), 'ring left')}
              ${key('right', 'mdi:chevron-right', localize('editor.tv_remote.right', lang, 'Right'), 'ring right')}
              ${key('down', 'mdi:chevron-down', localize('editor.tv_remote.down', lang, 'Down'), 'ring down')}
              ${key('ok', 'mdi:circle-medium', localize('editor.tv_remote.ok', lang, 'OK'), 'ring center')}
            </div>`;

    const nav =
      m.show_navigation === false
        ? nothing
        : html`<div class="uc-tv-row">
            ${key('back', 'mdi:arrow-left', localize('editor.tv_remote.back', lang, 'Back'))}
            ${key('home', 'mdi:home-outline', localize('editor.tv_remote.home', lang, 'Home'))}
            ${key('menu', 'mdi:menu', localize('editor.tv_remote.menu', lang, 'Menu'))}
            ${
              m.show_media === true
                ? nothing
                : key(
                    'play_pause',
                    'mdi:play-pause',
                    localize('editor.tv_remote.play_pause', lang, 'Play / pause')
                  )
            }
          </div>`;

    const media =
      m.show_media !== true
        ? nothing
        : html`<div class="uc-tv-row">
            ${key('rewind', 'mdi:rewind', localize('editor.tv_remote.rewind', lang, 'Rewind'))}
            ${key('play_pause', 'mdi:play-pause', localize('editor.tv_remote.play_pause', lang, 'Play / pause'))}
            ${key('forward', 'mdi:fast-forward', localize('editor.tv_remote.forward', lang, 'Fast forward'))}
          </div>`;

    const rockers =
      m.show_volume === false && m.show_channels !== true
        ? nothing
        : html`<div class="uc-tv-row">
            ${
              m.show_volume !== false
                ? html`<div class="uc-tv-rocker" style="background:${btnBg};">
                    ${key('volume_down', 'mdi:volume-minus', localize('editor.tv_remote.volume_down', lang, 'Volume down'), 'flat')}
                    ${key('mute', muted ? 'mdi:volume-off' : 'mdi:volume-high', localize('editor.tv_remote.mute', lang, 'Mute'), 'flat')}
                    ${key('volume_up', 'mdi:volume-plus', localize('editor.tv_remote.volume_up', lang, 'Volume up'), 'flat')}
                  </div>`
                : nothing
            }
            ${
              m.show_channels === true
                ? html`<div class="uc-tv-rocker" style="background:${btnBg};">
                    ${key('channel_down', 'mdi:minus', localize('editor.tv_remote.channel_down', lang, 'Channel down'), 'flat')}
                    <span class="uc-tv-ch">CH</span>
                    ${key('channel_up', 'mdi:plus', localize('editor.tv_remote.channel_up', lang, 'Channel up'), 'flat')}
                  </div>`
                : nothing
            }
          </div>`;

    const apps = (m.apps || []).filter(a =>
      a.kind === 'entity'
        ? !!a.entity
        : a.kind === 'action'
          ? hasAction(a.action)
          : !!a.target && !!(entityId || mp)
    );
    const launchers =
      !apps.length && !sources.length
        ? nothing
        : html`<div class="uc-kit-row" style="margin-top:14px;justify-content:center;">
            ${apps.map(
              a =>
                html`<button
                  class="uc-kit-chip uc-tv-ctl ${(a.kind || 'launch') === 'launch' && a.target === currentSource ? 'active' : ''}"
                  @click=${(ev: Event) => {
                    ev.stopPropagation();
                    haptic(ev.currentTarget);
                    if (a.kind === 'entity') {
                      this._press(hass, buildEntityPressCall(a.entity || ''));
                    } else if (a.kind === 'action') {
                      void UltraLinkComponent.handleAction(
                        a.action as never,
                        hass,
                        ev.currentTarget as HTMLElement,
                        config,
                        entityId || undefined,
                        module
                      );
                    } else {
                      this._press(
                        hass,
                        buildLaunchCall(a.target, entityId || mp || '', mp, sourceList)
                      );
                    }
                  }}
                >
                  ${a.icon ? html`<ha-icon icon=${a.icon}></ha-icon>` : nothing}${a.name || a.target}
                </button>`
            )}
            ${sources
              .filter(s => !apps.some(a => (a.kind || 'launch') === 'launch' && a.target === s))
              .map(
                s =>
                  html`<button
                    class="uc-kit-chip uc-tv-ctl ${s === currentSource ? 'active' : ''}"
                    @click=${(ev: Event) => {
                      ev.stopPropagation();
                      haptic(ev.currentTarget);
                      this._press(hass, buildLaunchCall(s, entityId, mp, sourceList));
                    }}
                  >
                    ${s}
                  </button>`
              )}
          </div>`;

    return this.renderKitPane(
      module,
      hass,
      config,
      layout === 'side'
        ? html`${header}
            <div class="uc-tv-side">
              <div class="uc-tv-side-pad">${dpad}</div>
              <div class="uc-tv-side-col">${nav}${media}${rockers}</div>
            </div>
            ${launchers}`
        : html`${header}${dpad}${nav}${media}${rockers}${launchers}`,
      { className: `uc-tv-remote uc-tv-${layout}`, entity: mp || entityId || undefined }
    );
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-tv-art { width:40px; height:40px; border-radius:8px; object-fit:cover; flex-shrink:0; }
      .uc-tv-key {
        width:52px; height:52px; border-radius:50%; border:none; display:inline-flex; align-items:center; justify-content:center;
        color: var(--uc-kit-text); cursor:pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation;
        transition: transform .1s ease, filter .15s ease;
      }
      .uc-tv-key ha-icon { --mdc-icon-size:24px; }
      .uc-tv-key:hover { filter: brightness(1.15); }
      .uc-tv-key:active { transform: scale(.92); }
      .uc-tv-key:focus-visible { outline:2px solid var(--uc-kit-accent); outline-offset:2px; }
      .uc-tv-ring { position:relative; width:196px; height:196px; border-radius:50%; margin: 6px auto 14px; }
      .uc-tv-key.ring { position:absolute; background: transparent !important; }
      .uc-tv-key.ring.up { top:4px; left:50%; transform: translateX(-50%); }
      .uc-tv-key.ring.down { bottom:4px; left:50%; transform: translateX(-50%); }
      .uc-tv-key.ring.left { left:4px; top:50%; transform: translateY(-50%); }
      .uc-tv-key.ring.right { right:4px; top:50%; transform: translateY(-50%); }
      .uc-tv-key.ring.center {
        width:76px; height:76px; left:50%; top:50%; transform: translate(-50%,-50%);
        background: var(--uc-kit-accent) !important; color: var(--text-primary-color, #fff); box-shadow: 0 2px 10px rgba(0,0,0,.25);
      }
      .uc-tv-key.ring.center ha-icon { --mdc-icon-size:30px; }
      .uc-tv-key.ring.up:active, .uc-tv-key.ring.down:active { transform: translateX(-50%) scale(.92); }
      .uc-tv-key.ring.left:active, .uc-tv-key.ring.right:active { transform: translateY(-50%) scale(.92); }
      .uc-tv-key.ring.center:active { transform: translate(-50%,-50%) scale(.94); }
      .uc-tv-grid3 { display:grid; grid-template-columns: repeat(3, 56px); gap:8px; justify-content:center; margin: 4px auto 14px; }
      .uc-tv-key.ok { background: var(--uc-kit-accent) !important; color: var(--text-primary-color, #fff); }
      .uc-tv-row { display:flex; justify-content:center; gap:12px; flex-wrap:wrap; margin-top:10px; }
      .uc-tv-rocker { display:flex; align-items:center; gap:2px; border-radius:28px; padding:2px; }
      .uc-tv-key.flat { background: transparent !important; width:48px; height:48px; }
      .uc-tv-compact .uc-tv-key { width:42px; height:42px; }
      .uc-tv-compact .uc-tv-key ha-icon { --mdc-icon-size:20px; }
      .uc-tv-compact .uc-tv-ring { width:156px; height:156px; margin: 2px auto 10px; }
      .uc-tv-compact .uc-tv-key.ring.center { width:60px; height:60px; }
      .uc-tv-compact .uc-tv-key.ring.center ha-icon { --mdc-icon-size:24px; }
      .uc-tv-compact .uc-tv-grid3 { grid-template-columns: repeat(3, 46px); gap:6px; }
      .uc-tv-compact .uc-tv-key.flat { width:38px; height:38px; }
      .uc-tv-compact .uc-tv-row { gap:8px; margin-top:6px; }
      .uc-tv-side { display:flex; align-items:center; justify-content:center; gap:16px; flex-wrap:wrap; }
      .uc-tv-side .uc-tv-ring, .uc-tv-side .uc-tv-grid3 { margin: 0; }
      .uc-tv-side-col { display:flex; flex-direction:column; align-items:center; }
      .uc-tv-side-col .uc-tv-row:first-child { margin-top:0; }
      .uc-tv-map-row { border-bottom: 1px solid var(--divider-color, rgba(127,127,127,.2)); padding-bottom: 4px; margin-bottom: 8px; }
      .uc-tv-ch { font-size:12px; font-weight:700; color: var(--uc-kit-secondary); padding: 0 4px; }
    `;
  }
}
