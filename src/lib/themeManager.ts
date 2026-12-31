export type VisualThemeId = 'najaf' | 'fintech' | 'mesopotamia';
export type ColorMode = 'light' | 'dark';

export interface VisualThemeDefinition {
  id: VisualThemeId;
  code: 'A' | 'B' | 'C';
  nameFa: string;
  taglineFa: string;
  descriptionFa: string;
  swatchesLight: [string, string, string];
  swatchesDark: [string, string, string];
  metaThemeColorLight: string;
  metaThemeColorDark: string;
}

export const DEFAULT_VISUAL_THEME: VisualThemeId = 'najaf';
export const VISUAL_THEME_STORAGE_KEY = 'emam_my_visual_theme_v1';

export const VISUAL_THEMES: readonly VisualThemeDefinition[] = [
  {
    id: 'najaf',
    code: 'A',
    nameFa: 'دفتر آرام نجف',
    taglineFa: 'گرم، تحریری و آرام برای مطالعه طولانی',
    descriptionFa: 'پس‌زمینه کاغذی گرم، سبز زیتونی-فیروزه‌ای عمیق و تأکید کهربایی مات با کمترین خستگی چشم.',
    swatchesLight: ['#F6F4EF', '#145C4E', '#A67518'],
    swatchesDark: ['#121514', '#3BBFA6', '#DDA849'],
    metaThemeColorLight: '#F6F4EF',
    metaThemeColorDark: '#121514',
  },
  {
    id: 'fintech',
    code: 'B',
    nameFa: 'میز کار هوشمند',
    taglineFa: 'دقیق، داده‌محور و مدرن برای ابزارهای مالی',
    descriptionFa: 'بوم خنثی شفاف، سرمه‌ای معتبر مدنی و زمردی مالی برای اسکن سریع نرخ ارز، طلا و پروازها.',
    swatchesLight: ['#F8FAFC', '#0F4C81', '#0E7C66'],
    swatchesDark: ['#0B111A', '#5AA9FF', '#2DD4A8'],
    metaThemeColorLight: '#F8FAFC',
    metaThemeColorDark: '#0B111A',
  },
  {
    id: 'mesopotamia',
    code: 'C',
    nameFa: 'آرشیو بین‌النهرین',
    taglineFa: 'معماری معاصر با الهام ظریف از کاشی نجف',
    descriptionFa: 'سنگ آهک روشن، فیروزه‌ای-نیلی عمیق و برنز مات با وقار فرهنگی و ساختار خطی دقیق.',
    swatchesLight: ['#F5F3EE', '#0F5257', '#9C6B2F'],
    swatchesDark: ['#0B1312', '#3EC9B4', '#D9B46A'],
    metaThemeColorLight: '#F5F3EE',
    metaThemeColorDark: '#0B1312',
  },
] as const;

export function isValidVisualTheme(value: unknown): value is VisualThemeId {
  return value === 'najaf' || value === 'fintech' || value === 'mesopotamia';
}

export function normalizeVisualTheme(value: unknown): VisualThemeId {
  return isValidVisualTheme(value) ? value : DEFAULT_VISUAL_THEME;
}

export function getVisualThemeDefinition(id: VisualThemeId): VisualThemeDefinition {
  return VISUAL_THEMES.find((t) => t.id === id) ?? VISUAL_THEMES[0];
}

export function getNextVisualTheme(current: VisualThemeId): VisualThemeId {
  const idx = VISUAL_THEMES.findIndex((t) => t.id === current);
  if (idx < 0) return DEFAULT_VISUAL_THEME;
  return VISUAL_THEMES[(idx + 1) % VISUAL_THEMES.length].id;
}

export function applyThemeToDocument(
  visualTheme: VisualThemeId,
  mode: ColorMode,
  doc: Document | null = typeof document !== 'undefined' ? document : null
): void {
  if (!doc) return;
  const safeTheme = normalizeVisualTheme(visualTheme);
  const root = doc.documentElement;
  root.setAttribute('data-theme', safeTheme);
  root.setAttribute('data-mode', mode);
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const def = getVisualThemeDefinition(safeTheme);
  const themeColor = mode === 'dark' ? def.metaThemeColorDark : def.metaThemeColorLight;
  const metaEl = doc.querySelector('meta[name="theme-color"][data-dynamic="true"]');
  if (metaEl) {
    metaEl.setAttribute('content', themeColor);
  }
}

export function persistVisualThemeCache(visualTheme: VisualThemeId, mode: ColorMode): void {
  try {
    localStorage.setItem(VISUAL_THEME_STORAGE_KEY, JSON.stringify({ visualTheme, mode }));
  } catch {
    // Ignore storage quota errors
  }
}
