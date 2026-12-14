import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { CardModule, SchedulerModule, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { hasProAccess, renderProLockUI } from '../utils/uc-pro-access';
import { UcKitModule } from './shared/uc-kit-module';
import {
  type ScheduleBlock,
  type ScheduleItem,
  type Weekday,
  WEEKDAYS,
  dayOrder,
  minutesToTime,
  normalizeBlocks,
  timeToMinutes,
  todayKey,
  ucSchedulerService,
} from '../services/uc-scheduler-service';
import { formatClock, friendlyName, haptic, openMoreInfo, resolveLook } from '../utils/uc-module-kit';

interface EditState {
  moduleId: string;
  entityId: string;
  day: Weekday;
  blocks: ScheduleBlock[];
  saving: boolean;
  error: string;
}

const DAY_FALLBACK: Record<Weekday, string> = {
  monday: 'Mon',
  tuesday: 'Tue',
  wednesday: 'Wed',
  thursday: 'Thu',
  friday: 'Fri',
  saturday: 'Sat',
  sunday: 'Sun',
};

export class UltraSchedulerModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'scheduler',
    title: 'Scheduler',
    description: 'See and edit weekly schedules (heating, lights, anything) right on the dashboard',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:calendar-clock',
    category: 'interactive',
    tags: ['pro', 'premium', 'scheduler', 'schedule', 'timer', 'heating', 'thermostat', 'weekly', 'timeline', 'interactive'],
  };

  private _edit: EditState | null = null;

  constructor() {
    super();
    this.kitControlSelectors = ['.uc-kit-ctl', '.uc-sch-ctl'];
  }

  createDefault(id?: string, hass?: HomeAssistant): SchedulerModule {
    const found = hass ? Object.keys(hass.states || {}).filter(e => e.startsWith('schedule.')).slice(0, 3) : [];
    return {
      id: id || this.generateId('scheduler'),
      type: 'scheduler',
      title: '',
      show_title: false,
      entities: found,
      first_day: 'monday',
      show_now_line: true,
      show_next_change: true,
      allow_edit: true,
      block_color: '',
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
    const m = module as SchedulerModule;
    const lang = hass?.locale?.language || 'en';
    if (!hasProAccess(hass)) {
      return renderProLockUI(
        lang,
        localize(
          'editor.scheduler.pro_description',
          lang,
          'Scheduler is a Pro feature: see every weekly schedule as a timeline and change the times right from your dashboard.'
        )
      );
    }
    const set = (updates: Partial<SchedulerModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSettingsSection(
          localize('editor.scheduler.schedules_section', lang, 'Schedules'),
          localize(
            'editor.scheduler.schedules_section_desc',
            lang,
            'Pick Schedule helpers. Create one in Settings > Devices & services > Helpers > Schedule, then use it in automations (heating on while the schedule is on, and so on).'
          ),
          [],
          this.renderChipListField(
            localize('editor.scheduler.entities', lang, 'Schedule helpers'),
            '',
            hass,
            m.entities || [],
            (next: string[]) => set({ entities: next }),
            { mode: 'entity', entityDomains: ['schedule'] }
          )
        )}
        ${this.renderSettingsSection(
          localize('editor.scheduler.display_section', lang, 'Display'),
          '',
          [
            {
              title: localize('editor.scheduler.show_title', lang, 'Show title'),
              description: '',
              hass,
              data: { show_title: m.show_title === true },
              schema: [this.booleanField('show_title')],
              onChange: (e: CustomEvent) => set({ show_title: e.detail.value?.show_title }),
            },
            ...(m.show_title
              ? [
                  {
                    title: localize('editor.scheduler.title', lang, 'Title'),
                    description: '',
                    hass,
                    data: { title: m.title || '' },
                    schema: [this.textField('title')],
                    onChange: (e: CustomEvent) => set({ title: e.detail.value?.title ?? '' }),
                  },
                ]
              : []),
            {
              title: localize('editor.scheduler.show_now_line', lang, 'Show the current time'),
              description: '',
              hass,
              data: { show_now_line: m.show_now_line !== false },
              schema: [this.booleanField('show_now_line')],
              onChange: (e: CustomEvent) => set({ show_now_line: e.detail.value?.show_now_line }),
            },
            {
              title: localize('editor.scheduler.show_next_change', lang, 'Show next change'),
              description: '',
              hass,
              data: { show_next_change: m.show_next_change !== false },
              schema: [this.booleanField('show_next_change')],
              onChange: (e: CustomEvent) => set({ show_next_change: e.detail.value?.show_next_change }),
            },
            {
              title: localize('editor.scheduler.allow_edit', lang, 'Allow editing'),
              description: localize(
                'editor.scheduler.allow_edit_desc',
                lang,
                'Tap a day to change its times. Saving needs a Home Assistant admin user.'
              ),
              hass,
              data: { allow_edit: m.allow_edit !== false },
              schema: [this.booleanField('allow_edit')],
              onChange: (e: CustomEvent) => set({ allow_edit: e.detail.value?.allow_edit }),
            },
          ],
          this.renderSegmentedField(
            localize('editor.scheduler.first_day', lang, 'Week starts on'),
            '',
            m.first_day || 'monday',
            [
              { value: 'monday', label: localize('editor.scheduler.monday', lang, 'Monday') },
              { value: 'sunday', label: localize('editor.scheduler.sunday', lang, 'Sunday') },
            ],
            (v: string) => set({ first_day: v as SchedulerModule['first_day'] })
          )
        )}
        ${this.renderLookSection(
          m,
          hass,
          updateModule,
          lang,
          this.kitColor(
            m,
            'block_color',
            localize('editor.scheduler.block_color', lang, 'Time block color'),
            localize('editor.scheduler.block_color_desc', lang, 'Defaults to the accent color.'),
            'var(--primary-color)',
            hass,
            updateModule
          )
        )}
      </div>
    `;
  }

  private _dayLabel(day: Weekday, lang: string): string {
    // 2024-01-01 was a Monday.
    const index = WEEKDAYS.indexOf(day);
    try {
      return new Date(2024, 0, 1 + index).toLocaleDateString(lang, { weekday: 'short' });
    } catch {
      return DAY_FALLBACK[day];
    }
  }

  private _startEdit(moduleId: string, entityId: string, day: Weekday, item: ScheduleItem): void {
    this._edit = {
      moduleId,
      entityId,
      day,
      blocks: (item[day] || []).map(b => ({ ...b })),
      saving: false,
      error: '',
    };
    this.triggerPreviewUpdate(true);
  }

  private async _save(hass: HomeAssistant, item: ScheduleItem, applyTo: Weekday[], lang: string): Promise<void> {
    const edit = this._edit;
    if (!edit) return;
    edit.saving = true;
    edit.error = '';
    this.triggerPreviewUpdate(true);
    const next: ScheduleItem = { ...item };
    const blocks = normalizeBlocks(edit.blocks);
    for (const d of applyTo) next[d] = blocks.map(b => ({ ...b }));
    try {
      await ucSchedulerService.save(hass, next);
      this._edit = null;
    } catch (err) {
      const msg = String((err as { message?: string })?.message || err || '');
      edit.error = /unauthor|admin/i.test(msg)
        ? localize('editor.scheduler.need_admin', lang, 'Only Home Assistant admins can change schedules.')
        : msg || localize('editor.scheduler.save_failed', lang, 'Could not save the schedule.');
      edit.saving = false;
    }
    this.triggerPreviewUpdate(true);
  }

  private _renderEditor(hass: HomeAssistant, item: ScheduleItem, lang: string): TemplateResult {
    const edit = this._edit as EditState;
    const update = () => this.triggerPreviewUpdate(true);
    const weekdays: Weekday[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    const isWeekday = weekdays.includes(edit.day);
    return html`<div class="uc-sch-editor uc-sch-ctl" @click=${(ev: Event) => ev.stopPropagation()}>
      <div class="uc-kit-section-label">
        ${localize('editor.scheduler.editing', lang, 'Editing {day}').replace('{day}', this._dayLabel(edit.day, lang))}
      </div>
      ${edit.blocks.length
        ? edit.blocks.map(
            (b, i) => html`<div class="uc-sch-block-row">
              <input
                type="time"
                class="uc-kit-input"
                aria-label=${localize('editor.scheduler.from', lang, 'From')}
                .value=${minutesToTime(timeToMinutes(b.from), false)}
                @change=${(ev: Event) => {
                  b.from = `${(ev.target as HTMLInputElement).value}:00`;
                  update();
                }}
              />
              <span class="uc-kit-muted">–</span>
              <input
                type="time"
                class="uc-kit-input"
                aria-label=${localize('editor.scheduler.to', lang, 'To')}
                .value=${minutesToTime(timeToMinutes(b.to) % 1440, false)}
                @change=${(ev: Event) => {
                  b.to = `${(ev.target as HTMLInputElement).value}:00`;
                  update();
                }}
              />
              <button
                class="uc-kit-btn round"
                aria-label=${localize('editor.uc_kit.remove', lang, 'Remove')}
                @click=${() => {
                  edit.blocks.splice(i, 1);
                  update();
                }}
              >
                <ha-icon icon="mdi:close"></ha-icon>
              </button>
            </div>`
          )
        : html`<div class="uc-kit-muted" style="margin:4px 0 8px;">${localize('editor.scheduler.day_off', lang, 'Off all day')}</div>`}
      <div class="uc-kit-row" style="margin-top:6px;">
        <button
          class="uc-kit-btn"
          @click=${() => {
            const last = edit.blocks[edit.blocks.length - 1];
            const start = last ? Math.min(1380, timeToMinutes(last.to) + 60) : 7 * 60;
            edit.blocks.push({ from: minutesToTime(start), to: minutesToTime(Math.min(1440, start + 120)) });
            update();
          }}
        >
          <ha-icon icon="mdi:plus"></ha-icon>${localize('editor.scheduler.add_time', lang, 'Add time')}
        </button>
      </div>
      ${edit.error ? html`<div class="uc-sch-error">${edit.error}</div>` : nothing}
      <div class="uc-kit-row" style="margin-top:12px;">
        <button class="uc-kit-btn primary" ?disabled=${edit.saving} @click=${() => this._save(hass, item, [edit.day], lang)}>
          ${edit.saving ? html`<ha-icon class="uc-kit-spin" icon="mdi:loading"></ha-icon>` : html`<ha-icon icon="mdi:check"></ha-icon>`}
          ${localize('editor.scheduler.save', lang, 'Save')}
        </button>
        <button
          class="uc-kit-btn"
          ?disabled=${edit.saving}
          @click=${() => this._save(hass, item, isWeekday ? weekdays : ['saturday', 'sunday'], lang)}
        >
          ${isWeekday
            ? localize('editor.scheduler.save_weekdays', lang, 'Save for all weekdays')
            : localize('editor.scheduler.save_weekend', lang, 'Save for the weekend')}
        </button>
        <button class="uc-kit-btn" ?disabled=${edit.saving} @click=${() => this._save(hass, item, [...WEEKDAYS], lang)}>
          ${localize('editor.scheduler.save_every_day', lang, 'Every day')}
        </button>
        <button
          class="uc-kit-btn"
          @click=${() => {
            this._edit = null;
            update();
          }}
        >
          ${localize('editor.uc_kit.cancel', lang, 'Cancel')}
        </button>
      </div>
    </div>`;
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as SchedulerModule;
    const lang = hass?.locale?.language || 'en';
    const entities = (m.entities || []).filter(e => hass?.states?.[e]);
    if (entities.length) this.kitTick(m.id, 60 * 1000); // keeps the "now" line moving
    if (!entities.length) {
      return this.renderGradientErrorState(
        localize('editor.scheduler.config_needed', lang, 'Pick a schedule'),
        localize('editor.scheduler.config_needed_desc', lang, 'Choose Schedule helpers in the General tab'),
        'mdi:calendar-clock'
      );
    }
    const look = resolveLook(m);
    const blockColor = m.block_color || look.accent;
    const days = dayOrder(m.first_day);
    const today = todayKey();
    const now = new Date();
    const nowPct = ((now.getHours() * 60 + now.getMinutes()) / 1440) * 100;
    const refresh = () => this.triggerPreviewUpdate();
    const canEdit = m.allow_edit !== false && previewContext !== 'ha-preview';

    const sections = entities.map(entityId => {
      const st = hass.states[entityId];
      const on = st?.state === 'on';
      const item = ucSchedulerService.itemFor(hass, entityId, refresh);
      const next = st?.attributes?.next_event ? new Date(String(st.attributes.next_event)) : null;
      const editingThis = this._edit && this._edit.moduleId === m.id && this._edit.entityId === entityId;

      return html`<div class="uc-sch-schedule">
        <div class="uc-kit-head" style="margin-bottom:8px;">
          <button
            class="uc-sch-name uc-sch-ctl"
            @click=${(ev: Event) => {
              ev.stopPropagation();
              openMoreInfo(ev.currentTarget, entityId);
            }}
          >
            <ha-icon icon=${String(st?.attributes?.icon || 'mdi:calendar-clock')} style="color:${on ? blockColor : look.secondary};"></ha-icon>
            <span class="uc-kit-title">${friendlyName(hass, entityId)}</span>
          </button>
          <span class="uc-kit-grow"></span>
          <span class="uc-kit-chip ${on ? 'active' : ''}" style="--uc-kit-accent:${blockColor};">
            ${on ? localize('editor.scheduler.on', lang, 'On') : localize('editor.scheduler.off', lang, 'Off')}
          </span>
        </div>
        ${m.show_next_change !== false && next && Number.isFinite(next.getTime())
          ? html`<div class="uc-kit-sub" style="margin:-4px 0 8px;">
              ${(on ? localize('editor.scheduler.turns_off', lang, 'Turns off {time}') : localize('editor.scheduler.turns_on', lang, 'Turns on {time}')).replace(
                '{time}',
                this._nextLabel(next, hass, lang)
              )}
            </div>`
          : nothing}
        ${item === undefined
          ? html`<div class="uc-kit-muted"><ha-icon class="uc-kit-spin" icon="mdi:loading" style="--mdc-icon-size:16px;"></ha-icon></div>`
          : item === null
            ? html`<div class="uc-kit-muted">
                ${ucSchedulerService.error
                  ? localize('editor.scheduler.read_only_admin', lang, 'The weekly times are visible to Home Assistant admins only.')
                  : localize('editor.scheduler.read_only_yaml', lang, 'This schedule is set up in YAML, so its times cannot be shown here.')}
              </div>`
            : html`<div class="uc-sch-week">
                ${days.map(day => {
                  const blocks = item[day] || [];
                  const isEditing = editingThis && this._edit?.day === day;
                  return html`<button
                    class="uc-sch-day uc-sch-ctl ${day === today ? 'today' : ''} ${isEditing ? 'editing' : ''}"
                    ?disabled=${!canEdit}
                    aria-label=${this._dayLabel(day, lang)}
                    @click=${(ev: Event) => {
                      ev.stopPropagation();
                      if (!canEdit) return;
                      haptic(ev.currentTarget, 'selection');
                      this._startEdit(m.id, entityId, day, item);
                    }}
                  >
                    <span class="uc-sch-label">${this._dayLabel(day, lang)}</span>
                    <span class="uc-sch-track">
                      ${blocks.map(b => {
                        const from = timeToMinutes(b.from);
                        let to = timeToMinutes(b.to);
                        if (to === 0) to = 1440;
                        return html`<span
                          class="uc-sch-block"
                          style="left:${(from / 1440) * 100}%;width:${Math.max(0.6, ((to - from) / 1440) * 100)}%;background:${blockColor};"
                          title="${minutesToTime(from, false)}–${minutesToTime(to, false)}"
                        ></span>`;
                      })}
                      ${m.show_now_line !== false && day === today
                        ? html`<span class="uc-sch-now" style="left:${nowPct}%;"></span>`
                        : nothing}
                    </span>
                  </button>`;
                })}
                <div class="uc-sch-hours"><span></span><span>0</span><span>6</span><span>12</span><span>18</span><span>24</span></div>
              </div>
              ${editingThis ? this._renderEditor(hass, item, lang) : nothing}`}
      </div>`;
    });

    return this.renderKitPane(
      module,
      hass,
      config,
      html`${m.show_title && m.title ? html`<div class="uc-kit-title" style="margin-bottom:10px;">${m.title}</div>` : nothing}
        <div style="--uc-kit-accent:${blockColor};">${sections}</div>`,
      { className: 'uc-scheduler' }
    );
  }

  private _nextLabel(next: Date, hass: HomeAssistant, lang: string): string {
    const now = new Date();
    const sameDay = next.toDateString() === now.toDateString();
    const time = formatClock(next, hass);
    if (sameDay) return localize('editor.scheduler.at_time', lang, 'at {time}').replace('{time}', time);
    let day: string;
    try {
      day = next.toLocaleDateString(lang, { weekday: 'long' });
    } catch {
      day = next.toDateString();
    }
    return `${day} ${time}`;
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-sch-schedule + .uc-sch-schedule { margin-top:18px; padding-top:14px; border-top:1px solid var(--divider-color); }
      .uc-sch-name { display:flex; align-items:center; gap:8px; border:none; background:none; padding:0; cursor:pointer; color:inherit; font:inherit; min-width:0; min-height:36px; }
      .uc-sch-week { display:flex; flex-direction:column; gap:4px; }
      .uc-sch-day { display:grid; grid-template-columns: 38px 1fr; align-items:center; gap:8px; border:none; background:none; padding:3px 0; cursor:pointer; color:inherit; font:inherit; min-height:30px; border-radius:6px; }
      .uc-sch-day[disabled] { cursor:default; }
      .uc-sch-day:not([disabled]):hover .uc-sch-track { outline:1px solid var(--uc-kit-accent); }
      .uc-sch-day.editing .uc-sch-track { outline:2px solid var(--uc-kit-accent); }
      .uc-sch-label { font-size:12px; font-weight:600; color: var(--uc-kit-secondary); text-align:left; text-transform:capitalize; }
      .uc-sch-day.today .uc-sch-label { color: color-mix(in srgb, var(--uc-kit-accent) 60%, var(--primary-text-color)); font-weight:800; }
      .uc-sch-track { position:relative; height:18px; border-radius:5px; background: rgba(127,127,127,.14); overflow:hidden;
        background-image: linear-gradient(to right, transparent calc(25% - 1px), rgba(127,127,127,.25) 25%, transparent calc(25% + 1px), transparent calc(50% - 1px), rgba(127,127,127,.25) 50%, transparent calc(50% + 1px), transparent calc(75% - 1px), rgba(127,127,127,.25) 75%, transparent calc(75% + 1px)); }
      .uc-sch-block { position:absolute; top:2px; bottom:2px; border-radius:4px; opacity:.9; }
      .uc-sch-now { position:absolute; top:0; bottom:0; width:2px; margin-left:-1px; background: var(--error-color, #F44336); box-shadow: 0 0 4px var(--error-color, #F44336); }
      /* Hour ticks sit straight on the card (wood grain, photos): a step toward the main text colour keeps them readable. */
      .uc-sch-hours { display:grid; grid-template-columns: 38px 1fr 1fr 1fr 1fr 0; gap:0 8px; font-size:10px; color: color-mix(in srgb, var(--uc-kit-secondary) 45%, var(--uc-kit-text)); margin-top:2px; }
      .uc-sch-hours span:nth-child(n+3) { margin-left:-8px; }
      .uc-sch-editor { margin-top:12px; padding:12px; border-radius:10px; background: rgba(127,127,127,.08); cursor:default; }
      .uc-sch-block-row { display:flex; align-items:center; gap:8px; margin-bottom:8px; }
      .uc-sch-block-row .uc-kit-input { max-width:140px; }
      .uc-sch-error { margin-top:8px; font-size:12px; color: var(--error-color, #F44336); }
    `;
  }
}
