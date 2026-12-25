import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import {
  calculateSettlementBudget,
  compareIraqVsIranPurchase,
  convertTriCurrency,
} from '../finance';
import { runInstantSearch } from '../search';
import { createDefaultState, validateBackupPayload } from '../storage';
import {
  getEffectiveStatus,
  isSafeHttpUrl,
  parseLocalizedNumber,
  parsePositiveRate,
} from '../text';
import type { GuidesFile, LoadedDataset } from '../../types/data';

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
});
