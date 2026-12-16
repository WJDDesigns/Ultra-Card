// Screen sizes every round runs on. Studio's own width is the window minus
// Home Assistant's sidebar (256px when docked; HA hides it under 870px).
export const DEVICES = {
  desktop: { width: 1600, height: 960, touch: false, label: 'Desktop' },
  laptop: { width: 1280, height: 800, touch: false, label: 'Laptop' },
  tablet: { width: 1024, height: 768, touch: true, label: 'Tablet (landscape)' },
  'tablet-portrait': { width: 820, height: 1180, touch: true, label: 'Tablet (portrait)' },
  phone: { width: 390, height: 844, touch: true, label: 'Phone' },
};
