import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { AnomalyWatchModule, CardModule, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { hasProAccess, renderProLockUI } from '../utils/uc-pro-access';
import { UcKitModule } from './shared/uc-kit-module';
import { ucHistoryService } from '../services/uc-history-service';
import { type Anomaly, analyzeAll, discoverWatchable } from '../services/uc-anomaly-watch-service';
import {
  friendlyName,
  openMoreInfo,
  relativeTime,
  resolveLook,
  tint,
  unitOf,
} from '../utils/uc-module-kit';

function round(n: number): string {
  const a = Math.abs(n);
  return String(
    a >= 100 ? Math.round(n) : a >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100
  );
}

export class UltraAnomalyWatchModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'anomaly_watch',
    title: 'Anomaly Watch',
    description:
      'Learns what is normal in your home and flags the odd stuff: power spikes, doors left open, water at 3 AM',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:radar',
    category: 'data',
    tags: [
      'pro',
      'premium',
      'anomaly',
      'unusual',
      'alerts',
      'insights',
      'history',
      'energy',
      'doors',
      'monitor',
    ],
  };

  createDefault(id?: string, _hass?: HomeAssistant): AnomalyWatchModule {
    return {
      id: id || this.generateId('anomaly_watch'),
      type: 'anomaly_watch',
      title: '',
      show_title: true,
      discovery_mode: 'auto',
      entities: [],
      exclude_entities: [],
      learning_days: 14,
      sensitivity: 'medium',
      max_items: 5,
      show_all_clear: true,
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
    const m = module as AnomalyWatchModule;
    const lang = hass?.locale?.language || 'en';
    if (!hasProAccess(hass)) {
      return renderProLockUI(
        lang,
        localize(
          'editor.anomaly_watch.pro_description',
          lang,
          'Anomaly Watch is a Pro feature: it learns what is normal from your history and points out what is unusual right now.'
        )
      );
    }
    const set = (updates: Partial<AnomalyWatchModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const auto = (m.discovery_mode ?? 'auto') !== 'manual';
    const watching = auto ? discoverWatchable(hass, m.exclude_entities) : m.entities || [];
    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSegmentedField(
          localize('editor.anomaly_watch.discovery', lang, 'What to watch'),
          auto
            ? localize(
                'editor.anomaly_watch.auto_desc',
                lang,
                'Watching {n} doors, windows, locks, power and temperature sensors.'
              ).replace('{n}', String(watching.length))
            : localize('editor.anomaly_watch.manual_desc', lang, 'Only the sensors you pick.'),
          auto ? 'auto' : 'manual',
          [
            { value: 'auto', label: localize('editor.anomaly_watch.auto', lang, 'Automatic') },
            { value: 'manual', label: localize('editor.anomaly_watch.manual', lang, 'Choose') },
          ],
          (v: string) => set({ discovery_mode: v as AnomalyWatchModule['discovery_mode'] })
        )}
        ${
          auto
            ? this.renderChipListField(
                localize('editor.anomaly_watch.exclude', lang, 'Ignore'),
                '',
                hass,
                m.exclude_entities || [],
                (next: string[]) => set({ exclude_entities: next }),
                { mode: 'entity', variant: 'exclude' }
              )
            : this.renderChipListField(
                localize('editor.anomaly_watch.entities', lang, 'Sensors'),
                localize(
                  'editor.anomaly_watch.entities_desc',
                  lang,
                  'Numbers (power, temperature, flow) or open/closed things (doors, windows, locks).'
                ),
                hass,
                m.entities || [],
                (next: string[]) => set({ entities: next }),
                {
                  mode: 'entity',
                  entityDomains: [
                    'sensor',
                    'binary_sensor',
                    'lock',
                    'cover',
                    'switch',
                    'input_number',
                    'number',
                  ],
                }
              )
        }
        ${this.renderSettingsSection(
          localize('editor.anomaly_watch.learning_section', lang, 'Learning'),
          localize(
            'editor.anomaly_watch.learning_section_desc',
            lang,
            'Everything runs in your browser from Home Assistant’s own history. Nothing leaves your home.'
          ),
          [],
          html`
            ${this.renderSegmentedField(
              localize('editor.anomaly_watch.sensitivity', lang, 'Sensitivity'),
              '',
              m.sensitivity || 'medium',
              [
                { value: 'low', label: localize('editor.anomaly_watch.low', lang, 'Low') },
                { value: 'medium', label: localize('editor.anomaly_watch.medium', lang, 'Medium') },
                { value: 'high', label: localize('editor.anomaly_watch.high', lang, 'High') },
              ],
              (v: string) => set({ sensitivity: v as AnomalyWatchModule['sensitivity'] })
            )}
            ${this.renderSliderField(
              localize('editor.anomaly_watch.learning_days', lang, 'Days of history'),
              localize(
                'editor.anomaly_watch.learning_days_desc',
                lang,
                'Limited by how long your recorder keeps history (10 days by default).'
              ),
              m.learning_days ?? 14,
              14,
              3,
              30,
              1,
              (v: number) => set({ learning_days: v }),
              ''
            )}
            ${this.renderSliderField(
              localize('editor.anomaly_watch.max_items', lang, 'Most items shown'),
              '',
              m.max_items ?? 5,
              5,
              1,
              15,
              1,
              (v: number) => set({ max_items: v }),
              ''
            )}
          `
        )}
        ${this.renderSettingsSection(
          localize('editor.anomaly_watch.display_section', lang, 'Display'),
          '',
          [
            {
              title: localize('editor.anomaly_watch.show_title', lang, 'Show title'),
              description: '',
              hass,
              data: { show_title: m.show_title !== false },
              schema: [this.booleanField('show_title')],
              onChange: (e: CustomEvent) => set({ show_title: e.detail.value?.show_title }),
            },
            {
              title: localize('editor.anomaly_watch.title', lang, 'Title'),
              description: '',
              hass,
              data: { title: m.title || '' },
              schema: [this.textField('title')],
              onChange: (e: CustomEvent) => set({ title: e.detail.value?.title ?? '' }),
            },
            {
              title: localize('editor.anomaly_watch.show_all_clear', lang, 'Show "all normal"'),
              description: localize(
                'editor.anomaly_watch.show_all_clear_desc',
                lang,
                'Off hides the module until something is unusual.'
              ),
              hass,
              data: { show_all_clear: m.show_all_clear !== false },
              schema: [this.booleanField('show_all_clear')],
              onChange: (e: CustomEvent) => set({ show_all_clear: e.detail.value?.show_all_clear }),
            },
          ]
        )}
        ${this.renderLookSection(
          m,
          hass,
          updateModule,
          lang,
          html`
            ${this.kitColor(m, 'warning_color', localize('editor.anomaly_watch.warning_color', lang, 'Unusual'), '', '#FF9800', hass, updateModule)}
            ${this.kitColor(m, 'alert_color', localize('editor.anomaly_watch.alert_color', lang, 'Very unusual'), '', '#F44336', hass, updateModule)}
          `
        )}
      </div>
    `;
  }

  private _sentence(a: Anomaly, hass: HomeAssistant, lang: string): string {
    const name = friendlyName(hass, a.entityId);
    const unit = unitOf(hass, a.entityId);
    const u = unit ? ` ${unit}` : '';
    switch (a.kind) {
      case 'higher':
      case 'lower': {
        const pct = Math.round(
          (Math.abs(a.current - a.typical) / Math.max(Math.abs(a.typical), 1)) * 100
        );
        const tpl =
          a.kind === 'higher'
            ? localize(
                'editor.anomaly_watch.higher',
                lang,
                '{name} is {value}, {pct}% higher than usual for this time ({typical})'
              )
            : localize(
                'editor.anomaly_watch.lower',
                lang,
                '{name} is {value}, {pct}% lower than usual for this time ({typical})'
              );
        return tpl
          .replace('{name}', name)
          .replace('{value}', `${round(a.current)}${u}`)
          .replace('{pct}', String(pct))
          .replace('{typical}', `${round(a.typical)}${u}`);
      }
      case 'open_too_long':
        return localize(
          'editor.anomaly_watch.open_too_long',
          lang,
          '{name} has been open {min} min. It usually closes within {typical} min'
        )
          .replace('{name}', name)
          .replace('{min}', String(a.current))
          .replace('{typical}', String(a.typical));
      case 'unusual_time':
        return localize(
          'editor.anomaly_watch.unusual_time',
          lang,
          '{name} is open at an hour it never usually is'
        ).replace('{name}', name);
      default:
        return name;
    }
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    _previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as AnomalyWatchModule;
    const lang = hass?.locale?.language || 'en';
    const look = resolveLook(m);
    const auto = (m.discovery_mode ?? 'auto') !== 'manual';
    const ids = (auto ? discoverWatchable(hass, m.exclude_entities) : m.entities || []).filter(
      id => hass?.states?.[id]
    );
    const days = Math.max(3, Math.min(30, m.learning_days ?? 14));
    const warn = m.warning_color || '#FF9800';
    const alert = m.alert_color || '#F44336';
    const title =
      m.show_title !== false
        ? html`<div class="uc-kit-head" style="margin-bottom:10px;">
            <ha-icon icon="mdi:radar" style="color:${look.accent};"></ha-icon>
            <div class="uc-kit-title">
              ${m.title || localize('editor.anomaly_watch.default_title', lang, 'Anomaly Watch')}
            </div>
          </div>`
        : nothing;

    if (!ids.length) {
      return this.renderKitPane(
        module,
        hass,
        config,
        html`${title}
          <div class="uc-kit-empty">
            <ha-icon icon="mdi:radar"></ha-icon>
            ${localize('editor.anomaly_watch.nothing_to_watch', lang, 'Pick sensors to watch in the General tab')}
          </div>`,
        { className: 'uc-anomaly-watch' }
      );
    }

    // Stable key: the cached window is reused for 10 minutes, then refreshed in the background.
    const endMs = Date.now();
    const result = ucHistoryService.query(
      hass,
      {
        key: `anomaly:${m.id}:${days}:${ids.join(',')}`,
        entityIds: ids,
        startMs: endMs - days * 24 * 3600 * 1000,
        endMs,
        ttlMs: 10 * 60 * 1000,
      },
      () => this.triggerPreviewUpdate()
    );
    const learning = !result.fetchedAt;
    const findings = learning
      ? []
      : analyzeAll(hass, ids, result.data, {
          learningDays: days,
          sensitivity: m.sensitivity || 'medium',
        }).slice(0, Math.max(1, m.max_items ?? 5));

    if (!learning && !findings.length && m.show_all_clear === false) return html``;

    const body = learning
      ? html`<div class="uc-kit-empty">
          <ha-icon class="uc-kit-spin" icon="mdi:loading"></ha-icon>
          ${localize('editor.anomaly_watch.learning', lang, 'Learning what is normal...')}
        </div>`
      : !findings.length
        ? html`<div class="uc-anom-clear">
            <ha-icon icon="mdi:shield-check-outline" style="color:#4CAF50;"></ha-icon>
            <div class="uc-kit-grow">
              <div class="uc-kit-title" style="font-size:14px;">
                ${localize('editor.anomaly_watch.all_normal', lang, 'Everything looks normal')}
              </div>
              <div class="uc-kit-sub" style="white-space:normal;">
                ${localize(
                  'editor.anomaly_watch.watching',
                  lang,
                  'Watching {n} sensors against {d} days of history'
                )
                  .replace('{n}', String(ids.length))
                  .replace('{d}', String(days))}
              </div>
            </div>
          </div>`
        : html`<div class="uc-anom-list">
            ${findings.map(a => {
              const color = a.severity === 'alert' ? alert : warn;
              const icon =
                a.kind === 'higher'
                  ? 'mdi:trending-up'
                  : a.kind === 'lower'
                    ? 'mdi:trending-down'
                    : a.kind === 'unusual_time'
                      ? 'mdi:clock-alert-outline'
                      : 'mdi:door-open';
              return html`<button
                class="uc-anom-item uc-kit-ctl"
                style="--uc-anom:${color};background:${tint(color, 10)};"
                @click=${(ev: Event) => {
                  ev.stopPropagation();
                  openMoreInfo(ev.currentTarget, a.entityId);
                }}
              >
                <ha-icon icon=${icon} style="color:${color};"></ha-icon>
                <div class="uc-kit-grow" style="text-align:left;">
                  <div class="uc-anom-text">${this._sentence(a, hass, lang)}</div>
                  ${
                    a.kind === 'open_too_long' || a.kind === 'unusual_time'
                      ? html`<div class="uc-kit-sub">
                          ${localize('editor.anomaly_watch.since', lang, 'Since {when}').replace('{when}', relativeTime(a.since, lang))}
                        </div>`
                      : nothing
                  }
                </div>
              </button>`;
            })}
          </div>`;

    return this.renderKitPane(module, hass, config, html`${title}${body}`, {
      className: 'uc-anomaly-watch',
    });
  }

  override getRuntimeEntityIds(module: CardModule): string[] {
    const m = module as AnomalyWatchModule;
    return (m.discovery_mode ?? 'auto') === 'manual' ? m.entities || [] : [];
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-anom-list { display:flex; flex-direction:column; gap:8px; }
      .uc-anom-item { display:flex; align-items:flex-start; gap:10px; width:100%; padding:10px 12px; border:none; border-left:3px solid var(--uc-anom); border-radius:10px; color:inherit; font:inherit; cursor:pointer; min-height:44px; }
      .uc-anom-item ha-icon { --mdc-icon-size:20px; margin-top:1px; flex-shrink:0; }
      .uc-anom-text { font-size:13px; line-height:1.4; font-weight:500; }
      .uc-anom-clear { display:flex; align-items:center; gap:12px; padding:6px 2px; }
      .uc-anom-clear ha-icon { --mdc-icon-size:30px; }
    `;
  }
}
