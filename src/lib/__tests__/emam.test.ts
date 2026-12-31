import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import {
  calculateCustomsFromRule,
  calculateSettlementBudget,
  compareIraqVsIranPurchase,
  convertPriceToEur,
  convertTriCurrency,
} from '../finance';
import { runInstantSearch } from '../search';
import { createDefaultState, validateBackupPayload } from '../storage';
import {
  formatIsoDateFa,
  getEffectiveStatus,
  isSafeHttpUrl,
  parseLocalizedNumber,
  parsePositiveRate,
} from '../text';
import {
  adaptDirectoryPacks,
  adaptGuidesAdminPack,
  adaptHolidaysPack,
  adaptLinksPacks,
  adaptLunarAndCountdowns,
  adaptNoticesPack,
  adaptPrayerCitiesPack,
  adaptRegistryRulesToCustoms,
} from '../contentPackAdapter';
import type {
  BordersRoutesFile,
  EmergencyContactsFile,
  FiqhUnitsFile,
  GlossaryPhrasesFile,
  LoadedDataset,
  RegistryRulesFile,
  SiteConfigFile,
  TelecomUssdFile,
  TemplatesFile,
} from '../../types/data';

function readDataJson<T>(filename: string): T {
  return JSON.parse(readFileSync(resolve(process.cwd(), 'public/data', filename), 'utf-8')) as T;
}

describe('emam.my end-of-turn verification suite', () => {
  it('1. converts tri-currency and Iraq+registry total accurately with manual rates', () => {
    const tri = convertTriCurrency(1000, 'IQD', 100, 100000);
    expect(tri).not.toBeNull();
    expect(tri!.toman).toBe(100000);
    expect(tri!.usd).toBe(1);

    const cmp = compareIraqVsIranPurchase({
      iraqPrice: 500000,
      iraqCurrency: 'IQD',
      purchaseRateTomanPerUnit: 100,
      registrationCostToman: 5000000,
      iranPriceToman: 60000000,
    });
    expect(cmp).not.toBeNull();
    expect(cmp!.totalIraqPathToman).toBe(55000000);

    // Rejects zero and negative rates, parses Persian/Arabic/Latin numbers with separators
    expect(parsePositiveRate('0')).toBeNull();
    expect(parsePositiveRate('-100')).toBeNull();
    expect(parsePositiveRate('abc')).toBeNull();
    expect(parseLocalizedNumber('۱٬۰۰۰٬۵۰۰')).toBe(1000500);
    expect(parseLocalizedNumber('١٢٥,٠٠٠')).toBe(125000);
  });

  it('2. calculates settlement first-month cash without double counting monthly expenses', () => {
    const summary = calculateSettlementBudget(
      [
        { id: '1', label: 'initial', category: 'initial', amount: 100 },
        { id: '2', label: 'deposit', category: 'deposit', amount: 200 },
        { id: '3', label: 'monthly', category: 'monthly', amount: 300 },
      ],
      1
    );
    expect(summary.initialPurchase).toBe(100);
    expect(summary.refundableDeposit).toBe(200);
    expect(summary.monthlyExpense).toBe(300);
    expect(summary.firstMonthCashNeeded).toBe(600);
  });

  it('3. resolves both "بطاقة السكن" and "کارت سکن" to guide #/guide/38 and validates backups & URLs', () => {
    const guidesJson = adaptGuidesAdminPack(
      readDataJson<Parameters<typeof adaptGuidesAdminPack>[0]>('guides-admin.json')
    );
    expect(guidesJson).not.toBeNull();

    const dataset: LoadedDataset = {
      rates: null,
      customs: null,
      holidays: null,
      lunar: null,
      prayer: null,
      notices: null,
      directory: null,
      guides: guidesJson,
      links: null,
      fixtureActive: false,
      errors: {},
    };

    const resArabic = runInstantSearch('بطاقة السكن', dataset, 'نجف');
    const resPersian = runInstantSearch('کارت سکن', dataset, 'نجف');

    expect(resArabic[0]?.route).toBe('#/guide/38');
    expect(resPersian[0]?.route).toBe('#/guide/38');

    // Backup validation: valid passes, corrupted/wrong schema fails cleanly
    const validBackup = validateBackupPayload(createDefaultState());
    expect(validBackup.valid).toBe(true);

    const invalidBackup = validateBackupPayload({ schemaVersion: 999, city: 'نامعتبر' });
    expect(invalidBackup.valid).toBe(false);

    // Safe URL validation
    expect(isSafeHttpUrl('https://mikhak.mfa.gov.ir')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
  });

  it('4. verifies fixture data has differing lunar dates, Iraq-only holiday, and expired notice filtering', () => {
    const fx = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/data/fixtures/demo.json'), 'utf-8')
    );

    const iranLunar = fx.lunar.announcements.find((a: { authority: string }) => a.authority === 'iran_official');
    const sistaniLunar = fx.lunar.announcements.find((a: { authority: string }) => a.authority === 'sistani_office');
    expect(iranLunar.hijriDay).not.toBe(sistaniLunar.hijriDay);

    const iqOnly = fx.holidays.records.find((h: { country: string }) => h.country === 'IQ');
    expect(iqOnly).toBeDefined();

    const expiredNotice = fx.notices.notices.find((n: { id: string }) => n.id === 'fixture-notice-expired');
    const activeNotice = fx.notices.notices.find((n: { id: string }) => n.id === 'fixture-notice-active');
    const refNow = new Date('2026-12-25T12:00:00Z');
    expect(getEffectiveStatus(expiredNotice.status, expiredNotice.validUntil, refNow)).toBe('expired');
    expect(getEffectiveStatus(activeNotice.status, activeNotice.validUntil, refNow)).toBe('verified');
  });

  it('5. builds a 2-page PDF from two PNG images and verifies page 2 exists', async () => {
    // Minimal valid 1x1 PNG bytes
    const pngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const pngBytes = Uint8Array.from(Buffer.from(pngBase64, 'base64'));

    const doc = await PDFDocument.create();
    for (let i = 0; i < 2; i++) {
      const embedded = await doc.embedPng(pngBytes);
      const page = doc.addPage([200, 300]);
      page.drawImage(embedded, { x: 0, y: 0, width: 200, height: 300 });
    }
    const savedBytes = await doc.save();

    const loaded = await PDFDocument.load(savedBytes);
    expect(loaded.getPageCount()).toBe(2);
    const secondPage = loaded.getPage(1);
    expect(secondPage.getWidth()).toBe(200);
    expect(secondPage.getHeight()).toBe(300);
  });

  it('6. parses both native records[] and zaer-iqd-rate.json flat keys accurately', async () => {
    const { parseExternalRatesFeed } = await import('../ratesFeed');

    const flat1 = parseExternalRatesFeed(
      {
        tomanPerDinar: 100,
        tomanPerDollar: 100000,
        updatedAt: '2026-12-25T10:00:00+03:30',
        sourceName: 'zaer-iqd-rate',
      },
      'https://example.org/zaer-iqd-rate.json'
    );
    expect(flat1.ok).toBe(true);
    expect(flat1.records.find((r) => r.currency === 'IQD')?.tomanPerUnit).toBe(100);
    expect(flat1.records.find((r) => r.currency === 'USD')?.tomanPerUnit).toBe(100000);

    const flat1000 = parseExternalRatesFeed({
      tomanPer1000Dinar: 105000,
      usd_toman: '98,500',
    });
    expect(flat1000.ok).toBe(true);
    expect(flat1000.records.find((r) => r.currency === 'IQD')?.tomanPerUnit).toBe(105);
    expect(flat1000.records.find((r) => r.currency === 'USD')?.tomanPerUnit).toBe(98500);
  });

  it('7. calculates Iran 1405 passenger mobile customs accurately for 200,000 IQD and tiered EUR brackets', () => {
    const registryRaw = readDataJson<RegistryRulesFile>('registry-rules.json');
    const customsFile = adaptRegistryRulesToCustoms(registryRaw);
    expect(customsFile).not.toBeNull();
    const rule = customsFile!.rules[0];
    expect(rule).toBeDefined();
    // C-01 fail-closed: registry-rules.json cites secondary_source, so status must never be falsely promoted to verified
    expect(rule.status).toBe('unverified');

    const eurFrom200kIqd = convertPriceToEur(
      200000,
      'IQD',
      rule.defaultIqdPerEur ?? 1670.53,
      rule.defaultUsdPerEur ?? 1.0742
    );
    expect(eurFrom200kIqd).not.toBeNull();
    expect(eurFrom200kIqd!).toBeLessThan(600);

    const res200k = calculateCustomsFromRule(
      eurFrom200kIqd!,
      rule.defaultCustomsBaseRateTomanPerEur ?? 72000,
      rule
    );
    expect(res200k).not.toBeNull();
    // 1405 under-600 EUR passenger bracket = 6% (4% customs + 2% commercial benefit)
    expect(res200k!.dutyPercent).toBe(6);
    expect(res200k!.totalToman).toBeGreaterThan(0);

    // 750 EUR falls in 600–900 EUR bracket (25% passenger duty)
    const res750Eur = calculateCustomsFromRule(750, 72000, rule);
    expect(res750Eur).not.toBeNull();
    expect(res750Eur!.dutyPercent).toBe(25);
    expect(res750Eur!.totalToman).toBeGreaterThan(res200k!.totalToman);

    // 1100 EUR falls in >900 EUR bracket (40% passenger duty)
    const res1100Eur = calculateCustomsFromRule(1100, 72000, rule);
    expect(res1100Eur).not.toBeNull();
    expect(res1100Eur!.dutyPercent).toBe(40);
  });

  it('8. reads exact emam.my public/data/rates.json, formats Jalaali updatedAt, and anchors customs base to it', async () => {
    const { parseExternalRatesFeed } = await import('../ratesFeed');
    const rawRates = readDataJson<Record<string, unknown>>('rates.json');
    const parsed = parseExternalRatesFeed(rawRates, './data/rates.json');
    expect(parsed.ok).toBe(true);

    const iqd = parsed.records.find((r) => r.currency === 'IQD');
    const usd = parsed.records.find((r) => r.currency === 'USD');
    const eur = parsed.records.find((r) => r.currency === 'EUR');
    expect(iqd?.tomanPerUnit).toBe(186.3);
    expect(usd?.tomanPerUnit).toBe(289710);
    expect(eur?.tomanPerUnit).toBe(311220);
    expect(iqd?.sourceName).toBe('نرخ تقریبی بازار آزاد');
    expect(formatIsoDateFa(iqd?.checkedAt)).toBe('۱۴۰۵/۱۰/۰۴');

    // Quad-currency conversion includes EUR
    const quad = convertTriCurrency(
      200000,
      'IQD',
      iqd!.tomanPerUnit!,
      usd!.tomanPerUnit!,
      eur!.tomanPerUnit!
    );
    expect(quad).not.toBeNull();
    expect(quad!.toman).toBeCloseTo(37260000, 0);
    expect(quad!.eur!).toBeCloseTo(37260000 / 311220, 4);

    // Customs calculation anchored to rates.json gives exact 37,260,000 Toman base for 200,000 IQD
    const customsFile = adaptRegistryRulesToCustoms(readDataJson<RegistryRulesFile>('registry-rules.json'))!;
    const iqdPerEur = eur!.tomanPerUnit! / iqd!.tomanPerUnit!;
    const eurVal = convertPriceToEur(200000, 'IQD', iqdPerEur, eur!.tomanPerUnit! / usd!.tomanPerUnit!);
    const breakdown = calculateCustomsFromRule(eurVal!, eur!.tomanPerUnit!, customsFile.rules[0]);
    expect(breakdown).not.toBeNull();
    expect(breakdown!.customsBaseToman).toBeCloseTo(37260000, 0);
    expect(breakdown!.dutyPercent).toBe(6);
  });

  it('9. normalizes Persian ی and Arabic ي identically for عراقیار and includes all SEO variants in index.html', async () => {
    const { normalizeSearchText } = await import('../text');
    expect(normalizeSearchText('عراقیار')).toBe(normalizeSearchText('عراقيار'));
    expect(normalizeSearchText('همه چیز برای زندگی در عراق')).toBe(
      normalizeSearchText('همه چيز براي زندگي در عراق')
    );

    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf-8');
    expect(html).toContain('عراقیار');
    expect(html).toContain('عراقيار');
    expect(html).toContain('IraqYar');
    expect(html).toContain('همه چیز برای زندگی در عراق');
    expect(html).toContain('همه چيز براي زندگي در عراق');
  });

  it('10. calculates Iraqi banknotes, multi-currency expense splits, fiqh weights, and .ics alarms accurately', async () => {
    const {
      buildReminderIcs,
      calculateBanknoteTotal,
      calculateExpenseSplit,
      convertFiqhWeight,
    } = await import('../iraqExtras');
    const { ACTIVE_ITEMS } = await import('../../data/catalog');

    // Banknote counter
    const notes = calculateBanknoteTotal({ 50000: 3, 25000: 2, 1000: 5, 250: 4 });
    expect(notes.totalIqd).toBe(206000);
    expect(notes.totalNotes).toBe(14);

    // Multi-currency group expense split
    const split = calculateExpenseSplit(
      ['علی', 'حسین', 'رضا'],
      [
        { id: 'e1', title: 'تاکسی', payer: 'علی', amount: 30000, currency: 'IQD' }, // 3,000,000 T
        { id: 'e2', title: 'هتل', payer: 'حسین', amount: 30, currency: 'USD' }, // 3,000,000 T
      ],
      100,
      100000
    );
    expect(split).not.toBeNull();
    expect(split!.totalToman).toBe(6000000);
    expect(split!.perPersonToman).toBe(2000000);
    expect(split!.transfers.length).toBe(2);
    expect(split!.transfers.every((t) => t.from === 'رضا' && t.amountToman === 1000000)).toBe(true);

    // Fiqh weight converter
    const fiqh = convertFiqhWeight(1, 'saa');
    expect(fiqh).not.toBeNull();
    expect(fiqh!.gram).toBe(3000);
    expect(fiqh!.mudd).toBe(4);
    const sharia = convertFiqhWeight(4, 'sharia_mithqal');
    expect(sharia!.sayrafi_mithqal).toBeCloseTo(3, 5);

    // .ics reminder export with 30-day & 7-day alarms
    const ics = buildReminderIcs(
      { id: 'rem-1', alias: 'سرپرست', docType: 'residency', expiryDate: '2027-03-15', note: 'تمدید نجف' },
      'اقامت عراق'
    );
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270315');
    expect(ics).toContain('TRIGGER:-P30D');
    expect(ics).toContain('TRIGGER:-P7D');

    // Newly activated tools exist in ACTIVE_ITEMS
    const activeIds = new Set(ACTIVE_ITEMS.map((i) => i.id));
    for (const id of [5, 7, 49, 52, 56, 58]) {
      expect(activeIds.has(id)).toBe(true);
    }
  });

  it('11. loads and adapts all 19 rebuilt content-pack JSON files in public/data cleanly', () => {
    const site = readDataJson<SiteConfigFile>('site.json');
    expect(site.brandName).toContain('عراقیار');

    const holidays = adaptHolidaysPack(readDataJson('holidays.json'));
    expect(holidays).not.toBeNull();
    expect(holidays!.records.filter((r) => r.country === 'IR').length).toBeGreaterThanOrEqual(20);
    expect(holidays!.records.filter((r) => r.country === 'IQ').length).toBeGreaterThanOrEqual(10);

    const lunar = adaptLunarAndCountdowns(
      readDataJson('lunar-overrides.json'),
      readDataJson('countdowns.json')
    );
    expect(lunar).not.toBeNull();
    expect(lunar!.occasions.length).toBeGreaterThanOrEqual(8);

    const prayer = adaptPrayerCitiesPack(readDataJson('prayer-cities.json'));
    expect(prayer).not.toBeNull();
    expect(prayer!.cities.length).toBe(9);

    const noticesRaw = readDataJson<Parameters<typeof adaptNoticesPack>[0]>('notices.json');
    const notices = adaptNoticesPack(noticesRaw);
    expect(notices).not.toBeNull();
    expect(notices!.lessonStatuses.length).toBeGreaterThan(0);
    expect(notices!.notes).toContain('اطلاعات تأییدشده');

    const schools = readDataJson<Parameters<typeof adaptDirectoryPacks>[0]>('schools-iraq.json');
    const seminaries = readDataJson<Parameters<typeof adaptDirectoryPacks>[1]>('seminaries-and-libraries.json');
    const missions = readDataJson<Parameters<typeof adaptDirectoryPacks>[2]>('missions-iraq.json');
    const healthcare = readDataJson<Parameters<typeof adaptDirectoryPacks>[3]>('healthcare.json');
    const directory = adaptDirectoryPacks(schools, seminaries, missions, healthcare);
    expect(directory).not.toBeNull();
    expect(directory!.items.length).toBeGreaterThanOrEqual(15);

    const emergency = readDataJson<EmergencyContactsFile>('emergency-contacts.json');
    const links = adaptLinksPacks(
      readDataJson('official-links.json'),
      noticesRaw as Parameters<typeof adaptLinksPacks>[1],
      seminaries as Parameters<typeof adaptLinksPacks>[2],
      emergency
    );
    expect(links).not.toBeNull();
    expect(links!.links.length).toBeGreaterThanOrEqual(10);
    expect(links!.emergencyNumbers.some((e) => e.number === '911')).toBe(true);

    const telecom = readDataJson<TelecomUssdFile>('telecom-ussd.json');
    expect(telecom.operators.length).toBe(3);
    const zain = telecom.operators.find((op) => op.id === 'zain-iraq');
    expect(zain?.ussdCodes.some((u) => u.code === '*100#')).toBe(true);
    expect(zain?.ussdCodes.some((u) => u.code === '*101#')).toBe(true);
    expect(zain?.ussdCodes.some((u) => u.code === '*142#' || u.code.includes('*141'))).toBe(false);

    const glossary = readDataJson<GlossaryPhrasesFile>('glossary-phrases.json');
    expect(glossary.terms.length).toBeGreaterThanOrEqual(200);
    expect(new Set(glossary.terms.map((term) => term.ar)).size).toBe(glossary.terms.length);
    expect(glossary.quickPhrases.length).toBeGreaterThanOrEqual(150);

    const fiqh = readDataJson<FiqhUnitsFile>('fiqh-units.json');
    expect(fiqh.units.length).toBeGreaterThanOrEqual(8);

    const borders = readDataJson<BordersRoutesFile>('borders-routes.json');
    expect(borders.borders.length).toBe(4);
    expect(borders.internalRoutes.length).toBe(2);

    const templates = readDataJson<TemplatesFile>('templates.json');
    expect(templates.templates.length).toBeGreaterThanOrEqual(15);
    expect(new Set(templates.templates.map((template) => template.id)).size).toBe(templates.templates.length);
  });

  it('12. verifies v3.0 contextual feedback engine, Iraq/Iran gold math, legal deadlines, Qibla bearing, and tools #8/#15/#55', async () => {
    const {
      buildFeedbackJsonPatch,
      formatFeedbackReportText,
      resolveRouteDataInfo,
    } = await import('../feedback');
    const {
      buildOccasionIcs,
      calculateDateDeadline,
      calculateDateRangeDetails,
      calculateQiblaBearing,
      convertIraqIranGold,
    } = await import('../iraqV3Extras');
    const { ACTIVE_ITEMS } = await import('../../data/catalog');

    // Contextual feedback route-to-data mapping & structured patch output
    const regInfo = resolveRouteDataInfo('#/tool/2');
    expect(regInfo.dataFile).toBe('data/registry-rules.json');
    const dirInfo = resolveRouteDataInfo('#/directory/29');
    expect(dirInfo.dataFile).toBe('data/schools-iraq.json');

    const reportText = formatFeedbackReportText({
      createdAt: '2026-12-25T10:00:00Z',
      kind: 'content_correction',
      route: '#/directory/29',
      sectionTitle: dirInfo.sectionTitle,
      itemTitle: 'مدرسه ایرانی نجف',
      dataFile: dirInfo.dataFile,
      suggestedText: 'شماره تماس جدید ثبت شود',
      city: 'نجف',
    });
    expect(reportText).toContain('data/schools-iraq.json');
    expect(reportText).toContain('مدرسه ایرانی نجف');

    const patch = buildFeedbackJsonPatch({
      id: 'fb-1',
      createdAt: '2026-12-25T10:00:00Z',
      kind: 'new_section',
      route: '#/feedback',
      sectionTitle: 'پیشنهاد بخش جدید',
      suggestedText: 'افزودن راهنمای اجاره خودرو',
      deliveryChannel: 'local_saved',
    });
    expect(patch.schema).toBe('iraqyar-feedback-v1');
    expect(patch.kind).toBe('new_section');

    // Gold conversion: 1 Iraqi mithqal (5g) of 21K gold = 4.375g pure 24K = 5.8333g of 18K Iran gold
    const gold = convertIraqIranGold({
      amount: 1,
      unit: 'iraqi_mithqal',
      karat: 21,
      unitPrice: 680000,
      priceCurrency: 'IQD',
      iqdToman: 186.3,
      usdToman: 289710,
      iran18kGramToman: 22000000,
    });
    expect(gold.gramsRaw).toBeCloseTo(5, 5);
    expect(gold.pure24kGrams).toBeCloseTo(4.375, 5);
    expect(gold.equivalent18kGrams).toBeCloseTo(5.83333, 3);
    expect(gold.totalPriceToman).toBeCloseTo(680000 * 186.3, 1);

    // Date deadline & range details
    const deadline = calculateDateDeadline('2026-12-25', 10, '2026-12-25');
    expect(deadline).not.toBeNull();
    expect(deadline!.isoDate).toBe('2027-01-04');
    expect(deadline!.daysFromToday).toBe(10);

    const range = calculateDateRangeDetails('2026-12-25', '2027-01-01');
    expect(range).not.toBeNull();
    expect(range!.absDays).toBe(7);
    expect(range!.iraqWorkingDays).toBe(5);
    expect(range!.iranWorkingDays).toBe(5);

    // Qibla bearing: Najaf (~32.00N, 44.33E) -> ~203°, Tehran (~35.69N, 51.39E) -> ~218°
    const qNajaf = calculateQiblaBearing(32.0, 44.33);
    expect(qNajaf.degrees).toBeGreaterThan(195);
    expect(qNajaf.degrees).toBeLessThan(215);
    const qTehran = calculateQiblaBearing(35.69, 51.39);
    expect(qTehran.degrees).toBeGreaterThan(212);
    expect(qTehran.degrees).toBeLessThan(225);

    // .ics occasion export
    const occIcs = buildOccasionIcs('اربعین حسینی', '2027-07-24', 'مناسبت زیارتی');
    expect(occIcs).toContain('BEGIN:VCALENDAR');
    expect(occIcs).toContain('DTSTART;VALUE=DATE:20270724');

    // Newly activated v3.0 tools #8, #15, #55 exist in ACTIVE_ITEMS
    const activeIds = new Set(ACTIVE_ITEMS.map((i) => i.id));
    expect(activeIds.has(8)).toBe(true);
    expect(activeIds.has(15)).toBe(true);
    expect(activeIds.has(55)).toBe(true);
  });

  it('13. verifies v4.0 cabotage, land vs air + excess books, market unit prices, Fitrah/Khums, flight deal tiers, and catalog coverage', async () => {
    const {
      calculateFitrah,
      calculateMultiCurrencyKhums,
      classifyFlightDealTier,
      compareLandVsAirTravel,
      compareMarketUnitPrices,
      estimateCarCabotage,
    } = await import('../iraqV4Extras');
    const { ACTIVE_ITEMS } = await import('../../data/catalog');

    // Dual-direction car cabotage anchored to rates.json
    const irToIq = estimateCarCabotage({
      direction: 'ir_to_iq',
      vehicleValueUsd: 12000,
      stayDays: 45,
      iqdToman: 186.3,
      usdToman: 289710,
      includeInternationalLicense: true,
      includeTransitPlate: true,
    });
    expect(irToIq.totalNonRefundableToman).toBeGreaterThan(0);
    expect(irToIq.totalNonRefundableIqd).toBeCloseTo(irToIq.totalNonRefundableToman / 186.3, 2);
    expect(irToIq.stayExceedsLimit).toBe(false);

    const iqToIrLong = estimateCarCabotage({
      direction: 'iq_to_ir',
      vehicleValueUsd: 18000,
      stayDays: 120,
      iqdToman: 186.3,
      usdToman: 289710,
      includeInternationalLicense: false,
      includeTransitPlate: false,
    });
    expect(iqToIrLong.stayExceedsLimit).toBe(true);
    expect(iqToIrLong.totalNonRefundableUsd).toBeGreaterThan(200);

    // Land vs air travel + talabeh excess book baggage
    const travel = compareLandVsAirTravel({
      passengers: 2,
      airTicketOneWayToman: 9_000_000,
      airTransferIqd: 25_000,
      freeBaggageKgPerPerson: 20,
      totalLuggageKg: 55, // 15 kg excess
      excessFeePerKgToman: 300_000,
      landIranLegToman: 1_500_000,
      landBorderFeeToman: 600_000,
      landIraqLegIqd: 20_000,
      landMealsToman: 500_000,
      iqdToman: 186.3,
    });
    expect(travel.airExcessKg).toBe(15);
    expect(travel.airExcessCostToman).toBe(4_500_000);
    expect(travel.cheaperMode).toBe('land');
    expect(travel.diffToman).toBeGreaterThan(0);

    // Market unit price comparator (750g vs 2kg)
    const basket = compareMarketUnitPrices(
      [
        { id: 'a', name: 'بسته ۷۵۰ گرمی', price: 4_500, currency: 'IQD', quantity: 750, unit: 'gram' }, // 6000 IQD/kg
        { id: 'b', name: 'بسته ۲ کیلویی', price: 10_000, currency: 'IQD', quantity: 2, unit: 'kg' }, // 5000 IQD/kg
      ],
      186.3,
      289710
    );
    expect(basket.length).toBe(2);
    expect(basket.find((i) => i.id === 'b')?.isCheapest).toBe(true);
    expect(basket.find((i) => i.id === 'a')?.pctMoreExpensive).toBeCloseTo(20, 1);

    // Fitrah (4 people * 3kg = 12kg) and multi-currency Khums (20% net surplus)
    const fitrah = calculateFitrah({
      peopleCount: 4,
      staplePricePerKg: 2_500,
      currency: 'IQD',
      iqdToman: 186.3,
    });
    expect(fitrah.totalKg).toBe(12);
    expect(fitrah.totalIqd).toBe(30_000);
    expect(fitrah.totalToman).toBeCloseTo(30_000 * 186.3, 1);

    const khums = calculateMultiCurrencyKhums({
      cashIqd: 1_000_000, // 186,300,000 T
      cashToman: 13_700_000, // total 200,000,000 T
      cashUsd: 0,
      unusedGoodsToman: 50_000_000, // gross 250,000,000 T
      deductibleDebtsToman: 50_000_000, // net 200,000,000 T
      iqdToman: 186.3,
      usdToman: 289710,
    });
    expect(khums.netSurplusToman).toBeCloseTo(200_000_000, 0);
    expect(khums.khumsDueToman).toBeCloseTo(40_000_000, 0);

    // Flight deal tier classifier
    expect(classifyFlightDealTier(8_000_000, 10_000_000)).toEqual({
      discountPercent: 20,
      tier: 'green',
    });
    expect(classifyFlightDealTier(9_300_000, 10_000_000)).toEqual({
      discountPercent: 7,
      tier: 'yellow',
    });
    expect(classifyFlightDealTier(9_900_000, 10_000_000)).toEqual({
      discountPercent: 1,
      tier: 'normal',
    });

    // All new v4.0 tools & community boards exist in ACTIVE_ITEMS
    const activeIds = new Set(ACTIVE_ITEMS.map((i) => i.id));
    for (const id of [9, 41, 59, 62, 63, 64, 65, 66, 67, 68, 69]) {
      expect(activeIds.has(id)).toBe(true);
    }
  });

  it('14. verifies the expanded dossier pack, preserved originals, wave-1 manifests and route mappings', async () => {
    const { existsSync } = await import('node:fs');
    const { getDossiersForRoute, stripYamlFrontmatter } = await import('../dossiers');

    const index = readDataJson<import('../dossiers').DossierIndexFile>('dossiers-index.json');
    const manifest = readDataJson<{ unitsCount: number; preservesLiveRatesJson: boolean }>('wave-1-manifest.json');
    const sources = readDataJson<import('../dossiers').Wave1SourcesFile>('wave-1-sources-index.json');

    expect(index.unitsCount).toBeGreaterThanOrEqual(60);
    expect(index.units.length).toBe(index.unitsCount);
    expect(index.units.filter((u) => !u.id.startsWith('guide-')).length).toBe(23);
    const { ACTIVE_ITEMS } = await import('../../data/catalog');
    expect(ACTIVE_ITEMS.every((item) => getDossiersForRoute(index, item.route).length > 0)).toBe(true);
    expect(manifest.unitsCount).toBe(8);
    expect(manifest.preservesLiveRatesJson).toBe(true);
    expect(sources.primaryPortals.length).toBeGreaterThanOrEqual(10);

    // Every referenced dossier markdown file + checklist + roadmap exists on disk
    for (const unit of index.units) {
      expect(existsSync(resolve(process.cwd(), 'public', unit.file))).toBe(true);
    }
    expect(existsSync(resolve(process.cwd(), 'public', index.fieldChecklistFile))).toBe(true);
    expect(existsSync(resolve(process.cwd(), 'public', index.roadmapFile))).toBe(true);

    // Route mapping connects tools & guides to their verified dossiers
    const regDossiers = getDossiersForRoute(index, '#/tool/2');
    expect(regDossiers.some((d) => d.id === '01-01-phone-registry-1405')).toBe(true);
    expect(regDossiers.some((d) => d.id === '01-02-exit-tax-customs-1405')).toBe(true);

    const wafDossiers = getDossiersForRoute(index, '#/guide/28');
    expect(wafDossiers.some((d) => d.id === '05-02-wafideen')).toBe(true);

    // Frontmatter stripping works cleanly on a real dossier
    const rawWaf = readFileSync(
      resolve(process.cwd(), 'public', wafDossiers[0].file),
      'utf-8'
    );
    const stripped = stripYamlFrontmatter(rawWaf);
    expect(stripped.body.length).toBeGreaterThan(1000);
  });

  it('15. verifies DirectAdmin PHP 8.1+ backend, .htaccess routing/protections, and secret isolation', async () => {
    const { existsSync } = await import('node:fs');

    const phpFiles = [
      'public/api/lib/bootstrap.php',
      'public/api/lib/cache.php',
      'public/api/lib/gemini.php',
      'public/api/lib/stats_store.php',
      'public/api/lib/index.php',
      'public/api/storage/index.php',
      'public/api/gold-live.php',
      'public/api/flight-deals.php',
      'public/api/stats-click.php',
      'public/api/stats-popular.php',
      'public/api/health.php',
      'deploy-directadmin/iraqyar-private/config.example.php',
      'deploy-directadmin/iraqyar-private/cron-warm-cache.php',
    ];

    for (const rel of phpFiles) {
      const full = resolve(process.cwd(), rel);
      expect(existsSync(full)).toBe(true);
      const src = readFileSync(full, 'utf-8');
      expect(src.startsWith('<?php\ndeclare(strict_types=1);')).toBe(true);
      // Must never contain hardcoded real Gemini API keys
      expect(src).not.toMatch(/AIza[0-9A-Za-z_-]{30,}/);
    }

    // Verify Gemini PHP cURL uses header key (never query-string ?key=) and enforces TLS
    const geminiPhp = readFileSync(resolve(process.cwd(), 'public/api/lib/gemini.php'), 'utf-8');
    expect(geminiPhp).toContain('x-goog-api-key:');
    expect(geminiPhp).not.toContain('?key=');
    expect(geminiPhp).toContain('CURLOPT_SSL_VERIFYPEER => true');
    expect(geminiPhp).toContain('google_search');

    // Verify parameterized SQLite queries and atomic flock JSON fallback
    const statsPhp = readFileSync(resolve(process.cwd(), 'public/api/lib/stats_store.php'), 'utf-8');
    expect(statsPhp).toContain('->prepare(');
    expect(statsPhp).toContain('LOCK_EX');

    // Verify root & subdirectory .htaccess security and clean API rewrite rules
    const rootHtaccess = readFileSync(resolve(process.cwd(), 'public/.htaccess'), 'utf-8');
    for (const rule of [
      'RewriteRule ^api/gold-live/?$ api/gold-live.php',
      'RewriteRule ^api/flight-deals/?$ api/flight-deals.php',
      'RewriteRule ^api/stats/click/?$ api/stats-click.php',
      'RewriteRule ^api/stats/popular/?$ api/stats-popular.php',
      'RewriteRule ^api/health/?$ api/health.php',
      'RewriteRule ^api/(lib|storage|_private)(/|$) - [F,L]',
    ]) {
      expect(rootHtaccess).toContain(rule);
    }

    const libHtaccess = readFileSync(resolve(process.cwd(), 'public/api/lib/.htaccess'), 'utf-8');
    const storageHtaccess = readFileSync(resolve(process.cwd(), 'public/api/storage/.htaccess'), 'utf-8');
    expect(libHtaccess).toContain('Require all denied');
    expect(storageHtaccess).toContain('Require all denied');

    // Verify private config example has empty gemini_api_key and install guide exists
    const cfgExample = readFileSync(
      resolve(process.cwd(), 'deploy-directadmin/iraqyar-private/config.example.php'),
      'utf-8'
    );
    expect(cfgExample).toContain("'gemini_api_key' => ''");
    expect(existsSync(resolve(process.cwd(), 'deploy-directadmin/DIRECTADMIN-INSTALL-FA.md'))).toBe(true);
  });

  it('16. verifies v5.0 P0 integrity: fail-closed status, 5-tier 1405 registry boundaries, Sistani 3.456g fiqh, phone/USSD safety, and zero-AI flights', async () => {
    const {
      extractDialablePhones,
      extractEmails,
      isDialableUssdCode,
      sanitizeDialablePhone,
    } = await import('../text');
    const { selectCustomsBracket } = await import('../finance');
    const { existsSync } = await import('node:fs');

    // C-03: 5-tier 1405 mobile registry boundaries (smartphone vs feature phone + exact 600 EUR boundary)
    const customsFile = adaptRegistryRulesToCustoms(readDataJson<RegistryRulesFile>('registry-rules.json'))!;
    const rule = customsFile.rules[0];
    expect(rule.defaultCustomsBaseRateTomanPerEur).toBeNull();
    expect(rule.brackets.length).toBe(5);

    expect(selectCustomsBracket(120, rule.brackets, 'feature_phone')?.dutyPercent).toBe(16);
    expect(selectCustomsBracket(120, rule.brackets, 'smartphone')?.dutyPercent).toBe(6);
    expect(selectCustomsBracket(150, rule.brackets, 'smartphone')?.dutyPercent).toBe(6);
    expect(selectCustomsBracket(599.99, rule.brackets, 'smartphone')?.dutyPercent).toBe(6);
    expect(selectCustomsBracket(600, rule.brackets, 'smartphone')?.dutyPercent).toBe(17);
    expect(selectCustomsBracket(600.01, rule.brackets, 'smartphone')?.dutyPercent).toBe(25);
    expect(selectCustomsBracket(900, rule.brackets, 'smartphone')?.dutyPercent).toBe(25);
    expect(selectCustomsBracket(900.01, rule.brackets, 'smartphone')?.dutyPercent).toBe(40);

    // Optional waste tax & Article 28 toggle
    const baseCalc = calculateCustomsFromRule(700, 100000, rule, {
      deviceType: 'smartphone',
      includeWasteTax: false,
      includeArticle28: false,
    });
    const fullCalc = calculateCustomsFromRule(700, 100000, rule, {
      deviceType: 'smartphone',
      includeWasteTax: true,
      includeArticle28: true,
      article28Percent: 1,
    });
    expect(baseCalc!.wasteToman).toBe(0);
    expect(fullCalc!.wasteToman).toBeGreaterThan(0);
    expect(fullCalc!.article28Toman).toBeGreaterThan(0);
    expect(fullCalc!.totalToman).toBeGreaterThan(baseCalc!.totalToman);

    // C-04: Sistani Persian Taudih al-Masail 3.456g shar'i mithqal + separate Iraqi 5g market mithqal
    const fiqh = readDataJson<FiqhUnitsFile>('fiqh-units.json');
    const shari = fiqh.units.find((u) => u.unit.includes('مثقال شرعی'));
    const market = fiqh.units.find((u) => u.category === 'market');
    expect(shari?.metric).toContain('۳٫۴۵۶');
    expect(market?.category).toBe('market');
    expect(market?.metric).toContain('۵');

    // C-05 & C-09: Structured guides have real documents (never URLs) and Fahs discrepancyNotice
    const guidesAdapted = adaptGuidesAdminPack(
      readDataJson<Parameters<typeof adaptGuidesAdminPack>[0]>('guides-admin.json')
    )!;
    const fahs = guidesAdapted.guides.find((g) => g.itemNumber === 28);
    expect(fahs).toBeDefined();
    expect(fahs!.discrepancyNotice).toBeTruthy();
    for (const g of guidesAdapted.guides) {
      for (const doc of g.verifiedDocuments) {
        expect(doc).not.toMatch(/^https?:\/\//i);
      }
    }

    // C-06: borderLiveStatus maps to 'travel' (never 'holiday'/'hawza')
    const noticesAdapted = adaptNoticesPack({
      updatedAt: '2026-12-30',
      borderLiveStatus: [
        {
          id: 'border-test-1',
          title: 'وضعیت مرز مهران',
          summary: 'تردد عادی گزارش شده است',
          source: { title: 'اطلاعیه مرزی', url: 'https://emam.my', status: 'verified' },
        },
      ],
    })!;
    expect(noticesAdapted.notices.some((n) => n.id === 'border-test-1' && n.category === 'travel')).toBe(true);

    // C-07 & C-08: Phone vs email separation and USSD validation
    expect(extractEmails('تماس: iranconsulate.njf@mfa.gov.ir')).toEqual(['iranconsulate.njf@mfa.gov.ir']);
    expect(sanitizeDialablePhone('iranconsulate.njf@mfa.gov.ir')).toBeNull();
    expect(extractDialablePhones('+964 780 123 4567 / info@example.com')).toEqual(['+9647801234567']);
    expect(isDialableUssdCode('*133#')).toBe(true);
    expect(isDialableUssdCode('*133# (پس از شارژ)')).toBe(false);

    // Zero-AI flight-deals.php uses Charter724 direct parser (no Gemini dependency)
    const flightPhp = readFileSync(resolve(process.cwd(), 'public/api/flight-deals.php'), 'utf-8');
    expect(flightPhp).toContain('charter724.com');
    expect(flightPhp).not.toContain('iraqyar_gemini_search_query');

    // PWA PNG icons exist on disk
    for (const icon of [
      'public/icon.svg',
      'public/pwa-192x192.png',
      'public/pwa-512x512.png',
      'public/pwa-maskable-512x512.png',
      'public/apple-touch-icon.png',
    ]) {
      expect(existsSync(resolve(process.cwd(), icon))).toBe(true);
    }
  });
});




