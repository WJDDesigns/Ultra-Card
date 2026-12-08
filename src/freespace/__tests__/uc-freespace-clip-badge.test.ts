import { describe, expect, it } from 'vitest';
import { invisibleBottomPadding } from '../uc-freespace-item';

function slotWith(style: string, shadow = true): HTMLElement {
  const slot = document.createElement('div');
  const outer = document.createElement('some-card');
  const card = document.createElement('ha-card');
  card.setAttribute('style', style);
  if (shadow) outer.attachShadow({ mode: 'open' }).appendChild(card);
  else outer.appendChild(card);
  slot.appendChild(outer);
  document.body.appendChild(slot);
  return slot;
}

describe('Cut off badge tolerance', () => {
  it('ignores the bottom padding of a see-through card (inside a shadow root)', () => {
    expect(invisibleBottomPadding(slotWith('background-color: transparent; padding: 16px'))).toBe(16);
    expect(invisibleBottomPadding(slotWith('background-color: rgba(0, 0, 0, 0); padding-bottom: 12px', false))).toBe(12);
  });

  it('keeps padding counted when the card box is visible', () => {
    expect(invisibleBottomPadding(slotWith('background-color: #222; padding: 16px'))).toBe(0);
    expect(invisibleBottomPadding(slotWith('background-color: transparent; border-bottom: 1px solid red; padding: 16px'))).toBe(0);
    expect(invisibleBottomPadding(slotWith('background-color: transparent; box-shadow: 0 2px 4px black; padding: 16px'))).toBe(0);
  });

  it('is zero without an ha-card', () => {
    expect(invisibleBottomPadding(document.createElement('div'))).toBe(0);
  });
});
