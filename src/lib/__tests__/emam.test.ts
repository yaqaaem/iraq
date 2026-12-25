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
import type { CustomsFile, GuidesFile, LoadedDataset } from '../../types/data';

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
    const guidesJson = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/data/guides.json'), 'utf-8')
    ) as GuidesFile;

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

  it('7. calculates Iran passenger mobile customs accurately for 200,000 IQD and tiered EUR brackets', () => {
    const customsFile = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/data/customs.json'), 'utf-8')
    ) as CustomsFile;
    const rule = customsFile.rules[0];
    expect(rule).toBeDefined();
    expect(rule.status).toBe('verified');

    const eurFrom200kIqd = convertPriceToEur(
      200000,
      'IQD',
      rule.defaultIqdPerEur ?? 1560,
      rule.defaultUsdPerEur ?? 1.08
    );
    expect(eurFrom200kIqd).not.toBeNull();
    expect(eurFrom200kIqd!).toBeCloseTo(200000 / 1560, 4);

    const res200k = calculateCustomsFromRule(
      eurFrom200kIqd!,
      rule.defaultCustomsBaseRateTomanPerEur ?? 72000,
      rule
    );
    expect(res200k).not.toBeNull();
    expect(res200k!.dutyPercent).toBe(10);
    // Base = 128.2051 * 72,000 = 9,230,769.23
    // Duty (10%) = 923,076.92; VAT (10% of Base+Duty) = 1,015,384.62;
    // Red Crescent (1% of Duty) = 9,230.77; Waste (0.05% of Base) = 4,615.38;
    // Total ≈ 1,952,308 Toman
    expect(Math.round(res200k!.totalToman)).toBeCloseTo(1952308, -1);

    // 750 EUR falls in 600–900 EUR bracket (21% passenger duty)
    const res750Eur = calculateCustomsFromRule(750, 72000, rule);
    expect(res750Eur).not.toBeNull();
    expect(res750Eur!.dutyPercent).toBe(21);
    expect(res750Eur!.totalToman).toBeGreaterThan(res200k!.totalToman);
  });

  it('8. reads exact emam.my public/data/rates.json, formats Jalaali updatedAt, and anchors customs base to it', async () => {
    const { parseExternalRatesFeed } = await import('../ratesFeed');
    const rawRates = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/data/rates.json'), 'utf-8')
    );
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
    const customsFile = JSON.parse(
      readFileSync(resolve(process.cwd(), 'public/data/customs.json'), 'utf-8')
    ) as CustomsFile;
    const iqdPerEur = eur!.tomanPerUnit! / iqd!.tomanPerUnit!;
    const eurVal = convertPriceToEur(200000, 'IQD', iqdPerEur, eur!.tomanPerUnit! / usd!.tomanPerUnit!);
    const breakdown = calculateCustomsFromRule(eurVal!, eur!.tomanPerUnit!, customsFile.rules[0]);
    expect(breakdown).not.toBeNull();
    expect(breakdown!.customsBaseToman).toBeCloseTo(37260000, 0);
    expect(breakdown!.dutyPercent).toBe(10);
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
    for (const id of [5, 7, 49, 52, 58]) {
      expect(activeIds.has(id)).toBe(true);
    }
  });
});
