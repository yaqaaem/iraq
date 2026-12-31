// Dependency-free content/adapter checks (Node >=22.18 or 24 with built-in TS type stripping).
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'iraqyar-content-'));
const data = name => JSON.parse(readFileSync('public/data/'+name,'utf8'));
try {
  // Copy pure TS modules into a temporary directory and add explicit extensions
  // only for Node's ESM resolver. No application source or build output is altered.
  const modules = ['calendar','text','contentPackAdapter','finance','iraqExtras','iraqV3Extras','iraqV4Extras','ratesFeed'];
  for (const name of modules) {
    const original = readFileSync('src/lib/'+name+'.ts','utf8');
    writeFileSync(join(dir,name+'.ts'),original.replace(/from '\.\/([A-Za-z0-9]+)'/g, "from './$1.ts'"));
  }
  writeFileSync(join(dir,'catalog.ts'),readFileSync('src/data/catalog.ts','utf8'));
  writeFileSync(join(dir,'package.json'),'{"type":"module"}');
  const load = name => import(pathToFileURL(join(dir,name+'.ts')).href);
  const [adapter, catalog, finance, extras, gold, rates] = await Promise.all([
    load('contentPackAdapter'),load('catalog'),load('finance'),load('iraqExtras'),load('iraqV3Extras'),load('ratesFeed')
  ]);
  const review = JSON.parse(readFileSync('docs/content-audit-92-services.json','utf8'));
  assert.equal(catalog.ACTIVE_ITEMS.length, 92);
  assert.equal(review.services.length,92);
  assert(review.services.every(s=>catalog.ACTIVE_ITEMS.some(i=>i.route===s.route)));
  const app = readFileSync('src/App.tsx','utf8');
  for(const item of catalog.ACTIVE_ITEMS.filter(i=>review.services.some(s=>s.route===i.route))) {
    const service = review.services.find(s=>s.route===item.route);
    assert(service && readFileSync(service.page,'utf8').length>0,item.route);
    if(item.route.startsWith('#/tool/')) assert(new RegExp('id === '+item.id+'\\b').test(app),item.route);
    if(item.route.startsWith('#/community/')) assert(app.includes(item.route),item.route);
    if(item.route.startsWith('#/scenario/')) assert(app.includes(item.route.split('/').at(-1)),item.route);
  }
  const holidays = adapter.adaptHolidaysPack(data('holidays.json'));
  const iq27 = holidays.records.filter(x=>x.country==='IQ'&&x.date.startsWith('2027-'));
  assert.equal(iq27.length,5);
  assert(iq27.every(x=>x.status==='verified'));
  assert(holidays.records.some(x=>x.date==='2026-06-25'&&x.title.includes('عاشورا')));
  assert(!holidays.records.some(x=>x.date==='2026-07-25'&&x.title.includes('عاشورا')));
  assert.equal(adapter.mapSourceOrigin('verified','https://example.iq/page'),'unknown');
  assert.equal(adapter.mapSourceOrigin('verified','https://example.com/gov.iq/path'),'unknown');
  assert.equal(adapter.mapSourceOrigin('verified','https://ur.gov.iq/'),'official_primary');
  assert.equal(adapter.mapSourceOrigin('needs_field_check','https://example.com'),'unknown');
  const directory = adapter.adaptDirectoryPacks(data('schools-iraq.json'),data('seminaries-and-libraries.json'),data('missions-iraq.json'),data('healthcare.json'));
  const schools = directory.items.filter(x=>x.group==='schools'&&x.schoolType==='iranian');
  assert.equal(schools.length,6);
  const hospital = directory.items.find(x=>x.title.includes('امیرالمؤمنین')&&x.group==='medical_iraqi');
  assert(hospital.phoneNumbers.includes('07601612983'));
  assert(hospital.phoneNumbers.includes('07802000124'));
  const zain = directory.items.find(x=>x.title.includes('زین‌العابدین')&&x.group==='medical_iraqi');
  assert(zain.phoneNumbers.includes('5454'));
  assert(zain.phoneNumbers.includes('07502620767'));
  const guides = adapter.adaptGuidesAdminPack(data('guides-admin.json'));
  for(const id of [23,24,28,36,37,38,26]) assert(guides.guides.some(x=>x.itemNumber===id),String(id));
  const rules = adapter.adaptRegistryRulesToCustoms(data('registry-rules.json'));
  assert.equal(rules.rules[0].status,'unverified');
  for(const [eur,duty] of [[599,6],[600,17],[750,25],[1100,40]]) {
    assert.equal(finance.calculateCustomsFromRule(eur,72000,rules.rules[0]).dutyPercent,duty);
  }
  const split = extras.calculateExpenseSplit(['A','B','C'],[{id:'x',title:'sample',payer:'A',amount:90000,currency:'IQD'}],100,100000);
  assert.equal(split.perPersonToman,3000000);
  assert.equal(split.transfers.length,2);
  assert(split.transfers.every(x=>x.to==='A'&&x.amountToman===3000000));
  assert.equal(extras.calculateBanknoteTotal({50000:1,250:2}).totalIqd,50500);
  assert.equal(extras.convertFiqhWeight(1,'sharia_mithqal').gram,3.456);
  assert.equal(extras.convertFiqhWeight(1,'saa').mudd,4);
  const amount = gold.convertIraqIranGold({amount:1,unit:'iraqi_mithqal',karat:21,unitPrice:null,priceCurrency:'IQD',iqdToman:null,usdToman:null,iran18kGramToman:null});
  assert.equal(amount.pure24kGrams,4.375);
  assert(rates.parseExternalRatesFeed(data('rates.json')).ok);
  console.log('Runtime content checks passed: 92 routes, 6 schools, 2027 holidays, phone parsing, source confidence, guide routing, currency/customs/fiqh/gold calculations.');
} finally {
  rmSync(dir,{recursive:true,force:true});
}
