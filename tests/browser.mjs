// Run on a static folder or a Pages-compatible URL. No external resources are needed.
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
const url=process.env.ATLAS_URL || pathToFileURL(path.resolve('dist/index.html')).href;
const out=process.env.SCREENSHOT_DIR;
try {
  const page=await browser.newPage({viewport:{width:1440,height:960}});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));});
  page.on('requestfailed',r=>errors.push(r.url().slice(0,160)));
  const shoot=async(name,fullPage=false)=>{
    if(!out)return;
    await fs.promises.mkdir(out,{recursive:true});
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:path.join(out,name+'.png'),fullPage});
  };
  await page.goto(url);
  await page.waitForSelector('.score');
  // First smoke-test the latest snapshot. Numeric regression checks use the fixed survey.
  if (await page.locator('#date').count()) {
    await page.selectOption('#date','2026-09-24');
    await page.waitForFunction(()=>document.querySelector('#date')?.value==='2026-09-24' &&
      window.ATLAS?.date==='2026-09-24' && document.querySelector('.score'));
  }
  const localPreview=process.env.PREVIEW_URL;
  if (localPreview) {
    const hosted=await browser.newPage({viewport:{width:1366,height:850}});
    hosted.on('pageerror',err=>errors.push(err.message));
    hosted.on('requestfailed',r=>errors.push(r.url().slice(0,160)));
    await hosted.goto(localPreview+'#date=2026-09-24&page=network&asn=13335&lang=zh');
    await hosted.waitForSelector('.detail',{timeout:10000});
    assert.match(await hosted.locator('h1').innerText(),/AS13335/);
    await hosted.close();
  }
  const score=async()=>page.locator('.score').innerText();
  assert.equal(await score(),'62.71%');
  assert.equal(await page.locator('.cell').count(),47);
  const desc=page.locator('.desc');
  assert.match(await desc.innerText(),/size-matched control.*1,207,986.*757,516/);
  assert.match(await page.locator('.case-note').innerText(),/1,270,202.*vantage point and protocol/);
  await page.getByText('destination ASes',{exact:true}).first().hover();
  assert.match(await page.locator('#tip').innerText(),/autonomous system/);
  await page.locator('.facts .term').last().click();
  assert.match(await page.locator('#tip').innerText(),/type, length and field values/);
  await page.keyboard.press('Escape');
  await page.locator('.facts .term').last().blur();
  await page.mouse.move(0,0);
  await shoot('overview');
  await shoot('full',true);
  await page.click('[data-action=method]');
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Escape');
  await page.click('[data-action=lang]');
  await page.waitForSelector('html[lang=zh-Hans]');
  assert.match(await desc.innerText(),/等长对照包.*1,207,986.*757,516/);
  await shoot('zh');
  await page.click('[data-action=lang]');
  await page.selectOption('#site','FR');
  await page.selectOption('#proto','icmp');
  await page.selectOption('#size','dst256');
  assert.equal(await score(),(40208*100/170721).toFixed(2)+'%');
  await page.selectOption('#mode','raw');
  assert.equal(await score(),(40681*100/176374).toFixed(2)+'%');
  assert.match(await desc.innerText(),/40,681.*176,374/);
  await shoot('raw');
  assert.equal(await page.locator('.control-line').count(),1);
  await page.selectOption('#family','First');
  assert.equal(await page.inputValue('#mode'),'raw');
  assert.equal(await page.locator('#mode').isDisabled(),true);
  assert.match(await page.locator('.tag').innerText(),/First Frag/);
  await page.selectOption('#family','RH127');
  assert.match(await page.locator('.tag').innerText(),/RH Type 127.*24 B/);
  await page.selectOption('#family','ESP');
  await page.selectOption('#mode','paired');
  assert.match(await desc.innerText(),/nominal-size control/);
  assert.ok((await page.locator('.notice').textContent()).includes('nominal'));
  await page.click('[data-action=reset]');
  await page.click('g.point[data-variant=dst]');
  assert.equal(await score(),'93.91%');
  await page.click('.cell[data-variant=hbh]');
  assert.equal(await page.inputValue('#family'),'HBH');
  await page.selectOption('#family','DST');
  await page.getByRole('heading',{name:'Reachability by destination'}).scrollIntoViewIfNeeded();
  await page.click('[data-action=plus]');
  assert.match(await page.locator('#land').getAttribute('transform'),/scale\(1.6\)/);
  await page.click('[data-action=home]');
  await page.click('nav [data-page=world]');
  await page.waitForSelector('.ranking');
  await shoot('world');
  await page.locator('#map [data-country=BR]').click();
  await page.waitForSelector('.ranking.net');
  await shoot('country');
  assert.match(await page.locator('h1').innerText(),/Brazil/);
  await page.locator('[data-asn].link').first().click();
  await page.waitForSelector('.detail');
  assert.match(await page.locator('h1').innerText(),/^AS\d+/);
  await shoot('detail');
  await page.click('nav [data-page=networks]');
  await page.waitForSelector('.ranking');
  assert.match(await page.locator('[data-sort=controlRate]').innerText(),/Size-matched control\s*\(%\)/);
  assert.ok(!(await page.locator('[data-sort=num]').innerText()).includes('%'));
  await shoot('networks');
  await page.hover('[data-sort=key]');
  assert.match(await page.locator('#tip').innerText(),/Autonomous system number/);
  await page.fill('#search','AS13335');
  assert.equal(await page.locator('.ranking .link').first().textContent(),'AS13335');
  await page.fill('#search','cloudflare');
  assert.ok(await page.locator('.ranking tbody tr').count()>0);
  await page.fill('#search','');
  await page.click('[data-sort=rate]');
  await page.click('[data-turn="1"]');
  await page.selectOption('#min','100');
  await page.selectOption('#cc','DE');
  await page.waitForSelector('.ranking');
  const download=page.waitForEvent('download');
  await page.click('[data-download=table]');
  const file=await download;
  assert.ok(fs.readFileSync(await file.path(),'utf8').includes('2026-09-24'));
  await page.click('nav [data-page=overview]');
  await page.click('[data-action=reset]');
  for(const [width,height] of [[1280,800],[1024,768],[768,1024],[390,844],[360,800]]) {
    await page.setViewportSize({width,height});
    await shoot('screen-'+width,true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), 'overflow at '+width);
  }
  await page.setViewportSize({width:1366,height:900});
  for (const header of ['HBH','DST','AFrag','First','Last','RH2','RH4','RH127','AH','ESP','MH','HIP','Shim6']) {
    await page.selectOption('#family',header);
    assert.equal(await page.inputValue('#family'),header);
    assert.equal(await page.locator('.cell.selected').count(),1);
    assert.equal(await page.locator('body').innerText().then(s=>/undefined|NaN|Infinity/.test(s)),false);
  }
  await page.goto(url+'#date=2026-09-24&page=country&cc=ZZ&variant=frag_first&mode=raw');
  await page.waitForSelector('.detail');
  assert.equal(await page.locator('h1').innerText(),'Unknown location');
  assert.deepEqual(errors,[]);
  console.log('Verified local dashboard, filters, map, country and AS drill-downs, CSV, language switch and responsive layouts.');
} finally { await browser.close(); }
