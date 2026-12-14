import { describe, it, expect, beforeEach } from 'vitest';
import {
  AUTO_SCROLL_DEG_PER_PX,
  AUTO_SCROLL_MAX_STEP,
  autoPointerOffset,
  autoTiltOffset,
  angleFromPoint,
  fixedLight,
  resolveQuality,
  sunLight,
  ucLightSourceService,
} from './uc-light-source-service';
import { LIQUID_GLASS_THEME, METALLIC_THEME } from '../themes/builtin-themes';
import { sanitizeThemeDefinition, scanThemeCss } from '../themes/uc-theme-validate';

const root = () => document.documentElement.style;

describe('uc-light-source-service', () => {
  beforeEach(() => ucLightSourceService._resetForTests());

  it('maps a light position to a rim gradient angle that starts at the light', () => {
    expect(angleFromPoint(0, 0)).toBe(135); // top-left
    expect(angleFromPoint(50, 0)).toBe(180); // overhead
    expect(angleFromPoint(100, 0)).toBe(225); // top-right
    expect(angleFromPoint(0, 50)).toBe(90); // from the left
  });

  it('fixed 135deg reproduces the old top-left specular', () => {
    const l = fixedLight(135);
    expect(l.angle).toBe(135);
    expect(l.x).toBeLessThan(15);
    expect(l.y).toBeLessThan(15);
    expect(l.intensity).toBe(1);
  });

  it('follows the sun: east in the morning, overhead at noon, west in the evening', () => {
    const morning = sunLight(100, 15);
    const noon = sunLight(180, 60);
    const evening = sunLight(265, 10);
    expect(morning.x).toBeLessThan(20);
    expect(noon.x).toBe(50);
    expect(noon.y).toBe(0);
    expect(noon.angle).toBe(180);
    expect(evening.x).toBeGreaterThan(80);
    // Low sun is warm, high sun is white.
    expect(evening.rgb[2]).toBeLessThan(200);
    expect(noon.rgb).toEqual([255, 255, 255]);
  });

  it('is a dim cool moon at night and dims for cloudy weather', () => {
    const night = sunLight(0, -30);
    expect(night.intensity).toBeLessThan(0.5);
    expect(night.rgb[2]).toBeGreaterThan(night.rgb[0]);
    expect(sunLight(180, 60, 'rainy').intensity).toBeLessThan(sunLight(180, 60, 'sunny').intensity);
  });

  it('falls back to the fixed light when sun attributes are missing', () => {
    expect(sunLight(undefined, undefined).angle).toBe(135);
  });

  it('writes the shared light on <html> and removes it when the last card leaves', () => {
    const card = {};
    ucLightSourceService.register(card, { source: 'fixed', angle: 200, quality: 'full' }, false);
    ucLightSourceService._flushForTests();
    expect(root().getPropertyValue('--uc-light-angle')).toBe('200deg');
    expect(root().getPropertyValue('--uc-lg-backdrop')).toBe('');
    ucLightSourceService.unregister(card);
    ucLightSourceService._flushForTests();
    expect(root().getPropertyValue('--uc-light-angle')).toBe('');
  });

  it('gates moving light behind Pro', () => {
    const card = {};
    ucLightSourceService.register(card, { source: 'sun', quality: 'auto' }, false);
    expect(ucLightSourceService.active?.source).toBe('fixed');
    ucLightSourceService.register(card, { source: 'sun', quality: 'auto' }, true);
    expect(ucLightSourceService.active?.source).toBe('sun');
  });

  it('uses the sun from hass', () => {
    const card = {};
    ucLightSourceService.register(card, { source: 'sun', quality: 'full' }, true);
    ucLightSourceService.setHass({
      states: { 'sun.sun': { state: 'above_horizon', attributes: { azimuth: 180, elevation: 60 } } },
    } as any);
    ucLightSourceService._flushForTests();
    expect(root().getPropertyValue('--uc-light-angle')).toBe('180deg');
    expect(root().getPropertyValue('--uc-light-x')).toBe('50%');
  });

  it('a moving source wins over fixed when cards disagree', () => {
    ucLightSourceService.register({}, { source: 'fixed', quality: 'auto' }, true);
    ucLightSourceService.register({}, { source: 'pointer', quality: 'auto' }, true);
    expect(ucLightSourceService.active?.source).toBe('pointer');
  });

  it('matte turns blur and refraction off and thickens the tint', () => {
    expect(resolveQuality('matte')).toEqual({ matte: true, refract: false });
    expect(resolveQuality('full')).toEqual({ matte: false, refract: true });
    ucLightSourceService.register({}, { source: 'fixed', quality: 'matte' }, false);
    ucLightSourceService._flushForTests();
    expect(root().getPropertyValue('--uc-lg-backdrop')).toBe('none');
    expect(root().getPropertyValue('--uc-lg-card-filter')).toBe('none');
    expect(root().getPropertyValue('--uc-lg-matte-tint')).toContain('rgba');
  });
});

describe('auto light (Metallic)', () => {
  beforeEach(() => ucLightSourceService._resetForTests());

  it('is free, and writes only the light, not the glass variables', () => {
    ucLightSourceService.register({}, { source: 'auto', angle: 135, quality: 'auto', glass: false }, false);
    ucLightSourceService._flushForTests();
    expect(ucLightSourceService.active?.source).toBe('auto');
    expect(root().getPropertyValue('--uc-light-angle')).toBe('135deg');
    expect(root().getPropertyValue('--uc-lg-card-filter')).toBe('');
    expect(root().getPropertyValue('--uc-lg-backdrop')).toBe('');
  });

  it('keeps the glass settings from a glass card on the same page', () => {
    ucLightSourceService.register({}, { source: 'fixed', angle: 135, quality: 'matte' }, false);
    ucLightSourceService.register({}, { source: 'auto', angle: 135, quality: 'auto', glass: false }, false);
    ucLightSourceService._flushForTests();
    expect(ucLightSourceService.active?.source).toBe('auto');
    expect(ucLightSourceService.active?.quality).toBe('matte');
    expect(root().getPropertyValue('--uc-lg-backdrop')).toBe('none');
  });

  it('turns gently: small offsets for mouse and tilt, a capped step per scroll', () => {
    expect(autoPointerOffset(50, 50)).toBe(0);
    expect(Math.abs(autoPointerOffset(100, 100))).toBeLessThanOrEqual(75);
    expect(Math.abs(autoTiltOffset(90, 90))).toBeLessThanOrEqual(100);
    // A 1000 px scroll turns the light about 30 degrees, never more than 3 per event.
    expect(1000 * AUTO_SCROLL_DEG_PER_PX).toBeLessThanOrEqual(30);
    expect(AUTO_SCROLL_MAX_STEP).toBeLessThanOrEqual(3);
  });

  it('Metallic declares its moving light and reads the light in its CSS', () => {
    expect(METALLIC_THEME.tokens.light_motion).toBeTruthy();
    expect(METALLIC_THEME.tokens.light).toBeUndefined();
    expect(METALLIC_THEME.css).toContain('var(--uc-light-angle, 135deg)');
    expect(METALLIC_THEME.dark?.css).toContain('var(--uc-light-angle, 135deg)');
  });
});

describe('Liquid Glass theme reads the shared light', () => {
  it('declares light and uses the light variables with the old values as fallbacks', () => {
    expect(LIQUID_GLASS_THEME.tokens.light).toEqual({ angle: 135 });
    const css = LIQUID_GLASS_THEME.css!;
    expect(css).toContain('var(--uc-light-angle, 135deg)');
    expect(css).toContain('var(--uc-light-x, 8%) var(--uc-light-y, 0%)');
    expect(css).toContain('var(--uc-lg-tint, var(--uc-lg-matte-tint,');
    expect(css).toContain('var(--uc-lg-backdrop, blur(var(--uc-lg-blur, 10px)) saturate(150%))');
  });

  it('keeps the light token through validation', () => {
    const { theme } = sanitizeThemeDefinition({
      id: 'x',
      name: 'X',
      version: 1,
      tokens: { surface: 'glass', radius: 10, light: { angle: 90 } },
    });
    expect(theme?.tokens.light).toEqual({ angle: 90 });
  });

  it('still passes the theme CSS scanner', () => {
    expect(scanThemeCss(LIQUID_GLASS_THEME.css).ok).toBe(true);
  });
});

describe('lgRefractionUrls', () => {
  it('sizes the filter frost from the blur setting and returns null when off', async () => {
    const { lgRefractionUrls } = await import('../themes/uc-liquid-glass-filter');
    expect(lgRefractionUrls('off', 10)).toBeNull();
    const soft = decodeURIComponent(lgRefractionUrls('normal', 4)!.card);
    const def = decodeURIComponent(lgRefractionUrls('normal')!.card);
    expect(soft).toMatch(/stdDeviation=%222%22|stdDeviation="2"/);
    expect(def).toMatch(/stdDeviation=%225%22|stdDeviation="5"/);
    expect(lgRefractionUrls('normal', 4)).toBe(lgRefractionUrls('normal', 4));
  });
});
