import type { AppUserState, BudgetRow, CityId, RateAlertRule, SetupEssentialItem, UserPersona } from '../types/data';
import {
  DEFAULT_COLOR_PALETTE,
  DEFAULT_FONT_FAMILY,
  DEFAULT_VISUAL_THEME,
  normalizeColorPalette,
  normalizeFontFamily,
  normalizeVisualTheme,
} from './themeManager';

export const STORAGE_KEY = 'emam_my_state_v1';
export const BACKUP_SCHEMA_VERSION = 1;

export const DEFAULT_BUDGET_ROWS: BudgetRow[] = [
  { id: 'b-init-1', label: 'لوازم ضروری اولیه خانه (خواب، آشپزی، سرمایش)', category: 'initial', amount: 1200000 },
  { id: 'b-init-2', label: 'حق‌الزحمه دلال و هزینه‌های اداری/اقامت اولیه', category: 'initial', amount: 350000 },
  { id: 'b-dep-1', label: 'ودیعه قابل بازگشت منزل (تأمينات)', category: 'deposit', amount: 500000 },
  { id: 'b-mon-1', label: 'اجاره ماهانه منزل', category: 'monthly', amount: 500000 },
  { id: 'b-mon-2', label: 'خوراک و خرید روزمره (به‌ازای هر نفر)', category: 'monthly', amount: 180000, perMember: true },
  { id: 'b-mon-3', label: 'برق، مولّده، آب شرب RO و گاز', category: 'monthly', amount: 120000 },
  { id: 'b-mon-4', label: 'اینترنت، سیم‌کارت و رفت‌وآمد ماهانه', category: 'monthly', amount: 90000 },
];

export const DEFAULT_SETUP_ESSENTIALS: SetupEssentialItem[] = [
  { id: 'es-1', group: 'خواب و استراحت', label: 'تشک، بالش و ملحفه مناسب فصل', acquired: false, actualCost: 0 },
  { id: 'es-2', group: 'خواب و استراحت', label: 'پرده و زیرانداز اتاق نشیمن', acquired: false, actualCost: 0 },
  { id: 'es-3', group: 'آشپزی و خوراک', label: 'اجاق گاز، شیلنگ و کپسول گاز (قنينة غاز)', acquired: false, actualCost: 0 },
  { id: 'es-4', group: 'آشپزی و خوراک', label: 'یخچال و ظروف ضروری پخت‌وپز', acquired: false, actualCost: 0 },
  { id: 'es-5', group: 'آب آشامیدنی', label: 'گالن آب شرب RO و شناسایی مرکز توزیع محله', acquired: false, actualCost: 0 },
  { id: 'es-6', group: 'برق و سرمایش', label: 'اشتراک مولّده محله و چندراهی محافظ‌دار', acquired: false, actualCost: 0 },
  { id: 'es-7', group: 'ارتباطات', label: 'سیم‌کارت عراقی به نام خودتان و اینترنت خانگی', acquired: false, actualCost: 0 },
  { id: 'es-8', group: 'خدمات محله', label: 'شناسایی نانوایی، سوپرمارکت، داروخانه و مختار محله', acquired: false, actualCost: 0 },
];

export function createDefaultState(): AppUserState {
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    city: 'نجف',
    theme: 'light',
    visualTheme: DEFAULT_VISUAL_THEME,
    colorPalette: DEFAULT_COLOR_PALETTE,
    fontFamily: DEFAULT_FONT_FAMILY,
    persona: 'all',
    rateAlerts: [],
    useFixtures: false,
    bookmarks: ['1', '11', '18', '25'],
    recentIds: [],
    ratesFeedUrl: '',
    manualRates: {
      iqdToman: null,
      usdToman: null,
      eurToman: null,
      usdToIqd: null,
      eurToIqd: null,
      iraqMarketMode: 'parallel',
    },
    newcomerProfile: {
      city: 'نجف',
      household: '',
      hasChildren: '',
      applicantType: '',
      arrivalDate: '',
    },
    newcomerTasks: {},
    newcomerCityReviews: {},
    budgetCurrency: 'IQD',
    budgetMembers: 2,
    budgetRows: DEFAULT_BUDGET_ROWS.map((r) => ({ ...r })),
    houseA: {
      name: 'خانه اول (نزدیک‌تر به حرم / مدرسه)',
      monthlyRent: 600000,
      deposit: 600000,
      agentFee: 300000,
      monthlyCommute: 40000,
      monthlyGenerator: 80000,
      monthlyUtilities: 40000,
    },
    houseB: {
      name: 'خانه دوم (محله دورتر با اجاره کمتر)',
      monthlyRent: 450000,
      deposit: 450000,
      agentFee: 225000,
      monthlyCommute: 150000,
      monthlyGenerator: 90000,
      monthlyUtilities: 40000,
    },
    handoverChecks: {},
    setupEssentials: DEFAULT_SETUP_ESSENTIALS.map((i) => ({ ...i })),
    documentReminders: [],
  };
}

export function loadUserState(): AppUserState {
  const fallback = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const validated = validateBackupPayload(parsed);
    if (!validated.valid || !validated.state) return fallback;
    return validated.state;
  } catch {
    return fallback;
  }
}

export function saveUserState(state: AppUserState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function clearUserState(): AppUserState {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return createDefaultState();
}

const VALID_CITIES: CityId[] = ['نجف', 'کربلا', 'بغداد', 'کاظمین', 'سامرا'];

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  state?: AppUserState;
  summary?: {
    city: CityId;
    bookmarksCount: number;
    completedTasksCount: number;
    remindersCount: number;
    hasManualRates: boolean;
  };
}

export function validateBackupPayload(input: unknown): BackupValidationResult {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, error: 'ساختار فایل پشتیبان نامعتبر است (باید یک شیء JSON باشد).' };
  }
  const obj = input as Record<string, unknown>;
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `نسخه فایل پشتیبان پشتیبانی نمی‌شود (نسخه مورد انتظار: ${BACKUP_SCHEMA_VERSION}).`,
    };
  }
  if (typeof obj.city !== 'string' || !VALID_CITIES.includes(obj.city as CityId)) {
    return { valid: false, error: 'مقدار شهر در فایل پشتیبان معتبر نیست.' };
  }
  if (obj.theme !== 'light' && obj.theme !== 'dark') {
    return { valid: false, error: 'مقدار پوسته (روشن/تاریک) معتبر نیست.' };
  }
  if (!Array.isArray(obj.bookmarks) || !obj.bookmarks.every((b) => typeof b === 'string')) {
    return { valid: false, error: 'فهرست نشان‌شده‌ها در فایل پشتیبان نامعتبر است.' };
  }
  if (
    obj.newcomerTasks !== undefined &&
    (typeof obj.newcomerTasks !== 'object' || obj.newcomerTasks === null || Array.isArray(obj.newcomerTasks))
  ) {
    return { valid: false, error: 'ساختار چک‌لیست تازه‌وارد معتبر نیست.' };
  }
  if (obj.documentReminders !== undefined && !Array.isArray(obj.documentReminders)) {
    return { valid: false, error: 'ساختار یادآورهای گذرنامه و اقامت معتبر نیست.' };
  }

  const defaults = createDefaultState();
  const normalizedLayout = normalizeVisualTheme(obj.visualTheme);
  const merged: AppUserState = {
    ...defaults,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    city: obj.city as CityId,
    theme: obj.theme,
    visualTheme: normalizedLayout,
    colorPalette: normalizeColorPalette(obj.colorPalette, normalizedLayout),
    fontFamily: normalizeFontFamily(obj.fontFamily, normalizedLayout),
    persona: (
      ['all', 'pilgrim', 'talabeh', 'family', 'traveler'].includes(String(obj.persona))
        ? obj.persona
        : 'all'
    ) as UserPersona,
    rateAlerts: Array.isArray(obj.rateAlerts)
      ? (obj.rateAlerts as RateAlertRule[])
          .filter(
            (r) =>
              r &&
              typeof r === 'object' &&
              typeof r.id === 'string' &&
              ['iraq_100usd_iqd', 'iqd_1000_toman', 'usd_toman', 'divergence_pct'].includes(r.metric) &&
              ['above', 'below'].includes(r.direction) &&
              typeof r.threshold === 'number' &&
              Number.isFinite(r.threshold) &&
              r.threshold > 0
          )
          .slice(0, 12)
      : [],
    useFixtures: Boolean(obj.useFixtures),
    bookmarks: (obj.bookmarks as string[]).slice(0, 60),
    recentIds: Array.isArray(obj.recentIds)
      ? obj.recentIds.filter((x): x is string => typeof x === 'string').slice(0, 12)
      : [],
    ratesFeedUrl: typeof obj.ratesFeedUrl === 'string' ? obj.ratesFeedUrl.trim() : '',
    manualRates:
      obj.manualRates && typeof obj.manualRates === 'object'
        ? {
            iqdToman:
              typeof (obj.manualRates as Record<string, unknown>).iqdToman === 'number' &&
              ((obj.manualRates as Record<string, unknown>).iqdToman as number) > 0
                ? ((obj.manualRates as Record<string, unknown>).iqdToman as number)
                : null,
            usdToman:
              typeof (obj.manualRates as Record<string, unknown>).usdToman === 'number' &&
              ((obj.manualRates as Record<string, unknown>).usdToman as number) > 0
                ? ((obj.manualRates as Record<string, unknown>).usdToman as number)
                : null,
            eurToman:
              typeof (obj.manualRates as Record<string, unknown>).eurToman === 'number' &&
              ((obj.manualRates as Record<string, unknown>).eurToman as number) > 0
                ? ((obj.manualRates as Record<string, unknown>).eurToman as number)
                : null,
            usdToIqd:
              typeof (obj.manualRates as Record<string, unknown>).usdToIqd === 'number' &&
              ((obj.manualRates as Record<string, unknown>).usdToIqd as number) > 0
                ? ((obj.manualRates as Record<string, unknown>).usdToIqd as number)
                : null,
            eurToIqd:
              typeof (obj.manualRates as Record<string, unknown>).eurToIqd === 'number' &&
              ((obj.manualRates as Record<string, unknown>).eurToIqd as number) > 0
                ? ((obj.manualRates as Record<string, unknown>).eurToIqd as number)
                : null,
            iraqMarketMode:
              (obj.manualRates as Record<string, unknown>).iraqMarketMode === 'official'
                ? 'official'
                : 'parallel',
          }
        : defaults.manualRates,
    newcomerProfile:
      obj.newcomerProfile && typeof obj.newcomerProfile === 'object'
        ? {
            ...defaults.newcomerProfile,
            ...(obj.newcomerProfile as Partial<AppUserState['newcomerProfile']>),
          }
        : defaults.newcomerProfile,
    newcomerTasks: (obj.newcomerTasks as AppUserState['newcomerTasks']) ?? {},
    newcomerCityReviews: (obj.newcomerCityReviews as AppUserState['newcomerCityReviews']) ?? {},
    budgetCurrency:
      obj.budgetCurrency === 'IQD' || obj.budgetCurrency === 'TOMAN' || obj.budgetCurrency === 'USD'
        ? obj.budgetCurrency
        : defaults.budgetCurrency,
    budgetMembers: typeof obj.budgetMembers === 'number' && obj.budgetMembers >= 1 ? obj.budgetMembers : 2,
    budgetRows: Array.isArray(obj.budgetRows) ? (obj.budgetRows as BudgetRow[]) : defaults.budgetRows,
    houseA: obj.houseA && typeof obj.houseA === 'object' ? (obj.houseA as AppUserState['houseA']) : defaults.houseA,
    houseB: obj.houseB && typeof obj.houseB === 'object' ? (obj.houseB as AppUserState['houseB']) : defaults.houseB,
    handoverChecks:
      obj.handoverChecks && typeof obj.handoverChecks === 'object'
        ? (obj.handoverChecks as AppUserState['handoverChecks'])
        : {},
    setupEssentials: Array.isArray(obj.setupEssentials)
      ? (obj.setupEssentials as SetupEssentialItem[])
      : defaults.setupEssentials,
    documentReminders: Array.isArray(obj.documentReminders)
      ? (obj.documentReminders as AppUserState['documentReminders'])
      : [],
  };

  const completedTasksCount = Object.values(merged.newcomerTasks).filter((s) => s === 'done').length;

  return {
    valid: true,
    state: merged,
    summary: {
      city: merged.city,
      bookmarksCount: merged.bookmarks.length,
      completedTasksCount,
      remindersCount: merged.documentReminders.length,
      hasManualRates: Boolean(
        merged.manualRates.iqdToman ||
          merged.manualRates.usdToman ||
          merged.manualRates.eurToman ||
          merged.manualRates.usdToIqd ||
          merged.manualRates.eurToIqd
      ),
    },
  };
}
