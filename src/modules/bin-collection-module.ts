import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { BinCollectionBin, BinCollectionModule, CardModule, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { UcKitModule } from './shared/uc-kit-module';
import { CalendarService } from '../services/calendar-service';
import {
  type BinStatus,
  daysFromEvents,
  daysFromState,
  discoverBins,
  guessBinLook,
  sortBins,
} from '../services/uc-bin-collection-service';
import { friendlyName, kitId, openMoreInfo, resolveLook, tint } from '../utils/uc-module-kit';

const calendarService = new CalendarService(30 * 60 * 1000);

export class UltraBinCollectionModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'bin_collection',
    title: 'Bin Collection',
    description: 'Which bin goes out next: recycling, garden, general waste and more, with days to go',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:trash-can-outline',
    category: 'data',
    tags: ['bin', 'waste', 'garbage', 'trash', 'recycling', 'collection', 'waste collection schedule', 'rubbish'],
  };

  /** Next event per calendar bin (calendar + match), filled in the background. */
  private _calendarHits = new Map<string, { days: number; date: Date } | null>();
  private _calendarLoading = new Set<string>();
  private _calendarFetchedAt = new Map<string, number>();

  createDefault(id?: string, hass?: HomeAssistant): BinCollectionModule {
    return {
      id: id || this.generateId('bin_collection'),
      type: 'bin_collection',
      title: '',
      show_title: false,
      bins: discoverBins(hass, () => kitId('bin')),
      layout: 'tiles',
      hide_after_days: 0,
      highlight_days: 1,
      show_date: true,
      icon_size: 36,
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
    const m = module as BinCollectionModule;
    const lang = hass?.locale?.language || 'en';
    const set = (updates: Partial<BinCollectionModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const bins = m.bins || [];
    const setBin = (i: number, patch: Partial<BinCollectionBin>) =>
      set({ bins: bins.map((b, idx) => (idx === i ? { ...b, ...patch } : b)) });
    const found = discoverBins(hass, () => kitId('bin')).filter(f => !bins.some(b => b.entity === f.entity));

    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSettingsSection(
          localize('editor.bin_collection.bins_section', lang, 'Bins'),
          localize(
            'editor.bin_collection.bins_section_desc',
            lang,
            'Each bin reads a sensor (Waste Collection Schedule, a day count or a date) or a calendar. For a shared calendar, type the word that names the bin in event titles.'
          ),
          [],
          html`
            ${bins.map(
              (bin, i) => html`${this.renderConditionalFieldsGroup(
                bin.name || friendlyName(hass, bin.entity || 'sensor.bin'),
                html`
                  ${this.renderFieldSection(
                    localize('editor.bin_collection.entity', lang, 'Sensor or calendar'),
                    '',
                    hass,
                    { entity: bin.entity || '' },
                    [{ name: 'entity', selector: { entity: { domain: ['sensor', 'calendar', 'input_datetime'] } } }],
                    (e: CustomEvent) => {
                      const entity = e.detail.value?.entity ?? '';
                      const guess = guessBinLook(`${entity} ${friendlyName(hass, entity || 'x.x')}`);
                      setBin(i, { entity, icon: bin.icon || guess.icon, color: bin.color || guess.color });
                    }
                  )}
                  ${(bin.entity || '').startsWith('calendar.')
                    ? this.renderFieldSection(
                        localize('editor.bin_collection.match', lang, 'Event title contains'),
                        localize('editor.bin_collection.match_desc', lang, 'e.g. Recycling. Leave empty to use every event.'),
                        hass,
                        { match: bin.match || '' },
                        [this.textField('match')],
                        (e: CustomEvent) => setBin(i, { match: e.detail.value?.match ?? '' })
                      )
                    : ''}
                  ${this.renderFieldSection(
                    localize('editor.bin_collection.name', lang, 'Name'),
                    '',
                    hass,
                    { name: bin.name || '' },
                    [this.textField('name')],
                    (e: CustomEvent) => setBin(i, { name: e.detail.value?.name ?? '' })
                  )}
                  ${this.renderIconField(
                    localize('editor.bin_collection.icon', lang, 'Icon'),
                    '',
                    hass,
                    bin.icon || '',
                    (v: string) => setBin(i, { icon: v })
                  )}
                  ${this.renderColorField(
                    localize('editor.bin_collection.color', lang, 'Bin color'),
                    '',
                    hass,
                    bin.color || '',
                    '#78909C',
                    (v: string) => setBin(i, { color: v })
                  )}
                  <button class="uc-kit-btn" @click=${() => set({ bins: bins.filter((_, idx) => idx !== i) })}>
                    <ha-icon icon="mdi:delete-outline"></ha-icon>${localize('editor.uc_kit.remove', lang, 'Remove')}
                  </button>
                `
              )}`
            )}
            <div class="uc-kit-row" style="margin-top:8px;">
              <button class="uc-kit-btn" @click=${() => set({ bins: [...bins, { id: kitId('bin'), entity: '' }] })}>
                <ha-icon icon="mdi:plus"></ha-icon>${localize('editor.bin_collection.add', lang, 'Add bin')}
              </button>
              ${found.length
                ? html`<button class="uc-kit-btn" @click=${() => set({ bins: [...bins, ...found] })}>
                    <ha-icon icon="mdi:magnify"></ha-icon>
                    ${localize('editor.bin_collection.add_found', lang, 'Add {n} found bins').replace('{n}', String(found.length))}
                  </button>`
                : ''}
            </div>
          `
        )}
        ${this.renderSegmentedField(
          localize('editor.bin_collection.layout', lang, 'Layout'),
          '',
          m.layout || 'tiles',
          [
            { value: 'tiles', label: localize('editor.bin_collection.layout_tiles', lang, 'Tiles') },
            { value: 'list', label: localize('editor.bin_collection.layout_list', lang, 'List') },
            { value: 'next', label: localize('editor.bin_collection.layout_next', lang, 'Next only') },
          ],
          (v: string) => set({ layout: v as BinCollectionModule['layout'] })
        )}
        ${this.renderSettingsSection(
          localize('editor.bin_collection.display_section', lang, 'Display'),
          '',
          [
            {
              title: localize('editor.bin_collection.show_title', lang, 'Show title'),
              description: '',
              hass,
              data: { show_title: m.show_title === true },
              schema: [this.booleanField('show_title')],
              onChange: (e: CustomEvent) => set({ show_title: e.detail.value?.show_title }),
            },
            ...(m.show_title
              ? [
                  {
                    title: localize('editor.bin_collection.title', lang, 'Title'),
                    description: '',
                    hass,
                    data: { title: m.title || '' },
                    schema: [this.textField('title')],
                    onChange: (e: CustomEvent) => set({ title: e.detail.value?.title ?? '' }),
                  },
                ]
              : []),
            {
              title: localize('editor.bin_collection.show_date', lang, 'Show date'),
              description: '',
              hass,
              data: { show_date: m.show_date !== false },
              schema: [this.booleanField('show_date')],
              onChange: (e: CustomEvent) => set({ show_date: e.detail.value?.show_date }),
            },
          ],
          html`
            ${this.renderSliderField(
              localize('editor.bin_collection.highlight_days', lang, 'Highlight when due within'),
              localize('editor.bin_collection.highlight_days_desc', lang, 'Days. 1 = today and tomorrow.'),
              m.highlight_days ?? 1,
              1,
              0,
              7,
              1,
              (v: number) => set({ highlight_days: v }),
              ''
            )}
            ${this.renderSliderField(
              localize('editor.bin_collection.hide_after', lang, 'Hide bins further out than'),
              localize('editor.bin_collection.hide_after_desc', lang, 'Days. 0 shows every bin.'),
              m.hide_after_days ?? 0,
              0,
              0,
              30,
              1,
              (v: number) => set({ hide_after_days: v }),
              ''
            )}
            ${this.renderSliderField(
              localize('editor.bin_collection.icon_size', lang, 'Icon size'),
              '',
              m.icon_size ?? 36,
              36,
              20,
              72,
              2,
              (v: number) => set({ icon_size: v })
            )}
          `
        )}
        ${this.renderLookSection(m, hass, updateModule, lang)}
      </div>
    `;
  }

  private _calendarStatus(hass: HomeAssistant, bin: BinCollectionBin): { days: number; date: Date } | null {
    const key = `${bin.entity}|${(bin.match || '').toLowerCase()}`;
    const fetchedAt = this._calendarFetchedAt.get(key) || 0;
    if (!this._calendarLoading.has(key) && Date.now() - fetchedAt > 30 * 60 * 1000) {
      this._calendarLoading.add(key);
      const start = new Date();
      const end = new Date(start.getTime() + 62 * 24 * 60 * 60 * 1000);
      calendarService
        .fetchEvents(hass, [{ id: key, entity: bin.entity }], start, end)
        .then(events => {
          this._calendarHits.set(key, daysFromEvents(events.map(e => ({ summary: e.summary, start: e.start })), bin.match));
        })
        .catch(() => this._calendarHits.set(key, null))
        .finally(() => {
          this._calendarLoading.delete(key);
          this._calendarFetchedAt.set(key, Date.now());
          this.triggerPreviewUpdate();
        });
    }
    return this._calendarHits.get(key) ?? null;
  }

  private _statusFor(hass: HomeAssistant, bin: BinCollectionBin): BinStatus {
    const st = hass.states[bin.entity];
    const name = bin.name?.trim() || (st ? friendlyName(hass, bin.entity) : bin.entity);
    if (bin.entity.startsWith('calendar.') && bin.match) {
      const hit = this._calendarStatus(hass, bin);
      return { bin, name, days: hit?.days ?? null, date: hit?.date ?? null };
    }
    const days = daysFromState(st?.state, st?.attributes);
    const date = days === null ? null : new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return { bin, name, days, date };
  }

  private _when(days: number | null, lang: string): string {
    if (days === null) return localize('editor.bin_collection.unknown', lang, 'Unknown');
    if (days === 0) return localize('editor.bin_collection.today', lang, 'Today');
    if (days === 1) return localize('editor.bin_collection.tomorrow', lang, 'Tomorrow');
    return localize('editor.bin_collection.in_days', lang, 'In {n} days').replace('{n}', String(days));
  }

  private _date(date: Date | null, lang: string): string {
    if (!date) return '';
    try {
      return date.toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short' });
    } catch {
      return date.toDateString();
    }
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    _previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as BinCollectionModule;
    const lang = hass?.locale?.language || 'en';
    const bins = (m.bins || []).filter(b => b.entity && hass?.states?.[b.entity]);
    if (!bins.length) {
      return this.renderGradientErrorState(
        localize('editor.bin_collection.config_needed', lang, 'Add your bins'),
        localize('editor.bin_collection.config_needed_desc', lang, 'Pick a waste sensor or calendar for each bin in the General tab'),
        'mdi:trash-can-outline'
      );
    }
    const look = resolveLook(m);
    const highlight = m.highlight_days ?? 1;
    const hideAfter = m.hide_after_days ?? 0;
    const size = m.icon_size ?? 36;
    let list = sortBins(bins.map(b => this._statusFor(hass, b)));
    if (hideAfter > 0) list = list.filter(s => s.days === null || s.days <= hideAfter);
    if (m.layout === 'next' && list.length) {
      const first = list[0]?.days;
      list = list.filter(s => s.days === first);
    }

    const open = (entity: string) => (ev: Event) => {
      ev.stopPropagation();
      openMoreInfo(ev.currentTarget, entity);
    };
    const binIcon = (s: BinStatus, px: number) => {
      const color = s.bin.color || guessBinLook(s.name).color;
      const due = s.days !== null && s.days <= highlight;
      return html`<div
        class="uc-bin-icon ${due ? 'due' : ''}"
        style="width:${px + 20}px;height:${px + 20}px;background:${tint(color, due ? 26 : 14)};color:${color};--uc-bin-glow:${color};"
      >
        <ha-icon icon=${s.bin.icon || guessBinLook(s.name).icon} style="--mdc-icon-size:${px}px;"></ha-icon>
      </div>`;
    };

    const title =
      m.show_title && m.title
        ? html`<div class="uc-kit-title" style="margin-bottom:10px;">${m.title}</div>`
        : nothing;

    let body: TemplateResult;
    if (m.layout === 'list') {
      body = html`<div class="uc-bin-list">
        ${list.map(
          s => html`<button class="uc-bin-row uc-kit-ctl" @click=${open(s.bin.entity)}>
            ${binIcon(s, Math.round(size * 0.66))}
            <div class="uc-kit-grow" style="text-align:left;">
              <div class="uc-kit-title" style="font-size:14px;">${s.name}</div>
              ${m.show_date !== false && s.date ? html`<div class="uc-kit-sub">${this._date(s.date, lang)}</div>` : nothing}
            </div>
            <span class="uc-bin-when ${s.days !== null && s.days <= highlight ? 'due' : ''}" style="--uc-kit-accent:${look.accent};">
              ${this._when(s.days, lang)}
            </span>
          </button>`
        )}
      </div>`;
    } else {
      const big = m.layout === 'next';
      body = html`<div class="uc-bin-tiles ${big ? 'big' : ''}">
        ${list.map(
          s => html`<button class="uc-bin-tile uc-kit-ctl" @click=${open(s.bin.entity)}>
            ${binIcon(s, big ? Math.round(size * 1.5) : size)}
            <div class="uc-bin-name">${s.name}</div>
            <div class="uc-bin-when ${s.days !== null && s.days <= highlight ? 'due' : ''}" style="--uc-kit-accent:${look.accent};">
              ${this._when(s.days, lang)}
            </div>
            ${m.show_date !== false && s.date && (s.days ?? 0) > 1 ? html`<div class="uc-kit-sub">${this._date(s.date, lang)}</div>` : nothing}
          </button>`
        )}
      </div>`;
    }

    return this.renderKitPane(module, hass, config, html`${title}${body}`, {
      className: 'uc-bin-collection',
      padding: '14px',
    });
  }

  override getRuntimeEntityIds(module: CardModule): string[] {
    return ((module as BinCollectionModule).bins || []).map(b => b.entity).filter(Boolean);
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-bin-tiles { display:grid; grid-template-columns: repeat(auto-fit, minmax(92px, 1fr)); gap:10px; }
      .uc-bin-tiles.big { grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); }
      .uc-bin-tile, .uc-bin-row {
        display:flex; flex-direction:column; align-items:center; gap:4px; padding:10px 6px; border:none; border-radius:12px;
        background: transparent; color: var(--uc-kit-text); font: inherit; cursor:pointer; min-height:44px;
      }
      .uc-bin-tile:hover, .uc-bin-row:hover { background: rgba(127,127,127,.08); }
      .uc-bin-row { flex-direction:row; gap:12px; width:100%; padding:8px; }
      .uc-bin-list { display:flex; flex-direction:column; gap:2px; }
      .uc-bin-icon { display:flex; align-items:center; justify-content:center; border-radius:50%; flex-shrink:0; }
      .uc-bin-icon.due { box-shadow: 0 0 0 2px var(--uc-bin-glow), 0 0 18px -2px var(--uc-bin-glow); animation: uc-bin-wiggle 2.4s ease-in-out infinite; }
      @keyframes uc-bin-wiggle { 0%, 86%, 100% { transform: rotate(0); } 90% { transform: rotate(-7deg); } 95% { transform: rotate(7deg); } }
      .uc-bin-name { font-size:13px; font-weight:600; text-align:center; line-height:1.2; }
      .uc-bin-when { font-size:12px; font-weight:600; color: var(--uc-kit-secondary); white-space:nowrap; }
      .uc-bin-when.due { color: var(--uc-kit-accent); font-weight:800; }
      .uc-bin-tiles.big .uc-bin-name { font-size:16px; }
      .uc-bin-tiles.big .uc-bin-when { font-size:15px; }
    `;
  }
}
