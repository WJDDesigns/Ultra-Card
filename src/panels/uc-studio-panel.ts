/**
 * UC Studio - its own Home Assistant sidebar page (address /uc-studio).
 *
 * Lives in the same bundle as the Hub page, so Connect registers two sidebar
 * entries that load one file: "Ultra Card" (the Hub) and "UC Studio".
 */
import { LitElement, html, css, nothing } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { HomeAssistant } from '../ha/types';
import { reportChunkLoadFailure } from '../utils/uc-chunk-load-error';

export const STUDIO_PANEL_PATH = '/uc-studio';

class UcStudioPanel extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ type: Boolean }) public narrow = false;

  /** A dashboard is open: the workspace takes the whole page. */
  @state() private _open = false;
  @state() private _ready = false;
  @state() private _failed = false;

  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      height: 100vh;
      height: var(--uc-studio-fit, 100dvh);
      box-sizing: border-box;
      overflow: hidden;
      overscroll-behavior: none;
      background: var(--primary-background-color);
      color: var(--primary-text-color);
    }
    header {
      flex-shrink: 0;
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 60px;
      padding: 12px 24px 10px;
      box-sizing: border-box;
    }
    :host([narrow]) header {
      min-height: 56px;
      padding: 8px 12px 8px 8px;
      gap: 8px;
    }
    .menu {
      width: 44px;
      height: 44px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 0;
      border-radius: 50%;
      background: none;
      color: inherit;
      cursor: pointer;
    }
    .mark {
      width: 36px;
      height: 36px;
      flex-shrink: 0;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #fff;
      background: linear-gradient(
        135deg,
        var(--primary-color),
        color-mix(in srgb, var(--primary-color) 60%, var(--accent-color, #000))
      );
      --mdc-icon-size: 20px;
    }
    h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
      letter-spacing: -0.01em;
    }
    .body {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 8px 24px 24px;
      box-sizing: border-box;
    }
    :host([narrow]) .body {
      padding: 4px 12px 16px;
    }
    .body.open {
      overflow: hidden;
      padding: 0;
    }
    .body.open > uc-studio {
      height: 100%;
    }
    .note {
      padding: 32px 0;
      color: var(--secondary-text-color);
    }
  `;

  /**
   * Fit exactly into what the screen shows. 100dvh is the whole window, but the
   * Companion app on a phone puts HA below the status bar (safe area), so a
   * 100dvh page is taller than the room left and the whole page scrolls: the
   * top bar slides away to reach the bottom bar. Measure the real room instead.
   */
  private _fitFrame = 0;
  private _fit = (): void => {
    cancelAnimationFrame(this._fitFrame);
    this._fitFrame = requestAnimationFrame(() => {
      if (!this.isConnected) return;
      const view = window.visualViewport?.height || window.innerHeight;
      const top = this.getBoundingClientRect().top + (window.scrollY || 0);
      let room = Math.max(320, Math.round(view - Math.max(0, top)));
      this.style.setProperty('--uc-studio-fit', `${room}px`);
      // Whatever still makes the page scroll (padding below us) comes off too.
      const doc = document.scrollingElement || document.documentElement;
      const extra = doc.scrollHeight - Math.round(view);
      if (extra > 0 && extra < room / 2) {
        room -= extra;
        this.style.setProperty('--uc-studio-fit', `${room}px`);
      }
      if (window.scrollY) window.scrollTo(0, 0);
    });
  };

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('resize', this._fit);
    window.visualViewport?.removeEventListener('resize', this._fit);
    window.removeEventListener('orientationchange', this._fit);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('resize', this._fit);
    window.visualViewport?.addEventListener('resize', this._fit);
    window.addEventListener('orientationchange', this._fit);
    this._fit();
    window.setTimeout(this._fit, 400);
    if (this._ready) return;
    import(/* webpackChunkName: "studio" */ '../studio/uc-studio')
      .then(() => {
        this._ready = true;
      })
      .catch((err: unknown) => {
        this._failed = true;
        reportChunkLoadFailure(err, 'studio');
      });
  }

  private _toggleSidebar(): void {
    this.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true }));
  }

  override render() {
    return html`
      ${
        this._open
          ? nothing
          : html`
              <header>
                ${
                  this.narrow
                    ? html`
                        <button
                          class="menu"
                          @click=${this._toggleSidebar}
                          aria-label="Toggle sidebar"
                        >
                          <ha-icon icon="mdi:menu"></ha-icon>
                        </button>
                      `
                    : nothing
                }
                <div class="mark" aria-hidden="true">
                  <ha-icon icon="mdi:pencil-ruler"></ha-icon>
                </div>
                <h1>UC Studio</h1>
              </header>
            `
      }
      <div class="body ${this._open ? 'open' : ''}">
        ${
          this._ready
            ? html`<uc-studio
                .hass=${this.hass}
                @studio-open-changed=${(e: CustomEvent<{ open: boolean }>) => {
                  this._open = !!e.detail?.open;
                  this._fit();
                }}
              ></uc-studio>`
            : html`<div class="note" aria-busy=${this._failed ? 'false' : 'true'}>
                ${this._failed ? 'UC Studio could not load. Reload the page to try again.' : 'Loading…'}
              </div>`
        }
      </div>
    `;
  }
}

if (!customElements.get('uc-studio-panel')) {
  customElements.define('uc-studio-panel', UcStudioPanel);
}

declare global {
  interface HTMLElementTagNameMap {
    'uc-studio-panel': UcStudioPanel;
  }
}
