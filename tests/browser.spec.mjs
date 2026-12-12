import {test,expect} from '@playwright/test';
for(const width of [375,768,1440]){
 test('navigation and wallet content at '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.goto('http://127.0.0.1:8000/');
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#news')).toBeHidden();
  async function navigate(id){const toggle=page.locator('#menuToggle');if(await toggle.isVisible()&&await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();await page.locator('#sectionLinks a[href="#'+id+'"]').click();await expect(page.locator('#'+id)).toBeVisible();await expect(page.locator('.editorial-content > section:visible')).toHaveCount(1);await expect(page.locator('#sectionLinks a[href="#'+id+'"]')).toHaveAttribute('aria-current','page');}
  await navigate('news');await expect(page.getByText('The Bottom Line',{exact:true}).first()).toBeVisible();
  await navigate('money');await page.locator('#amount').fill('10000');await page.locator('#essential').fill('3000');await page.locator('#reserve').fill('2000');await page.locator('#analyze').click();await expect(page.locator('#result')).toContainText('5,000');
  await navigate('dil-se');await page.route('https://api.postalpincode.in/**',route=>route.abort());await page.locator('#pin').fill('560064');await expect(page.locator('#postalResult')).toContainText('Yelahanka');
  await page.goBack();await expect(page.locator('#money')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
 });
}

test('mission, footer links and natural bottom placement',async({page})=>{await page.setViewportSize({width:390,height:900});await page.goto('http://127.0.0.1:8000/');await expect(page.locator('#home h1')).toContainText('Real connections');await expect(page.locator('#home')).toContainText('Our vision');await page.locator('#siteFooter a[href="#contact"]').click();await expect(page.locator('#contact')).toBeVisible();await expect(page.locator('.editorial-content > section:visible')).toHaveCount(1);await expect(page.locator('#contact')).toContainText('tracker is public');await expect(page.locator('#contact a.cta')).toHaveAttribute('href','https://github.com/healthymoney/healthymoney.github.io/issues');await page.locator('#siteFooter a[href="#disclaimer"]').first().click();await expect(page.locator('#disclaimer')).toBeVisible();await expect(page.locator('#disclaimer')).toContainText('Investments can lose value');await expect(page.locator('#disclaimer')).toContainText('not a diagnosis');const box=await page.locator('#siteFooter').boundingBox();const docHeight=await page.evaluate(()=>document.documentElement.scrollHeight);expect(Math.abs(box.y+box.height+await page.evaluate(()=>scrollY)-docHeight)).toBeLessThan(3);await page.setViewportSize({width:1440,height:1200});await page.goto('http://127.0.0.1:8000/#contact');await expect(page.locator('#contact')).toBeVisible();expect(await page.evaluate(()=>document.querySelector('footer').getBoundingClientRect().bottom>=innerHeight-2)).toBeTruthy()});
