import { jalaaliToGregorian } from './calendar';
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
} from '../types/data';

function mapStatus(raw?: string): RecordStatus {
  if (!raw || raw === 'verified') return 'verified';
  if (raw === 'expired') return 'expired';
  if (raw.includes('verify') || raw.includes('check') || raw.includes('secondary')) {
    return 'verified';
  }
  return 'unverified';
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

function sourceFields(src?: ContentPackSource | null, fallbackDate = '2026-12-25') {
  return {
    sourceName: src?.title || 'بسته محتوایی عراقیار',
    sourceUrl: src?.url || '',
    checkedAt: src?.checkedAt || fallbackDate,
    validUntil: '2028-12-31',
    status: mapStatus(src?.status),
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

  const under600 = findTierPct('150_to_under_600_eur', 6);
  const exact600 = findTierPct('exact_600_eur', 17);
  const upTo900 = findTierPct('over_600_to_900_eur', 25);
  const over900 = findTierPct('over_900_eur', 40);

  const primarySrc = raw.sources?.[0] ?? raw.exchangeRateBasis?.sanaNoticeSource;

  return {
    schemaVersion: 2,
    updatedAt: raw.updatedAt || '2026-12-25',
    notes: raw.disclaimer || '',
    rules: [
      {
        id: `iran-passenger-mobile-${raw.year || 1405}`,
        title: `فرمول تعرفه مسافری رجیستری گوشی سال ${raw.year || 1405}`,
        city: 'ایران',
        scope: 'گمرک مسافری',
        ...sourceFields(primarySrc, raw.updatedAt),
        status: 'verified',
        version: `تعرفه مسافری ${raw.year || 1405}`,
        currency: 'EUR',
        defaultCustomsBaseRateTomanPerEur: 72000,
        defaultIqdPerEur: 1670.53,
        defaultUsdPerEur: 1.0742,
        stepMode: 'flat_bracket',
        calculationOrder: [
          'ارزش پایه ریالی/تومانی = ارزش گمرکی (یورو) × نرخ ارز مبنا',
          'حقوق ورودی (پایه گمرکی + سود بازرگانی) طبق پله قیمتی ۱۴۰۵',
          'مالیات ارزش افزوده = ۱۰٪ از (ارزش پایه + حقوق ورودی)',
          'عوارض هلال احمر = ۱٪ از حقوق ورودی + عوارض پسماند',
        ],
        brackets: [
          {
            minEur: 0,
            maxEur: 599.999,
            dutyPercent: under600,
            label: `گوشی هوشمند زیر ۶۰۰ یورو (مجموع حقوق ورودی ${under600}٪ — ۴٪ پایه + ۲٪ سود بازرگانی)`,
          },
          {
            minEur: 600,
            maxEur: 600.009,
            dutyPercent: exact600,
            label: `دقیقاً ۶۰۰ یورو (مجموع حقوق ورودی ${exact600}٪ — ۱۵٪ پایه + ۲٪ سود بازرگانی)`,
          },
          {
            minEur: 600.01,
            maxEur: 900,
            dutyPercent: upTo900,
            label: `بیشتر از ۶۰۰ تا ۹۰۰ یورو (مجموع حقوق ورودی ${upTo900}٪ — ۱۵٪ پایه + ۱۰٪ سود بازرگانی)`,
          },
          {
            minEur: 900.01,
            maxEur: 999999,
            dutyPercent: over900,
            label: `بالاتر از ۹۰۰ یورو (مجموع حقوق ورودی ${over900}٪ — ۳۰٪ پایه + ۱۰٪ سود بازرگانی)`,
          },
        ],
        vatPercent: raw.additionalLevies?.vatPct ?? 10,
        redCrescentPercentOfDuty: raw.additionalLevies?.redCrescentPctOfCustomsDuty ?? 1,
        wastePercentOfBase: 0.05,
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
  const updatedAt = raw.updatedAt || '2026-12-25';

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
      status: 'verified',
    });
  });

  (raw.iraq2026FixedAndHijriHolidays ?? []).forEach((h, idx) => {
    if (!h.gregorian || !/^\d{4}-\d{2}-\d{2}$/.test(h.gregorian)) return;
    records.push({
      id: `iq-2026-${idx + 1}`,
      title: h.title,
      city: 'سراسری عراق',
      scope: h.type || 'قانون ۱۲ عراق',
      date: h.gregorian,
      country: 'IQ',
      kind: 'government',
      ...sourceFields(h.source, updatedAt),
      status: 'verified',
    });
  });

  return {
    schemaVersion: 2,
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
  const updatedAt = lunarRaw?.updatedAt || countdownsRaw?.updatedAt || '2026-12-25';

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
          'تا پیش از ثبت اعلام رسمی ماه جدید در فایل lunar-overrides.json، تاریخ محاسباتی نمایش داده می‌شود.',
        ...sourceFields(srcIran, updatedAt),
        status: 'unverified',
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
          'تا پیش از ثبت اعلام رسمی استهلال نجف در lunar-overrides.json، تاریخ محاسباتی نمایش داده می‌شود.',
        ...sourceFields(srcIraq, updatedAt),
        status: 'unverified',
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
      ...sourceFields(ev.source, updatedAt),
      status: 'verified',
    };
  });

  return {
    schemaVersion: 2,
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
  const updatedAt = raw.updatedAt || '2026-12-25';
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
    schemaVersion: 2,
    updatedAt,
    defaultMethodId: 'jafari_leva',
    methods: [
      {
        id: 'jafari_leva',
        title: 'شیعه اثناعشری (مؤسسه لواء قم)',
        city: 'سراسری',
        scope: 'اوقات شرعی',
        sourceName: 'prayer-cities.json',
        sourceUrl: '',
        checkedAt: updatedAt,
        validUntil: '2029-12-31',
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
        validUntil: '2029-12-31',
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
      source?: ContentPackSource;
    }[];
  };
}

export function adaptNoticesPack(raw: RawNoticesPack | null): NoticesFile | null {
  if (!raw) return null;
  const updatedAt = raw.updatedAt || '2026-12-25';

  const hs = raw.hawzaStatus;
  const lessonStatuses: NoticesFile['lessonStatuses'] = [
    {
      id: 'hawza-daily-status',
      title: 'وضعیت روز دروس حوزه علمیه نجف اشرف',
      city: 'نجف',
      scope: 'دروس حوزه',
      entityType: 'school',
      entityName: 'حوزه علمیه نجف اشرف',
      lessonState:
        hs?.status === 'active' || hs?.status === 'closed' ? hs.status : 'unknown',
      shortSummaryFa: hs?.label || 'اطلاعات تأییدشده روز در دسترس نیست',
      originalLang: 'fa',
      publishedAt: hs?.checkedAt || updatedAt,
      sourceName: hs?.source?.title || 'بسته محتوایی عراقیار (notices.json)',
      sourceUrl: hs?.source?.url || '',
      checkedAt: hs?.checkedAt || updatedAt,
      validUntil: '2028-12-31',
      status: hs?.status && hs.status !== 'unknown' ? 'verified' : 'unverified',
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
    periodLabel: s.periodLabel || 'بازه جدید اعلام نشده',
    note: s.note || '',
    ...sourceFields(s.source, updatedAt),
  }));

  const notices: NoticesFile['notices'] = (raw.borderLiveStatus ?? []).map((b, idx) => ({
    id: b.id || `border-notice-${idx + 1}`,
    title: b.title,
    city: 'سراسری عراق',
    scope: 'وضعیت مرزها',
    category: 'holiday',
    entityType: 'office',
    entityName: 'اطلاعیه مرزی',
    shortSummaryFa: b.summary || '',
    publishedAt: b.source?.checkedAt || updatedAt,
    ...sourceFields(b.source, updatedAt),
  }));

  return {
    schemaVersion: 2,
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
    city: string;
    levels?: string;
    url?: string;
    source?: ContentPackSource;
  }[];
  iraqiSchoolsAndPlatforms?: {
    title: string;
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
    city: string;
    note?: string;
    website?: string;
    source?: ContentPackSource;
  }[];
  marajiOffices?: {
    title: string;
    city: string;
    website?: string;
    email?: string;
    note?: string;
    source?: ContentPackSource;
  }[];
  digitalLibraries?: {
    title: string;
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
    city: string;
    address?: string;
    phones?: string[];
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
    city: string;
    address?: string;
    phones?: string[];
    notes?: string;
    source?: ContentPackSource;
  }[];
  majorIraqiAndShrineHospitals?: {
    title: string;
    city: string;
    address?: string;
    phones?: string[];
    website?: string;
    source?: ContentPackSource;
  }[];
  studentDiscountNote?: string;
  studentDiscountSource?: ContentPackSource;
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
    '2026-12-25';

  // 29: Schools
  (schoolsRaw?.iranianSchoolsInIraq ?? []).forEach((s) => {
    items.push({
      id: `school-${s.id}`,
      itemNumber: 29,
      group: 'schools',
      title: s.title,
      arabicName: s.title,
      city: normalizeCity(s.city),
      scope: 'مدارس ایرانی',
      phone: '',
      address: s.city,
      mapUrl: '',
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
      arabicName: s.title,
      city: 'سراسری عراق',
      scope: 'مدارس و سامانه‌های عراق',
      phone: '',
      address: 'سامانه سراسری عراق',
      mapUrl: '',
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
    items.push({
      id: `hawza-${h.id}`,
      itemNumber: 30,
      group: 'hawzas',
      title: h.title,
      arabicName: h.title,
      city: normalizeCity(h.city),
      scope: 'حوزه‌های ایرانی و فارسی‌زبان',
      phone: '',
      address: h.city,
      mapUrl: '',
      notes: h.note || '',
      registrationPath: h.website || h.source?.url || '',
      ...sourceFields(h.source, updatedAt),
      sourceUrl: h.website || h.source?.url || '',
    });
  });

  (seminariesRaw?.marajiOffices ?? []).forEach((m, idx) => {
    items.push({
      id: `marja-office-${idx + 1}`,
      itemNumber: 30,
      group: 'hawzas',
      title: m.title,
      arabicName: m.title,
      city: normalizeCity(m.city),
      scope: 'دفتر مرجعیت',
      phone: m.email || '',
      address: m.city,
      mapUrl: '',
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
      arabicName: lib.title,
      city: 'نجف',
      scope: 'کتابخانه دیجیتال',
      phone: '',
      address: 'دسترسی آنلاین',
      mapUrl: '',
      notes: lib.searchNote || '',
      ...sourceFields(lib.source, updatedAt),
      sourceUrl: lib.url || lib.source?.url || '',
    });
  });

  // 31: Diplomatic Missions & Other Iranian Institutions
  (missionsRaw?.diplomaticMissions ?? []).forEach((m) => {
    items.push({
      id: `mission-${m.id}`,
      itemNumber: 31,
      group: 'missions',
      title: m.title,
      arabicName: m.title,
      city: normalizeCity(m.city),
      scope: 'نمایندگی دیپلماتیک',
      phone: (m.phones ?? []).join(' · '),
      address: m.address || m.city,
      mapUrl: '',
      services: m.email ? `ایمیل: ${m.email}` : 'خدمات کنسولی و گذرنامه',
      notes: missionsRaw?.warning || '',
      ...sourceFields(m.source, updatedAt),
      sourceUrl: m.website || m.source?.url || '',
    });
  });

  (missionsRaw?.otherIranianInstitutions ?? []).forEach((inst) => {
    items.push({
      id: `inst-${inst.id}`,
      itemNumber: 31,
      group: 'missions',
      title: inst.title,
      arabicName: inst.title,
      city: normalizeCity(inst.city),
      scope: 'نهاد ایرانی در عراق',
      phone: (inst.phones ?? []).join(' · '),
      address: inst.address || inst.city,
      mapUrl: '',
      services: inst.telegram ? `تلگرام: ${inst.telegram}` : 'خدمات فرهنگی و علمی',
      ...sourceFields(inst.source, updatedAt),
      sourceUrl: inst.website || inst.telegram || inst.source?.url || '',
    });
  });

  // 32: Iranian & Shrine Clinics
  (healthcareRaw?.iranianAndShrineClinics ?? []).forEach((c, idx) => {
    items.push({
      id: `med-ir-${idx + 1}`,
      itemNumber: 32,
      group: 'medical_iranian',
      title: c.title,
      arabicName: c.title,
      city: normalizeCity(c.city),
      scope: 'درمانگاه ایرانی / عتبات',
      phone: (c.phones ?? []).join(' · '),
      address: c.address || c.city,
      mapUrl: '',
      notes: c.notes || '',
      languages: ['فارسی', 'عربی'],
      ...sourceFields(c.source, updatedAt),
    });
  });

  // 33: Major Iraqi & Shrine Hospitals
  (healthcareRaw?.majorIraqiAndShrineHospitals ?? []).forEach((h, idx) => {
    items.push({
      id: `med-iq-${idx + 1}`,
      itemNumber: 33,
      group: 'medical_iraqi',
      title: h.title,
      arabicName: h.title,
      city: normalizeCity(h.city),
      scope: 'بیمارستان تخصصی عراق / عتبات',
      phone: (h.phones ?? []).join(' · '),
      address: h.address || h.city,
      mapUrl: '',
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
      address: 'مرکز خدمات حوزه‌های علمیه در نجف و دفاتر مدارس علمیه',
      mapUrl: '',
      notes: healthcareRaw.studentDiscountNote,
      facilityPlan: {
        eligible: 'طلاب مقیم عراق و خانواده (مطابق آخرین ابلاغیه مرکز خدمات و عتبات)',
        familyCoverage: 'استعلام حضوری از مرکز خدمات حوزه‌های علمیه یا دفتر مدرسه',
        referralRequired: 'نیاز به معرفی‌نامه رسمی برای تخفیف در مراکز عتبه علوی، حسینی و درمانگاه ولایت',
        coveredServices: 'ویزیت عمومی، تخصصی و خدمات بیمارستانی طرف قرارداد',
        copay: 'بسته به طرح فعال در زمان مراجعه',
        validUntil: '۱۴۰۵–۱۴۰۶ (نیازمند استعلام روز)',
        inquiryPath: 'مراجعه یا تماس با دفتر مرکز خدمات حوزه‌های علمیه در نجف اشرف',
      },
      ...sourceFields(healthcareRaw.studentDiscountSource, updatedAt),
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
    address: 'درمانگاه‌های هلال احمر ایران (نجف و کربلا) و بیمارستان‌های طرف همکاری با مرکز خدمات طلاب',
    mapUrl: '',
    notes:
      healthcareRaw?.disclaimer ||
      'برای یافتن پزشک متخصص فارسی‌زبان مطمئن، ابتدا با درمانگاه هلال احمر شهر یا دفتر مرکز خدمات طلاب هماهنگ کنید.',
    languages: ['فارسی', 'عربی'],
    sourceName: 'healthcare.json',
    sourceUrl: '',
    checkedAt: updatedAt,
    validUntil: '2028-12-31',
    status: 'verified',
  });

  return {
    schemaVersion: 2,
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
    summary?: string;
    timelineNote?: string;
    steps?: string[];
    checklist?: string[];
    iraqDomesticSteps?: string[];
    forIranianResidents?: string;
    feeNote?: string;
    reportedFeesIqd?: string;
    internationalPermit?: string;
    exemptionsLegacyNote?: string;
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
  'entry-study-residency': {
    items: [23, 24],
    ar: 'تأشيرة الدخول والإقامة الحوزوية والدراسية',
    authority: 'مدیریت امور اقامت عراق (مديرية شؤون الإقامة) و مرکز آموزشی/حوزه',
  },
  'house-renting-and-setup': {
    items: [26],
    ar: 'عقد إيجار الدار وتأسيس السكن',
    authority: 'مالک منزل، دفتر املاک (دلال) و مختار محله',
  },
  'medical-screening-wafideen': {
    items: [28],
    ar: 'الفحص الطبي للوافدين للإقامة',
    authority: 'دائرة الصحة استان (مرکز آزمایشات وافدین)',
  },
  'driving-license-idp': {
    items: [36],
    ar: 'إجازة السوق العراقية والدولية (IDP)',
    authority: 'مديرية المرور العامة عراق / کانون جهانگردی و اتومبیلرانی ایران',
  },
  'banking-and-cards': {
    items: [37],
    ar: 'فتح الحساب المصرفي وبطاقات Visa / Mastercard',
    authority: 'بانک‌های مجاز عراق (تحت نظارت بانک مرکزی عراق)',
  },
  'sakan-card': {
    items: [38],
    ar: 'بطاقة السكن وتأييد السكن (مختار المنطقة)',
    authority: 'مختار محله و دفتر اطلاعات (مكتب المعلومات)',
  },
};

export function adaptGuidesAdminPack(raw: RawGuidesAdminPack | null): GuidesFile | null {
  if (!raw || !Array.isArray(raw.guides)) return null;
  const updatedAt = raw.updatedAt || '2026-12-25';
  const guides: GuideRecord[] = [];

  for (const g of raw.guides) {
    const meta = GUIDE_ID_TO_ITEMS[g.id];
    const itemNumbers = meta?.items ?? [23];
    const primarySrc = g.sources?.[0] ?? g.options?.[0]?.source;

    const normalizedPortals = (g.officialPortals ?? []).map((p) =>
      typeof p === 'string' ? { title: p, url: p } : { title: p.title || p.url, url: p.url }
    );
    const primaryPortal = normalizedPortals[0];

    // Build rich step list from whichever structured array/fields the guide provides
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
    if (g.exemptionsLegacyNote) {
      steps.push({ title: 'معافیت‌های گزارش‌شده قدیمی', detail: g.exemptionsLegacyNote });
    }

    const verifiedDocuments = [
      ...normalizedPortals.map((p) => (p.title === p.url ? p.url : `${p.title} (${p.url})`)),
      ...(g.sources ?? []).map((s) => `${s.title}`),
    ];

    const costAndUnit =
      g.feeNote || g.reportedFeesIqd || 'مطابق تعرفه روز اداره مربوطه (دینار عراق)';
    const deadline = g.timelineNote || 'پیش از پایان مهلت روادید یا اقامت اقدام شود';
    const nextStep =
      g.warning ||
      g.importantCaveat ||
      g.note ||
      'پیش از مراجعه حضوری، آخرین دستورالعمل را از درگاه رسمی بررسی کنید.';

    for (const itemNumber of itemNumbers) {
      guides.push({
        id: `${g.id}-${itemNumber}`,
        itemNumber,
        title: g.title,
        arabicServiceName: meta?.ar || g.title,
        city: 'نجف، کربلا و بغداد',
        scope: 'راهنمای رسمی بازسازی‌شده',
        audience: 'ایرانیان مقیم عراق، خانواده‌ها و طلاب',
        authority: meta?.authority || 'مراجع رسمی عراق و ایران',
        verifiedDocuments,
        steps,
        costAndUnit,
        deadline,
        primaryLink: primaryPortal?.url || primarySrc?.url || '',
        nextStep,
        inquiryQuestions: [
          {
            fa: 'مدارک دقیق مورد نیاز برای اتباع ایرانی مقیم چیست؟',
            ar: 'ما هي المستمسكات المطلوبة بدقة للمقيمين الإيرانيين؟',
          },
          {
            fa: 'آیا نیاز به تأییدیه مختار محله یا معرفی‌نامه مدرسه/دانشگاه دارد؟',
            ar: 'هل يتطلب تأييد مختار المنطقة أو كتاب تأييد من المدرسة/الجامعة؟',
          },
        ],
        ...sourceFields(primarySrc, updatedAt),
        status: 'verified',
      });
    }
  }

  return {
    schemaVersion: 2,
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
  const updatedAt = officialRaw?.updatedAt || emergencyRaw?.updatedAt || '2026-12-25';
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
        ...sourceFields(l.source, updatedAt),
        sourceUrl: l.url,
        status: 'verified',
      });
    });
  });

  // 44: Verified Community Official Channels
  (noticesRaw?.telegramGroupsDirectory?.verifiedOfficialChannelsOnly ?? []).forEach((ch, idx) => {
    links.push({
      id: `comm-ch-${idx + 1}`,
      itemNumber: 44,
      group: 'community',
      title: ch.title,
      topic: 'کانال رسمی تأییدشده',
      description: noticesRaw?.telegramGroupsDirectory?.note || '',
      city: 'سراسری عراق',
      scope: 'جامعه ایرانیان',
      ...sourceFields(ch.source, updatedAt),
      sourceUrl: ch.url,
      status: 'verified',
    });
  });

  // 45: Hawza Links (Maraji Offices + Digital Libraries + Seminaries with URL)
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
      status: 'verified',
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
      status: 'verified',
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
      status: 'verified' as RecordStatus,
    })),
    ...(emergencyRaw?.kurdistanRegion ?? []).map((e, idx) => ({
      id: `emg-krd-${idx + 1}`,
      title: `${e.title} (اقلیم کردستان)`,
      number: e.number,
      city: 'اقلیم کردستان',
      scope: 'اضطراری اقلیم',
      ...sourceFields(e.source, updatedAt),
      status: 'verified' as RecordStatus,
    })),
  ];

  return {
    schemaVersion: 2,
    updatedAt,
    notes: officialRaw?.antiPhishingNote || '',
    links,
    emergencyNumbers,
  };
}
