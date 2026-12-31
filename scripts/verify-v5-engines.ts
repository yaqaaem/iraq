import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVE_ITEMS, CATALOG_ITEMS } from '../src/data/catalog.ts';
import {
  analyzeArabicNotice,
  answerGroundedQuestion,
  compareTelecomBundles,
  compareTransferMethods,
  computeIraqOfficeStatuses,
  estimateApplianceAmperes,
  estimateShippingCost,
  evaluatePriceAlerts,
  summarizeLedger,
} from '../src/lib/v5Engines.ts';

test('v5 catalog has 92 active services with zero planned stubs and unique routes', () => {
  assert.equal(CATALOG_ITEMS.length, 92);
  assert.equal(ACTIVE_ITEMS.length, 92);
  assert.equal(CATALOG_ITEMS.filter((i) => i.status === 'planned').length, 0);
  assert.equal(new Set(CATALOG_ITEMS.map((i) => i.route)).size, 92);
});

test('v5 engines compute transfer, ampere, telecom, ledger, alerts, shipping, notice & office status deterministically', () => {
  const transfers = compareTransferMethods({
    amount: 5_000_000,
    currency: 'TOMAN',
    direction: 'ir_to_iq',
    iqdToman: 186.3,
    usdToman: 289710,
  });
  assert.ok(transfers.length >= 3);
  assert.ok(transfers[0].netReceivedToman >= transfers[transfers.length - 1].netReceivedToman);

  const amps = estimateApplianceAmperes({ split_2ton: 1, fridge: 1 }, 15000, 186.3, 10);
  assert.equal(amps.overloadWarning, true);
  assert.equal(amps.monthlyGeneratorIqd, 150000);

  const bundles = compareTelecomBundles(186.3);
  assert.ok(bundles.some((b) => b.isBestPerGb));

  const summary = summarizeLedger(
    [
      { id: '1', date: '2026-05-01', kind: 'income', profile: 'household', category: 'درآمد', title: 'حقوق', amount: 1000, currency: 'USD' },
      { id: '2', date: '2026-05-02', kind: 'expense', profile: 'household', category: 'مسکن', title: 'اجاره', amount: 500000, currency: 'IQD' },
    ],
    186.3,
    289710
  );
  assert.ok(summary.balanceToman > 0);

  const evalAlerts = evaluatePriceAlerts(
    [{ id: '1', asset: 'USD', condition: 'above', targetValue: 280000, label: 'دلار بالا', enabled: true }],
    { USD: 289710 }
  );
  assert.equal(evalAlerts[0].triggered, true);

  const ship = estimateShippingCost({
    mode: 'books_parcel',
    weightKg: 30,
    boxesCount: 2,
    flightExcessRateTomanPerKg: 300000,
    landFreightRateTomanPerKg: 100000,
    pickupVanToman: 0,
    customsHandlingToman: 500000,
    iqdToman: 186.3,
  });
  assert.equal(ship.cheaper, 'land');

  const notice = analyzeArabicNotice('توزيع الراتب الحوزوي 2026/06/01 في النجف 250000 دينار');
  assert.ok(notice.detectedDates.includes('2026/06/01'));
  assert.ok(notice.detectedLocations.includes('نجف اشرف'));

  const fridayBaghdad = new Date('2026-05-15T08:00:00Z'); // Fri 11:00 Baghdad
  const statuses = computeIraqOfficeStatuses(fridayBaghdad);
  assert.equal(statuses.find((s) => s.entry.id === 'iqama')?.isOpenNow, false);
  assert.equal(statuses.find((s) => s.entry.id === 'er')?.isOpenNow, true);

  const unknown = answerGroundedQuestion(
    'زیرآبی فضایی زحل چند دینار است؟',
    {
      rates: null,
      customs: null,
      holidays: null,
      lunar: null,
      prayer: null,
      notices: null,
      directory: null,
      guides: null,
      links: null,
      fixtureActive: false,
      errors: {},
    },
    'نجف'
  );
  assert.equal(unknown.found, false);
  assert.ok(unknown.shortAnswer.includes('اطلاعات معتبر کافی نداریم'));
});

test('v5.0.1 multi-reference FX routes USD<->IQD directly via Iraq market without Toman pivot', async () => {
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const { resolveFxRates, convertMultiCurrency, computeCrossDivergence } = await import('../src/lib/fxEngine.ts');
  const { evaluateRateFreshness } = await import('../src/lib/rateFreshness.ts');
  const { normalizeRawRatesToRatesFile } = await import('../src/lib/dataLoader.ts');

  const rawRates = JSON.parse(readFileSync(resolve(process.cwd(), 'public/data/rates.json'), 'utf-8'));
  const ratesFile = normalizeRawRatesToRatesFile(rawRates, './data/rates.json', false);
  assert.ok(ratesFile);

  // 1) Parallel mode (default): $100 -> 168,400 IQD (NOT Toman cross ~155,507!)
  const resolvedParallel = resolveFxRates(ratesFile, null, 'parallel');
  assert.equal(resolvedParallel.usdToIqd?.rate, 1684);
  assert.equal(resolvedParallel.usdToIqd?.marketType, 'iraq_parallel_market');
  assert.equal(resolvedParallel.usdToIqd?.isEstimated, false);

  const conv100Usd = convertMultiCurrency(100, 'USD', resolvedParallel);
  assert.ok(conv100Usd);
  assert.equal(conv100Usd.iqd?.value, 168400);
  assert.equal(conv100Usd.toman?.value, 28971000);
  assert.ok(conv100Usd.divergence.hasSignificantDivergence);
  assert.ok((conv100Usd.divergence.deltaPct ?? 0) > 5);

  // 2) Official CBI mode: $100 -> 151,000 IQD strictly separated from parallel
  const resolvedOfficial = resolveFxRates(ratesFile, null, 'official');
  const convOfficial = convertMultiCurrency(100, 'USD', resolvedOfficial);
  assert.equal(convOfficial?.iqd?.value, 151000);
  assert.equal(convOfficial?.iqd?.rateType, 'official');

  // 3) Manual direct USD/IQD override (e.g. local Najaf sarraf 1695 IQD per $1)
  const resolvedManual = resolveFxRates(ratesFile, { usdToIqd: 1695, eurToIqd: 1810 }, 'parallel');
  const convManual = convertMultiCurrency(100, 'USD', resolvedManual);
  assert.equal(convManual?.iqd?.value, 169500);
  assert.equal(convManual?.iqd?.rateType, 'manual');
  const convEurManual = convertMultiCurrency(100, 'EUR', resolvedManual);
  assert.equal(convEurManual?.iqd?.value, 181000);

  // 4) Fallback when direct Iraq pairs absent -> explicitly flagged cross_estimated
  const noIraqPairs = { ...ratesFile, pairs: { iqd_toman: ratesFile.pairs?.iqd_toman, usd_toman: ratesFile.pairs?.usd_toman } };
  const resolvedFallback = resolveFxRates(noIraqPairs, null, 'parallel');
  assert.equal(resolvedFallback.usdToIqd?.rateType, 'cross_estimated');
  assert.equal(resolvedFallback.usdToIqd?.isEstimated, true);

  // 5) Cross divergence math (user's exact example: USD=293,500 T, IQD=188.9 T vs parallel 168,000)
  const div = computeCrossDivergence({
    iqdToman: 188.9,
    usdToman: 293500,
    iraqParallelUsdToIqd: 1680,
    cbiOfficialUsdToIqd: 1510,
  });
  assert.equal(div.iranImpliedIqdPer100Usd, 155373);
  assert.equal(div.iraqParallelIqdPer100Usd, 168000);
  assert.equal(div.deltaIqdPer100Usd, 12627);
  assert.equal(div.hasSignificantDivergence, true);

  // 6) Freshness evaluator: fresh / aging / stale / seed
  const baseNow = Date.parse('2026-12-31T10:00:00Z');
  assert.equal(
    evaluateRateFreshness({ updatedAt: '1405-10-10', fetchedAtUtc: '2026-12-31T08:00:00Z', isSeedFallback: false }, baseNow).level,
    'fresh'
  );
  assert.equal(
    evaluateRateFreshness({ updatedAt: '1405-10-10', fetchedAtUtc: '2026-12-31T00:00:00Z', isSeedFallback: false }, baseNow).level,
    'aging'
  );
  assert.equal(
    evaluateRateFreshness({ updatedAt: '1405-10-08', fetchedAtUtc: '2026-12-29T00:00:00Z', isSeedFallback: false }, baseNow).level,
    'stale'
  );
  assert.equal(
    evaluateRateFreshness({ updatedAt: '1405-10-10', fetchedAtUtc: '2026-12-31T09:50:00Z', isSeedFallback: true }, baseNow).level,
    'seed'
  );
});

