import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VISUAL_THEME,
  VISUAL_THEMES,
  getNextVisualTheme,
  getVisualThemeDefinition,
  isValidVisualTheme,
  normalizeVisualTheme,
} from './themeManager';

describe('themeManager', () => {
  it('contains all three visual theme scenarios A, B, and C', () => {
    expect(VISUAL_THEMES).toHaveLength(3);
    expect(VISUAL_THEMES.map((t) => [t.code, t.id])).toEqual([
      ['A', 'najaf'],
      ['B', 'fintech'],
      ['C', 'mesopotamia'],
    ]);
  });

  it('normalizes valid theme ids and falls back safely to najaf', () => {
    expect(normalizeVisualTheme('najaf')).toBe('najaf');
    expect(normalizeVisualTheme('fintech')).toBe('fintech');
    expect(normalizeVisualTheme('mesopotamia')).toBe('mesopotamia');
    expect(normalizeVisualTheme('dark')).toBe(DEFAULT_VISUAL_THEME);
    expect(normalizeVisualTheme('unknown')).toBe(DEFAULT_VISUAL_THEME);
    expect(normalizeVisualTheme(undefined)).toBe(DEFAULT_VISUAL_THEME);
    expect(normalizeVisualTheme(null)).toBe(DEFAULT_VISUAL_THEME);
  });

  it('strictly validates known visual theme IDs', () => {
    expect(isValidVisualTheme('najaf')).toBe(true);
    expect(isValidVisualTheme('fintech')).toBe(true);
    expect(isValidVisualTheme('mesopotamia')).toBe(true);
    expect(isValidVisualTheme('light')).toBe(false);
    expect(isValidVisualTheme('')).toBe(false);
  });

  it('cycles cleanly through all three visual themes', () => {
    expect(getNextVisualTheme('najaf')).toBe('fintech');
    expect(getNextVisualTheme('fintech')).toBe('mesopotamia');
    expect(getNextVisualTheme('mesopotamia')).toBe('najaf');
  });

  it('provides valid hex swatches and meta theme colors for every theme', () => {
    for (const theme of VISUAL_THEMES) {
      const lookedUp = getVisualThemeDefinition(theme.id);
      expect(lookedUp.id).toBe(theme.id);
      expect(lookedUp.swatchesLight).toHaveLength(3);
      expect(lookedUp.swatchesDark).toHaveLength(3);
      expect(lookedUp.metaThemeColorLight).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(lookedUp.metaThemeColorDark).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});
