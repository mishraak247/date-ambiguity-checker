// date-ambiguity-checker core — zero dependencies, runs in Node and browsers.
// Principle: never guess a date order. Prove it from evidence rows, or refuse.

const NUMERIC = /^(\d{1,2})([/.\-])(\d{1,2})\2(\d{2}|\d{4})$/;
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const NAMED = /^(?:(\d{1,2})\s+([a-z]+)|([a-z]+)\s+(\d{1,2}),?)\s+(\d{4})$/i;
const MONTHS = 'january february march april may june july august september october november december'.split(' ');

export function isLeapYear(y){ return (y%4===0 && y%100!==0) || y%400===0; }
export function daysInMonth(y,m){ return [31,isLeapYear(y)?29:28,31,30,31,30,31,31,30,31,30,31][m-1]; }
export function isCalendarDate(y,m,d){ return m>=1&&m<=12&&d>=1&&d<=daysInMonth(y,m); }
const pad=n=>String(n).padStart(2,'0');
export const toISO=(y,m,d)=>`${y}-${pad(m)}-${pad(d)}`;

/** Classify one raw value. kind: iso|month-name|ambiguous|day-first-proof|month-first-proof|same-both-ways|invalid|empty */
export function classifyValue(raw){
  const value=String(raw??'').trim();
  if(!value) return {raw:value,kind:'empty'};
  let m=ISO.exec(value);
  if(m){ const [y,mo,d]=[+m[1],+m[2],+m[3]];
    return isCalendarDate(y,mo,d)?{raw:value,kind:'iso',iso:value}:{raw:value,kind:'invalid',reason:'not-a-calendar-date'}; }
  m=NAMED.exec(value);
  if(m){
    const name=(m[2]||m[3]).toLowerCase();
    const month=MONTHS.findIndex(s=>s===name||s.slice(0,3)===name)+1;
    if(!month) return {raw:value,kind:'invalid',reason:'unrecognised-format'};
    const day=+(m[1]||m[4]), year=m[5];
    if(!isCalendarDate(+year,month,day)) return {raw:value,kind:'invalid',reason:'not-a-calendar-date'};
    return {raw:value,kind:'month-name',iso:toISO(year,month,day)};
  }
  m=NUMERIC.exec(value);
  if(!m) return {raw:value,kind:'invalid',reason:'unrecognised-format'};
  const a=+m[1], b=+m[3]; let year=+m[4];
  const twoDigitYear=m[4].length===2; if(twoDigitYear) year+=2000;
  const dayFirstValid=isCalendarDate(year,b,a), monthFirstValid=isCalendarDate(year,a,b);
  const base={raw:value,a,b,year,twoDigitYear,
    dayFirstISO:dayFirstValid?toISO(year,b,a):null,
    monthFirstISO:monthFirstValid?toISO(year,a,b):null};
  if(!dayFirstValid&&!monthFirstValid) return {...base,kind:'invalid',reason:'not-a-calendar-date'};
  if(a>12&&monthFirstValid===false&&dayFirstValid) return {...base,kind:'day-first-proof'};
  if(b>12&&dayFirstValid===false&&monthFirstValid) return {...base,kind:'month-first-proof'};
  if(a===b) return {...base,kind:'same-both-ways',iso:base.dayFirstISO};
  if(dayFirstValid&&monthFirstValid) return {...base,kind:'ambiguous'};
  // One reading is a real date, the other is not (e.g. 31/04 vs 04/31 invalid both handled above;
  // 29/02 in a leap year proves day-first even though 29>12 already covers it).
  return {...base,kind:dayFirstValid?'day-first-proof':'month-first-proof'};
}

/**
 * Audit a list of date strings.
 * verdict: PROVEN_DAY_FIRST | PROVEN_MONTH_FIRST | MIXED | UNPROVABLE | ALL_UNAMBIGUOUS | EMPTY
 * Conversion happens only when proven, or when options.order ('DMY'|'MDY') is explicitly chosen.
 */
export function auditDates(values, options={}){
  const rows=values.map((v,i)=>({index:i,...classifyValue(v)}));
  const count=k=>rows.filter(r=>r.kind===k).length;
  const counts={total:rows.length,iso:count('iso'),monthName:count('month-name'),ambiguous:count('ambiguous'),
    dayFirstProof:count('day-first-proof'),monthFirstProof:count('month-first-proof'),
    sameBothWays:count('same-both-ways'),invalid:count('invalid'),empty:count('empty'),
    twoDigitYear:rows.filter(r=>r.twoDigitYear).length};
  let verdict, order=null;
  if(counts.total-counts.empty===0) verdict='EMPTY';
  else if(counts.dayFirstProof>0&&counts.monthFirstProof>0) verdict='MIXED';
  else if(counts.dayFirstProof>0){verdict='PROVEN_DAY_FIRST';order='DMY';}
  else if(counts.monthFirstProof>0){verdict='PROVEN_MONTH_FIRST';order='MDY';}
  else if(counts.ambiguous>0) verdict='UNPROVABLE';
  else verdict='ALL_UNAMBIGUOUS';
  const chosen=options.order||order;
  const canConvert=Boolean(chosen)||verdict==='ALL_UNAMBIGUOUS';
  const converted=rows.map(r=>{
    if(r.kind==='iso'||r.kind==='month-name'||r.kind==='same-both-ways') return r.iso;
    if(r.kind==='empty') return '';
    if(r.kind==='invalid') return null;
    if(!canConvert) return null;
    return chosen==='DMY'?r.dayFirstISO:r.monthFirstISO;
  });
  return {verdict,order:chosen,orderSource:options.order?'user':(order?'evidence':null),
    canConvert,counts,rows,converted,
    evidence:rows.filter(r=>r.kind.endsWith('-proof')),
    ambiguousRows:rows.filter(r=>r.kind==='ambiguous')};
}

/** Minimal RFC 4180 CSV parser (quoted fields, embedded commas/newlines, CRLF). */
export function parseCSV(text){
  const rows=[]; let row=[],field='',inQuotes=false;
  const s=String(text).replace(/^\uFEFF/,'');
  for(let i=0;i<s.length;i++){ const c=s[i];
    if(inQuotes){ if(c==='"'){ if(s[i+1]==='"'){field+='"';i++;} else inQuotes=false; } else field+=c; }
    else if(c==='"'&&field==='') inQuotes=true;
    else if(c===','){row.push(field);field='';}
    else if(c==='\n'||c==='\r'){ if(c==='\r'&&s[i+1]==='\n')i++; row.push(field);field='';rows.push(row);row=[]; }
    else field+=c;
  }
  if(field!==''||row.length){row.push(field);rows.push(row);}
  return rows.filter(r=>!(r.length===1&&r[0]===''));
}
const csvCell=v=>/[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;
export const toCSV=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\n')+'\n';

/**
 * Audit one column of a CSV and, only when the order is proven (or explicitly
 * chosen), return the CSV with that column rewritten as ISO 8601 dates.
 * column: header name or 0-based index. First row is treated as a header when
 * column is a name, or when options.header is true.
 */
export function auditCSVColumn(csvText, column, options={}){
  const table=parseCSV(csvText);
  if(!table.length) return {verdict:'EMPTY',csv:null,table,audit:auditDates([])};
  const hasHeader=typeof column==='string'||options.header===true;
  const idx=typeof column==='string'?table[0].indexOf(column):column;
  if(idx<0||idx>=Math.max(...table.map(r=>r.length))) throw new RangeError(`column not found: ${column}`);
  const start=hasHeader?1:0;
  const audit=auditDates(table.slice(start).map(r=>r[idx]??''),options);
  let csv=null;
  if(audit.canConvert){
    const out=table.map((r,i)=>{ const copy=[...r];
      if(i>=start&&audit.converted[i-start]!=null) copy[idx]=audit.converted[i-start]; return copy; });
    csv=toCSV(out);
  }
  return {verdict:audit.verdict,columnIndex:idx,hasHeader,audit,csv,table};
}
