import { localize } from '../localize/localize';
import type { UltraSegmentedOption } from '../components/ultra-segmented';

/**
 * Name overlay positions for Camera and Camera Grid, laid out as a 3×3 grid
 * (render with columns = 3) so each button sits where the name will appear.
 */
export function cameraNamePositionOptions(lang: string): UltraSegmentedOption[] {
  const o = (value: string, key: string, fallback: string, icon: string) => ({
    value,
    label: localize(`editor.camera.name_position.options.${key}`, lang, fallback),
    icon,
  });
  return [
    o('top-left', 'top_left', 'Top left', 'mdi:arrow-top-left'),
    o('top-middle', 'top_middle', 'Top middle', 'mdi:arrow-up'),
    o('top-right', 'top_right', 'Top right', 'mdi:arrow-top-right'),
    o('middle-left', 'middle_left', 'Middle left', 'mdi:arrow-left'),
    o('center', 'center', 'Center', 'mdi:circle-medium'),
    o('middle-right', 'middle_right', 'Middle right', 'mdi:arrow-right'),
    o('bottom-left', 'bottom_left', 'Bottom left', 'mdi:arrow-bottom-left'),
    o('bottom-middle', 'bottom_middle', 'Bottom middle', 'mdi:arrow-down'),
    o('bottom-right', 'bottom_right', 'Bottom right', 'mdi:arrow-bottom-right'),
  ];
}
