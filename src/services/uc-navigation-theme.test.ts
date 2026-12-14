import { describe, it, expect } from 'vitest';
import { ucNavigationService } from './uc-navigation-service';
import { ucThemeService } from './uc-theme-service';

const themeVars = (config: unknown): string =>
  (ucNavigationService as unknown as { themeStyleVars: (c: unknown) => string }).themeStyleVars(
    config
  );

describe('navigation dock follows the card theme', () => {
  it("puts a pinned theme's palette, font and border on the dock", () => {
    // Green Terminal by night: phosphor on black.
    ucThemeService.setDarkMode(true);
    const css = themeVars({ type: 'custom:ultra-card', uc_theme: 'green_terminal' });
    expect(css).toContain('--card-background-color:#050a06;');
    expect(css).toContain('--primary-color:#33ff66;');
    expect(css).toContain('--rgb-primary-color:51, 255, 102;');
    expect(css).toMatch(/font-family:[^;]*monospace;/);
    expect(css).toContain('--navbar-border-color:rgba(51, 255, 102, 0.35);');
    // Card internals stay on the card.
    expect(css).not.toContain('--uc-');
    // By day the dock follows the pale green paper version.
    ucThemeService.setDarkMode(false);
    const day = themeVars({ type: 'custom:ultra-card', uc_theme: 'green_terminal' });
    expect(day).toContain('--card-background-color:#eef5ea;');
    expect(day).toContain('--primary-color:#0d6b2b;');
  });

  it('leaves HA colours alone without a theme', () => {
    expect(themeVars({ type: 'custom:ultra-card', uc_theme: 'none' })).toBe('');
    expect(themeVars({ type: 'custom:ultra-card', uc_theme: 'ha_native' })).toBe('');
    expect(themeVars(undefined)).toBe('');
  });
});
