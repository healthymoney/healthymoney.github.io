'use strict';
const $=s=>document.querySelector(s), app=$('#app');
let data,lang='en',category=0,amount='100',city='',pin='',essential='0',reserve='0';
let postal=null, postalState='', lookupId=0, postalLocal=false, selectedArea='', showCircles=false; const postalCache=new Map();
const CUSTOM_ARTICLES_KEY='healthymoney-custom-articles';
const CUSTOM_EVENTS_REPLACED_KEY='healthymoney-events-sample-replaced';
const save=v=>{try{localStorage.setItem('healthymoney-lang',v)}catch{}};
try{lang=localStorage.getItem('healthymoney-lang')|| (navigator.languages.some(x=>x.startsWith('kn'))?'kn':navigator.language.startsWith('hi')?'hi':'en')}catch{}
const READER_SIZES={sm:'15px',md:'17px',lg:'19px',xl:'21px'};
const READER_SPACINGS={snug:'1.55',book:'1.78',airy:'1.95'};
const readerPrefs={size:'md',spacing:'book'};
try{const savedPrefs=JSON.parse(localStorage.getItem('healthymoney-reader-prefs')||'null');if(savedPrefs&&READER_SIZES[savedPrefs.size])readerPrefs.size=savedPrefs.size;if(savedPrefs&&READER_SPACINGS[savedPrefs.spacing])readerPrefs.spacing=savedPrefs.spacing}catch{}
function applyReaderPrefs(){try{const root=document.documentElement;if(root&&root.style){root.style.setProperty('--reader-size',READER_SIZES[readerPrefs.size]||'17px');root.style.setProperty('--reader-leading',READER_SPACINGS[readerPrefs.spacing]||'1.78')}}catch{}}
function saveReaderPrefs(){try{localStorage.setItem('healthymoney-reader-prefs',JSON.stringify(readerPrefs))}catch{}}
function updateReadingProgress(){try{const doc=document.documentElement;if(!doc||typeof window==='undefined')return;const max=Math.max(0,doc.scrollHeight-window.innerHeight);const ratio=max>0?Math.min(1,Math.max(0,window.scrollY/max)):0;doc.style.setProperty('--read-progress',ratio.toFixed(4))}catch{}}
applyReaderPrefs();
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const t=k=>data.ui[lang][k], tr=o=>o[lang], money=n=>new Intl.NumberFormat({en:'en-IN',hi:'hi-IN',kn:'kn-IN'}[lang],{style:'currency',currency:'INR'}).format(n);

let customArticles=[];
try{const savedCustom=JSON.parse(localStorage.getItem(CUSTOM_ARTICLES_KEY)||'[]');if(Array.isArray(savedCustom))customArticles=savedCustom.filter(a=>a&&a.id&&a.title)}catch{}
function saveCustomArticles(list){
  customArticles=Array.isArray(list)?list:[];
  try{localStorage.setItem(CUSTOM_ARTICLES_KEY,JSON.stringify(customArticles))}catch{}
}
function normalizeBlogSlug(text,fallback='post'){
  const slug=String(text||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48);
  return slug||fallback+'-'+new Date().toISOString().slice(0,10);
}
function mergeArticlesWithSampleReplacement(baseArticles,authoredArticles){
  const base=Array.isArray(baseArticles)?baseArticles:[];
  const authored=Array.isArray(authoredArticles)?authoredArticles:[];
  if(!authored.length)return base;
  const nonSampleBase=base.filter(a=>!a.isSample);
  const byId=new Map();
  nonSampleBase.forEach(a=>byId.set(a.id,a));
  authored.forEach(a=>byId.set(a.id,{...a,isSample:false}));
  return [...byId.values()];
}
function hasActiveSample(baseArticles,authoredArticles){
  return !(Array.isArray(authoredArticles)&&authoredArticles.length>0)&&(Array.isArray(baseArticles)&&baseArticles.some(a=>a.isSample));
}
function getActiveArticles(){return mergeArticlesWithSampleReplacement(data?.articles||[],customArticles)}
function localizedTriplet(val,existingObj){
  const clean=String(val||'').trim();
  const base=existingObj&&typeof existingObj==='object'?{...existingObj}:{};
  const fallback=clean||base[lang]||base.en||'';
  return {en:lang==='en'?clean:(base.en||fallback),hi:lang==='hi'?clean:(base.hi||fallback),kn:lang==='kn'?clean:(base.kn||fallback)};
}
function buildArticleFromInput(input,existing){
  const today=new Date().toISOString().slice(0,10);
  const titleText=String(input.title||'').trim();
  const summaryText=String(input.summary||'').trim();
  const detailsText=String(input.details||'').trim()||summaryText;
  const bodyText=summaryText||detailsText.slice(0,260);
  const rawPoints=String(input.pointsText||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,5);
  const pointsList=rawPoints.length?rawPoints:[bodyText,String(input.takeaway||'').trim()||bodyText,titleText];
  const takeawayText=String(input.takeaway||'').trim()||pointsList[0]||bodyText;
  const existingPoints=existing?.points&&typeof existing.points==='object'?existing.points:{};
  const cat=Number.isInteger(Number(input.category))&&[0,1,2].includes(Number(input.category))?Number(input.category):0;
  const rawUrl=String(input.resourceUrl||'').trim();
  const safeUrl=/^https:\/\//.test(rawUrl)?rawUrl:'https://www.rbi.org.in/FinancialEducation/';
  return {
    id:normalizeBlogSlug(input.id||titleText,'blog'),
    category:cat,
    date:today,
    title:localizedTriplet(titleText,existing?.title),
    body:localizedTriplet(bodyText,existing?.body),
    details:localizedTriplet(detailsText,existing?.details),
    points:{
      en:lang==='en'?pointsList:(existingPoints.en||pointsList),
      hi:lang==='hi'?pointsList:(existingPoints.hi||pointsList),
      kn:lang==='kn'?pointsList:(existingPoints.kn||pointsList)
    },
    takeaway:localizedTriplet(takeawayText,existing?.takeaway),
    resourceTitle:String(input.resourceTitle||'').trim()||'RBI Financial Education',
    resourceUrl:safeUrl
  };
}
function buildCleanDatabase(baseData,authoredArticles,clearSampleEvents=true){
  const mergedArticles=mergeArticlesWithSampleReplacement(baseData?.articles||[],authoredArticles).map(a=>{
    const copy={...a};
    delete copy.isSample;
    return copy;
  });
  const cleanedEvents=clearSampleEvents&&authoredArticles.length>0
    ?(baseData?.events||[]).filter(e=>!e.isSample)
    :(baseData?.events||[]).map(e=>({...e}));
  return {...baseData,articles:mergedArticles,events:cleanedEvents};
}

function stop(){radioCancel();if('speechSynthesis'in window)speechSynthesis.cancel();document.querySelectorAll('audio').forEach(a=>a.pause())}
function speak(text){stop();if(!('speechSynthesis'in window)){alert(t('noVoice'));return}const locale={en:'en-IN',hi:'hi-IN',kn:'kn-IN'}[lang];const voices=speechSynthesis.getVoices();const voice=voices.find(v=>v.lang===locale)||voices.find(v=>v.lang.startsWith(lang));if(!voice){alert(t('noVoice'));return}const u=new SpeechSynthesisUtterance(text);u.lang=locale;u.voice=voice;u.onerror=()=>alert(t('noVoice'));speechSynthesis.speak(u)}
let radioIndex=0,radioGeneration=0,radioRate=1,radioRunning=false;
function editorialText(s){return tr(s.title)+'. '+t('bottomLine')+'. '+tr(s.bottomLine)+'. '+t('walletImpact')+'. '+s.walletImpact.map(i=>t(i.category)+'. '+tr(i.text)).join('. ')+'. '+t('actionChecklist')+'. '+s.actions.map(tr).join('. ')}
function editorialHTML(s){return `<h4>${esc(t('bottomLine'))}</h4><p>${esc(tr(s.bottomLine))}</p><h4>${esc(t('articleSummary'))}</h4><p>${esc(tr(s.body))}</p><h4>${esc(t('walletImpact'))}</h4>${s.walletImpact.map(i=>`<p><strong>${esc(t(i.category))}:</strong> ${esc(tr(i.text))}</p>`).join('')}<h4>${esc(t('actionChecklist'))}</h4><ul>${s.actions.map(a=>`<li>${esc(tr(a))}</li>`).join('')}</ul>`}
function reviewedStories(topic){return (data.newsEdition?.stories||[]).filter(s=>topic==='allTopics'||s.topics.includes(topic)).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)||b.score-a.score)}
function scenarioImpact(cost,pct,balance){if(![cost,pct,balance].every(Number.isFinite)||cost<0||pct< -100||pct>100)return null;const delta=cost*pct/100;if(!Number.isFinite(delta)||!Number.isFinite(balance-delta))return null;return {delta,after:balance-delta}}
function radioCancel(){radioGeneration++;radioRunning=false;if('speechSynthesis'in window)speechSynthesis.cancel()}
function radioStatus(text){const el=$('#radioStatus');if(el)el.textContent=text}
function radioPlay(index=0){const stories=reviewedStories(newsTopic);radioCancel();if(!stories.length){radioStatus(t('noRadio'));return}if(!('speechSynthesis'in window)){radioStatus(t('noVoice'));return}radioIndex=Math.max(0,Math.min(index,stories.length-1));const token=radioGeneration,locale={en:'en-IN',hi:'hi-IN',kn:'kn-IN'}[lang];const voice=speechSynthesis.getVoices().find(v=>v.lang===locale)||speechSynthesis.getVoices().find(v=>v.lang.startsWith(lang));if(!voice){radioStatus(t('noVoice'));return}radioRunning=true;function play(){if(token!==radioGeneration)return;if(radioIndex>=stories.length){radioRunning=false;radioIndex=stories.length-1;radioStatus(t('radioDone'));return}const s=stories[radioIndex],u=new SpeechSynthesisUtterance(editorialText(s));u.lang=locale;u.voice=voice;u.rate=radioRate;radioStatus((radioIndex+1)+' / '+stories.length+' · '+tr(s.title));u.onend=()=>{if(token===radioGeneration){radioIndex++;play()}};u.onerror=()=>{if(token===radioGeneration){radioRunning=false;radioStatus(t('noVoice'))}};speechSynthesis.speak(u)}document.querySelectorAll('audio').forEach(a=>a.pause());play()}
function renderBriefing(){
  const stories=reviewedStories(newsTopic);
  $('#briefing').innerHTML=`<h3 class="section-kicker">${esc(t('reviewed'))}</h3>`+(stories.length?stories.map(s=>`<article><small>${esc(t('sourceDate'))}: ${esc(s.date)} · ${esc(s.source)}${Date.now()-Date.parse(s.date)>7*86400000?' · '+esc(t('archive')):''}</small><h4>${esc(tr(s.title))}</h4>${editorialHTML(s)}<a href="${esc(s.url)}" rel="noopener noreferrer">${esc(t('readSource'))} →</a></article>`).join(''):`<p>${esc(t('noStories'))}</p>`);
}
function renderRadioBriefing(){
  const host=$('#radioBriefingPlayer');
  if(!host)return;
  const stories=reviewedStories(newsTopic);
  host.innerHTML=`<div class="radio-panel"><h4>${esc(t('briefing'))}</h4><p id="radioStatus" role="status">${stories.length?esc(tr(stories[0].title)):esc(t('noRadio'))}</p><div class="controls"><button id="radioPlay">${esc(t('play'))}</button><button id="radioPause">${esc(t('pause'))}</button><button id="radioResume">${esc(t('resume'))}</button><button id="radioStop">${esc(t('stop'))}</button><button id="radioPrev">${esc(t('previous'))}</button><button id="radioNext">${esc(t('next'))}</button></div><label>${esc(t('speed'))}<select id="radioSpeed"><option value="0.8">0.8×</option><option value="1">1×</option><option value="1.2">1.2×</option></select></label></div>`;
  $('#radioPlay').onclick=()=>radioPlay(0);
  $('#radioPause').onclick=()=>{if(radioRunning)speechSynthesis.pause()};
  $('#radioResume').onclick=()=>{if(radioRunning)speechSynthesis.resume()};
  $('#radioStop').onclick=()=>{radioCancel();radioStatus(t('stop'))};
  $('#radioPrev').onclick=()=>radioPlay(radioIndex-1);
  $('#radioNext').onclick=()=>radioPlay(radioIndex+1);
  $('#radioSpeed').value=String(radioRate);
  $('#radioSpeed').onchange=e=>{radioRate=Number(e.target.value);if(radioRunning)radioPlay(radioIndex)};
}
function renderBookRecommendations(){const host=$('#bookRecommendations');if(!host)return;host.innerHTML='<h3>'+esc(t('bookSectionTitle'))+'</h3><p>'+esc(t('bookIntro'))+'</p>'+(data.books||[]).map(b=>'<article class="book-card"><h4>'+esc(b.title)+'</h4><small>'+esc(b.author)+' · '+esc(t(b.level))+' · '+esc(t(b.fit))+'</small><h5>'+esc(t('bookReadFor'))+'</h5><p>'+esc(tr(b.description))+'</p><h5>'+esc(t('bookWhy'))+'</h5><p>'+esc(tr(b.why))+'</p><p class="book-source"><strong>'+esc(t('bookAdvisor'))+':</strong> <a href="'+esc(b.sourceUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(b.sourceName)+'</a></p></article>').join('')+'<p class="notice">'+esc(t('bookDisclaimer'))+'</p>';}
function renderScenario(){const el=$('#scenario');el.innerHTML=`<h3>${esc(t('scenario'))}</h3><p>${esc(t('scenarioNote'))}</p><label>${esc(t('monthlyCost'))}<input id="scenarioCost" type="number" min="0" value="5000"></label><label>${esc(t('costChange'))}<input id="scenarioPct" type="number" min="-100" max="100" value="5"></label><p id="scenarioResult" role="status"></p>`;const update=()=>{const b=budgetBalance(Number(amount),Number(essential),Number(reserve)),v=b&&scenarioImpact(Number($('#scenarioCost').value),Number($('#scenarioPct').value),b.remaining-b.shortfall);$('#scenarioResult').textContent=v?t('monthlyImpact')+': '+money(v.delta)+' · '+t('budgetAfter')+': '+money(v.after):t('invalidScenario')};$('#scenarioCost').oninput=update;$('#scenarioPct').oninput=update;update()}

let newsTopic='allTopics',newsMode='all';
try{const savedNewsMode=localStorage.getItem('healthymoney-news-mode');if(['all','read','radio'].includes(savedNewsMode))newsMode=savedNewsMode}catch{}
function setNewsMode(mode,persist=true){
  if(!['all','read','radio'].includes(mode))return;
  newsMode=mode;
  if(persist)try{localStorage.setItem('healthymoney-news-mode',mode)}catch{}
  const cols=$('#newsColumns'),readSec=$('#newsReadSection'),radioSec=$('#newsRadioSection');
  if(cols)cols.classList.toggle('is-single',mode!=='all');
  if(readSec)readSec.hidden=mode==='radio';
  if(radioSec)radioSec.hidden=mode==='read';
  document.querySelectorAll('[data-news-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.newsMode===newsMode)));
  if(mode==='read')radioCancel();
  renderRightRail();
}
function filterNewsSources(sources,topic){return sources.filter(s=>topic==='allTopics'||s.topics.includes(topic))}
function renderNews(){
  const topics=['allTopics','living','jobs','banking','loans','schemes'];
  $('#newsFilters').innerHTML=topics.map(k=>`<button type="button" data-topic="${k}" aria-pressed="${k===newsTopic}">${esc(t(k))}</button>`).join('');
  $('#newsFilters').querySelectorAll('button').forEach(b=>b.onclick=()=>{radioCancel();newsTopic=b.dataset.topic;renderNews();$('#newsFilters').querySelector('[aria-pressed=true]')?.focus()});
  renderBriefing();
  renderRadioBriefing();
  renderBookRecommendations();
  $('#newsList').innerHTML='<h3>'+esc(t('newsSources'))+'</h3>'+filterNewsSources(data.newsSources,newsTopic).map(s=>`<article class="news-source"><h3>${esc(s.name)}</h3><h4>${esc(t('sourceContext'))}</h4><p>${esc(tr(s.description))}</p><h4>${esc(t('householdUse'))}</h4><p>${esc(tr(s.householdUse))}</p><p><strong>${esc(t('lookFor'))}:</strong> ${s.topics.map(k=>esc(t(k))).join(' · ')}</p><a href="${esc(s.url)}" rel="noopener noreferrer">${esc(t('readOriginal'))} →</a></article>`).join('');
}

const PAGE_IDS=['home','news','money','health','dil-se','blogs','about','contact','values','privacy','disclaimer','editorial'];
const PAGE_SECTIONS={
  home:[['home-find','subnavSearch'],['share-idea','subnavIdea'],['home-mission','subnavMission'],['home-pillars','subnavPillars'],['home-tools','subnavTools']],
  news:[['newsReadSection','subnavNewsRead'],['bookRecommendations','subnavNewsBooks'],['newsSourceWrap','subnavNewsSources'],['newsRadioSection','subnavNewsRadio']],
  money:[['money-owned','subnavMoneyOwned'],['money-debt','subnavMoneyDebt'],['scenario','subnavMoneyScenario'],['money-watchlist','subnavMoneyWatch'],['money-resources','subnavMoneyResources']],
  health:[['health-bmi','subnavHealthBmi'],['healthWealthBridge','subnavHealthBridge'],['healthChecklist','subnavHealthReady'],['health-checks','subnavHealthChecks'],['health-news','subnavHealthNews']],
  'dil-se':[['dilse-circles','subnavDilsePin'],['dilse-shorts','subnavDilseShorts'],['dilse-live','subnavDilseLive'],['dilse-support','subnavDilseSupport']],
  blogs:[['blogs-published','subnavBlogsList'],['blogWriter','subnavBlogsWrite'],['blogs-directory','subnavBlogsResources'],['blogs-process','subnavBlogsGuide']]
};
function pageSubnavHTML(pageId){
  const items=PAGE_SECTIONS[pageId];
  if(!items||!items.length)return '';
  return `<nav class="page-subnav" aria-label="${esc(t('onThisPage'))}"><span class="page-subnav-label">${esc(t('onThisPage'))}:</span><div class="page-subnav-links">${items.map(([tid,key],idx)=>`<button type="button" data-jump-target="${tid}" data-page-id="${pageId}">${String(idx+1).padStart(2,'0')}. ${esc(t(key))}</button>`).join('')}</div></nav>`;
}
function jumpToSection(targetId,pageId){
  const activePage=pageId||pageFromHash(window.location.hash);
  if(activePage==='news'){
    if(targetId==='newsRadioSection'&&newsMode==='read')setNewsMode('all');
    if(['newsReadSection','bookRecommendations','newsSourceWrap','briefing'].includes(targetId)&&newsMode==='radio')setNewsMode('all');
    if(targetId==='newsSourceWrap'){const det=document.getElementById('newsSourceWrap');if(det)det.open=true}
  }
  if(activePage==='money'){
    if(targetId==='money-debt'&&moneyMode==='owned')setMoneyMode('all');
    if(['money-owned','money-analyzer','scenario','money-watchlist','money-resources'].includes(targetId)&&moneyMode==='debt')setMoneyMode('all');
  }
  const el=document.getElementById(targetId);
  if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
}
function pageFromHash(hash){const id=String(hash||'').replace(/^#/,'');if(id==='news-read'||id==='news-radio')return 'news';if(id==='sessions'||id==='support')return 'dil-se';return PAGE_IDS.includes(id)?id:'home'}
function showPage(hash,move=false){const rawId=String(hash||'').replace(/^#/,''),id=pageFromHash(hash);if(move)stop();if(rawId==='news-read')setNewsMode('read');else if(rawId==='news-radio')setNewsMode('radio');app.querySelectorAll('.editorial-content > section').forEach(s=>{s.hidden=s.id!==id});document.querySelectorAll('#sectionLinks a, #siteFooter a[href^="#"]').forEach(a=>{if(a.getAttribute('href')==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});renderRightRail();if(move){window.scrollTo(0,0);const heading=document.querySelector('#'+id+' h1, #'+id+' h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}}updateReadingProgress()}
function renderNavigation(){
  $('#menuToggle').querySelector('.menu-label').textContent=t('menu');
  $('#sectionLinks').setAttribute('aria-label',t('explore'));
  $('#languageLinks').setAttribute('aria-label',t('language'));
  $('#sectionLinks').innerHTML=[['home','home'],['news','navNews'],['money','shortAnalyzer'],['health','health'],['dil-se','community'],['blogs','blogs']].map(([id,key])=>`<a href="#${id}">${esc(t(key))}</a>`).join('');
}
function setupNavigation(){
  const header=$('#siteHeader'),toggle=$('#menuToggle'),panel=$('#headerMenu');
  function measure(){
    const probe=panel.cloneNode(true);probe.removeAttribute('id');probe.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));probe.classList.add('menu-probe');probe.inert=true;probe.setAttribute('aria-hidden','true');header.append(probe);
    const natural=$('#brand').getBoundingClientRect().width+probe.getBoundingClientRect().width+24;probe.remove();
    const style=getComputedStyle(header),available=header.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    const compact=available<natural,previous=header.classList.contains('is-compact');
    header.classList.toggle('is-compact',compact);
    if(compact&&!previous){if(panel.contains(document.activeElement))toggle.focus();toggle.setAttribute('aria-expanded','false')}
    if(!compact){if(document.activeElement===toggle)panel.querySelector('a')?.focus();toggle.setAttribute('aria-expanded','false')}
  }
  function close(focus=false){toggle.setAttribute('aria-expanded','false');if(focus)toggle.focus()}
  toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
  panel.addEventListener('click',e=>{if(header.classList.contains('is-compact')&&e.target.closest('a,button'))close(true)});
  header.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true')close(true)});
  document.addEventListener('click',e=>{if(!header.contains(e.target))close()});
  let rafId=0;
  const scheduleMeasure=()=>{if(rafId)return;rafId=requestAnimationFrame(()=>{rafId=0;measure()})};
  if('ResizeObserver'in window)new ResizeObserver(scheduleMeasure).observe(header);
  window.addEventListener('resize',scheduleMeasure);document.fonts?.ready.then(measure);return measure;
}
const infoRoutes=[['about','aboutTitle'],['contact','contactTitle'],['values','valuesTitle'],['privacy','privacyTitle'],['disclaimer','riskTitle'],['editorial','editorialTitle']];
const exploreRoutes=[['home','home'],['news','navNews'],['money','shortAnalyzer'],['health','health'],['dil-se','community'],['blogs','blogs']];
const feedbackURL='https://github.com/healthymoney/healthymoney.github.io/issues';
function routeLinks(routes){return routes.map(([id,key])=>`<a href="#${id}">${esc(t(key))}</a>`).join('')}

function buildSearchIndex(){
  const items=[];
  getActiveArticles().forEach(a=>items.push({title:tr(a.title),snippet:tr(a.details)||tr(a.body),page:'blogs',targetId:'blogs-published',meta:t('blogs')}));
  (data.newsEdition?.stories||[]).forEach(s=>items.push({title:tr(s.title),snippet:tr(s.bottomLine)+' '+tr(s.body),page:'news',targetId:'newsReadSection',meta:t('navNews')}));
  (data.books||[]).forEach(b=>items.push({title:b.title+' — '+b.author,snippet:tr(b.description)+' '+tr(b.why),page:'news',targetId:'bookRecommendations',meta:t('subnavNewsBooks')}));
  (data.blogs||[]).forEach(b=>items.push({title:b.name,snippet:tr(b.description)+' '+tr(b.whyFollow),page:'blogs',targetId:'blogs-directory',meta:t('subnavBlogsResources')}));
  (data.shorts||[]).forEach(s=>items.push({title:tr(s.title),snippet:tr(s.hook)+' '+tr(s.takeaway),page:'dil-se',targetId:'dilse-shorts',meta:t('subnavDilseShorts')}));
  (data.healthNews||[]).forEach(n=>items.push({title:n.title,snippet:t(n.summaryKey)+' '+n.source,page:'health',targetId:'health-news',meta:t('health')}));
  items.push(
    {title:t('ownedSectionTitle'),snippet:t('ownedSectionIntro')+' '+t('budgetNote'),page:'money',targetId:'money-owned',meta:t('shortAnalyzer')},
    {title:t('debtSectionTitle'),snippet:t('debtSectionIntro')+' '+t('debtOptionLocal')+' '+t('debtOptionOverdraft')+' '+t('debtOptionHomeTopup')+' '+t('debtOptionAppLoan'),page:'money',targetId:'money-debt',meta:t('shortAnalyzer')},
    {title:t('scenario'),snippet:t('scenarioNote'),page:'money',targetId:'scenario',meta:t('shortAnalyzer')},
    {title:t('healthTitle'),snippet:t('bmiIntro'),page:'health',targetId:'health-bmi',meta:t('health')},
    {title:t('hwTitle'),snippet:t('hwIntro'),page:'health',targetId:'healthWealthBridge',meta:t('health')},
    {title:t('blogWriterTitle'),snippet:t('blogWriterIntro'),page:'blogs',targetId:'blogWriter',meta:t('blogs')}
  );
  return items;
}
function renderQuickFind(){
  const input=$('#quickFindInput'),out=$('#quickFindResults');
  if(!input||!out)return;
  const q=normalizeText(input.value);
  if(!q){out.innerHTML=`<p class="muted">${esc(t('quickFindEmpty'))}</p>`;return}
  const tokens=q.split(' ').filter(Boolean);
  const matches=buildSearchIndex().filter(item=>{
    const hay=normalizeText(item.title+' '+item.snippet+' '+item.meta);
    return tokens.every(tok=>hay.includes(tok));
  }).slice(0,6);
  if(!matches.length){out.innerHTML=`<p class="muted">${esc(t('quickFindNone'))}</p>`;return}
  out.innerHTML=matches.map(m=>`<article class="quick-find-item"><div class="quick-find-body"><small>${esc(m.meta)}</small><h4>${esc(m.title)}</h4><p>${esc(String(m.snippet).slice(0,150))}${String(m.snippet).length>150?'…':''}</p></div><button type="button" class="cta secondary" data-search-page="${esc(m.page)}" data-search-target="${esc(m.targetId)}">${esc(t('quickFindGo'))} →</button></article>`).join('');
  out.querySelectorAll('[data-search-page]').forEach(btn=>btn.onclick=()=>{
    const pg=btn.dataset.searchPage,tid=btn.dataset.searchTarget;
    location.hash='#'+pg;
    showPage('#'+pg,true);
    setTimeout(()=>jumpToSection(tid,pg),60);
  });
}

let blogWriterMode='new',selectedEditBlogId='';
function renderBlogWriter(){
  const host=$('#blogWriter');
  if(!host)return;
  const allPosts=getActiveArticles();
  if(!selectedEditBlogId||!allPosts.some(a=>a.id===selectedEditBlogId))selectedEditBlogId=allPosts[0]?.id||'';
  const editing=blogWriterMode==='update'?allPosts.find(a=>a.id===selectedEditBlogId):null;
  const sampleActive=hasActiveSample(data.articles,customArticles);
  const statusBanner=sampleActive
    ?`<p class="notice">${esc(t('starterSampleTag'))}</p>`
    :`<p class="notice">${esc(t('sampleNoticeClean'))}</p>`;
  const stageOptions=(t('categories')||[]).map((label,idx)=>`<option value="${idx}" ${(editing?editing.category:0)===idx?'selected':''}>${esc(label)}</option>`).join('');
  const existingSelect=blogWriterMode==='update'
    ?`<label for="blogEditSelect">${esc(t('blogSelectExisting'))}<select id="blogEditSelect">${allPosts.map(a=>`<option value="${esc(a.id)}" ${a.id===selectedEditBlogId?'selected':''}>${esc(tr(a.title))} (${esc(a.date)})</option>`).join('')}</select></label>`
    :'';
  const defaultPoints=editing?(editing.points[lang]||editing.points.en||[]).join('\n'):'';
  host.innerHTML=`<h3>${esc(t('blogWriterTitle'))}</h3><p>${esc(t('blogWriterIntro'))}</p>${statusBanner}<div class="reader-segmented news-mode-switch" role="group" aria-label="${esc(t('blogWriterTitle'))}"><button type="button" data-blog-mode="new" aria-pressed="${blogWriterMode==='new'}">${esc(t('blogModeNew'))}</button><button type="button" data-blog-mode="update" aria-pressed="${blogWriterMode==='update'}">${esc(t('blogModeUpdate'))}</button></div>${existingSelect}<div class="blog-writer-grid"><label for="blogPostIdInput">${esc(t('blogPostId'))}<input id="blogPostIdInput" maxlength="48" value="${esc(editing?editing.id:'')}" placeholder="my-first-household-guide" ${blogWriterMode==='update'?'readonly':''}></label><label for="blogStageSelect">${esc(t('blogStageLabel'))}<select id="blogStageSelect">${stageOptions}</select></label></div><label for="blogTitleInput">${esc(t('blogTitleLabel'))}<input id="blogTitleInput" maxlength="140" value="${esc(editing?tr(editing.title):'')}"></label><label for="blogSummaryInput">${esc(t('blogSummaryLabel'))}<textarea id="blogSummaryInput" rows="2">${esc(editing?tr(editing.body):'')}</textarea></label><label for="blogDetailsInput">${esc(t('blogDetailsLabel'))}<textarea id="blogDetailsInput" rows="4">${esc(editing?tr(editing.details):'')}</textarea></label><label for="blogPointsInput">${esc(t('blogPointsLabel'))}<textarea id="blogPointsInput" rows="3">${esc(defaultPoints)}</textarea></label><label for="blogTakeawayInput">${esc(t('blogTakeawayLabel'))}<input id="blogTakeawayInput" maxlength="260" value="${esc(editing?tr(editing.takeaway):'')}"></label><div class="blog-writer-grid"><label for="blogSourceTitleInput">${esc(t('blogSourceTitleLabel'))}<input id="blogSourceTitleInput" maxlength="100" value="${esc(editing?editing.resourceTitle:'RBI Financial Education')}"></label><label for="blogSourceUrlInput">${esc(t('blogSourceUrlLabel'))}<input id="blogSourceUrlInput" type="url" value="${esc(editing?editing.resourceUrl:'https://www.rbi.org.in/FinancialEducation/')}"></label></div><div class="controls"><button type="button" class="primary" id="blogSaveBtn">${esc(t('blogApplyLocal'))}</button><button type="button" id="blogDownloadBtn">${esc(t('blogDownloadClean'))}</button><button type="button" id="blogCopyBtn">${esc(t('blogCopyJson'))}</button><a class="cta secondary" href="https://github.com/healthymoney/healthymoney.github.io/edit/main/data/content.json" target="_blank" rel="noopener noreferrer">${esc(t('blogEditGithub'))} →</a>${customArticles.length?`<button type="button" id="blogResetBtn">${esc(t('blogResetSample'))}</button>`:''}</div><p id="blogWriterStatus" class="muted" role="status"></p>`;
  host.querySelectorAll('[data-blog-mode]').forEach(btn=>btn.onclick=()=>{blogWriterMode=btn.dataset.blogMode;renderBlogWriter()});
  const sel=$('#blogEditSelect');
  if(sel)sel.onchange=e=>{selectedEditBlogId=e.target.value;renderBlogWriter()};
  const readForm=()=>({
    id:$('#blogPostIdInput').value,
    category:$('#blogStageSelect').value,
    title:$('#blogTitleInput').value,
    summary:$('#blogSummaryInput').value,
    details:$('#blogDetailsInput').value,
    pointsText:$('#blogPointsInput').value,
    takeaway:$('#blogTakeawayInput').value,
    resourceTitle:$('#blogSourceTitleInput').value,
    resourceUrl:$('#blogSourceUrlInput').value
  });
  $('#blogSaveBtn').onclick=()=>{
    const form=readForm();
    if(!String(form.title).trim()||!(String(form.details).trim()||String(form.summary).trim())){
      $('#blogWriterStatus').textContent=t('blogValidationMsg');
      $('#blogTitleInput').focus();
      return;
    }
    const existing=blogWriterMode==='update'?allPosts.find(a=>a.id===selectedEditBlogId):null;
    const entry=buildArticleFromInput(form,existing);
    const next=[entry,...customArticles.filter(x=>x.id!==entry.id)];
    saveCustomArticles(next);
    selectedEditBlogId=entry.id;
    renderBlogs();
    renderBlogWriter();
    feed();
    renderQuickFind();
    renderRightRail();
    $('#blogWriterStatus').textContent=t('blogSavedMsg');
  };
  $('#blogDownloadBtn').onclick=()=>{
    const form=readForm();
    let authored=[...customArticles];
    if(String(form.title).trim()&&(String(form.details).trim()||String(form.summary).trim())){
      const existing=blogWriterMode==='update'?allPosts.find(a=>a.id===selectedEditBlogId):null;
      const draft=buildArticleFromInput(form,existing);
      authored=[draft,...authored.filter(x=>x.id!==draft.id)];
    }
    const cleanDb=buildCleanDatabase(data,authored,true);
    const blob=new Blob([JSON.stringify(cleanDb,null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download='content.json';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    $('#blogWriterStatus').textContent=t('blogDownloadedMsg');
  };
  $('#blogCopyBtn').onclick=()=>{
    const form=readForm();
    const existing=blogWriterMode==='update'?allPosts.find(a=>a.id===selectedEditBlogId):null;
    const entry=String(form.title).trim()?buildArticleFromInput(form,existing):allPosts[0];
    try{navigator.clipboard?.writeText(JSON.stringify(entry,null,2))}catch{}
    $('#blogWriterStatus').textContent=t('blogCopiedMsg');
  };
  const resetBtn=$('#blogResetBtn');
  if(resetBtn)resetBtn.onclick=()=>{
    saveCustomArticles([]);
    selectedEditBlogId='';
    renderBlogs();
    renderBlogWriter();
    feed();
    renderQuickFind();
    renderRightRail();
  };
}

function renderBlogs(){
  const items=[...getActiveArticles()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  $('#blogList').innerHTML=items.map(a=>`<article class="blog-resource"><small>${esc(a.date)} · ${esc(a.isSample?t('starterSampleTag'):t('communityPostTag'))}</small><h3>${esc(tr(a.title))}</h3><p>${esc(tr(a.details))}</p><p><strong>${esc(t('takeaway'))}:</strong> ${esc(tr(a.takeaway))}</p><a href="${esc(a.resourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('furtherLearning'))} →</a></article>`).join('');
  const dirHost=$('#blogsDirectoryList');
  if(dirHost){
    const refs=[...(data.blogs||[])].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
    dirHost.innerHTML=refs.map(b=>`<article class="blog-resource"><small>${esc(t('resourceDate'))}: ${esc(b.date)}</small><h4>${esc(b.name)}</h4><p>${esc(tr(b.description))}</p><p><strong>${esc(t('whyFollow'))}:</strong> ${esc(tr(b.whyFollow))}</p><a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${esc(t('visitResource'))} →</a></article>`).join('');
  }
}
const watchlist=[];try{watchlist.push(...JSON.parse(localStorage.getItem('healthymoney-watchlist')||'[]'))}catch{}
function renderMoneyResources(){const items=[...(data.blogs||[])].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));$('#moneyResourcesList').innerHTML=items.map(b=>'<article class="blog-resource"><small>'+esc(t('resourceDate'))+': '+esc(b.date)+'</small><h4>'+esc(b.name)+' — '+esc(b.date)+'</h4><p>'+esc(tr(b.description))+'</p><p><strong>'+esc(t('whyFollow'))+':</strong> '+esc(tr(b.whyFollow))+'</p><a href="'+esc(b.url)+'" target="_blank" rel="noopener noreferrer">'+esc(t('visitResource'))+' →</a></article>').join('')}
function addTicker(){const el=$('#tickerInput'),symbol=String(el.value||'').trim().toUpperCase().replace(/[^A-Z0-9.-]/g,'').slice(0,20);if(!symbol)return;if(!watchlist.some(x=>x.symbol===symbol))watchlist.push({symbol,move:'',technical:'',fundamental:'',news:''});el.value='';localStorage.setItem('healthymoney-watchlist',JSON.stringify(watchlist));renderWatchlist()}
function renderWatchlist(){const host=$('#watchlistItems');if(!host)return;host.innerHTML=watchlist.map((w,i)=>'<article class="watch-item"><div class="watch-head"><h4>'+esc(w.symbol)+'</h4><button type="button" data-remove="'+i+'">'+esc(t('remove'))+'</button></div><label>'+esc(t('priceMove'))+'<input type="number" step="0.01" data-watch="move" data-index="'+i+'" value="'+esc(w.move)+'"></label><label>'+esc(t('technical'))+'<textarea data-watch="technical" data-index="'+i+'" placeholder="'+esc(t('technicalPrompt'))+'">'+esc(w.technical)+'</textarea></label><label>'+esc(t('fundamental'))+'<textarea data-watch="fundamental" data-index="'+i+'" placeholder="'+esc(t('fundamentalPrompt'))+'">'+esc(w.fundamental)+'</textarea></label><label>'+esc(t('newsView'))+'<textarea data-watch="news" data-index="'+i+'" placeholder="'+esc(t('newsPrompt'))+'">'+esc(w.news)+'</textarea></label><h5>'+esc(t('reason'))+'</h5><p>'+( [w.technical,w.fundamental,w.news].filter(Boolean).map(esc).join(' · ')||esc(t('noEvidence')) )+'</p></article>').join('');host.querySelectorAll('[data-watch]').forEach(el=>el.oninput=()=>{watchlist[+el.dataset.index][el.dataset.watch]=el.value;const w=watchlist[+el.dataset.index],p=host.querySelectorAll('.watch-item')[+el.dataset.index].querySelector('h5+p');p.textContent=(w.move?('Observed change: '+(Number(w.move)>0?'+':'')+w.move+'%. '):'')+([w.technical,w.fundamental,w.news].filter(Boolean).join(' · ')||t('noEvidence'))});host.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{watchlist.splice(+b.dataset.remove,1);localStorage.setItem('healthymoney-watchlist',JSON.stringify(watchlist));renderWatchlist()})}
function calculateHealth(){const age=Number($('#healthAge').value),height=Number($('#healthHeight').value),weight=Number($('#healthWeight').value),out=$('#healthResult');out.innerHTML='';if(!$('#healthAge').value||!$('#healthHeight').value||!$('#healthWeight').value||!Number.isFinite(age)||age<18||age>120||!Number.isFinite(height)||height<50||height>250||!Number.isFinite(weight)||weight<2||weight>350){out.textContent=t('bmiInvalid');return}if(age>64){out.textContent=t('olderAdultNote');return}const h=height/100,bmi=weight/(h*h),lo=18.5*h*h,hi=24.9*h*h,category=bmi<18.5?t('bmiUnder'):bmi<25?t('bmiHealthy'):bmi<30?t('bmiOver'):t('bmiHigh');out.innerHTML='<div class="bmi-score"><span>'+esc(t('bmi'))+'</span><strong>'+bmi.toFixed(1)+'</strong><b>'+esc(category)+'</b></div><p><strong>'+esc(t('healthyRange'))+':</strong> '+lo.toFixed(1)+'–'+hi.toFixed(1)+' kg</p><small>'+esc(t('weightRangeNote'))+'</small>'}
function renderHealthNews(){const items=[...(data.healthNews||[])].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));$('#healthNewsList').innerHTML=items.map(n=>'<article><small>'+esc(n.date)+' · '+esc(n.source)+'</small><h4>'+esc(n.title)+'</h4><p>'+esc(t(n.summaryKey))+'</p><a href="'+esc(n.url)+'" target="_blank" rel="noopener noreferrer">'+esc(t('readOfficial'))+' →</a></article>').join('')}
function habitCompound(dailyRupees,years,annualPct){
  if(![dailyRupees,years,annualPct].every(Number.isFinite)||dailyRupees<5||dailyRupees>50000||years<1||years>40||annualPct<0||annualPct>15)return null;
  const monthly=dailyRupees*30,annual=dailyRupees*365,contributed=monthly*12*years;
  if(annualPct===0)return {monthly,annual,contributed,projected:contributed,gain:0};
  const r=annualPct/100/12,n=years*12,projected=monthly*((Math.pow(1+r,n)-1)/r)*(1+r);
  return {monthly,annual,contributed,projected,gain:Math.max(0,projected-contributed)};
}
let hwPresetIndex=0,hwDaily='120',hwYears='10',hwRate='6';
let hwChecks=[false,false,false,false];
try{const savedHw=JSON.parse(localStorage.getItem('healthymoney-hw-checks')||'null');if(Array.isArray(savedHw)&&savedHw.length===4)hwChecks=savedHw.map(Boolean)}catch{}
function renderHealthWealth(){
  const host=$('#healthWealthBridge');
  if(!host||!Array.isArray(data.habitSwaps)||!data.habitSwaps.length)return;
  const preset=data.habitSwaps[hwPresetIndex]||data.habitSwaps[0];
  host.innerHTML=`<h3>${esc(t('hwTitle'))}</h3><p class="health-intro">${esc(t('hwIntro'))}</p><label for="hwPreset">${esc(t('hwPresetLabel'))}<select id="hwPreset">${data.habitSwaps.map((h,i)=>`<option value="${i}" ${i===hwPresetIndex?'selected':''}>${esc(tr(h.title))} (₹${esc(h.dailyRupees)})</option>`).join('')}</select></label><div class="hw-fields"><label for="hwDaily">${esc(t('hwCustomDaily'))}<input id="hwDaily" type="number" inputmode="decimal" min="5" max="50000" step="5" value="${esc(hwDaily)}"></label><label for="hwYears">${esc(t('hwYearsLabel'))}<select id="hwYears">${[1,5,10,20].map(y=>`<option value="${y}" ${String(y)===String(hwYears)?'selected':''}>${y}</option>`).join('')}</select></label><label for="hwRate">${esc(t('hwReturnLabel'))}<select id="hwRate"><option value="0" ${hwRate==='0'?'selected':''}>${esc(t('hwReturnZero'))}</option><option value="6" ${hwRate==='6'?'selected':''}>${esc(t('hwReturnSafe'))}</option><option value="10" ${hwRate==='10'?'selected':''}>${esc(t('hwReturnBalanced'))}</option></select></label></div><div id="hwOutcome" class="hw-outcome" role="status" aria-live="polite"></div><p class="notice">${esc(t('hwDisclaimer'))}</p>`;
  const update=()=>{
    const res=habitCompound(Number(hwDaily),Number(hwYears),Number(hwRate));
    const cur=data.habitSwaps[hwPresetIndex]||preset;
    const out=$('#hwOutcome');
    if(!res){out.innerHTML=`<p class="muted">${esc(t('hwInvalid'))}</p>`;return}
    const shareMsg=`HealthyMoney (${hwYears}y): ${tr(cur.title)} — ${money(res.annual)}/yr (${money(res.projected)} @ ${hwRate}% illustration). https://healthymoney.github.io/#health`;
    out.innerHTML=`<div class="hw-metrics"><div><span>${esc(t('hwYearlySaved'))}</span><strong>${esc(money(res.annual))}</strong></div><div><span>${esc(t('hwContributed'))}</span><strong>${esc(money(res.contributed))}</strong></div><div><span>${esc(t('hwProjected'))}</span><strong>${esc(money(res.projected))}</strong></div></div><p><strong>${esc(t('hwHealthGain'))}:</strong> ${esc(tr(cur.healthBenefit))}</p><div class="controls"><button type="button" id="copyHwGoal" class="primary">${esc(t('hwCopyGoal'))}</button><a class="cta secondary" href="https://wa.me/?text=${encodeURIComponent(shareMsg)}" target="_blank" rel="noopener noreferrer">${esc(t('hwShareWhatsApp'))}</a></div><small id="hwCopyStatus" role="status"></small>`;
    $('#copyHwGoal').onclick=()=>{try{navigator.clipboard?.writeText(shareMsg)}catch{}$('#hwCopyStatus').textContent=t('hwCopied')};
  };
  $('#hwPreset').onchange=e=>{hwPresetIndex=+e.target.value;hwDaily=String(data.habitSwaps[hwPresetIndex].dailyRupees);$('#hwDaily').value=hwDaily;update()};
  $('#hwDaily').oninput=e=>{hwDaily=e.target.value;update()};
  $('#hwYears').onchange=e=>{hwYears=e.target.value;update()};
  $('#hwRate').onchange=e=>{hwRate=e.target.value;update()};
  update();
}
function renderHealthChecklist(){
  const host=$('#healthChecklist');
  if(!host)return;
  const items=t('hwChecks')||[];
  const doneCount=hwChecks.filter(Boolean).length;
  host.innerHTML=`<h3>${esc(t('hwChecklistTitle'))}</h3><p class="muted" id="hwCheckCount">${esc(t('hwChecklistProgress'))}: ${doneCount} / ${items.length}</p><div class="hw-checklist">${items.map((label,i)=>`<label class="hw-check-item"><input type="checkbox" data-hw-check="${i}" ${hwChecks[i]?'checked':''}><span>${esc(label)}</span></label>`).join('')}</div>`;
  host.querySelectorAll('[data-hw-check]').forEach(cb=>cb.onchange=()=>{hwChecks[+cb.dataset.hwCheck]=cb.checked;try{localStorage.setItem('healthymoney-hw-checks',JSON.stringify(hwChecks))}catch{}$('#hwCheckCount').textContent=`${t('hwChecklistProgress')}: ${hwChecks.filter(Boolean).length} / ${items.length}`});
}
let shortsTopic='all',selectedSupportTier='supporter';
function openGmailInquiry(subject,body){
  const url='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent('vivekscode@gmail.com')+'&su='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
  window.open(url,'_blank','noopener,noreferrer');
}
function renderDilSeMedia(){
  const shortsHost=$('#shortsGrid'),liveHost=$('#liveSessionsGrid');
  if(!shortsHost||!liveHost)return;
  const filters=[['all','shortsAll'],['money','shortsMoney'],['health','shortsHealth'],['safety','shortsSafety']];
  $('#shortsFilters').innerHTML=filters.map(([k,labelKey])=>`<button type="button" data-short-topic="${k}" aria-pressed="${k===shortsTopic}">${esc(t(labelKey))}</button>`).join('');
  $('#shortsFilters').querySelectorAll('button').forEach(b=>b.onclick=()=>{shortsTopic=b.dataset.shortTopic;renderDilSeMedia();$('#shortsFilters').querySelector('[aria-pressed=true]')?.focus()});
  const shorts=(data.shorts||[]).filter(s=>shortsTopic==='all'||s.topic===shortsTopic);
  shortsHost.innerHTML=shorts.map((s,idx)=>`<article class="short-card"><div class="short-poster"><svg viewBox="0 0 36 36" width="32" height="32" aria-hidden="true"><circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" stroke-width="1.8"/><polygon points="15,12 26,18 15,24" fill="currentColor"/></svg><small>${esc(s.duration)} · ${esc(t('shorts'+s.topic.charAt(0).toUpperCase()+s.topic.slice(1)))}</small></div><h4>${esc(tr(s.title))}</h4><p>${esc(tr(s.hook))}</p><p><strong>${esc(t('takeaway'))}:</strong> ${esc(tr(s.takeaway))}</p><div class="controls"><button type="button" data-short-speak="${idx}">${esc(t('shortsListen'))}</button><button type="button" data-short-stop="1">${esc(t('stop'))}</button>${s.videoUrl&&/^https:\/\//.test(s.videoUrl)?`<a class="cta secondary" href="${esc(s.videoUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('shortsWatch'))} →</a>`:''}</div><details><summary>${esc(t('shortsScript'))}</summary><p>${esc(tr(s.script))}</p></details>${s.videoUrl?'':`<small class="muted">${esc(t('shortsPlanned'))}</small>`}</article>`).join('');
  shortsHost.querySelectorAll('[data-short-speak]').forEach(btn=>btn.onclick=()=>{const s=shorts[+btn.dataset.shortSpeak];if(s)speak(tr(s.title)+'. '+tr(s.hook)+' '+tr(s.script)+' '+tr(s.takeaway))});
  shortsHost.querySelectorAll('[data-short-stop]').forEach(btn=>btn.onclick=stop);
  const sessions=data.liveSessions||[];
  liveHost.innerHTML=sessions.map((s,idx)=>`<article class="session-card"><small>${esc(tr(s.schedule))} · ${esc(tr(s.language))} · ${esc(tr(s.priceLabel))}</small><h4>${esc(tr(s.title))}</h4><p>${esc(tr(s.description))}</p><button type="button" class="primary" data-book-session="${idx}">${esc(t('liveBookBtn'))}</button><small class="muted" id="sessionStatus-${idx}" role="status"></small></article>`).join('');
  liveHost.querySelectorAll('[data-book-session]').forEach(btn=>btn.onclick=()=>{const i=+btn.dataset.bookSession,s=sessions[i];if(!s)return;openGmailInquiry('HealthyMoney Live Session: '+tr(s.title),'Session: '+tr(s.title)+'\nSchedule: '+tr(s.schedule)+'\nLanguage preference: '+lang+'\nMy questions / city:');const st=$('#sessionStatus-'+i);if(st)st.textContent=t('liveBookedNote')});
}
function renderSupport(){
  const supportHost=$('#supportBox');
  if(!supportHost)return;
  const tiers=data.supportTiers||[];
  supportHost.innerHTML=`<div class="support-tiers">${tiers.map(tier=>`<button type="button" class="tier-card" data-tier-id="${esc(tier.id)}" aria-pressed="${tier.id===selectedSupportTier}"><span class="eyebrow">${esc(tier.amount)}</span><strong>${esc(tr(tier.title))}</strong><small>${esc(tr(tier.description))}</small></button>`).join('')}</div><div class="controls"><button type="button" class="primary" id="sendSupportInquiry">${esc(t('supportAction'))}</button></div><small id="supportStatus" class="muted" role="status"></small><p class="notice">${esc(t('partnerDisclosure'))}</p><div class="share-site-box"><h4>${esc(t('shareSiteTitle'))}</h4><p>${esc(t('shareSiteDesc'))}</p><div class="controls"><button type="button" id="copySiteLink">${esc(t('shareSiteBtn'))}</button><a class="cta secondary" href="https://wa.me/?text=${encodeURIComponent('HealthyMoney — free English, Hindi & Kannada personal finance, health-wealth & community lessons: https://healthymoney.github.io/')}" target="_blank" rel="noopener noreferrer">${esc(t('hwShareWhatsApp'))}</a></div><small id="shareSiteStatus" class="muted" role="status"></small></div>`;
  supportHost.querySelectorAll('[data-tier-id]').forEach(btn=>btn.onclick=()=>{selectedSupportTier=btn.dataset.tierId;supportHost.querySelectorAll('[data-tier-id]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.tierId===selectedSupportTier)))});
  $('#sendSupportInquiry').onclick=()=>{const chosen=tiers.find(x=>x.id===selectedSupportTier)||tiers[0];if(!chosen)return;openGmailInquiry('HealthyMoney Support / Partner: '+tr(chosen.title),'Option: '+tr(chosen.title)+' ('+chosen.amount+')\nLanguage: '+lang+'\nDetails / message:');$('#supportStatus').textContent=t('supportConfirmed')};
  $('#copySiteLink').onclick=()=>{try{navigator.clipboard?.writeText('https://healthymoney.github.io/')}catch{}$('#shareSiteStatus').textContent=t('shareSiteCopied')};
}
function renderReaderControls(){
  const sizeButtons=[['sm','sizeSmall'],['md','sizeStandard'],['lg','sizeLarge'],['xl','sizeExtraLarge']].map(([k,labelKey])=>`<button type="button" data-reader-size="${k}" aria-pressed="${readerPrefs.size===k}">${esc(t(labelKey))}</button>`).join('');
  const spacingButtons=[['snug','spacingSnug'],['book','spacingBook'],['airy','spacingAiry']].map(([k,labelKey])=>`<button type="button" data-reader-spacing="${k}" aria-pressed="${readerPrefs.spacing===k}">${esc(t(labelKey))}</button>`).join('');
  return `<div class="reader-controls" role="region" aria-label="${esc(t('readerControls'))}"><div class="reader-controls-title">${esc(t('readerControls'))}</div><div class="reader-control-group"><span class="reader-control-label">${esc(t('readerFontSize'))}</span><div class="reader-segmented">${sizeButtons}</div></div><div class="reader-control-group"><span class="reader-control-label">${esc(t('readerSpacing'))}</span><div class="reader-segmented">${spacingButtons}</div></div></div>`;
}
function renderRightRail(){const active=pageFromHash(location.hash),section=document.getElementById(active),rail=$('#sectionRail');if(!rail)return;const heads=section?[...section.querySelectorAll('h2,h3')].filter(h=>!h.closest('[hidden]')):[];heads.forEach((h,i)=>{if(!h.id)h.id='rail-'+active+'-'+i});rail.innerHTML=renderReaderControls()+'<h2>'+esc(t('rightRail'))+'</h2><h3 class="rail-page-title">'+esc(heads[0]?.textContent||active)+'</h3><nav>'+heads.slice(1).map(h=>'<a href="#'+esc(h.id)+'" data-rail-target="'+esc(h.id)+'">'+esc(h.textContent)+'</a>').join('')+'</nav>';rail.querySelectorAll('[data-rail-target]').forEach(a=>a.onclick=e=>{e.preventDefault();jumpToSection(a.dataset.railTarget,active)});rail.querySelectorAll('[data-reader-size]').forEach(btn=>btn.onclick=()=>{readerPrefs.size=btn.dataset.readerSize;applyReaderPrefs();saveReaderPrefs();rail.querySelectorAll('[data-reader-size]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.readerSize===readerPrefs.size)));updateReadingProgress()});rail.querySelectorAll('[data-reader-spacing]').forEach(btn=>btn.onclick=()=>{readerPrefs.spacing=btn.dataset.readerSpacing;applyReaderPrefs();saveReaderPrefs();rail.querySelectorAll('[data-reader-spacing]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.readerSpacing===readerPrefs.spacing)));updateReadingProgress()})}
function renderFooter(){ $('#siteFooter').innerHTML=`<div class="footer-grid"><div><a class="footer-brand" href="#home">HealthyMoney.</a><p>${esc(t('footerTag'))}</p></div><nav aria-label="${esc(t('footerExplore'))}"><strong>${esc(t('footerExplore'))}</strong>${routeLinks(exploreRoutes)}</nav><nav aria-label="${esc(t('footerInformation'))}"><strong>${esc(t('footerInformation'))}</strong>${routeLinks(infoRoutes)}</nav></div><p class="footer-risk">${esc(t('footerRisk'))} <a href="#disclaimer">${esc(t('riskTitle'))}</a></p><div class="footer-bottom"><span>${esc(t('footerCopyright'))}</span><a href="https://github.com/healthymoney/healthymoney.github.io" rel="noopener noreferrer">${esc(t('footerGithub'))}</a></div>`;}
function missionHTML(){return `${pageSubnavHTML('home')}<div class="mission-hero"><div class="eyebrow">${esc(t('missionEyebrow'))}</div><h1>${esc(t('missionTitle'))}</h1><p class="mission-lead">${esc(t('missionLead'))}</p><div class="mission-actions"><a class="cta" href="#dil-se">${esc(t('joinAction'))}</a><a class="cta secondary" href="#share-idea">${esc(t('shareAction'))}</a></div></div><div id="home-find" class="quick-find-box panel"><h2>${esc(t('quickFindTitle'))}</h2><input id="quickFindInput" type="search" placeholder="${esc(t('quickFindPlaceholder'))}" aria-label="${esc(t('quickFindTitle'))}"><div id="quickFindResults" class="quick-find-results" role="region" aria-live="polite"></div></div><div id="share-idea" class="share-idea"><h2>${esc(t('shareTitle'))}</h2><p>${esc(t('sharePrompt'))}</p><label for="ideaText">${esc(t('ideaLabel'))}</label><textarea id="ideaText" rows="5" maxlength="5000" placeholder="${esc(t('ideaPlaceholder'))}"></textarea><div class="controls"><button class="primary" id="sendIdea" type="button">${esc(t('sendIdea'))}</button><button class="cta secondary" id="publishFirstIdea" type="button">${esc(t('firstIdeaBtn'))}</button></div><p class="muted" id="ideaStatus" role="status">${esc(t('sharePrivacy'))}</p></div><div id="home-mission" class="mission-copy"><h2>${esc(t('whyTitle'))}</h2><p>${esc(t('whyText'))}</p><h2>${esc(t('visionTitle'))}</h2><p>${esc(t('visionText'))}</p></div><h2 id="home-pillars">${esc(t('pillarsTitle'))}</h2><div class="mission-pillars">${[1,2,3].map(i=>`<article><span class="eyebrow">0${i}</span><h3>${esc(t('p'+i+'Title'))}</h3><p>${esc(t('p'+i+'Text'))}</p></article>`).join('')}</div><div class="mission-invite"><h2>${esc(t('joinTitle'))}</h2><p>${esc(t('joinText'))}</p><a href="#values">${esc(t('valuesTitle'))} →</a></div><h2 id="home-tools">${esc(t('toolsTitle'))}</h2>`;}
function informationHTML(){return infoRoutes.map(([id,key])=>{const body=id==='contact'?`<p>${esc(t('contactText'))}</p><p class="notice">${esc(t('contactPrivate'))}</p><a class="cta" href="${feedbackURL}" rel="noopener noreferrer">${esc(t('contactAction'))}</a>`:id==='disclaimer'?`<p>${esc(t('financialRisk'))}</p><p>${esc(t('healthRisk'))}</p>`:`<p>${esc(t(id+'Text'))}</p>`;return `<section id="${id}" class="info-page"><h2>${esc(t(key))}</h2>${body}</section>`}).join('')}
function render(){stop();renderNavigation();renderFooter();document.documentElement.lang=lang;document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===lang));app.innerHTML=`<div class="editorial-content"><section id="home" class="editorial-hero">${missionHTML()}<div class="home-links grid">${[['news','navNews'],['money','analyzer'],['health','health'],['dil-se','community'],['blogs','blogs']].map(([id,key])=>`<a href="#${id}">${esc(t(key))} →</a>`).join('')}</div></section><section id="news">${pageSubnavHTML('news')}<div class="news-toolbar"><div class="news-toolbar-title"><h2>${t('navNews')}</h2><small class="muted">${t('newsIntro')}</small></div><div id="newsInterestTabs" class="reader-segmented news-mode-switch" role="group" aria-label="${esc(t('newsPageTitle'))}"><button type="button" data-news-mode="all" aria-pressed="${newsMode==='all'}">${esc(t('newsModeBoth'))}</button><button type="button" data-news-mode="read" aria-pressed="${newsMode==='read'}">${esc(t('newsModeRead'))}</button><button type="button" data-news-mode="radio" aria-pressed="${newsMode==='radio'}">${esc(t('newsModeRadio'))}</button></div></div><div id="newsColumns" class="news-columns${newsMode!=='all'?' is-single':''}"><div id="newsReadSection" class="news-read-section"${newsMode==='radio'?' hidden':''}><div id="newsFilters" class="tabs news-topics"></div><div id="briefing"></div><div id="bookRecommendations"></div><details id="newsSourceWrap"><summary>${t('sourceDirectory')}</summary><div id="newsList"></div></details></div><aside id="newsRadioSection" class="news-radio-section"${newsMode==='read'?' hidden':''}><h3 class="section-kicker">${t('newsRadioTitle')}</h3><div id="radioBriefingPlayer"></div><h4>${t('radioLessonsTitle')}</h4><p id="radioLessonNote" class="muted"></p><div class="tabs news-topics">${t('categories').map((c,i)=>`<button data-cat="${i}" aria-pressed="${i===category}">${c}</button>`).join('')}</div><div id="feed"></div></aside></div></section><section id="money">${pageSubnavHTML('money')}<div class="news-toolbar"><div class="news-toolbar-title"><h2 id="money-analyzer">${t('analyzer')}</h2><small class="muted">${esc(t('ownedSectionIntro'))}</small></div><div id="moneyInterestTabs" class="reader-segmented news-mode-switch" role="group" aria-label="${esc(t('analyzer'))}"><button type="button" data-money-mode="all" aria-pressed="${moneyMode==='all'}">${esc(t('moneyModeBoth'))}</button><button type="button" data-money-mode="owned" aria-pressed="${moneyMode==='owned'}">${esc(t('moneyModeOwned'))}</button><button type="button" data-money-mode="debt" aria-pressed="${moneyMode==='debt'}">${esc(t('moneyModeDebt'))}</button></div></div><div id="money-owned" class="panel"${moneyMode==='debt'?' hidden':''}><h3>${esc(t('ownedSectionTitle'))}</h3><p class="muted">${esc(t('ownedSectionIntro'))}</p><label>${t('amount')}<input id="amount" type="number" min="100" step="any" value="${esc(amount)}"></label><label>${t('audience')}<select id="audience">${t('categories').map((c,i)=>`<option value="${i}" ${i===category?'selected':''}>${c}</option>`).join('')}</select></label><label>${t('essential')}<input id="essential" type="number" min="0" step="0.01" value="${esc(essential)}"></label><label>${t('reserve')}<input id="reserve" type="number" min="0" step="0.01" value="${esc(reserve)}"></label><button class="primary" id="analyze">${t('analyze')}</button><div id="result" aria-live="polite"></div><div id="scenario"></div><h3 id="money-watchlist">${t('watchlist')}</h3><div class="watchlist-form"><label>${t('ticker')}<input id="tickerInput" maxlength="20"></label><button id="addTicker" type="button">${t('addTicker')}</button></div><div id="watchlistItems"></div><p class="notice">${t('watchDisclaimer')}</p><h3 id="money-resources">${t('moneyResources')}</h3><p>${t('moneyResourcesIntro')}</p><div id="moneyResourcesList"></div><p class="notice">${t('disclaimer')}</p></div><div id="money-debt" class="panel debt-panel"${moneyMode==='owned'?' hidden':''}></div></section><section id="health">${pageSubnavHTML('health')}<h2 id="health-bmi">${t('healthTitle')}</h2><div class="panel health-panel"><p class="health-intro">${t('bmiIntro')}</p><div class="bmi-fields"><label for="healthAge">${t('age')}<input id="healthAge" type="number" inputmode="numeric" min="18" max="120" step="1" placeholder="e.g. 35" autocomplete="off"></label><label for="healthHeight">${t('height')}<input id="healthHeight" type="number" inputmode="decimal" min="50" max="250" step="0.1" placeholder="e.g. 170" autocomplete="off"></label><label for="healthWeight">${t('weight')}<input id="healthWeight" type="number" inputmode="decimal" min="2" max="350" step="0.1" placeholder="e.g. 72" autocomplete="off"></label></div><button id="calculateHealth" class="primary" type="button">${t('calculateHealth')}</button><div id="healthResult" class="bmi-result" role="status" aria-live="polite"></div><p class="notice">${t('adultOnly')} ${t('healthNotice')}</p></div><div id="healthWealthBridge" class="panel health-panel"></div><div id="healthChecklist" class="panel health-panel"></div><h3 id="health-checks">${t('healthChecks')}</h3><p>${t('healthChecksText')}</p><h3>${t('urgentTitle')}</h3><p class="notice">${t('urgentText')}</p><h3 id="health-news">${t('healthNews')}</h3><p>${t('healthNewsIntro')}</p><div id="healthNewsList"></div></section><section id="dil-se">${pageSubnavHTML('dil-se')}<h2 id="dilse-circles">${t('community')}</h2><p>${t('communityIntro')}</p><p class="muted">${t('privacy')}</p><label>${t('pin')}<input id="pin" inputmode="numeric" maxlength="6" value="${esc(pin)}"></label><button id="lookupPin" type="button">${t('lookupPin')}</button><div id="postalResult" role="status" class="notice"></div><label>${t('areaLabel')}<select id="areaSelect" hidden><option value="">${t('chooseArea')}</option></select></label><button id="continueAreas" class="primary" type="button" hidden>${t('continueAreas')}</button><button id="clearFilters" type="button">${t('clearFilters')}</button><p class="muted">${t('filterHint')}</p><div id="events" aria-live="polite"></div><div class="dil-se-media"><h3 id="dilse-shorts">${t('shortsHeading')}</h3><p>${t('shortsIntro')}</p><div id="shortsFilters" class="tabs"></div><div id="shortsGrid" class="shorts-grid"></div><h3 id="dilse-live">${t('liveHeading')}</h3><p>${t('liveIntro')}</p><div id="liveSessionsGrid" class="grid"></div></div><div class="dil-se-support"><h3 id="dilse-support">${t('supportHeading')}</h3><p class="notice">${t('supportIntro')}</p><div id="supportBox" class="panel"></div></div></section><section id="blogs">${pageSubnavHTML('blogs')}<h2 id="blogs-published">${t('blogs')}</h2><p>${t('blogsIntro')}</p><div id="blogList"></div><div id="blogWriter" class="panel blog-writer"></div><h3 id="blogs-directory">${t('subnavBlogsResources')}</h3><div id="blogsDirectoryList"></div><div id="blogs-process" class="panel blog-process"><h3>${esc(t('blogProcessTitle'))}</h3><ol class="blog-process-steps"><li>${esc(t('blogProcessStep1'))}</li><li>${esc(t('blogProcessStep2'))}</li><li>${esc(t('blogProcessStep3'))}</li><li>${esc(t('blogProcessStep4'))}</li></ol></div></section>${informationHTML()}</div>`;
app.querySelectorAll('[data-jump-target]').forEach(btn=>btn.onclick=()=>jumpToSection(btn.dataset.jumpTarget,btn.dataset.pageId));
const qf=$('#quickFindInput');if(qf)qf.oninput=renderQuickFind;
app.querySelectorAll('a[href="#share-idea"]').forEach(a=>a.onclick=e=>{e.preventDefault();jumpToSection('share-idea','home')});
app.querySelectorAll('[data-news-mode]').forEach(b=>b.onclick=()=>setNewsMode(b.dataset.newsMode));app.querySelectorAll('[data-money-mode]').forEach(b=>b.onclick=()=>setMoneyMode(b.dataset.moneyMode));app.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{category=+b.dataset.cat;feed();app.querySelectorAll('[data-cat]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.cat===category)))});$('#amount').oninput=e=>amount=e.target.value;$('#essential').oninput=e=>essential=e.target.value;$('#reserve').oninput=e=>reserve=e.target.value;$('#audience').onchange=e=>{category=+e.target.value;render()};$('#analyze').onclick=()=>{analyze();renderScenario()};$('#addTicker').onclick=addTicker;$('#tickerInput').onkeydown=e=>{if(e.key==='Enter')addTicker()};$('#calculateHealth').onclick=calculateHealth;$('#pin').oninput=e=>{pin=normalizePin(e.target.value);e.target.value=pin;postal=null;postalState='';selectedArea='';showCircles=false;lookupId++;showPostal();events();if(pin.length===6)lookupPin()};$('#areaSelect').onchange=e=>{selectedArea=e.target.value;showCircles=false;showPostal();events()};$('#continueAreas').onclick=()=>{if(selectedArea){showCircles=true;events()}};$('#clearFilters').onclick=()=>{city=pin='';selectedArea='';showCircles=false;lookupId++;postal=null;postalState='';showPostal();$('#pin').value='';events()};$('#lookupPin').onclick=lookupPin;$('#sendIdea').onclick=()=>{const idea=$('#ideaText').value.trim();if(!idea){$('#ideaStatus').textContent=t('ideaRequired');$('#ideaText').focus();return}const subject=encodeURIComponent(t('ideaSubject'));const body=encodeURIComponent(idea);const gmail='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent('vivekscode@gmail.com')+'&su='+subject+'&body='+body;window.open(gmail,'_blank','noopener,noreferrer');$('#ideaStatus').textContent=t('gmailOpened')};$('#publishFirstIdea').onclick=()=>{const idea=$('#ideaText').value.trim();if(!idea){$('#ideaStatus').textContent=t('ideaRequired');$('#ideaText').focus();return}const firstSentence=idea.split(/[.!?\n]/)[0].trim().slice(0,90)||t('communityPostTag');const entry=buildArticleFromInput({id:'first-idea-'+new Date().toISOString().slice(0,10),category:0,title:firstSentence,summary:idea.slice(0,220),details:idea,pointsText:idea,takeaway:firstSentence,resourceTitle:'HealthyMoney Community',resourceUrl:'https://healthymoney.github.io/'});saveCustomArticles([entry,...customArticles.filter(x=>x.id!==entry.id)]);selectedEditBlogId=entry.id;renderBlogs();renderBlogWriter();feed();renderQuickFind();renderRightRail();$('#ideaStatus').textContent=t('firstIdeaApplied')};renderQuickFind();feed();analyze();renderScenario();renderDebtAnalyzer();events();showPostal();renderNews();renderBlogs();renderBlogWriter();renderMoneyResources();renderHealthNews();renderHealthWealth();renderHealthChecklist();renderDilSeMedia();renderSupport();renderWatchlist();showPage(window.location.hash)}
function feed(){
  const f=$('#feed'),note=$('#radioLessonNote');
  const active=getActiveArticles();
  const sampleActive=hasActiveSample(data.articles,customArticles);
  if(note)note.textContent=sampleActive?t('sample'):t('sampleNoticeClean');
  f.innerHTML='';
  const matches=active.filter(a=>a.category===category).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  const list=matches.length?matches:active;
  list.forEach(a=>{const el=document.createElement('article');el.innerHTML=`<small>${esc(a.date)} · ${esc(a.isSample?t('starterSampleTag'):t('communityPostTag'))}</small><h3>${esc(tr(a.title))}</h3><h4>${esc(t('articleSummary'))}</h4><p>${esc(tr(a.details))}</p><h4>${esc(t('lessonPoints'))}</h4><ul>${(a.points[lang]||a.points.en||[]).map(p=>`<li>${esc(p)}</li>`).join('')}</ul><h4>${esc(t('takeaway'))}</h4><p>${esc(tr(a.takeaway))}</p><p><strong>${esc(t('furtherLearning'))}:</strong> <a href="${esc(a.resourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(a.resourceTitle)}</a></p><audio controls preload="none" aria-label="${esc(t('listen'))}"></audio><div class="controls"><button>${t('listen')}</button><button>${t('stop')}</button></div><small class="status"></small>`;f.append(el);const audio=el.querySelector('audio'),status=el.querySelector('.status');audio.src=`audio/${a.id}-${lang}.mp3`;audio.onerror=()=>{audio.hidden=true;status.textContent=t('fallback')};audio.onplay=()=>{radioCancel();document.querySelectorAll('audio').forEach(x=>{if(x!==audio)x.pause()})};el.querySelectorAll('button')[0].onclick=()=>{stop();if(audio.error)speak(tr(a.title)+'. '+tr(a.details)+'. '+(a.points[lang]||a.points.en||[]).join('. ')+'. '+tr(a.takeaway));else audio.play().catch(()=>speak(tr(a.title)+'. '+tr(a.body)))};el.querySelectorAll('button')[1].onclick=stop});
}
function budgetBalance(n,e,s){if(![n,e,s].every(Number.isFinite)||n<100||e<0||s<0||!Number.isFinite(e+s))return null;return {remaining:Math.max(0,n-e-s),shortfall:Math.max(0,e+s-n)}}
let moneyMode='all';
try{const savedMoneyMode=localStorage.getItem('healthymoney-money-mode');if(['all','owned','debt'].includes(savedMoneyMode))moneyMode=savedMoneyMode}catch{}
function setMoneyMode(mode,persist=true){
  if(!['all','owned','debt'].includes(mode))return;
  moneyMode=mode;
  if(persist)try{localStorage.setItem('healthymoney-money-mode',mode)}catch{}
  const ownedSec=$('#money-owned'),debtSec=$('#money-debt');
  if(ownedSec)ownedSec.hidden=mode==='debt';
  if(debtSec)debtSec.hidden=mode==='owned';
  document.querySelectorAll('[data-money-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.moneyMode===moneyMode)));
  renderRightRail();
}
function calculateLoanOption(principal,months,annualRatePct,feePct,kind='emi'){
  if(![principal,months,annualRatePct,feePct].every(Number.isFinite)||principal<1000||principal>100000000||months<1||months>360||annualRatePct<0||annualRatePct>60||feePct<0||feePct>25)return null;
  const n=Math.round(months);
  if(n<1)return null;
  const r=annualRatePct/100/12;
  let monthly=0,interest=0;
  if(kind==='overdraft'){
    interest=principal*r*((n+1)/2);
    monthly=(principal+interest)/n;
  }else if(r===0){
    monthly=principal/n;
    interest=0;
  }else{
    const pow=Math.pow(1+r,n);
    monthly=(principal*r*pow)/(pow-1);
    interest=Math.max(0,monthly*n-principal);
  }
  const fee=principal*(feePct/100);
  const total=principal+interest+fee;
  if(![monthly,interest,fee,total].every(Number.isFinite))return null;
  return {monthly,interest,fee,total};
}
let debtAmount='200000';
const debtOptions=[
  {id:'local',labelKey:'debtOptionLocal',noteKey:'debtLocalNote',kind:'emi',enabled:true,rate:'14',tenure:'24',fee:'1.5'},
  {id:'overdraft',labelKey:'debtOptionOverdraft',noteKey:'debtOverdraftNote',kind:'overdraft',enabled:true,rate:'11',tenure:'12',fee:'0.5'},
  {id:'hometopup',labelKey:'debtOptionHomeTopup',noteKey:'debtHomeTopupNote',kind:'emi',enabled:true,rate:'9.25',tenure:'60',fee:'0.5'},
  {id:'apploan',labelKey:'debtOptionAppLoan',noteKey:'debtAppLoanNote',kind:'emi',enabled:true,rate:'26',tenure:'12',fee:'3.5'}
];
function renderDebtComparison(){
  const host=$('#debtResults');
  if(!host)return;
  const amt=Number(debtAmount);
  if(!Number.isFinite(amt)||amt<1000||amt>100000000){
    host.innerHTML=`<p class="notice">${esc(t('debtInvalid'))}</p>`;
    return;
  }
  const selected=debtOptions.filter(o=>o.enabled);
  if(!selected.length){
    host.innerHTML=`<p class="notice">${esc(t('debtNoneSelected'))}</p>`;
    return;
  }
  const evaluated=selected.map(o=>{
    const calc=calculateLoanOption(amt,Number(o.tenure),Number(o.rate),Number(o.fee),o.kind);
    return calc?{...o,...calc}:null;
  });
  if(evaluated.some(row=>!row)){
    host.innerHTML='<p class="notice">'+esc(t('debtInvalid'))+'</p>';
    return;
  }
  evaluated.sort((a,b)=>a.total-b.total);
  if(!evaluated.length){
    host.innerHTML=`<p class="notice">${esc(t('debtInvalid'))}</p>`;
    return;
  }
  const best=evaluated[0];
  host.innerHTML=`<div class="budget-summary debt-verdict"><h4>${esc(t('debtDecisionTitle'))}</h4><p><strong>${esc(t('debtLowestCost'))}:</strong> ${esc(t(best.labelKey))} — ${esc(money(best.total))} (${esc(money(best.monthly))}/mo)</p><p>${esc(t('debtDecisionTip'))}</p></div><div class="debt-table-wrap"><table class="debt-table"><thead><tr><th>${esc(t('debtColOption'))}</th><th>${esc(t('debtColMonthly'))}</th><th>${esc(t('debtColInterest'))}</th><th>${esc(t('debtColFees'))}</th><th>${esc(t('debtColTotal'))}</th><th>${esc(t('debtExtraVsLowest'))}</th></tr></thead><tbody>${evaluated.map(row=>`<tr><td><strong>${esc(t(row.labelKey))}</strong><br><small class="muted">${esc(t(row.noteKey))}</small></td><td class="num" data-label="${esc(t('debtColMonthly'))}">${esc(money(row.monthly))}</td><td class="num" data-label="${esc(t('debtColInterest'))}">${esc(money(row.interest))}</td><td class="num" data-label="${esc(t('debtColFees'))}">${esc(money(row.fee))}</td><td class="num" data-label="${esc(t('debtColTotal'))}"><strong>${esc(money(row.total))}</strong></td><td class="num" data-label="${esc(t('debtExtraVsLowest'))}">${esc(money(row.total-best.total))}</td></tr>`).join('')}</tbody></table></div>`;
}
function renderDebtAnalyzer(){
  const host=$('#money-debt');
  if(!host)return;
  host.innerHTML=`<h3>${esc(t('debtSectionTitle'))}</h3><p class="muted">${esc(t('debtSectionIntro'))}</p><div class="debt-top-fields"><label for="debtAmountInput">${esc(t('debtAmountLabel'))}<input id="debtAmountInput" type="number" min="1000" max="100000000" step="1000" value="${esc(debtAmount)}"></label></div><p class="debt-options-prompt"><strong>${esc(t('debtOptionsPrompt'))}</strong></p><div class="debt-options-grid">${debtOptions.map((o,idx)=>`<article class="debt-option-card"><label class="hw-check-item"><input type="checkbox" data-debt-enable="${idx}" ${o.enabled?'checked':''}><span><strong>${esc(t(o.labelKey))}</strong></span></label><p class="muted">${esc(t(o.noteKey))}</p><div class="debt-rate-fields"><label>${esc(t('debtRateLabel'))}<input type="number" min="0" max="60" step="0.25" data-debt-rate="${idx}" value="${esc(o.rate)}"></label><label>${esc(t('debtTenureLabel'))}<input type="number" min="1" max="360" step="1" data-debt-tenure="${idx}" value="${esc(o.tenure)}"></label><label>${esc(t('debtFeeLabel'))}<input type="number" min="0" max="25" step="0.1" data-debt-fee="${idx}" value="${esc(o.fee)}"></label></div></article>`).join('')}</div><div id="debtResults" role="region" aria-live="polite"></div><p class="notice">${esc(t('debtDisclaimer'))}</p>`;
  $('#debtAmountInput').oninput=e=>{debtAmount=e.target.value;renderDebtComparison()};
  host.querySelectorAll('[data-debt-tenure]').forEach(inp=>inp.oninput=()=>{debtOptions[+inp.dataset.debtTenure].tenure=inp.value;renderDebtComparison()});
  host.querySelectorAll('[data-debt-enable]').forEach(cb=>cb.onchange=()=>{debtOptions[+cb.dataset.debtEnable].enabled=cb.checked;renderDebtComparison()});
  host.querySelectorAll('[data-debt-rate]').forEach(inp=>inp.oninput=()=>{debtOptions[+inp.dataset.debtRate].rate=inp.value;renderDebtComparison()});
  host.querySelectorAll('[data-debt-fee]').forEach(inp=>inp.oninput=()=>{debtOptions[+inp.dataset.debtFee].fee=inp.value;renderDebtComparison()});
  renderDebtComparison();
}
function analyze(){const r=$('#result'),n=Number(amount);if(!Number.isFinite(n)||n<100){r.textContent=t('invalid');return}const balance=budgetBalance(n,Number(essential),Number(reserve));if(!balance){r.textContent=t('budgetInvalid');return}const items=data.assets;const context=t('contexts')[category];const budgetText=t('surplus')+': '+money(balance.remaining)+'. '+t('shortfall')+': '+money(balance.shortfall)+'. '+t(balance.remaining?'budgetSome':'budgetNone')+'. '+t('budgetNote');r.innerHTML=`<p><strong>${money(n)}</strong> · ${esc(context)}</p><div class="budget-summary"><strong>${t('surplus')}: ${money(balance.remaining)}</strong><p>${t('shortfall')}: ${money(balance.shortfall)}</p><p>${t(balance.remaining?'budgetSome':'budgetNone')}</p><small>${t('budgetNote')}</small></div><small>${esc(t('educationalAsOf'))} · ${esc(data.asOf)}</small><div class="grid">${items.map(a=>`<article><h3>${esc(tr(a.name))}</h3>${tr(a.factors).map((v,i)=>`<p><strong>${t('factors')[i]}</strong><br>${esc(v)}</p>`).join('')}</article>`).join('')}</div><button id="listenAnalysis">${t('listenAnalysis')}</button> <button id="stopAnalysis">${t('stop')}</button>`;$('#listenAnalysis').onclick=()=>speak(context+'. '+budgetText+'. '+items.map(a=>tr(a.name)+'. '+tr(a.factors).map((v,i)=>t('factors')[i]+'. '+v).join('. ')).join('. ')+'. '+t('disclaimer'));$('#stopAnalysis').onclick=stop}
function normalizeText(s){return String(s??'').normalize('NFKC').toLowerCase().trim().replace(/[\s\u200c\u200d]+/g,' ')}
function normalizePin(s){return String(s).replace(/[०-९೦-೯]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0xCE6?0xCE6:0x966))).replace(/[^0-9]/g,'').slice(0,6)}
function matchesEvent(e,area,pin){return Boolean(area&&pin&&normalizeText(e.area)===normalizeText(area)&&String(e.pin)===normalizePin(pin))}
function events(){if(!showCircles||!selectedArea){$('#events').innerHTML='';return}const list=data.events.filter(e=>matchesEvent(e,selectedArea,pin));$('#events').innerHTML=list.length?`<p>${list.length} ${esc(t('matchCount'))}</p>`+list.map(e=>`<article><h3>${esc(tr(e.title))}</h3><p>${esc(e.city)} · ${esc(e.area)} · ${esc(e.pin)} · ${esc(tr(e.details))}</p>${e.rsvp&&/^https:\/\//.test(e.rsvp)?`<a href="${esc(e.rsvp)}" rel="noopener noreferrer">${t('rsvp')}</a>`:`<small>${t('pending')}</small>`}</article>`).join(''):selectedArea?t('noEvents'):''}
function parsePostal(raw){const r=Array.isArray(raw)?raw[0]:null;if(!r)throw Error('Malformed response');if(r.Status==='Error')return null;if(r.Status!=='Success'||!Array.isArray(r.PostOffice)||!r.PostOffice.length)throw Error('Malformed response');return {districts:[...new Set(r.PostOffice.map(x=>x.District).filter(Boolean))],states:[...new Set(r.PostOffice.map(x=>x.State).filter(Boolean))],offices:[...new Set(r.PostOffice.map(x=>x.Name).filter(Boolean))]}}
function showPostal(){const el=$('#postalResult'),select=$('#areaSelect'),next=$('#continueAreas');if(!el)return;if(next){next.hidden=!(selectedArea&&postalState==='found')} el.hidden=!postalState;el.textContent=postalState==='found'&&postal?`${t('postalFound')}: ${postal.offices.join(', ')} · ${postal.districts.join(', ')} · ${postal.states.join(', ')}. ${postalLocal?t('localPostal')+'. ':''}${t('areaPrompt')}`:postalState?t(postalState):'';if(select){select.hidden=!(postalState==='found'&&postal?.offices?.length);select.innerHTML=`<option value="">${esc(t('chooseArea'))}</option>`+(postal?.offices||[]).map(a=>`<option value="${esc(a)}" ${a===selectedArea?'selected':''}>${esc(a)}</option>`).join('')}}
async function lookupPin(){const id=++lookupId,p=pin;postal=null;postalLocal=false;selectedArea='';showCircles=false;if(!/^[1-9][0-9]{5}$/.test(p)){postalState='postalInvalid';showPostal();return}postalState='postalLoading';showPostal();try{let result;if(postalCache.has(p))result=postalCache.get(p);else{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);try{const response=await fetch('https://api.postalpincode.in/pincode/'+encodeURIComponent(p),{signal:controller.signal,credentials:'omit'});if(!response.ok)throw Error('HTTP');result=parsePostal(await response.json());postalCache.set(p,result)}finally{clearTimeout(timer)}}if(id!==lookupId||pin!==p)return;postal=result;postalState=result?'found':'postalMissing';if(result){city='';}showPostal();events()}catch(e){if(id!==lookupId)return;const local=data.postalReference?.[p];if(local){postal=local;postalLocal=true;postalState='found'}else postalState='postalError';showPostal()}}
fetch('data/content.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{data=d;if(!data.ui[lang])lang='en';applyReaderPrefs();render();window.addEventListener('hashchange',()=>showPage(window.location.hash,true));window.addEventListener('scroll',updateReadingProgress,{passive:true});window.addEventListener('resize',updateReadingProgress);const measure=setupNavigation();measure();updateReadingProgress();document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;save(lang);render();measure()})}).catch(()=>app.textContent='Unable to load content. Serve this folder using a local HTTP server or static hosting.');
