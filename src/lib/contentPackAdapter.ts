import { jalaaliToGregorian } from './calendar';
import { extractDialablePhones, extractEmails } from './text';
import type {
  ContentPackSource,
  CustomsFile,
  DirectoryFile,
  DirectoryItem,
  EmergencyContactsFile,
  GuideRecord,
  GuidesFile,
  HolidayRecord,
  HolidaysFile,
  LinkRecord,
  LinksFile,
  LunarAnnouncement,
  LunarFile,
  NoticesFile,
  OccasionRecord,
  PrayerCity,
  PrayerFile,
  RecordStatus,
  RegistryRulesFile,
  SourceOrigin,
} from '../types/data';

/**
 * Strict, fail-closed verification status mapper (C-01).
 * NEVER promotes empty, unknown, `needs_field_check`, `verify_*`, or `secondary_*` to `verified`.
 */
export function mapStatus(raw?: string): RecordStatus {
  const s = (raw ?? '').trim().toLowerCase();
  if (!s) return 'unverified';
  if (s === 'verified' || s === 'verified_current' || s === 'confirmed') return 'verified';
  if (s === 'expired') return 'expired';
  if (s === 'conflicting' || s === 'conflict') return 'conflicting';
  if (s === 'estimated' || s === 'approximate') return 'estimated';
  if (s === 'editorial_pending' || s === 'pending') return 'editorial_pending';
  if (s === 'unavailable') return 'unavailable';
  if (
    s === 'needs_field_check' ||
    s.startsWith('verify_') ||
    s.includes('needs_field') ||
    s.includes('verify_circular') ||
    s.includes('field_check')
  ) {
    return 'needs_field_check';
  }
  if (s.startsWith('secondary_') || s.includes('secondary')) {
    return 'unverified';
  }
  return 'unverified';
}

export function mapSourceOrigin(raw?: string, url?: string): SourceOrigin {
  const s = (raw ?? '').trim().toLowerCase();
  if (s.includes('official_plus_cross_checked')) return 'official_plus_cross_checked';
  if (s.includes('secondary') || s.includes('media')) return 'secondary_media';
  if (s === 'field_report' || s === 'field_verified') return 'field_report';
  if (s.includes('estimate')) return 'internal_estimate';
  if (url) {
    try {
      const host = new URL(url).hostname.toLowerCase();
      const primary = ['iranianschools.org', 'sistani.org', 'leader.ir', 'miuiraq.net', 'iq.zain.com', 'asiacell.com', 'gov.uk', 'iraqld.msla.iq', 'cabinet.iq', 'amirhsp.com', 'kh.iq', 'zainalabidenhospital.org', 'imamali.net'];
      if (/\.(gov\.iq|gov\.ir)$/.test(host) || host === 'gov.iq' || host === 'gov.ir' || primary.some((domain) => host === domain || host.endsWith('.' + domain))) return 'official_primary';
    } catch { /* unrecognised source */ }
  }
  return 'unknown';
}

function normalizeCity(raw?: string): string {
  const s = (raw ?? '').trim();
  if (s.includes('نجف')) return 'نجف';
  if (s.includes('کربلا')) return 'کربلا';
  if (s.includes('بغداد')) return 'بغداد';
  if (s.includes('کاظمین')) return 'کاظمین';
  if (s.includes('سامرا')) return 'سامرا';
  return s || 'سراسری عراق';
}

function sourceFields(
  src?: ContentPackSource | null,
  fallbackDate = '',
  explicitStatus?: string,
  validUntil = ''
) {
  const resolvedStatus = mapStatus(explicitStatus ?? src?.status);
  return {
    sourceName: src?.title || 'منبع رسمی ثبت‌نشده',
    sourceUrl: src?.url || '',
    checkedAt: src?.checkedAt || fallbackDate,
    validUntil,
    status: resolvedStatus,
    sourceOrigin: mapSourceOrigin(explicitStatus ?? src?.status, src?.url),
  };
}

function jalaliStrToIso(jalali: string): string | null {
  const parts = jalali.trim().split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const g = jalaaliToGregorian(parts[0], parts[1], parts[2]);
  return `${g.year}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
}

export function adaptRegistryRulesToCustoms(raw: RegistryRulesFile | null): CustomsFile | null {
  if (!raw) return null;

  const findTierPct = (id: string, fallback: number) =>
    raw.passengerCbuTiers?.find((t) => t.tier === id)?.totalImportDutyPct ?? fallback;

  const featureUnder150 = findTierPct('below_150_eur_feature', 16);
  const under600 = findTierPct('150_to_under_600_eur', 6);
  const exact600 = findTierPct('exact_600_eur', 17);
  const upTo900 = findTierPct('over_600_to_900_eur', 25);
  const over900 = findTierPct('over_900_eur', 40);

  const primarySrc = raw.sources?.[0] ?? raw.exchangeRateBasis?.sanaNoticeSource;

  return {
    schemaVersion: 3,
    updatedAt: raw.updatedAt || '',
    notes: raw.disclaimer || '',
    rules: [
      {
        id: `iran-passenger-mobile-${raw.year || 1405}`,
        title: `فرمول تعرفه مسافری رجیستری گوشی سال ${raw.year || 1405}`,
        city: 'ایران',
        scope: 'گمرک مسافری',
        ...sourceFields(primarySrc, raw.updatedAt || '', primarySrc?.status ?? 'verified', ''),
        version: `تعرفه مسافری ${raw.year || 1405}`,
        currency: 'EUR',
        // C-03: Never hardcode an outdated 72,000 Toman/EUR customs rate; require live or explicit manual rate
        defaultCustomsBaseRateTomanPerEur: null,
        defaultIqdPerEur: 1670.53,
        defaultUsdPerEur: 1.0742,
        stepMode: 'flat_bracket',
        calculationOrder: [
          'ارزش پایه تومانی = ارزش گمرکی گوشی (یورو) × نرخ یوروی مبنای گمرک (سامانه سنا / نرخ اعلامی روز گمرک)',
          'حقوق ورودی (حقوق گمرکی + سود بازرگانی) طبق یکی از ۵ پله مسافری ۱۴۰۵ (با تفکیک گوشی دکمه‌ای زیر ۱۵۰ یورو)',
          'مالیات بر ارزش افزوده = ۱۰٪ از مجموع (ارزش پایه + حقوق ورودی)',
          'عوارض هلال‌احمر = ۱٪ از حقوق ورودی + عوارض پسماند (در صورت شمول) + عوارض ماده ۲۸ (اختیاری)',
        ],
        brackets: [
          {
            tier: 'below_150_eur_feature',
            deviceType: 'feature_phone',
            minEur: 0,
            maxEur: 150,
            inclusiveMin: false,
            inclusiveMax: false,
            dutyPercent: featureUnder150,
            label: `گوشی دکمه‌ای / غیرهوشمند زیر ۱۵۰ یورو (مجموع حقوق ورودی ${featureUnder150}٪ — ۴٪ پایه + ۱۲٪ سود بازرگانی)`,
          },
          {
            tier: '150_to_under_600_eur',
            deviceType: 'smartphone',
            minEur: 0,
            maxEur: 600,
            inclusiveMin: false,
            inclusiveMax: false,
            dutyPercent: under600,
            label: `گوشی هوشمند زیر ۶۰۰ یورو (مجموع حقوق ورودی ${under600}٪ — ۴٪ پایه + ۲٪ سود بازرگانی)`,
          },
          {
            tier: 'exact_600_eur',
            deviceType: 'any',
            minEur: 600,
            maxEur: 600,
            inclusiveMin: true,
            inclusiveMax: true,
            dutyPercent: exact600,
            label: `دقیقاً ۶۰۰ یورو (مجموع حقوق ورودی ${exact600}٪ — ۱۵٪ پایه + ۲٪ سود بازرگانی)`,
          },
          {
            tier: 'over_600_to_900_eur',
            deviceType: 'any',
            minEur: 600,
            maxEur: 900,
            inclusiveMin: false,
            inclusiveMax: true,
            dutyPercent: upTo900,
            label: `بیشتر از ۶۰۰ تا ۹۰۰ یورو (مجموع حقوق ورودی ${upTo900}٪ — ۱۵٪ پایه + ۱۰٪ سود بازرگانی)`,
          },
          {
            tier: 'over_900_eur',
            deviceType: 'any',
            minEur: 900,
            maxEur: 999999,
            inclusiveMin: false,
            inclusiveMax: true,
            dutyPercent: over900,
            label: `بالاتر از ۹۰۰ یورو (مجموع حقوق ورودی ${over900}٪ — ۳۰٪ پایه + ۱۰٪ سود بازرگانی)`,
          },
        ],
        vatPercent: raw.additionalLevies?.vatPct ?? 10,
        redCrescentPercentOfDuty: raw.additionalLevies?.redCrescentPctOfCustomsDuty ?? 1,
        wastePercentOfBase: 0.05,
        article28Percent: raw.additionalLevies?.article28SpecialLevyPct ?? 1.2,
        wasteTaxNote:
          raw.additionalLevies?.wasteTaxNote ||
          'عوارض پسماند (۰٫۰۵٪ تا ۰٫۵٪ بسته به بخشنامه اجرایی گمرک؛ قابل روشن/خاموش کردن در محاسبه)',
        exchangeRateBasisNote:
          raw.exchangeRateBasis?.passengerAndPostal ||
          'مبنای محاسبه گمرک، نرخ یوروی اعلامی گمرک/سنا در روز اظهار است (نه الزاماً نرخ بازار آزاد). برای دقت بیشتر، نرخ یوروی گمرک را وارد کنید.',
        fixedFeeToman: 0,
      },
    ],
  };
}

interface RawHolidaysPack {
  updatedAt?: string;
  note?: string;
  iran1405OfficialHolidays?: {
    jalali: string;
    title: string;
    type?: string;
    source?: ContentPackSource;
  }[];
  iraq2027FixedHolidays?: { gregorian: string; title: string; type?: string; source?: ContentPackSource }[];
  iraq2026FixedAndHijriHolidays?: {
    gregorian: string;
    title: string;
    type?: string;
    source?: ContentPackSource;
  }[];
}

export function adaptHolidaysPack(raw: RawHolidaysPack | null): HolidaysFile | null {
  if (!raw) return null;
  const records: HolidayRecord[] = [];
  const updatedAt = raw.updatedAt || '';

  (raw.iran1405OfficialHolidays ?? []).forEach((h, idx) => {
    const iso = jalaliStrToIso(h.jalali);
    if (!iso) return;
    records.push({
      id: `ir-1405-${idx + 1}`,
      title: h.title,
      city: 'ایران',
      scope: h.type || 'رسمی ایران',
      date: iso,
      country: 'IR',
      kind: 'government',
      ...sourceFields(h.source, updatedAt),
    });
  });

  [...(raw.iraq2026FixedAndHijriHolidays ?? []), ...(raw.iraq2027FixedHolidays ?? [])].forEach((h, idx) => {
    if (!h.gregorian || !/^\d{4}-\d{2}-\d{2}$/.test(h.gregorian)) return;
    records.push({
      id: `iq-holiday-${h.gregorian}-${idx + 1}`,
      title: h.title,
      city: 'سراسری عراق',
      scope: h.type || 'قانون ۱۲ عراق',
      date: h.gregorian,
      country: 'IQ',
      kind: 'government',
      ...sourceFields(h.source, updatedAt),
    });
  });

  return {
    schemaVersion: 3,
    updatedAt,
    notes: raw.note || '',
    weekend: { iran: [5], iraq: [5, 6] },
    records,
  };
}

interface RawLunarOverridesPack {
  updatedAt?: string;
  schemaNote?: string;
  basisLabelIran?: string;
  basisLabelIraq?: string;
  officialAnnouncements?: {
    authority?: 'iran_official' | 'sistani_office' | 'imam_khomeini_basis';
    title?: string;
    hijriYear?: number | null;
    hijriMonth?: number | null;
    hijriDay?: number | null;
    gregorianAnchorDate?: string;
    summary?: string;
    source?: ContentPackSource;
  }[];
  sources?: ContentPackSource[];
}

interface RawCountdownsPack {
  updatedAt?: string;
  events?: {
    id: string;
    title: string;
    jalali?: string;
    gregorian: string;
    hijri?: string;
    tahvilIran?: string;
    status?: string;
    note?: string;
    source?: ContentPackSource;
  }[];
}

export function adaptLunarAndCountdowns(
  lunarRaw: RawLunarOverridesPack | null,
  countdownsRaw: RawCountdownsPack | null
): LunarFile | null {
  if (!lunarRaw && !countdownsRaw) return null;
  const updatedAt = lunarRaw?.updatedAt || countdownsRaw?.updatedAt || '';

  const announcements: LunarAnnouncement[] = [];
  if (lunarRaw?.officialAnnouncements && lunarRaw.officialAnnouncements.length > 0) {
    lunarRaw.officialAnnouncements.forEach((a, i) => {
      announcements.push({
        id: `lunar-ann-${i + 1}`,
        title: a.title || 'اعلام رسمی استهلال',
        city: a.authority === 'iran_official' ? 'ایران' : 'نجف',
        scope: 'استهلال',
        authority: a.authority || 'sistani_office',
        hijriYear: a.hijriYear ?? null,
        hijriMonth: a.hijriMonth ?? null,
        hijriDay: a.hijriDay ?? null,
        gregorianAnchorDate: a.gregorianAnchorDate || updatedAt,
        summary: a.summary || '',
        ...sourceFields(a.source, updatedAt),
      });
    });
  } else {
    const srcIran = lunarRaw?.sources?.[1] ?? lunarRaw?.sources?.[0];
    const srcIraq = lunarRaw?.sources?.[0];
    announcements.push(
      {
        id: 'lunar-iran-official',
        title: 'تقویم رسمی ایران (اعلام استهلال)',
        city: 'ایران',
        scope: 'استهلال ایران',
        authority: 'iran_official',
        hijriYear: null,
        hijriMonth: null,
        hijriDay: null,
        gregorianAnchorDate: updatedAt,
        summary:
          lunarRaw?.basisLabelIran ||
          'تا پیش از ثبت اعلام رسمی ماه جدید، تاریخ قمری به‌صورت محاسباتی نمایش داده می‌شود.',
        ...sourceFields(srcIran, updatedAt, 'unverified'),
      },
      {
        id: 'lunar-sistani-office',
        title: 'دفتر حضرت آیت‌الله سیستانی (نجف اشرف)',
        city: 'نجف',
        scope: 'استهلال نجف',
        authority: 'sistani_office',
        hijriYear: null,
        hijriMonth: null,
        hijriDay: null,
        gregorianAnchorDate: updatedAt,
        summary:
          lunarRaw?.basisLabelIraq ||
          'تا پیش از ثبت اعلام رسمی استهلال نجف، تاریخ قمری به‌صورت محاسباتی نمایش داده می‌شود.',
        ...sourceFields(srcIraq, updatedAt, 'unverified'),
      }
    );
  }

  const occasions: OccasionRecord[] = (countdownsRaw?.events ?? []).map((ev) => {
    const extraParts = [
      ev.jalali ? `شمسی: ${ev.jalali}` : '',
      ev.hijri ? `قمری: ${ev.hijri}` : '',
      ev.tahvilIran ? `تحویل سال: ${ev.tahvilIran}` : '',
      ev.note || '',
    ].filter(Boolean);
    return {
      id: ev.id,
      title: ev.title,
      city: 'ایران و عراق',
      scope: 'مناسبت‌ها',
      targetDate: ev.gregorian,
      certainty: ev.status === 'confirmed' ? 'confirmed' : 'estimated',
      certaintyNote: extraParts.join(' · '),
      ...sourceFields(ev.source, updatedAt, ev.status ?? ev.source?.status),
    };
  });

  return {
    schemaVersion: 3,
    updatedAt,
    notes: lunarRaw?.schemaNote || '',
    announcements,
    occasions,
  };
}

interface RawPrayerCitiesPack {
  updatedAt?: string;
  timezoneNote?: string;
  methodsNote?: string;
  cities?: {
    id: string;
    nameFa: string;
    country: 'IQ' | 'IR';
    timezone: string;
    utcOffset?: string;
    lat: number;
    lon: number;
    note?: string;
  }[];
}

const CITY_AR_MAP: Record<string, string> = {
  najaf: 'النجف الأشرف',
  karbala: 'كربلاء المقدسة',
  baghdad: 'بغداد',
  kadhimiya: 'الكاظمية',
  samarra: 'سامراء',
  basra: 'البصرة',
  qom: 'قم المقدسة',
  tehran: 'طهران',
  mashhad: 'مشهد المقدسة',
};

export function adaptPrayerCitiesPack(raw: RawPrayerCitiesPack | null): PrayerFile | null {
  if (!raw || !Array.isArray(raw.cities)) return null;
  const updatedAt = raw.updatedAt || '';
  const cities: PrayerCity[] = raw.cities.map((c) => ({
    id: c.id,
    nameFa: c.nameFa,
    nameAr: CITY_AR_MAP[c.id] || c.nameFa,
    country: c.country,
    timeZone: c.timezone || (c.country === 'IR' ? 'Asia/Tehran' : 'Asia/Baghdad'),
    lat: c.lat,
    lng: c.lon,
  }));

  return {
    schemaVersion: 3,
    updatedAt,
    defaultMethodId: 'jafari_leva',
    methods: [
      {
        id: 'jafari_leva',
        title: 'شیعه اثناعشری (مؤسسه لواء قم)',
        city: 'سراسری',
        scope: 'اوقات شرعی',
        sourceName: 'مؤسسه لواء قم (فرمول نجومی استاندارد)',
        sourceUrl: '',
        checkedAt: updatedAt,
        validUntil: '',
        status: 'verified',
        fajrAngle: 16,
        maghribAngle: 4,
        ishaAngle: 14,
        note:
          raw.methodsNote ||
          'روش متداول در نجف و قم (فجر ۱۶ درجه، مغرب ۴ درجه). ' + (raw.timezoneNote || ''),
      },
      {
        id: 'tehran_geophysics',
        title: 'مؤسسه ژئوفیزیک دانشگاه تهران',
        city: 'ایران و عراق',
        scope: 'اوقات شرعی',
        sourceName: 'مؤسسه ژئوفیزیک دانشگاه تهران',
        sourceUrl: 'https://calendar.ut.ac.ir/',
        checkedAt: updatedAt,
        validUntil: '',
        status: 'verified',
        fajrAngle: 17.7,
        maghribAngle: 4.5,
        ishaAngle: 14,
        note: 'مبنای تقویم رسمی ایران (فجر ۱۷٫۷ درجه، مغرب ۴٫۵ درجه). ' + (raw.timezoneNote || ''),
      },
    ],
    cities,
  };
}

interface RawNoticesPack {
  updatedAt?: string;
  policy?: string;
  hawzaStatus?: {
    status?: string;
    label?: string;
    source?: ContentPackSource | null;
    checkedAt?: string | null;
    validUntil?: string | null;
  };
  stipendAnnouncements?: {
    id?: string;
    officeName: string;
    paymentState?: 'open' | 'closed' | 'upcoming' | 'unknown';
    startDate?: string;
    endDate?: string;
    periodLabel?: string;
    note?: string;
    source?: ContentPackSource;
  }[];
  borderLiveStatus?: {
    id?: string;
    title: string;
    summary?: string;
    source?: ContentPackSource;
  }[];
  telegramGroupsDirectory?: {
    note?: string;
    categories?: string[];
    verifiedOfficialChannelsOnly?: {
      title: string;
      url: string;
      topic?: string;
      desc?: string;
      city?: string;
      alsoInHawza?: boolean;
      source?: ContentPackSource;
    }[];
  };
}

export function adaptNoticesPack(raw: RawNoticesPack | null): NoticesFile | null {
  if (!raw) return null;
  const updatedAt = raw.updatedAt || '';

  // C-07: Never fabricate 2028 validUntil for daily hawza status; distinguish "no announcement" from active/closed
  const hs = raw.hawzaStatus;
  const lessonState: 'active' | 'closed' | 'unknown' =
    hs?.status === 'active' || hs?.status === 'closed' ? hs.status : 'unknown';

  const lessonStatuses: NoticesFile['lessonStatuses'] = [
    {
      id: 'hawza-daily-status',
      title: 'وضعیت روز دروس حوزه علمیه نجف اشرف',
      city: 'نجف',
      scope: 'دروس حوزه',
      entityType: 'school',
      entityName: 'حوزه علمیه نجف اشرف',
      lessonState,
      shortSummaryFa:
        hs?.label ||
        'اطلاعیه روزانه تازه ثبت نشده است. نبود اطلاعیه به معنای دایر یا تعطیل بودن قطعی درس نیست؛ پیش از حرکت از دفتر استاد یا مدرسه استعلام بگیرید.',
      originalLang: 'fa',
      publishedAt: hs?.checkedAt || updatedAt,
      sourceName: hs?.source?.title || 'بخش اطلاعیه‌های حوزه',
      sourceUrl: hs?.source?.url || '',
      checkedAt: hs?.checkedAt || updatedAt,
      validUntil: hs?.validUntil || '',
      status: lessonState !== 'unknown' ? mapStatus(hs?.source?.status ?? 'verified') : 'needs_field_check',
    },
  ];

  const shahriyeh: NoticesFile['shahriyeh'] = (raw.stipendAnnouncements ?? []).map((s, idx) => ({
    id: s.id || `stipend-${idx + 1}`,
    title: s.officeName,
    city: 'نجف',
    scope: 'شهریه دفاتر مراجع',
    officeName: s.officeName,
    paymentState: s.paymentState || 'unknown',
    startDate: s.startDate || '',
    endDate: s.endDate || '',
    periodLabel: s.periodLabel || 'بازه جدید اعلام نشده (نیازمند استعلام)',
    note: s.note || '',
    ...sourceFields(s.source, updatedAt, s.paymentState === 'unknown' ? 'needs_field_check' : s.source?.status),
  }));

  // C-07: Map borderLiveStatus to 'travel' (NOT 'holiday')
  const notices: NoticesFile['notices'] = (raw.borderLiveStatus ?? []).map((b, idx) => ({
    id: b.id || `border-notice-${idx + 1}`,
    title: b.title,
    city: 'سراسری عراق',
    scope: 'وضعیت مرزها و تردد',
    category: 'travel',
    entityType: 'office',
    entityName: 'اطلاعیه مرزی و سفر',
    shortSummaryFa: b.summary || '',
    publishedAt: b.source?.checkedAt || updatedAt,
    ...sourceFields(b.source, updatedAt),
  }));

  return {
    schemaVersion: 3,
    updatedAt,
    dataMode: 'static_json',
    notes: raw.policy || '',
    lessonStatuses,
    shahriyeh,
    notices,
  };
}

interface RawSchoolsPack {
  updatedAt?: string;
  note?: string;
  iranianSchoolsInIraq?: {
    id: string;
    title: string;
    arabicName?: string;
    city: string;
    address?: string;
    phones?: string[];
    email?: string;
    levels?: string;
    url?: string;
    source?: ContentPackSource;
  }[];
  iraqiSchoolsAndPlatforms?: {
    title: string;
    arabicName?: string;
    url?: string;
    levels?: string;
    notes?: string;
    source?: ContentPackSource;
  }[];
}

interface RawSeminariesPack {
  updatedAt?: string;
  iranianAndPersianFriendlySeminaries?: {
    id: string;
    title: string;
    arabicName?: string;
    city: string;
    address?: string;
    phones?: string[];
    note?: string;
    website?: string;
    source?: ContentPackSource;
  }[];
  marajiOffices?: {
    title: string;
    arabicName?: string;
    city: string;
    address?: string;
    phones?: string[];
    website?: string;
    email?: string;
    note?: string;
    source?: ContentPackSource;
  }[];
  digitalLibraries?: {
    title: string;
    arabicName?: string;
    url?: string;
    searchNote?: string;
    source?: ContentPackSource;
  }[];
}

interface RawMissionsPack {
  updatedAt?: string;
  warning?: string;
  diplomaticMissions?: {
    id: string;
    title: string;
    arabicName?: string;
    city: string;
    address?: string;
    phones?: string[];
    email?: string;
    website?: string;
    source?: ContentPackSource;
  }[];
  otherIranianInstitutions?: {
    id: string;
    title: string;
    arabicName?: string;
    city: string;
    address?: string;
    phones?: string[];
    email?: string;
    website?: string;
    telegram?: string;
    source?: ContentPackSource;
  }[];
}

interface RawHealthcarePack {
  updatedAt?: string;
  disclaimer?: string;
  iranianAndShrineClinics?: {
    title: string;
    arabicName?: string;
    city: string;
    address?: string;
    phones?: string[];
    notes?: string;
    source?: ContentPackSource;
  }[];
  majorIraqiAndShrineHospitals?: {
    title: string;
    arabicName?: string;
    city: string;
    address?: string;
    phones?: string[];
    website?: string;
    source?: ContentPackSource;
  }[];
  studentDiscountNote?: string;
  studentDiscountSource?: ContentPackSource;
}

/**
 * C-06 Helper: Strictly separates valid dialable phone numbers from emails and prose.
 */
function buildContactFields(rawPhones?: string[], rawEmail?: string): {
  phone: string;
  phoneNumbers: string[];
  email: string;
} {
  const joined = (rawPhones ?? []).join(' ');
  const emails = [
    ...extractEmails(rawEmail),
    ...extractEmails(joined),
  ];
  const phoneNumbers = Array.from(new Set((rawPhones ?? []).flatMap((phone) => extractDialablePhones(phone))));
  return {
    phone: phoneNumbers[0] ?? '',
    phoneNumbers,
    email: emails[0] ?? '',
  };
}

function buildAddressFields(rawAddress?: string, city?: string): {
  address: string;
  addressFa: string;
  cityOnlyAddress: boolean;
} {
  const cleanAddr = (rawAddress ?? '').trim();
  const cleanCity = (city ?? '').trim();
  // Never pretend a bare city name is a full street address
  if (!cleanAddr || cleanAddr === cleanCity || cleanAddr === normalizeCity(cleanCity)) {
    return {
      address: '',
      addressFa: '',
      cityOnlyAddress: true,
    };
  }
  return {
    address: cleanAddr,
    addressFa: cleanAddr,
    cityOnlyAddress: false,
  };
}

export function adaptDirectoryPacks(
  schoolsRaw: RawSchoolsPack | null,
  seminariesRaw: RawSeminariesPack | null,
  missionsRaw: RawMissionsPack | null,
  healthcareRaw: RawHealthcarePack | null
): DirectoryFile | null {
  if (!schoolsRaw && !seminariesRaw && !missionsRaw && !healthcareRaw) return null;
  const items: DirectoryItem[] = [];
  const updatedAt =
    schoolsRaw?.updatedAt ||
    missionsRaw?.updatedAt ||
    healthcareRaw?.updatedAt ||
    '';

  // 29: Schools
  (schoolsRaw?.iranianSchoolsInIraq ?? []).forEach((s) => {
    const contact = buildContactFields(s.phones, s.email);
    const addr = buildAddressFields(s.address, s.city);
    items.push({
      id: `school-${s.id}`,
      itemNumber: 29,
      group: 'schools',
      title: s.title,
      arabicName: s.arabicName || '',
      city: normalizeCity(s.city),
      scope: 'مدارس ایرانی',
      ...contact,
      ...addr,
      mapUrl: '',
      website: s.url || '',
      schoolType: 'iranian',
      grades: s.levels ? s.levels.split('،').map((x) => x.trim()) : [],
      language: 'فارسی',
      admissionNotes: schoolsRaw?.note || '',
      ...sourceFields(s.source, updatedAt),
      sourceUrl: s.url || s.source?.url || '',
    });
  });

  (schoolsRaw?.iraqiSchoolsAndPlatforms ?? []).forEach((s, idx) => {
    items.push({
      id: `school-iq-${idx + 1}`,
      itemNumber: 29,
      group: 'schools',
      title: s.title,
      arabicName: s.arabicName || '',
      city: 'سراسری عراق',
      scope: 'مدارس و سامانه‌های عراق',
      phone: '',
      phoneNumbers: [],
      email: '',
      address: '',
      addressFa: '',
      cityOnlyAddress: true,
      mapUrl: '',
      website: s.url || '',
      schoolType: 'iraqi',
      grades: s.levels ? [s.levels] : [],
      language: 'عربی / انگلیسی',
      admissionNotes: s.notes || '',
      ...sourceFields(s.source, updatedAt),
      sourceUrl: s.url || s.source?.url || '',
    });
  });

  // 30: Seminaries & Libraries
  (seminariesRaw?.iranianAndPersianFriendlySeminaries ?? []).forEach((h) => {
    const contact = buildContactFields(h.phones);
    const addr = buildAddressFields(h.address, h.city);
    items.push({
      id: `hawza-${h.id}`,
      itemNumber: 30,
      group: 'hawzas',
      title: h.title,
      arabicName: h.arabicName || '',
      city: normalizeCity(h.city),
      scope: 'حوزه‌های ایرانی و فارسی‌زبان',
      ...contact,
      ...addr,
      mapUrl: '',
      website: h.website || '',
      notes: h.note || '',
      registrationPath: h.website || h.source?.url || '',
      ...sourceFields(h.source, updatedAt),
      sourceUrl: h.website || h.source?.url || '',
    });
  });

  (seminariesRaw?.marajiOffices ?? []).forEach((m, idx) => {
    // C-06: NEVER put email inside `phone`! Keep email strictly in `email` field.
    const contact = buildContactFields(m.phones, m.email);
    const addr = buildAddressFields(m.address, m.city);
    items.push({
      id: `marja-office-${idx + 1}`,
      itemNumber: 30,
      group: 'hawzas',
      title: m.title,
      arabicName: m.arabicName || '',
      city: normalizeCity(m.city),
      scope: 'دفتر مرجعیت',
      ...contact,
      ...addr,
      mapUrl: '',
      website: m.website || '',
      notes: m.note || '',
      ...sourceFields(m.source, updatedAt),
      sourceUrl: m.website || m.source?.url || '',
    });
  });

  (seminariesRaw?.digitalLibraries ?? []).forEach((lib, idx) => {
    items.push({
      id: `digital-lib-${idx + 1}`,
      itemNumber: 30,
      group: 'hawzas',
      title: `کتابخانه دیجیتال: ${lib.title}`,
      arabicName: lib.arabicName || '',
      city: 'نجف',
      scope: 'کتابخانه دیجیتال',
      phone: '',
      phoneNumbers: [],
      email: '',
      address: '',
      addressFa: '',
      cityOnlyAddress: true,
      mapUrl: '',
      website: lib.url || '',
      notes: lib.searchNote || '',
      ...sourceFields(lib.source, updatedAt),
      sourceUrl: lib.url || lib.source?.url || '',
    });
  });

  // 31: Diplomatic Missions & Other Iranian Institutions
  (missionsRaw?.diplomaticMissions ?? []).forEach((m) => {
    const contact = buildContactFields(m.phones, m.email);
    const addr = buildAddressFields(m.address, m.city);
    items.push({
      id: `mission-${m.id}`,
      itemNumber: 31,
      group: 'missions',
      title: m.title,
      arabicName: m.arabicName || '',
      city: normalizeCity(m.city),
      scope: 'نمایندگی دیپلماتیک',
      ...contact,
      ...addr,
      mapUrl: '',
      website: m.website || '',
      services: 'خدمات کنسولی، گذرنامه و امور اتباع',
      notes: missionsRaw?.warning || '',
      ...sourceFields(m.source, updatedAt),
      sourceUrl: m.website || m.source?.url || '',
    });
  });

  (missionsRaw?.otherIranianInstitutions ?? []).forEach((inst) => {
    const contact = buildContactFields(inst.phones, inst.email);
    const addr = buildAddressFields(inst.address, inst.city);
    items.push({
      id: `inst-${inst.id}`,
      itemNumber: 31,
      group: 'missions',
      title: inst.title,
      arabicName: inst.arabicName || '',
      city: normalizeCity(inst.city),
      scope: 'نهاد ایرانی در عراق',
      ...contact,
      ...addr,
      mapUrl: '',
      website: inst.website || '',
      services: inst.telegram ? `کانال اطلاع‌رسانی: ${inst.telegram}` : 'خدمات فرهنگی و علمی',
      ...sourceFields(inst.source, updatedAt),
      sourceUrl: inst.website || inst.telegram || inst.source?.url || '',
    });
  });

  // 32: Iranian & Shrine Clinics
  (healthcareRaw?.iranianAndShrineClinics ?? []).forEach((c, idx) => {
    const contact = buildContactFields(c.phones);
    const addr = buildAddressFields(c.address, c.city);
    items.push({
      id: `med-ir-${idx + 1}`,
      itemNumber: 32,
      group: 'medical_iranian',
      title: c.title,
      arabicName: c.arabicName || '',
      city: normalizeCity(c.city),
      scope: 'درمانگاه ایرانی / عتبات',
      ...contact,
      ...addr,
      mapUrl: '',
      notes: c.notes || '',
      languages: ['فارسی', 'عربی'],
      ...sourceFields(c.source, updatedAt),
    });
  });

  // 33: Major Iraqi & Shrine Hospitals
  (healthcareRaw?.majorIraqiAndShrineHospitals ?? []).forEach((h, idx) => {
    const contact = buildContactFields(h.phones);
    const addr = buildAddressFields(h.address, h.city);
    items.push({
      id: `med-iq-${idx + 1}`,
      itemNumber: 33,
      group: 'medical_iraqi',
      title: h.title,
      arabicName: h.arabicName || '',
      city: normalizeCity(h.city),
      scope: 'بیمارستان تخصصی عراق / عتبات',
      ...contact,
      ...addr,
      mapUrl: '',
      website: h.website || '',
      languages: ['عربی'],
      ...sourceFields(h.source, updatedAt),
      sourceUrl: h.website || h.source?.url || '',
    });
  });

  // 34: Student Medical Facilities
  if (healthcareRaw?.studentDiscountNote) {
    items.push({
      id: 'med-fac-hawza',
      itemNumber: 34,
      group: 'medical_facilities',
      title: 'تسهیلات و بیمه سلامت طلاب مقیم عراق و مراکز عتبات',
      arabicName: 'تسهيلات العلاج لطلبة الحوزة والعتبات المقدسة',
      city: 'نجف',
      scope: 'تسهیلات طلاب',
      phone: '',
      phoneNumbers: [],
      email: '',
      address: 'مرکز خدمات حوزه‌های علمیه در نجف و دفاتر مدارس علمیه',
      addressFa: 'مرکز خدمات حوزه‌های علمیه در نجف و دفاتر مدارس علمیه',
      cityOnlyAddress: false,
      mapUrl: '',
      notes: healthcareRaw.studentDiscountNote,
      facilityPlan: {
        eligible: 'طلاب مقیم عراق و خانواده (مطابق آخرین ابلاغیه مرکز خدمات و عتبات)',
        familyCoverage: 'استعلام حضوری از مرکز خدمات حوزه‌های علمیه یا دفتر مدرسه',
        referralRequired: 'نیاز به معرفی‌نامه رسمی برای تخفیف در مراکز عتبه علوی، حسینی و درمانگاه ولایت',
        coveredServices: 'ویزیت عمومی، تخصصی و خدمات بیمارستانی طرف قرارداد',
        copay: 'بسته به طرح فعال در زمان مراجعه',
        validUntil: 'نیازمند استعلام سالانه از مرکز خدمات',
        inquiryPath: 'مراجعه یا تماس با دفتر مرکز خدمات حوزه‌های علمیه در نجف اشرف',
      },
      ...sourceFields(healthcareRaw.studentDiscountSource, updatedAt, 'needs_field_check'),
    });
  }

  // 35: Persian-speaking Doctors Advisory
  items.push({
    id: 'persian-doctors-info',
    itemNumber: 35,
    group: 'persian_doctors',
    title: 'راهنمای دسترسی به پزشکان و خدمات سلامت فارسی‌زبان',
    arabicName: 'الأطباء الناطقون بالفارسية',
    city: 'نجف',
    scope: 'خدمات سلامت فارسی‌زبان',
    phone: '',
    phoneNumbers: [],
    email: '',
    address: '',
    addressFa: '',
    cityOnlyAddress: true,
    mapUrl: '',
    notes:
      healthcareRaw?.disclaimer ||
      'برای یافتن پزشک متخصص فارسی‌زبان مطمئن، ابتدا با درمانگاه هلال‌احمر شهر یا دفتر مرکز خدمات طلاب هماهنگ کنید.',
    languages: ['فارسی', 'عربی'],
    sourceName: 'راهنمای خدمات درمانی مقیمان عراق',
    sourceUrl: '',
    checkedAt: updatedAt,
    validUntil: '',
    status: 'needs_field_check',
  });

  return {
    schemaVersion: 3,
    updatedAt,
    notes: healthcareRaw?.disclaimer || missionsRaw?.warning || '',
    items,
  };
}

interface RawGuidesAdminPack {
  updatedAt?: string;
  guides?: {
    id: string;
    title: string;
    arabicServiceName?: string;
    audience?: string;
    authority?: string;
    status?: string;
    summary?: string;
    timelineNote?: string;
    deadline?: string;
    discrepancyNotice?: string;
    documentsRequired?: string[];
    steps?: string[];
    checklist?: string[];
    iraqDomesticSteps?: string[];
    forIranianResidents?: string;
    feeNote?: string;
    costAndUnit?: string;
    reportedFeesIqd?: string;
    internationalPermit?: string;
    exemptionsLegacyNote?: string;
    legacyNotes?: string[];
    cityNotes?: { city: string; note: string }[];
    inquiryQuestions?: { fa: string; ar: string }[];
    warning?: string;
    importantCaveat?: string;
    options?: {
      name: string;
      details: string;
      source?: ContentPackSource;
    }[];
    officialPortals?: (string | { title?: string; url: string })[];
    note?: string;
    sources?: ContentPackSource[];
  }[];
}

const GUIDE_ID_TO_ITEMS: Record<string, { items: number[]; ar: string; authority: string }> = {
  'entry-visa-iraq': {
    items: [23],
    ar: 'سمة الدخول والفيزا (المطار والحدود البرية)',
    authority: 'مدیریت کل اقامت عراق و سامانه e-Visa عراق',
  },
  'residency-iqama-hawza': {
    items: [24],
    ar: 'الإقامة في العراق وتجديد الإقامة الحوزوية',
    authority: 'مدیریت اقامت استان (مديرية شؤون الإقامة)',
  },
  'entry-study-residency': {
    items: [23, 24],
    ar: 'تأشيرة الدخول والإقامة الحوزوية والدراسية',
    authority: 'مدیریت امور اقامت عراق (مديرية شؤون الإقامة) و مرکز آموزشی/حوزه',
  },
  'house-renting-and-setup': {
    items: [26],
    ar: 'عقد إيجار الدار وتأسيس السكن',
    authority: 'مالک منزل، دفتر املاک (مكتب عقار) و مختار محله',
  },
  'medical-screening-wafideen': {
    items: [28],
    ar: 'فحص الوافدين الطبي (مختبر الصحة العامة)',
    authority: 'وزارت بهداشت عراق (دائرة الصحة العامة استان)',
  },
  'driving-license-iraq': {
    items: [36],
    ar: 'إجازة السوق (مديرية المرور العامة)',
    authority: 'مدیریت کل راهنمایی و رانندگی عراق / کانون جهانگردی ایران',
  },
  'driving-license-idp': {
    items: [36],
    ar: 'إجازة السوق العراقية والدولية (IDP)',
    authority: 'مديرية المرور العامة عراق / کانون جهانگردی و اتومبیلرانی ایران',
  },
  'bank-account-iraq': {
    items: [37],
    ar: 'فتح حساب مصرفي والبطاقة الإلكترونية',
    authority: 'بانک‌های مجاز تحت نظارت بانک مرکزی عراق (CBI)',
  },
  'banking-and-cards': {
    items: [37],
    ar: 'فتح الحساب المصرفي وبطاقات Visa / Mastercard',
    authority: 'بانک‌های مجاز عراق (تحت نظارت بانک مرکزی عراق)',
  },
  'sakan-card-mukhtar': {
    items: [38],
    ar: 'تأييد السكن من مختار المحلة (وبطاقة السكن)',
    authority: 'مختار محله و دفاتر معلومات سکونت استان',
  },
  'sakan-card': {
    items: [38],
    ar: 'بطاقة السكن وتأييد السكن (مختار المنطقة)',
    authority: 'مختار محله و دفتر اطلاعات (مكتب المعلومات)',
  },
};

export function adaptGuidesAdminPack(raw: RawGuidesAdminPack | null): GuidesFile | null {
  if (!raw || !Array.isArray(raw.guides)) return null;
  const updatedAt = raw.updatedAt || '';
  const guides: GuideRecord[] = [];

  for (const g of raw.guides) {
    const meta = GUIDE_ID_TO_ITEMS[g.id];
    const itemNumbers = meta?.items ?? [23];
    const primarySrc = g.sources?.[0] ?? g.options?.[0]?.source;

    const officialPortals = (g.officialPortals ?? []).map((p) =>
      typeof p === 'string' ? { title: p, url: p } : { title: p.title || p.url, url: p.url }
    );
    const primaryPortal = officialPortals[0];

    const steps: { title: string; detail: string }[] = [];
    if (g.summary) {
      steps.push({ title: 'خلاصه و تعریف رسمی', detail: g.summary });
    }
    if (g.forIranianResidents) {
      steps.push({ title: 'رویه عملی برای اتباع ایرانی مقیم', detail: g.forIranianResidents });
    }
    if (Array.isArray(g.steps) && g.steps.length > 0) {
      g.steps.forEach((st, idx) => steps.push({ title: `گام ${idx + 1}`, detail: st }));
    }
    if (Array.isArray(g.checklist) && g.checklist.length > 0) {
      g.checklist.forEach((st, idx) => steps.push({ title: `نکته کلیدی ${idx + 1}`, detail: st }));
    }
    if (Array.isArray(g.iraqDomesticSteps) && g.iraqDomesticSteps.length > 0) {
      g.iraqDomesticSteps.forEach((st, idx) =>
        steps.push({ title: `مسیر گواهینامه عراقی (گام ${idx + 1})`, detail: st })
      );
    }
    if (g.internationalPermit) {
      steps.push({ title: 'گواهینامه بین‌المللی (IDP)', detail: g.internationalPermit });
    }
    if (Array.isArray(g.options) && g.options.length > 0) {
      g.options.forEach((opt) => steps.push({ title: opt.name, detail: opt.details }));
    }

    // C-09: Legacy notes stay strictly separated from main action steps
    const legacyNotes: string[] = [
      ...(Array.isArray(g.legacyNotes) ? g.legacyNotes : []),
      ...(g.exemptionsLegacyNote ? [g.exemptionsLegacyNote] : []),
    ];

    // C-05: verifiedDocuments MUST contain ONLY real physical/administrative documents, NEVER URLs or source names
    const verifiedDocuments = Array.isArray(g.documentsRequired)
      ? g.documentsRequired.map((d) => d.trim()).filter((d) => d.length > 0 && !/^https?:\/\//i.test(d))
      : [];

    const costAndUnit =
      g.costAndUnit || g.feeNote || g.reportedFeesIqd || 'مطابق تعرفه روز اداره مربوطه (دینار عراق)';
    // C-05: Never apply a default visa deadline to banking, driving, or housing guides
    const deadline = g.deadline ?? g.timelineNote ?? '';
    const nextStep =
      g.warning ||
      g.importantCaveat ||
      g.note ||
      'پیش از مراجعه حضوری، آخرین دستورالعمل را از اداره مربوطه در شهر خود استعلام بگیرید.';

    const inquiryQuestions =
      Array.isArray(g.inquiryQuestions) && g.inquiryQuestions.length > 0
        ? g.inquiryQuestions
        : [
            {
              fa: 'مدارک دقیق مورد نیاز برای اتباع ایرانی مقیم چیست؟',
              ar: 'ما هي المستمسكات المطلوبة بدقة للمقيمين الإيرانيين؟',
            },
            {
              fa: 'آیا نیاز به تأییدیه مختار محله یا معرفی‌نامه مدرسه/دانشگاه دارد؟',
              ar: 'هل يتطلب تأييد مختار المنطقة أو كتاب تأييد من المدرسة/الجامعة؟',
            },
          ];

    for (const itemNumber of itemNumbers) {
      guides.push({
        id: `${g.id}-${itemNumber}`,
        itemNumber,
        title: g.title,
        arabicServiceName: g.arabicServiceName || meta?.ar || '',
        city: 'نجف، کربلا و بغداد',
        scope: 'راهنمای کاربردی',
        audience: g.audience || 'ایرانیان مقیم عراق، خانواده‌ها و طلاب',
        authority: g.authority || meta?.authority || 'مراجع رسمی عراق و ایران',
        verifiedDocuments,
        officialPortals,
        sources: g.sources ?? [],
        steps,
        costAndUnit,
        deadline,
        discrepancyNotice: g.discrepancyNotice,
        legacyNotes,
        cityNotes: g.cityNotes,
        primaryLink: primaryPortal?.url || primarySrc?.url || '',
        nextStep,
        inquiryQuestions,
        ...sourceFields(primarySrc, updatedAt, g.status ?? primarySrc?.status),
      });
    }
  }

  return {
    schemaVersion: 3,
    updatedAt,
    guides,
  };
}

interface RawOfficialLinksPack {
  updatedAt?: string;
  antiPhishingNote?: string;
  categories?: {
    id: string;
    title: string;
    links: {
      title: string;
      url: string;
      desc?: string;
      source?: ContentPackSource;
    }[];
  }[];
}

export function adaptLinksPacks(
  officialRaw: RawOfficialLinksPack | null,
  noticesRaw: RawNoticesPack | null,
  seminariesRaw: RawSeminariesPack | null,
  emergencyRaw: EmergencyContactsFile | null
): LinksFile | null {
  if (!officialRaw && !noticesRaw && !seminariesRaw && !emergencyRaw) return null;
  const updatedAt = officialRaw?.updatedAt || emergencyRaw?.updatedAt || '';
  const links: LinkRecord[] = [];

  // 46: Official Anti-Phishing Links
  (officialRaw?.categories ?? []).forEach((cat) => {
    (cat.links ?? []).forEach((l, idx) => {
      links.push({
        id: `off-${cat.id}-${idx + 1}`,
        itemNumber: 46,
        group: 'official',
        title: l.title,
        topic: cat.title,
        description: l.desc || '',
        city: 'ایران و عراق',
        scope: 'سامانه رسمی',
        ...sourceFields(l.source, updatedAt, l.source?.status ?? 'verified'),
        sourceUrl: l.url,
      });
    });
  });

  // 44: Verified Community & Telegram Channels/Groups
  (noticesRaw?.telegramGroupsDirectory?.verifiedOfficialChannelsOnly ?? []).forEach((ch, idx) => {
    const channelTopic = ch.topic || 'کانال رسمی تأییدشده';
    const channelDesc = ch.desc || noticesRaw?.telegramGroupsDirectory?.note || '';
    const channelCity = ch.city || 'سراسری عراق';

    links.push({
      id: `comm-ch-${idx + 1}`,
      itemNumber: 44,
      group: 'community',
      title: ch.title,
      topic: channelTopic,
      description: channelDesc,
      city: channelCity,
      scope: 'جامعه ایرانیان',
      ...sourceFields(ch.source, updatedAt),
      sourceUrl: ch.url,
    });

    if (ch.alsoInHawza) {
      links.push({
        id: `hawza-tg-${idx + 1}`,
        itemNumber: 45,
        group: 'hawza',
        title: ch.title,
        topic: channelTopic,
        description: channelDesc,
        city: channelCity,
        scope: 'حوزه نجف',
        ...sourceFields(ch.source, updatedAt),
        sourceUrl: ch.url,
      });
    }
  });

  // 45: Hawza Links (Maraji Offices + Digital Libraries)
  (seminariesRaw?.marajiOffices ?? []).forEach((m, idx) => {
    if (!m.website) return;
    links.push({
      id: `hawza-marja-${idx + 1}`,
      itemNumber: 45,
      group: 'hawza',
      title: m.title,
      topic: 'دفاتر مراجع',
      description: m.note || '',
      city: normalizeCity(m.city),
      scope: 'حوزه نجف',
      ...sourceFields(m.source, updatedAt),
      sourceUrl: m.website,
    });
  });

  (seminariesRaw?.digitalLibraries ?? []).forEach((lib, idx) => {
    if (!lib.url) return;
    links.push({
      id: `hawza-lib-${idx + 1}`,
      itemNumber: 45,
      group: 'hawza',
      title: lib.title,
      topic: 'کتابخانه دیجیتال حوزوی',
      description: lib.searchNote || '',
      city: 'نجف',
      scope: 'پژوهش و کتابخانه',
      ...sourceFields(lib.source, updatedAt),
      sourceUrl: lib.url,
    });
  });

  // Emergency Numbers
  const emergencyNumbers: LinksFile['emergencyNumbers'] = [
    ...(emergencyRaw?.federalIraq ?? []).map((e, idx) => ({
      id: `emg-fed-${idx + 1}`,
      title: e.title,
      number: e.number,
      city: 'عراق فدرال',
      scope: 'اضطراری',
      ...sourceFields(e.source, updatedAt),
    })),
    ...(emergencyRaw?.kurdistanRegion ?? []).map((e, idx) => ({
      id: `emg-krd-${idx + 1}`,
      title: `${e.title} (اقلیم کردستان)`,
      number: e.number,
      city: 'اقلیم کردستان',
      scope: 'اضطراری اقلیم',
      ...sourceFields(e.source, updatedAt),
    })),
  ];

  return {
    schemaVersion: 3,
    updatedAt,
    notes: officialRaw?.antiPhishingNote || '',
    links,
    emergencyNumbers,
  };
}
