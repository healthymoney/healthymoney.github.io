import {test,expect} from '@playwright/test';
for(const width of [375,768,1440]){
 test('navigation and wallet content at '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.goto('http://127.0.0.1:8000/');
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#news')).toBeHidden();
  async function navigate(id){const toggle=page.locator('#menuToggle');if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();const pageMenu=page.locator('#sectionLinks [data-menu-page="'+id+'"]');await pageMenu.click();const firstSection=page.locator('#sectionLinks [data-page-id="'+id+'"][data-subnav-target]').first();await firstSection.click();await expect(page.locator('#'+id)).toBeVisible();await expect(page.locator('.editorial-content > section:visible')).toHaveCount(1);await expect(pageMenu).toHaveAttribute('aria-current','page');}
  await navigate('news');await expect(page.locator('#newsReadSection').getByText('The Bottom Line',{exact:true}).first()).toBeVisible();
  await expect(page.locator('#newsRadioSection #feed article').first()).toBeVisible();
  await navigate('money');await page.locator('#amount').fill('10000');await page.locator('#essential').fill('3000');await page.locator('#reserve').fill('2000');await page.locator('#analyze').click();await expect(page.locator('#result')).toContainText('5,000');
  await navigate('dil-se');await page.route('https://api.postalpincode.in/**',route=>route.abort());await page.locator('#pin').fill('560064');await expect(page.locator('#postalResult')).toContainText('Yelahanka');
  await page.goBack();await expect(page.locator('#money')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 });
}

test('mission, footer links and natural bottom placement',async({page})=>{await page.setViewportSize({width:390,height:900});await page.goto('http://127.0.0.1:8000/');await expect(page.locator('#home h1')).toContainText('Real connections');await expect(page.locator('#home')).toContainText('Our vision');await page.locator('#siteFooter a[href="#contact"]').click();await expect(page.locator('#contact')).toBeVisible();await expect(page.locator('.editorial-content > section:visible')).toHaveCount(1);await expect(page.locator('#contact')).toContainText('tracker is public');await expect(page.locator('#contact a.cta')).toHaveAttribute('href','https://github.com/healthymoney/healthymoney.github.io/issues');await page.locator('#siteFooter a[href="#disclaimer"]').first().click();await expect(page.locator('#disclaimer')).toBeVisible();await expect(page.locator('#disclaimer')).toContainText('Investments can lose value');await expect(page.locator('#disclaimer')).toContainText('not a diagnosis');const box=await page.locator('#siteFooter').boundingBox();const docHeight=await page.evaluate(()=>document.documentElement.scrollHeight);expect(Math.abs(box.y+box.height+await page.evaluate(()=>scrollY)-docHeight)).toBeLessThan(3);await page.setViewportSize({width:1440,height:1200});await page.goto('http://127.0.0.1:8000/#contact');await expect(page.locator('#contact')).toBeVisible();expect(await page.evaluate(()=>document.querySelector('footer').getBoundingClientRect().bottom>=innerHeight-2)).toBeTruthy()});

test('News tab keeps Read free of audio controls and places Radio player in Radio section',async({page})=>{await page.setViewportSize({width:390,height:850});await page.goto('http://127.0.0.1:8000/#news');await expect(page.locator('#news')).toBeVisible();await expect(page.locator('#newsReadSection .radio-panel')).toHaveCount(0);await expect(page.locator('#newsRadioSection .radio-panel')).toBeVisible();await expect(page.locator('#briefing article').first()).toContainText('In this article');await expect(page.locator('#briefing article').first()).toContainText('The Bottom Line');await expect(page.locator('#briefing article').first().locator('a')).toContainText('Read the original source');await page.locator('#newsReadSection summary').click();await expect(page.locator('#newsList .news-source').first()).toContainText('Why it may matter to your household');await expect(page.locator('#feed article').first()).toContainText('In this article');await expect(page.locator('#feed article').first()).toContainText('Practical points to remember');await expect(page.locator('#feed article a[href="https://www.iocl.com/admin/uploads/IOCL_Investor_Presentation_FY26-27Q2.pdf"]')).toHaveCount(1);});
test('Dil Se area selection hides circles until a PIN area is selected; Blogs is last',async({page})=>{await page.setViewportSize({width:390,height:850});await page.goto('http://127.0.0.1:8000/#dil-se');await expect(page.locator('#events')).toBeEmpty();await page.locator('#pin').fill('560004');await expect(page.locator('#areaSelect')).toBeVisible();await expect(page.locator('#areaSelect')).toContainText('Basavanagudi');await page.locator('#areaSelect').selectOption('Basavanagudi');await expect(page.locator('#events')).toBeEmpty();await page.locator('#continueAreas').click();await expect(page.locator('#events')).toContainText('Proposed park walk');await expect(page.locator('#siteHeader')).toHaveCSS('position','sticky');await page.locator('#menuToggle').click();await page.locator('#sectionLinks [data-menu-page="blogs"]').click();await page.locator('#sectionLinks [data-page-id="blogs"][data-subnav-target="blogs-published"]').click();await expect(page.locator('#blogs')).toBeVisible();await page.goto('http://127.0.0.1:8000/#money');await expect(page.locator('#moneyResourcesList .blog-resource').first()).toContainText('RBI — Financial Education — 13 December 2026');await expect(page.locator('#sectionLinks [data-menu-page]').last()).toHaveAttribute('data-menu-page','blogs');});

test('Come share what you know stays inline and opens a prefilled Gmail draft without displaying the recipient',async({page})=>{await page.goto('http://127.0.0.1:8000/#home');await page.locator('a[href="#share-idea"]').first().click();await expect(page.locator('#share-idea')).toBeVisible();await expect(page.locator('#share-idea')).toContainText('Come share what you know');await page.locator('#ideaText').fill('A useful household budgeting idea');const popupPromise=page.waitForEvent('popup');await page.locator('#sendIdea').click();const popup=await popupPromise;await expect(popup).toHaveURL(/mail\.google\.com\/mail/);const popupUrl=new URL(popup.url());const destination=popupUrl.searchParams.get('continue')||popup.url();expect(destination).toContain('mail.google.com/mail');expect(destination).toContain('A+useful+household+budgeting+idea');await expect(page.locator('#share-idea')).not.toContainText('vivekscode@gmail.com');});

test('right rail shows section titles and health analyzer calculates adult BMI',async({page})=>{await page.setViewportSize({width:1440,height:1000});await page.goto('http://127.0.0.1:8000/#health');await expect(page.locator('#sectionRail')).toContainText('Health analyzer');await page.locator('#healthAge').fill('35');await page.locator('#healthHeight').fill('170');await page.locator('#healthWeight').fill('72');await page.locator('#calculateHealth').click();await expect(page.locator('#healthResult')).toContainText('BMI estimate');await expect(page.locator('#healthNewsList article')).toHaveCount(3);});

test('News Read and Radio interest modes focus the matching section',async({page})=>{await page.goto('http://127.0.0.1:8000/#news');await expect(page.locator('#newsReadSection')).toBeVisible();await expect(page.locator('#newsRadioSection')).toBeVisible();await page.locator('[data-news-mode="read"]').click();await expect(page.locator('#newsReadSection')).toBeVisible();await expect(page.locator('#newsRadioSection')).toBeHidden();await page.locator('[data-news-mode="radio"]').click();await expect(page.locator('#newsRadioSection')).toBeVisible();await expect(page.locator('#newsReadSection')).toBeHidden();await page.locator('[data-news-mode="all"]').click();await expect(page.locator('#newsReadSection')).toBeVisible();await expect(page.locator('#newsRadioSection')).toBeVisible();});

test('Quick Find and public Blogs page expose published content without editor controls',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.goto('http://127.0.0.1:8000/#home');
  await page.locator('#quickFindInput').fill('BMI');
  await expect(page.locator('#quickFindResults .quick-find-item').first()).toBeVisible();
  await page.goto('http://127.0.0.1:8000/#blogs');
  await expect(page.locator('#blogList article')).toHaveCount(5);
  await expect(page.locator('#blogList')).toContainText('Beyond Trading Volume');
  await expect(page.locator('#blogList')).toContainText('Five Stocks Under the Lens');
  await expect(page.locator('#blogWriter')).toHaveCount(0);
  await expect(page.locator('#blogs-process')).toHaveCount(0);
  await expect(page.locator('#menu-submenu-blogs')).not.toContainText(/write|update/i);
  await expect(page.locator('#blogList')).toBeVisible();
  await expect(page.locator('#blogsDirectoryList')).toBeVisible();
});

test('published blog articles use fluid, centred reading space across aspect ratios and devices',async({page})=>{
 for(const [width,height] of [[390,844],[768,1024],[1024,768],[1440,900],[1600,1000],[1920,1200]]){
  await page.setViewportSize({width,height});
  await page.goto('http://127.0.0.1:8000/#blogs');
  const article=page.locator('#blogList article.blog-resource').first();
  await expect(article).toBeVisible();
  const metrics=await page.evaluate(()=>{
   const card=document.querySelector('#blogList article.blog-resource');
   const body=card.querySelector('.editorial-article-body');
   const paragraph=body.querySelector('p');
   const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width}};
   return {
    viewportWidth:innerWidth,
    documentWidth:document.documentElement.scrollWidth,
    card:rect(card),body:rect(body),paragraph:paragraph?rect(paragraph):null,
    paragraphMaxWidth:paragraph?getComputedStyle(paragraph).maxWidth:null,
    proseWidths:Array.from(card.querySelectorAll('.editorial-article-body p, .editorial-article-body li, :scope > p')).map(el=>({maxWidth:getComputedStyle(el).maxWidth,width:el.getBoundingClientRect().width,parentWidth:el.parentElement.getBoundingClientRect().width})),
    bodyMaxWidth:getComputedStyle(body).maxWidth,
    bodyMarginLeft:getComputedStyle(body).marginLeft,
    bodyMarginRight:getComputedStyle(body).marginRight
   };
  });
  expect(metrics.documentWidth).toBeLessThanOrEqual(width+1);
  expect(metrics.card.width).toBeGreaterThan(width*0.65);
  expect(metrics.body.width).toBeGreaterThan(0);
  expect(metrics.paragraphMaxWidth).toBe('none');
  expect(metrics.proseWidths.length).toBeGreaterThan(0);
  for(const prose of metrics.proseWidths){
   expect(prose.maxWidth).toBe('none');
   // List items sit inside indented lists, so compare against the parent's content width
   // with a small allowance for list padding rather than its outer border-box width.
   expect(prose.width).toBeLessThanOrEqual(prose.parentWidth+1);
   expect(prose.width).toBeGreaterThan(prose.parentWidth*0.8);
  }
  expect(metrics.paragraph.width).toBeCloseTo(metrics.body.width,0);
  expect(Math.abs(metrics.body.left-(metrics.card.left+(metrics.card.width-metrics.body.width)/2))).toBeLessThanOrEqual(3);
  if(width>=1200) expect(metrics.card.width).toBeGreaterThan(900);
  if(width<800) expect(metrics.body.width).toBeGreaterThan(metrics.card.width*0.85);
 }
});
test('Money Analyzer shows Owned and Debt options, switches modes, and fits 375px cleanly',async({page})=>{
  await page.setViewportSize({width:375,height:900});
  await page.goto('http://127.0.0.1:8000/#money');
  await expect(page.locator('#money-owned')).toBeVisible();
  await expect(page.locator('#money-debt')).toBeVisible();
  await expect(page.locator('#debtResults .debt-table tbody tr')).toHaveCount(4);
  await page.locator('#debtAmountInput').fill('500000');
  await page.locator('[data-debt-tenure="0"]').fill('36');
  await page.locator('[data-debt-tenure="2"]').fill('48');
  await expect(page.locator('[data-debt-tenure="0"]')).toHaveValue('36');
  await expect(page.locator('[data-debt-tenure="2"]')).toHaveValue('48');
  await expect(page.locator('#debtResults')).toContainText('Home Loan Top-Up');
  await page.locator('[data-debt-rate="2"]').fill('8.5');
  await page.locator('[data-debt-fee="2"]').fill('0.75');
  await expect(page.locator('#debtResults .debt-table tbody tr')).toHaveCount(4);
  await page.locator('[data-debt-enable="3"]').uncheck();
  await expect(page.locator('#debtResults .debt-table tbody tr')).toHaveCount(3);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  expect(await page.evaluate(()=>{const w=document.querySelector('.debt-table-wrap');return Boolean(w)&&w.scrollWidth<=w.clientWidth+1;})).toBeTruthy();
  await page.setViewportSize({width:768,height:900});
  expect(await page.evaluate(()=>{const w=document.querySelector('.debt-table-wrap');return Boolean(w)&&w.scrollWidth<=w.clientWidth+1;})).toBeTruthy();
  await page.setViewportSize({width:375,height:900});
  await page.locator('[data-money-mode="debt"]').click();
  await expect(page.locator('#money-owned')).toBeHidden();
  await expect(page.locator('#money-debt')).toBeVisible();
  await page.locator('[data-money-mode="owned"]').click();
  await expect(page.locator('#money-owned')).toBeVisible();
  await expect(page.locator('#money-debt')).toBeHidden();
  await page.locator('[data-money-mode="all"]').click();
  await expect(page.locator('#money-owned')).toBeVisible();
  await expect(page.locator('#money-debt')).toBeVisible();
});


test('Debt Analyzer labels stay left of full-width inputs across phone, tablet and desktop',async({page})=>{
  await page.goto('http://127.0.0.1:8000/#money');
  for(const width of [375,768,1440]){
    await page.setViewportSize({width,height:900});
    const checks=await page.locator('#money-debt .debt-top-fields label, #money-debt .debt-rate-fields label').evaluateAll(labels=>labels.map(label=>{
      const input=label.querySelector('input');
      const lr=label.getBoundingClientRect(), ir=input.getBoundingClientRect();
      return {labelLeft:lr.left,labelRight:lr.right,inputLeft:ir.left,inputRight:ir.right,labelHeight:lr.height,inputHeight:ir.height,overflow:ir.right>lr.right+1||ir.left<lr.left-1};
    }));
    expect(checks.length).toBeGreaterThan(0);
    for(const item of checks){
      expect(item.overflow).toBeFalsy();
      expect(item.inputLeft).toBeGreaterThan(item.labelLeft+80);
      expect(item.inputRight).toBeLessThanOrEqual(item.labelRight+1);
      expect(item.labelHeight).toBeGreaterThanOrEqual(item.inputHeight);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  }
});

test('Reader formatting controls are removed while section navigation remains available',async({page})=>{
  await page.goto('http://127.0.0.1:8000/#home');
  await expect(page.locator('#sectionRail')).toBeVisible();
  await expect(page.locator('#sectionRail nav a').first()).toBeVisible();
  await expect(page.locator('#sectionRail .reader-controls')).toHaveCount(0);
  await expect(page.locator('#sectionRail [data-reader-size], #sectionRail [data-reader-spacing]')).toHaveCount(0);
  const typography=await page.locator('main#app .mission-copy p').first().evaluate(el=>({fontSize:getComputedStyle(el).fontSize,lineHeight:getComputedStyle(el).lineHeight}));
  expect(parseFloat(typography.fontSize)).toBeGreaterThan(0);
  expect(parseFloat(typography.lineHeight)).toBeGreaterThan(parseFloat(typography.fontSize));
});

test('tablet submenu stays selected until the user chooses another page menu',async({page})=>{
 await page.setViewportSize({width:768,height:900});
 await page.goto('http://127.0.0.1:8000/');
 const menu=page.locator('#menuToggle');
 await menu.click();
 const money=page.locator('#sectionLinks [data-menu-page="money"]');
 await money.click();
 const submenu=page.locator('#menu-submenu-money');
 await expect(money).toHaveAttribute('aria-expanded','true');
 await expect(submenu).toBeVisible();
 await submenu.locator('[data-subnav-target="money-owned"]').click();
 await expect(page.locator('#money')).toBeVisible();
 await expect(money).toHaveAttribute('aria-expanded','true');
 await expect(submenu).not.toHaveAttribute('hidden');
 await expect(menu).toHaveAttribute('aria-expanded','true');
 await expect(submenu.locator('[data-subnav-target="money-owned"]')).toBeVisible();
 const news=page.locator('#sectionLinks [data-menu-page="news"]');
 await news.click();
 await expect(news).toHaveAttribute('aria-expanded','true');
 await expect(page.locator('#menu-submenu-news')).not.toHaveAttribute('hidden');
 await expect(money).toHaveAttribute('aria-expanded','false');
 await expect(submenu).toHaveAttribute('hidden');
});

test('published stock register provides suggested-price fields and manual NSE quote comparison',async({page})=>{
 await page.setViewportSize({width:834,height:1194});
 await page.goto('http://127.0.0.1:8000/#money');
 await expect(page.locator('#money-watchlist')).toBeVisible();
 const cards=page.locator('#stockPerformanceList .stock-performance-card');
 await expect(cards).toHaveCount(16);
 await expect(page.locator('#stockPerformanceList')).toContainText('Black Box Limited');
 await expect(page.locator('#stockPerformanceList')).toContainText('Nupur Recyclers Limited');
 const iolCard=page.locator('#stockPerformanceList [data-stock-symbol="IOLCP"]');
 await expect(iolCard).toContainText('Published reference value');
 await expect(iolCard).toContainText('₹171.11');
 await expect(iolCard).toContainText('Reference source ↗');
 await expect(page.locator('#stockPerformanceList').getByText('Reference source ↗')).toHaveCount(16);
 await expect(page.locator('#stockUpdatedCount')).toHaveText('0');
 await expect(page.locator('#stockPriceStatus')).toContainText('Automatic EOD prices are not configured yet');
 await expect(page.locator('#stockPriceStatus')).toContainText('Enter a current price and date as a fallback');
 await expect(page.locator('#stockPerformanceList .stock-nse-open')).toHaveCount(16);
 const nseButton=iolCard.locator('.stock-nse-open');
 await expect(nseButton).toHaveText('View NSE price');
 await nseButton.click();
 // Opening the quote must stay in the current page; only the explicit
 // "Open on NSE in new tab" link may create another tab.
 expect(page.context().pages()).toHaveLength(1);
 const nseDialog=page.locator('#stockNseDialog');
 await expect(nseDialog).toBeVisible();
 await expect(nseDialog.locator('#stockNseDialogTitle')).toContainText('IOL Chemicals & Pharmaceuticals');
 await expect(nseDialog.locator('.stock-nse-embed-fallback')).toBeVisible();
 await expect(nseDialog).toContainText('NSE restricts its quote pages from being displayed inside other websites');
 await expect(nseDialog.locator('#stockNseNewTab')).toHaveAttribute('href',/nseindia\.com\/get-quotes\/equity\?symbol=IOLCP/);
 await nseDialog.getByRole('button',{name:'Close NSE quote'}).click();
 await expect(nseDialog).not.toBeVisible();
 await expect(page.locator('#stockPerformanceList .market-quote-widget')).toHaveCount(0);
 await expect(page.locator('#money-stock-performance')).toBeVisible();
});test('Money Analyzer submenu remains usable on iPad portrait and landscape widths',async({page})=>{
 for(const [width,height] of [[768,1024],[834,1194],[1024,1366],[1194,834],[1366,1024]]){
  await page.setViewportSize({width,height});
  await page.goto('http://127.0.0.1:8000/#home');
  await page.evaluate(()=>document.fonts.ready);
  const menu=page.locator('#menuToggle');
  const money=page.locator('#sectionLinks [data-menu-page="money"]');
  if(await menu.isVisible() && await menu.getAttribute('aria-expanded')!=='true') await menu.click();
  await expect(money).toBeVisible();
  if(await money.getAttribute('aria-expanded')!=='true') await money.click();
  const submenu=page.locator('#menu-submenu-money');
  await expect(submenu).toBeVisible();
  await submenu.locator('[data-subnav-target="money-watchlist"]').click();
  await expect(page.locator('#money')).toBeVisible();
  await expect(submenu).toBeVisible();
  await expect(money).toHaveAttribute('aria-expanded','true');
  const bounds=await submenu.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x+bounds.width).toBeLessThanOrEqual(width+1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 }
});

test('reader-entered NSE prices calculate and persist the return against published article reference price',async({page})=>{
 await page.route('**/data/stock-performance.json',async route=>{
  const response=await route.fetch();
  const data=await response.json();
  const record=data.records.find(r=>r.symbol==='IOLCP');
  record.suggestedPrice=100;
  record.suggestedPriceDate=record.researchDate;
  await route.fulfill({response,body:JSON.stringify(data)});
 });
 await page.setViewportSize({width:390,height:850});
 await page.goto('http://127.0.0.1:8000/#money');
 const first=page.locator('.stock-performance-card[data-stock-symbol="IOLCP"]');
 await expect(first).toContainText('₹100.00');
 const nseButton=first.getByRole('button',{name:'View NSE price'});
 await expect(nseButton).toBeVisible();
 await nseButton.click();
 const nseDialog=page.locator('#stockNseDialog');
 await expect(nseDialog).toBeVisible();
 await expect(nseDialog.locator('#stockNseNewTab')).toHaveAttribute('href',/nseindia\.com\/get-quotes\/equity\?symbol=IOLCP/);
 await expect(nseDialog.locator('#stockNseNewTab')).toHaveAttribute('target','_blank');
 await nseDialog.getByRole('button',{name:'Close NSE quote'}).click();
 await expect(nseDialog).not.toBeVisible();
 await first.locator('[data-current-price="IOLCP"]').fill('112.50');
 await first.locator('[data-current-date="IOLCP"]').fill('2026-12-16');
 await first.locator('[data-save-stock="IOLCP"]').click();
 await expect(first).toContainText('+12.50%');
 await expect(first).toContainText('₹12.50');
 await expect(first).toContainText('Price date');
 await expect(page.locator('#stockPositiveCount')).toHaveText('1');
 await expect(page.locator('#stockUpdatedCount')).toHaveText('1');
 await page.reload();
 await expect(page.locator('.stock-performance-card[data-stock-symbol="IOLCP"]').locator('[data-current-price="IOLCP"]')).toHaveValue('112.5');
});test('laptop and tablet header dropdown submenus remain visible below header until outside click or Escape',async({page})=>{
 for(const [width,height] of [[1024,768],[1280,800],[1440,900]]){
  await page.setViewportSize({width,height});
  await page.goto('http://127.0.0.1:8000/#home');
  await page.evaluate(()=>document.fonts.ready);
  const headerBox=await page.locator('#siteHeader').boundingBox();
  const moneyBtn=page.locator('#sectionLinks [data-menu-page="money"]');
  await moneyBtn.click();
  const submenu=page.locator('#menu-submenu-money');
  await expect(moneyBtn).toHaveAttribute('aria-expanded','true');
  await expect(submenu).toBeVisible();
  const subBox=await submenu.boundingBox();
  expect(subBox).not.toBeNull();
  expect(subBox.height).toBeGreaterThan(80);
  expect(subBox.y).toBeGreaterThanOrEqual(headerBox.y+headerBox.height-2);
  expect(subBox.x).toBeGreaterThanOrEqual(0);
  expect(subBox.x+subBox.width).toBeLessThanOrEqual(width+1);
  await page.locator('#home h1').click();
  await expect(moneyBtn).toHaveAttribute('aria-expanded','false');
  await expect(submenu).toBeHidden();
  const blogsBtn=page.locator('#sectionLinks [data-menu-page="blogs"]');
  await blogsBtn.click();
  const blogsSub=page.locator('#menu-submenu-blogs');
  await expect(blogsSub).toBeVisible();
  const blogsBox=await blogsSub.boundingBox();
  expect(blogsBox.x+blogsBox.width).toBeLessThanOrEqual(width+1);
  await page.keyboard.press('Escape');
  await expect(blogsBtn).toHaveAttribute('aria-expanded','false');
 }
});


test('published stock watchlist switches between full list and a selected publication date',async({page})=>{
 await page.setViewportSize({width:390,height:850});
 await page.goto('http://127.0.0.1:8000/#money');
 const cards=page.locator('#stockPerformanceList .stock-performance-card');
 await expect(cards).toHaveCount(16);
 await page.locator('#stockWatchlistView').selectOption('date');
 await expect(page.locator('#stockWatchlistDateWrap')).toBeVisible();
 await page.locator('#stockWatchlistDate').selectOption('2026-12-17');
 await expect(cards).toHaveCount(2);
 await expect(page.locator('#stockPerformanceList')).toContainText('Lotus Eye Hospital and Institute');
 await expect(page.locator('#stockPerformanceList')).toContainText('Paradeep Phosphates Limited');
 await expect(page.locator('#stockWatchlistViewStatus')).toContainText('2 stocks published on');
 await page.locator('#stockWatchlistView').selectOption('all');
 await expect(page.locator('#stockWatchlistDateWrap')).toBeHidden();
 await expect(cards).toHaveCount(16);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});


test('17 December Lotus Eye and Paradeep research appears in the Blogs date edition',async({page})=>{
 await page.setViewportSize({width:390,height:850});
 await page.goto('http://127.0.0.1:8000/#blogs');
 const blog=page.locator('#blogList');
 await expect(blog).toContainText('Articles for');
 await expect(blog).toContainText('17 December 2026');
 await expect(blog).toContainText('Two Very Different Setups: Lotus Eye Hospital and Paradeep Phosphates');
 await expect(blog).toContainText('₹94.59');
 await expect(blog).toContainText('₹152.00');
 await expect(blog).toContainText('Level 1 fundamental checkpoint');
 await expect(blog).toContainText('Rabi 2026–27');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});
