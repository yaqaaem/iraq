import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const data=(name)=>JSON.parse(readFileSync('public/data/'+name,'utf8'));
const index=data('dossiers-index.json');
const catalog=readFileSync('src/data/catalog.ts','utf8');
assert.equal(index.unitsCount,index.units.length);
assert.equal(new Set(index.units.map(u=>u.id)).size,index.units.length);
assert.equal(index.units.filter(u=>u.confidence==='editorial_guidance').length,38);
const audit=JSON.parse(readFileSync('docs/content-audit-53-services.json','utf8'));
assert.equal(audit.count,53);
assert.equal(audit.services.length,53);
assert.equal(new Set(audit.services.map(s=>s.route)).size,53);
for(const service of audit.services){
  assert(catalog.includes("route: '"+service.route+"'"),service.route);
  assert(service.articles.length>0,service.route);
  for(const id of service.articles) assert(index.units.some(u=>u.id===id&&u.routes.includes(service.route)),id);
}
for(const unit of index.units){
  assert(existsSync('public/'+unit.file),unit.file);
  if(!unit.id.startsWith('guide-')){
    const raw=readFileSync('public/'+unit.file,'utf8');
    const end=raw.indexOf('\n---\n',4);
    assert(end>0,unit.file);
    assert(raw.slice(end+5).includes('## یادداشت بازبینی محتوا'),unit.file);
    assert(!raw.slice(0,end).includes('## یادداشت بازبینی محتوا'),unit.file);
    assert.equal(Buffer.byteLength(raw),unit.sizeBytes,unit.file);
  }
  if(unit.confidence==='editorial_guidance'){
    const bytes=readFileSync('public/'+unit.file);
    assert.equal(bytes.length,unit.sizeBytes,unit.file);
    assert(bytes.toString('utf8').includes('## '),unit.file);
    for(const route of unit.routes) assert(catalog.includes("route: '"+route+"'"),route);
    for(const match of bytes.toString('utf8').matchAll(/\[[^\]]+\]\((#\/[^)]+)\)/g)) assert(audit.services.some(s=>s.route===match[1]),match[1]);
  }
}
const glossary=data('glossary-phrases.json');
assert.equal(new Set(glossary.terms.map(x=>x.ar)).size,glossary.terms.length);
assert(glossary.terms.length>=200);
assert(glossary.quickPhrases.length>=150);
const z=data('telecom-ussd.json').operators.find(x=>x.id==='zain-iraq');
assert(z.ussdCodes.some(x=>x.code==='*100#'));
assert(z.ussdCodes.some(x=>x.code==='*101#'));
assert(!z.ussdCodes.some(x=>x.code.includes('*141')||x.code==='*142#'));
assert.equal(z.sampleBundlesDec2026,undefined);
assert(data('fiqh-units.json').units.find(x=>x.unit==='آب کُرّ').metric.includes('۳۸۴'));
assert(!readFileSync('src/pages/tools/ShariaToolsPage.tsx','utf8').includes('۳۷۷'));
assert(!readFileSync('src/pages/tools/DailyIraqToolsPage.tsx','utf8').includes('*141*'));
assert.equal(index.units.length,61);
assert.equal(data('templates.json').templates.length,15);
assert.equal(new Set(data('templates.json').templates.map(x=>x.id)).size,15);
assert.equal(data('schools-iraq.json').iranianSchoolsInIraq.length,6);
assert.equal(data('emergency-contacts.json').federalIraq[0].number,'911');
assert(!data('missions-iraq.json').diplomaticMissions.find(x=>x.id==='consulate-najaf').phones.length);
assert(!data('official-links.json').antiPhishingNote.includes('کافی است'));
console.log('Content upgrade integrity checks passed: 61 dossiers, 200+ terms, 150+ phrases, 15 templates, 6 schools');
