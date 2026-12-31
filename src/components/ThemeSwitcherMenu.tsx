import React, { useEffect, useRef } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import {
  VISUAL_THEMES,
  getVisualThemeDefinition,
  type ColorMode,
  type VisualThemeId,
} from '../lib/themeManager';

interface ThemeSwitcherMenuProps {
  visualTheme: VisualThemeId;
  colorMode: ColorMode;
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onSelectVisualTheme: (theme: VisualThemeId) => void;
  onSelectColorMode: (mode: ColorMode) => void;
}

export const ThemeSwitcherMenu: React.FC<ThemeSwitcherMenuProps> = ({
  visualTheme,
  colorMode,
  open,
  onToggleOpen,
  onClose,
  onSelectVisualTheme,
  onSelectColorMode,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const currentDef = getVisualThemeDefinition(visualTheme);
  const currentSwatches = colorMode === 'dark' ? currentDef.swatchesDark : currentDef.swatchesLight;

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
        aria-label={`انتخاب تم ظاهری (تم فعال: ${currentDef.nameFa})`}
        title={`تم ظاهری: ${currentDef.nameFa}`}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] px-2 text-[12px] font-semibold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)] transition-colors whitespace-nowrap cursor-pointer"
      >
        <Palette className="size-3.5 text-[var(--accent)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="hidden lg:inline">{currentDef.nameFa}</span>
        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
          <span
            className="size-2.5 rounded-full border border-black/15"
            style={{ backgroundColor: currentSwatches[1] }}
          />
          <span
            className="size-2.5 rounded-full border border-black/15"
            style={{ backgroundColor: currentSwatches[2] }}
          />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="تنظیم تم و حالت روشن یا تاریک"
          className="jk-card anim-pop fixed inset-x-3 top-[54px] sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2 sm:w-[300px] p-3 z-50 shadow-[var(--sh-xl)] space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line-soft)]">
            <span className="text-[12.5px] font-bold text-[var(--ink)]">پوسته و رنگ‌بندی عراقیار</span>
            <div className="inline-flex rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--paper-2)] p-0.5">
              <button
                type="button"
                onClick={() => onSelectColorMode('light')}
                aria-pressed={colorMode === 'light'}
                className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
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
                className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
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

          <div className="space-y-1.5" role="radiogroup" aria-label="انتخاب یکی از ۳ تم ظاهری">
            {VISUAL_THEMES.map((item) => {
              const selected = item.id === visualTheme;
              const swatches = colorMode === 'dark' ? item.swatchesDark : item.swatchesLight;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectVisualTheme(item.id)}
                  className={`w-full rounded-[var(--r)] border p-2.5 text-right transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--edge)] bg-[var(--surface)] hover:border-[var(--edge-strong)] hover:bg-[var(--paper-2)]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[12.5px] font-bold text-[var(--ink)]">{item.nameFa}</span>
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
                  </div>
                  <span className="flex items-center gap-1 pt-0.5 shrink-0" aria-hidden="true">
                    {swatches.map((hex, i) => (
                      <span
                        key={i}
                        className="size-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
