import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../uc-freespace-view-impl';
import type { UltraFreeSpaceViewImpl } from '../uc-freespace-view-impl';
import { parseViewLayoutStore } from '../uc-freespace-config';
import type { FreeSpaceCardLayout } from '../types';

const at = (x: number, y: number, z = 0): FreeSpaceCardLayout => ({ x, y, w: 320, h: 160, r: 0, z });

const hass = {
  locale: { language: 'en' },
  states: {
    'sensor.ultra_card_pro_cloud_authentication_status': {
      state: 'ok',
      attributes: { integration_version: '1.12.7' },
    },
  },
};

async function mount(cards: unknown[]) {
  const el = document.createElement('ultra-freespace-view-impl') as UltraFreeSpaceViewImpl;
  const lovelace: any = {
    editMode: true,
    config: { views: [{ type: 'custom:ultra-freespace-view', cards }] },
    saveConfig: vi.fn(async (next: any) => {
      lovelace.config = next;
      el.lovelace = { ...lovelace };
      el.cards = next.views[0].cards.map(() => document.createElement('div'));
    }),
  };
  (el as any).hass = hass;
  el.lovelace = lovelace;
  el.index = 0;
  el.cards = cards.map(() => document.createElement('div'));
  document.body.appendChild(el);
  await el.updateComplete;
  return { el: el as any, lovelace };
}

const key = (el: HTMLElement, k: string, opts: KeyboardEventInit = {}) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, composed: true, ...opts }));

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  document.body.innerHTML = '';
});

describe('FreeSpace editor shortcuts', () => {
  it('Ctrl+D duplicates the selection next to the original and selects the copies', async () => {
    const { el, lovelace } = await mount([
      { type: 'tile', entity: 'light.a', view_layout: at(0, 0, 1) },
      { type: 'tile', entity: 'light.b', view_layout: at(400, 0, 2) },
    ]);
    el._selection = [0];
    await el.updateComplete;
    key(el, 'd', { ctrlKey: true });
    await vi.waitFor(() => expect(lovelace.saveConfig).toHaveBeenCalledTimes(1));
    const cards = lovelace.config.views[0].cards;
    expect(cards).toHaveLength(3);
    expect(cards[2].entity).toBe('light.a');
    expect(parseViewLayoutStore(cards[2].view_layout).desktop).toMatchObject({ x: 16, y: 16, z: 3 });
    expect(el._selection).toEqual([2]);
  });

  it('Ctrl+C then Ctrl+V pastes the copied cards, also after a reload of the view', async () => {
    const first = await mount([{ type: 'tile', entity: 'light.a', view_layout: at(40, 40) }]);
    first.el._selection = [0];
    key(first.el, 'c', { ctrlKey: true });
    document.body.innerHTML = '';

    const { el, lovelace } = await mount([{ type: 'markdown', view_layout: at(500, 500) }]);
    key(el, 'v', { metaKey: true });
    await vi.waitFor(() => expect(lovelace.saveConfig).toHaveBeenCalledTimes(1));
    const cards = lovelace.config.views[0].cards;
    expect(cards[1].entity).toBe('light.a');
    expect(parseViewLayoutStore(cards[1].view_layout).desktop).toMatchObject({ x: 40, y: 40 });
  });

  it('Ctrl+X removes the cards and keeps them on the clipboard', async () => {
    const { el, lovelace } = await mount([
      { type: 'tile', entity: 'light.a', view_layout: at(0, 0) },
      { type: 'tile', entity: 'light.b', view_layout: at(400, 0) },
    ]);
    el._selection = [1];
    key(el, 'x', { ctrlKey: true });
    await vi.waitFor(() => expect(lovelace.saveConfig).toHaveBeenCalledTimes(1));
    expect(lovelace.config.views[0].cards.map((c: any) => c.entity)).toEqual(['light.a']);
    key(el, 'v', { ctrlKey: true });
    await vi.waitFor(() => expect(lovelace.saveConfig).toHaveBeenCalledTimes(2));
    expect(lovelace.config.views[0].cards.map((c: any) => c.entity)).toEqual(['light.a', 'light.b']);
  });

  it('? opens and Escape closes the shortcuts sheet', async () => {
    const { el } = await mount([{ type: 'tile', view_layout: at(0, 0) }]);
    key(el, '?');
    await el.updateComplete;
    expect(el.renderRoot.querySelector('.shortcuts')).not.toBeNull();
    key(el, 'Escape');
    await el.updateComplete;
    expect(el.renderRoot.querySelector('.shortcuts')).toBeNull();
  });
});

describe('FreeSpace Select several', () => {
  it('makes plain taps add cards to the selection', async () => {
    const { el } = await mount([
      { type: 'tile', view_layout: at(0, 0) },
      { type: 'tile', view_layout: at(400, 0) },
    ]);
    el._setMultiMode(true);
    el._selection = [0];
    // A tap on another card goes through the engine's click callback.
    el._engine._forceAdditive = true;
    el._engine._additive = true;
    el._engine._emitClick(1);
    expect(el._selection).toEqual([0, 1]);
    expect(el.hasAttribute('multi-select')).toBe(true);
  });
});

describe('FreeSpace layers panel', () => {
  it('lists cards top layer first and reorders them from the keyboard', async () => {
    const { el, lovelace } = await mount([
      { type: 'tile', name: 'Bottom', view_layout: at(0, 0, 0) },
      { type: 'tile', name: 'Top', view_layout: at(400, 0, 5) },
    ]);
    el._toggleLayers();
    await el.updateComplete;
    const names = [...el.renderRoot.querySelectorAll('.layer-name')].map((n: Element) => n.textContent);
    expect(names).toEqual(['Top', 'Bottom']);
    const grip = el.renderRoot.querySelectorAll('.layer-grip')[1] as HTMLElement;
    grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    await vi.waitFor(() => expect(lovelace.saveConfig).toHaveBeenCalled());
    const z = lovelace.config.views[0].cards.map((c: any) => parseViewLayoutStore(c.view_layout).desktop?.z);
    expect(z[0]).toBeGreaterThan(z[1]);
  });
});

describe('FreeSpace zoom', () => {
  it('zooms in steps and back to fit', async () => {
    const { el } = await mount([{ type: 'tile', view_layout: at(0, 0) }]);
    const before = el._scale;
    el._zoomBy(1.25);
    el._updateScale();
    expect(el._scale).toBeCloseTo(before * 1.25, 5);
    key(el, '0', { ctrlKey: true });
    el._updateScale();
    expect(el._scale).toBeCloseTo(before, 5);
  });
});

describe('FreeSpace hand tool', () => {
  it('H toggles the hand, and Select several turns it off', async () => {
    const { el } = await mount([{ type: 'tile', entity: 'light.a', view_layout: at(0, 0) }]);
    key(el, 'h');
    await el.updateComplete;
    expect(el._handMode).toBe(true);
    expect(el.hasAttribute('hand')).toBe(true);
    el._setMultiMode(true);
    await el.updateComplete;
    expect(el._handMode).toBe(false);
    expect(el.hasAttribute('hand')).toBe(false);
  });

  it('holding Space turns the hand on until it is released', async () => {
    const { el } = await mount([{ type: 'tile', entity: 'light.a', view_layout: at(0, 0) }]);
    key(el, ' ');
    await el.updateComplete;
    expect(el.hasAttribute('hand')).toBe(true);
    el.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, composed: true }));
    await el.updateComplete;
    expect(el.hasAttribute('hand')).toBe(false);
  });

  it('drags pan the page and never reach the cards', async () => {
    const { el } = await mount([{ type: 'tile', entity: 'light.a', view_layout: at(0, 0) }]);
    el._setHandMode(true);
    await el.updateComplete;
    const scroller = document.scrollingElement ?? document.documentElement;
    scroller.scrollTop = 0;
    const setTop = vi.spyOn(scroller, 'scrollTop', 'set');
    const artboard = el.shadowRoot.querySelector('.artboard') as HTMLElement;
    const reached = vi.fn();
    artboard.addEventListener('pointerdown', reached);
    const pe = (type: string, x: number, y: number) =>
      new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true, composed: true });
    artboard.dispatchEvent(pe('pointerdown', 100, 300));
    expect(reached).not.toHaveBeenCalled();
    expect(el.hasAttribute('panning')).toBe(true);
    window.dispatchEvent(pe('pointermove', 100, 250));
    expect(setTop).toHaveBeenCalledWith(50);
    window.dispatchEvent(pe('pointerup', 100, 250));
    expect(el.hasAttribute('panning')).toBe(false);
    setTop.mockRestore();
  });
});

describe('FreeSpace toolbar under the Home Assistant header', () => {
  it('sticks just below a fixed hui-root header', async () => {
    if (!customElements.get('hui-root')) {
      customElements.define('hui-root', class extends HTMLElement {});
    }
    const root = document.createElement('hui-root');
    const sr = root.attachShadow({ mode: 'open' });
    const header = document.createElement('div');
    header.className = 'header';
    header.style.position = 'fixed';
    header.getBoundingClientRect = () => ({ top: 0, bottom: 112, left: 0, right: 0, width: 0, height: 112, x: 0, y: 0, toJSON() {} }) as DOMRect;
    sr.appendChild(header);
    document.body.appendChild(root);
    const el = document.createElement('ultra-freespace-view-impl') as any;
    (el as any).hass = hass;
    el.lovelace = { editMode: true, config: { views: [{ cards: [] }] } };
    el.index = 0;
    el.cards = [];
    sr.appendChild(el);
    await el.updateComplete;
    el._measureHeader();
    expect(el.style.getPropertyValue('--uc-fs-sticky-top')).toBe('112px');
  });
});
