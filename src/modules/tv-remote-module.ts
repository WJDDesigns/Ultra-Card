import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { CardModule, TvRemoteAppShortcut, TvRemoteModule, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { UcKitModule } from './shared/uc-kit-module';
import {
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

const REPEAT_KEYS = new Set<TvKey>(['up', 'down', 'left', 'right', 'volume_up', 'volume_down', 'channel_up', 'channel_down']);

export class UltraTvRemoteModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'tv_remote',
    title: 'TV Remote',
    description: 'Full TV remote: d-pad, back and home, volume, channels, inputs and app shortcuts',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:remote-tv',
    category: 'interactive',
    tags: ['remote', 'tv', 'android tv', 'apple tv', 'roku', 'samsung', 'lg', 'harmony', 'media', 'interactive'],
  };

  private _repeatTimer: ReturnType<typeof setTimeout> | null = null;
  private _repeatInterval: ReturnType<typeof setInterval> | null = null;
  private _repeated = false;

  constructor() {
    super();
    this.kitControlSelectors = ['.uc-kit-ctl', '.uc-tv-ctl'];
  }

  createDefault(id?: string, hass?: HomeAssistant): TvRemoteModule {
    const remote = hass ? Object.keys(hass.states || {}).find(e => e.startsWith('remote.')) || '' : '';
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
      ['show_now_playing', localize('editor.tv_remote.show_now_playing', lang, 'Show what is playing')],
      ['show_dpad', localize('editor.tv_remote.show_dpad', lang, 'Show d-pad')],
      ['show_navigation', localize('editor.tv_remote.show_navigation', lang, 'Show back, home and menu')],
      ['show_volume', localize('editor.tv_remote.show_volume', lang, 'Show volume')],
      ['show_channels', localize('editor.tv_remote.show_channels', lang, 'Show channel up / down')],
      ['show_sources', localize('editor.tv_remote.show_sources', lang, 'Show inputs and activities')],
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
                'A remote entity (Android TV, Apple TV, Roku, Samsung, Harmony) or an LG webOS media player.'
              ),
              hass,
              data: { entity: m.entity || '' },
              schema: [{ name: 'entity', selector: { entity: { domain: ['remote', 'media_player'] } } }],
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
              schema: [{ name: 'media_player_entity', selector: { entity: { domain: 'media_player' } } }],
              onChange: (e: CustomEvent) =>
                set({ media_player_entity: e.detail.value?.media_player_entity ?? '' }),
            },
            {
              title: localize('editor.tv_remote.name', lang, 'Name'),
              description: localize('editor.tv_remote.name_desc', lang, 'Leave blank to use the TV name.'),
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
            data: { [key]: key === 'show_channels' ? m.show_channels === true : m[key] !== false },
            schema: [this.booleanField(key as string)],
            onChange: (e: CustomEvent) => set({ [key]: e.detail.value?.[key] } as Partial<TvRemoteModule>),
          }))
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
              (app, i) => html`${this.renderConditionalFieldsGroup(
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
                  ${this.renderFieldSection(
                    localize('editor.tv_remote.app_target', lang, 'Input, app or activity'),
                    '',
                    hass,
                    { target: app.target || '' },
                    [this.textField('target')],
                    (e: CustomEvent) => setApp(i, { target: e.detail.value?.target ?? '' })
                  )}
                  ${this.renderIconField(
                    localize('editor.tv_remote.app_icon', lang, 'Icon'),
                    '',
                    hass,
                    app.icon || '',
                    (v: string) => setApp(i, { icon: v })
                  )}
                  <button class="uc-kit-btn" @click=${() => set({ apps: apps.filter((_, idx) => idx !== i) })}>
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
                  { value: 'generic', label: localize('editor.tv_remote.cs_generic', lang, 'Generic') },
                ]),
              ],
              onChange: (e: CustomEvent) =>
                set({ command_set: (e.detail.value?.command_set || 'auto') as TvRemoteModule['command_set'] }),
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
            localize('editor.tv_remote.button_color_desc', lang, 'Fill of the round remote buttons.'),
            'rgba(127,127,127,0.14)',
            hass,
            updateModule
          )
        )}
      </div>
    `;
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
    const entityId = this.resolveEntity(m.entity, config) || m.entity;
    if (!entityId || !hass?.states?.[entityId]) {
      return this.renderGradientErrorState(
        localize('editor.tv_remote.config_needed', lang, 'Pick your TV'),
        localize('editor.tv_remote.config_needed_desc', lang, 'Choose its remote in the General tab'),
        'mdi:remote-tv'
      );
    }

    const look = resolveLook(m);
    const mp = m.media_player_entity && hass.states[m.media_player_entity] ? m.media_player_entity : undefined;
    const mpState = mp ? hass.states[mp] : undefined;
    const set = resolveCommandSet(m.command_set, entityPlatform(hass, entityId), entityId);
    const muted = mpState?.attributes?.is_volume_muted === true;
    const powerState = liveState(hass, entityId);
    const isOn = powerState !== null && powerState !== 'off' && powerState !== 'standby';
    const btnBg = m.button_color || 'rgba(127,127,127,0.14)';

    const key = (k: TvKey, icon: string, label: string, extraClass = '') => {
      const call = buildKeyCall(set, k, entityId, mp, muted);
      if (!call) return nothing;
      const fire = () => this._press(hass, call);
      const repeat = REPEAT_KEYS.has(k);
      return html`<button
        class="uc-tv-key uc-tv-ctl ${extraClass}"
        style="background:${btnBg};"
        aria-label=${label}
        title=${label}
        @pointerdown=${(ev: PointerEvent) => {
          ev.stopPropagation();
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
          haptic(ev.currentTarget, 'selection');
          fire();
        }}
      >
        <ha-icon icon=${icon}></ha-icon>
      </button>`;
    };

    const title = m.name?.trim() || friendlyName(hass, mp || entityId);
    const nowPlaying = (() => {
      if (!mpState || m.show_now_playing === false) return '';
      const a = mpState.attributes || {};
      return String(a.media_title || a.app_name || a.source || '');
    })();
    const artwork = mpState?.attributes?.entity_picture as string | undefined;

    const sources: string[] = (() => {
      if (m.show_sources === false) return [];
      const fromMp = Array.isArray(mpState?.attributes?.source_list) ? (mpState?.attributes?.source_list as string[]) : [];
      const fromRemote = Array.isArray(hass.states[entityId]?.attributes?.activity_list)
        ? (hass.states[entityId]?.attributes?.activity_list as string[])
        : [];
      return [...fromMp, ...fromRemote.filter(a => a !== 'PowerOff')].slice(0, 16);
    })();
    const sourceList = Array.isArray(mpState?.attributes?.source_list) ? (mpState?.attributes?.source_list as string[]) : [];
    const currentSource = String(mpState?.attributes?.source || hass.states[entityId]?.attributes?.current_activity || '');

    const header = html`
      <div class="uc-kit-head" style="margin-bottom:12px;">
        ${artwork && nowPlaying
          ? html`<img class="uc-tv-art" src=${artwork} alt="" />`
          : html`<ha-icon icon="mdi:television" style="color:${isOn ? look.accent : look.secondary};"></ha-icon>`}
        <div class="uc-kit-grow">
          ${m.show_name !== false ? html`<div class="uc-kit-title">${title}</div>` : nothing}
          <div class="uc-kit-sub">
            ${isOn ? nowPlaying || localize('editor.tv_remote.on', lang, 'On') : localize('editor.tv_remote.off', lang, 'Off')}
          </div>
        </div>
        <button
          class="uc-kit-btn round uc-tv-ctl ${isOn ? 'primary' : ''}"
          aria-label=${localize('editor.tv_remote.power', lang, 'Power')}
          @click=${(ev: Event) => {
            ev.stopPropagation();
            haptic(ev.currentTarget);
            const domain = entityId.split('.')[0] || 'remote';
            hass.callService(domain, isOn ? 'turn_off' : 'turn_on', { entity_id: entityId });
          }}
        >
          <ha-icon icon="mdi:power"></ha-icon>
        </button>
      </div>
    `;

    const dpad =
      m.show_dpad === false
        ? nothing
        : m.dpad_style === 'buttons'
          ? html`<div class="uc-tv-grid3">
              <span></span>${key('up', 'mdi:chevron-up', localize('editor.tv_remote.up', lang, 'Up'))}<span></span>
              ${key('left', 'mdi:chevron-left', localize('editor.tv_remote.left', lang, 'Left'))}
              ${key('ok', 'mdi:circle-medium', localize('editor.tv_remote.ok', lang, 'OK'), 'ok')}
              ${key('right', 'mdi:chevron-right', localize('editor.tv_remote.right', lang, 'Right'))}
              <span></span>${key('down', 'mdi:chevron-down', localize('editor.tv_remote.down', lang, 'Down'))}<span></span>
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
            ${key('play_pause', 'mdi:play-pause', localize('editor.tv_remote.play_pause', lang, 'Play / pause'))}
          </div>`;

    const rockers =
      m.show_volume === false && m.show_channels !== true
        ? nothing
        : html`<div class="uc-tv-row">
            ${m.show_volume !== false
              ? html`<div class="uc-tv-rocker" style="background:${btnBg};">
                  ${key('volume_down', 'mdi:volume-minus', localize('editor.tv_remote.volume_down', lang, 'Volume down'), 'flat')}
                  ${key('mute', muted ? 'mdi:volume-off' : 'mdi:volume-high', localize('editor.tv_remote.mute', lang, 'Mute'), 'flat')}
                  ${key('volume_up', 'mdi:volume-plus', localize('editor.tv_remote.volume_up', lang, 'Volume up'), 'flat')}
                </div>`
              : nothing}
            ${m.show_channels === true
              ? html`<div class="uc-tv-rocker" style="background:${btnBg};">
                  ${key('channel_down', 'mdi:minus', localize('editor.tv_remote.channel_down', lang, 'Channel down'), 'flat')}
                  <span class="uc-tv-ch">CH</span>
                  ${key('channel_up', 'mdi:plus', localize('editor.tv_remote.channel_up', lang, 'Channel up'), 'flat')}
                </div>`
              : nothing}
          </div>`;

    const apps = (m.apps || []).filter(a => a.target);
    const launchers =
      !apps.length && !sources.length
        ? nothing
        : html`<div class="uc-kit-row" style="margin-top:14px;justify-content:center;">
            ${apps.map(
              a => html`<button
                class="uc-kit-chip uc-tv-ctl ${a.target === currentSource ? 'active' : ''}"
                @click=${(ev: Event) => {
                  ev.stopPropagation();
                  haptic(ev.currentTarget);
                  this._press(hass, buildLaunchCall(a.target, entityId, mp, sourceList));
                }}
              >
                ${a.icon ? html`<ha-icon icon=${a.icon}></ha-icon>` : nothing}${a.name || a.target}
              </button>`
            )}
            ${sources
              .filter(s => !apps.some(a => a.target === s))
              .map(
                s => html`<button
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
      html`${header}${dpad}${nav}${rockers}${launchers}`,
      { className: 'uc-tv-remote', entity: mp || entityId }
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
      .uc-tv-ch { font-size:12px; font-weight:700; color: var(--uc-kit-secondary); padding: 0 4px; }
    `;
  }
}
