import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { CardModule, DetectionEventsModule, DetectionSource, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { hasProAccess, renderProLockUI } from '../utils/uc-pro-access';
import { UcKitModule } from './shared/uc-kit-module';
import {
  type DetectionEvent,
  discoverDetectionSources,
  eventsFromSensors,
  filterEvents,
  hasFrigate,
  labelIcon,
  ucDetectionEventsService,
} from '../services/uc-detection-events-service';
import { cachedSignedImageUrl, signImageUrl } from '../utils/uc-auth-image';
import { formatClock, kitId, openMoreInfo, relativeTime, resolveLook } from '../utils/uc-module-kit';

export class UltraDetectionEventsModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'detection_events',
    title: 'Detection Events',
    description: 'Latest person, car, animal and package detections with snapshots, "last seen" times and clips',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:cctv',
    category: 'content',
    tags: ['pro', 'premium', 'frigate', 'detection', 'events', 'person', 'camera', 'security', 'snapshots', 'clips'],
  };

  private _viewer: { moduleId: string; event: DetectionEvent } | null = null;
  private _refreshTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private _signing = new Set<string>();

  createDefault(id?: string, hass?: HomeAssistant): DetectionEventsModule {
    const frigate = hasFrigate(hass);
    return {
      id: id || this.generateId('detection_events'),
      type: 'detection_events',
      title: '',
      show_title: false,
      source: 'auto',
      frigate_instance: 'frigate',
      cameras: [],
      labels: [],
      sensors: frigate ? [] : discoverDetectionSources(hass, () => kitId('det')),
      max_events: 6,
      hours: 24,
      layout: 'grid',
      show_label: true,
      show_time: true,
      show_camera: true,
      tap_action: { action: 'nothing' },
      hold_action: { action: 'nothing' },
      double_tap_action: { action: 'nothing' },
      display_mode: 'always',
      display_conditions: [],
    };
  }

  private _mode(m: DetectionEventsModule, hass: HomeAssistant | undefined): 'frigate' | 'sensors' {
    if (m.source === 'frigate' || m.source === 'sensors') return m.source;
    return hasFrigate(hass) ? 'frigate' : 'sensors';
  }

  renderGeneralTab(
    module: CardModule,
    hass: HomeAssistant,
    _config: UltraCardConfig,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    const m = module as DetectionEventsModule;
    const lang = hass?.locale?.language || 'en';
    if (!hasProAccess(hass)) {
      return renderProLockUI(
        lang,
        localize(
          'editor.detection_events.pro_description',
          lang,
          'Detection Events is a Pro feature: the latest people, cars, animals and packages your cameras saw, with snapshots, clips and "last seen" times.'
        )
      );
    }
    const set = (updates: Partial<DetectionEventsModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const mode = this._mode(m, hass);
    const sensors = m.sensors || [];
    const setSensor = (i: number, patch: Partial<DetectionSource>) =>
      set({ sensors: sensors.map((s, idx) => (idx === i ? { ...s, ...patch } : s)) });

    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSegmentedField(
          localize('editor.detection_events.source', lang, 'Source'),
          localize(
            'editor.detection_events.source_desc',
            lang,
            'Automatic uses Frigate when it is installed, otherwise your detection sensors.'
          ),
          m.source || 'auto',
          [
            { value: 'auto', label: localize('editor.detection_events.source_auto', lang, 'Automatic') },
            { value: 'frigate', label: 'Frigate' },
            { value: 'sensors', label: localize('editor.detection_events.source_sensors', lang, 'Sensors') },
          ],
          (v: string) => set({ source: v as DetectionEventsModule['source'] })
        )}
        ${mode === 'frigate'
          ? this.renderSettingsSection(
              localize('editor.detection_events.frigate_section', lang, 'Frigate'),
              '',
              [
                {
                  title: localize('editor.detection_events.instance', lang, 'Frigate instance id'),
                  description: localize('editor.detection_events.instance_desc', lang, 'Usually "frigate".'),
                  hass,
                  data: { frigate_instance: m.frigate_instance || 'frigate' },
                  schema: [this.textField('frigate_instance')],
                  onChange: (e: CustomEvent) => set({ frigate_instance: e.detail.value?.frigate_instance || 'frigate' }),
                },
              ],
              html`
                ${this.renderChipListField(
                  localize('editor.detection_events.cameras', lang, 'Cameras'),
                  localize('editor.detection_events.cameras_desc', lang, 'Frigate camera names. Empty shows every camera.'),
                  hass,
                  m.cameras || [],
                  (next: string[]) => set({ cameras: next }),
                  { mode: 'free-text', placeholder: 'front_door' }
                )}
                ${this.renderChipListField(
                  localize('editor.detection_events.labels', lang, 'Objects'),
                  localize('editor.detection_events.labels_desc', lang, 'e.g. person, car, package. Empty shows everything.'),
                  hass,
                  m.labels || [],
                  (next: string[]) => set({ labels: next }),
                  { mode: 'free-text', placeholder: 'person' }
                )}
              `
            )
          : this.renderSettingsSection(
              localize('editor.detection_events.sensors_section', lang, 'Detection sensors'),
              localize(
                'editor.detection_events.sensors_section_desc',
                lang,
                'A sensor that turns on when something is seen, and a camera or image entity for the picture.'
              ),
              [],
              html`
                ${sensors.map(
                  (s, i) => html`${this.renderConditionalFieldsGroup(
                    s.name || s.entity || localize('editor.detection_events.sensor', lang, 'Sensor'),
                    html`
                      ${this.renderFieldSection(
                        localize('editor.detection_events.sensor_entity', lang, 'Detection sensor'),
                        '',
                        hass,
                        { entity: s.entity || '' },
                        [{ name: 'entity', selector: { entity: { domain: 'binary_sensor' } } }],
                        (e: CustomEvent) => setSensor(i, { entity: e.detail.value?.entity ?? '' })
                      )}
                      ${this.renderFieldSection(
                        localize('editor.detection_events.image_entity', lang, 'Camera or image'),
                        '',
                        hass,
                        { image_entity: s.image_entity || '' },
                        [{ name: 'image_entity', selector: { entity: { domain: ['camera', 'image'] } } }],
                        (e: CustomEvent) => setSensor(i, { image_entity: e.detail.value?.image_entity ?? '' })
                      )}
                      ${this.renderFieldSection(
                        localize('editor.detection_events.sensor_name', lang, 'Label'),
                        '',
                        hass,
                        { name: s.name || '' },
                        [this.textField('name')],
                        (e: CustomEvent) => setSensor(i, { name: e.detail.value?.name ?? '' })
                      )}
                      <button class="uc-kit-btn" @click=${() => set({ sensors: sensors.filter((_, idx) => idx !== i) })}>
                        <ha-icon icon="mdi:delete-outline"></ha-icon>${localize('editor.uc_kit.remove', lang, 'Remove')}
                      </button>
                    `
                  )}`
                )}
                <button
                  class="uc-kit-btn"
                  style="margin-top:8px;"
                  @click=${() => set({ sensors: [...sensors, { id: kitId('det'), entity: '' }] })}
                >
                  <ha-icon icon="mdi:plus"></ha-icon>${localize('editor.detection_events.add_sensor', lang, 'Add sensor')}
                </button>
              `
            )}
        ${this.renderSegmentedField(
          localize('editor.detection_events.layout', lang, 'Layout'),
          '',
          m.layout || 'grid',
          [
            { value: 'grid', label: localize('editor.detection_events.layout_grid', lang, 'Grid') },
            { value: 'strip', label: localize('editor.detection_events.layout_strip', lang, 'Strip') },
            { value: 'list', label: localize('editor.detection_events.layout_list', lang, 'List') },
          ],
          (v: string) => set({ layout: v as DetectionEventsModule['layout'] })
        )}
        ${this.renderSettingsSection(
          localize('editor.detection_events.display_section', lang, 'Display'),
          '',
          [
            ['show_label', localize('editor.detection_events.show_label', lang, 'Show object')],
            ['show_time', localize('editor.detection_events.show_time', lang, 'Show time')],
            ['show_camera', localize('editor.detection_events.show_camera', lang, 'Show camera')],
            ['show_title', localize('editor.detection_events.show_title', lang, 'Show title')],
          ].map(([key, title]) => ({
            title: title as string,
            description: '',
            hass,
            data: { [key as string]: key === 'show_title' ? m.show_title === true : (m as unknown as Record<string, unknown>)[key as string] !== false },
            schema: [this.booleanField(key as string)],
            onChange: (e: CustomEvent) => set({ [key as string]: e.detail.value?.[key as string] } as Partial<DetectionEventsModule>),
          })),
          html`
            ${m.show_title
              ? this.renderFieldSection(
                  localize('editor.detection_events.title', lang, 'Title'),
                  '',
                  hass,
                  { title: m.title || '' },
                  [this.textField('title')],
                  (e: CustomEvent) => set({ title: e.detail.value?.title ?? '' })
                )
              : ''}
            ${this.renderSliderField(
              localize('editor.detection_events.max_events', lang, 'Events to show'),
              '',
              m.max_events ?? 6,
              6,
              1,
              24,
              1,
              (v: number) => set({ max_events: v }),
              ''
            )}
            ${this.renderSliderField(
              localize('editor.detection_events.hours', lang, 'Look back'),
              localize('editor.detection_events.hours_desc', lang, 'Hours. 0 = no limit.'),
              m.hours ?? 24,
              24,
              0,
              168,
              1,
              (v: number) => set({ hours: v }),
              'h'
            )}
          `
        )}
        ${this.renderLookSection(m, hass, updateModule, lang)}
      </div>
    `;
  }

  /** Signed URL when ready; the plain URL meanwhile (Frigate notification links often work unsigned). */
  private _img(hass: HomeAssistant, url: string): string {
    if (!url || !url.startsWith('/api/')) return url;
    const signed = cachedSignedImageUrl(url);
    if (signed) return signed;
    if (!this._signing.has(url)) {
      this._signing.add(url);
      signImageUrl(hass, url).then(s => {
        this._signing.delete(url);
        if (s) this.triggerPreviewUpdate();
      });
    }
    return url;
  }

  private _scheduleRefresh(moduleId: string): void {
    if (this._refreshTimers.has(moduleId)) return;
    this._refreshTimers.set(
      moduleId,
      setTimeout(() => {
        this._refreshTimers.delete(moduleId);
        this.triggerPreviewUpdate(false, true);
      }, 31000)
    );
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as DetectionEventsModule;
    const lang = hass?.locale?.language || 'en';
    const mode = this._mode(m, hass);
    const max = m.max_events ?? 6;
    let events: DetectionEvent[] = [];
    let loading = false;
    let error: string | null = null;

    if (mode === 'frigate' && typeof (hass as { callWS?: unknown } | undefined)?.callWS === 'function') {
      const res = ucDetectionEventsService.frigate(
        hass,
        m.frigate_instance || 'frigate',
        { cameras: m.cameras, labels: m.labels, hours: m.hours, limit: Math.max(max, 6) },
        () => this.triggerPreviewUpdate()
      );
      events = filterEvents(res.events, { hours: m.hours, max });
      loading = res.loading && !res.fetchedAt;
      error = res.error;
      if (previewContext !== 'ha-preview') this._scheduleRefresh(m.id);
    } else if (hass?.states) {
      const sources = (m.sensors || []).filter(s => s.entity);
      if (!sources.length) {
        return this.renderGradientErrorState(
          localize('editor.detection_events.config_needed', lang, 'Add a detection source'),
          localize('editor.detection_events.config_needed_desc', lang, 'Install Frigate, or pick detection sensors in the General tab'),
          'mdi:cctv'
        );
      }
      events = filterEvents(eventsFromSensors(hass, sources), { hours: m.hours, max });
    }

    const look = resolveLook(m);
    const layout = m.layout || 'grid';
    const title = m.show_title && m.title ? html`<div class="uc-kit-title" style="margin-bottom:10px;">${m.title}</div>` : nothing;

    const tile = (e: DetectionEvent) => {
      const live = e.end === null && Date.now() - e.start < 10 * 60 * 1000;
      const labelText = e.label.replace(/_/g, ' ');
      return html`<button
        class="uc-det-tile uc-kit-ctl"
        @click=${(ev: Event) => {
          ev.stopPropagation();
          if (e.clip || e.snapshot.startsWith('/api/frigate')) {
            this._viewer = { moduleId: m.id, event: e };
            this.triggerPreviewUpdate(true);
          } else if (e.entity) {
            openMoreInfo(ev.currentTarget, e.entity);
          }
        }}
      >
        <div class="uc-det-thumb">
          ${e.thumbnail
            ? html`<img src=${this._img(hass, e.thumbnail)} alt=${labelText} loading="lazy" />`
            : html`<ha-icon icon=${labelIcon(e.label)}></ha-icon>`}
          ${live ? html`<span class="uc-det-live">${localize('editor.detection_events.now', lang, 'Now')}</span>` : nothing}
          ${e.clip ? html`<ha-icon class="uc-det-play" icon="mdi:play-circle"></ha-icon>` : nothing}
        </div>
        <div class="uc-det-meta">
          ${m.show_label !== false
            ? html`<span class="uc-det-label" style="color:color-mix(in srgb, ${look.accent} 60%, var(--primary-text-color));"><ha-icon icon=${labelIcon(e.label.split(':')[0] || '')}></ha-icon>${labelText}</span>`
            : nothing}
          ${m.show_camera !== false && e.camera ? html`<span class="uc-kit-sub">${e.camera.replace(/_/g, ' ')}</span>` : nothing}
          ${m.show_time !== false
            ? html`<span class="uc-kit-sub" title=${formatClock(new Date(e.start), hass)}>${live ? localize('editor.detection_events.seen_now', lang, 'Seen now') : relativeTime(e.start, lang)}</span>`
            : nothing}
        </div>
      </button>`;
    };

    const body = loading
      ? html`<div class="uc-kit-empty"><ha-icon class="uc-kit-spin" icon="mdi:loading"></ha-icon></div>`
      : error && !events.length
        ? html`<div class="uc-kit-empty">
            <ha-icon icon="mdi:cctv-off"></ha-icon>
            ${localize('editor.detection_events.frigate_error', lang, 'Could not read Frigate events. Check the Frigate integration and instance id.')}
          </div>`
        : !events.length
          ? html`<div class="uc-kit-empty">
              <ha-icon icon="mdi:shield-check-outline"></ha-icon>
              ${localize('editor.detection_events.none', lang, 'Nothing detected')}
            </div>`
          : html`<div class="uc-det-${layout}">${events.map(tile)}</div>`;

    const viewer =
      this._viewer && this._viewer.moduleId === m.id
        ? html`<div
            class="uc-det-viewer uc-kit-ctl"
            @click=${(ev: Event) => {
              ev.stopPropagation();
              this._viewer = null;
              this.triggerPreviewUpdate(true);
            }}
          >
            <div class="uc-det-viewer-box" @click=${(ev: Event) => ev.stopPropagation()}>
              ${this._viewer.event.clip
                ? html`<video src=${this._img(hass, this._viewer.event.clip)} controls autoplay playsinline muted></video>`
                : html`<img src=${this._img(hass, this._viewer.event.snapshot)} alt="" />`}
              <div class="uc-kit-head" style="padding:10px 12px;">
                <ha-icon icon=${labelIcon(this._viewer.event.label.split(':')[0] || '')} style="color:${look.accent};"></ha-icon>
                <div class="uc-kit-grow">
                  <div class="uc-kit-title">${this._viewer.event.label.replace(/_/g, ' ')}</div>
                  <div class="uc-kit-sub">${this._viewer.event.camera.replace(/_/g, ' ')} · ${formatClock(new Date(this._viewer.event.start), hass)}</div>
                </div>
                <button
                  class="uc-kit-btn round"
                  aria-label=${localize('editor.uc_kit.close', lang, 'Close')}
                  @click=${() => {
                    this._viewer = null;
                    this.triggerPreviewUpdate(true);
                  }}
                >
                  <ha-icon icon="mdi:close"></ha-icon>
                </button>
              </div>
            </div>
          </div>`
        : nothing;

    return this.renderKitPane(module, hass, config, html`${title}${body}${viewer}`, {
      className: 'uc-detection-events',
      padding: '12px',
    });
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-det-grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap:10px; }
      .uc-det-strip { display:flex; gap:10px; overflow-x:auto; scroll-snap-type:x mandatory; padding-bottom:4px; }
      .uc-det-strip .uc-det-tile { flex: 0 0 150px; scroll-snap-align:start; }
      .uc-det-list { display:flex; flex-direction:column; gap:8px; }
      .uc-det-list .uc-det-tile { flex-direction:row; align-items:center; }
      .uc-det-list .uc-det-thumb { width:96px; flex-shrink:0; }
      .uc-det-tile { display:flex; flex-direction:column; gap:6px; padding:0; border:none; background:none; color:inherit; font:inherit; text-align:left; cursor:pointer; min-width:0; }
      .uc-det-thumb { position:relative; width:100%; aspect-ratio:16/10; border-radius:10px; overflow:hidden; background: rgba(127,127,127,.15); display:flex; align-items:center; justify-content:center; }
      .uc-det-thumb img { width:100%; height:100%; object-fit:cover; display:block; transition: transform .25s ease; }
      .uc-det-tile:hover .uc-det-thumb img { transform: scale(1.04); }
      .uc-det-thumb > ha-icon { --mdc-icon-size:34px; color: var(--uc-kit-secondary); }
      .uc-det-play { position:absolute; right:6px; bottom:6px; --mdc-icon-size:22px; color:#fff; filter: drop-shadow(0 1px 3px rgba(0,0,0,.6)); }
      .uc-det-live { position:absolute; left:6px; top:6px; padding:2px 7px; border-radius:10px; background:color-mix(in srgb, var(--error-color, #f44336) 70%, #000); color:#fff; font-size:10px; font-weight:800; letter-spacing:.04em; text-transform:uppercase; animation: uc-kit-pulse 1.6s ease-in-out infinite; }
      .uc-det-meta { display:flex; flex-direction:column; gap:1px; min-width:0; padding: 0 2px; }
      .uc-det-label { display:inline-flex; align-items:center; gap:4px; font-size:13px; font-weight:700; text-transform:capitalize; }
      .uc-det-label ha-icon { --mdc-icon-size:15px; }
      .uc-det-viewer { position:fixed; inset:0; z-index:9999; background: rgba(0,0,0,.72); display:flex; align-items:center; justify-content:center; padding:16px; cursor:pointer; }
      .uc-det-viewer-box { width:min(900px, 100%); border-radius:14px; overflow:hidden; background: var(--uc-kit-bg, #1c1c1c); cursor:default; color: var(--primary-text-color); }
      .uc-det-viewer-box video, .uc-det-viewer-box img { width:100%; max-height:70vh; display:block; background:#000; object-fit:contain; }
    `;
  }
}
