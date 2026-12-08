import { TemplateResult, html, nothing } from 'lit';
import type { HomeAssistant } from '../ha/types';
import type { ModuleMetadata } from './base-module';
import type { AssistChatModule, CardModule, UltraCardConfig } from '../types';
import { localize } from '../localize/localize';
import { UcKitModule } from './shared/uc-kit-module';
import { formatClock, haptic, resolveLook, tint } from '../utils/uc-module-kit';

interface ChatMessage {
  who: 'user' | 'assistant' | 'error';
  text: string;
  ts: number;
}

interface ChatState {
  messages: ChatMessage[];
  conversationId: string | null;
  busy: boolean;
  draft: string;
  listening: boolean;
}

/** Pulls the spoken reply out of a conversation/process response. */
export function assistReplyText(res: unknown): string {
  const r = res as { response?: { speech?: { plain?: { speech?: unknown } } } } | undefined;
  const speech = r?.response?.speech?.plain?.speech;
  return typeof speech === 'string' ? speech : '';
}

interface SpeechResultEvent {
  results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechResultEvent) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};

function speechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export class UltraAssistChatModule extends UcKitModule {
  metadata: ModuleMetadata = {
    type: 'assist_chat',
    title: 'Assist Chat',
    description: 'Type or talk to Home Assistant Assist from the dashboard, with quick prompts and spoken replies',
    author: 'WJD Designs',
    version: '1.0.0',
    icon: 'mdi:message-processing-outline',
    category: 'interactive',
    tags: ['assist', 'voice', 'chat', 'conversation', 'ai', 'llm', 'speech', 'interactive'],
  };

  private _chats = new Map<string, ChatState>();

  constructor() {
    super();
    this.kitControlSelectors = ['.uc-kit-ctl', '.uc-chat-ctl', 'input'];
  }

  createDefault(id?: string, _hass?: HomeAssistant): AssistChatModule {
    return {
      id: id || this.generateId('assist_chat'),
      type: 'assist_chat',
      title: '',
      show_title: false,
      agent_entity: '',
      placeholder: '',
      suggestions: ['Turn off all the lights', 'What is the temperature inside?', 'Is the front door locked?'],
      show_voice: true,
      speak_replies: false,
      layout: 'full',
      max_height: 320,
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
    const m = module as AssistChatModule;
    const lang = hass?.locale?.language || 'en';
    const set = (updates: Partial<AssistChatModule>) => {
      updateModule(updates as Partial<CardModule>);
      this.triggerPreviewUpdate();
    };
    return html`
      ${this.injectUcFormStyles()}
      <div class="module-general-settings">
        ${this.renderSettingsSection(
          localize('editor.assist_chat.assistant_section', lang, 'Assistant'),
          localize(
            'editor.assist_chat.assistant_section_desc',
            lang,
            'Leave the agent empty to use Home Assistant Assist. Pick an AI agent (OpenAI, Google, Anthropic, Ollama...) for free-form chat.'
          ),
          [
            {
              title: localize('editor.assist_chat.agent', lang, 'Conversation agent'),
              description: '',
              hass,
              data: { agent_entity: m.agent_entity || '' },
              schema: [{ name: 'agent_entity', selector: { entity: { domain: 'conversation' } } }],
              onChange: (e: CustomEvent) => set({ agent_entity: e.detail.value?.agent_entity ?? '' }),
            },
            {
              title: localize('editor.assist_chat.placeholder', lang, 'Input hint'),
              description: '',
              hass,
              data: { placeholder: m.placeholder || '' },
              schema: [this.textField('placeholder')],
              onChange: (e: CustomEvent) => set({ placeholder: e.detail.value?.placeholder ?? '' }),
            },
          ]
        )}
        ${this.renderChipListField(
          localize('editor.assist_chat.suggestions', lang, 'Quick prompts'),
          localize('editor.assist_chat.suggestions_desc', lang, 'Tap-to-send phrases shown under the chat.'),
          hass,
          m.suggestions || [],
          (next: string[]) => set({ suggestions: next }),
          { mode: 'free-text', placeholder: localize('editor.assist_chat.suggestion_ph', lang, 'Turn on the porch light') }
        )}
        ${this.renderSegmentedField(
          localize('editor.assist_chat.layout', lang, 'Layout'),
          '',
          m.layout || 'full',
          [
            { value: 'full', label: localize('editor.assist_chat.layout_full', lang, 'Conversation') },
            { value: 'bar', label: localize('editor.assist_chat.layout_bar', lang, 'Search bar') },
          ],
          (v: string) => set({ layout: v as AssistChatModule['layout'] })
        )}
        ${this.renderSettingsSection(
          localize('editor.assist_chat.display_section', lang, 'Display'),
          '',
          [
            {
              title: localize('editor.assist_chat.show_voice', lang, 'Microphone button'),
              description: localize(
                'editor.assist_chat.show_voice_desc',
                lang,
                'Uses the browser’s speech recognition where available (Chrome, Edge, Safari).'
              ),
              hass,
              data: { show_voice: m.show_voice !== false },
              schema: [this.booleanField('show_voice')],
              onChange: (e: CustomEvent) => set({ show_voice: e.detail.value?.show_voice }),
            },
            {
              title: localize('editor.assist_chat.speak_replies', lang, 'Read replies aloud'),
              description: '',
              hass,
              data: { speak_replies: m.speak_replies === true },
              schema: [this.booleanField('speak_replies')],
              onChange: (e: CustomEvent) => set({ speak_replies: e.detail.value?.speak_replies }),
            },
            {
              title: localize('editor.assist_chat.show_title', lang, 'Show title'),
              description: '',
              hass,
              data: { show_title: m.show_title === true },
              schema: [this.booleanField('show_title')],
              onChange: (e: CustomEvent) => set({ show_title: e.detail.value?.show_title }),
            },
            ...(m.show_title
              ? [
                  {
                    title: localize('editor.assist_chat.title', lang, 'Title'),
                    description: '',
                    hass,
                    data: { title: m.title || '' },
                    schema: [this.textField('title')],
                    onChange: (e: CustomEvent) => set({ title: e.detail.value?.title ?? '' }),
                  },
                ]
              : []),
          ],
          m.layout !== 'bar'
            ? this.renderSliderField(
                localize('editor.assist_chat.max_height', lang, 'Conversation height'),
                '',
                m.max_height ?? 320,
                320,
                160,
                800,
                10,
                (v: number) => set({ max_height: v })
              )
            : ''
        )}
        ${this.renderLookSection(
          m,
          hass,
          updateModule,
          lang,
          html`
            ${this.kitColor(m, 'user_bubble_color', localize('editor.assist_chat.user_bubble', lang, 'Your bubbles'), '', 'var(--primary-color)', hass, updateModule)}
            ${this.kitColor(m, 'assistant_bubble_color', localize('editor.assist_chat.assistant_bubble', lang, 'Assistant bubbles'), '', 'rgba(127,127,127,0.15)', hass, updateModule)}
          `
        )}
      </div>
    `;
  }

  private _chat(id: string): ChatState {
    let st = this._chats.get(id);
    if (!st) {
      st = { messages: [], conversationId: null, busy: false, draft: '', listening: false };
      this._chats.set(id, st);
    }
    return st;
  }

  private async _send(m: AssistChatModule, hass: HomeAssistant, text: string, lang: string): Promise<void> {
    const st = this._chat(m.id);
    const clean = text.trim();
    if (!clean || st.busy) return;
    st.messages.push({ who: 'user', text: clean, ts: Date.now() });
    st.messages = st.messages.slice(-40);
    st.draft = '';
    st.busy = true;
    this.triggerPreviewUpdate(true);
    try {
      const msg: Record<string, unknown> = { type: 'conversation/process', text: clean, language: lang };
      if (st.conversationId) msg.conversation_id = st.conversationId;
      if (m.agent_entity) msg.agent_id = m.agent_entity;
      const res = await hass.callWS<{ conversation_id?: string }>(msg as { type: string });
      st.conversationId = res?.conversation_id || st.conversationId;
      const reply = assistReplyText(res) || localize('editor.assist_chat.done', lang, 'Done.');
      st.messages.push({ who: 'assistant', text: reply, ts: Date.now() });
      if (m.speak_replies && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          const u = new SpeechSynthesisUtterance(reply);
          u.lang = lang;
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(u);
        } catch {
          /* speech is a nicety */
        }
      }
    } catch (err) {
      st.messages.push({
        who: 'error',
        text: String((err as { message?: string })?.message || localize('editor.assist_chat.failed', lang, 'Assist did not answer.')),
        ts: Date.now(),
      });
    } finally {
      st.busy = false;
      this.triggerPreviewUpdate(true);
    }
  }

  private _listen(m: AssistChatModule, hass: HomeAssistant, lang: string): void {
    const Ctor = speechRecognitionCtor();
    const st = this._chat(m.id);
    if (!Ctor || st.listening) return;
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    st.listening = true;
    this.triggerPreviewUpdate(true);
    rec.onresult = (ev: SpeechResultEvent) => {
      const text = String(ev?.results?.[0]?.[0]?.transcript || '');
      if (text) void this._send(m, hass, text, lang);
    };
    rec.onerror = () => {
      st.listening = false;
      this.triggerPreviewUpdate(true);
    };
    rec.onend = () => {
      st.listening = false;
      this.triggerPreviewUpdate(true);
    };
    try {
      rec.start();
    } catch {
      st.listening = false;
    }
  }

  renderPreview(
    module: CardModule,
    hass: HomeAssistant,
    config?: UltraCardConfig,
    _previewContext?: 'live' | 'ha-preview' | 'dashboard'
  ): TemplateResult {
    const m = module as AssistChatModule;
    const lang = hass?.locale?.language || 'en';
    const look = resolveLook(m);
    const st = this._chat(m.id);
    const userBubble = m.user_bubble_color || look.accent;
    const botBubble = m.assistant_bubble_color || 'rgba(127,127,127,0.15)';
    const canListen = m.show_voice !== false && !!speechRecognitionCtor();
    const bar = m.layout === 'bar';
    const visible = bar ? st.messages.filter(x => x.who !== 'user').slice(-1) : st.messages;
    const placeholder = m.placeholder || localize('editor.assist_chat.ask', lang, 'Ask Home Assistant...');

    const bubbles = visible.length
      ? html`<div class="uc-chat-log" style=${bar ? '' : `max-height:${m.max_height ?? 320}px;`}>
          ${visible.map(
            msg => html`<div class="uc-chat-msg ${msg.who}">
              <div
                class="uc-chat-bubble"
                style=${msg.who === 'user'
                  ? `background:${userBubble};color:var(--text-primary-color,#fff);`
                  : msg.who === 'error'
                    ? `background:${tint('#F44336', 14)};color:var(--error-color,#F44336);`
                    : `background:${botBubble};color:${look.text};`}
              >
                ${msg.text}
              </div>
              ${bar ? nothing : html`<div class="uc-chat-time">${formatClock(new Date(msg.ts), hass)}</div>`}
            </div>`
          )}
          ${st.busy
            ? html`<div class="uc-chat-msg assistant"><div class="uc-chat-bubble uc-chat-typing" style="background:${botBubble};"><span></span><span></span><span></span></div></div>`
            : nothing}
        </div>`
      : bar
        ? nothing
        : html`<div class="uc-kit-empty">
            <ha-icon icon="mdi:message-processing-outline"></ha-icon>
            ${localize('editor.assist_chat.empty', lang, 'Ask anything, like "Turn on the kitchen lights".')}
          </div>`;

    const input = html`<form
      class="uc-chat-input uc-chat-ctl"
      @submit=${(ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
        void this._send(m, hass, st.draft, lang);
      }}
    >
      <input
        class="uc-kit-input"
        type="text"
        enterkeyhint="send"
        autocomplete="off"
        aria-label=${placeholder}
        placeholder=${st.listening ? localize('editor.assist_chat.listening', lang, 'Listening...') : placeholder}
        .value=${st.draft}
        @input=${(ev: Event) => {
          st.draft = (ev.target as HTMLInputElement).value;
        }}
        @keydown=${(ev: KeyboardEvent) => ev.stopPropagation()}
        @click=${(ev: Event) => ev.stopPropagation()}
      />
      ${canListen
        ? html`<button
            type="button"
            class="uc-kit-btn round ${st.listening ? 'primary uc-chat-listening' : ''}"
            aria-label=${localize('editor.assist_chat.talk', lang, 'Talk')}
            @click=${(ev: Event) => {
              ev.stopPropagation();
              haptic(ev.currentTarget);
              this._listen(m, hass, lang);
            }}
          >
            <ha-icon icon="mdi:microphone"></ha-icon>
          </button>`
        : nothing}
      <button
        type="submit"
        class="uc-kit-btn round primary"
        ?disabled=${st.busy}
        aria-label=${localize('editor.assist_chat.send', lang, 'Send')}
        @click=${(ev: Event) => ev.stopPropagation()}
      >
        <ha-icon icon=${st.busy ? 'mdi:loading' : 'mdi:send'} class=${st.busy ? 'uc-kit-spin' : ''}></ha-icon>
      </button>
    </form>`;

    const chips =
      (m.suggestions || []).length && (!bar || !st.messages.length)
        ? html`<div class="uc-kit-row uc-chat-chips">
            ${(m.suggestions || []).map(
              s => html`<button
                class="uc-kit-chip uc-chat-ctl"
                @click=${(ev: Event) => {
                  ev.stopPropagation();
                  void this._send(m, hass, s, lang);
                }}
              >
                ${s}
              </button>`
            )}
          </div>`
        : nothing;

    const title =
      m.show_title && m.title
        ? html`<div class="uc-kit-head" style="margin-bottom:10px;">
            <ha-icon icon="mdi:assistant" style="color:${look.accent};"></ha-icon>
            <div class="uc-kit-title">${m.title}</div>
          </div>`
        : nothing;

    return this.renderKitPane(
      module,
      hass,
      config,
      bar ? html`${title}${input}${bubbles}${chips}` : html`${title}${bubbles}${chips}${input}`,
      { className: 'uc-assist-chat', padding: bar ? '10px' : '14px' }
    );
  }

  override getStyles(): string {
    return `${super.getStyles()}
      .uc-chat-log { display:flex; flex-direction:column; gap:8px; overflow-y:auto; padding:2px 2px 8px; scroll-behavior:smooth; }
      .uc-assist-chat .uc-chat-log + .uc-chat-chips, .uc-assist-chat .uc-chat-input + .uc-chat-log { margin-top:10px; }
      .uc-chat-msg { display:flex; flex-direction:column; max-width:85%; }
      .uc-chat-msg.user { align-self:flex-end; align-items:flex-end; }
      .uc-chat-msg.assistant, .uc-chat-msg.error { align-self:flex-start; align-items:flex-start; }
      .uc-chat-bubble { padding:9px 13px; border-radius:16px; font-size:14px; line-height:1.4; white-space:pre-wrap; word-break:break-word; animation: uc-chat-in .2s ease-out; }
      .uc-chat-msg.user .uc-chat-bubble { border-bottom-right-radius:4px; }
      .uc-chat-msg.assistant .uc-chat-bubble, .uc-chat-msg.error .uc-chat-bubble { border-bottom-left-radius:4px; }
      .uc-chat-time { font-size:10px; color: var(--uc-kit-secondary); margin:2px 4px 0; }
      @keyframes uc-chat-in { from { opacity:0; transform: translateY(4px); } to { opacity:1; transform:none; } }
      .uc-chat-typing { display:flex; gap:4px; padding:12px 14px; }
      .uc-chat-typing span { width:6px; height:6px; border-radius:50%; background: var(--uc-kit-secondary); animation: uc-kit-pulse 1s ease-in-out infinite; }
      .uc-chat-typing span:nth-child(2) { animation-delay:.15s; }
      .uc-chat-typing span:nth-child(3) { animation-delay:.3s; }
      .uc-chat-chips { margin:6px 0 10px; }
      .uc-chat-input { display:flex; gap:8px; align-items:center; margin:0; }
      .uc-chat-listening { animation: uc-kit-pulse 1.2s ease-in-out infinite; }
    `;
  }
}
