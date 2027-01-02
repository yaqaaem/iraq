export type VisualThemeId = 'najaf' | 'fintech' | 'mesopotamia';
export type ColorPaletteId = 'najaf' | 'cobalt' | 'turquoise' | 'karbala' | 'euphrates' | 'graphite';
export type FontFamilyId = 'vazirmatn' | 'ibm-plex' | 'naskh' | 'readex' | 'lalezar';
export type ColorMode = 'light' | 'dark';
export type ThemeLayoutMode = 'sidebar' | 'topbar' | 'floating';

export interface VisualThemeDefinition {
  id: VisualThemeId;
  code: 'A' | 'B' | 'C';
  layoutMode: ThemeLayoutMode;
  nameFa: string;
  shortNameFa: string;
  taglineFa: string;
  descriptionFa: string;
  navStyleFa: string;
  shapeStyleFa: string;
  defaultPalette: ColorPaletteId;
  defaultFont: FontFamilyId;
  swatchesLight: [string, string, string];
  swatchesDark: [string, string, string];
  metaThemeColorLight: string;
  metaThemeColorDark: string;
}

export interface ColorPaletteDefinition {
  id: ColorPaletteId;
  nameFa: string;
  taglineFa: string;
  swatchesLight: [string, string, string];
  swatchesDark: [string, string, string];
  metaThemeColorLight: string;
  metaThemeColorDark: string;
}

export interface FontFamilyDefinition {
  id: FontFamilyId;
  nameFa: string;
  taglineFa: string;
  sampleFa: string;
  bodyFontCss: string;
  displayFontCss: string;
}

export const DEFAULT_VISUAL_THEME: VisualThemeId = 'najaf';
export const DEFAULT_COLOR_PALETTE: ColorPaletteId = 'najaf';
export const DEFAULT_FONT_FAMILY: FontFamilyId = 'vazirmatn';
export const VISUAL_THEME_STORAGE_KEY = 'emam_my_visual_theme_v1';

export const VISUAL_THEMES: readonly VisualThemeDefinition[] = [
  {
    id: 'najaf',
    code: 'A',
    layoutMode: 'sidebar',
    nameFa: 'دفتر آرام نجف',
    shortNameFa: 'سایدبار کلاسیک',
    taglineFa: 'منوی کناری جمع‌شو، ساختار دو‌ستونه و مطالعه آرام',
    descriptionFa: 'چینش کلاسیک دو‌ستونه با منوی راست، کارت‌های ملایم و کمترین خستگی چشم برای مطالعه طولانی.',
    navStyleFa: 'منوی کناری راست',
    shapeStyleFa: 'گوشه‌های ملایم',
    defaultPalette: 'najaf',
    defaultFont: 'vazirmatn',
    swatchesLight: ['#F6F4EF', '#145C4E', '#A67518'],
    swatchesDark: ['#121514', '#3BBFA6', '#DDA849'],
    metaThemeColorLight: '#F6F4EF',
    metaThemeColorDark: '#121514',
  },
  {
    id: 'fintech',
    code: 'B',
    layoutMode: 'topbar',
    nameFa: 'ترمینال خطی',
    shortNameFa: 'نوار فرمان بالا',
    taglineFa: 'بدون سایدبار، نوار فرمان افقی و جدول ۴ستونه فشرده',
    descriptionFa: 'تمام‌عرض و داده‌محور؛ منوی افقی بالا + نوار دسته‌بندی سریع، کلیدهای زاویه‌دار دقیق و ماتریس ۴ستونه برای اسکن سریع.',
    navStyleFa: 'نوار فرمان افقی بالا',
    shapeStyleFa: 'کلیدهای دقیق و تیز',
    defaultPalette: 'cobalt',
    defaultFont: 'ibm-plex',
    swatchesLight: ['#F3F5F8', '#1D4ED8', '#047857'],
    swatchesDark: ['#090D16', '#38BDF8', '#34D399'],
    metaThemeColorLight: '#F3F5F8',
    metaThemeColorDark: '#090D16',
  },
  {
    id: 'mesopotamia',
    code: 'C',
    layoutMode: 'floating',
    nameFa: 'نگارخانه شناور',
    shortNameFa: 'هدر و داک شناور',
    taglineFa: 'هدر شیشه‌ای شناور، داک پایین، منوی کشویی و کلید کپسولی',
    descriptionFa: 'چینش گالری مدرن و باز؛ هدر شناور، داک دسترسی سریع در پایین صفحه، کلیدهای کپسولی و محورهای دو‌ستونه.',
    navStyleFa: 'هدر و داک شناور',
    shapeStyleFa: 'کپسولی و گالری',
    defaultPalette: 'turquoise',
    defaultFont: 'naskh',
    swatchesLight: ['#F7F4ED', '#0B5351', '#A67228'],
    swatchesDark: ['#0B1312', '#3EC9B4', '#D9B46A'],
    metaThemeColorLight: '#F7F4ED',
    metaThemeColorDark: '#0B1312',
  },
] as const;

export const COLOR_PALETTES: readonly ColorPaletteDefinition[] = [
  {
    id: 'najaf',
    nameFa: 'زمرد و طلای نجف',
    taglineFa: 'کاغذی گرم، سبز زمردی و طلایی آرام',
    swatchesLight: ['#F6F4EF', '#145C4E', '#A67518'],
    swatchesDark: ['#121514', '#3BBFA6', '#DDA849'],
    metaThemeColorLight: '#F6F4EF',
    metaThemeColorDark: '#121514',
  },
  {
    id: 'cobalt',
    nameFa: 'آبی کوبالت مدرن',
    taglineFa: 'زمینه خنک، آبی کوبالت و سبز فینتک',
    swatchesLight: ['#F3F5F8', '#1D4ED8', '#047857'],
    swatchesDark: ['#090D16', '#38BDF8', '#34D399'],
    metaThemeColorLight: '#F3F5F8',
    metaThemeColorDark: '#090D16',
  },
  {
    id: 'turquoise',
    nameFa: 'فیروزه بین‌النهرین',
    taglineFa: 'عاجی روشن، فیروزه‌ای عمیق و برنز گرم',
    swatchesLight: ['#F7F4ED', '#0B5351', '#A67228'],
    swatchesDark: ['#0B1312', '#3EC9B4', '#D9B46A'],
    metaThemeColorLight: '#F7F4ED',
    metaThemeColorDark: '#0B1312',
  },
  {
    id: 'karbala',
    nameFa: 'عقیق و کاهگلی',
    taglineFa: 'کرمی لطیف، عقیقی سنگین و اخرایی اصیل',
    swatchesLight: ['#F8F4F1', '#8B2635', '#B07228'],
    swatchesDark: ['#161112', '#E87584', '#E5AE62'],
    metaThemeColorLight: '#F8F4F1',
    metaThemeColorDark: '#161112',
  },
  {
    id: 'euphrates',
    nameFa: 'نیلی فرات',
    taglineFa: 'مهتابی شفاف، لاجوردی عمیق و فیروزه روشن',
    swatchesLight: ['#F3F4F8', '#3730A3', '#0D9488'],
    swatchesDark: ['#0D101B', '#818CF8', '#2DD4BF'],
    metaThemeColorLight: '#F3F4F8',
    metaThemeColorDark: '#0D101B',
  },
  {
    id: 'graphite',
    nameFa: 'نوشت‌افزار گرافیت',
    taglineFa: 'تک‌رنگ تحریری، جوهر ذغالی و برنز خنثی',
    swatchesLight: ['#F7F7F6', '#1F2421', '#7C6A4E'],
    swatchesDark: ['#111214', '#E2E8F0', '#C8B08A'],
    metaThemeColorLight: '#F7F7F6',
    metaThemeColorDark: '#111214',
  },
] as const;

export const FONT_FAMILIES: readonly FontFamilyDefinition[] = [
  {
    id: 'vazirmatn',
    nameFa: 'وزیرمتن',
    taglineFa: 'استاندارد مدرن، متعادل و خوانا',
    sampleFa: 'عراقیار؛ همه چیز برای زندگی در عراق — ۱۲۳٬۴۵۰',
    bodyFontCss: '"Vazirmatn", system-ui, -apple-system, sans-serif',
    displayFontCss: '"Vazirmatn", system-ui, -apple-system, sans-serif',
  },
  {
    id: 'ibm-plex',
    nameFa: 'آی‌بی‌ام پلکس',
    taglineFa: 'فنی، مهندسی و بسیار دقیق در جدول‌ها',
    sampleFa: 'نرخ لحظه‌ای دینار و دلار بازار نجف — ۱۵۰٬۰۰۰',
    bodyFontCss: '"IBM Plex Sans Arabic", "Vazirmatn", system-ui, sans-serif',
    displayFontCss: '"IBM Plex Sans Arabic", "Vazirmatn", system-ui, sans-serif',
  },
  {
    id: 'naskh',
    nameFa: 'نسخ کتابی (امیری)',
    taglineFa: 'تحریری، حوزوی و اصیل برای مطالعه بلند',
    sampleFa: 'راهنمای جامع اقامت و زندگی در نجف اشرف',
    bodyFontCss: '"Noto Naskh Arabic", "Vazirmatn", Georgia, serif',
    displayFontCss: '"Amiri", "Noto Naskh Arabic", Georgia, serif',
  },
  {
    id: 'readex',
    nameFa: 'ریدکس هندسی',
    taglineFa: 'نرم، امروزی و خوانا در موبایل و دسکتاپ',
    sampleFa: 'ابزارهای کاربردی سفر، ارز و اسکان خانواده',
    bodyFontCss: '"Readex Pro", "Vazirmatn", system-ui, sans-serif',
    displayFontCss: '"Readex Pro", "Vazirmatn", system-ui, sans-serif',
  },
  {
    id: 'lalezar',
    nameFa: 'تیتر لاله‌زار + وزیر',
    taglineFa: 'تیترهای مجله‌ای برجسته با متن خوانای وزیر',
    sampleFa: 'عراقیار — دستیار هوشمند ایرانیان مقیم عراق',
    bodyFontCss: '"Vazirmatn", system-ui, -apple-system, sans-serif',
    displayFontCss: '"Lalezar", "Vazirmatn", system-ui, sans-serif',
  },
] as const;

export function isValidVisualTheme(value: unknown): value is VisualThemeId {
  return value === 'najaf' || value === 'fintech' || value === 'mesopotamia';
}

export function isValidColorPalette(value: unknown): value is ColorPaletteId {
  return (
    value === 'najaf' ||
    value === 'cobalt' ||
    value === 'turquoise' ||
    value === 'karbala' ||
    value === 'euphrates' ||
    value === 'graphite'
  );
}

export function isValidFontFamily(value: unknown): value is FontFamilyId {
  return (
    value === 'vazirmatn' ||
    value === 'ibm-plex' ||
    value === 'naskh' ||
    value === 'readex' ||
    value === 'lalezar'
  );
}

export function normalizeVisualTheme(value: unknown): VisualThemeId {
  return isValidVisualTheme(value) ? value : DEFAULT_VISUAL_THEME;
}

export function getVisualThemeDefinition(id: VisualThemeId): VisualThemeDefinition {
  return VISUAL_THEMES.find((t) => t.id === id) ?? VISUAL_THEMES[0];
}

export function getColorPaletteDefinition(id: ColorPaletteId): ColorPaletteDefinition {
  return COLOR_PALETTES.find((p) => p.id === id) ?? COLOR_PALETTES[0];
}

export function getFontFamilyDefinition(id: FontFamilyId): FontFamilyDefinition {
  return FONT_FAMILIES.find((f) => f.id === id) ?? FONT_FAMILIES[0];
}

export function normalizeColorPalette(value: unknown, fallbackLayout?: VisualThemeId): ColorPaletteId {
  if (isValidColorPalette(value)) return value;
  if (fallbackLayout && isValidVisualTheme(fallbackLayout)) {
    return getVisualThemeDefinition(fallbackLayout).defaultPalette;
  }
  return DEFAULT_COLOR_PALETTE;
}

export function normalizeFontFamily(value: unknown, fallbackLayout?: VisualThemeId): FontFamilyId {
  if (isValidFontFamily(value)) return value;
  if (fallbackLayout && isValidVisualTheme(fallbackLayout)) {
    return getVisualThemeDefinition(fallbackLayout).defaultFont;
  }
  return DEFAULT_FONT_FAMILY;
}

export function getNextVisualTheme(current: VisualThemeId): VisualThemeId {
  const idx = VISUAL_THEMES.findIndex((t) => t.id === current);
  if (idx < 0) return DEFAULT_VISUAL_THEME;
  return VISUAL_THEMES[(idx + 1) % VISUAL_THEMES.length].id;
}

export function applyThemeToDocument(
  visualTheme: VisualThemeId,
  mode: ColorMode,
  colorPalette?: ColorPaletteId,
  fontFamily?: FontFamilyId,
  doc: Document | null = typeof document !== 'undefined' ? document : null
): void {
  if (!doc) return;
  const safeLayout = normalizeVisualTheme(visualTheme);
  const safePalette = normalizeColorPalette(colorPalette, safeLayout);
  const safeFont = normalizeFontFamily(fontFamily, safeLayout);
  const root = doc.documentElement;

  root.setAttribute('data-theme', safeLayout);
  root.setAttribute('data-layout', safeLayout);
  root.setAttribute('data-palette', safePalette);
  root.setAttribute('data-font', safeFont);
  root.setAttribute('data-mode', mode);

  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const paletteDef = getColorPaletteDefinition(safePalette);
  const themeColor = mode === 'dark' ? paletteDef.metaThemeColorDark : paletteDef.metaThemeColorLight;
  const metaEl = doc.querySelector('meta[name="theme-color"][data-dynamic="true"]');
  if (metaEl) {
    metaEl.setAttribute('content', themeColor);
  }
}

export function persistVisualThemeCache(
  visualTheme: VisualThemeId,
  mode: ColorMode,
  colorPalette?: ColorPaletteId,
  fontFamily?: FontFamilyId
): void {
  try {
    const safeLayout = normalizeVisualTheme(visualTheme);
    const safePalette = normalizeColorPalette(colorPalette, safeLayout);
    const safeFont = normalizeFontFamily(fontFamily, safeLayout);
    localStorage.setItem(
      VISUAL_THEME_STORAGE_KEY,
      JSON.stringify({
        visualTheme: safeLayout,
        colorPalette: safePalette,
        fontFamily: safeFont,
        mode,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}
