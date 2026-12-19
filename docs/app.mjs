import { auditDates, auditCSVColumn } from './core.mjs';
import { LOCALES, verdictKey } from './locales.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(){
  const lang=$('lang').value, t=LOCALES[lang];
  $('title').textContent=t.title; $('tagline').textContent=t.tagline;
  const input=$('input').value, column=$('column').value.trim();
  let audit, csv=null;
  try{
    if(column){ const r=auditCSVColumn(input,column); audit=r.audit; csv=r.csv; }
    else audit=auditDates(input.split(/\r?\n/).filter(x=>x.trim()!==''));
  }catch(e){ $('result').innerHTML=`<p class="stamp bad">${esc(e.message)}</p>`; return; }
  const cls=audit.verdict.startsWith('PROVEN')||audit.verdict==='ALL_UNAMBIGUOUS'?'':(audit.verdict==='MIXED'?'bad':'warn');
  const rows=audit.rows.map((r,i)=>`<tr><td>${esc(r.raw)}</td><td>${esc(r.kind)}</td><td>${esc(audit.converted[i]??'—')}</td></tr>`).join('');
  $('result').innerHTML=`<p class="stamp ${cls}">${esc(t[verdictKey(audit.verdict)])}</p>
    ${audit.canConvert?'':`<p>${esc(t.refuse)}</p>`}
    <div class="card"><table><thead><tr><th>Date</th><th>Kind</th><th>${esc(t.converted)}</th></tr></thead><tbody>${rows}</tbody></table>
    ${csv?`<p><button id="dl" type="button">Download corrected CSV</button></p>`:''}</div>`;
  const dl=$('dl'); if(dl) dl.onclick=()=>{ const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='dates-iso.csv'; a.click(); };
}
$('check').onclick=render; $('lang').onchange=render;
$('sample-unprovable').onclick=()=>{ $('column').value=''; $('input').value='03/04/2026\n05/06/2026\n07/08/2026'; render(); };
render();
