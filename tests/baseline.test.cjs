const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const data = JSON.parse(read('data/content.json'));
const langs = ['en', 'hi', 'kn'];
const context = vm.createContext({document:{querySelector:()=>({})},fetch:()=>new Promise(()=>{}),navigator:{languages:['en'],language:'en'},localStorage:{getItem:()=>null}});
vm.runInContext(read('app.js'), context);
const call = (name,...args) => context[name](...args);
test('static entry point loads relative assets',()=>{
  const html=read('index.html');
  assert.match(html,/href="styles.css"/); assert.match(html,/src="app.js"/);
  assert.ok(read('styles.css').length>0); assert.match(read('app.js'),/fetch\('data\/content.json'\)/);
});
test('three complete language dictionaries and localized content',()=>{
  for(const lang of langs){
    assert.deepEqual(Object.keys(data.ui[lang]).sort(),Object.keys(data.ui.en).sort());
    assert.equal(data.ui[lang].categories.length,3); assert.equal(data.ui[lang].factors.length,3);
    for(const a of data.articles){assert.ok(a.title[lang]);assert.ok(a.body[lang]);}
    for(const a of data.assets){assert.ok(a.name[lang]);assert.equal(a.factors[lang].length,3);}
    for(const e of data.events){assert.ok(e.title[lang]);assert.ok(e.details[lang]);}
  }
  assert.equal(data.articles.length,5);
  assert.equal(data.articles[0].isSample,true);
  assert.ok([0,1,2].includes(data.articles[0].category));
});
test('event filters handle aliases and partial PINs',()=>{
  assert.equal(data.events.length,1);
  assert.equal(data.events[0].isSample,true);
  assert.equal(data.events.filter(e=>call('matchesEvent',e,'','')).length,0);
  assert.equal(data.events.filter(e=>call('matchesEvent',e,'Basavanagudi','560004')).length,1);
  assert.equal(data.events.filter(e=>call('matchesEvent',e,'Yelahanka','560064')).length,0);
  assert.equal(call('normalizePin','५६००६४'),'560064');
  assert.equal(call('normalizePin','೫೬೦೦೬೪'),'560064');
});
test('postal response parser handles success, missing and malformed responses',()=>{
  const result=call('parsePostal',[{Status:'Success',PostOffice:[{Name:'Example',District:'Bengaluru',State:'Karnataka'}]}]);
  assert.equal(result.offices[0],'Example'); assert.equal(result.states[0],'Karnataka');
  assert.equal(call('parsePostal',[{Status:'Error',PostOffice:null}]),null);
  assert.throws(()=>call('parsePostal',[]),/Malformed response/);
});

test('budget calculation accounts for commitments and reserves',()=>{for(const [n,e,s,remain,short] of [[100,0,0,100,0],[10000,3000,2000,5000,0],[100,200,50,0,150],[100,60,40,0,0]]){const b=call('budgetBalance',n,e,s);assert.equal(b.remaining,remain);assert.equal(b.shortfall,short)}assert.equal(call('budgetBalance',99,0,0),null);assert.equal(call('budgetBalance',100,-1,0),null);assert.equal(call('budgetBalance',100,Infinity,0),null)});
test('PIN-only location and local reference',()=>{assert.doesNotMatch(read('app.js'),/navigator\.geolocation/);assert.equal(data.postalReference['560064'].offices[0],'Yelahanka');assert.equal(data.events.filter(e=>call('matchesEvent',e,'Basavanagudi','560004')).length,1)});

test('responsive navigation and curated news directory',()=>{assert.match(read('index.html'),/aria-controls="headerMenu"/);assert.doesNotMatch(read('app.js'),/<aside class="editorial-nav"/);assert.match(read('app.js'),/ResizeObserver/);assert.equal(call('filterNewsSources',data.newsSources,'allTopics').length,8);assert.ok(call('filterNewsSources',data.newsSources,'schemes').every(s=>s.topics.includes('schemes')));for(const s of data.newsSources)assert.match(s.url,/^https:\/\//);for(const l of langs)assert.ok(data.ui[l].newsNote)});

test('reviewed edition has dates, primary links and three languages',()=>{for(const s of data.newsEdition.stories){assert.match(s.date,/^\d{4}-\d{2}-\d{2}$/);assert.match(s.url,/^https:\/\/www\.pib\.gov\.in\//);for(const l of langs)assert.ok(s.title[l]&&s.body[l])}});
test('household scenarios preserve signed cost changes and reject invalid inputs',()=>{let v=call('scenarioImpact',5000,5,1000);assert.equal(v.delta,250);assert.equal(v.after,750);v=call('scenarioImpact',5000,-10,1000);assert.equal(v.after,1500);assert.equal(call('scenarioImpact',1,101,1),null);assert.equal(call('scenarioImpact',-1,0,1),null)});

test('page routing selects known views and defaults to home',()=>{for(const id of ['home','news','money','health','dil-se','blogs'])assert.equal(call('pageFromHash','#'+id),id);for(const alias of ['news-read','news-radio'])assert.equal(call('pageFromHash','#'+alias),'news');assert.equal(call('pageFromHash','#unknown'),'home');assert.equal(call('pageFromHash',''),'home')});
test('wallet editorial structure in all languages',()=>{for(const s of data.newsEdition.stories){assert.ok(s.walletImpact.length>0);assert.ok(s.actions.length>=2&&s.actions.length<=3);for(const l of langs){assert.ok(s.bottomLine[l]);for(const w of s.walletImpact){assert.ok(['walletLiving','walletLoans','walletSavings','walletSchemes','walletJobs'].includes(w.category));assert.ok(w.text[l])}for(const a of s.actions)assert.ok(a[l])}}});
test('scenario preserves existing budget deficit',()=>assert.equal(call('scenarioImpact',5000,5,-1000).after,-1250));

test('mission, footer and information routes are localized',()=>{for(const id of ['about','contact','values','privacy','disclaimer','editorial'])assert.equal(call('pageFromHash','#'+id),id);for(const l of langs){for(const k of ['missionTitle','visionText','joinText','financialRisk','healthRisk','contactPrivate','privacyText','valuesText'])assert.ok(data.ui[l][k]);}assert.match(read('index.html'),/id="siteFooter"/);assert.match(read('styles.css'),/min-height:100dvh/);assert.match(read('styles.css'),/margin-top:auto/)});

test('reader-first summaries, source context and original resource links',()=>{for(const a of data.articles){for(const l of langs){assert.ok(a.details[l].length>250);assert.ok(a.takeaway[l]);assert.ok(a.points[l].length>=3)}assert.match(a.resourceUrl,/^https:\/\//);assert.ok(a.resourceTitle)}for(const s of data.newsEdition.stories){assert.ok(s.body.en.length>100);assert.match(s.url,/^https:\/\//)}for(const s of data.newsSources){for(const l of langs){assert.ok(s.description[l]);assert.ok(s.householdUse[l])}}for(const l of langs){for(const k of ['articleSummary','keyPoints','takeaway','furtherLearning','readOriginal','sourceContext','householdUse','lessonPoints'])assert.ok(data.ui[l][k])}const app=read('app.js');assert.match(app,/tr\(s\.body\)/);assert.match(app,/tr\(a\.details\)/);assert.match(app,/t\('readOriginal'\)/)});


test('community idea form is embedded on home and prepares Gmail compose',()=>{const app=read('app.js');assert.match(app,/id="share-idea"/);assert.match(app,/mail\.google\.com\/mail/);assert.match(app,/encodeURIComponent\('vivekscode@gmail\.com'\)/);for(const l of langs)for(const k of ['shareTitle','sharePrompt','ideaLabel','sendIdea','ideaRequired'])assert.ok(data.ui[l][k]);});


test('navigation has merged News tab with Read and Radio plus health and money analysis',()=>{const app=read('app.js');assert.match(app,/\['news','navNews'\]/);assert.match(app,/id="news"/);assert.match(app,/id="newsReadSection"/);assert.match(app,/id="newsRadioSection"/);assert.match(app,/id="health"/);assert.match(app,/function calculateHealth/);assert.match(app,/function renderWatchlist/);assert.doesNotMatch(app,/id="daily"/);});
test('health news is dated and BMI calculator is adult age gated',()=>{const app=read('app.js');assert.match(app,/age<18/);assert.ok(data.healthNews.length>=3);assert.deepEqual(data.healthNews.map(x=>x.date),[...data.healthNews].map(x=>x.date).sort((a,b)=>Date.parse(b)-Date.parse(a)));});
test('financial resources are moved to money analyzer and title rail is present',()=>{const app=read('app.js');assert.match(app,/renderMoneyResources/);assert.match(app,/renderRightRail/);assert.match(read('index.html'),/id="sectionRail"/);});

test('Dil Se circles require a selected PIN area and blogs are dated resources',()=>{const app=read('app.js');assert.ok(app.includes('!showCircles||!selectedArea'));assert.match(app,/\['blogs','blogs'\]/);assert.equal(data.blogs.length,5);for(const b of data.blogs){assert.match(b.date,/^\d{1,2} [A-Za-z]+ 2026$/);assert.ok(b.name&&b.url.startsWith('https://'));for(const l of langs)assert.ok(b.description[l]&&b.whyFollow[l]);}for(const l of langs)for(const k of ['areaLabel','chooseArea','blogs','blogsIntro','whyFollow','visitResource'])assert.ok(data.ui[l][k]);});
test('Dil Se circles require explicit continuation after postal area selection',()=>{const app=read('app.js');assert.ok(app.includes('!showCircles||!selectedArea'));assert.match(app,/id=\"continueAreas\"/);for(const l of langs)assert.ok(data.ui[l].continueAreas)});
test('News tab keeps Read focused on articles and moves Radio briefing player to Radio section',()=>{const app=read('app.js');assert.match(app,/\['news','navNews'\]/);assert.ok(!app.includes("['news-read'"));assert.ok(!app.includes("['news-radio'"));assert.match(app,/id="newsReadSection"/);assert.match(app,/id="newsRadioSection"/);assert.match(app,/id="radioBriefingPlayer"/);assert.match(app,/function setNewsMode/);for(const l of langs){assert.ok(data.ui[l].navNews);assert.ok(data.ui[l].newsModeRead);assert.ok(data.ui[l].newsModeRadio);assert.ok(data.ui[l].newsModeBoth);}});

test('BMI calculator has clear age, height and weight inputs with responsive units and categories',()=>{const app=read('app.js'),css=read('styles.css');for(const id of ['healthAge','healthHeight','healthWeight'])assert.ok(app.includes('id="'+id+'"'));assert.ok(app.includes('bmiIntro'));assert.ok(app.includes('bmiHealthy'));assert.ok(app.includes('bmiUnder'));assert.ok(app.includes('bmiOver'));assert.ok(css.includes('.bmi-fields'));assert.ok(css.includes('@media(max-width:640px)'));});

test('Health-to-Wealth habitCompound math, Dil Se Shorts/Live/Support subsections without extra tabs, and multilingual datasets are valid',()=>{
  const app=read('app.js');
  assert.equal(call('pageFromHash','#support'),'dil-se');
  assert.equal(call('pageFromHash','#sessions'),'dil-se');
  assert.ok(app.includes('class="dil-se-media"'));
  assert.ok(app.includes('class="dil-se-support"'));
  assert.ok(!app.includes("['support',"));
  const zero=call('habitCompound',100,1,0);
  assert.equal(zero.annual,36500);
  assert.equal(zero.projected,36000);
  const grown=call('habitCompound',100,10,6);
  assert.ok(grown.projected>grown.contributed);
  assert.equal(call('habitCompound',2,10,6),null);
  assert.ok(data.habitSwaps.length>=4);
  assert.ok(data.shorts.length>=3);
  assert.ok(data.liveSessions.length>=2);
  assert.ok(data.supportTiers.length>=2);
  for(const l of langs){
    assert.equal(data.ui[l].hwChecks.length,4);
    for(const h of data.habitSwaps)assert.ok(h.title[l]&&h.healthBenefit[l]);
    for(const s of data.shorts)assert.ok(s.title[l]&&s.hook[l]&&s.script[l]&&s.takeaway[l]);
    for(const s of data.liveSessions)assert.ok(s.title[l]&&s.schedule[l]&&s.description[l]);
    for(const t of data.supportTiers)assert.ok(t.title[l]&&t.description[l]);
  }
});

test('public blog is read-only and page sections use expandable main-menu submenus',()=>{
  const app=read('app.js');
  const css=read('styles.css');
  assert.ok(!app.includes('class="page-subnav"'));
  assert.ok(app.includes('data-menu-page'));
  assert.ok(app.includes('menu-page-submenu'));
  assert.ok(app.includes('data-subnav-target'));
  assert.ok(app.includes('data-menu-top'));
  assert.ok(app.includes('function jumpToSection'));
  assert.ok(css.includes('.menu-page-submenu'));
  assert.ok(css.includes('#siteHeader.is-compact .menu-page-submenu'));
  assert.ok(!app.includes('id="blogWriter"'));
  assert.ok(app.includes('id="blogList"'));
  assert.ok(!app.includes('blogWriterTitle'));
  assert.ok(!app.includes('blogs-process'));
  assert.ok(app.includes('id="quickFindInput"'));
  assert.ok(fs.existsSync(path.join(root,'docs','blog-publishing.md')));
  assert.ok(read('docs/blog-publishing.md').includes('Owner-only publishing process'));
  assert.equal(call('hasActiveSample',data.articles,[]),true);
  const firstPost=call('buildArticleFromInput',{id:'my-first-idea',category:1,title:'Track monthly bills first',summary:'Record rent and utilities before optional spending.',details:'Full household checklist for monthly salary tracking and bill reserves.',pointsText:'List fixed bills\nKeep an emergency buffer\nReview monthly statements',takeaway:'Clarity prevents surprise shortfalls.',resourceTitle:'RBI Financial Education',resourceUrl:'https://www.rbi.org.in/FinancialEducation/'});
  const merged=call('mergeArticlesWithSampleReplacement',data.articles,[firstPost]);
  assert.equal(merged.length,5);
  assert.ok(merged.some(a=>a.id==='my-first-idea'));
  assert.ok(merged.some(a=>a.id==='delivery-volume-open-interest-bollinger-dec-2026'));
  assert.ok(merged.some(a=>a.id==='five-stocks-fundamental-technical-news-dec-15-2026'));
  assert.ok(merged.some(a=>a.id==='dec-16-2026-sai-shivalik-iol-research'));
  assert.ok(merged.some(a=>a.id==='dec-17-2026-lotus-eye-paradeep-phosphates'));
  assert.equal(Boolean(merged.find(a=>a.id==='my-first-idea').isSample),false);
  assert.equal(call('hasActiveSample',data.articles,[firstPost]),false);
  const cleanDb=call('buildCleanDatabase',data,[firstPost],true);
  assert.equal(cleanDb.articles.some(a=>a.isSample),false);
  assert.equal(cleanDb.events.some(e=>e.isSample),false);
  assert.equal(cleanDb.events.length,0);
});

test('Money Analyzer splits Owned and Debt sections and calculates borrowing options accurately',()=>{
  const app=read('app.js'),css=read('styles.css');
  assert.ok(app.includes('id="money-owned"'));
  assert.ok(app.includes('id="money-debt"'));
  assert.ok(app.includes('function renderDebtAnalyzer'));
  assert.ok(app.includes('function setMoneyMode'));
  assert.ok(app.includes('data-label="'));
  assert.ok(css.includes('@media (max-width: 980px)'));
  const emi=call('calculateLoanOption',200000,24,12,1,'emi');
  assert.ok(emi);
  assert.ok(Math.abs(emi.monthly-9414.69)<1);
  assert.equal(emi.fee,2000);
  assert.ok(Math.abs(emi.total-(200000+emi.interest+2000))<0.01);
  const zeroRate=call('calculateLoanOption',120000,12,0,0,'emi');
  assert.equal(zeroRate.monthly,10000);
  assert.equal(zeroRate.interest,0);
  assert.equal(zeroRate.total,120000);
  const od=call('calculateLoanOption',200000,24,11,0.5,'overdraft');
  assert.ok(od);
  assert.equal(od.fee,1000);
  assert.ok(Math.abs(od.interest-22916.67)<1);
  assert.equal(call('calculateLoanOption',500,12,10,0,'emi'),null);
  assert.equal(call('calculateLoanOption',100000,0,10,0,'emi'),null);
  assert.equal(call('calculateLoanOption',100000,12,-1,0,'emi'),null);
  for(const l of langs){
    for(const k of ['ownedSectionTitle','debtSectionTitle','debtOptionLocal','debtOptionOverdraft','debtOptionHomeTopup','debtOptionAppLoan','debtDisclaimer']){
      assert.ok(data.ui[l][k]);
    }
  }
});

test('debt analyzer shares principal while each option owns its own tenure, rate and fee',()=>{const app=read('app.js');assert.match(app,/let debtAmount='200000';/);assert.doesNotMatch(app,/debtTenureInput|debtTenure=/);assert.match(app,/data-debt-tenure/);assert.match(app,/calculateLoanOption\(amt,Number\(o\.tenure\),Number\(o\.rate\),Number\(o\.fee\),o\.kind\)/);for(const [id,tenure] of [['local','24'],['overdraft','12'],['hometopup','60'],['apploan','12']]){const option=app.match(new RegExp("id:'"+id+"'[^}]*"));assert.ok(option);assert.match(option[0],new RegExp("tenure:'"+tenure+"'"));}assert.match(app,/data-debt-rate/);assert.match(app,/data-debt-fee/);});

test('desktop/tablet submenus, external market quote links, and Safari repo sync work',()=>{
  assert.ok(fs.existsSync(path.join(root,'server.js')));
  const app=read('app.js'),css=read('styles.css'),srv=read('server.js'),sync=read('sync.html');
  assert.ok(app.includes('class="menu-arrow"'));
  assert.ok(css.includes('.menu-page-toggle .menu-arrow'));
  assert.ok(app.includes('function syncSubmenuState'));
  assert.ok(app.includes('function exchangeQuoteUrl'));
  assert.ok(app.includes('function yahooQuoteUrl'));
  assert.equal(app.includes('tradingview.com'),false);
  assert.equal(app.includes('market-quote-widget'),false);
  assert.equal(app.includes('/api/quotes?symbols='),false);
  assert.ok(app.includes('watch-live-row'));
  assert.match(css,/#siteHeader\s*\{[^}]*overflow:\s*visible;/);
  assert.ok(css.includes('#siteHeader:not(.is-compact) .menu-page-group:nth-last-child(-n+2) .menu-page-submenu'));
  assert.ok(css.includes('.stock-status-bar'));
  assert.equal(srv.includes('/api/quotes'),false);
  assert.equal(srv.includes('finance.yahoo.com'),false);
  assert.ok(srv.includes('/api/sync-bundle'));
  assert.ok(sync.includes('/Volumes/NVDocs/HealthyMoney'));
  assert.ok(sync.includes('sync-healthymoney.command'));
  const stocks=JSON.parse(read('data/stock-performance.json'));
  assert.equal(stocks.records.length,16);
  for(const rec of stocks.records){
    if(typeof rec.latestPrice==='number'&&rec.latestPrice>0){
      assert.match(rec.priceDate,/^\d{4}-\d{2}-\d{2}$/);
    }else{
      assert.equal(rec.latestPrice,null,'Unavailable live quote must remain null for '+rec.symbol);
      assert.equal(rec.priceDate,null,'A missing live quote must not have a live price date for '+rec.symbol);
      if(typeof rec.referencePrice==='number'&&rec.referencePrice>0){
        assert.match(rec.referenceDate,/^\d{4}-\d{2}-\d{2}$/);
      }else{
        assert.equal(rec.referencePrice,null,'Unavailable reference price must remain null for '+rec.symbol);
        assert.equal(rec.referenceDate,null,'Unavailable reference price must not have a reference date for '+rec.symbol);
      }
    }
  }
  assert.ok(fs.existsSync(path.join(root,'scripts','update_stock_prices.py')));
  assert.ok(fs.existsSync(path.join(root,'docs','update-stock-prices-workflow.yml')));
});



test('market quote actions link out safely without embedding prices',()=>{
  assert.match(call('exchangeQuoteUrl','RELIANCE','NSE'),/nseindia.com\/get-quotes\/equity\?symbol=RELIANCE/);
  assert.equal(call('exchangeQuoteUrl','TCS.BO','NSE'),'https://www.bseindia.com/');
  assert.match(call('yahooQuoteUrl','INFY.NS','BSE'),/INFY\.NS/);
  assert.match(call('yahooQuoteUrl','TCS.BO','NSE'),/TCS\.BO/);
  assert.equal(call('exchangeQuoteUrl','BAD SYMBOL','NSE'),'');
  assert.equal(call('yahooQuoteUrl','BAD SYMBOL','NSE'),'');
  const app=read('app.js');
  assert.equal(app.includes('tradingview.com'),false);
  assert.equal(app.includes('embed-widget-mini-symbol-overview.js'),false);
  assert.equal(app.includes('/api/quotes?symbols='),false);
});


test('manual stock price comparison calculates return from the published article reference price',()=>{
  const result=call('calculateStockPerformance',100,112.5,'2026-12-01','2026-12-16');
  assert.equal(result.delta,12.5);
  assert.equal(result.pct,12.5);
  assert.equal(result.days,15);
  assert.equal(result.direction,'positive');
  assert.equal(call('calculateStockPerformance',100,90,'2026-12-01','2026-12-16').direction,'negative');
  assert.equal(call('calculateStockPerformance',100,100,'2026-12-01','2026-12-16').direction,'flat');
  assert.equal(call('calculateStockPerformance',100,90,'2026-12-16','2026-12-15'),null);
  assert.equal(call('calculateStockPerformance',0,90,'2026-12-01','2026-12-16'),null);
});

test('published stock register imports only exact published article reference prices and keeps latest prices out of public data',()=>{
  const stocks=JSON.parse(read('data/stock-performance.json'));
  assert.equal(stocks.records.length,16);
  const expected={GANDHAR:243.58,RPTECH:648,AETHER:1913.90,SONACOMS:980,IOC:145.98,BBOX:1076,SAILIFE:2076.30,SBCL:1170.60,IOLCP:171.11,LOTUSEYE:94.59,PARADEEP:152};
  for(const record of stocks.records){
    if(Object.hasOwn(expected,record.id)) assert.equal(record.suggestedPrice,expected[record.id]);
    else assert.ok(record.suggestedPrice>0,'Missing dated baseline for '+record.symbol);
    assert.equal(record.latestPrice,null);
    assert.equal(record.priceDate,null);
  }
  const app=read('app.js');
  const css=read('styles.css');
  assert.ok(app.includes('healthymoney-manual-stock-prices'));
  assert.ok(app.includes('View Moneycontrol quote'));
  assert.ok(app.includes('moneycontrolQuotePaths'));
  assert.equal(call('moneycontrolQuoteUrl','IOLCP'),'https://www.moneycontrol.com/india/stockpricequote/pharmaceuticals/iolchemicalspharmaceuticals/IOL01');
  assert.equal(call('moneycontrolQuoteUrl','UNKNOWN'),'');
  assert.equal(call('moneycontrolQuoteUrl','IOLCP','BSE'),'');
  assert.ok(app.includes("window.open(quoteUrl,'healthymoney-moneycontrol-'+symbol"));
  assert.ok(app.includes('popup=yes,width=1100,height=800,resizable=yes,scrollbars=yes'));
  assert.ok(app.includes('popup.focus()'));
  assert.ok(!app.includes('stockNseDialog'));
  assert.ok(!app.includes('stock-nse-embed-fallback'));
  assert.ok(app.includes('Submit price'));
  assert.ok(app.includes('Clear price'));
  assert.ok(app.includes('Change from published reference'));
  assert.ok(app.includes('Published reference value'));
  assert.ok(app.includes('stock-performance-compact-grid'));
  assert.ok(app.includes('stock-performance-note'));
  assert.ok(app.includes('Reference source ↗'));
  assert.ok(app.includes('referenceSourceUrl'));
  assert.ok(app.includes('setCustomValidity'));
});


test('stock watchlist includes Level 1 fundamental growth and quality publication checkpoints',()=>{
  const app=read('app.js'),guide=read('docs/stock-analysis-checkpoints.md'),css=read('styles.css');
  for(const field of ['salesGrowth','salesGrowth3Y','profitGrowth','profitGrowth3Y','marketCapCr','pe','roe5Y','source','sourceDate']) assert.ok(app.includes(field),'missing checkpoint field '+field);
  for(const rule of ['Sales growth > 3Y sales growth','Profit growth > 3Y profit growth','Market cap > ₹1,000 Cr','P/E < 50','ROE 5Y growth > 15%']) assert.ok(app.includes(rule));
  assert.ok(app.includes('READY FOR REVIEW'));
  assert.ok(app.includes('DO NOT PUBLISH'));
  assert.ok(app.includes('PENDING'));
  assert.ok(guide.includes('Before publication'));
  assert.ok(guide.includes('A Level 1 pass alone is not a recommendation'));
  assert.ok(css.includes('.stock-checkpoint-grid'));
});


test('SEO landing pages expose stock research and multi-lender loan comparison',()=>{
  const stock=read('stocks/index.html'),loan=read('loans/index.html'),home=read('index.html'),map=read('sitemap.xml');
  assert.ok(stock.includes('Indian listed stock news, company results and market analysis'));
  assert.ok(stock.includes('Gandhar Oil'));
  assert.ok(stock.includes('Sai Life Sciences'));
  assert.ok(loan.toLowerCase().includes('compare personal loans in india'));
  for(const lender of ['State Bank of India','HDFC Bank','ICICI Bank','Axis Bank','Bank of Baroda']) assert.ok(loan.includes(lender));
  assert.ok(loan.includes('APR'));
  assert.ok(loan.includes('Key Facts Statement'));
  assert.ok(home.includes('href="/stocks/"'));
  assert.ok(home.includes('href="/loans/"'));
  for(const path of ['/stocks/','/loans/','/stocks/dec-16-2026-sai-shivalik-iol-research/','/stocks/dec-17-2026-lotus-eye-paradeep-phosphates/']) assert.ok(map.includes(path));
});


test('blog article typography stays compact and consistent for existing and future posts',()=>{
  const css=read('styles.css'),app=read('app.js');
  assert.ok(css.includes('#blogList .blog-resource {'));
  assert.ok(css.includes('#blogList .editorial-article-body p'));
  assert.ok(css.includes('white-space: normal;'));
  assert.ok(css.includes('line-height: 1.55;'));
  assert.ok(css.includes('@media (min-width: 701px) and (max-width: 1100px)'));
  assert.ok(css.includes('@media (max-width: 700px)'));
  assert.ok(css.includes('@media (max-width: 420px)'));
  assert.ok(css.includes('margin: 8px 0 12px;'));
  assert.ok(app.includes("renderEditorialMarkdown(tr(a.details)||tr(a.body))"));
  assert.ok(app.includes("paragraph.map(renderInlineMarkdown).join(' ')"));
});


test('all December stock mentions have dated source-linked reference baselines',()=>{
  const data=JSON.parse(read('data/stock-performance.json'));
  assert.equal(data.records.length,16);
  const missing=data.records.filter(r=>!(Number(r.suggestedPrice)>0)||!r.suggestedPriceDate||!r.researchUrl||!r.referenceSourceUrl||!r.referenceNote);
  assert.deepEqual(missing.map(r=>r.symbol),[]);
  for(const symbol of ['HFCL','JYOTICNC','NRL','RPEL','SOLARA']){
    const r=data.records.find(x=>x.symbol===symbol);
    assert.equal(r.referenceDate,'2026-12-11');
    assert.equal(r.referenceType,'historical-market-close');
    assert.match(r.referenceSourceUrl,/^https:\/\//);
    assert.match(r.referenceNote,/not as a recommended or suggested entry/i);
  }
  for(const r of data.records){
    assert.equal(r.latestPrice,null);
    assert.equal(r.priceDate,null);
    assert.match(r.researchUrl,/^https:\/\//);
  }
});


test('17 December Lotus Eye and Paradeep article and publication baselines are complete',()=>{
  const article=data.articles.find(a=>a.id==='dec-17-2026-lotus-eye-paradeep-phosphates');
  assert.ok(article);
  assert.equal(article.date,'2026-12-17');
  for(const l of langs){
    assert.ok(article.title[l]&&article.body[l]&&article.details[l].length>250&&article.takeaway[l]);
    assert.ok(article.points[l].length>=3);
  }
  assert.match(article.details.en,/Level 1 fundamental checkpoint/i);
  assert.match(article.details.en,/₹94\.59/);
  assert.match(article.details.en,/₹152\.00/);
  for(const [symbol,price,entry] of [['LOTUSEYE',94.59,109.26],['PARADEEP',152,135.36]]){
    const r=JSON.parse(read('data/stock-performance.json')).records.find(x=>x.symbol===symbol);
    assert.ok(r);
    assert.equal(r.researchDate,'2026-12-17');
    assert.equal(r.suggestedPriceDate,'2026-12-17');
    assert.equal(r.suggestedPrice,price);
    assert.equal(r.referencePrice,price);
    assert.equal(r.latestPrice,null);
    assert.equal(r.priceDate,null);
    assert.equal(r.referenceType,'article-publication-reference');
    assert.equal(r.researchUrl,'https://healthymoney.github.io/#blog-article-dec-17-2026-lotus-eye-paradeep-phosphates');
    assert.match(r.referenceNote,/earlier holding entry/i);
    assert.ok(entry>0);
  }
});
test('published stock watchlist supports full and publication-date views',()=>{
  const app=read('app.js');
  assert.match(app,/id="stockWatchlistView"/);
  assert.match(app,/id="stockWatchlistDate"/);
  assert.match(app,/Full watchlist/);
  assert.match(app,/By publication date/);
  assert.match(app,/data-research-date=/);
  assert.match(app,/healthymoney-stock-watchlist-view/);
  assert.match(read('styles.css'),/\.stock-watchlist-controls/);
});
