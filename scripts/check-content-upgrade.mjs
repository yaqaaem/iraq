import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const data=(name)=>JSON.parse(readFileSync('public/data/'+name,'utf8'));
const index=data('dossiers-index.json');
const catalog=readFileSync('src/data/catalog.ts','utf8');
assert.equal(index.unitsCount,index.units.length);
assert.equal(new Set(index.units.map(u=>u.id)).size,index.units.length);
assert.equal(index.units.filter(u=>u.confidence==='editorial_guidance').length,16);
for(const unit of index.units){
  assert(existsSync('public/'+unit.file),unit.file);
  if(unit.confidence==='editorial_guidance'){
    const bytes=readFileSync('public/'+unit.file);
    assert.equal(bytes.length,unit.sizeBytes,unit.file);
    assert(bytes.toString('utf8').includes('## '),unit.file);
    for(const route of unit.routes) assert(catalog.includes("route: '"+route+"'"),route);
  }
}
const glossary=data('glossary-phrases.json');
assert.equal(new Set(glossary.terms.map(x=>x.ar)).size,glossary.terms.length);
assert(glossary.terms.length>=89);
assert(glossary.quickPhrases.length>=48);
const z=data('telecom-ussd.json').operators.find(x=>x.id==='zain-iraq');
assert(z.ussdCodes.some(x=>x.code==='*100#'));
assert(z.ussdCodes.some(x=>x.code==='*101#'));
assert(!z.ussdCodes.some(x=>x.code.includes('*141')||x.code==='*142#'));
assert.equal(z.sampleBundlesDec2026,undefined);
assert(data('fiqh-units.json').units.find(x=>x.unit==='آب کُرّ').metric.includes('۳۸۴'));
assert(!readFileSync('src/pages/tools/ShariaToolsPage.tsx','utf8').includes('۳۷۷'));
assert(!readFileSync('src/pages/tools/DailyIraqToolsPage.tsx','utf8').includes('*141*'));
console.log('Content upgrade integrity checks passed');
