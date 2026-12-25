import type {
  CustomsFile,
  DirectoryFile,
  GuidesFile,
  HolidaysFile,
  LinksFile,
  LoadedDataset,
  LunarFile,
  NoticesFile,
  PrayerFile,
  RatesFile,
} from '../types/data';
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
  const [ratesR, customsR, holidaysR, lunarR, prayerR, noticesR, directoryR, guidesR, linksR, fixtureR] =
    await Promise.all([
      fetchJsonSafe<RatesFile>(`${base}/rates.json`),
      fetchJsonSafe<CustomsFile>(`${base}/customs.json`),
      fetchJsonSafe<HolidaysFile>(`${base}/holidays.json`),
      fetchJsonSafe<LunarFile>(`${base}/lunar.json`),
      fetchJsonSafe<PrayerFile>(`${base}/prayer.json`),
      fetchJsonSafe<NoticesFile>(`${base}/notices.json`),
      fetchJsonSafe<DirectoryFile>(`${base}/directory.json`),
      fetchJsonSafe<GuidesFile>(`${base}/guides.json`),
      fetchJsonSafe<LinksFile>(`${base}/links.json`),
      useFixtures ? fetchJsonSafe<FixtureBundle>(`${base}/fixtures/demo.json`) : Promise.resolve({ data: null }),
    ]);

  const errors: Record<string, string> = {};
  if (ratesR.error) errors.rates = ratesR.error;
  if (customsR.error) errors.customs = customsR.error;
  if (holidaysR.error) errors.holidays = holidaysR.error;
  if (lunarR.error) errors.lunar = lunarR.error;
  if (prayerR.error) errors.prayer = prayerR.error;
  if (noticesR.error) errors.notices = noticesR.error;
  if (directoryR.error) errors.directory = directoryR.error;
  if (guidesR.error) errors.guides = guidesR.error;
  if (linksR.error) errors.links = linksR.error;

  let rates = ratesR.data;
  let customs = customsR.data;
  let holidays = holidaysR.data;
  let lunar = lunarR.data;
  let notices = noticesR.data;

  // Normalize local ./data/rates.json (emam.my daily Cron JSON with tomanPerDinar, tomanPerDollar, tomanPerEuro, updatedAt, note)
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
        records: [...fx.holidays.records.map((r) => ({ ...r, isFixture: true })), ...holidays.records],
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
    prayer: prayerR.data,
    notices,
    directory: directoryR.data,
    guides: guidesR.data,
    links: linksR.data,
    fixtureActive: Boolean(fx),
    errors,
  };
}
