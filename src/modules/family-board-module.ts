import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { CardModule, FamilyBoardModule, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { hasProAccess, renderProLockUI } from '../utils/uc-pro-access';
import { UcKitModule } from './shared/uc-kit-module';
import {
  type Board,
  type BoardChore,
  type ChoreRepeat,
  NOTE_COLORS,
  boardPeople,
  dateKey,
  initials,
  isChoreDone,
  lastDone,
  leaderboard,
  ucFamilyBoardService,
  weekDays,
  weekStart,
} from '../services/uc-family-board-service';
import { friendlyName, haptic, relativeTime, resolveLook, tint } from '../utils/uc-module-kit';

type Section = 'notes' | 'chores' | 'meals';
const ALL_SECTIONS: Section[] = ['notes', 'chores', 'meals'];
const SECTION_ICONS: Record<Section, string> = {
  notes: 'mdi:note-multiple-outline',
  chores: 'mdi:broom',
  meals: 'mdi:silverware-fork-knife',
};

interface UiState {
  tab?: Section | undefined;
  noteDraft: string;
  noteColor: string;
  noteBy: string;
  choreDraft: string;
  chorePoints: number;
  choreRepeat: ChoreRepeat;
  choreAssignee: string;
  adding: boolean;
  pickFor: string | null;
  mealEdit: string | null;
  mealDraft: string;
  busy: boolean;
}

interface DataState {
  board: Board | null;
  loading: boolean;
  error: boolean;
}

export class UltraFamilyBoardModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'family_board',
    title: 'Family Board',
    description: 'The fridge door for your dashboard: notes, chores with points and a weekly leaderboard, and the meal plan',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:account-group',
    category: 'interactive',
    tags: ['pro', 'premium', 'family', 'chores', 'notes', 'meals', 'meal plan', 'kids', 'points', 'leaderboard', 'wall tablet'],
  };

  private _ui = new Map<string, UiState>();
  private _data = new Map<string, DataState>();

  createDefault(id?: string, hass?: HomeAssistant): FamilyBoardModule {
    const todo = Object.keys(hass?.states || {}).find(e => e.startsWith('todo.') && /family|board|house/.test(e)) || '';
    return {
      id: id || this.generateId('family_board'),
      type: 'family_board',
      title: '',
      show_title: true,
      todo_entity: todo,
      people: [],
      sections: [...ALL_SECTIONS],
      default_section: 'notes',
      default_points: 5,
      week_starts: 'monday',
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
    const m = module as FamilyBoardModule;
    const lang = hass?.locale?.language || 'en';
    if (!hasProAccess(hass)) {
      return renderProLockUI(
        lang,
        localize(
          'editor.family_board.pro_description',
          lang,
          'Family Board is a Pro feature: shared notes, chores with points and a weekly meal plan, synced through a Home Assistant to-do list.'
        )
      );
    }
    const set = (updates: Partial<FamilyBoardModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    const sections = (m.sections && m.sections.length ? m.sections : ALL_SECTIONS) as Section[];
    const label = (s: Section) => localize(`editor.family_board.tab_${s}`, lang, s.charAt(0).toUpperCase() + s.slice(1));

    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderFieldSection(
          localize('editor.family_board.todo_entity', lang, 'To-do list'),
          localize(
            'editor.family_board.todo_entity_desc',
            lang,
            'The board is saved in this list. Create one in Settings > Devices & services > Add integration > Local To-do, for example "Family board".'
          ),
          hass,
          { todo_entity: m.todo_entity || '' },
          [{ name: 'todo_entity', selector: { entity: { domain: 'todo' } } }],
          (e: CustomEvent) => set({ todo_entity: e.detail.value?.todo_entity ?? '' })
        )}
        ${this.renderChipListField(
          localize('editor.family_board.people', lang, 'People'),
          localize('editor.family_board.people_desc', lang, 'Leave empty to include everyone in Home Assistant.'),
          hass,
          m.people || [],
          (next: string[]) => set({ people: next }),
          { mode: 'entity', entityDomains: ['person'] }
        )}
        ${this.renderChipListField(
          localize('editor.family_board.sections', lang, 'Tabs'),
          '',
          hass,
          sections,
          (next: string[]) => set({ sections: next as Section[] }),
          {
            mode: 'select',
            selectOptions: ALL_SECTIONS.filter(s => !sections.includes(s)).map(s => ({ value: s, label: label(s) })),
            selectAddLabel: localize('editor.right_now.add_watch', lang, 'Add'),
          }
        )}
        ${this.renderSegmentedField(
          localize('editor.family_board.default_section', lang, 'Opens on'),
          '',
          m.default_section && sections.includes(m.default_section) ? m.default_section : sections[0] || 'notes',
          sections.map(s => ({ value: s, label: label(s) })),
          (v: string) => set({ default_section: v as Section })
        )}
        ${this.renderSettingsSection(
          localize('editor.family_board.chores_section', lang, 'Chores'),
          '',
          [],
          html`
            ${this.renderSliderField(
              localize('editor.family_board.default_points', lang, 'Points for a new chore'),
              '',
              m.default_points ?? 5,
              5,
              0,
              50,
              1,
              (v: number) => set({ default_points: v }),
              ''
            )}
            ${this.renderSegmentedField(
              localize('editor.family_board.week_starts', lang, 'Week starts on'),
              localize('editor.family_board.week_starts_desc', lang, 'The leaderboard and meal plan reset at the start of each week.'),
              m.week_starts || 'monday',
              [
                { value: 'monday', label: localize('editor.family_board.monday', lang, 'Monday') },
                { value: 'sunday', label: localize('editor.family_board.sunday', lang, 'Sunday') },
              ],
              (v: string) => set({ week_starts: v as FamilyBoardModule['week_starts'] })
            )}
          `
        )}
        ${this.renderSettingsSection(
          localize('editor.family_board.display_section', lang, 'Display'),
          '',
          [
            {
              title: localize('editor.family_board.show_title', lang, 'Show title'),
              description: '',
              hass,
              data: { show_title: m.show_title !== false },
              schema: [this.booleanField('show_title')],
              onChange: (e: CustomEvent) => set({ show_title: e.detail.value?.show_title }),
            },
            {
              title: localize('editor.family_board.title', lang, 'Title'),
              description: '',
              hass,
              data: { title: m.title || '' },
              schema: [this.textField('title')],
              onChange: (e: CustomEvent) => set({ title: e.detail.value?.title ?? '' }),
            },
          ]
        )}
        ${this.renderLookSection(m, hass, updateModule, lang)}
      </div>
    `;
  }

  private _state(m: FamilyBoardModule): UiState {
    let s = this._ui.get(m.id);
    if (!s) {
      s = {
        noteDraft: '',
        noteColor: NOTE_COLORS[0] || '#FFF59D',
        noteBy: '',
        choreDraft: '',
        chorePoints: m.default_points ?? 5,
        choreRepeat: 'weekly',
        choreAssignee: '',
        adding: false,
        pickFor: null,
        mealEdit: null,
        mealDraft: '',
        busy: false,
      };
      this._ui.set(m.id, s);
    }
    return s;
  }

  private _load(hass: HomeAssistant, todo: string, force = false): DataState {
    let d = this._data.get(todo);
    if (!d) {
      d = { board: null, loading: false, error: false };
      this._data.set(todo, d);
    }
    if ((force || !d.board) && !d.loading) {
      d.loading = true;
      const state = d;
      ucFamilyBoardService
        .load(hass, todo, () => {
          // The list changed elsewhere (another tablet, the HA to-do panel).
          this._load(hass, todo, true);
        })
        .then(board => {
          state.board = board;
          state.error = false;
        })
        .catch(() => {
          state.error = true;
        })
        .finally(() => {
          state.loading = false;
          this.triggerPreviewUpdate(true, true);
        });
    }
    return d;
  }

  private async _do(hass: HomeAssistant, todo: string, ui: UiState, fn: () => Promise<void>): Promise<void> {
    ui.busy = true;
    this.triggerPreviewUpdate(true, true);
    try {
      await fn();
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[Ultra Card] Family Board update failed', err);
    } finally {
      ui.busy = false;
      this._load(hass, todo, true);
    }
  }

  private _avatar(hass: HomeAssistant, person: string, size = 32, color = 'var(--uc-kit-accent)'): TemplateResult {
    const pic = hass?.states?.[person]?.attributes?.entity_picture as string | undefined;
    const name = friendlyName(hass, person);
    return pic
      ? html`<img class="uc-fb-avatar" style="width:${size}px;height:${size}px;" src=${pic} alt=${name} title=${name} />`
      : html`<span
          class="uc-fb-avatar"
          style="width:${size}px;height:${size}px;background:${color};font-size:${Math.round(size * 0.4)}px;"
          title=${name}
          >${initials(name)}</span
        >`;
  }

  private _input(
    value: string,
    placeholder: string,
    onInput: (v: string) => void,
    onEnter: () => void
  ): TemplateResult {
    return html`<input
      class="uc-kit-input uc-kit-ctl"
      .value=${value}
      placeholder=${placeholder}
      @click=${(e: Event) => e.stopPropagation()}
      @keydown=${(e: KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === 'Enter') onEnter();
      }}
      @input=${(e: Event) => onInput((e.target as HTMLInputElement).value)}
    />`;
  }

  private _renderNotes(m: FamilyBoardModule, hass: HomeAssistant, board: Board, ui: UiState, people: string[], lang: string): TemplateResult {
    const todo = m.todo_entity;
    const colors = m.note_colors && m.note_colors.length ? m.note_colors : NOTE_COLORS;
    const add = () => {
      const text = ui.noteDraft.trim();
      if (!text) return;
      ui.noteDraft = '';
      void this._do(hass, todo, ui, () => ucFamilyBoardService.addNote(hass, todo, text, ui.noteColor, ui.noteBy || undefined));
    };
    return html`
      <div class="uc-fb-compose">
        ${this._input(ui.noteDraft, localize('editor.family_board.note_placeholder', lang, 'Write a note...'), v => (ui.noteDraft = v), add)}
        <button class="uc-kit-btn primary round uc-kit-ctl" ?disabled=${ui.busy} @click=${(e: Event) => (e.stopPropagation(), add())}>
          <ha-icon icon="mdi:plus"></ha-icon>
        </button>
      </div>
      <div class="uc-kit-row uc-fb-pickers">
        ${colors.map(
          c => html`<button
            class="uc-fb-swatch uc-kit-ctl ${ui.noteColor === c ? 'active' : ''}"
            style="background:${c};"
            aria-label=${c}
            @click=${(e: Event) => {
              e.stopPropagation();
              ui.noteColor = c;
              this.triggerPreviewUpdate(true, true);
            }}
          ></button>`
        )}
        <span class="uc-kit-grow"></span>
        ${people.map(
          p => html`<button
            class="uc-fb-person uc-kit-ctl ${ui.noteBy === p ? 'active' : ''}"
            @click=${(e: Event) => {
              e.stopPropagation();
              ui.noteBy = ui.noteBy === p ? '' : p;
              this.triggerPreviewUpdate(true, true);
            }}
          >
            ${this._avatar(hass, p, 24)}
          </button>`
        )}
      </div>
      ${board.notes.length
        ? html`<div class="uc-fb-notes">
            ${board.notes.map(
              n => html`<div class="uc-fb-note" style="background:${n.color || colors[0]};">
                <div class="uc-fb-note-text">${n.text}</div>
                <div class="uc-fb-note-foot">
                  ${n.by ? this._avatar(hass, n.by, 20) : nothing}
                  <span>${relativeTime(Date.parse(n.at), lang)}</span>
                  <span class="uc-kit-grow"></span>
                  <button
                    class="uc-fb-icon-btn uc-kit-ctl ${n.pinned ? 'on' : ''}"
                    title=${localize('editor.family_board.pin', lang, 'Pin')}
                    @click=${(e: Event) => {
                      e.stopPropagation();
                      void this._do(hass, todo, ui, () => ucFamilyBoardService.togglePin(hass, todo, n));
                    }}
                  >
                    <ha-icon icon=${n.pinned ? 'mdi:pin' : 'mdi:pin-outline'}></ha-icon>
                  </button>
                  <button
                    class="uc-fb-icon-btn uc-kit-ctl"
                    title=${localize('editor.uc_kit.remove', lang, 'Remove')}
                    @click=${(e: Event) => {
                      e.stopPropagation();
                      void this._do(hass, todo, ui, () => ucFamilyBoardService.remove(hass, todo, n.uid));
                    }}
                  >
                    <ha-icon icon="mdi:close"></ha-icon>
                  </button>
                </div>
              </div>`
            )}
          </div>`
        : html`<div class="uc-kit-empty">
            <ha-icon icon="mdi:note-outline"></ha-icon>${localize('editor.family_board.no_notes', lang, 'No notes yet')}
          </div>`}
    `;
  }

  private _renderChores(m: FamilyBoardModule, hass: HomeAssistant, board: Board, ui: UiState, people: string[], lang: string): TemplateResult {
    const todo = m.todo_entity;
    const now = new Date();
    const starts = m.week_starts || 'monday';
    const look = resolveLook(m);
    const rows = leaderboard(board.chores, people, now, starts);
    const top = rows[0] && rows[0].points > 0 ? rows[0].person : null;

    const complete = (c: BoardChore, by: string) => {
      ui.pickFor = null;
      void this._do(hass, todo, ui, () => ucFamilyBoardService.completeChore(hass, todo, c, by));
    };
    const addChore = () => {
      const title = ui.choreDraft.trim();
      if (!title) return;
      ui.choreDraft = '';
      ui.adding = false;
      void this._do(hass, todo, ui, () =>
        ucFamilyBoardService.addChore(hass, todo, {
          title,
          points: ui.chorePoints,
          repeat: ui.choreRepeat,
          assignee: ui.choreAssignee || undefined,
        })
      );
    };
    const chores = [...board.chores]
      .filter(c => !(c.repeat === 'none' && isChoreDone(c, now, starts) && Date.now() - Date.parse(lastDone(c)?.at || '0') > 24 * 3600 * 1000))
      .sort((a, b) => Number(isChoreDone(a, now, starts)) - Number(isChoreDone(b, now, starts)) || b.points - a.points);

    const repeatLabel = (r: ChoreRepeat) =>
      r === 'daily'
        ? localize('editor.family_board.daily', lang, 'Daily')
        : r === 'weekly'
          ? localize('editor.family_board.weekly', lang, 'Weekly')
          : localize('editor.family_board.once', lang, 'Once');

    return html`
      ${people.length
        ? html`<div class="uc-fb-leaders">
            ${rows.map(
              r => html`<div class="uc-fb-leader ${r.person === top ? 'top' : ''}">
                <div class="uc-fb-leader-pic">
                  ${this._avatar(hass, r.person, 40)}
                  ${r.person === top ? html`<ha-icon class="uc-fb-crown" icon="mdi:crown"></ha-icon>` : nothing}
                </div>
                <div class="uc-fb-leader-pts">${r.points}</div>
                <div class="uc-kit-sub">${friendlyName(hass, r.person).split(' ')[0]}</div>
              </div>`
            )}
          </div>`
        : nothing}
      <div class="uc-fb-chores">
        ${chores.map(c => {
          const done = isChoreDone(c, now, starts);
          const last = lastDone(c);
          return html`<div class="uc-fb-chore ${done ? 'done' : ''}">
            <button
              class="uc-fb-check uc-kit-ctl"
              ?disabled=${ui.busy}
              aria-label=${c.title}
              @click=${(e: Event) => {
                e.stopPropagation();
                haptic(e.currentTarget, 'light');
                if (done) {
                  void this._do(hass, todo, ui, () => ucFamilyBoardService.undoChore(hass, todo, c));
                } else if (c.assignee || people.length <= 1) {
                  complete(c, c.assignee || people[0] || '');
                } else {
                  ui.pickFor = ui.pickFor === c.uid ? null : c.uid;
                  this.triggerPreviewUpdate(true, true);
                }
              }}
            >
              <ha-icon icon=${done ? 'mdi:check-circle' : 'mdi:checkbox-blank-circle-outline'}></ha-icon>
            </button>
            <div class="uc-kit-grow">
              <div class="uc-fb-chore-title">${c.title}</div>
              <div class="uc-kit-sub">
                ${repeatLabel(c.repeat)}${done && last?.by
                  ? html` · ${localize('editor.family_board.done_by', lang, 'Done by {name}').replace('{name}', friendlyName(hass, last.by).split(' ')[0] || '')}`
                  : nothing}
              </div>
            </div>
            ${c.assignee ? this._avatar(hass, c.assignee, 26) : nothing}
            <span class="uc-fb-points" style="background:${tint(look.accent, 16)};color:${look.accent};">+${c.points}</span>
            <button
              class="uc-fb-icon-btn uc-kit-ctl"
              title=${localize('editor.uc_kit.remove', lang, 'Remove')}
              @click=${(e: Event) => {
                e.stopPropagation();
                void this._do(hass, todo, ui, () => ucFamilyBoardService.remove(hass, todo, c.uid));
              }}
            >
              <ha-icon icon="mdi:close"></ha-icon>
            </button>
          </div>
          ${ui.pickFor === c.uid
            ? html`<div class="uc-fb-who">
                <span class="uc-kit-sub">${localize('editor.family_board.who_did_it', lang, 'Who did it?')}</span>
                ${people.map(
                  p => html`<button class="uc-fb-person uc-kit-ctl" @click=${(e: Event) => (e.stopPropagation(), complete(c, p))}>
                    ${this._avatar(hass, p, 30)}
                  </button>`
                )}
              </div>`
            : nothing}`;
        })}
        ${!chores.length
          ? html`<div class="uc-kit-empty">
              <ha-icon icon="mdi:broom"></ha-icon>${localize('editor.family_board.no_chores', lang, 'No chores yet')}
            </div>`
          : nothing}
      </div>
      ${ui.adding
        ? html`<div class="uc-fb-add">
            <div class="uc-fb-compose">
              ${this._input(ui.choreDraft, localize('editor.family_board.chore_placeholder', lang, 'Chore, e.g. Empty the dishwasher'), v => (ui.choreDraft = v), addChore)}
            </div>
            <div class="uc-kit-row">
              ${(['once', 'daily', 'weekly'] as const).map(r => {
                const val: ChoreRepeat = r === 'once' ? 'none' : r;
                return html`<button
                  class="uc-kit-chip uc-kit-ctl ${ui.choreRepeat === val ? 'active' : ''}"
                  @click=${(e: Event) => {
                    e.stopPropagation();
                    ui.choreRepeat = val;
                    this.triggerPreviewUpdate(true, true);
                  }}
                >
                  ${repeatLabel(val)}
                </button>`;
              })}
              <span class="uc-kit-grow"></span>
              <button
                class="uc-fb-icon-btn uc-kit-ctl"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  ui.chorePoints = Math.max(0, ui.chorePoints - 1);
                  this.triggerPreviewUpdate(true, true);
                }}
              >
                <ha-icon icon="mdi:minus"></ha-icon>
              </button>
              <span class="uc-fb-points" style="background:${tint(look.accent, 16)};color:${look.accent};">+${ui.chorePoints}</span>
              <button
                class="uc-fb-icon-btn uc-kit-ctl"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  ui.chorePoints = Math.min(99, ui.chorePoints + 1);
                  this.triggerPreviewUpdate(true, true);
                }}
              >
                <ha-icon icon="mdi:plus"></ha-icon>
              </button>
            </div>
            ${people.length > 1
              ? html`<div class="uc-kit-row">
                  <span class="uc-kit-sub">${localize('editor.family_board.for', lang, 'For')}</span>
                  ${people.map(
                    p => html`<button
                      class="uc-fb-person uc-kit-ctl ${ui.choreAssignee === p ? 'active' : ''}"
                      @click=${(e: Event) => {
                        e.stopPropagation();
                        ui.choreAssignee = ui.choreAssignee === p ? '' : p;
                        this.triggerPreviewUpdate(true, true);
                      }}
                    >
                      ${this._avatar(hass, p, 26)}
                    </button>`
                  )}
                  <span class="uc-kit-sub">${ui.choreAssignee ? '' : localize('editor.family_board.anyone', lang, 'Anyone')}</span>
                </div>`
              : nothing}
            <div class="uc-kit-row" style="justify-content:flex-end;">
              <button
                class="uc-kit-btn uc-kit-ctl"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  ui.adding = false;
                  this.triggerPreviewUpdate(true, true);
                }}
              >
                ${localize('editor.family_board.cancel', lang, 'Cancel')}
              </button>
              <button class="uc-kit-btn primary uc-kit-ctl" ?disabled=${ui.busy} @click=${(e: Event) => (e.stopPropagation(), addChore())}>
                <ha-icon icon="mdi:plus"></ha-icon>${localize('editor.family_board.add_chore', lang, 'Add chore')}
              </button>
            </div>
          </div>`
        : html`<button
            class="uc-kit-btn uc-kit-ctl"
            style="margin-top:8px;"
            @click=${(e: Event) => {
              e.stopPropagation();
              ui.adding = true;
              ui.chorePoints = m.default_points ?? ui.chorePoints;
              this.triggerPreviewUpdate(true, true);
            }}
          >
            <ha-icon icon="mdi:plus"></ha-icon>${localize('editor.family_board.add_chore', lang, 'Add chore')}
          </button>`}
    `;
  }

  private _renderMeals(m: FamilyBoardModule, hass: HomeAssistant, board: Board, ui: UiState, lang: string): TemplateResult {
    const todo = m.todo_entity;
    const today = dateKey(new Date());
    const days = weekDays(weekStart(new Date(), m.week_starts || 'monday'));
    const fmt = new Intl.DateTimeFormat(lang, { weekday: 'short' });
    const save = (date: string) => {
      const existing = board.meals.find(x => x.date === date);
      const text = ui.mealDraft.trim();
      ui.mealEdit = null;
      if ((existing?.text || '') === text) {
        this.triggerPreviewUpdate(true, true);
        return;
      }
      void this._do(hass, todo, ui, () => ucFamilyBoardService.setMeal(hass, todo, date, text, existing));
    };
    return html`<div class="uc-fb-meals">
      ${days.map(d => {
        const key = dateKey(d);
        const meal = board.meals.find(x => x.date === key);
        const editing = ui.mealEdit === key;
        return html`<div class="uc-fb-meal ${key === today ? 'today' : ''}">
          <div class="uc-fb-meal-day">
            <div>${fmt.format(d)}</div>
            <div class="uc-fb-meal-date">${d.getDate()}</div>
          </div>
          ${editing
            ? html`<div class="uc-fb-compose uc-kit-grow">
                ${this._input(ui.mealDraft, localize('editor.family_board.meal_placeholder', lang, "What's for dinner?"), v => (ui.mealDraft = v), () => save(key))}
                <button class="uc-kit-btn primary round uc-kit-ctl" @click=${(e: Event) => (e.stopPropagation(), save(key))}>
                  <ha-icon icon="mdi:check"></ha-icon>
                </button>
              </div>`
            : html`<button
                class="uc-fb-meal-text uc-kit-ctl uc-kit-grow ${meal ? '' : 'empty'}"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  ui.mealEdit = key;
                  ui.mealDraft = meal?.text || '';
                  this.triggerPreviewUpdate(true, true);
                }}
              >
                ${meal?.text || localize('editor.family_board.add_meal', lang, 'Add a meal')}
              </button>`}
        </div>`;
      })}
    </div>`;
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    _previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as FamilyBoardModule;
    const lang = hass?.locale?.language || 'en';
    const look = resolveLook(m);
    const sections = (m.sections && m.sections.length ? m.sections : ALL_SECTIONS).filter(s =>
      ALL_SECTIONS.includes(s as Section)
    ) as Section[];
    const ui = this._state(m);
    const tab: Section =
      ui.tab && sections.includes(ui.tab)
        ? ui.tab
        : m.default_section && sections.includes(m.default_section)
          ? m.default_section
          : sections[0] || 'notes';
    const people = boardPeople(hass, m.people);

    const head = html`<div class="uc-kit-head" style="margin-bottom:10px;flex-wrap:wrap;">
      ${m.show_title !== false
        ? html`<ha-icon icon="mdi:account-group" style="color:${look.accent};"></ha-icon>
            <div class="uc-kit-title">${m.title || localize('editor.family_board.default_title', lang, 'Family Board')}</div>`
        : nothing}
      <div class="uc-kit-grow"></div>
      ${sections.length > 1
        ? html`<div class="uc-kit-row" style="gap:6px;">
            ${sections.map(
              s => html`<button
                class="uc-kit-chip uc-kit-ctl ${s === tab ? 'active' : ''}"
                @click=${(e: Event) => {
                  e.stopPropagation();
                  ui.tab = s;
                  ui.pickFor = null;
                  ui.mealEdit = null;
                  this.triggerPreviewUpdate(true, true);
                }}
              >
                <ha-icon icon=${SECTION_ICONS[s]}></ha-icon>${localize(`editor.family_board.tab_${s}`, lang, s.charAt(0).toUpperCase() + s.slice(1))}
              </button>`
            )}
          </div>`
        : nothing}
    </div>`;

    const todo = m.todo_entity;
    if (!todo || !hass?.states?.[todo]) {
      return this.renderKitPane(
        module,
        hass,
        config,
        html`${head}<div class="uc-kit-empty">
          <ha-icon icon="mdi:format-list-checks"></ha-icon>
          ${localize('editor.family_board.pick_todo', lang, 'Pick a to-do list in the General tab to save the board')}
        </div>`,
        { className: 'uc-family-board' }
      );
    }

    const data = this._load(hass, todo);
    const body = !data.board
      ? html`<div class="uc-kit-empty">
          <ha-icon class=${data.error ? '' : 'uc-kit-spin'} icon=${data.error ? 'mdi:alert-circle-outline' : 'mdi:loading'}></ha-icon>
          ${data.error ? localize('editor.family_board.load_error', lang, 'Could not read the to-do list') : ''}
        </div>`
      : tab === 'chores'
        ? this._renderChores(m, hass, data.board, ui, people, lang)
        : tab === 'meals'
          ? this._renderMeals(m, hass, data.board, ui, lang)
          : this._renderNotes(m, hass, data.board, ui, people, lang);

    return this.renderKitPane(module, hass, config, html`${head}${body}`, { className: 'uc-family-board' });
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-fb-avatar { display:inline-flex; align-items:center; justify-content:center; border-radius:50%; object-fit:cover; color:var(--text-primary-color, #fff); font-weight:600; flex-shrink:0; }
      .uc-fb-compose { display:flex; gap:8px; align-items:center; }
      .uc-fb-compose .uc-kit-input { flex:1; min-width:0; }
      .uc-fb-pickers { margin:8px 0 10px; gap:6px; padding:2px; }
      .uc-fb-swatch { width:24px; height:24px; border-radius:50%; border:2px solid transparent; cursor:pointer; padding:0; }
      .uc-fb-swatch.active { border-color:var(--uc-kit-text); transform:scale(1.1); }
      .uc-fb-person { background:none; border:2px solid transparent; border-radius:50%; padding:1px; cursor:pointer; display:inline-flex; }
      .uc-fb-person.active { border-color:var(--uc-kit-accent); }
      .uc-fb-notes { display:grid; grid-template-columns:repeat(auto-fill, minmax(140px, 1fr)); gap:10px; padding:2px; }
      .uc-fb-note { color:#3a3a3a; border-radius:4px 4px 14px 4px; padding:10px 10px 6px; box-shadow:0 2px 6px rgba(0,0,0,0.15); display:flex; flex-direction:column; min-height:90px; transform:rotate(-0.6deg); }
      .uc-fb-note:nth-child(2n) { transform:rotate(0.7deg); }
      .uc-fb-note-text { flex:1; font-size:14px; line-height:1.35; white-space:pre-wrap; word-break:break-word; }
      .uc-fb-note-foot { display:flex; align-items:center; gap:4px; font-size:11px; color:color-mix(in srgb, currentColor 75%, transparent); margin-top:6px; }
      .uc-fb-icon-btn { background:none; border:none; color:inherit; cursor:pointer; padding:2px; display:inline-flex; border-radius:50%; min-width:28px; min-height:28px; align-items:center; justify-content:center; }
      .uc-fb-icon-btn ha-icon { --mdc-icon-size:16px; }
      .uc-fb-icon-btn.on { color:var(--uc-kit-accent); }
      .uc-fb-leaders { display:flex; gap:14px; overflow-x:auto; padding:2px 2px 10px; margin-bottom:6px; border-bottom:1px solid var(--divider-color, rgba(127,127,127,0.2)); }
      .uc-fb-leader { display:flex; flex-direction:column; align-items:center; min-width:52px; }
      .uc-fb-leader-pic { position:relative; }
      .uc-fb-leader.top .uc-fb-avatar { box-shadow:0 0 0 2px #FFC107; }
      .uc-fb-crown { position:absolute; top:-12px; left:50%; transform:translateX(-50%) rotate(-12deg); color:#FFC107; --mdc-icon-size:18px; }
      .uc-fb-leader-pts { font-weight:700; font-size:15px; margin-top:4px; }
      .uc-fb-chores { display:flex; flex-direction:column; gap:4px; }
      .uc-fb-chore { display:flex; align-items:center; gap:8px; min-height:44px; padding:2px 0; }
      .uc-fb-chore.done .uc-fb-chore-title { text-decoration:line-through; opacity:0.6; }
      .uc-fb-chore-title { font-size:14px; font-weight:500; }
      .uc-fb-check { background:none; border:none; cursor:pointer; color:var(--uc-kit-accent); padding:4px; display:inline-flex; }
      .uc-fb-check ha-icon { --mdc-icon-size:26px; }
      .uc-fb-points { font-size:12px; font-weight:700; padding:2px 8px; border-radius:10px; }
      .uc-fb-who { display:flex; align-items:center; gap:6px; padding:4px 0 8px 38px; flex-wrap:wrap; }
      .uc-fb-add { display:flex; flex-direction:column; gap:8px; margin-top:10px; padding:10px; border-radius:12px; background:rgba(127,127,127,0.08); }
      .uc-fb-meals { display:flex; flex-direction:column; gap:6px; }
      .uc-fb-meal { display:flex; align-items:center; gap:10px; padding:6px 8px; border-radius:10px; }
      .uc-fb-meal.today { background:color-mix(in srgb, var(--uc-kit-accent) 12%, transparent); }
      .uc-fb-meal-day { width:42px; text-align:center; font-size:11px; text-transform:uppercase; color:var(--uc-kit-secondary); flex-shrink:0; }
      .uc-fb-meal.today .uc-fb-meal-day { color:var(--uc-kit-accent); font-weight:600; }
      .uc-fb-meal-date { font-size:17px; font-weight:600; color:var(--uc-kit-text); }
      .uc-fb-meal.today .uc-fb-meal-date { color:var(--uc-kit-accent); }
      .uc-fb-meal-text { background:none; border:none; color:inherit; font:inherit; font-size:14px; text-align:left; cursor:pointer; padding:8px 0; min-height:36px; }
      .uc-fb-meal-text.empty { color:var(--uc-kit-secondary); font-style:italic; }
    `;
  }
}
