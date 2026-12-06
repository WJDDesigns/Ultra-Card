import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant } from '../ha/types';
import type { CardModule } from '../types';
import { localize } from '../localize/localize';
import { getModuleRegistry } from '../modules/module-registry';
import { CORE_MANIFESTS, isProModule } from '../modules/module-manifest-data';
import { buildVariantSwitchUpdates, getModuleFamily } from '../modules/module-families';

/**
 * `<uc-module-variant-switcher>`: "Style" chips at the top of a module's General
 * tab for modules that belong to a family (Row / Column, Text, Clock, Weather,
 * View Background, Appliance, Batteries, 3D Printer). Picking a chip swaps the
 * module's `type` in place, keeping its id, name, logic, actions and design.
 *
 * Calls `onSwitch(updates)` with the partial update for the host's own update
 * path (top-level module, layout child or tabs child).
 */
@customElement('uc-module-variant-switcher')
export class UcModuleVariantSwitcher extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;
  @property({ attribute: false }) public module!: CardModule;
  @property({ attribute: false }) public isPro = false;
  @property({ attribute: false }) public onSwitch:
    | ((updates: Partial<CardModule>) => void)
    | undefined;

  @state() private _busyType: string | null = null;

  private async _switchTo(type: string): Promise<void> {
    if (!this.module || type === this.module.type || this._busyType) return;
    this._busyType = type;
    try {
      const registry = getModuleRegistry();
      await registry.ensureModuleLoaded(type);
      const fresh = registry.createDefaultModule(type, this.module.id, this.hass);
      if (!fresh) return;
      this.onSwitch?.(buildVariantSwitchUpdates(this.module, type, fresh));
    } catch (error) {
      console.error('[UltraCard] Style switch failed', error);
    } finally {
      this._busyType = null;
    }
  }

  protected override render() {
    const family = getModuleFamily(this.module?.type);
    if (!family) return nothing;
    const lang = this.hass?.locale?.language || 'en';
    return html`
      <div class="variant-row" role="radiogroup" aria-label=${family.title}>
        <span class="variant-label">${localize('editor.variant_switcher.style', lang, 'Style')}</span>
        <div class="chips">
          ${family.members.map(type => {
            const manifest = CORE_MANIFESTS.find(m => m.type === type);
            const pro = isProModule(manifest);
            const active = type === this.module.type;
            const locked = pro && !this.isPro && !active;
            return html`
              <button
                type="button"
                class="chip ${active ? 'active' : ''}"
                role="radio"
                aria-checked=${active ? 'true' : 'false'}
                ?disabled=${locked || this._busyType !== null}
                title=${locked
                  ? localize(
                      'editor.variant_switcher.pro_locked',
                      lang,
                      'Ultra Card Pro style'
                    )
                  : manifest?.description || ''}
                @click=${() => void this._switchTo(type)}
              >
                ${family.labels[type] || manifest?.title || type}
                ${pro ? html`<span class="pro">PRO</span>` : nothing}
              </button>
            `;
          })}
        </div>
      </div>
    `;
  }

  static override styles = css`
    :host {
      display: block;
      margin-bottom: 12px;
    }
    .variant-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .variant-label {
      font-size: 13px;
      font-weight: 600;
      color: var(--secondary-text-color);
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      border: 1px solid var(--divider-color, rgba(127, 127, 127, 0.35));
      background: transparent;
      color: var(--primary-text-color);
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .chip:hover:not([disabled]) {
      border-color: var(--primary-color);
    }
    .chip.active {
      background: var(--primary-color);
      border-color: var(--primary-color);
      color: var(--text-primary-color, #fff);
    }
    .chip[disabled] {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .pro {
      font-size: 10px;
      font-weight: 700;
      padding: 1px 5px;
      border-radius: 4px;
      background: linear-gradient(135deg, #f7b733, #fc4a1a);
      color: #fff;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    'uc-module-variant-switcher': UcModuleVariantSwitcher;
  }
}
