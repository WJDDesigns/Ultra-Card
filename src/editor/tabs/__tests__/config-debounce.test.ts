/** @vitest-environment jsdom */
import { describe, it, expect, beforeAll } from 'vitest';
import {
  mountLayoutTab,
  mockHass,
  baseUltraCardConfig,
  makeRow,
  makeColumn,
  loadAllCoreModules,
} from './layout-tab-harness';
import { getModuleRegistry } from '../../../modules/module-registry';

describe('layout-tab: config-changed debounce (audit E1)', () => {
  beforeAll(loadAllCoreModules);

  it('sends one config-changed for a burst of module edits', async () => {
    const reg = getModuleRegistry();
    const text = reg.createDefaultModule('text', 't1', mockHass)!;
    const el = await mountLayoutTab(
      baseUltraCardConfig({ rows: [makeRow('r1', [makeColumn('c1', [text])])] })
    );
    const anyEl = el as any;
    anyEl._selectedModule = { rowIndex: 0, columnIndex: 0, moduleIndex: 0 };
    let events = 0;
    el.addEventListener('config-changed', () => events++);
    for (let i = 0; i < 10; i++) {
      anyEl._updateModule({ text: `hello ${i}` });
      await new Promise(r => setTimeout(r, 20));
    }
    expect(events).toBe(0);
    await new Promise(r => setTimeout(r, 300));
    expect(events).toBe(1);
    expect(anyEl.config.layout.rows[0].columns[0].modules[0].text).toBe('hello 9');
  });
});

describe('layout-tab: parent stays in step while typing', () => {
  beforeAll(loadAllCoreModules);

  it('reports every local edit to the parent at once, without an HA event', async () => {
    const reg = getModuleRegistry();
    const text = reg.createDefaultModule('text', 't1', mockHass)!;
    const el = await mountLayoutTab(
      baseUltraCardConfig({ rows: [makeRow('r1', [makeColumn('c1', [text])])] })
    );
    const anyEl = el as any;
    anyEl._selectedModule = { rowIndex: 0, columnIndex: 0, moduleIndex: 0 };
    const local: any[] = [];
    let haEvents = 0;
    el.addEventListener('uc-layout-config-local', (e: Event) =>
      local.push((e as CustomEvent).detail.config)
    );
    el.addEventListener('config-changed', () => haEvents++);
    anyEl._updateModule({ text: 'a' });
    anyEl._updateModule({ text: 'ab' });
    expect(local).toHaveLength(2);
    expect(local[1]).toBe(anyEl.config);
    expect(local[1].layout.rows[0].columns[0].modules[0].text).toBe('ab');
    expect(haEvents).toBe(0);
  });

  it('a parent re-render no longer puts pre-burst text back', async () => {
    const reg = getModuleRegistry();
    const text = reg.createDefaultModule('text', 't1', mockHass)!;
    const start = baseUltraCardConfig({ rows: [makeRow('r1', [makeColumn('c1', [text])])] });
    const el = await mountLayoutTab(start);
    const anyEl = el as any;
    anyEl._selectedModule = { rowIndex: 0, columnIndex: 0, moduleIndex: 0 };
    // Stand-in for ultra-card-editor: holds what the tab reports and binds it back.
    let parentConfig = start;
    el.addEventListener('uc-layout-config-local', (e: Event) => {
      parentConfig = (e as CustomEvent).detail.config;
    });
    anyEl._updateModule({ text: 'typed' });
    // Lit re-assigns object bindings on every parent render.
    anyEl.config = parentConfig;
    expect(anyEl.config.layout.rows[0].columns[0].modules[0].text).toBe('typed');
  });
});
