import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { CardModule, DailyBriefingModule, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { hasProAccess, renderProLockUI } from '../utils/uc-pro-access';
import { UcKitModule } from './shared/uc-kit-module';
import { CalendarService } from '../services/calendar-service';
import {
  type BriefingResult,
  askAi,
  buildBriefingPrompt,
  currentSlot,
  gatherFacts,
  greetingKey,
  localBriefing,
  parseBriefing,
  pickAiEntity,
} from '../services/uc-daily-briefing-service';
import { safeGetItem, safeSetItem } from '../utils/safe-storage';
import { formatClock, friendlyName, haptic, resolveLook } from '../utils/uc-module-kit';

const calendarService = new CalendarService(15 * 60 * 1000);
const STORAGE_PREFIX = 'uc-daily-briefing-v1:';

export class UltraDailyBriefingModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'daily_briefing',
    title: 'Daily Briefing',
    description: 'Your AI writes a short morning or evening summary of your home: plans, weather and anything that needs attention',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:newspaper-variant-outline',
    category: 'content',
    tags: ['pro', 'premium', 'ai', 'briefing', 'summary', 'assistant', 'morning', 'llm', 'ai task'],
  };

  private _results = new Map<string, BriefingResult>();
  private _busy = new Set<string>();
  private _errors = new Map<string, string>();

  createDefault(id?: string, _hass?: HomeAssistant): DailyBriefingModule {
    return {
      id: id || this.generateId('daily_briefing'),
      type: 'daily_briefing',
      title: '',
      show_title: false,
      ai_entity: '',
      entities: [],
      weather_entity: '',
      calendar_entities: [],
      refresh_times: ['06:00', '17:00'],
      tone: 'friendly',
      length: 'short',
      extra_instructions: '',
      show_refresh: true,
      show_greeting: true,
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
    const m = module as DailyBriefingModule;
    const lang = hass?.locale?.language || 'en';
    if (!hasProAccess(hass)) {
      return renderProLockUI(
        lang,
        localize(
          'editor.daily_briefing.pro_description',
          lang,
          'Daily Briefing is a Pro feature: your own AI writes a short summary of your day and your home every morning and evening.'
        )
      );
    }
    const set = (updates: Partial<DailyBriefingModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const ai = pickAiEntity(hass, m.ai_entity);
    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSettingsSection(
          localize('editor.daily_briefing.ai_section', lang, 'AI'),
          ai
            ? localize('editor.daily_briefing.ai_found', lang, 'Using {name}. Pick another AI Task or conversation agent if you like.').replace(
                '{name}',
                friendlyName(hass, ai)
              )
            : localize(
                'editor.daily_briefing.ai_missing',
                lang,
                'No AI found. Add an AI Task (OpenAI, Google, Anthropic, Ollama...) in Home Assistant for written briefings. Until then a plain summary is shown.'
              ),
          [
            {
              title: localize('editor.daily_briefing.ai_entity', lang, 'AI Task or agent'),
              description: '',
              hass,
              data: { ai_entity: m.ai_entity || '' },
              schema: [{ name: 'ai_entity', selector: { entity: { domain: ['ai_task', 'conversation'] } } }],
              onChange: (e: CustomEvent) => set({ ai_entity: e.detail.value?.ai_entity ?? '' }),
            },
            {
              title: localize('editor.daily_briefing.tone', lang, 'Tone'),
              description: '',
              hass,
              data: { tone: m.tone || 'friendly' },
              schema: [
                this.selectField('tone', [
                  { value: 'friendly', label: localize('editor.daily_briefing.tone_friendly', lang, 'Friendly') },
                  { value: 'concise', label: localize('editor.daily_briefing.tone_concise', lang, 'Concise') },
                  { value: 'playful', label: localize('editor.daily_briefing.tone_playful', lang, 'Playful') },
                  { value: 'butler', label: localize('editor.daily_briefing.tone_butler', lang, 'Butler') },
                ]),
              ],
              onChange: (e: CustomEvent) => set({ tone: e.detail.value?.tone || 'friendly' }),
            },
          ],
          this.renderSegmentedField(
            localize('editor.daily_briefing.length', lang, 'Length'),
            '',
            m.length || 'short',
            [
              { value: 'short', label: localize('editor.daily_briefing.length_short', lang, 'Short') },
              { value: 'medium', label: localize('editor.daily_briefing.length_medium', lang, 'Medium') },
            ],
            (v: string) => set({ length: v as DailyBriefingModule['length'] })
          )
        )}
        ${this.renderChipListField(
          localize('editor.daily_briefing.refresh_times', lang, 'Refresh at'),
          localize(
            'editor.daily_briefing.refresh_times_desc',
            lang,
            'Times of day (24h, like 06:00) when a new briefing is written. One AI call per time.'
          ),
          hass,
          m.refresh_times || [],
          (next: string[]) => set({ refresh_times: next.filter(t => /^\d{1,2}:\d{2}$/.test(t.trim())).map(t => t.trim().padStart(5, '0')) }),
          { mode: 'free-text', placeholder: '06:00' }
        )}
        ${this.renderSettingsSection(
          localize('editor.daily_briefing.content_section', lang, 'What to include'),
          localize(
            'editor.daily_briefing.content_section_desc',
            lang,
            'Weather, people, open doors, locks, low batteries and updates are included automatically. Add calendars and anything else you care about.'
          ),
          [
            {
              title: localize('editor.daily_briefing.weather', lang, 'Weather'),
              description: '',
              hass,
              data: { weather_entity: m.weather_entity || '' },
              schema: [{ name: 'weather_entity', selector: { entity: { domain: 'weather' } } }],
              onChange: (e: CustomEvent) => set({ weather_entity: e.detail.value?.weather_entity ?? '' }),
            },
          ],
          html`
            ${this.renderChipListField(
              localize('editor.daily_briefing.calendars', lang, 'Calendars'),
              '',
              hass,
              m.calendar_entities || [],
              (next: string[]) => set({ calendar_entities: next }),
              { mode: 'entity', entityDomains: ['calendar'] }
            )}
            ${this.renderChipListField(
              localize('editor.daily_briefing.entities', lang, 'Also mention'),
              localize('editor.daily_briefing.entities_desc', lang, 'e.g. yesterday’s energy use, the pool temperature.'),
              hass,
              m.entities || [],
              (next: string[]) => set({ entities: next }),
              { mode: 'entity' }
            )}
            ${this.renderFieldSection(
              localize('editor.daily_briefing.extra', lang, 'Extra instructions'),
              localize('editor.daily_briefing.extra_desc', lang, 'Optional, e.g. "Remind me to take the bins out on Sunday evening."'),
              hass,
              { extra_instructions: m.extra_instructions || '' },
              [this.textField('extra_instructions', true)],
              (e: CustomEvent) => set({ extra_instructions: e.detail.value?.extra_instructions ?? '' })
            )}
          `
        )}
        ${this.renderSettingsSection(
          localize('editor.daily_briefing.display_section', lang, 'Display'),
          '',
          [
            ['show_greeting', localize('editor.daily_briefing.show_greeting', lang, 'Show greeting')],
            ['show_refresh', localize('editor.daily_briefing.show_refresh', lang, 'Show refresh button')],
            ['show_title', localize('editor.daily_briefing.show_title', lang, 'Show title')],
          ].map(([key, title]) => ({
            title: title as string,
            description: '',
            hass,
            data: { [key as string]: key === 'show_title' ? m.show_title === true : (m as unknown as Record<string, unknown>)[key as string] !== false },
            schema: [this.booleanField(key as string)],
            onChange: (e: CustomEvent) => set({ [key as string]: e.detail.value?.[key as string] } as Partial<DailyBriefingModule>),
          })),
          m.show_title
            ? this.renderFieldSection(
                localize('editor.daily_briefing.title', lang, 'Title'),
                '',
                hass,
                { title: m.title || '' },
                [this.textField('title')],
                (e: CustomEvent) => set({ title: e.detail.value?.title ?? '' })
              )
            : ''
        )}
        ${this.renderLookSection(m, hass, updateModule, lang)}
      </div>
    `;
  }

  private _stored(id: string): BriefingResult | null {
    const mem = this._results.get(id);
    if (mem) return mem;
    try {
      const raw = safeGetItem(`${STORAGE_PREFIX}${id}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as BriefingResult;
      if (parsed && Array.isArray(parsed.bullets)) {
        this._results.set(id, parsed);
        return parsed;
      }
    } catch {
      /* ignore bad cache */
    }
    return null;
  }

  private async _generate(m: DailyBriefingModule, hass: HomeAssistant, slot: string, lang: string): Promise<void> {
    if (this._busy.has(m.id)) return;
    this._busy.add(m.id);
    this._errors.delete(m.id);
    this.triggerPreviewUpdate();
    try {
      const start = new Date();
      const end = new Date(start);
      end.setHours(23, 59, 59, 999);
      let events: Array<{ summary: string; start: Date; allDay: boolean }> = [];
      const cals = (m.calendar_entities || []).filter(c => hass.states[c]);
      if (cals.length) {
        const list = await calendarService
          .fetchEvents(hass, cals.map(c => ({ id: c, entity: c })), new Date(start.getFullYear(), start.getMonth(), start.getDate()), end)
          .catch(() => []);
        events = list.map(e => ({ summary: e.summary, start: e.start, allDay: e.isAllDay }));
      }
      const facts = gatherFacts(hass, { entities: m.entities, weatherEntity: m.weather_entity }, events);
      const ai = pickAiEntity(hass, m.ai_entity);
      let result: BriefingResult;
      if (ai) {
        const prompt = buildBriefingPrompt(facts, {
          tone: m.tone,
          length: m.length,
          extra: m.extra_instructions,
          userName: hass.user?.name,
          language: lang,
          now: new Date(),
        });
        const text = await askAi(hass, ai, prompt);
        const parsed = parseBriefing(text);
        result = parsed.bullets.length || parsed.headline
          ? { ...parsed, source: 'ai', generatedAt: Date.now(), slot }
          : { ...localBriefing(facts), source: 'local', generatedAt: Date.now(), slot };
      } else {
        result = { ...localBriefing(facts), source: 'local', generatedAt: Date.now(), slot };
      }
      this._results.set(m.id, result);
      safeSetItem(`${STORAGE_PREFIX}${m.id}`, JSON.stringify(result));
    } catch (err) {
      this._errors.set(m.id, String((err as { message?: string })?.message || err || 'error'));
      // Keep the old briefing but mark this slot as tried so it is not retried on every render.
      const old = this._stored(m.id);
      if (old) this._results.set(m.id, { ...old, slot });
    } finally {
      this._busy.delete(m.id);
      this.triggerPreviewUpdate();
    }
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as DailyBriefingModule;
    const lang = hass?.locale?.language || 'en';
    const look = resolveLook(m);
    const slot = currentSlot(m.refresh_times);
    // Look again in five minutes so the next briefing slot is picked up without a state change.
    this.kitTick(m.id, 5 * 60 * 1000);
    const stored = this._stored(m.id);
    const busy = this._busy.has(m.id);
    if (hass?.states && previewContext !== 'ha-preview' && (!stored || stored.slot !== slot) && !busy && hasProAccess(hass)) {
      void this._generate(m, hass, slot, lang);
    }
    const now = new Date();
    const greet = greetingKey(now);
    const firstName = (hass?.user?.name || '').split(' ')[0] || '';
    const greeting =
      greet === 'morning'
        ? localize('editor.daily_briefing.good_morning', lang, 'Good morning')
        : greet === 'afternoon'
          ? localize('editor.daily_briefing.good_afternoon', lang, 'Good afternoon')
          : localize('editor.daily_briefing.good_evening', lang, 'Good evening');
    let dateLabel: string;
    try {
      dateLabel = now.toLocaleDateString(lang, { weekday: 'long', month: 'long', day: 'numeric' });
    } catch {
      dateLabel = now.toDateString();
    }

    const header = html`<div class="uc-kit-head" style="align-items:flex-start;">
      <div class="uc-kit-grow">
        ${m.show_title && m.title ? html`<div class="uc-kit-section-label" style="margin-top:0;">${m.title}</div>` : nothing}
        ${m.show_greeting !== false
          ? html`<div class="uc-brief-greeting">${greeting}${firstName ? `, ${firstName}` : ''}</div>
              <div class="uc-kit-sub">${dateLabel}</div>`
          : nothing}
      </div>
      ${m.show_refresh !== false
        ? html`<button
            class="uc-kit-btn round uc-kit-ctl"
            aria-label=${localize('editor.daily_briefing.refresh', lang, 'Write a new briefing')}
            title=${localize('editor.daily_briefing.refresh', lang, 'Write a new briefing')}
            ?disabled=${busy}
            @click=${(ev: Event) => {
              ev.stopPropagation();
              haptic(ev.currentTarget);
              void this._generate(m, hass, slot, lang);
            }}
          >
            <ha-icon icon=${busy ? 'mdi:loading' : 'mdi:refresh'} class=${busy ? 'uc-kit-spin' : ''}></ha-icon>
          </button>`
        : nothing}
    </div>`;

    const result = this._results.get(m.id) || stored;
    const body = !result
      ? html`<div class="uc-brief-skeleton">
          <span style="width:80%"></span><span style="width:95%"></span><span style="width:70%"></span>
        </div>`
      : html`
          ${result.headline ? html`<div class="uc-brief-headline">${result.headline}</div>` : nothing}
          <ul class="uc-brief-list">
            ${result.bullets.map(b => html`<li><span class="uc-brief-dot" style="background:${look.accent};"></span><span>${b}</span></li>`)}
          </ul>
          <div class="uc-brief-foot">
            <ha-icon icon=${result.source === 'ai' ? 'mdi:creation' : 'mdi:format-list-checks'}></ha-icon>
            ${(result.source === 'ai'
              ? localize('editor.daily_briefing.written_at', lang, 'Written {time}')
              : localize('editor.daily_briefing.summary_at', lang, 'Summary from {time}')
            ).replace('{time}', formatClock(new Date(result.generatedAt), hass))}
            ${this._errors.get(m.id) ? html`· <span style="color:var(--error-color,#F44336);">${localize('editor.daily_briefing.ai_failed', lang, 'AI did not answer, showing the last briefing')}</span>` : nothing}
          </div>
        `;

    return this.renderKitPane(module, hass, config, html`${header}<div class="uc-brief-body">${body}</div>`, {
      className: 'uc-daily-briefing',
    });
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-brief-greeting { font-size:20px; font-weight:700; line-height:1.2; color: var(--uc-kit-text); }
      .uc-brief-body { margin-top:12px; }
      .uc-brief-headline { font-size:15px; font-weight:600; line-height:1.4; margin-bottom:8px; }
      .uc-brief-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:7px; }
      .uc-brief-list li { display:flex; gap:10px; align-items:flex-start; font-size:14px; line-height:1.45; animation: uc-brief-in .35s ease-out both; }
      .uc-brief-list li:nth-child(2) { animation-delay:.06s; } .uc-brief-list li:nth-child(3) { animation-delay:.12s; }
      .uc-brief-list li:nth-child(4) { animation-delay:.18s; } .uc-brief-list li:nth-child(5) { animation-delay:.24s; }
      @keyframes uc-brief-in { from { opacity:0; transform: translateY(4px); } to { opacity:1; transform:none; } }
      .uc-brief-dot { width:6px; height:6px; border-radius:50%; margin-top:8px; flex-shrink:0; }
      .uc-brief-foot { display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-top:12px; font-size:11px; color: var(--uc-kit-secondary); }
      .uc-brief-foot ha-icon { --mdc-icon-size:13px; }
      .uc-brief-skeleton { display:flex; flex-direction:column; gap:9px; }
      .uc-brief-skeleton span { height:12px; border-radius:6px; background: linear-gradient(90deg, rgba(127,127,127,.12), rgba(127,127,127,.25), rgba(127,127,127,.12)); background-size:200% 100%; animation: uc-brief-shimmer 1.4s linear infinite; }
      @keyframes uc-brief-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
    `;
  }
}
