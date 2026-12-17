'use strict';
const $=s=>document.querySelector(s), app=$('#app');
let data,lang='en',category=0,amount='100',city='',pin='',essential='0',reserve='0';
let postal=null, postalState='', lookupId=0, postalLocal=false, selectedArea='', showCircles=false; const postalCache=new Map();
const CUSTOM_ARTICLES_KEY='healthymoney-custom-articles';
const CUSTOM_EVENTS_REPLACED_KEY='healthymoney-events-sample-replaced';
const save=v=>{try{localStorage.setItem('healthymoney-lang',v)}catch{}};
try{lang=localStorage.getItem('healthymoney-lang')|| (navigator.languages.some(x=>x.startsWith('kn'))?'kn':navigator.language.startsWith('hi')?'hi':'en')}catch{}
function updateReadingProgress(){try{const doc=document.documentElement;if(!doc||typeof window==='undefined')return;const max=Math.max(0,doc.scrollHeight-window.innerHeight);const ratio=max>0?Math.min(1,Math.max(0,window.scrollY/max)):0;doc.style.setProperty('--read-progress',ratio.toFixed(4))}catch{}}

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
function editorialDateLabel(date){
  const d=new Date(String(date||'')+'T00:00:00');
  return Number.isNaN(d.getTime())?String(date||'Date unavailable'):new Intl.DateTimeFormat(lang==='hi'?'hi-IN':lang==='kn'?'kn-IN':'en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d);
}
function groupByEditorialDate(items){
  const groups=new Map();
  (items||[]).forEach(item=>{const date=String(item.date||'Date unavailable');if(!groups.has(date))groups.set(date,[]);groups.get(date).push(item)});
  return [...groups.entries()].sort((a,b)=>b[0].localeCompare(a[0]));
}
function editorialAnchor(prefix,id){return prefix+'-'+String(id||'article').replace(/[^a-zA-Z0-9_-]/g,'-')}
function renderInlineMarkdown(value){
  let out=esc(value);
  out=out.replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  out=out.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\*(.+?)\*/g,'<em>$1</em>');
  return out;
}
function renderEditorialMarkdown(value){
  const lines=String(value||'').replace(/\r/g,'').split('\n'),blocks=[];
  let paragraph=[],list=[],listType='';
  const flushParagraph=()=>{if(paragraph.length){blocks.push('<p>'+paragraph.map(renderInlineMarkdown).join(' ')+'</p>');paragraph=[]}};
  const flushList=()=>{if(list.length){const tag=listType==='ol'?'ol':'ul';blocks.push('<'+tag+'>'+list.map(x=>'<li>'+renderInlineMarkdown(x)+'</li>').join('')+'</'+tag+'>');list=[];listType=''}};
  for(const line of lines){
    const heading=line.match(/^(#{1,3})\s+(.+)$/);
    const bullet=line.match(/^\s*[-*]\s+(.+)$/);
    const numbered=line.match(/^\s*\d+[.)]\s+(.+)$/);
    if(!line.trim()){flushParagraph();flushList();continue}
    if(heading){flushParagraph();flushList();const level=Math.min(4,Number(heading[1].length)+1);blocks.push('<h'+level+'>'+renderInlineMarkdown(heading[2])+'</h'+level+'>');continue}
    if(bullet||numbered){flushParagraph();const type=numbered?'ol':'ul';if(listType&&listType!==type)flushList();listType=type;list.push((bullet||numbered)[1]);continue}
    flushList();paragraph.push(line.trim());
  }
  flushParagraph();flushList();return blocks.join('');
}
function renderBriefing(){
  const stories=reviewedStories(newsTopic);
  const today=new Intl.DateTimeFormat(lang==='hi'?'hi-IN':lang==='kn'?'kn-IN':'en-IN',{day:'numeric',month:'long',year:'numeric'}).format(new Date());
  const grouped=groupByEditorialDate(stories);
  $('#briefing').innerHTML='<h3 class="section-kicker">'+esc(t('reviewed'))+'</h3><p class="daily-edition-today">Today · '+esc(today)+'</p>'+(grouped.length?grouped.map(([date,items])=>'<section class="daily-edition"><h3 class="daily-date-heading">Updates for '+esc(editorialDateLabel(date))+'</h3>'+items.map(story=>'<article class="daily-article" id="'+esc(editorialAnchor('news-story',story.id))+'"><small>'+esc(t('sourceDate'))+': '+esc(date)+' · '+esc(story.source)+(Date.now()-new Date(date+'T00:00:00').getTime()>7*86400000?' · '+esc(t('archive')):'')+'</small><h4>'+esc(tr(story.title))+'</h4>'+editorialHTML(story)+'<a href="'+esc(story.url)+'" rel="noopener noreferrer">'+esc(t('readSource'))+' →</a></article>').join('')+'</section>').join(''):'<p>'+esc(t('noStories'))+'</p>');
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
  money:[['money-owned','subnavMoneyOwned'],['money-debt','subnavMoneyDebt'],['scenario','subnavMoneyScenario'],['money-watchlist','subnavMoneyWatch'],['money-resources','subnavMoneyResources'],['money-stock-performance','subnavMoneyPerformance']],
  health:[['health-bmi','subnavHealthBmi'],['healthWealthBridge','subnavHealthBridge'],['healthChecklist','subnavHealthReady'],['health-checks','subnavHealthChecks'],['health-news','subnavHealthNews']],
  'dil-se':[['dilse-circles','subnavDilsePin'],['dilse-shorts','subnavDilseShorts'],['dilse-live','subnavDilseLive'],['dilse-support','subnavDilseSupport']],
  blogs:[['blogs-published','subnavBlogsList'],['blogs-directory','subnavBlogsResources']]
};
function jumpToSection(targetId,pageId){
  const activePage=pageId||pageFromHash(window.location.hash);
  if(activePage==='news'){
    if(targetId==='newsRadioSection'&&newsMode==='read')setNewsMode('all');
    if(['newsReadSection','bookRecommendations','newsSourceWrap','briefing'].includes(targetId)&&newsMode==='radio')setNewsMode('all');
    if(targetId==='newsSourceWrap'){const det=document.getElementById('newsSourceWrap');if(det)det.open=true}
  }
  if(activePage==='money'){
    if(targetId==='money-debt'&&moneyMode==='owned')setMoneyMode('all');
    if(['money-owned','money-analyzer','scenario','money-watchlist','money-stock-performance','money-resources'].includes(targetId)&&moneyMode==='debt')setMoneyMode('all');
  }
  const el=document.getElementById(targetId);
  if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
}
function isPreviewSyncHost(){try{return typeof window!=='undefined'&&window.location&&window.location.hostname.endsWith('.run.app')}catch{return false}}
function pageFromHash(hash){const id=String(hash||'').replace(/^#/,'');if(id==='news-read'||id==='news-radio')return 'news';if(id==='sessions'||id==='support')return 'dil-se';return PAGE_IDS.includes(id)?id:'home'}
function showPage(hash,move=false){const rawId=String(hash||'').replace(/^#/,''),previewSync=isPreviewSyncHost()&&rawId==='local-sync',id=previewSync?'local-sync':pageFromHash(hash);if(move)stop();if(rawId==='news-read')setNewsMode('read');else if(rawId==='news-radio')setNewsMode('radio');app.querySelectorAll('.editorial-content > section').forEach(s=>{s.hidden=s.id!==id});document.querySelectorAll('#sectionLinks a, #siteFooter a[href^="#"]').forEach(a=>{if(a.getAttribute('href')==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});renderRightRail();const menuNav=$('#sectionLinks');if(menuNav)menuNav.querySelectorAll('[data-menu-page]').forEach(button=>{const active=button.dataset.menuPage===id;if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current')});if(previewSync)renderLocalSync();if(move){window.scrollTo(0,0);const heading=document.querySelector('#'+id+' h1, #'+id+' h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}}updateReadingProgress()}
let selectedMenuPage=null;
function syncSubmenuState(){
  const nav=$('#sectionLinks');
  if(!nav)return;
  nav.querySelectorAll('[data-menu-page]').forEach(other=>{
    const active=other.dataset.menuPage===selectedMenuPage;
    other.setAttribute('aria-expanded',String(active));
    const panel=document.getElementById(other.getAttribute('aria-controls'));
    if(panel)panel.hidden=!active;
  });
}
function renderNavigation(){
  $('#menuToggle').querySelector('.menu-label').textContent=t('menu');
  $('#sectionLinks').setAttribute('aria-label',t('explore'));
  $('#languageLinks').setAttribute('aria-label',t('language'));
  const routes=[['home','home'],['news','navNews'],['money','shortAnalyzer'],['health','health'],['dil-se','community'],['blogs','blogs']];
  $('#sectionLinks').innerHTML=routes.map(([page,key])=>{
    const items=PAGE_SECTIONS[page]||[];
    if(!items.length)return '<a class="menu-direct-link" href="#'+page+'">'+esc(t(key))+'</a>';
    const expanded=selectedMenuPage===page;
    return '<div class="menu-page-group"><button type="button" class="menu-page-toggle" data-menu-page="'+page+'" aria-expanded="'+expanded+'" aria-controls="menu-submenu-'+page+'">'+esc(t(key))+'<svg class="menu-arrow" viewBox="0 0 10 6" width="8" height="5" aria-hidden="true"><path d="M0.5 0.5h9L5 5.5z" fill="currentColor"/></svg></button><div class="menu-page-submenu" id="menu-submenu-'+page+'" '+(expanded?'':'hidden')+'><a href="#'+page+'" data-menu-top="'+page+'">'+esc(t('jumpToTop'))+'</a>'+items.map(([target,label])=>'<a href="#'+page+'" data-subnav-target="'+target+'" data-page-id="'+page+'">'+esc(t(label))+'</a>').join('')+'</div></div>';
  }).join('');
  const nav=$('#sectionLinks');
  nav.querySelectorAll('[data-menu-page]').forEach(button=>button.onclick=()=>{
    const open=button.getAttribute('aria-expanded')!=='true';
    selectedMenuPage=open?button.dataset.menuPage:null;
    syncSubmenuState();
  });
  nav.querySelectorAll('[data-subnav-target]').forEach(link=>link.onclick=e=>{
    e.preventDefault();
    const page=link.dataset.pageId,target=link.dataset.subnavTarget;
    if(pageFromHash(location.hash)!==page){location.hash='#'+page;showPage('#'+page)}
    requestAnimationFrame(()=>jumpToSection(target,page));
  });
  nav.querySelectorAll('[data-menu-top]').forEach(link=>link.onclick=e=>{
    e.preventDefault();
    const page=link.dataset.menuTop;
    if(pageFromHash(location.hash)!==page){location.hash='#'+page;showPage('#'+page)}
    requestAnimationFrame(()=>{const top=document.getElementById(page);if(top)top.scrollIntoView({behavior:'smooth',block:'start'})});
  });
}
function setupNavigation(){
  const header=$('#siteHeader'),toggle=$('#menuToggle'),panel=$('#headerMenu');
  function measure(){
    const probe=panel.cloneNode(true);probe.removeAttribute('id');probe.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));probe.querySelectorAll('.menu-page-submenu').forEach(s=>{s.hidden=true});probe.querySelectorAll('[data-menu-page]').forEach(b=>b.setAttribute('aria-expanded','false'));probe.classList.add('menu-probe');probe.inert=true;probe.setAttribute('aria-hidden','true');header.append(probe);
    const natural=$('#brand').getBoundingClientRect().width+probe.getBoundingClientRect().width+24;probe.remove();
    const style=getComputedStyle(header),available=header.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    const compact=available<natural,previous=header.classList.contains('is-compact');
    header.classList.toggle('is-compact',compact);
    if(compact&&!previous){if(panel.contains(document.activeElement))toggle.focus();toggle.setAttribute('aria-expanded','false')}
    if(!compact&&previous){if(document.activeElement===toggle)panel.querySelector('a,button')?.focus();toggle.setAttribute('aria-expanded','false')}
  }
  function close(focus=false){
    toggle.setAttribute('aria-expanded','false');
    if(selectedMenuPage){selectedMenuPage=null;syncSubmenuState()}
    if(focus&&header.classList.contains('is-compact'))toggle.focus();
  }
  toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(toggle.getAttribute('aria-expanded')!=='true'));
  panel.addEventListener('click',e=>{if(header.classList.contains('is-compact')&&e.target.closest('a')&&!e.target.closest('[data-subnav-target],[data-menu-top]'))close(true)});
  header.addEventListener('keydown',e=>{if(e.key==='Escape'&&(toggle.getAttribute('aria-expanded')==='true'||selectedMenuPage))close(true)});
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

function renderBlogs(){
  const items=[...getActiveArticles()].sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  $('#blogList').innerHTML=groupByEditorialDate(items).map(([date,dayItems])=>'<section class="daily-edition"><h3 class="daily-date-heading">Articles for '+esc(editorialDateLabel(date))+'</h3>'+dayItems.map(a=>'<article class="blog-resource daily-article" id="'+esc(editorialAnchor('blog-article',a.id))+'"><small>'+esc(date)+' · '+esc(a.isSample?t('starterSampleTag'):t('communityPostTag'))+'</small><h3>'+esc(tr(a.title))+'</h3><div class="editorial-article-body">'+renderEditorialMarkdown(tr(a.details)||tr(a.body))+'</div><p><strong>'+esc(t('takeaway'))+':</strong> '+esc(tr(a.takeaway))+'</p><a href="'+esc(a.resourceUrl)+'" target="_blank" rel="noopener noreferrer">'+esc(t('furtherLearning'))+' →</a></article>').join('')+'</section>').join('');
  const dirHost=$('#blogsDirectoryList');
  if(dirHost){
    const refs=[...(data.blogs||[])].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
    dirHost.innerHTML=refs.map(b=>`<article class="blog-resource"><small>${esc(t('resourceDate'))}: ${esc(b.date)}</small><h4>${esc(b.name)}</h4><p>${esc(tr(b.description))}</p><p><strong>${esc(t('whyFollow'))}:</strong> ${esc(tr(b.whyFollow))}</p><a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">${esc(t('visitResource'))} →</a></article>`).join('');
  }
}
const watchlist=[];try{watchlist.push(...JSON.parse(localStorage.getItem('healthymoney-watchlist')||'[]'))}catch{}
let stockPerformanceRecords=[];
let automaticStockQuotes={};
let marketDataApiUrl='';
let stockWatchlistView='all',stockWatchlistDate='';
try{
  stockWatchlistView=localStorage.getItem('healthymoney-stock-watchlist-view')==='date'?'date':'all';
  stockWatchlistDate=localStorage.getItem('healthymoney-stock-watchlist-date')||'';
}catch{}
const stockMoney=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(value);
function stockDate(value){if(!value)return null;const d=new Date(String(value)+'T00:00:00');return Number.isNaN(d.getTime())?null:d;}
function stockDateLabel(value){const d=stockDate(value);return d?new Intl.DateTimeFormat(lang==='hi'?'hi-IN':lang==='kn'?'kn-IN':'en-IN',{day:'numeric',month:'short',year:'numeric'}).format(d):'Not recorded';}
function marketSymbolParts(input,defaultExchange='NSE'){
  let value=String(input||'').trim().toUpperCase(),venue=String(defaultExchange||'NSE').trim().toUpperCase();
  if(value.includes(':')){const parts=value.split(':');if(parts.length!==2||!['NSE','BSE'].includes(parts[0]))return null;venue=parts[0];value=parts[1];}
  if(value.endsWith('.NS')){venue='NSE';value=value.slice(0,-3);}else if(value.endsWith('.BO')){venue='BSE';value=value.slice(0,-3);}
  if(!['NSE','BSE'].includes(venue)||! /^[A-Z0-9&_-]{1,20}$/.test(value))return null;
  return {symbol:value,exchange:venue};
}
function exchangeQuoteUrl(input,defaultExchange='NSE'){
  const parts=marketSymbolParts(input,defaultExchange);if(!parts)return '';
  return parts.exchange==='NSE'?'https://www.nseindia.com/get-quotes/equity?symbol='+encodeURIComponent(parts.symbol):'https://www.bseindia.com/';
}
function yahooQuoteUrl(input,defaultExchange='NSE'){
  const parts=marketSymbolParts(input,defaultExchange);
  return parts?'https://finance.yahoo.com/quote/'+encodeURIComponent(parts.symbol+(parts.exchange==='BSE'?'.BO':'.NS'))+'/':'';
}
function stockLocalDate(){
  const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function calculateStockPerformance(suggested,current,suggestedDate,currentDate){
  const base=Number(suggested),now=Number(current);
  if(!Number.isFinite(base)||base<=0||!Number.isFinite(now)||now<=0)return null;
  const baseDate=stockDate(suggestedDate),nowDate=stockDate(currentDate);
  if(!baseDate||!nowDate||nowDate<baseDate)return null;
  const delta=now-base;
  return {delta,pct:delta/base*100,days:Math.floor((nowDate-baseDate)/86400000),direction:delta>0?'positive':delta<0?'negative':'flat'};
}
function readManualStockPrices(){
  try{const value=JSON.parse(localStorage.getItem('healthymoney-manual-stock-prices')||'{}');return value&&typeof value==='object'?value:{};}catch{return {};}
}
function writeManualStockPrice(symbol,price,date){
  const values=readManualStockPrices();values[symbol]={price:Number(price),date:String(date)};
  try{localStorage.setItem('healthymoney-manual-stock-prices',JSON.stringify(values));return true;}catch{return false;}
}
function renderStockPerformance(){
  const host=$('#stockPerformanceList');if(!host)return;
  const records=stockPerformanceRecords.filter(r=>r&&r.name&&r.researchDate);
  const dates=[...new Set(records.map(r=>r.researchDate))].sort((a,b)=>b.localeCompare(a));
  if(!dates.includes(stockWatchlistDate))stockWatchlistDate=dates[0]||'';
  const viewSelect=$('#stockWatchlistView'),dateWrap=$('#stockWatchlistDateWrap'),dateSelect=$('#stockWatchlistDate');
  if(viewSelect){
    viewSelect.value=stockWatchlistView;
    if(!viewSelect._stockWatchlistBound){
      viewSelect.addEventListener('change',()=>{
        stockWatchlistView=viewSelect.value==='date'?'date':'all';
        try{localStorage.setItem('healthymoney-stock-watchlist-view',stockWatchlistView)}catch{}
        renderStockPerformance();
      });
      viewSelect._stockWatchlistBound=true;
    }
  }
  if(dateWrap)dateWrap.hidden=stockWatchlistView!=='date';
  if(dateSelect){
    dateSelect.innerHTML=dates.map(d=>'<option value="'+esc(d)+'">'+esc(stockDateLabel(d))+'</option>').join('');
    dateSelect.value=stockWatchlistDate;
    if(!dateSelect._stockWatchlistBound){
      dateSelect.addEventListener('change',()=>{
        stockWatchlistDate=dateSelect.value;
        try{localStorage.setItem('healthymoney-stock-watchlist-date',stockWatchlistDate)}catch{}
        renderStockPerformance();
      });
      dateSelect._stockWatchlistBound=true;
    }
  }
  const visibleRecords=stockWatchlistView==='date'?records.filter(r=>r.researchDate===stockWatchlistDate):records;
  const manualPrices=readManualStockPrices();
  let positive=0,negative=0,updated=0;
  records.forEach(r=>{
    const symbol=String(r.symbol||'').toUpperCase(),saved=manualPrices[symbol]||{},automatic=automaticStockQuotes[symbol]||{};
    const autoValid=Number.isFinite(Number(automatic.price))&&Number(automatic.price)>0&&Boolean(stockDate(automatic.date));
    const currentPrice=autoValid?Number(automatic.price):Number(saved.price),currentDate=autoValid?automatic.date:saved.date;
    const hasCurrent=Number.isFinite(currentPrice)&&currentPrice>0&&Boolean(stockDate(currentDate));
    if(hasCurrent)updated++;
    const baseDate=r.suggestedPriceDate||r.referenceDate||r.researchDate;
    const comparison=hasCurrent&&Number(r.suggestedPrice)>0?calculateStockPerformance(r.suggestedPrice,currentPrice,baseDate,currentDate):null;
    if(comparison){if(comparison.delta>0)positive++;else if(comparison.delta<0)negative++;}
  });
  host.innerHTML=visibleRecords.map(r=>{
    const symbol=String(r.symbol||'').toUpperCase();
    const suggested=Number(r.suggestedPrice),hasSuggested=Number.isFinite(suggested)&&suggested>0;
    const suggestedDate=r.suggestedPriceDate||r.referenceDate||r.researchDate;
    const saved=manualPrices[symbol]||{},automatic=automaticStockQuotes[symbol]||{};
    const autoValid=Number.isFinite(Number(automatic.price))&&Number(automatic.price)>0&&Boolean(stockDate(automatic.date));
    const current=autoValid?Number(automatic.price):Number(saved.price),currentDate=autoValid?automatic.date:saved.date;
    const hasCurrent=Number.isFinite(current)&&current>0&&Boolean(stockDate(currentDate));
    const comparison=hasSuggested&&hasCurrent?calculateStockPerformance(suggested,current,suggestedDate,currentDate):null;
    const tone=comparison?comparison.direction:'pending';
    const badgeText=comparison?((comparison.pct>0?'+':'')+comparison.pct.toFixed(2)+'%'):'Awaiting price';
    const changeText=comparison?((comparison.delta>0?'+':'')+stockMoney(comparison.delta)+' ('+(comparison.pct>0?'+':'')+comparison.pct.toFixed(2)+'%)'):'Enter a current price to compare';
    const quoteUrl=exchangeQuoteUrl(symbol,r.exchange);
    const articleUrl=typeof r.researchUrl==='string'&&/^https:\/\//.test(r.researchUrl)?r.researchUrl:'';
    const referenceSourceUrl=typeof r.referenceSourceUrl==='string'&&/^https:\/\//.test(r.referenceSourceUrl)?r.referenceSourceUrl:'';
    const safeId=symbol.replace(/[^A-Z0-9_-]/g,'');
    return '<article class="stock-performance-card stock-performance-compact" data-stock-symbol="'+esc(symbol)+'" data-research-date="'+esc(r.researchDate)+'"><div class="stock-performance-head"><div><h4>'+esc(r.name)+'</h4><small>'+esc(symbol)+' · '+esc(r.exchange||'NSE')+'</small></div><strong class="stock-performance-return '+tone+'">'+esc(badgeText)+'</strong></div><div class="stock-performance-compact-grid"><div class="stock-performance-reference"><span>Published reference value</span><strong>'+(hasSuggested?esc(stockMoney(suggested)):'Not stated')+'</strong><small>'+esc(stockDateLabel(suggestedDate))+'</small></div><div class="stock-performance-change"><span>Change from published reference</span><strong>'+esc(changeText)+'</strong></div><label class="stock-current-field" for="stock-current-'+safeId+'">Current price (₹)<input id="stock-current-'+safeId+'" data-current-price="'+esc(symbol)+'" type="number" inputmode="decimal" min="0.01" step="0.01" required placeholder="Enter NSE price" value="'+(hasCurrent?esc(String(current)):'')+'" '+(autoValid?'readonly aria-label="Automatically updated EOD price"':'')+'></label><label class="stock-date-field" for="stock-date-'+safeId+'">Price date<input id="stock-date-'+safeId+'" data-current-date="'+esc(symbol)+'" type="date" value="'+(hasCurrent?esc(currentDate):stockLocalDate())+'" '+(autoValid?'readonly':'')+'></label></div><div class="stock-performance-actions"><button type="button" class="stock-save-price" data-save-stock="'+esc(symbol)+'">Submit price</button>'+(hasCurrent?'<button type="button" class="stock-clear-price" data-clear-stock="'+esc(symbol)+'">Clear price</button>':'')+(quoteUrl?'<button type="button" class="stock-quote-link stock-nse-open" data-open-nse="'+esc(symbol)+'">View NSE price</button>':'')+(articleUrl?'<a href="'+esc(articleUrl)+'" target="_blank" rel="noopener noreferrer">Research ↗</a>':'')+(referenceSourceUrl?'<a href="'+esc(referenceSourceUrl)+'" target="_blank" rel="noopener noreferrer">Reference source ↗</a>':'')+'</div><p class="stock-performance-note">Change is calculated against the dated published reference value. '+esc(r.referenceNote||'')+' Enter the latest displayed exchange price and its date; it is stored only in this browser and is not independently verified by HealthyMoney.</p></article>';
  }).join('');
  if(!visibleRecords.length)host.innerHTML='<p class="notice">No published stocks are available for this date.</p>';
  host.insertAdjacentHTML('beforeend','<dialog id="stockNseDialog" class="stock-nse-dialog" aria-labelledby="stockNseDialogTitle"><div class="stock-nse-dialog-head"><div><h3 id="stockNseDialogTitle">NSE stock quote</h3><p>Official exchange page. If NSE blocks the embedded view, use the new-tab option below.</p></div><form method="dialog"><button type="submit" class="stock-nse-close" aria-label="Close NSE quote">Close ✕</button></form></div><section class="stock-nse-embed-fallback" aria-live="polite"><span class="stock-nse-fallback-icon" aria-hidden="true">↗</span><h4>View the official NSE quote</h4><p>NSE restricts its quote pages from being displayed inside other websites, so the live exchange page cannot load inside this pop-up.</p><p>Your pop-up is working. Open the official NSE page in a new tab to view the live quote, then return here and close this window.</p></section><div class="stock-nse-dialog-actions"><a id="stockNseNewTab" class="stock-quote-link" href="https://www.nseindia.com/" target="_blank" rel="noopener noreferrer">Open on NSE in new tab ↗</a><form method="dialog"><button type="submit" class="stock-nse-close">Close</button></form></div></dialog>');
  if(!host._stockTrackerBound){
    host.addEventListener('click',event=>{
      const openQuote=event.target.closest('[data-open-nse]');
      if(openQuote){
        const symbol=openQuote.getAttribute('data-open-nse');
        const record=stockPerformanceRecords.find(r=>String(r.symbol||'').toUpperCase()===symbol);
        const quoteUrl=record?exchangeQuoteUrl(symbol,record.exchange):'';
        const dialog=host.querySelector('#stockNseDialog');
        const external=host.querySelector('#stockNseNewTab');
        if(!quoteUrl||!dialog||!external)return;
        host.querySelector('#stockNseDialogTitle').textContent=(record.name||symbol)+' · NSE quote';
        external.href=quoteUrl;
        // Keep the exchange view inside HealthyMoney. Never fall back to opening
        // the quote automatically in another tab; that is an explicit user choice.
        if(typeof dialog.showModal==='function')dialog.showModal();
        else dialog.setAttribute('open','');
        return;
      }
      const button=event.target.closest('[data-save-stock],[data-clear-stock]');if(!button)return;
      const symbol=button.getAttribute('data-save-stock')||button.getAttribute('data-clear-stock');
      if(button.hasAttribute('data-clear-stock')){
        const values=readManualStockPrices();delete values[symbol];
        try{localStorage.setItem('healthymoney-manual-stock-prices',JSON.stringify(values));renderStockPerformance();}catch{}
        return;
      }
      const priceInput=host.querySelector('[data-current-price="'+symbol+'"]');
      const dateInput=host.querySelector('[data-current-date="'+symbol+'"]');
      const price=Number(priceInput&&priceInput.value),date=dateInput&&dateInput.value;
      const record=stockPerformanceRecords.find(r=>String(r.symbol||'').toUpperCase()===symbol);
      if(!Number.isFinite(price)||price<=0){priceInput?.focus();priceInput?.setCustomValidity('Enter a valid current price.');priceInput?.reportValidity();return;}
      priceInput?.setCustomValidity('');
      if(!stockDate(date)){dateInput?.focus();dateInput?.setCustomValidity('Choose a valid price date.');dateInput?.reportValidity();return;}
      dateInput?.setCustomValidity('');
      const baselineDate=record&&(record.suggestedPriceDate||record.referenceDate||record.researchDate);
      if(record&&Number(record.suggestedPrice)>0&&stockDate(date)<stockDate(baselineDate)){dateInput?.focus();dateInput?.setCustomValidity('Price date cannot be earlier than the published reference date.');dateInput?.reportValidity();return;}
      if(writeManualStockPrice(symbol,price,date))renderStockPerformance();
    });
    host._stockTrackerBound=true;
  }
  $('#stockTrackedCount').textContent=records.length;
  $('#stockPositiveCount').textContent=positive;
  $('#stockNegativeCount').textContent=negative;
  $('#stockUpdatedCount').textContent=updated;
  const viewStatus=$('#stockWatchlistViewStatus');
  if(viewStatus)viewStatus.textContent=stockWatchlistView==='date'?'Showing '+visibleRecords.length+' stocks published on '+stockDateLabel(stockWatchlistDate)+'. Choose Full watchlist to see every published stock.':'Showing all '+records.length+' stocks across all publication dates.';
  const autoCount=Object.keys(automaticStockQuotes).length;
  $('#stockPriceStatus').textContent=autoCount?'Latest licensed EOD prices are applied automatically where available; manual entry remains the fallback. Prices are compared with the original dated published reference.':'Automatic EOD prices are not configured yet. Enter a current price and date as a fallback; values are saved only in this browser.';
}
async function loadStockPerformance(){
  try{
    const response=await fetch('data/stock-performance.json');if(!response.ok)throw Error('Could not load stock register');
    const data=await response.json();stockPerformanceRecords=Array.isArray(data.records)?data.records:[];
    renderStockPerformance();
    try{
      const configResponse=await fetch('data/market-data-config.json');
      if(configResponse.ok){const config=await configResponse.json();marketDataApiUrl=typeof config.apiBaseUrl==='string'?config.apiBaseUrl.trim():'';}
      if(marketDataApiUrl){
        const quoteResponse=await fetch(marketDataApiUrl.replace(/\/$/,'')+'/api/market-prices',{headers:{accept:'application/json'}});
        if(quoteResponse.ok){const snapshot=await quoteResponse.json();if(snapshot.enabled===true&&Array.isArray(snapshot.quotes)){automaticStockQuotes={};snapshot.quotes.forEach(q=>{const symbol=String(q.symbol||'').toUpperCase(),price=Number(q.price),date=String(q.asOf||snapshot.asOf||'');if(symbol&&Number.isFinite(price)&&price>0&&stockDate(date))automaticStockQuotes[symbol]={price,date,previousClose:q.previousClose??null};});renderStockPerformance();}}
      }
    }catch(error){console.warn('Automatic EOD prices unavailable; retaining manual fallback.',error);}
  }catch(error){const host=$('#stockPerformanceList');if(host)host.innerHTML='<p class="notice">Stock research records could not be loaded. Please try again later.</p>';}
}
function renderMoneyResources(){const items=[...(data.blogs||[])].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));$('#moneyResourcesList').innerHTML=items.map(b=>'<article class="blog-resource"><small>'+esc(t('resourceDate'))+': '+esc(b.date)+'</small><h4>'+esc(b.name)+' — '+esc(b.date)+'</h4><p>'+esc(tr(b.description))+'</p><p><strong>'+esc(t('whyFollow'))+':</strong> '+esc(tr(b.whyFollow))+'</p><a href="'+esc(b.url)+'" target="_blank" rel="noopener noreferrer">'+esc(t('visitResource'))+' →</a></article>').join('')}
function addTicker(){const el=$('#tickerInput'),symbol=String(el.value||'').trim().toUpperCase().replace(/[^A-Z0-9.:-]/g,'').slice(0,24);if(!/^(?:(?:NSE|BSE):)?[A-Z0-9]+(?:\.(?:NS|BO))?$/.test(symbol))return;if(!watchlist.some(x=>x.symbol===symbol))watchlist.push({symbol,move:'',technical:'',fundamental:'',news:'',salesGrowth:'',salesGrowth3Y:'',profitGrowth:'',profitGrowth3Y:'',marketCapCr:'',pe:'',roe5Y:'',source:'',sourceDate:''});el.value='';localStorage.setItem('healthymoney-watchlist',JSON.stringify(watchlist));renderWatchlist();}
function renderWatchlist(){
  const host=$('#watchlistItems');if(!host)return;
  host.innerHTML=watchlist.map((w,i)=>{
    const sym=String(w.symbol||'').toUpperCase();
    const quoteUrl=exchangeQuoteUrl(sym),yahooUrl=yahooQuoteUrl(sym);
    const liveLine='<div class="watch-live-row"><span>Quotes open on external provider pages; no prices are embedded here.</span>'+(quoteUrl?'<a href="'+quoteUrl+'" target="_blank" rel="noopener noreferrer">Official exchange ↗</a>':'')+(yahooUrl?'<a href="'+yahooUrl+'" target="_blank" rel="noopener noreferrer">Yahoo Finance ↗</a>':'')+'</div>';
    const checks=[['Sales growth > 3Y sales growth',w.salesGrowth,w.salesGrowth3Y,(a,b)=>a>b],['Profit growth > 3Y profit growth',w.profitGrowth,w.profitGrowth3Y,(a,b)=>a>b],['Market cap > ₹1,000 Cr',w.marketCapCr,1000,(a,b)=>a>b],['P/E < 50',w.pe,50,(a,b)=>a<b],['ROE 5Y growth > 15%',w.roe5Y,15,(a,b)=>a>b]];
    const statuses=checks.map(([label,value,threshold,compare])=>{const n=Number(value),base=Number(threshold);return {label,status:value!==''&&Number.isFinite(n)?(compare(n,base)?'PASS':'FAIL'):'PENDING'};});
    const passed=statuses.filter(x=>x.status==='PASS').length,sourceOk=/^https:\/\//i.test(String(w.source||''))&&/^\d{4}-\d{2}-\d{2}$/.test(String(w.sourceDate||''));
    const gate=passed===5&&sourceOk?'READY FOR REVIEW':statuses.some(x=>x.status==='FAIL')?'DO NOT PUBLISH — criteria failed':'PENDING — complete all checks and evidence';
    const metricField=(key,label,value)=>'<label>'+label+'<input type="'+(key==='source'?'url':key==='sourceDate'?'date':'number')+'" '+(key==='source'||key==='sourceDate'?'':'step="0.01"')+' data-watch="'+key+'" data-index="'+i+'" value="'+esc(value??'')+'"></label>';
    return '<article class="watch-item"><div class="watch-head"><h4>'+esc(w.symbol)+'</h4><button type="button" data-remove="'+i+'">'+esc(t('remove'))+'</button></div>'+liveLine+'<details class="stock-checkpoint"><summary>Level 1 · Fundamental growth & quality — '+passed+'/5 passed</summary><p class="stock-checkpoint-gate" data-checkpoint-status="'+i+'">'+gate+'</p><div class="stock-checkpoint-grid">'+metricField('salesGrowth','Sales growth (%)',w.salesGrowth)+metricField('salesGrowth3Y','Sales growth 3Y (%)',w.salesGrowth3Y)+metricField('profitGrowth','Profit growth (%)',w.profitGrowth)+metricField('profitGrowth3Y','Profit growth 3Y (%)',w.profitGrowth3Y)+metricField('marketCapCr','Market capitalisation (₹ Cr)',w.marketCapCr)+metricField('pe','P/E ratio',w.pe)+metricField('roe5Y','ROE 5Y growth (%)',w.roe5Y)+metricField('source','Fundamental data source URL',w.source)+metricField('sourceDate','Source date (YYYY-MM-DD)',w.sourceDate)+'</div><ul class="stock-checkpoint-results">'+statuses.map(x=>'<li><strong>'+esc(x.status)+'</strong> · '+esc(x.label)+'</li>').join('')+'</ul><small>All five criteria must pass and a dated source URL must be supplied. This is a screening checkpoint, not an investment recommendation.</small></details><label>'+esc(t('priceMove'))+'<input type="number" step="0.01" data-watch="move" data-index="'+i+'" value="'+esc(w.move)+'"></label><label>'+esc(t('technical'))+'<textarea data-watch="technical" data-index="'+i+'" placeholder="'+esc(t('technicalPrompt'))+'">'+esc(w.technical)+'</textarea></label><label>'+esc(t('fundamental'))+'<textarea data-watch="fundamental" data-index="'+i+'" placeholder="'+esc(t('fundamentalPrompt'))+'">'+esc(w.fundamental)+'</textarea></label><label>'+esc(t('newsView'))+'<textarea data-watch="news" data-index="'+i+'" placeholder="'+esc(t('newsPrompt'))+'">'+esc(w.news)+'</textarea></label><h5>'+esc(t('reason'))+'</h5><p>'+( [w.technical,w.fundamental,w.news].filter(Boolean).map(esc).join(' · ')||esc(t('noEvidence')) )+'</p></article>';
  }).join('');
  host.querySelectorAll('[data-watch]').forEach(el=>el.oninput=()=>{
    watchlist[+el.dataset.index][el.dataset.watch]=el.value;
    const w=watchlist[+el.dataset.index],card=host.querySelectorAll('.watch-item')[+el.dataset.index],p=card.querySelector('h5+p');
    p.textContent=(w.move?('Observed change: '+(Number(w.move)>0?'+':'')+w.move+'%. '):'')+([w.technical,w.fundamental,w.news].filter(Boolean).join(' · ')||t('noEvidence'));
    if(['salesGrowth','salesGrowth3Y','profitGrowth','profitGrowth3Y','marketCapCr','pe','roe5Y','source','sourceDate'].includes(el.dataset.watch)){
      localStorage.setItem('healthymoney-watchlist',JSON.stringify(watchlist));
      const checks=[['Sales growth > 3Y sales growth',w.salesGrowth,w.salesGrowth3Y,(a,b)=>a>b],['Profit growth > 3Y profit growth',w.profitGrowth,w.profitGrowth3Y,(a,b)=>a>b],['Market cap > ₹1,000 Cr',w.marketCapCr,1000,(a,b)=>a>b],['P/E < 50',w.pe,50,(a,b)=>a<b],['ROE 5Y growth > 15%',w.roe5Y,15,(a,b)=>a>b]];
      const statuses=checks.map(([label,value,threshold,compare])=>({label,status:value!==''&&Number.isFinite(Number(value))?(compare(Number(value),Number(threshold))?'PASS':'FAIL'):'PENDING'}));
      const sourceOk=/^https:\/\//i.test(String(w.source||''))&&/^\d{4}-\d{2}-\d{2}$/.test(String(w.sourceDate||''));
      const passed=statuses.filter(x=>x.status==='PASS').length;
      card.querySelector('summary').textContent='Level 1 · Fundamental growth & quality — '+passed+'/5 passed';
      card.querySelector('[data-checkpoint-status]').textContent=passed===5&&sourceOk?'READY FOR REVIEW':statuses.some(x=>x.status==='FAIL')?'DO NOT PUBLISH — criteria failed':'PENDING — complete all checks and evidence';
      card.querySelector('.stock-checkpoint-results').innerHTML=statuses.map(x=>'<li><strong>'+x.status+'</strong> · '+esc(x.label)+'</li>').join('');
    }
  });
  host.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{
    watchlist.splice(+b.dataset.remove,1);
    localStorage.setItem('healthymoney-watchlist',JSON.stringify(watchlist));
    renderWatchlist();
  });
}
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
function renderRightRail(){
  const active=pageFromHash(location.hash),section=document.getElementById(active),rail=$('#sectionRail');if(!rail)return;
  if(active==='news'||active==='blogs'){
    const items=active==='news'?reviewedStories('allTopics'):getActiveArticles();
    const prefix=active==='news'?'news-story':'blog-article';
    const groups=groupByEditorialDate(items);
    rail.innerHTML='<h2>'+esc(t('rightRail'))+'</h2><h3 class="rail-page-title">'+(active==='news'?'Daily news archive':'Article archive')+'</h3><nav class="date-archive-nav"><a class="rail-top-link" href="#'+active+'" data-rail-top="'+active+'">↑ Jump to top</a>'+(groups.length?groups.map(([date,dayItems],index)=>'<details class="date-archive-group" '+(index===0?'open':'')+'><summary>'+esc(editorialDateLabel(date))+' <span>'+dayItems.length+'</span></summary><div class="date-archive-articles">'+dayItems.map(item=>'<a href="#'+esc(active)+'" data-rail-target="'+esc(editorialAnchor(prefix,item.id))+'">'+esc(tr(item.title))+'</a>').join('')+'</div></details>').join(''):'<p class="muted">No dated articles yet.</p>')+'</nav>';
    rail.querySelectorAll('[data-rail-target]').forEach(a=>a.onclick=e=>{e.preventDefault();jumpToSection(a.dataset.railTarget,active)});rail.querySelectorAll('[data-rail-top]').forEach(a=>a.onclick=e=>{e.preventDefault();const top=document.getElementById(a.dataset.railTop);if(top)top.scrollIntoView({behavior:'smooth',block:'start'})});
    return;
  }
  const heads=section?[...section.querySelectorAll('h2,h3')].filter(h=>!h.closest('[hidden]')):[];
  heads.forEach((h,i)=>{if(!h.id)h.id='rail-'+active+'-'+i});
  rail.innerHTML='<h2>'+esc(t('rightRail'))+'</h2><h3 class="rail-page-title">'+esc(heads[0]?.textContent||active)+'</h3><nav><a class="rail-top-link" href="#'+active+'" data-rail-top="'+active+'">↑ Jump to top</a>'+heads.slice(1).map(h=>'<a href="#'+esc(h.id)+'" data-rail-target="'+esc(h.id)+'">'+esc(h.textContent)+'</a>').join('')+'</nav>';
  rail.querySelectorAll('[data-rail-target]').forEach(a=>a.onclick=e=>{e.preventDefault();jumpToSection(a.dataset.railTarget,active)});
}
function previewSyncBannerHTML(){return isPreviewSyncHost()?`<div class="panel" style="margin-bottom:16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px"><span><strong>Local Repo &amp; GitHub Sync:</strong> Copy the 1-step Mac script or download all 12 updated files directly inside Preview.</span><a class="cta" href="#local-sync">Open Sync &amp; Push Tool →</a></div>`:''}
function localSyncHTML(){return isPreviewSyncHost()?`<section id="local-sync" class="panel" hidden><h2>Download Updated Files &amp; Update GitHub</h2><p>All 12 updated/new files can be copied as a single Mac Terminal command (updates <code>/Volumes/NVDocs/HealthyMoney</code>, runs checks, and pushes <code>fix/dropdown-live-quotes-repo-sync</code> to GitHub) or downloaded as a ZIP archive.</p><div class="controls"><button type="button" class="primary" id="previewCopySyncBtn">Copy 1-Step Sync &amp; GitHub Push Command</button><button type="button" id="previewDownloadZipBtn">Download All Updated Files (.zip)</button><button type="button" id="previewDownloadCmdBtn">Download .command Script</button></div><p id="previewSyncStatus" class="muted" role="status"></p><label for="previewSyncScript">Self-contained Terminal command (paste into Terminal if needed)</label><textarea id="previewSyncScript" rows="6" readonly></textarea><p><a href="#home">← Back to HealthyMoney</a></p></section>`:''}
async function renderLocalSync(){
  if(!isPreviewSyncHost())return;
  const status=$('#previewSyncStatus'),box=$('#previewSyncScript');
  if(!box||box.dataset.loaded==='1')return;
  if(status)status.textContent='Preparing all 12 updated files…';
  try{
    const res=await fetch('/api/sync-bundle?scope=changed',{cache:'no-store'});
    if(!res.ok)throw Error('HTTP '+res.status);
    const dataBundle=await res.json();
    const files=dataBundle.files||[];
    const branch='fix/dropdown-live-quotes-repo-sync';
    const b64utf8=s=>{const bytes=new TextEncoder().encode(s);let b='';for(let i=0;i<bytes.length;i++)b+=String.fromCharCode(bytes[i]);return btoa(b)};
    const lines=['#!/usr/bin/env bash','set -euo pipefail','REPO="/Volumes/NVDocs/HealthyMoney"','cd "$REPO"','git fetch origin','git checkout -B '+branch+' origin/main'];
    for(const item of files){
      const dir=item.path.includes('/')?item.path.slice(0,item.path.lastIndexOf('/')):'';
      if(dir)lines.push('mkdir -p "'+dir+'"');
      lines.push('python3 -c "import sys,base64;sys.stdout.buffer.write(base64.b64decode(sys.stdin.read()))" <<\'__HM_EOF__\' > "'+item.path+'"\n'+b64utf8(item.content)+'\n__HM_EOF__');
    }
    const addList=files.map(f=>'"'+f.path+'"').join(' ');
    lines.push('node --check app.js server.js tests/baseline.test.cjs tests/browser.spec.mjs','node --test tests/*.test.cjs','python3 -m unittest discover -s scripts -p "test_*.py"','git add '+addList,'if ! git diff --cached --quiet; then git commit -m "fix: unclipped laptop/tablet submenus, zero-cost live NSE quotes, and Safari local repo sync"; fi','git push -u --force-with-lease origin '+branch,'echo "Done! Open PR: https://github.com/healthymoney/healthymoney.github.io/pull/new/'+branch+'"');
    const scriptText=lines.join('\n')+'\n';
    box.value=scriptText;
    box.dataset.loaded='1';
    if(status)status.textContent='Ready ('+files.length+' updated files). Click "Copy 1-Step Sync & GitHub Push Command" and paste into Mac Terminal.';
    const copyBtn=$('#previewCopySyncBtn'),zipBtn=$('#previewDownloadZipBtn'),cmdBtn=$('#previewDownloadCmdBtn');
    if(copyBtn)copyBtn.onclick=async()=>{try{await navigator.clipboard.writeText(scriptText);status.textContent='Copied! Open Mac Terminal, paste (Cmd+V), and press Enter to update /Volumes/NVDocs/HealthyMoney and push to GitHub.';}catch{box.focus();box.select();status.textContent='Press Cmd+C to copy the selected script above, then paste into Mac Terminal.';}};
    if(cmdBtn)cmdBtn.onclick=()=>{const u=URL.createObjectURL(new Blob([scriptText],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download='sync-healthymoney.command';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
    if(zipBtn)zipBtn.onclick=async()=>{const r=await fetch('/api/download-updates.zip',{cache:'no-store'});const u=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=u;a.download='healthymoney-updated-files.zip';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
  }catch(e){if(status)status.textContent='Could not load update bundle: '+(e?.message||e);}
}
function renderFooter(){ $('#siteFooter').innerHTML=`<div class="footer-grid"><div><a class="footer-brand" href="#home">HealthyMoney.</a><p>${esc(t('footerTag'))}</p></div><nav aria-label="${esc(t('footerExplore'))}"><strong>${esc(t('footerExplore'))}</strong>${routeLinks(exploreRoutes)}</nav><nav aria-label="${esc(t('footerInformation'))}"><strong>${esc(t('footerInformation'))}</strong>${routeLinks(infoRoutes)}</nav></div><p class="footer-risk">${esc(t('footerRisk'))} <a href="#disclaimer">${esc(t('riskTitle'))}</a></p><div class="footer-bottom"><span>${esc(t('footerCopyright'))}</span>${isPreviewSyncHost()?'<a href="#local-sync">Sync &amp; Push Tool</a>':''}<a href="https://github.com/healthymoney/healthymoney.github.io" rel="noopener noreferrer">${esc(t('footerGithub'))}</a></div>`;}
function missionHTML(){return `${previewSyncBannerHTML()}<div class="mission-hero"><div class="eyebrow">${esc(t('missionEyebrow'))}</div><h1>${esc(t('missionTitle'))}</h1><p class="mission-lead">${esc(t('missionLead'))}</p><div class="mission-actions"><a class="cta" href="#dil-se">${esc(t('joinAction'))}</a><a class="cta secondary" href="#share-idea">${esc(t('shareAction'))}</a></div></div><div id="home-find" class="quick-find-box panel"><h2>${esc(t('quickFindTitle'))}</h2><input id="quickFindInput" type="search" placeholder="${esc(t('quickFindPlaceholder'))}" aria-label="${esc(t('quickFindTitle'))}"><div id="quickFindResults" class="quick-find-results" role="region" aria-live="polite"></div></div><div id="share-idea" class="share-idea"><h2>${esc(t('shareTitle'))}</h2><p>${esc(t('sharePrompt'))}</p><label for="ideaText">${esc(t('ideaLabel'))}</label><textarea id="ideaText" rows="5" maxlength="5000" placeholder="${esc(t('ideaPlaceholder'))}"></textarea><div class="controls"><button class="primary" id="sendIdea" type="button">${esc(t('sendIdea'))}</button></div><p class="muted" id="ideaStatus" role="status">${esc(t('sharePrivacy'))}</p></div><div id="home-mission" class="mission-copy"><h2>${esc(t('whyTitle'))}</h2><p>${esc(t('whyText'))}</p><h2>${esc(t('visionTitle'))}</h2><p>${esc(t('visionText'))}</p></div><h2 id="home-pillars">${esc(t('pillarsTitle'))}</h2><div class="mission-pillars">${[1,2,3].map(i=>`<article><span class="eyebrow">0${i}</span><h3>${esc(t('p'+i+'Title'))}</h3><p>${esc(t('p'+i+'Text'))}</p></article>`).join('')}</div><div class="mission-invite"><h2>${esc(t('joinTitle'))}</h2><p>${esc(t('joinText'))}</p><a href="#values">${esc(t('valuesTitle'))} →</a></div><h2 id="home-tools">${esc(t('toolsTitle'))}</h2>`;}
function informationHTML(){return infoRoutes.map(([id,key])=>{const body=id==='contact'?`<p>${esc(t('contactText'))}</p><p class="notice">${esc(t('contactPrivate'))}</p><a class="cta" href="${feedbackURL}" rel="noopener noreferrer">${esc(t('contactAction'))}</a>`:id==='disclaimer'?`<p>${esc(t('financialRisk'))}</p><p>${esc(t('healthRisk'))}</p>`:`<p>${esc(t(id+'Text'))}</p>`;return `<section id="${id}" class="info-page"><h2>${esc(t(key))}</h2>${body}</section>`}).join('')}
function render(){stop();renderNavigation();renderFooter();document.documentElement.lang=lang;document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===lang));app.innerHTML=`<div class="editorial-content"><section id="home" class="editorial-hero">${missionHTML()}<div class="home-links grid">${[['news','navNews'],['money','analyzer'],['health','health'],['dil-se','community'],['blogs','blogs']].map(([id,key])=>`<a href="#${id}">${esc(t(key))} →</a>`).join('')}</div></section><section id="news"><div class="news-toolbar"><div class="news-toolbar-title"><h2>${t('navNews')}</h2><small class="muted">${t('newsIntro')}</small></div><div id="newsInterestTabs" class="reader-segmented news-mode-switch" role="group" aria-label="${esc(t('newsPageTitle'))}"><button type="button" data-news-mode="all" aria-pressed="${newsMode==='all'}">${esc(t('newsModeBoth'))}</button><button type="button" data-news-mode="read" aria-pressed="${newsMode==='read'}">${esc(t('newsModeRead'))}</button><button type="button" data-news-mode="radio" aria-pressed="${newsMode==='radio'}">${esc(t('newsModeRadio'))}</button></div></div><div id="newsColumns" class="news-columns${newsMode!=='all'?' is-single':''}"><div id="newsReadSection" class="news-read-section"${newsMode==='radio'?' hidden':''}><div id="newsFilters" class="tabs news-topics"></div><div id="briefing"></div><div id="bookRecommendations"></div><details id="newsSourceWrap"><summary>${t('sourceDirectory')}</summary><div id="newsList"></div></details></div><aside id="newsRadioSection" class="news-radio-section"${newsMode==='read'?' hidden':''}><h3 class="section-kicker">${t('newsRadioTitle')}</h3><div id="radioBriefingPlayer"></div><h4>${t('radioLessonsTitle')}</h4><p id="radioLessonNote" class="muted"></p><div class="tabs news-topics">${t('categories').map((c,i)=>`<button data-cat="${i}" aria-pressed="${i===category}">${c}</button>`).join('')}</div><div id="feed"></div></aside></div></section><section id="money"><div class="news-toolbar"><div class="news-toolbar-title"><h2 id="money-analyzer">${t('analyzer')}</h2><small class="muted">${esc(t('ownedSectionIntro'))}</small></div><div id="moneyInterestTabs" class="reader-segmented news-mode-switch" role="group" aria-label="${esc(t('analyzer'))}"><button type="button" data-money-mode="all" aria-pressed="${moneyMode==='all'}">${esc(t('moneyModeBoth'))}</button><button type="button" data-money-mode="owned" aria-pressed="${moneyMode==='owned'}">${esc(t('moneyModeOwned'))}</button><button type="button" data-money-mode="debt" aria-pressed="${moneyMode==='debt'}">${esc(t('moneyModeDebt'))}</button></div></div><div id="money-owned" class="panel"${moneyMode==='debt'?' hidden':''}><h3>${esc(t('ownedSectionTitle'))}</h3><p class="muted">${esc(t('ownedSectionIntro'))}</p><label>${t('amount')}<input id="amount" type="number" min="100" step="any" value="${esc(amount)}"></label><label>${t('audience')}<select id="audience">${t('categories').map((c,i)=>`<option value="${i}" ${i===category?'selected':''}>${c}</option>`).join('')}</select></label><label>${t('essential')}<input id="essential" type="number" min="0" step="0.01" value="${esc(essential)}"></label><label>${t('reserve')}<input id="reserve" type="number" min="0" step="0.01" value="${esc(reserve)}"></label><button class="primary" id="analyze">${t('analyze')}</button><div id="result" aria-live="polite"></div><div id="scenario"></div><h3 id="money-watchlist">${t('watchlist')}</h3><p class="muted">All stocks mentioned in published HealthyMoney research are listed below automatically. A mention is research coverage, not a buy, sell or hold recommendation.</p><section id="money-stock-performance" class="money-stock-section"><h3>Published stock research &amp; performance</h3><div class="stock-performance-summary"><div><span>Stocks covered</span><strong id="stockTrackedCount">0</strong></div><div><span>Positive</span><strong id="stockPositiveCount">0</strong></div><div><span>Negative</span><strong id="stockNegativeCount">0</strong></div><div><span>Prices entered</span><strong id="stockUpdatedCount">0</strong></div></div><div class="stock-watchlist-controls"><label for="stockWatchlistView">Watchlist view<select id="stockWatchlistView"><option value="all">Full watchlist</option><option value="date">By publication date</option></select></label><label id="stockWatchlistDateWrap" for="stockWatchlistDate" hidden>Publication date<select id="stockWatchlistDate"></select></label></div><p id="stockWatchlistViewStatus" class="muted" aria-live="polite"></p><div class="stock-status-bar"><p id="stockPriceStatus" class="muted" role="status">Loading published stock register…</p></div><div id="stockPerformanceList"></div><p class="notice">The register shows dated publication reference values where an article supplies them. It does not fetch or publish live/latest prices or daily changes. Use the external exchange or broker links to verify current prices and timestamps, then enter the price and date manually.</p></section><h4>Personal tickers</h4><p class="muted">Optional tickers you add yourself are kept separately from the published research list.</p><div class="watchlist-form"><label>${t('ticker')}<input id="tickerInput" maxlength="20"></label><button id="addTicker" type="button">${t('addTicker')}</button></div><div id="watchlistItems"></div><p class="notice">${t('watchDisclaimer')}</p><h3 id="money-resources">${t('moneyResources')}</h3><p>${t('moneyResourcesIntro')}</p><div id="moneyResourcesList"></div><p class="notice">${t('disclaimer')}</p></div><div id="money-debt" class="panel debt-panel"${moneyMode==='owned'?' hidden':''}></div></section><section id="health"><h2 id="health-bmi">${t('healthTitle')}</h2><div class="panel health-panel"><p class="health-intro">${t('bmiIntro')}</p><div class="bmi-fields"><label for="healthAge">${t('age')}<input id="healthAge" type="number" inputmode="numeric" min="18" max="120" step="1" placeholder="e.g. 35" autocomplete="off"></label><label for="healthHeight">${t('height')}<input id="healthHeight" type="number" inputmode="decimal" min="50" max="250" step="0.1" placeholder="e.g. 170" autocomplete="off"></label><label for="healthWeight">${t('weight')}<input id="healthWeight" type="number" inputmode="decimal" min="2" max="350" step="0.1" placeholder="e.g. 72" autocomplete="off"></label></div><button id="calculateHealth" class="primary" type="button">${t('calculateHealth')}</button><div id="healthResult" class="bmi-result" role="status" aria-live="polite"></div><p class="notice">${t('adultOnly')} ${t('healthNotice')}</p></div><div id="healthWealthBridge" class="panel health-panel"></div><div id="healthChecklist" class="panel health-panel"></div><h3 id="health-checks">${t('healthChecks')}</h3><p>${t('healthChecksText')}</p><h3>${t('urgentTitle')}</h3><p class="notice">${t('urgentText')}</p><h3 id="health-news">${t('healthNews')}</h3><p>${t('healthNewsIntro')}</p><div id="healthNewsList"></div></section><section id="dil-se"><h2 id="dilse-circles">${t('community')}</h2><p>${t('communityIntro')}</p><p class="muted">${t('privacy')}</p><label>${t('pin')}<input id="pin" inputmode="numeric" maxlength="6" value="${esc(pin)}"></label><button id="lookupPin" type="button">${t('lookupPin')}</button><div id="postalResult" role="status" class="notice"></div><label>${t('areaLabel')}<select id="areaSelect" hidden><option value="">${t('chooseArea')}</option></select></label><button id="continueAreas" class="primary" type="button" hidden>${t('continueAreas')}</button><button id="clearFilters" type="button">${t('clearFilters')}</button><p class="muted">${t('filterHint')}</p><div id="events" aria-live="polite"></div><div class="dil-se-media"><h3 id="dilse-shorts">${t('shortsHeading')}</h3><p>${t('shortsIntro')}</p><div id="shortsFilters" class="tabs"></div><div id="shortsGrid" class="shorts-grid"></div><h3 id="dilse-live">${t('liveHeading')}</h3><p>${t('liveIntro')}</p><div id="liveSessionsGrid" class="grid"></div></div><div class="dil-se-support"><h3 id="dilse-support">${t('supportHeading')}</h3><p class="notice">${t('supportIntro')}</p><div id="supportBox" class="panel"></div></div></section><section id="blogs"><h2 id="blogs-published">${t('blogs')}</h2><p>${t('blogsIntro')}</p><div id="blogList"></div><h3 id="blogs-directory">${t('subnavBlogsResources')}</h3><div id="blogsDirectoryList"></div></section>${informationHTML()}${localSyncHTML()}</div>`;

const qf=$('#quickFindInput');if(qf)qf.oninput=renderQuickFind;

app.querySelectorAll('[data-news-mode]').forEach(b=>b.onclick=()=>setNewsMode(b.dataset.newsMode));app.querySelectorAll('[data-money-mode]').forEach(b=>b.onclick=()=>setMoneyMode(b.dataset.moneyMode));app.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{category=+b.dataset.cat;feed();app.querySelectorAll('[data-cat]').forEach(x=>x.setAttribute('aria-pressed',String(+x.dataset.cat===category)))});$('#amount').oninput=e=>amount=e.target.value;$('#essential').oninput=e=>essential=e.target.value;$('#reserve').oninput=e=>reserve=e.target.value;$('#audience').onchange=e=>{category=+e.target.value;render()};$('#analyze').onclick=()=>{analyze();renderScenario()};$('#addTicker').onclick=addTicker;$('#tickerInput').onkeydown=e=>{if(e.key==='Enter')addTicker()};$('#calculateHealth').onclick=calculateHealth;$('#pin').oninput=e=>{pin=normalizePin(e.target.value);e.target.value=pin;postal=null;postalState='';selectedArea='';showCircles=false;lookupId++;showPostal();events();if(pin.length===6)lookupPin()};$('#areaSelect').onchange=e=>{selectedArea=e.target.value;showCircles=false;showPostal();events()};$('#continueAreas').onclick=()=>{if(selectedArea){showCircles=true;events()}};$('#clearFilters').onclick=()=>{city=pin='';selectedArea='';showCircles=false;lookupId++;postal=null;postalState='';showPostal();$('#pin').value='';events()};$('#lookupPin').onclick=lookupPin;$('#sendIdea').onclick=()=>{const idea=$('#ideaText').value.trim();if(!idea){$('#ideaStatus').textContent=t('ideaRequired');$('#ideaText').focus();return}const subject=encodeURIComponent(t('ideaSubject'));const body=encodeURIComponent(idea);const gmail='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent('vivekscode@gmail.com')+'&su='+subject+'&body='+body;window.open(gmail,'_blank','noopener,noreferrer');$('#ideaStatus').textContent=t('gmailOpened')};renderQuickFind();feed();analyze();renderScenario();renderDebtAnalyzer();loadStockPerformance();events();showPostal();renderNews();renderBlogs();renderMoneyResources();renderHealthNews();renderHealthWealth();renderHealthChecklist();renderDilSeMedia();renderSupport();renderWatchlist();showPage(window.location.hash)}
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
fetch('data/content.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{data=d;if(!data.ui[lang])lang='en';render();window.addEventListener('hashchange',()=>showPage(window.location.hash,true));window.addEventListener('scroll',updateReadingProgress,{passive:true});window.addEventListener('resize',updateReadingProgress);const measure=setupNavigation();measure();updateReadingProgress();document.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;save(lang);render();measure()})}).catch(()=>app.textContent='Unable to load content. Serve this folder using a local HTTP server or static hosting.');
