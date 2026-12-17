/**
 * UC Studio ships inside Ultra Card Connect's panel bundle, while the card
 * (editor, FreeSpace) ships on its own. Both say which Studio protocol they
 * speak; raise this number whenever Studio and the card need each other's
 * newer code (new FreeSpace commands, editor props, events).
 */
export const STUDIO_PROTOCOL = 2;

/** What the loaded card says about itself in window.customCards. */
export interface StudioCardInfo {
  loaded: boolean;
  version?: string | undefined;
  protocol: number;
}

/** Cards from before the protocol was published (3.14.7-beta9) speak 1. */
export function loadedCardInfo(): StudioCardInfo {
  const cards = (window as unknown as { customCards?: Array<Record<string, unknown>> }).customCards;
  const entry = Array.isArray(cards) ? cards.find(c => c?.type === 'ultra-card') : undefined;
  if (!entry && !customElements.get('ultra-card')) return { loaded: false, protocol: 0 };
  const protocol = typeof entry?.studioProtocol === 'number' ? entry.studioProtocol : 1;
  const version = typeof entry?.version === 'string' ? entry.version : undefined;
  return { loaded: true, version, protocol };
}

/** Which part is out of date, if any. */
export function studioMismatch(
  card: StudioCardInfo
): 'card-missing' | 'card-old' | 'studio-old' | null {
  if (!card.loaded) return 'card-missing';
  if (card.protocol < STUDIO_PROTOCOL) return 'card-old';
  if (card.protocol > STUDIO_PROTOCOL) return 'studio-old';
  return null;
}
