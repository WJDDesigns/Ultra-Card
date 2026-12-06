/**
 * Module selector popup shell: overlay, header, tab bar, and slot for body.
 * Lazy-loaded when "Add Module" is opened to reduce initial layout-tab bundle.
 */
import { LitElement, html, css, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { ucDialog } from '../utils/uc-dialog-directive';
import { localize, uiLanguage } from '../localize/localize';

export type ModuleSelectorTab = 'modules' | 'cards' | 'presets' | 'smart' | 'favorites';

@customElement('uc-module-selector-shell')
export class UcModuleSelectorShell extends LitElement {
  @property({ type: Boolean }) isAddingToLayoutModule = false;
  @property() activeTab: ModuleSelectorTab = 'modules';

  @state() private _dragState: {
    isDragging: boolean;
    startX: number;
    startY: number;
    initialLeft: number;
    initialTop: number;
  } = { isDragging: false, startX: 0, startY: 0, initialLeft: 0, initialTop: 0 };

  @state() private _resizeState: {
    active: boolean;
    startY: number;
    startHeight: number;
  } = { active: false, startY: 0, startHeight: 0 };

  private _popupEl: HTMLElement | null = null;
  private _boundDragMove = (e: MouseEvent) => this._onDragMove(e);
  private _boundDragEnd = () => this._onDragEnd();
  private _boundResizeMove = (e: MouseEvent) => this._onResizeMove(e);
  private _boundResizeEnd = () => this._onResizeEnd();

  static override styles = css`
    .module-selector-popup {
      position: fixed;
      inset: 0;
      z-index: 10000;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      /*
       * The popup is promoted into the top layer at runtime via the Popover
       * API (see _enterTopLayer below). Top-layer elements have their
       * containing block reset to the viewport, which is what makes the
       * picker render correctly even when an ancestor (e.g. HA's edit
       * dialog surface) has a transform/filter/contain that would normally
       * trap position: fixed. The rules below neutralize the UA stylesheet
       * defaults that get applied once the [popover] attribute is present.
       */
      margin: 0;
      border: 0;
      padding: 0;
      background: transparent;
      color: inherit;
      width: auto;
      height: auto;
      max-width: none;
      max-height: none;
      overflow: visible;
    }
    .module-selector-popup > * {
      pointer-events: auto;
    }
    .popup-overlay {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.4);
      pointer-events: auto;
      cursor: default;
    }
    .selector-content {
      position: absolute;
      display: flex;
      flex-direction: column;
      width: min(90vw, 720px);
      max-height: min(85vh, 700px);
      background: var(--card-background-color, #fff);
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      overflow: hidden;
      pointer-events: auto;
    }
    .selector-content.popup-dragging {
      cursor: grabbing;
    }
    .selector-header-wrapper {
      flex-shrink: 0;
    }
    .selector-header {
      padding: 16px;
      cursor: grab;
      user-select: none;
    }
    .selector-header:active {
      cursor: grabbing;
    }
    .selector-header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .selector-header h3 {
      margin: 0;
      font-size: 18px;
      font-weight: 600;
    }
    .close-button {
      background: none;
      border: none;
      font-size: 24px;
      line-height: 1;
      cursor: pointer;
      padding: 4px;
      color: var(--secondary-text-color);
    }
    .close-button:hover {
      color: var(--primary-text-color);
    }
    .selector-subtitle {
      margin: 8px 0 0 0;
      font-size: 12px;
      color: var(--secondary-text-color);
    }
    .module-selector-tabs {
      display: flex;
      gap: 4px;
      padding: 0 16px 12px;
    }
    .tab-button {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 10px 12px;
      border: 1px solid var(--divider-color, rgba(0,0,0,0.12));
      border-radius: 8px;
      background: var(--card-background-color);
      cursor: pointer;
      font-size: 13px;
      font-weight: 500;
      font-family: inherit;
    }
    .tab-button:hover {
      background: var(--secondary-background-color);
    }
    .tab-button.active {
      border-color: var(--primary-color);
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.08);
      color: var(--primary-color);
    }
    .tab-button ha-icon {
      --mdc-icon-size: 18px;
    }
    .selector-body {
      flex: 1;
      overflow-y: auto;
      padding: 0 16px 16px;
      min-height: 200px;
    }
    .resize-handle {
      flex-shrink: 0;
      height: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: ns-resize;
      background: var(--secondary-background-color, #f5f5f5);
      color: var(--secondary-text-color);
    }
    .resize-handle ha-icon {
      --mdc-icon-size: 16px;
    }

    /* Phones: open as a bottom sheet that uses the whole width and nearly the
       whole height, with a compact header, instead of a small floating box. */
    @media (max-width: 600px) {
      .module-selector-popup {
        align-items: flex-end;
      }
      .popup-overlay {
        background: rgba(0, 0, 0, 0.55);
      }
      .selector-content {
        left: 0 !important;
        right: 0;
        top: auto !important;
        bottom: 0;
        width: 100%;
        height: 92vh;
        height: 92dvh;
        max-height: 92dvh !important;
        border-radius: 16px 16px 0 0;
        padding-bottom: env(safe-area-inset-bottom, 0px);
        box-sizing: border-box;
      }
      .selector-header {
        padding: 8px 12px 8px 16px;
        cursor: default;
      }
      .selector-header::before {
        content: '';
        display: block;
        width: 36px;
        height: 4px;
        margin: 0 auto 6px;
        border-radius: 2px;
        background: var(--divider-color, rgba(127, 127, 127, 0.4));
      }
      .selector-header h3 {
        font-size: 17px;
      }
      .close-button {
        width: 40px;
        height: 40px;
        font-size: 28px;
      }
      .module-selector-tabs {
        padding: 0 12px 8px;
      }
      .tab-button {
        padding: 8px 6px;
        gap: 5px;
      }
      .tab-button ha-icon {
        --mdc-icon-size: 16px;
      }
      .selector-body {
        padding: 0 12px 12px;
      }
      .resize-handle {
        display: none;
      }
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) this._enterTopLayer();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener('mousemove', this._boundDragMove);
    document.removeEventListener('mouseup', this._boundDragEnd);
    document.removeEventListener('mousemove', this._boundResizeMove);
    document.removeEventListener('mouseup', this._boundResizeEnd);
  }

  override firstUpdated(changedProperties: PropertyValues): void {
    super.firstUpdated(changedProperties);
    this._enterTopLayer();
  }

  /**
   * Promote the popup into the browser's top layer via the Popover API so
   * `position: fixed; inset: 0;` is resolved against the viewport instead of
   * any ancestor that has established a containing block (transform, filter,
   * perspective, will-change, contain). Without this, HA's edit-dialog
   * surface clips the picker against the form pane on iPad — see
   * https://developer.mozilla.org/en-US/docs/Web/CSS/Containing_block.
   *
   * Browsers without Popover API support (Safari < 17) silently fall back
   * to the previous in-flow rendering, which is no worse than today.
   */
  private _enterTopLayer(): void {
    const popup = this.shadowRoot?.querySelector<HTMLElement>('.module-selector-popup');
    if (!popup) return;
    const showPopover = (popup as HTMLElement & { showPopover?: () => void }).showPopover;
    if (typeof showPopover !== 'function') return;
    if (!popup.hasAttribute('popover')) popup.setAttribute('popover', 'manual');
    try {
      if (!popup.matches(':popover-open')) showPopover.call(popup);
    } catch {
      popup.removeAttribute('popover');
    }
  }

  private _dispatchClose(): void {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  private _dispatchTabChange(tab: ModuleSelectorTab): void {
    this.dispatchEvent(
      new CustomEvent('tab-change', {
        detail: { tab },
        bubbles: true,
        composed: true,
      })
    );
  }

  private _startDrag(e: MouseEvent): void {
    // Phones show the picker as a fixed bottom sheet; dragging it would just
    // knock it off the bottom edge (iOS fires mousedown on every tap).
    if (window.matchMedia?.('(max-width: 600px)').matches) return;
    this._popupEl = (e.target as HTMLElement).closest('.selector-content') as HTMLElement;
    if (!this._popupEl) return;
    e.preventDefault();
    const rect = this._popupEl.getBoundingClientRect();
    this._popupEl.style.marginLeft = '0';
    this._popupEl.style.marginTop = '0';
    this._popupEl.style.left = `${rect.left}px`;
    this._popupEl.style.top = `${rect.top}px`;
    this._dragState = {
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      initialLeft: rect.left,
      initialTop: rect.top,
    };
    document.addEventListener('mousemove', this._boundDragMove);
    document.addEventListener('mouseup', this._boundDragEnd);
    this._popupEl.classList.add('popup-dragging');
  }

  private _onDragMove(e: MouseEvent): void {
    if (!this._dragState.isDragging || !this._popupEl?.isConnected) {
      this._onDragEnd();
      return;
    }
    const dx = e.clientX - this._dragState.startX;
    const dy = e.clientY - this._dragState.startY;
    const newLeft = this._dragState.initialLeft + dx;
    const newTop = this._dragState.initialTop + dy;
    const maxLeft = window.innerWidth - this._popupEl.offsetWidth;
    const maxTop = window.innerHeight - this._popupEl.offsetHeight;
    this._popupEl.style.left = `${Math.max(0, Math.min(newLeft, maxLeft))}px`;
    this._popupEl.style.top = `${Math.max(0, Math.min(newTop, maxTop))}px`;
  }

  private _onDragEnd(): void {
    this._popupEl?.classList.remove('popup-dragging');
    this._popupEl = null;
    this._dragState = { isDragging: false, startX: 0, startY: 0, initialLeft: 0, initialTop: 0 };
    document.removeEventListener('mousemove', this._boundDragMove);
    document.removeEventListener('mouseup', this._boundDragEnd);
  }

  private _startResize(e: MouseEvent): void {
    const popup = (e.target as HTMLElement).closest('.selector-content') as HTMLElement;
    if (!popup) return;
    e.preventDefault();
    e.stopPropagation();
    this._resizeState = {
      active: true,
      startY: e.clientY,
      startHeight: popup.offsetHeight,
    };
    document.addEventListener('mousemove', this._boundResizeMove);
    document.addEventListener('mouseup', this._boundResizeEnd);
  }

  private _onResizeMove(e: MouseEvent): void {
    if (!this._resizeState.active) return;
    const popup = this.shadowRoot?.querySelector('.selector-content') as HTMLElement;
    if (!popup) return;
    const dy = e.clientY - this._resizeState.startY;
    const newHeight = Math.max(200, this._resizeState.startHeight + dy);
    popup.style.maxHeight = `${newHeight}px`;
  }

  private _onResizeEnd(): void {
    this._resizeState = { active: false, startY: 0, startHeight: 0 };
    document.removeEventListener('mousemove', this._boundResizeMove);
    document.removeEventListener('mouseup', this._boundResizeEnd);
  }

  override render() {
    return html`
      <div class="module-selector-popup">
        <div
          class="popup-overlay"
          @click=${this._dispatchClose}
        ></div>
        <div
          class="selector-content draggable-popup"
          id="module-selector-popup"
          ${ucDialog(() => this._dispatchClose())}
        >
          <div class="selector-header-wrapper">
            <div
              class="selector-header"
              @mousedown=${(e: MouseEvent) => this._startDrag(e)}
            >
              <div class="selector-header-top">
                <h3>${localize('editor.ui.module_selector_shell.add_module', uiLanguage(), 'Add Module')}</h3>
                <button
                  class="close-button"
                  title=${localize('editor.ui.module_selector_shell.close', uiLanguage(), 'Close')}
                  @mousedown=${(e: Event) => e.stopPropagation()}
                  @click=${this._dispatchClose}
                >
                  ×
                </button>
              </div>
              ${this.isAddingToLayoutModule
                ? html`<p class="selector-subtitle">
                    ${localize('editor.ui.module_selector_shell.adding_to_layout_module_content_modules', uiLanguage(), 'Adding to layout module (content modules and layout modules allowed up to 2 levels deep)')}
                  </p>`
                : ''}
            </div>
            <div class="module-selector-tabs">
              <button
                class="tab-button ${this.activeTab === 'modules' || this.activeTab === 'cards'
                  ? 'active'
                  : ''}"
                @click=${() => this._dispatchTabChange('modules')}
              >
                <ha-icon icon="mdi:puzzle"></ha-icon>
                <span>${localize('editor.ui.module_selector_shell.modules', uiLanguage(), 'Modules')}</span>
              </button>
              <button
                class="tab-button ${this.activeTab === 'presets' || this.activeTab === 'favorites'
                  ? 'active'
                  : ''}"
                @click=${() => this._dispatchTabChange('presets')}
              >
                <ha-icon icon="mdi:palette"></ha-icon>
                <span>${localize('editor.ui.module_selector_shell.presets', uiLanguage(), 'Presets')}</span>
              </button>
              <button
                class="tab-button ${this.activeTab === 'smart' ? 'active' : ''}"
                @click=${() => this._dispatchTabChange('smart')}
              >
                <ha-icon icon="mdi:brain"></ha-icon>
                <span>${localize('editor.ui.module_selector_shell.smart', uiLanguage(), 'Smart')}</span>
              </button>
            </div>
          </div>
          <div class="selector-body">
            <slot></slot>
          </div>
          <div
            class="resize-handle"
            @mousedown=${(e: MouseEvent) => this._startResize(e)}
            title=${localize('editor.ui.module_selector_shell.drag_to_resize', uiLanguage(), 'Drag to resize')}
          >
            <ha-icon icon="mdi:resize-bottom-right"></ha-icon>
          </div>
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'uc-module-selector-shell': UcModuleSelectorShell;
  }
}
