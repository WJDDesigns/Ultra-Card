import { describe, it, expect, afterEach } from 'vitest';
import '../ultra-segmented';
import type { UltraSegmented, UltraSegmentedOption } from '../ultra-segmented';

afterEach(() => {
  document.body.innerHTML = '';
});

const OPTIONS: UltraSegmentedOption[] = [
  { value: 'ease', label: 'Sanft' },
  { value: 'ease-out', label: 'Sanft auslaufend' },
  { value: 'ease-in-out', label: 'Sanft an- und auslaufend' },
];

async function mount(props: Partial<UltraSegmented> = {}): Promise<UltraSegmented> {
  const el = document.createElement('ultra-segmented') as UltraSegmented;
  Object.assign(el, { options: OPTIONS, value: 'ease-out', label: 'Animationsverlauf' }, props);
  document.body.appendChild(el);
  await el.updateComplete;
  return el;
}

describe('ultra-segmented', () => {
  it('renders one button per option by default', async () => {
    const el = await mount();
    expect(el.shadowRoot!.querySelectorAll('.uc-seg-btn').length).toBe(3);
    expect(el.shadowRoot!.querySelector('select')).toBeNull();
  });

  it('renders a dropdown with the current value selected when dropdown is set', async () => {
    const el = await mount({ dropdown: true });
    const select = el.shadowRoot!.querySelector('select')!;
    expect(select).toBeTruthy();
    expect(el.shadowRoot!.querySelectorAll('.uc-seg-btn').length).toBe(0);
    expect(select.options.length).toBe(3);
    expect(select.value).toBe('ease-out');
  });

  it('fires value-changed when a dropdown option is picked', async () => {
    const el = await mount({ dropdown: true });
    let picked = '';
    el.addEventListener('value-changed', e => {
      picked = (e as CustomEvent<{ value: string }>).detail.value;
    });
    const select = el.shadowRoot!.querySelector('select')!;
    select.value = 'ease-in-out';
    select.dispatchEvent(new Event('change'));
    expect(picked).toBe('ease-in-out');
  });
});
