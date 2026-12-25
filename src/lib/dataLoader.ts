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

export async function loadAllData(useFixtures: boolean): Promise<LoadedDataset> {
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
