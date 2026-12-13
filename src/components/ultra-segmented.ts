import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

export interface UltraSegmentedOption {
  value: string;
  label: string;
  icon?: string | undefined;
}

/**
 * `<ultra-segmented>` — Segmented control for mutually exclusive string values.
 *
 * IMPORTANT (consistency rule):
 * ALWAYS use this component (via `BaseUltraModule.renderSegmentedField`) for any
 * "pick exactly one of N options" UI in a module editor. NEVER hand-roll a
 * `<button class="…-btn">` row, a `<div class="…-option">` grid, or a raw `<select>`
 * dropdown — those produce per-module visual drift that breaks Ultra Card's
 * "every module looks the same" guarantee.
 *
 * Use this for:
 * - Source-type pickers (default | url | upload | entity | attribute)
 * - Alignment / direction / position pickers
 * - Layout / style / mode switchers
 * - Badge corner pickers (top-left, top-right, bottom-left, bottom-right)
 * - Any other mutually exclusive string-valued setting
 *
 * The component handles label/description spacing AND smart grid layout (4 options
 * → 2x2 grid, 9 → 3x3, etc.) so module authors never have to think about it.
 */
@customElement('ultra-segmented')
export class UltraSegmented extends LitElement {
  @property({ type: String }) value = '';

  @property({ type: Array }) options: UltraSegmentedOption[] = [];

  @property({ type: String }) label = '';

  @property({ type: String }) description = '';

  @property({ type: Boolean }) disabled = false;

  /**
   * Force a fixed-column grid layout instead of the default flex-wrap row.
   * When set, options are laid out in `columns` equal-width columns and as many
   * rows as needed. This avoids ugly "3 + 1 leftover" wrap patterns for 4-option
   * cases (a 2x2 grid is much more symmetric). Set to 'auto' or omit to use the
   * flex-wrap row behavior.
   */
  @property({ type: Number }) columns?: number;

  /**
   * Show the choices as a dropdown instead of buttons. Use for long lists of
   * options with long labels (e.g. animation styles). The buttons also fall
   * back to a dropdown on their own when a translated label doesn't fit.
   */
  @property({ type: Boolean }) dropdown = false;

  /** Set when a label overflowed its button at the current width. */
  @state() private _autoDropdown = false;

  /** Host width at which the buttons overflowed; wider than this, retry buttons. */
  private _overflowWidth = 0;

  private _resizeObserver?: ResizeObserver;

  private _lastWidth = 0;

  private _labelKey?: string;

  static override styles = css`
    :host {
      display: block;
      width: 100%;
      box-sizing: border-box;
    }
    .uc-seg-label {
      font-size: 16px;
      font-weight: 600;
      color: var(--primary-text-color);
      /* Match the same gap that field-description leaves above its control so
         the title doesn't visually hug the first segmented button. */
      margin: 0 0 12px 0;
      display: block;
    }
    .uc-seg-desc {
      font-size: 13px;
      color: var(--secondary-text-color);
      margin: 0 0 12px 0;
      opacity: 0.85;
      line-height: 1.4;
      display: block;
    }
    /* When a label is present, the description sits right under it; tighten the
       label-to-description gap so the description still reads as a sub-line. */
    .uc-seg-label + .uc-seg-desc {
      margin-top: -8px;
    }
    .uc-seg-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .uc-seg-row.uc-seg-grid {
      display: grid;
      grid-template-columns: repeat(var(--uc-seg-cols, 2), minmax(0, 1fr));
      gap: 8px;
    }
    .uc-seg-btn {
      flex: 1 1 auto;
      min-width: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 10px 12px;
      border: 2px solid var(--divider-color);
      border-radius: 10px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
    }
    .uc-seg-btn:hover:not([data-active]):not(:disabled) {
      border-color: var(--primary-color);
      background: rgba(var(--rgb-primary-color), 0.06);
    }
    .uc-seg-btn[data-active] {
      border-color: var(--primary-color);
      background: rgba(var(--rgb-primary-color), 0.12);
      color: var(--primary-color);
      color: color-mix(in srgb, var(--primary-color) 60%, var(--primary-text-color));
    }
    .uc-seg-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .uc-seg-btn ha-icon {
      flex-shrink: 0;
      --mdc-icon-size: 18px;
    }
    /* Labels stay on one line; if one doesn't fit, the control turns into a
       dropdown (see _checkOverflow) instead of overlapping or wrapping. */
    .uc-seg-btn span {
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .uc-seg-select-wrap {
      position: relative;
      display: block;
    }
    .uc-seg-select {
      width: 100%;
      box-sizing: border-box;
      appearance: none;
      -webkit-appearance: none;
      padding: 10px 40px 10px 12px;
      border: 2px solid var(--divider-color);
      border-radius: 10px;
      background: var(--card-background-color);
      color: var(--primary-text-color);
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      line-height: 1.3;
      cursor: pointer;
      text-overflow: ellipsis;
    }
    .uc-seg-select:hover:not(:disabled),
    .uc-seg-select:focus-visible {
      border-color: var(--primary-color);
      outline: none;
    }
    .uc-seg-select:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .uc-seg-select option {
      background: var(--card-background-color);
      color: var(--primary-text-color);
    }
    .uc-seg-chevron {
      position: absolute;
      right: 12px;
      top: 50%;
      width: 18px;
      height: 18px;
      transform: translateY(-50%);
      pointer-events: none;
      fill: var(--secondary-text-color);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver !== 'undefined' && !this._resizeObserver) {
      this._resizeObserver = new ResizeObserver(() => this._onResize());
    }
    this._resizeObserver?.observe(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resizeObserver?.disconnect();
  }

  protected override updated(changed: Map<string, unknown>): void {
    super.updated(changed);
    // New labels (e.g. language change): give the buttons another chance.
    // Compare labels, not the array, since editors pass a fresh array each render.
    const key = `${this._resolveColumns() ?? ''}|${(this.options || []).map(o => o.label).join('\u0000')}`;
    if (key !== this._labelKey) {
      const first = this._labelKey === undefined;
      this._labelKey = key;
      if (!first && this._autoDropdown) {
        this._autoDropdown = false;
        this._overflowWidth = 0;
        return;
      }
    }
    this._checkOverflow();
  }

  private _onResize(): void {
    const width = this.clientWidth;
    if (width === this._lastWidth) return;
    this._lastWidth = width;
    if (this._autoDropdown && width > this._overflowWidth + 1) {
      // More room now: try the buttons again (re-measured in updated()).
      this._autoDropdown = false;
      return;
    }
    this._checkOverflow();
  }

  /** Switch to the dropdown when any button label is cut off. */
  private _checkOverflow(): void {
    if (this.dropdown || this._autoDropdown) return;
    const width = this.clientWidth;
    // Hidden (collapsed section, display:none): nothing to measure yet.
    if (!width) return;
    const labels = this.renderRoot?.querySelectorAll<HTMLElement>('.uc-seg-btn span');
    if (!labels?.length) return;
    for (const label of Array.from(labels)) {
      if (label.scrollWidth > label.clientWidth + 1) {
        this._overflowWidth = width;
        this._autoDropdown = true;
        return;
      }
    }
  }

  /** True when the choices are currently shown as a dropdown. */
  get showsDropdown(): boolean {
    return this.dropdown || this._autoDropdown;
  }


  private _select(v: string) {
    if (this.disabled || v === this.value) return;
    this.dispatchEvent(
      new CustomEvent('value-changed', {
        detail: { value: v },
        bubbles: true,
        composed: true,
      })
    );
  }

  /**
   * Pick a sensible default columns count when none is provided.
   * Heuristic: 4 options → 2x2 grid (avoids 3+1 wrap), 9 options → 3x3, etc.
   * Anything else falls back to the flex-wrap row.
   */
  private _resolveColumns(): number | undefined {
    if (this.columns && this.columns > 0) return this.columns;
    const count = this.options?.length ?? 0;
    if (count === 4) return 2;
    if (count === 6) return 3;
    if (count === 8) return 4;
    if (count === 9) return 3;
    return undefined;
  }

  private _renderDropdown(opts: UltraSegmentedOption[]) {
    const known = opts.some(o => o.value === this.value);
    return html`
      <div class="uc-seg-select-wrap">
        <select
          class="uc-seg-select"
          aria-label=${this.label || nothing}
          ?disabled=${this.disabled}
          @change=${(e: Event) => this._select((e.target as HTMLSelectElement).value)}
        >
          ${known ? nothing : html`<option value="" .selected=${true} disabled hidden></option>`}
          ${opts.map(
            o => html`<option value=${o.value} .selected=${this.value === o.value}>${o.label}</option>`
          )}
        </select>
        <svg class="uc-seg-chevron" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z"></path>
        </svg>
      </div>
    `;
  }

  override render() {
    const opts = Array.isArray(this.options) ? this.options : [];
    const cols = this._resolveColumns();
    const rowStyle = cols ? `--uc-seg-cols: ${cols};` : '';
    return html`
      ${this.label ? html`<span class="uc-seg-label">${this.label}</span>` : nothing}
      ${this.description ? html`<span class="uc-seg-desc">${this.description}</span>` : nothing}
      ${this.showsDropdown ? this._renderDropdown(opts) : this._renderButtons(opts, cols, rowStyle)}
    `;
  }

  private _renderButtons(opts: UltraSegmentedOption[], cols: number | undefined, rowStyle: string) {
    return html`
      <div
        class="uc-seg-row ${cols ? 'uc-seg-grid' : ''}"
        style=${rowStyle}
        role="tablist"
      >
        ${opts.map(
          o => html`
            <button
              type="button"
              class="uc-seg-btn"
              role="tab"
              aria-selected=${this.value === o.value}
              ?data-active=${this.value === o.value}
              ?disabled=${this.disabled}
              @click=${() => this._select(o.value)}
            >
              ${o.icon ? html`<ha-icon icon=${o.icon}></ha-icon>` : nothing}
              <span>${o.label}</span>
            </button>
          `
        )}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ultra-segmented': UltraSegmented;
  }
}
