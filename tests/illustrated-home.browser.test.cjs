const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');

test('illustrated home: keyboard, all formats, EN/mobile, offline assets and existing-client upgrade',{timeout:90000},async t=>{
  const root=path.join(__dirname,'..');
  const worker=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  const kocArtwork=fs.readFileSync(path.join(root,'assets/mode-koc.svg'),'utf8');
  const legacyArtwork=kocArtwork.replace('</svg>','<text x="437" y="241">4</text></svg>');
  let browser,ctx;
  let legacy=true;
  const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
    try{
      let body;
      if(pathname==='/sw.js')body=legacy?worker.replace('v420-settings1','v34-duo-cards1').replace("'./poll-player-cards.js', ",''):worker;
      else if(pathname==='/assets/mode-koc.svg'&&legacy)body=legacyArtwork;
      else body=fs.readFileSync(file);
      res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
    }catch{res.writeHead(404).end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{
    if(ctx)await ctx.close();
    if(browser)await browser.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  });
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});
  ctx=await browser.newContext({viewport:{width:1280,height:900}});
  const page=await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const origin='http://127.0.0.1:'+server.address().port;
  await page.goto(origin);
  // Production registers on HTTPS. Localhost is a secure test context; register
  // explicitly here to exercise the real worker without weakening that guard.
  await page.evaluate(()=>navigator.serviceWorker.register('./sw.js'));
  console.log('Illustrated home: browser loaded and offline worker registered.');
  await page.waitForFunction(()=>[...document.querySelectorAll('.mode-illustration')].every(img=>img.complete&&img.naturalWidth>0));
  const screenshotDir=process.env.PADEL_SCREENSHOT_DIR;
  if(screenshotDir){fs.mkdirSync(screenshotDir,{recursive:true});await page.screenshot({path:path.join(screenshotDir,'desktop-home.png'),fullPage:true});}
  assert.equal(await page.locator('.mode-illustration').count(),4);
  const art=await (await ctx.request.get(origin+'/assets/mode-americano.svg')).text();
  assert.ok(art.includes('26–6'),'illustrated score is a point score, never a clock');
  assert.equal(await page.locator('[data-i18n="homeAmericanoName"]').innerText(),'Americano / Toss met klassement');
  assert.match(await page.locator('[data-i18n="homeAmericanoDescDetail"]').innerText(),/individueel klassement/);
  assert.match(await page.locator('[data-i18n="teamDesc"]').innerText(),/vaste koppels/);
  const splitNl=await (await ctx.request.get(origin+'/assets/mode-split.svg')).text();
  const splitEn=await (await ctx.request.get(origin+'/assets/mode-split-en.svg')).text();
  assert.match(splitNl,/<text[^>]*>Groep<\/text><text[^>]*>Zilver<\/text>.*<text[^>]*>Groep<\/text><text[^>]*>Goud<\/text>/);
  assert.match(splitEn,/<text[^>]*>Group<\/text><text[^>]*>Silver<\/text>.*<text[^>]*>Group<\/text><text[^>]*>Gold<\/text>/);
  assert.match(splitNl,/<text[^>]*>Platina<\/text><text[^>]*>Optioneel<\/text>/);
  assert.match(splitEn,/<text[^>]*>Platinum<\/text><text[^>]*>Optional<\/text>/);
  for(const art of [splitNl,splitEn]){
    assert.equal((art.match(/<use href="#court"/g)||[]).length,3);
    assert.match(art,/stroke-dasharray=/);
  }
  assert.equal(await page.locator('.format-btn[data-format=team] img').getAttribute('src'),'./assets/mode-team.svg');
  await page.locator('.format-btn[data-format="toss"]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#panel0').isVisible(),false);
  assert.match(await page.locator('#formatMark img').getAttribute('src'),/mode-toss\.svg$/);
  await page.locator('#mastheadBack').click();
  for(const [mode,asset]of [['koc','koc'],['americano','americano'],['team','team']]){
    await page.locator('.format-btn[data-format="'+mode+'"]').click();
    assert.equal(await page.locator('#panel0').isVisible(),false);
    assert.equal(await page.locator('#brandEyebrow').isVisible(),true);
    assert.match(await page.locator('#formatMark img').getAttribute('src'),new RegExp('mode-'+asset+'\\.svg$'));
    if(screenshotDir&&mode==='koc')await page.screenshot({path:path.join(screenshotDir,'desktop-koc.png'),fullPage:true});
    await page.locator('#mastheadBack').click();
  }
  await page.locator('[data-lang="en"]').click();
  assert.equal(await page.locator('#modeHomeTitle').innerText(),'What shall we play?');
  assert.equal(await page.locator('[data-i18n="homeAmericanoAction"]').innerText(),'Choose Americano');
  assert.equal(await page.locator('.format-btn[data-format=team] img').getAttribute('src'),'./assets/mode-team.svg');
  assert.equal(await page.locator('[data-i18n="homeAmericanoName"]').innerText(),'Americano / Toss with standings');
  assert.match(await page.locator('[data-i18n="homeAmericanoDescDetail"]').innerText(),/individual standings/);
  assert.match(await page.locator('[data-i18n="teamDesc"]').innerText(),/same partner/);
  const splitCard=page.locator('.format-btn[data-format="team"]');
  await page.locator('.format-btn[data-format=toss]').click();await page.locator('#severalGroups').click();
  assert.equal(await page.locator('#formatMark img').getAttribute('src'),'./assets/mode-split-en.svg');
  await page.locator('[data-lang="nl"]').click();
  assert.equal(await page.locator('#formatMark img').getAttribute('src'),'./assets/mode-split.svg');
  await page.locator('#mastheadBack').click();
  await page.locator('.format-btn[data-format=team] img').evaluate(img=>img.decode());
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:900});
    if(screenshotDir&&width===390)await page.screenshot({path:path.join(screenshotDir,'mobile-home.png'),fullPage:true});
    if(screenshotDir&&[320,1280].includes(width))await splitCard.screenshot({path:path.join(screenshotDir,'split-groups-'+width+'.png')});
    const artworkScale=await page.locator('.format-btn[data-format=team] img').evaluate(img=>{
      const style=getComputedStyle(img);
      const width=img.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
      const height=img.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
      return Math.min(width/430,height/405);
    });
    if (width >= 681) {
      await page.evaluate(()=>document.fonts.ready);
      const descriptions = await page.locator('.mode-home .fb-desc').evaluateAll(nodes =>
        nodes.map(node => ({ top: node.getBoundingClientRect().top, width: node.clientWidth })));
      for (const [left, right] of [[0, 1], [2, 3]]) {
        assert.ok(Math.abs(descriptions[left].top - descriptions[right].top) < 1);
        assert.equal(descriptions[left].width, descriptions[right].width);
      }
    }
    assert.ok(artworkScale>0.20,'team illustration stays visible');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'home fits '+width+'px');
    await page.locator('.format-btn[data-format="koc"]').click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'selected-format header fits '+width+'px');
    await page.locator('#mastheadBack').click();
  }
  await page.evaluate(()=>navigator.serviceWorker.ready);
  console.log('Illustrated home: keyboard, modes, languages and responsive layouts passed.');
  await page.waitForFunction(async()=>!!navigator.serviceWorker.controller&&(await caches.keys()).includes('padel-toss-americano-v34-duo-cards1'));
  const previousArtwork=await page.evaluate(async()=>{
    const cache=await caches.open('padel-toss-americano-v34-duo-cards1');
    return (await cache.match('./assets/mode-koc.svg')).text();
  });
  assert.match(previousArtwork,/<text\b[^>]*>4<\/text>/);
  await page.evaluate(()=>localStorage.setItem('visual-upgrade-check','keep-this-session'));
  legacy=false;
  await page.evaluate(async()=>{
    const reg=await navigator.serviceWorker.getRegistration();
    const activated=new Promise((resolve,reject)=>reg.addEventListener('updatefound',()=>{
      const next=reg.installing;
      const check=()=>{if(next.state==='activated')resolve();else if(next.state==='redundant')reject(new Error('Worker installation failed'));};
      next.addEventListener('statechange',check);check();
    },{once:true}));
    await reg.update();await activated;
  });
  await page.waitForFunction(async()=>{const keys=await caches.keys();return keys.includes('padel-toss-americano-v420-settings1')&&!keys.includes('padel-toss-americano-v34-duo-cards1');});
  assert.equal(await page.evaluate(()=>localStorage.getItem('visual-upgrade-check')),'keep-this-session');
  console.log('Illustrated home: existing-client cache upgrade preserved local storage.');
  const shell=await page.evaluate(async()=>{const c=await caches.open('padel-toss-americano-v420-settings1');return (await c.keys()).map(r=>new URL(r.url).pathname);});
  console.log('Updated offline cache paths:',JSON.stringify(shell));
  assert.ok(shell.includes('/poll-player-cards.js'),'player cards are available offline');
  for(const file of ['court-clock.js','court-clock.css','vendor/howler.core.min.js','vendor/ui.js','vendor/inter.woff2','planner-ui.js','team-ui.js','tournament.js','assets/mode-team.svg','ranking.js','session-admin.js','schedule-document.js','visual-theme.css','assets/mode-toss.svg','assets/mode-koc.svg','assets/mode-americano.svg','assets/mode-split.svg','assets/mode-split-en.svg'])assert.ok(shell.includes('/'+file),file+' is ready before client takeover');
  await ctx.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  if(await page.locator('#resumeContinue').isVisible())await page.locator('#resumeContinue').click();
  if(!await page.locator('#panel0').isVisible())await page.locator('#mastheadBack').click();
  await page.waitForFunction(()=>[...document.querySelectorAll('.mode-illustration')].every(img=>img.complete&&img.naturalWidth>0));
  assert.equal(await page.locator('.format-btn').first().evaluate(el=>getComputedStyle(el).display),'grid','the illustrated stylesheet must work offline');
  assert.equal(await page.locator('#panel0').isVisible(),true);
  const offlineArtwork=await page.evaluate(async()=>(await fetch('./assets/mode-koc.svg')).text());
  assert.equal(offlineArtwork,kocArtwork);
  assert.doesNotMatch(offlineArtwork,/<text\b[^>]*>4<\/text>/);
  for(const [lang,asset,expected] of [['nl','mode-split.svg',splitNl],['en','mode-split-en.svg',splitEn]]){
    await page.locator('[data-lang="'+lang+'"]').click();
    const source='./assets/'+asset;
    await page.locator('.format-btn[data-format=toss]').click();await page.locator('#severalGroups').click();
    assert.equal(await page.locator('#formatMark img').getAttribute('src'),source);await page.locator('#mastheadBack').click();
    const actual=await page.evaluate(async url=>(await fetch(url)).text(),source);
    assert.equal(actual,expected);
  }
  await page.locator('.format-btn[data-format="americano"]').click();
  await page.waitForFunction(()=>{const img=document.querySelector('#formatMark img');return img&&img.complete&&img.naturalWidth>0;});
  assert.equal(await page.locator('#brandEyebrow').isVisible(),true);
  await page.locator('[data-lang="en"]').click();
  await page.getByRole('button',{name:'Names',exact:true}).click();
  await page.locator('#generateBtn').click();
  assert.equal(await page.locator('#metaStrip').textContent(),'8 players · 2 courts · 7 rounds');
  assert.deepEqual(errors,[]);
  console.log('Illustrated home: offline artwork and selected-format header passed.');
});
