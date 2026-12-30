import type {
  BordersRoutesFile,
  CustomsFile,
  EmergencyContactsFile,
  FiqhUnitsFile,
  GlossaryPhrasesFile,
  HolidaysFile,
  LoadedDataset,
  LunarFile,
  NoticesFile,
  RatesFile,
  RegistryRulesFile,
  SiteConfigFile,
  TelecomUssdFile,
  TemplatesFile,
} from '../types/data';
import {
  adaptDirectoryPacks,
  adaptGuidesAdminPack,
  adaptHolidaysPack,
  adaptLinksPacks,
  adaptLunarAndCountdowns,
  adaptNoticesPack,
  adaptPrayerCitiesPack,
  adaptRegistryRulesToCustoms,
} from './contentPackAdapter';
import { fetchExternalRatesFeed, parseExternalRatesFeed } from './ratesFeed';

export interface DataFileHealth {
  file: string;
  ok: boolean;
  updatedAt?: string;
  error?: string;
}

async function fetchJsonSafe<T>(
  path: string,
  bustCache = false
): Promise<{ data: T | null; error?: string }> {
  const url = bustCache ? `${path}${path.includes('?') ? '&' : '?'}t=${Date.now()}` : path;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      return { data: null, error: `خطا در خواندن فایل (${res.status})` };
    }
    const data = (await res.json()) as T;
    return { data };
  } catch {
    return { data: null, error: 'دسترسی به فایل داده میسر نشد' };
  }
}

const DATA_SNAPSHOT_KEY = 'iraqyar_data_snapshot_v1';

function readUpdatedAt(obj: unknown): string | undefined {
  if (obj && typeof obj === 'object' && 'updatedAt' in obj) {
    const val = (obj as { updatedAt?: unknown }).updatedAt;
    return typeof val === 'string' ? val : undefined;
  }
  return undefined;
}

interface FixtureBundle {
  rates?: { records?: RatesFile['records'] };
  customs?: { rules?: CustomsFile['rules'] };
  lunar?: { announcements?: LunarFile['announcements'] };
  holidays?: { records?: HolidaysFile['records'] };
  notices?: {
    lessonStatuses?: NoticesFile['lessonStatuses'];
    notices?: NoticesFile['notices'];
  };
}

export async function loadAllData(
  useFixtures: boolean,
  customRatesFeedUrl = '',
  bustCache = false
): Promise<LoadedDataset> {
  const base = './data';

  const [
    ratesR,
    siteR,
    registryRulesR,
    holidaysRawR,
    lunarOverridesR,
    countdownsR,
    prayerCitiesR,
    noticesRawR,
    schoolsR,
    seminariesR,
    missionsR,
    healthcareR,
    guidesAdminR,
    officialLinksR,
    bordersRoutesR,
    emergencyContactsR,
    telecomUssdR,
    glossaryPhrasesR,
    fiqhUnitsR,
    templatesR,
    fixtureR,
  ] = await Promise.all([
    fetchJsonSafe<RatesFile>(`${base}/rates.json`, bustCache),
    fetchJsonSafe<SiteConfigFile>(`${base}/site.json`, bustCache),
    fetchJsonSafe<RegistryRulesFile>(`${base}/registry-rules.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/holidays.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/lunar-overrides.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/countdowns.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/prayer-cities.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/notices.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/schools-iraq.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/seminaries-and-libraries.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/missions-iraq.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/healthcare.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/guides-admin.json`, bustCache),
    fetchJsonSafe<Record<string, unknown>>(`${base}/official-links.json`, bustCache),
    fetchJsonSafe<BordersRoutesFile>(`${base}/borders-routes.json`, bustCache),
    fetchJsonSafe<EmergencyContactsFile>(`${base}/emergency-contacts.json`, bustCache),
    fetchJsonSafe<TelecomUssdFile>(`${base}/telecom-ussd.json`, bustCache),
    fetchJsonSafe<GlossaryPhrasesFile>(`${base}/glossary-phrases.json`, bustCache),
    fetchJsonSafe<FiqhUnitsFile>(`${base}/fiqh-units.json`, bustCache),
    fetchJsonSafe<TemplatesFile>(`${base}/templates.json`, bustCache),
    useFixtures
      ? fetchJsonSafe<FixtureBundle>(`${base}/fixtures/demo.json`, bustCache)
      : Promise.resolve({ data: null }),
  ]);

  const fileHealth: DataFileHealth[] = [
    ['rates.json', ratesR],
    ['site.json', siteR],
    ['registry-rules.json', registryRulesR],
    ['holidays.json', holidaysRawR],
    ['lunar-overrides.json', lunarOverridesR],
    ['countdowns.json', countdownsR],
    ['prayer-cities.json', prayerCitiesR],
    ['notices.json', noticesRawR],
    ['schools-iraq.json', schoolsR],
    ['seminaries-and-libraries.json', seminariesR],
    ['missions-iraq.json', missionsR],
    ['healthcare.json', healthcareR],
    ['guides-admin.json', guidesAdminR],
    ['official-links.json', officialLinksR],
    ['borders-routes.json', bordersRoutesR],
    ['emergency-contacts.json', emergencyContactsR],
    ['telecom-ussd.json', telecomUssdR],
    ['glossary-phrases.json', glossaryPhrasesR],
    ['fiqh-units.json', fiqhUnitsR],
    ['templates.json', templatesR],
  ].map(([file, res]) => {
    const r = res as { data: unknown; error?: string };
    return {
      file: String(file),
      ok: r.data !== null && !r.error,
      updatedAt: readUpdatedAt(r.data),
      error: r.error,
    };
  });

  const errors: Record<string, string> = {};
  if (ratesR.error) errors.rates = ratesR.error;
  if (registryRulesR.error) errors.customs = registryRulesR.error;
  if (holidaysRawR.error) errors.holidays = holidaysRawR.error;
  if (lunarOverridesR.error) errors.lunar = lunarOverridesR.error;
  if (prayerCitiesR.error) errors.prayer = prayerCitiesR.error;
  if (noticesRawR.error) errors.notices = noticesRawR.error;
  if (guidesAdminR.error) errors.guides = guidesAdminR.error;
  if (officialLinksR.error) errors.links = officialLinksR.error;

  let rates = ratesR.data;
  let customs = adaptRegistryRulesToCustoms(registryRulesR.data);
  let holidays = adaptHolidaysPack(holidaysRawR.data as Parameters<typeof adaptHolidaysPack>[0]);
  let lunar = adaptLunarAndCountdowns(
    lunarOverridesR.data as Parameters<typeof adaptLunarAndCountdowns>[0],
    countdownsR.data as Parameters<typeof adaptLunarAndCountdowns>[1]
  );
  const prayer = adaptPrayerCitiesPack(
    prayerCitiesR.data as Parameters<typeof adaptPrayerCitiesPack>[0]
  );
  let notices = adaptNoticesPack(noticesRawR.data as Parameters<typeof adaptNoticesPack>[0]);
  const directory = adaptDirectoryPacks(
    schoolsR.data as Parameters<typeof adaptDirectoryPacks>[0],
    seminariesR.data as Parameters<typeof adaptDirectoryPacks>[1],
    missionsR.data as Parameters<typeof adaptDirectoryPacks>[2],
    healthcareR.data as Parameters<typeof adaptDirectoryPacks>[3]
  );
  const guides = adaptGuidesAdminPack(
    guidesAdminR.data as Parameters<typeof adaptGuidesAdminPack>[0]
  );
  const links = adaptLinksPacks(
    officialLinksR.data as Parameters<typeof adaptLinksPacks>[0],
    noticesRawR.data as Parameters<typeof adaptLinksPacks>[1],
    seminariesR.data as Parameters<typeof adaptLinksPacks>[2],
    emergencyContactsR.data
  );

  // Normalize local ./data/rates.json (emam.my Cron JSON: IQD/USD/EUR + optional TGJU gold/coin/ounce fields)
  if (!useFixtures && rates) {
    const rawRates = rates as RatesFile & {
      note?: string;
      updatedAtTime?: string;
      goldSource?: string;
      tehranGold18kToman?: number;
      tehranGoldMesghalToman?: number;
      tehranEmamiCoinToman?: number;
      globalGoldOunceUsd?: number;
      iraqGold21kGramEstimatedIqd?: number;
      iraqGold21kMithqalEstimatedIqd?: number;
    };
    const posNum = (v: unknown): number | undefined =>
      typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
    const goldSnap = {
      tehran18kGramToman: posNum(rawRates.tehranGold18kToman),
      tehranMesghalToman: posNum(rawRates.tehranGoldMesghalToman),
      tehranEmamiCoinToman: posNum(rawRates.tehranEmamiCoinToman),
      globalOunceUsd: posNum(rawRates.globalGoldOunceUsd),
      iraq21kGramEstimatedIqd: posNum(rawRates.iraqGold21kGramEstimatedIqd),
      iraq21kMithqalEstimatedIqd: posNum(rawRates.iraqGold21kMithqalEstimatedIqd),
      updatedAt: rawRates.updatedAt,
      updatedAtTime: typeof rawRates.updatedAtTime === 'string' ? rawRates.updatedAtTime : undefined,
      source: typeof rawRates.goldSource === 'string' ? rawRates.goldSource : 'TGJU',
    };
    const hasGold = Boolean(
      goldSnap.tehran18kGramToman ||
        goldSnap.tehranMesghalToman ||
        goldSnap.tehranEmamiCoinToman ||
        goldSnap.globalOunceUsd
    );

    const localParsed = parseExternalRatesFeed(rawRates, './data/rates.json');
    if (localParsed.ok && localParsed.records.length > 0) {
      const existing = Array.isArray(rawRates.records) ? rawRates.records : [];
      const parsedCurrencies = new Set(localParsed.records.map((r) => r.currency));
      rates = {
        schemaVersion: rawRates.schemaVersion ?? 1,
        updatedAt: rawRates.updatedAt ?? localParsed.records[0].checkedAt,
        updatedAtTime: typeof rawRates.updatedAtTime === 'string' ? rawRates.updatedAtTime : undefined,
        externalFeedUrl: rawRates.externalFeedUrl ?? '',
        notes: rawRates.notes || rawRates.note || '',
        records: [
          ...localParsed.records,
          ...existing.filter((r) => !parsedCurrencies.has(r.currency)),
        ],
        gold: hasGold ? goldSnap : undefined,
      };
    }
  }

  // Optional external rates JSON feed (priority: user URL > VITE_RATES_FEED_URL > rates.json externalFeedUrl)
  const envFeedUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_RATES_FEED_URL
      ? String(import.meta.env.VITE_RATES_FEED_URL)
      : '';
  const activeFeedUrl =
    customRatesFeedUrl.trim() || envFeedUrl.trim() || rates?.externalFeedUrl?.trim() || '';

  if (!useFixtures && activeFeedUrl) {
    const ext = await fetchExternalRatesFeed(activeFeedUrl);
    if (ext.ok && ext.records.length > 0) {
      const existing = rates?.records ?? [];
      const extCurrencies = new Set(ext.records.map((r) => r.currency));
      rates = {
        schemaVersion: rates?.schemaVersion ?? 1,
        updatedAt: ext.records[0].checkedAt,
        externalFeedUrl: activeFeedUrl,
        notes: rates?.notes ?? '',
        records: [...ext.records, ...existing.filter((r) => !extCurrencies.has(r.currency))],
      };
    } else if (ext.error) {
      errors.ratesFeed = ext.error;
    }
  }

  const fx = useFixtures ? fixtureR.data : null;
  if (fx) {
    if (rates && fx.rates?.records) {
      rates = {
        ...rates,
        records: fx.rates.records.map((r) => ({ ...r, isFixture: true })),
      };
    }
    if (customs && fx.customs?.rules) {
      customs = {
        ...customs,
        rules: [...fx.customs.rules.map((r) => ({ ...r, isFixture: true })), ...customs.rules],
      };
    }
    if (lunar && fx.lunar?.announcements) {
      const fxAuths = new Set(fx.lunar.announcements.map((a) => a.authority));
      lunar = {
        ...lunar,
        announcements: [
          ...fx.lunar.announcements.map((a) => ({ ...a, isFixture: true })),
          ...lunar.announcements.filter((a) => !fxAuths.has(a.authority)),
        ],
      };
    }
    if (holidays && fx.holidays?.records) {
      holidays = {
        ...holidays,
        records: [
          ...fx.holidays.records.map((r) => ({ ...r, isFixture: true })),
          ...holidays.records,
        ],
      };
    }
    if (notices && fx.notices) {
      notices = {
        ...notices,
        lessonStatuses: [
          ...(fx.notices.lessonStatuses ?? []).map((l) => ({ ...l, isFixture: true })),
          ...notices.lessonStatuses,
        ],
        notices: [
          ...(fx.notices.notices ?? []).map((n) => ({ ...n, isFixture: true })),
          ...notices.notices,
        ],
      };
    }
  }

  const result: LoadedDataset = {
    rates,
    customs,
    holidays,
    lunar,
    prayer,
    notices,
    directory,
    guides,
    links,
    site: siteR.data,
    registryRules: registryRulesR.data,
    bordersRoutes: bordersRoutesR.data,
    emergencyContacts: emergencyContactsR.data,
    telecomUssd: telecomUssdR.data,
    glossaryPhrases: glossaryPhrasesR.data,
    fiqhUnits: fiqhUnitsR.data,
    templates: templatesR.data,
    loadedAt: new Date().toISOString(),
    fileHealth,
    fixtureActive: Boolean(fx),
    errors,
  };

  // Persist lightweight offline snapshot when live data loaded cleanly; fallback if completely offline
  const loadedCount = fileHealth.filter((f) => f.ok).length;
  if (loadedCount >= 10 && !useFixtures) {
    try {
      localStorage.setItem(DATA_SNAPSHOT_KEY, JSON.stringify(result));
    } catch {
      // ignore storage quota
    }
    return result;
  }

  if (loadedCount === 0 && !useFixtures) {
    try {
      const cached = localStorage.getItem(DATA_SNAPSHOT_KEY);
      if (cached) {
        return {
          ...(JSON.parse(cached) as LoadedDataset),
          errors: { ...errors, offline: 'اتصال اینترنت برقرار نبود؛ آخرین نسخه ذخیره‌شده داده‌ها نمایش داده شد.' },
        };
      }
    } catch {
      // ignore
    }
  }

  return result;
}
