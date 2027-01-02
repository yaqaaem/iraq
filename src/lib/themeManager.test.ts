import { describe, expect, it } from 'vitest';
import {
  COLOR_PALETTES,
  DEFAULT_COLOR_PALETTE,
  DEFAULT_FONT_FAMILY,
  DEFAULT_VISUAL_THEME,
  FONT_FAMILIES,
  VISUAL_THEMES,
  getColorPaletteDefinition,
  getFontFamilyDefinition,
  getNextVisualTheme,
  getVisualThemeDefinition,
  isValidColorPalette,
  isValidFontFamily,
  isValidVisualTheme,
  normalizeColorPalette,
  normalizeFontFamily,
  normalizeVisualTheme,
} from './themeManager';

describe('themeManager (decoupled layout × color × font)', () => {
  it('contains all three structural layout architectures A, B, and C', () => {
    expect(VISUAL_THEMES).toHaveLength(3);
    expect(VISUAL_THEMES.map((t) => [t.code, t.id, t.layoutMode])).toEqual([
      ['A', 'najaf', 'sidebar'],
      ['B', 'fintech', 'topbar'],
      ['C', 'mesopotamia', 'floating'],
    ]);
  });

  it('provides 6 distinct calibrated color palettes with valid hex swatches and meta colors', () => {
    expect(COLOR_PALETTES).toHaveLength(6);
    const ids = COLOR_PALETTES.map((p) => p.id);
    expect(ids).toEqual(['najaf', 'cobalt', 'turquoise', 'karbala', 'euphrates', 'graphite']);
    for (const palette of COLOR_PALETTES) {
      expect(isValidColorPalette(palette.id)).toBe(true);
      expect(getColorPaletteDefinition(palette.id).id).toBe(palette.id);
      expect(palette.swatchesLight).toHaveLength(3);
      expect(palette.swatchesDark).toHaveLength(3);
      expect(palette.metaThemeColorLight).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.metaThemeColorDark).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('provides 5 distinct Persian web font families with body and display CSS stacks', () => {
    expect(FONT_FAMILIES).toHaveLength(5);
    const ids = FONT_FAMILIES.map((f) => f.id);
    expect(ids).toEqual(['vazirmatn', 'ibm-plex', 'naskh', 'readex', 'lalezar']);
    for (const font of FONT_FAMILIES) {
      expect(isValidFontFamily(font.id)).toBe(true);
      expect(getFontFamilyDefinition(font.id).id).toBe(font.id);
      expect(font.bodyFontCss.length).toBeGreaterThan(5);
      expect(font.displayFontCss.length).toBeGreaterThan(5);
      expect(font.sampleFa.length).toBeGreaterThan(5);
    }
  });

  it('normalizes valid ids and preserves legacy fallback defaults by layout when omitted', () => {
    expect(normalizeVisualTheme('fintech')).toBe('fintech');
    expect(normalizeVisualTheme('unknown')).toBe(DEFAULT_VISUAL_THEME);

    expect(normalizeColorPalette('karbala', 'najaf')).toBe('karbala');
    expect(normalizeColorPalette(undefined, 'fintech')).toBe('cobalt');
    expect(normalizeColorPalette(undefined, 'mesopotamia')).toBe('turquoise');
    expect(normalizeColorPalette('invalid')).toBe(DEFAULT_COLOR_PALETTE);

    expect(normalizeFontFamily('lalezar', 'najaf')).toBe('lalezar');
    expect(normalizeFontFamily(undefined, 'fintech')).toBe('ibm-plex');
    expect(normalizeFontFamily(undefined, 'mesopotamia')).toBe('naskh');
    expect(normalizeFontFamily('invalid')).toBe(DEFAULT_FONT_FAMILY);
  });

  it('strictly validates known layout, palette, and font IDs', () => {
    expect(isValidVisualTheme('najaf')).toBe(true);
    expect(isValidVisualTheme('karbala')).toBe(false);
    expect(isValidColorPalette('karbala')).toBe(true);
    expect(isValidColorPalette('fintech')).toBe(false);
    expect(isValidFontFamily('ibm-plex')).toBe(true);
    expect(isValidFontFamily('comic-sans')).toBe(false);
  });

  it('cycles cleanly through all three structural layouts', () => {
    expect(getNextVisualTheme('najaf')).toBe('fintech');
    expect(getNextVisualTheme('fintech')).toBe('mesopotamia');
    expect(getNextVisualTheme('mesopotamia')).toBe('najaf');
    expect(getVisualThemeDefinition('mesopotamia').layoutMode).toBe('floating');
  });
});
