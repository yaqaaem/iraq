import { describe, expect, it } from 'vitest';
import { encryptVaultItems, decryptVaultItems, isValidEncryptedVaultBlob, type VaultItem } from './vaultCrypto';
import { buildNewcomerMilestones, buildDocumentReminderEvents, generateIcsCalendar, escapeIcsText } from './icsExport';
import { detectRateAnomaly, evaluateRateAlerts } from './rateHistory';
import { runInstantSearch } from './search';
import type { LoadedDataset, RateAlertRule, RatesFile } from '../types/data';
import type { DossierUnit } from './dossiers';

describe('IraqYar v7.0.0 Core Engines', () => {
  it('AES-256-GCM Vault encrypts, decrypts, and rejects wrong passphrase', async () => {
    const sampleItems: VaultItem[] = [
      {
        id: 'v-1',
        title: 'گذرنامه سرپرست خانوار',
        category: 'passport',
        documentNumber: 'P12345678',
        expiryDate: '2029-05-10',
        note: 'اعتبار بیش از ۳ سال در نجف',
        updatedAt: '2026-12-31T00:00:00.000Z',
      },
    ];

    const encrypted = await encryptVaultItems(sampleItems, 'NajafStrongPass#2027');
    expect(isValidEncryptedVaultBlob(encrypted)).toBe(true);
    expect(encrypted.algorithm).toBe('AES-GCM-256');
    expect(encrypted.ciphertextB64.includes('P12345678')).toBe(false);

    const decrypted = await decryptVaultItems(encrypted, 'NajafStrongPass#2027');
    expect(decrypted).toHaveLength(1);
    expect(decrypted[0].documentNumber).toBe('P12345678');
    expect(decrypted[0].title).toBe('گذرنامه سرپرست خانوار');

    await expect(decryptVaultItems(encrypted, 'WrongPassphrase99')).rejects.toThrow(/رمز عبور اشتباه است/);
  });

  it('RFC 5545 .ics calendar generator builds valid newcomer milestones and escapes special chars', () => {
    expect(escapeIcsText('خط اول\nدوم;سوم,چهارم')).toBe('خط اول\\nدوم\\;سوم\\,چهارم');

    const milestones = buildNewcomerMilestones('2027-02-10', 'نجف');
    expect(milestones).toHaveLength(4);
    expect(milestones[0].dateIso).toBe('2027-02-10');
    expect(milestones[1].dateIso).toBe('2027-02-13');
    expect(milestones[3].dateIso).toBe('2027-03-02');

    const docEvents = buildDocumentReminderEvents([
      {
        id: 'r1',
        alias: 'اقامت نجف',
        docType: 'residency',
        expiryDate: '2027-08-15',
        note: 'مراجعه دو هفته قبل',
      },
    ]);

    const ics = generateIcsCalendar([...milestones, ...docEvents], 'تقویم عراقیار');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('VERSION:2.0\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270210\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270815\r\n');
    expect(ics).toContain('BEGIN:VALARM\r\n');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('Rate Anomaly Guard quarantines >12% jumps and Price Alert Engine triggers accurately', () => {
    const normal = detectRateAnomaly(150000, 154500, 12);
    expect(normal.isAnomalous).toBe(false);
    expect(normal.changePct).toBe(3);

    const spike = detectRateAnomaly(150000, 195000, 12);
    expect(spike.isAnomalous).toBe(true);
    expect(spike.changePct ?? 0).toBeGreaterThan(12);

    const mockRates: RatesFile = {
      schemaVersion: 1,
      updatedAt: '۱۴۰۵/۱۰/۱۰',
      externalFeedUrl: '',
      notes: '',
      records: [
        {
          id: 'iqd',
          title: 'دینار',
          city: 'همه',
          scope: '',
          sourceName: 'test',
          sourceUrl: '',
          checkedAt: '',
          validUntil: '',
          status: 'verified',
          currency: 'IQD',
          tomanPerUnit: 58,
        },
        {
          id: 'usd',
          title: 'دلار',
          city: 'همه',
          scope: '',
          sourceName: 'test',
          sourceUrl: '',
          checkedAt: '',
          validUntil: '',
          status: 'verified',
          currency: 'USD',
          tomanPerUnit: 89000,
        },
      ],
      pairs: {
        usd_iqd_parallel: {
          base: 'USD',
          quote: 'IQD',
          rate: 1525,
          per100: 152500,
          unit: 'IQD',
          marketType: 'iraq_parallel_market',
          rateType: 'direct',
          source: 'test',
        },
      },
      divergence: {
        iranImpliedIqdPerUsd: 1534,
        iranImpliedIqdPer100Usd: 153400,
        iraqParallelIqdPerUsd: 1525,
        iraqParallelIqdPer100Usd: 152500,
        deltaIqdPer100Usd: 900,
        deltaPct: 0.59,
        cbiOfficialIqdPerUsd: 1320,
        cbiOfficialIqdPer100Usd: 132000,
        parallelVsCbiPct: 15.5,
        hasSignificantDivergence: false,
        explanationFa: '',
      },
    };

    const rules: RateAlertRule[] = [
      { id: 'a1', metric: 'iraq_100usd_iqd', direction: 'above', threshold: 151000, enabled: true },
      { id: 'a2', metric: 'iqd_1000_toman', direction: 'below', threshold: 50000, enabled: true },
      { id: 'a3', metric: 'usd_toman', direction: 'above', threshold: 85000, enabled: false },
    ];

    const triggered = evaluateRateAlerts(rules, mockRates);
    expect(triggered).toHaveLength(1);
    expect(triggered[0].rule.id).toBe('a1');
    expect(triggered[0].currentValue).toBe(152500);
  });

  it('Unified Fuzzy Search indexes dossiers, glossary, quick phrases, Vault, and Persian/Arabic synonyms', () => {
    const emptyDataset: LoadedDataset = {
      rates: null,
      customs: null,
      holidays: null,
      lunar: null,
      prayer: null,
      notices: null,
      directory: null,
      guides: null,
      links: null,
      glossaryPhrases: {
        updatedAt: '2026-12-31',
        note: '',
        terms: [{ ar: 'مولّدة أهلية', fa: 'ژنراتور محله', category: 'مسکن' }],
        quickPhrases: [{ situation: 'تاکسی', fa: 'لطفاً کنار حرم پیاده‌ام کن', ar: 'يم الحرم لو سمحت' }],
      },
      templates: {
        updatedAt: '2026-12-31',
        note: '',
        templates: [{ id: 'lease', title: 'توافق تحویل کلید و ودیعه منزل', body: 'متن نمونه قرارداد' }],
      },
      fixtureActive: false,
      errors: {},
    };

    const sampleDossiers: DossierUnit[] = [
      {
        id: 'residency-fahs-najaf',
        title: 'پرونده فحص الوافدین و تمدید اقامت نجف',
        summary: 'مراحل کامل آزمایش پزشکی و اقامت یک‌ساله',
        file: 'data/dossiers/residency-fahs-najaf.md',
        filename: 'residency-fahs-najaf.md',
        revision: '1',
        wave: 1,
        category: 'اقامت',
        routes: [],
        checkedAt: '2026-12-31',
        confidence: 'high',
        sizeBytes: 1200,
        fieldGapIds: [],
      },
    ];

    const dossierResults = runInstantSearch('فحص', emptyDataset, 'نجف', sampleDossiers);
    expect(dossierResults.some((r) => r.kind === 'dossier' && r.id === 'dossier-residency-fahs-najaf')).toBe(true);

    const glossaryResults = runInstantSearch('ژنراتور', emptyDataset, 'نجف', sampleDossiers);
    expect(glossaryResults.some((r) => r.kind === 'glossary')).toBe(true);

    const vaultResults = runInstantSearch('گاوصندوق', emptyDataset, 'نجف', sampleDossiers);
    expect(vaultResults.some((r) => r.route === '#/vault')).toBe(true);
  });
});
