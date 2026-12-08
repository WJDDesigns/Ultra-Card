import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { CardModule, RightNowModule, RightNowRule, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { hasProAccess, renderProLockUI } from '../utils/uc-pro-access';
import { UcKitModule } from './shared/uc-kit-module';
import { RIGHT_NOW_WATCHES, type RightNowItem, collectRightNow, countdown } from '../services/uc-right-now-service';
import { friendlyName, haptic, kitId, openMoreInfo, resolveLook, tint } from '../utils/uc-module-kit';

const WATCH_LABELS: Record<string, string> = {
  safety: 'Leaks, smoke and gas',
  alarm: 'Alarm',
  doorbell: 'Doorbell',
  rain_windows: 'Rain with windows open',
  garage: 'Garage door open',
  unlocked: 'Unlocked doors',
  open_doors: 'Doors and windows left open',
  appliances: 'Appliances finishing',
  timers: 'Timers',
  away_lights: 'Lights on while away',
  low_battery: 'Low batteries',
  media: 'Now playing',
  updates: 'Updates',
};

const ACTION_LABELS: Record<string, string> = {
  close: 'Close',
  lock: 'Lock',
  cancel: 'Cancel',
  turn_off: 'Turn off',
  pause: 'Pause',
};

function fill(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? vars[k] ?? '' : all));
}

export class UltraRightNowModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'right_now',
    title: 'Right Now',
    description: 'A card that rearranges itself: it shows only what matters in your home at this moment, most urgent first',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:lightning-bolt-circle',
    category: 'interactive',
    tags: ['pro', 'premium', 'right now', 'smart', 'contextual', 'alerts', 'priority', 'dynamic', 'home status'],
  };

  private _busy = new Set<string>();

  createDefault(id?: string, _hass?: HomeAssistant): RightNowModule {
    return {
      id: id || this.generateId('right_now'),
      type: 'right_now',
      title: '',
      show_title: true,
      max_items: 5,
      watch: [...RIGHT_NOW_WATCHES],
      rules: [],
      exclude_entities: [],
      layout: 'cards',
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
    const m = module as RightNowModule;
    const lang = hass?.locale?.language || 'en';
    if (!hasProAccess(hass)) {
      return renderProLockUI(
        lang,
        localize(
          'editor.right_now.pro_description',
          lang,
          'Right Now is a Pro feature: one card that shows only what needs you at this moment and reorders itself as the home changes.'
        )
      );
    }
    const set = (updates: Partial<RightNowModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const watch = m.watch && m.watch.length ? m.watch : [...RIGHT_NOW_WATCHES];
    const rules = m.rules || [];
    const setRule = (i: number, patch: Partial<RightNowRule>) =>
      set({ rules: rules.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) });
    const watchOptions = RIGHT_NOW_WATCHES.map(w => ({
      value: w,
      label: localize(`editor.right_now.watch_${w}`, lang, WATCH_LABELS[w] || w),
    }));

    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderChipListField(
          localize('editor.right_now.watch', lang, 'Watch for'),
          localize(
            'editor.right_now.watch_desc',
            lang,
            'Right Now finds these in your home on its own. Remove anything you do not care about.'
          ),
          hass,
          watch,
          (next: string[]) => set({ watch: next }),
          {
            mode: 'select',
            selectOptions: watchOptions.filter(o => !watch.includes(o.value)),
            selectAddLabel: localize('editor.right_now.add_watch', lang, 'Add'),
          }
        )}
        ${this.renderChipListField(
          localize('editor.right_now.exclude', lang, 'Ignore'),
          localize('editor.right_now.exclude_desc', lang, 'Entities that should never show up here.'),
          hass,
          m.exclude_entities || [],
          (next: string[]) => set({ exclude_entities: next }),
          { mode: 'entity', variant: 'exclude' }
        )}
        ${this.renderSettingsSection(
          localize('editor.right_now.rules_section', lang, 'Your own rules'),
          localize(
            'editor.right_now.rules_section_desc',
            lang,
            'Show something when an entity matches. Write the state as on, off, >30, <=5 or !=home. Use {name} and {state} in the message.'
          ),
          [],
          html`
            ${rules.map(
              (rule, i) => html`${this.renderConditionalFieldsGroup(
                rule.message || (rule.entity ? friendlyName(hass, rule.entity) : localize('editor.right_now.new_rule', lang, 'New rule')),
                html`
                  ${this.renderFieldSection(
                    localize('editor.right_now.rule_entity', lang, 'Entity'),
                    '',
                    hass,
                    { entity: rule.entity || '' },
                    [{ name: 'entity', selector: { entity: {} } }],
                    (e: CustomEvent) => setRule(i, { entity: e.detail.value?.entity ?? '' })
                  )}
                  ${this.renderFieldSection(
                    localize('editor.right_now.rule_state', lang, 'When state is'),
                    '',
                    hass,
                    { state: rule.state || '' },
                    [this.textField('state')],
                    (e: CustomEvent) => setRule(i, { state: e.detail.value?.state ?? '' })
                  )}
                  ${this.renderFieldSection(
                    localize('editor.right_now.rule_message', lang, 'Message'),
                    '',
                    hass,
                    { message: rule.message || '' },
                    [this.textField('message')],
                    (e: CustomEvent) => setRule(i, { message: e.detail.value?.message ?? '' })
                  )}
                  ${this.renderIconField(
                    localize('editor.right_now.rule_icon', lang, 'Icon'),
                    '',
                    hass,
                    rule.icon || '',
                    (v: string) => setRule(i, { icon: v })
                  )}
                  ${this.renderSliderField(
                    localize('editor.right_now.rule_priority', lang, 'Importance'),
                    localize('editor.right_now.rule_priority_desc', lang, '100 or more marks it urgent.'),
                    rule.priority ?? 60,
                    60,
                    0,
                    150,
                    5,
                    (v: number) => setRule(i, { priority: v }),
                    ''
                  )}
                  <button class="uc-kit-btn" @click=${() => set({ rules: rules.filter((_, idx) => idx !== i) })}>
                    <ha-icon icon="mdi:delete-outline"></ha-icon>${localize('editor.uc_kit.remove', lang, 'Remove')}
                  </button>
                `
              )}`
            )}
            <button
              class="uc-kit-btn"
              style="margin-top:8px;"
              @click=${() => set({ rules: [...rules, { id: kitId('rule'), entity: '', state: 'on', priority: 60 }] })}
            >
              <ha-icon icon="mdi:plus"></ha-icon>${localize('editor.right_now.add_rule', lang, 'Add rule')}
            </button>
          `
        )}
        ${this.renderSegmentedField(
          localize('editor.right_now.layout', lang, 'Layout'),
          '',
          m.layout || 'cards',
          [
            { value: 'cards', label: localize('editor.right_now.layout_cards', lang, 'Cards') },
            { value: 'list', label: localize('editor.right_now.layout_list', lang, 'List') },
          ],
          (v: string) => set({ layout: v as RightNowModule['layout'] })
        )}
        ${this.renderSliderField(
          localize('editor.right_now.max_items', lang, 'Most items shown'),
          '',
          m.max_items ?? 5,
          5,
          1,
          12,
          1,
          (v: number) => set({ max_items: v }),
          ''
        )}
        ${this.renderSettingsSection(
          localize('editor.right_now.display_section', lang, 'Display'),
          '',
          [
            {
              title: localize('editor.right_now.show_title', lang, 'Show title'),
              description: '',
              hass,
              data: { show_title: m.show_title !== false },
              schema: [this.booleanField('show_title')],
              onChange: (e: CustomEvent) => set({ show_title: e.detail.value?.show_title }),
            },
            {
              title: localize('editor.right_now.title', lang, 'Title'),
              description: '',
              hass,
              data: { title: m.title || '' },
              schema: [this.textField('title')],
              onChange: (e: CustomEvent) => set({ title: e.detail.value?.title ?? '' }),
            },
            {
              title: localize('editor.right_now.show_all_clear', lang, 'Show "all good"'),
              description: localize('editor.right_now.show_all_clear_desc', lang, 'Off hides the module when nothing needs you.'),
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
          html`${this.kitColor(m, 'urgent_color', localize('editor.right_now.urgent_color', lang, 'Urgent'), '', '#F44336', hass, updateModule)}`
        )}
      </div>
    `;
  }

  private _text(item: RightNowItem, lang: string): string {
    const vars = { ...item.vars };
    if (item.endsAt) vars.left = countdown(item.endsAt - Date.now());
    // Custom rules carry the user's own message: never replace it with a translation.
    const tpl = item.key === 'custom' ? item.fallback : localize(`editor.right_now.${item.key}`, lang, item.fallback);
    return fill(tpl, vars);
  }

  private async _run(ev: Event, hass: HomeAssistant, item: RightNowItem): Promise<void> {
    ev.stopPropagation();
    const a = item.action;
    if (!a || this._busy.has(item.id)) return;
    haptic(ev.currentTarget as HTMLElement, 'light');
    this._busy.add(item.id);
    this.triggerPreviewUpdate(true, true);
    try {
      await hass.callService(a.domain, a.service, a.data);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[Ultra Card] Right Now action failed', err);
    } finally {
      this._busy.delete(item.id);
      this.triggerPreviewUpdate(true, true);
    }
  }

  private _greeting(lang: string): string {
    const h = new Date().getHours();
    if (h < 5 || h >= 22) return localize('editor.right_now.quiet_night', lang, 'All quiet. Good night.');
    if (h < 12) return localize('editor.right_now.clear_morning', lang, 'All good this morning.');
    if (h < 18) return localize('editor.right_now.clear_afternoon', lang, 'All good this afternoon.');
    return localize('editor.right_now.clear_evening', lang, 'All good this evening.');
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    _previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as RightNowModule;
    const lang = hass?.locale?.language || 'en';
    const look = resolveLook(m);
    const urgentColor = m.urgent_color || '#F44336';
    const all = hass?.states
      ? collectRightNow(hass, { watch: m.watch, rules: m.rules, exclude: m.exclude_entities })
      : [];
    const items = all.slice(0, Math.max(1, m.max_items ?? 5));
    if (items.some(i => i.endsAt)) this.kitTick(`${m.id}:countdown`, 1000);

    if (!items.length && m.show_all_clear === false) return html``;

    const title =
      m.show_title !== false
        ? html`<div class="uc-kit-head" style="margin-bottom:10px;">
            <ha-icon icon="mdi:lightning-bolt-circle" style="color:${look.accent};"></ha-icon>
            <div class="uc-kit-title">${m.title || localize('editor.right_now.default_title', lang, 'Right Now')}</div>
            <div class="uc-kit-grow"></div>
            ${all.length > items.length
              ? html`<span class="uc-kit-sub">${localize('editor.right_now.more', lang, '+{n} more').replace('{n}', String(all.length - items.length))}</span>`
              : nothing}
          </div>`
        : nothing;

    if (!items.length) {
      return this.renderKitPane(
        module,
        hass,
        config,
        html`${title}<div class="uc-rn-clear">
          <ha-icon icon="mdi:check-circle-outline" style="color:#4CAF50;"></ha-icon>
          <div class="uc-kit-title" style="font-size:14px;">${this._greeting(lang)}</div>
        </div>`,
        { className: 'uc-right-now' }
      );
    }

    const list = m.layout === 'list';
    const body = html`<div class=${list ? 'uc-rn-list' : 'uc-rn-cards'}>
      ${items.map((item, idx) => {
        const color = item.urgent ? urgentColor : look.accent;
        const hero = !list && idx === 0 && item.urgent;
        const busy = this._busy.has(item.id);
        return html`<div
          class="uc-rn-item ${hero ? 'hero' : ''} ${item.urgent ? 'urgent' : ''}"
          style="--uc-rn:${color};background:${tint(color, item.urgent ? 14 : 8)};"
        >
          <button
            class="uc-rn-main uc-kit-ctl"
            ?disabled=${!item.entity}
            @click=${(ev: Event) => {
              ev.stopPropagation();
              if (item.entity) openMoreInfo(ev.currentTarget, item.entity);
            }}
          >
            <span class="uc-rn-icon"><ha-icon icon=${item.icon}></ha-icon></span>
            <span class="uc-rn-text">${this._text(item, lang)}</span>
          </button>
          ${item.action
            ? html`<button class="uc-kit-btn uc-kit-ctl uc-rn-act" ?disabled=${busy} @click=${(ev: Event) => this._run(ev, hass, item)}>
                <ha-icon class=${busy ? 'uc-kit-spin' : ''} icon=${busy ? 'mdi:loading' : item.action.icon}></ha-icon>
                ${localize(`editor.right_now.action_${item.action.label}`, lang, ACTION_LABELS[item.action.label] || item.action.label)}
              </button>`
            : nothing}
        </div>`;
      })}
    </div>`;

    return this.renderKitPane(module, hass, config, html`${title}${body}`, { className: 'uc-right-now' });
  }

  override getRuntimeEntityIds(module: CardModule): string[] {
    const m = module as RightNowModule;
    return (m.rules || []).map(r => r.entity).filter(Boolean);
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-rn-cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(180px, 1fr)); gap:8px; }
      .uc-rn-list { display:flex; flex-direction:column; gap:6px; }
      .uc-rn-item { display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:12px; border-left:3px solid var(--uc-rn); min-height:44px; box-sizing:border-box; }
      .uc-rn-cards .uc-rn-item { flex-direction:column; align-items:stretch; }
      .uc-rn-cards .uc-rn-item.hero { grid-column:1 / -1; flex-direction:row; align-items:center; padding:12px 14px; }
      .uc-rn-item.urgent .uc-rn-icon { animation: uc-kit-pulse 1.8s ease-in-out infinite; }
      .uc-rn-main { display:flex; align-items:center; gap:10px; flex:1; min-width:0; background:none; border:none; padding:0; color:inherit; font:inherit; text-align:left; cursor:pointer; }
      .uc-rn-main:disabled { cursor:default; }
      .uc-rn-icon { display:flex; align-items:center; justify-content:center; width:34px; height:34px; border-radius:50%; flex-shrink:0; background:var(--uc-rn); color:#fff; }
      .uc-rn-icon ha-icon { --mdc-icon-size:20px; }
      .uc-rn-item.hero .uc-rn-icon { width:42px; height:42px; }
      .uc-rn-item.hero .uc-rn-icon ha-icon { --mdc-icon-size:24px; }
      .uc-rn-text { font-size:13px; font-weight:500; line-height:1.35; }
      .uc-rn-item.hero .uc-rn-text { font-size:15px; font-weight:600; }
      .uc-rn-act { flex-shrink:0; }
      .uc-rn-cards .uc-rn-item:not(.hero) .uc-rn-act { align-self:flex-start; }
      .uc-rn-clear { display:flex; align-items:center; gap:12px; padding:6px 2px; }
      .uc-rn-clear ha-icon { --mdc-icon-size:30px; }
    `;
  }
}
