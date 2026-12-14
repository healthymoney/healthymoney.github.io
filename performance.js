'use strict';
const host=document.getElementById('performanceCards');
const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(value);
const dateValue=value=>{const d=new Date(value+'T00:00:00');return Number.isNaN(d.getTime())?null:d};
const dateLabel=value=>{const d=dateValue(value);return d?new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric'}).format(d):'Date unavailable'};
const daysBetween=(from,to)=>Math.max(0,Math.floor((dateValue(to)-dateValue(from))/86400000));
function validRecord(item){
  return item&&typeof item.name==='string'&&item.name.trim()&&typeof item.symbol==='string'&&
    Number.isFinite(Number(item.suggestedPrice))&&Number(item.suggestedPrice)>0&&
    Number.isFinite(Number(item.latestPrice))&&Number(item.latestPrice)>=0&&
    dateValue(item.suggestedDate)&&dateValue(item.priceDate)&&dateValue(item.priceDate)>=dateValue(item.suggestedDate);
}
function card(item){
  const start=Number(item.suggestedPrice),now=Number(item.latestPrice),change=now-start,pct=change/start*100;
  const tenure=daysBetween(item.suggestedDate,item.priceDate);
  const sign=change>0?'+':'';
  const el=document.createElement('article');el.className='performance-card';
  const safeUrl=typeof item.researchUrl==='string'&&/^https:\/\//.test(item.researchUrl)?item.researchUrl:'';
  el.innerHTML=`<div class="performance-card-top"><div><h3>${escapeHTML(item.name)}</h3><span class="performance-symbol">${escapeHTML(item.symbol)} · ${escapeHTML(item.exchange||'NSE')}</span></div><strong class="performance-return ${change>=0?'positive':'negative'}">${sign}${pct.toFixed(2)}%</strong></div>
    <div class="performance-metrics">
      <div><span>Suggested price</span><strong>${money(start)}</strong></div>
      <div><span>Latest recorded price</span><strong>${money(now)}</strong></div>
      <div><span>Absolute change</span><strong>${sign}${money(change)}</strong></div>
      <div><span>Tenure</span><strong>${tenure} day${tenure===1?'':'s'}</strong></div>
    </div>
    <div class="performance-card-foot"><span>Suggested: ${dateLabel(item.suggestedDate)} · Price as of: ${dateLabel(item.priceDate)}</span>${safeUrl?'<a href="'+safeUrl+'" target="_blank" rel="noopener noreferrer">Original research ↗</a>':''}</div>`;
  return {el,pct};
}
function escapeHTML(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function render(records){
  const days=document.getElementById('periodFilter').value;
  const cutoff=days==='all'?null:new Date(Date.now()-Number(days)*86400000);
  const filtered=records.filter(validRecord).filter(r=>!cutoff||dateValue(r.suggestedDate)>=cutoff);
  host.replaceChildren();
  let positive=0,negative=0;
  filtered.forEach(item=>{const result=card(item);if(result.pct>=0)positive++;else negative++;host.append(result.el)});
  document.getElementById('trackedCount').textContent=String(filtered.length);
  document.getElementById('positiveCount').textContent=String(positive);
  document.getElementById('negativeCount').textContent=String(negative);
  if(!filtered.length){
    const empty=document.createElement('p');empty.className='performance-empty';
    empty.textContent=records.length?'No valid records match this period.':'No stock performance records have been published yet. Once a stock is included in a HealthyMoney research article, its original reference price and date can be added here.';
    host.append(empty);
  }
  const latest=records.filter(validRecord).map(r=>r.priceDate).sort().at(-1);
  document.getElementById('updatedAt').textContent=latest?'Latest price date in displayed records: '+dateLabel(latest):'Price updates will be dated individually for transparency.';
}
fetch('data/stock-performance.json').then(response=>{if(!response.ok)throw Error('Unable to load records');return response.json()})
  .then(data=>{const records=Array.isArray(data.records)?data.records:[];render(records);document.getElementById('periodFilter').addEventListener('change',()=>render(records));})
  .catch(()=>{host.innerHTML='<p class="notice">Performance data could not be loaded. Please refresh the page later.</p>';});
