import { TemplateResult, html } from 'lit';
import type { HomeAssistant } from '../../ha/types';
import { BaseUltraModule } from '../base-module';
import type { CardModule, UltraCardConfig } from '../../types';
import { localize } from '../../localize/localize';
import { resolveLook } from '../../utils/uc-module-kit';
import type { GestureConfig } from '../../services/uc-gesture-service';
import '../../components/ultra-color-picker';

type TapAction = NonNullable<GestureConfig['tap_action']>;

function colorOf(m: object, key: string): string {
  const v = (m as Record<string, unknown>)[key];
  return typeof v === 'string' ? v : '';
}

/**
 * Base for the Dec 2026 modules. It keeps them identical in feel to the older
 * modules: the same "Colors" section (Active / Text / Secondary text / Card
 * background, as in Humidifier), the same pane wrapper with Design tab styles,
 * hover effect, gestures and animations, and the shared panel CSS.
 */
export abstract class UcKitModule extends BaseUltraModule {
  /** Selectors inside the pane that handle their own clicks (never trigger the tap action). */
  protected kitControlSelectors: string[] = ['.uc-kit-ctl'];

  private _kitTicks = new Set<string>();

  /**
   * Re-renders this module type once after `ms`, for content that changes with
   * the clock (now lines, countdowns, time slots) rather than with an entity.
   */
  protected kitTick(key: string, ms: number): void {
    if (this._kitTicks.has(key)) return;
    this._kitTicks.add(key);
    setTimeout(() => {
      this._kitTicks.delete(key);
      this.triggerPreviewUpdate(false, true);
    }, ms);
  }

  /** The four look colours every new module offers, in one settings section. */
  protected renderLookSection(
    m: object,
    hass: HomeAssistant,
    updateModule: (updates: Partial<CardModule>) => void,
    lang: string,
    extra: TemplateResult | '' = ''
  ): TemplateResult {
    const field = (key: string, title: string, desc: string, fallback: string) =>
      this.renderColorField(title, desc, hass, colorOf(m, key), fallback, (value: string) => {
        updateModule({ [key]: value } as Partial<CardModule>);
        this.triggerPreviewUpdate();
      });
    return this.renderSettingsSection(
      localize('editor.uc_kit.colors', lang, 'Colors'),
      localize(
        'editor.uc_kit.colors_desc',
        lang,
        'Leave a colour empty to follow your Home Assistant theme.'
      ),
      [],
      html`
        ${field(
          'active_color',
          localize('editor.uc_kit.active_color', lang, 'Accent color'),
          localize('editor.uc_kit.active_color_desc', lang, 'Used for active states and buttons.'),
          'var(--primary-color)'
        )}
        ${field(
          'text_color',
          localize('editor.uc_kit.text_color', lang, 'Text color'),
          '',
          'var(--primary-text-color)'
        )}
        ${field(
          'secondary_text_color',
          localize('editor.uc_kit.secondary_text_color', lang, 'Secondary text color'),
          '',
          'var(--secondary-text-color)'
        )}
        ${field(
          'card_background_color',
          localize('editor.uc_kit.card_bg', lang, 'Card background'),
          '',
          'var(--card-background-color)'
        )}
        ${extra}
      `
    );
  }

  /** One colour field outside the shared section (status colours, bubble colours...). */
  protected kitColor(
    m: object,
    key: string,
    title: string,
    desc: string,
    fallback: string,
    hass: HomeAssistant,
    updateModule: (updates: Partial<CardModule>) => void
  ): TemplateResult {
    return this.renderColorField(title, desc, hass, colorOf(m, key), fallback, (value: string) => {
      updateModule({ [key]: value } as Partial<CardModule>);
      this.triggerPreviewUpdate();
    });
  }

  /**
   * The rounded pane every module renders in: theme background, Design tab
   * styles, hover effect, tap/hold/double-tap gestures and animations.
   */
  protected renderKitPane(
    module: CardModule,
    hass: HomeAssistant,
    config: UltraCardConfig | undefined,
    content: TemplateResult,
    opts: { className: string; entity?: string | undefined; padding?: string | undefined }
  ): TemplateResult {
    const m = module as unknown as {
      tap_action?: TapAction | undefined;
      hold_action?: TapAction | undefined;
      double_tap_action?: TapAction | undefined;
    };
    const look = resolveLook(module as object);
    const designStyles = this.buildStyleString(this.buildDesignStyles(module, hass));
    const hoverClass = this.getHoverEffectClass(module);
    const entity = opts.entity;
    const tap = (
      m.tap_action?.action
        ? { ...m.tap_action, ...(entity ? { entity } : {}) }
        : entity
          ? { action: 'more-info', entity }
          : { action: 'nothing' }
    ) as TapAction;
    const g = this.createGestureHandlers(
      module.id,
      {
        tap_action: tap,
        hold_action: m.hold_action,
        double_tap_action: m.double_tap_action,
        entity: entity || '',
        module,
      },
      hass,
      config,
      this.kitControlSelectors
    );
    return html`
      <style>
        ${UcKitModule.kitStyles()}
      </style>
      <div
        class="uc-kit-pane ${opts.className} ${hoverClass}"
        data-uc-role="pane"
        style="padding:${opts.padding ?? '16px'};border-radius:var(--uc-r-12, 12px);background:${look.bg};color:${look.text};--uc-kit-accent:${look.accent};--uc-kit-bg:${look.bg};--uc-kit-text:${look.text};--uc-kit-secondary:${look.secondary};${designStyles}"
        @pointerdown=${g.onPointerDown}
        @pointermove=${g.onPointerMove}
        @pointerup=${g.onPointerUp}
        @pointerleave=${g.onPointerLeave}
        @pointercancel=${g.onPointerCancel}
      >
        ${this.wrapWithAnimation(content, module, hass)}
      </div>
    `;
  }

  /** Lenient validation: a missing entity shows the empty state, never blanks the card. */
  override validate(module: CardModule): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    if (!module.id) errors.push('Module ID is required');
    if (!module.type) errors.push('Module type is required');
    return { valid: errors.length === 0, errors };
  }

  /** Shared CSS for the new modules (header row, chips, buttons, empty states). */
  static kitStyles(): string {
    return `
      .uc-kit-pane { box-sizing: border-box; position: relative; overflow: hidden; }
      .uc-kit-pane * { box-sizing: border-box; }
      .uc-kit-head { display:flex; align-items:center; gap:10px; min-width:0; }
      .uc-kit-head ha-icon { --mdc-icon-size: 26px; flex-shrink:0; }
      .uc-kit-title { font-weight:600; font-size:15px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color: var(--uc-kit-text); }
      .uc-kit-sub { font-size:12px; color: var(--uc-kit-secondary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .uc-kit-grow { flex:1; min-width:0; }
      .uc-kit-btn {
        display:inline-flex; align-items:center; justify-content:center; gap:6px;
        min-height:40px; min-width:40px; padding:0 12px; border-radius: var(--uc-r-20, 20px);
        border:1px solid var(--divider-color); background:transparent; color: var(--uc-kit-text);
        font: inherit; font-size:13px; font-weight:600; cursor:pointer;
        transition: background .15s ease, transform .1s ease, border-color .15s ease;
        -webkit-tap-highlight-color: transparent;
      }
      .uc-kit-btn:hover { background: color-mix(in srgb, var(--uc-kit-accent) 10%, transparent); }
      .uc-kit-btn:active { transform: scale(.96); }
      .uc-kit-btn:focus-visible { outline:2px solid var(--uc-kit-accent); outline-offset:2px; }
      .uc-kit-btn[disabled] { opacity:.45; cursor:not-allowed; }
      .uc-kit-btn.primary { background: var(--uc-kit-accent); border-color: var(--uc-kit-accent); color: var(--text-primary-color, #fff); }
      .uc-kit-btn.round { border-radius:50%; padding:0; width:44px; height:44px; }
      .uc-kit-btn ha-icon { --mdc-icon-size:20px; }
      .uc-kit-chip {
        display:inline-flex; align-items:center; gap:5px; padding:5px 10px; border-radius: var(--uc-r-16, 16px);
        font-size:12px; font-weight:600; border:1px solid var(--divider-color); color: var(--uc-kit-secondary);
        background: transparent; white-space:nowrap;
      }
      .uc-kit-chip ha-icon { --mdc-icon-size:14px; }
      button.uc-kit-chip { cursor:pointer; font-family:inherit; min-height:32px; }
      .uc-kit-chip.active { color: color-mix(in srgb, var(--uc-kit-accent) calc(100% - var(--uc-ink-shade, 0%)), #000); border-color: var(--uc-kit-accent); background: color-mix(in srgb, var(--uc-kit-accent) 14%, transparent); }
      .uc-kit-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
      .uc-kit-muted { color: var(--uc-kit-secondary); font-size:13px; }
      .uc-kit-empty { display:flex; flex-direction:column; align-items:center; gap:6px; padding:18px 8px; text-align:center; color: var(--uc-kit-secondary); font-size:13px; }
      .uc-kit-empty ha-icon { --mdc-icon-size:34px; color: var(--uc-kit-accent); opacity:.8; }
      .uc-kit-input {
        flex:1; min-width:0; min-height:40px; padding:8px 14px; border-radius: var(--uc-r-20, 20px);
        border:1px solid var(--divider-color); background: var(--secondary-background-color, rgba(127,127,127,.08));
        color: var(--uc-kit-text); font: inherit; font-size:14px; outline:none;
      }
      .uc-kit-input:focus { border-color: var(--uc-kit-accent); }
      .uc-kit-section-label { font-size:11px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color: var(--uc-kit-secondary); margin: 12px 0 6px; }
      @keyframes uc-kit-pulse { 0%,100% { opacity:1; } 50% { opacity:.5; } }
      @keyframes uc-kit-spin { to { transform: rotate(360deg); } }
      .uc-kit-spin { animation: uc-kit-spin 1s linear infinite; }
      @media (prefers-reduced-motion: reduce) {
        .uc-kit-pane *, .uc-kit-pane *::before, .uc-kit-pane *::after { animation: none !important; transition: none !important; }
      }
    `;
  }

  getStyles(): string {
    return `${UcKitModule.kitStyles()}
      ${BaseUltraModule.getSliderStyles()}`;
  }
}
