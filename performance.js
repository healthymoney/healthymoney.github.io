'use strict';
const host=document.getElementById('performanceCards');
const money=v=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(v);
const dateValue=v=>{if(!v)return null;const d=new Date(v+'T00:00:00');return Number.isNaN(d.getTime())?null:d};
const dateLabel=v=>{const d=dateValue(v);return d?new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric'}).format(d):'Not recorded'};
const daysBetween=(a,b)=>{a=dateValue(a);b=dateValue(b);return a&&b?Math.max(0,Math.floor((b-a)/86400000)):null};
const todayISO=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function valid(r){return r&&r.name&&dateValue(r.researchDate)}
function card(r){
 const ref=Number(r.referencePrice),hasRef=Number.isFinite(ref)&&ref>0,now=Number(r.latestPrice);
 const hasNow=hasRef&&Number.isFinite(now)&&now>0&&dateValue(r.priceDate)&&dateValue(r.referenceDate)&&dateValue(r.priceDate)>=dateValue(r.referenceDate);
 const delta=hasNow?now-ref:null,pct=hasNow?delta/ref*100:null,tenure=hasRef?daysBetween(r.referenceDate,hasNow?r.priceDate:todayISO()):null,sign=hasNow&&delta>0?'+':'';
 const url=typeof r.researchUrl==='string'&&/^https:\/\//.test(r.researchUrl)?r.researchUrl:'';
 const el=document.createElement('article');el.className='performance-card';
 el.innerHTML='<div class="performance-card-top"><div><h3>'+esc(r.name)+'</h3><span class="performance-symbol">'+esc(r.symbol||'Ticker not verified')+' · '+esc(r.exchange||'Exchange to verify')+'</span></div><strong class="performance-return '+(hasNow?(delta>=0?'positive':'negative'):'pending')+'">'+(hasNow?sign+pct.toFixed(2)+'%':'Pending')+'</strong></div><div class="performance-metrics"><div><span>Research reference price</span><strong>'+(hasRef?money(ref):'Not recorded')+'</strong></div><div><span>Latest verified price</span><strong>'+(hasNow?money(now):'Awaiting update')+'</strong></div><div><span>Absolute change</span><strong>'+(hasNow?sign+money(delta):'Pending')+'</strong></div><div><span>Tenure</span><strong>'+(tenure===null?'Not established':tenure+' days')+'</strong></div></div><div class="performance-card-foot"><span>Research: '+dateLabel(r.researchDate)+(r.referenceDate?' · Reference: '+dateLabel(r.referenceDate):' · Reference date pending')+'</span><span>'+(hasNow?'Performance updated':hasRef?'Latest price pending':'Reference price pending')+'</span>'+(url?'<a href="'+url+'" target="_blank" rel="noopener noreferrer">Original research ↗</a>':'')+'</div>'+(r.referenceNote?'<p class="performance-record-note">'+esc(r.referenceNote)+'</p>':'');
 return {el,delta};
}
function render(records){
 const period=document.getElementById('periodFilter').value,cutoff=period==='all'?null:new Date(Date.now()-Number(period)*86400000);
 const rows=records.filter(valid).filter(r=>!cutoff||dateValue(r.researchDate)>=cutoff);host.replaceChildren();
 let up=0,down=0,updated=0;
 rows.forEach(r=>{const c=card(r);if(c.delta!==null){updated++;if(c.delta>=0)up++;else down++}host.append(c.el)});
 document.getElementById('trackedCount').textContent=rows.length;
 document.getElementById('positiveCount').textContent=up;
 document.getElementById('negativeCount').textContent=down;
 document.getElementById('updatedCount').textContent=updated;
 if(!rows.length){const p=document.createElement('p');p.className='performance-empty';p.textContent='No stock coverage records match this period.';host.append(p)}
 const last=records.filter(valid).map(r=>r.priceDate).filter(Boolean).sort().at(-1);
 document.getElementById('updatedAt').textContent=last?'Latest verified market-price date: '+dateLabel(last):'Market-price updates are pending verification. Research reference prices are not treated as live quotes.';
}
fetch('data/stock-performance.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{const rows=Array.isArray(d.records)?d.records:[];render(rows);document.getElementById('periodFilter').addEventListener('change',()=>render(rows))}).catch(()=>{host.innerHTML='<p class="notice">Performance data could not be loaded. Please refresh the page later.</p>'});
