/** Imported before the card so its ha-card is ours (a block, like HA's). */
// HA's <ha-card> is a block with the card chrome; the module demo never
// needed it, the full card does.
if (!customElements.get('ha-card')) {
  customElements.define(
    'ha-card',
    class extends HTMLElement {
      connectedCallback(): void {
        this.style.display = 'block';
        // HA's ha-card also sets its text colour from the theme.
        this.style.color = 'var(--primary-text-color)';
      }
    }
  );
}

