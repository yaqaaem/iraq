import React, { useEffect, useRef, useState } from 'react';
import { Check, LayoutGrid, Moon, Palette, Sun, Type } from 'lucide-react';
import {
  COLOR_PALETTES,
  FONT_FAMILIES,
  VISUAL_THEMES,
  getColorPaletteDefinition,
  getFontFamilyDefinition,
  getVisualThemeDefinition,
  type ColorMode,
  type ColorPaletteId,
  type FontFamilyId,
  type ThemeLayoutMode,
  type VisualThemeId,
} from '../lib/themeManager';

interface ThemeSwitcherMenuProps {
  visualTheme: VisualThemeId;
  colorPalette: ColorPaletteId;
  fontFamily: FontFamilyId;
  colorMode: ColorMode;
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onSelectVisualTheme: (theme: VisualThemeId) => void;
  onSelectColorPalette: (palette: ColorPaletteId) => void;
  onSelectFontFamily: (font: FontFamilyId) => void;
  onSelectColorMode: (mode: ColorMode) => void;
}

type StudioSection = 'layout' | 'appearance';

export const MiniLayoutThumb: React.FC<{
  mode: ThemeLayoutMode;
  swatches: [string, string, string];
}> = ({ mode, swatches }) => {
  const [canvas, accent, secondary] = swatches;

  if (mode === 'sidebar') {
    return (
      <span
        aria-hidden="true"
        className="relative flex h-11 w-14 shrink-0 overflow-hidden rounded-[6px] border border-black/15"
        style={{ backgroundColor: canvas }}
      >
        <span
          className="h-full w-4 border-l border-black/12 p-1 flex flex-col gap-1"
          style={{ backgroundColor: `${accent}24` }}
        >
          <span className="h-1.5 w-full rounded-[2px]" style={{ backgroundColor: accent }} />
          <span className="h-1 w-2/3 rounded-[2px] bg-black/20" />
          <span className="h-1 w-full rounded-[2px] bg-black/15" />
        </span>
        <span className="flex-1 p-1 flex flex-col gap-1">
          <span className="h-1.5 w-full rounded-[2px] bg-black/15" />
          <span className="grid grid-cols-2 gap-0.5 flex-1">
            <span className="rounded-[2px] border border-black/10 bg-white/75" />
            <span className="rounded-[2px] border border-black/10" style={{ backgroundColor: `${secondary}33` }} />
          </span>
        </span>
      </span>
    );
  }

  if (mode === 'topbar') {
    return (
      <span
        aria-hidden="true"
        className="relative flex flex-col h-11 w-14 shrink-0 overflow-hidden rounded-[2px] border border-black/20"
        style={{ backgroundColor: canvas }}
      >
        <span
          className="h-2.5 w-full flex items-center gap-0.5 px-1 border-b border-black/15"
          style={{ backgroundColor: accent }}
        >
          <span className="h-1 w-3 bg-white/85" />
          <span className="h-1 w-2 bg-white/50" />
        </span>
        <span className="h-1.5 w-full border-b border-black/12" style={{ backgroundColor: `${secondary}28` }} />
        <span className="flex-1 p-1 grid grid-cols-4 gap-0.5">
          <span className="bg-white/85 border border-black/12" />
          <span className="bg-white/85 border border-black/12" />
          <span className="bg-white/85 border border-black/12" />
          <span className="bg-white/85 border border-black/12" />
        </span>
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="relative flex flex-col justify-between h-11 w-14 shrink-0 overflow-hidden rounded-[10px] border border-black/15 p-1"
      style={{ backgroundColor: canvas }}
    >
      <span className="h-2 w-full rounded-full border border-black/10 bg-white/90 flex items-center justify-between px-1">
        <span className="size-1 rounded-full" style={{ backgroundColor: accent }} />
        <span className="h-0.5 w-4 rounded-full bg-black/20" />
      </span>
      <span className="grid grid-cols-2 gap-1 px-0.5">
        <span className="h-3 rounded-[5px] bg-white/90 border border-black/10" />
        <span className="h-3 rounded-[5px] border border-black/10" style={{ backgroundColor: `${secondary}33` }} />
      </span>
      <span className="mx-auto h-1.5 w-8 rounded-full" style={{ backgroundColor: accent }} />
    </span>
  );
};

export const ThemeSwitcherMenu: React.FC<ThemeSwitcherMenuProps> = ({
  visualTheme,
  colorPalette,
  fontFamily,
  colorMode,
  open,
  onToggleOpen,
  onClose,
  onSelectVisualTheme,
  onSelectColorPalette,
  onSelectFontFamily,
  onSelectColorMode,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState<StudioSection>('layout');

  const currentLayout = getVisualThemeDefinition(visualTheme);
  const currentPalette = getColorPaletteDefinition(colorPalette);
  const currentFont = getFontFamilyDefinition(fontFamily);
  const activeSwatches = colorMode === 'dark' ? currentPalette.swatchesDark : currentPalette.swatchesLight;
  const isMesopotamia = visualTheme === 'mesopotamia';

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`شخصی‌سازی لایوت، رنگ و فونت (فعال: ${currentLayout.nameFa}، ${currentPalette.nameFa}، ${currentFont.nameFa})`}
        title={`ظاهر سایت: ${currentLayout.nameFa} · ${currentPalette.nameFa} · ${currentFont.nameFa}`}
        className={`inline-flex h-8 shrink-0 items-center gap-1 sm:gap-1.5 ${
          isMesopotamia ? 'rounded-full px-2 sm:px-2.5' : 'rounded-[var(--r-sm)] px-2'
        } border border-[var(--edge)] bg-[var(--surface)] text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)] transition-colors whitespace-nowrap cursor-pointer`}
      >
        <Palette className="size-3.5 text-[var(--accent)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="hidden lg:inline">{currentLayout.nameFa}</span>
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          <span
            className="size-2.5 rounded-full border border-black/15"
            style={{ backgroundColor: activeSwatches[1] }}
          />
          <span
            className="hidden sm:inline-block size-2.5 rounded-full border border-black/15"
            style={{ backgroundColor: activeSwatches[2] }}
          />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="شخصی‌سازی چیدمان، رنگ‌ها و فونت‌های سایت"
          className="jk-card anim-pop fixed inset-x-3 top-[58px] max-h-[calc(100vh-140px)] overflow-y-auto sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-[376px] sm:max-h-[calc(100vh-88px)] p-3.5 z-50 shadow-[var(--sh-xl)] space-y-3"
        >
          {/* Top Bar: Title + Light/Dark Mode */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--line-soft)]">
            <div className="min-w-0">
              <div className="text-[12.5px] font-bold text-[var(--ink)]">شخصی‌سازی ظاهر</div>
              <div className="text-[10.5px] text-[var(--ink-3)]">انتخاب مستقل لایوت، رنگ و فونت</div>
            </div>
            <div className="inline-flex shrink-0 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] p-0.5">
              <button
                type="button"
                onClick={() => onSelectColorMode('light')}
                aria-pressed={colorMode === 'light'}
                className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  colorMode === 'light'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                    : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                <Sun className="size-3" strokeWidth={1.75} aria-hidden="true" />
                <span>روشن</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectColorMode('dark')}
                aria-pressed={colorMode === 'dark'}
                className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  colorMode === 'dark'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-[var(--sh-sm)]'
                    : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
                }`}
              >
                <Moon className="size-3" strokeWidth={1.75} aria-hidden="true" />
                <span>تاریک</span>
              </button>
            </div>
          </div>

          {/* 2-Part Segmented Section Tabs */}
          <div
            role="tablist"
            aria-label="بخش‌های تنظیم ظاهر"
            className="grid grid-cols-2 gap-1 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'layout'}
              onClick={() => setActiveSection('layout')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] px-2.5 py-1.5 text-[11.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'layout'
                  ? 'bg-[var(--surface)] text-[var(--accent)] shadow-[var(--sh-sm)]'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              <LayoutGrid className="size-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
              <span>لایوت و چینش</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeSection === 'appearance'}
              onClick={() => setActiveSection('appearance')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--r-sm)] px-2.5 py-1.5 text-[11.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'appearance'
                  ? 'bg-[var(--surface)] text-[var(--accent)] shadow-[var(--sh-sm)]'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              <Palette className="size-3.5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
              <span>رنگ‌ها و فونت‌ها</span>
            </button>
          </div>

          {/* Section 1: Layout & Arrangement */}
          {activeSection === 'layout' && (
            <div className="space-y-2" role="tabpanel" aria-label="بخش لایوت و چینش">
              <div className="space-y-2" role="radiogroup" aria-label="انتخاب لایوت و معماری صفحه">
                {VISUAL_THEMES.map((item) => {
                  const selected = item.id === visualTheme;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectVisualTheme(item.id)}
                      className={`w-full rounded-[var(--r)] border p-2.5 text-right transition-colors cursor-pointer flex items-center gap-3 ${
                        selected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)]'
                      }`}
                    >
                      <MiniLayoutThumb mode={item.layoutMode} swatches={activeSwatches} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[12.5px] font-bold text-[var(--ink)] truncate">
                            {item.nameFa}
                          </span>
                          {selected && (
                            <Check
                              className="size-3.5 text-[var(--accent)] shrink-0"
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-2)] leading-snug">
                          {item.taglineFa}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-[var(--ink-3)]">
                          <span>{item.navStyleFa}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.shapeStyleFa}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] text-[var(--ink-3)] px-0.5 leading-relaxed">
                هر لایوت با تمام رنگ‌ها و فونت‌ها سازگار است؛ رنگ و فونت فعلی شما هنگام تغییر لایوت حفظ می‌شود.
              </p>
            </div>
          )}

          {/* Section 2: Colors & Fonts */}
          {activeSection === 'appearance' && (
            <div className="space-y-3.5" role="tabpanel" aria-label="بخش رنگ‌ها و فونت‌ها">
              {/* Sub-block A: 6 Color Palettes */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink-2)]">
                  <span>پالت رنگی</span>
                  <span className="text-[10px] font-medium text-[var(--ink-3)]">{currentPalette.nameFa}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="انتخاب پالت رنگی">
                  {COLOR_PALETTES.map((palette) => {
                    const selected = palette.id === colorPalette;
                    const sw = colorMode === 'dark' ? palette.swatchesDark : palette.swatchesLight;
                    return (
                      <button
                        key={palette.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onSelectColorPalette(palette.id)}
                        className={`rounded-[var(--r-sm)] border px-2.5 py-2 text-right transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-bold text-[var(--ink)] truncate">
                            {palette.nameFa}
                          </div>
                          <div className="mt-1 flex items-center gap-1" aria-hidden="true">
                            {sw.map((hex, idx) => (
                              <span
                                key={idx}
                                className="size-3 rounded-full border border-black/15"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                        {selected && (
                          <Check
                            className="size-3.5 text-[var(--accent)] shrink-0"
                            strokeWidth={2.2}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sub-block B: 5 Persian Font Families */}
              <div className="space-y-1.5 pt-2.5 border-t border-[var(--line-soft)]">
                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--ink-2)]">
                  <span className="inline-flex items-center gap-1">
                    <Type className="size-3 text-[var(--accent)]" strokeWidth={1.85} aria-hidden="true" />
                    <span>فونت فارسی</span>
                  </span>
                  <span className="text-[10px] font-medium text-[var(--ink-3)]">{currentFont.nameFa}</span>
                </div>
                <div className="space-y-1.5" role="radiogroup" aria-label="انتخاب فونت فارسی">
                  {FONT_FAMILIES.map((font) => {
                    const selected = font.id === fontFamily;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => onSelectFontFamily(font.id)}
                        className={`w-full rounded-[var(--r-sm)] border px-2.5 py-2 text-right transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-[12.5px] font-bold text-[var(--ink)] truncate"
                              style={{
                                fontFamily: font.displayFontCss,
                                fontWeight: font.id === 'lalezar' ? 400 : 700,
                              }}
                            >
                              {font.nameFa}
                            </span>
                            <span className="text-[10px] text-[var(--ink-3)] truncate">{font.taglineFa}</span>
                          </div>
                          <div
                            className="mt-0.5 text-[11px] text-[var(--ink-2)] truncate"
                            style={{ fontFamily: font.bodyFontCss }}
                          >
                            {font.sampleFa}
                          </div>
                        </div>
                        {selected && (
                          <Check
                            className="size-3.5 text-[var(--accent)] shrink-0"
                            strokeWidth={2.2}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Quiet Active Combination Summary */}
          <div className="pt-2 border-t border-[var(--line-soft)] flex flex-wrap items-center gap-1.5 text-[10.5px] text-[var(--ink-3)]">
            <span className="font-semibold text-[var(--ink-2)]">{currentLayout.nameFa}</span>
            <span aria-hidden="true">·</span>
            <span>{currentPalette.nameFa}</span>
            <span aria-hidden="true">·</span>
            <span>{currentFont.nameFa}</span>
          </div>
        </div>
      )}
    </div>
  );
};
