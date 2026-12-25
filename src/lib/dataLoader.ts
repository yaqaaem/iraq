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

async function fetchJsonSafe<T>(path: string): Promise<{ data: T | null; error?: string }> {
  try {
    const res = await fetch(path, { cache: 'no-store' });
    if (!res.ok) {
      return { data: null, error: `خطا در خواندن فایل (${res.status})` };
    }
    const data = (await res.json()) as T;
    return { data };
  } catch {
    return { data: null, error: 'دسترسی به فایل داده میسر نشد' };
  }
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
  customRatesFeedUrl = ''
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
    fetchJsonSafe<RatesFile>(`${base}/rates.json`),
    fetchJsonSafe<SiteConfigFile>(`${base}/site.json`),
    fetchJsonSafe<RegistryRulesFile>(`${base}/registry-rules.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/holidays.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/lunar-overrides.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/countdowns.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/prayer-cities.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/notices.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/schools-iraq.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/seminaries-and-libraries.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/missions-iraq.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/healthcare.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/guides-admin.json`),
    fetchJsonSafe<Record<string, unknown>>(`${base}/official-links.json`),
    fetchJsonSafe<BordersRoutesFile>(`${base}/borders-routes.json`),
    fetchJsonSafe<EmergencyContactsFile>(`${base}/emergency-contacts.json`),
    fetchJsonSafe<TelecomUssdFile>(`${base}/telecom-ussd.json`),
    fetchJsonSafe<GlossaryPhrasesFile>(`${base}/glossary-phrases.json`),
    fetchJsonSafe<FiqhUnitsFile>(`${base}/fiqh-units.json`),
    fetchJsonSafe<TemplatesFile>(`${base}/templates.json`),
    useFixtures
      ? fetchJsonSafe<FixtureBundle>(`${base}/fixtures/demo.json`)
      : Promise.resolve({ data: null }),
  ]);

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

  // Normalize local ./data/rates.json (emam.my daily Cron JSON: tomanPerDinar, tomanPerDollar, tomanPerEuro, updatedAt, note)
  if (!useFixtures && rates) {
    const rawRates = rates as RatesFile & { note?: string };
    const localParsed = parseExternalRatesFeed(rawRates, './data/rates.json');
    if (localParsed.ok && localParsed.records.length > 0) {
      const existing = Array.isArray(rawRates.records) ? rawRates.records : [];
      const parsedCurrencies = new Set(localParsed.records.map((r) => r.currency));
      rates = {
        schemaVersion: rawRates.schemaVersion ?? 1,
        updatedAt: rawRates.updatedAt ?? localParsed.records[0].checkedAt,
        externalFeedUrl: rawRates.externalFeedUrl ?? '',
        notes: rawRates.notes || rawRates.note || '',
        records: [
          ...localParsed.records,
          ...existing.filter((r) => !parsedCurrencies.has(r.currency)),
        ],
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

  return {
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
    fixtureActive: Boolean(fx),
    errors,
  };
}
