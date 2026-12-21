import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyValue, auditDates, auditCSVColumn, parseCSV, toCSV, isCalendarDate } from '../src/core.mjs';
import { LOCALES } from '../src/locales.mjs';

test('known values: proof rows', () => {
  assert.equal(classifyValue('25/03/2026').kind, 'day-first-proof');
  assert.equal(classifyValue('03/25/2026').kind, 'month-first-proof');
  assert.equal(classifyValue('03/04/2026').kind, 'ambiguous');
  assert.equal(classifyValue('04/04/2026').kind, 'same-both-ways');
  assert.equal(classifyValue('2026-04-03').kind, 'iso');
  assert.equal(classifyValue('31/02/2026').kind, 'invalid');
  assert.equal(classifyValue('29/02/2024').kind, 'day-first-proof'); // leap year
  assert.equal(classifyValue('29/02/2026').kind, 'invalid');          // not a leap year
});
test('named months convert without proving a numeric date order', () => {
  const named = auditDates(['3 Apr 2026','Apr 3 2026','February 29, 2024']);
  assert.equal(named.verdict,'ALL_UNAMBIGUOUS');
  assert.equal(named.counts.monthName,3);
  assert.equal(named.counts.iso,0);
  assert.deepEqual(named.converted,['2026-04-03','2026-04-03','2024-02-29']);
  assert.equal(classifyValue('29 Feb 2026').reason,'not-a-calendar-date');
  assert.equal(classifyValue('31 April 2026').kind,'invalid');
  assert.equal(classifyValue('3 Apple 2026').kind,'invalid');
  const mixed = auditDates(['25 Apr 2026','03/04/2026']);
  assert.equal(mixed.verdict,'UNPROVABLE');
  assert.deepEqual(mixed.evidence,[]);
  assert.deepEqual(mixed.converted,['2026-04-25',null]);
  assert.equal(auditCSVColumn('d\nApr 25 2026\n03/04/2026\n','d').csv,null);
  assert.equal(auditCSVColumn('d\n"Apr 3, 2026"\n03/25/2026\n','d').csv,'d\n2026-04-03\n2026-03-25\n');
});
test('property: full and short month names in either order yield the same ISO date', () => {
  const months = 'January February March April May June July August September October November December'.split(' ');
  for (const [i,name] of months.entries()) {
    for (let d=1; d<=31; d++) {
      if (!isCalendarDate(2024,i+1,d)) continue;
      const iso = `2024-${String(i+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      assert.deepEqual(auditDates([`${d} ${name} 2024`, `${name.slice(0,3).toUpperCase()} ${d} 2024`]).converted,[iso,iso]);
    }
  }
});
test('proven day-first column converts to ISO', () => {
  const r = auditDates(['03/04/2026','25/03/2026','04/04/2026']);
  assert.equal(r.verdict,'PROVEN_DAY_FIRST'); assert.equal(r.orderSource,'evidence');
  assert.deepEqual(r.converted,['2026-04-03','2026-03-25','2026-04-04']);
});
test('unprovable column refuses to convert', () => {
  const r = auditDates(['03/04/2026','05/06/2026']);
  assert.equal(r.verdict,'UNPROVABLE'); assert.equal(r.canConvert,false);
  assert.deepEqual(r.converted,[null,null]);
  const chosen = auditDates(['03/04/2026'],{order:'MDY'});
  assert.deepEqual(chosen.converted,['2026-03-04']); assert.equal(chosen.orderSource,'user');
});
test('mixed column is detected, never converted as one', () => {
  const r = auditDates(['25/03/2026','03/25/2026']);
  assert.equal(r.verdict,'MIXED'); assert.equal(r.canConvert,false);
});
test('all-ISO column needs no order', () => {
  const r = auditDates(['2026-04-03','2026-03-25']);
  assert.equal(r.verdict,'ALL_UNAMBIGUOUS'); assert.deepEqual(r.converted,['2026-04-03','2026-03-25']);
});
test('two-digit years are flagged, separators must match', () => {
  assert.equal(classifyValue('25/03/26').twoDigitYear,true);
  assert.equal(classifyValue('25/03-2026').kind,'invalid');
});
test('CSV column audit rewrites only the date column, keeps quoting', () => {
  const csv='name,joined,note\n"Asha, A.",03/04/2026,"said ""hi"""\nRavi,25/03/2026,ok\n';
  const r=auditCSVColumn(csv,'joined');
  assert.equal(r.verdict,'PROVEN_DAY_FIRST');
  assert.match(r.csv,/2026-04-03/); assert.match(r.csv,/2026-03-25/);
  assert.deepEqual(parseCSV(r.csv)[1],['Asha, A.','2026-04-03','said "hi"']);
  assert.equal(toCSV(parseCSV(csv)),csv);
});
test('CSV unprovable column returns no converted CSV', () => {
  assert.equal(auditCSVColumn('d\n03/04/2026\n','d').csv,null);
});
test('property: random real dates round-trip; ambiguous swap is symmetric', () => {
  let seed=42; const rnd=()=>{seed=(seed*1103515245+12345)%2**31;return seed/2**31;};
  for(let i=0;i<500;i++){
    const y=2000+Math.floor(rnd()*60), m=1+Math.floor(rnd()*12), d=1+Math.floor(rnd()*28);
    assert.ok(isCalendarDate(y,m,d));
    const dmy=`${String(d).padStart(2,'0')}/${String(m).padStart(2,'0')}/${y}`;
    const proof=`25/03/${y}`;
    assert.equal(auditDates([dmy,proof]).converted[0],
      `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`);
    if(d<=12&&d!==m){
      const c=classifyValue(dmy); assert.equal(c.kind,'ambiguous');
      assert.notEqual(c.dayFirstISO,c.monthFirstISO);
      assert.equal(classifyValue(`${String(m).padStart(2,'0')}/${String(d).padStart(2,'0')}/${y}`).dayFirstISO,c.monthFirstISO);
    }
  }
});
test('locale parity EN/HI/MR', () => {
  const keys=Object.keys(LOCALES.en).sort();
  for(const lang of ['hi','mr']) assert.deepEqual(Object.keys(LOCALES[lang]).sort(),keys);
});
test('docs demo ships the identical tested core', () => {
  assert.equal(readFileSync(new URL('../docs/core.mjs',import.meta.url),'utf8'),
               readFileSync(new URL('../src/core.mjs',import.meta.url),'utf8'));
});
