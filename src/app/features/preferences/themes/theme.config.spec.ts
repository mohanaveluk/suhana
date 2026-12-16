import {
  DEFAULT_NAVIGATION_THEME_ID, LEGACY_THEME_ID_MAP, NAVIGATION_THEMES, NAVIGATION_THEME_IDS,
  getNavigationTheme, isNavigationThemeId, normalizeNavigationThemeId, themeContrastPairs,
} from './theme.config';
import { contrast } from './color.utils';

describe('navigation theme config', () => {
  it('defines the 18 themes (Aurora Classic + 10 signature + 7 classic) with unique ids, Aurora Classic first (default)', () => {
    expect(NAVIGATION_THEME_IDS).toEqual([
      'aurora-classic', 'aurora-signature', 'sapphire-elegance', 'turquoise-royale', 'lavender-romance', 'blush-celebration',
      'emerald-luxe', 'midnight-sapphire', 'champagne-luxe', 'peacock-heritage', 'obsidian-silver',
      'royal-plum', 'rosewood-elegance', 'emerald-heritage', 'peacock-teal', 'terracotta-grace', 'midnight-royal', 'mocha-champagne',
    ]);
    expect(new Set(NAVIGATION_THEME_IDS).size).toBe(18);
    expect(DEFAULT_NAVIGATION_THEME_ID).toBe('aurora-classic');
  });

  it('every theme has a complete, distinct light AND dark palette of 6-digit hex values', () => {
    for (const t of NAVIGATION_THEMES) {
      expect(Object.keys(t.light).sort()).toEqual(Object.keys(t.dark).sort());
      for (const v of [...Object.values(t.light), ...Object.values(t.dark)]) expect(v).toMatch(/^#[0-9A-F]{6}$/);
      expect(t.dark.navigationBg).not.toBe(t.light.navigationBg);
      expect(t.dark.surface).not.toBe(t.light.surface);
    }
  });

  it('navigation colours are genuinely different families (no duplicates)', () => {
    expect(new Set(NAVIGATION_THEMES.map((t) => t.light.navigationBg)).size).toBe(18);
  });

  it.each(NAVIGATION_THEMES.map((t) => [t.id, t] as const))('%s meets WCAG contrast for every pair, both modes', (_id, theme) => {
    const failures = themeContrastPairs(theme)
      .map((p) => ({ ...p, ratio: contrast(p.fg, p.bg) }))
      .filter((p) => p.ratio < p.min)
      .map((p) => `${p.name}: ${p.ratio.toFixed(2)} < ${p.min}`);
    expect(failures).toEqual([]);
  });

  it('keeps the classic themes with their original light colours', () => {
    const plum = getNavigationTheme('royal-plum');
    expect(plum.id).toBe('royal-plum');
    expect(plum.light).toMatchObject({ navigationBg: '#48213D', headerBg: '#FBF7F2', accent: '#C5A16A', activeNavText: '#30152A', hoverBg: '#603451' });
    expect(normalizeNavigationThemeId('midnight-royal')).toBe('midnight-royal');
    for (const next of Object.values(LEGACY_THEME_ID_MAP)) expect(isNavigationThemeId(next)).toBe(true);
  });

  it('Aurora Classic uses the original brand colours', () => {
    expect(getNavigationTheme('aurora-classic').light).toMatchObject({ navigationBg: '#800020', icon: '#B76E79', accent: '#C9A84C', pageBg: '#FDF8F4', textPrimary: '#3D2C2E', textSecondary: '#6B5557' });
  });

  it('unknown values resolve to the default', () => {
    expect(getNavigationTheme('neon-green').id).toBe('aurora-classic');
    expect(getNavigationTheme(null).id).toBe('aurora-classic');
    expect(isNavigationThemeId('#641D38')).toBe(false);
  });
});
