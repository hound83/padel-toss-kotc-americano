// Verify the Cloudflare release without creating a poll or touching a real signup.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
  const base=process.env.PADEL_POLL_SITE_URL;
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    async function protectedRoute(path){
      const response=await page.request.get(new URL(path,base).href),status=response.status();
      let problem='';
      if(status>=500){
        const matches=(await response.text()).match(/(?:error(?: code)?[: #]*|error-code">)\s*(1\d{3})\b/i);
        problem=' edge '+(matches?.[1]||'unspecified')+' ray '+(response.headers()['cf-ray']||'unspecified');
      }
      assert.equal(status,401,path+' returned '+status+problem);
    }
    let live=false;
    for(let i=0;i<36;i++){
      await page.goto(base);
      if(await page.locator('#appVersion').innerText()==='v4.1.0' && await page.locator('#pollHome').isVisible()){live=true;break;}
      await new Promise(resolve=>setTimeout(resolve,5000));
    }
    assert.ok(live,'the production planner serves 4.0');
    const manage=page.locator('footer .organizer-button');
    const homeBox=await manage.boundingBox();
    assert.ok(homeBox && homeBox.height>=44);
    await page.locator('#pollHome').click();
    assert.equal(await page.locator('nav .brand').innerText(),'Padel Planner');
    await page.getByLabel('Jouw naam',{exact:true}).waitFor();
    assert.equal(await page.getByLabel('Naam van de avond',{exact:true}).inputValue(),'Toss');
    const helpText=async label=>page.locator('#'+await page.getByLabel(label,{exact:true}).getAttribute('aria-describedby')).innerText();
    assert.match(await helpText('Jouw naam'),/Werner V\./);
    assert.equal(await page.getByLabel('Wachtwoord',{exact:true}).getAttribute('minlength'),'6');
    assert.match(await helpText('Wachtwoord'),/Alleen je naam moet uniek zijn/);
    await page.locator('#language').tap();
    await page.getByLabel('Your name',{exact:true}).waitFor();
    assert.match(await helpText('Your name'),/If Werner is taken/);
    assert.match(await helpText('Password'),/Only your name needs to be unique/);
    await page.locator('#language').tap();
    await page.getByRole('link',{name:'Mijn polls openen'}).tap();
    await page.getByRole('heading',{name:'Mijn polls',exact:true}).waitFor();
    await page.getByLabel('Jouw naam',{exact:true}).waitFor();
    await protectedRoute('/api/polls/mine');
    await page.locator('#language').tap();
    await page.getByRole('button',{name:'Open my polls'}).waitFor();
    await page.getByLabel('Your name',{exact:true}).waitFor();
    await page.locator('#language').tap();
    await page.getByRole('link',{name:'Mijn eerste poll aanmaken'}).tap();
    await page.getByLabel('Speelvorm',{exact:true}).waitFor();
    for(const [format,file] of [['toss','toss'],['koc','koc'],['americano','americano'],['team','team'],['splitToss','split']]){
      await page.getByLabel('Speelvorm',{exact:true}).selectOption(format);
      await page.waitForFunction(file=>{const img=document.querySelector('#art');return img.src.endsWith('/mode-'+file+'.svg') && img.complete && img.naturalWidth>0;},file);
    }
    const missing=await page.request.get(new URL('/api/polls/00000000000000',base).href);
    assert.equal(missing.status(),404);assert.deepEqual(await missing.json(),{error:'missing'});
    // Exercise the new public controls against live assets without creating a production registration.
    const writes=[],sample='00000000000000';
    let sampleFormat='toss';
    await page.route('**/api/polls/'+sample,route=>{
      if(route.request().method()!=='GET')writes.push(route.request().method());
      return route.fulfill({json:{id:sample,settings:{title:'Voorbeeldavond',format:sampleFormat,date:'2026-11-24',start:'21:00',end:'23:00',capacity:8},phase:'open',groups:{in:[],wait:[],reserve:[],out:[]}}});
    });
    await page.goto(new URL('/aanmelden/'+sample,base).href);
    await page.getByRole('button',{name:'Mijn inschrijving openen'}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Reactie bevestigen'}).isDisabled(),true);
    await page.getByLabel('Jouw naam',{exact:true}).fill('Voorbeeld');
    await page.getByRole('button',{name:'Ja, ik doe mee'}).tap();
    assert.equal(await page.getByRole('button',{name:'Reactie bevestigen'}).isEnabled(),true);
    await page.getByText('Wie kan mijn inschrijving aanpassen?',{exact:true}).tap();
    await page.getByText(/Pincode vergeten of hulp nodig/).waitFor();
    sampleFormat='koc';await page.reload();
    await page.getByRole('button',{name:'Ja, ik doe mee (actuele rating 8,00 of lager)',exact:true}).tap();
    const rating=page.getByLabel('Jouw actuele rating',{exact:true});
    await rating.fill('8,00');assert.equal(await page.locator('#ratingWarning').isVisible(),false);
    await rating.fill('10,43');await page.getByRole('button',{name:'Toch Ja bevestigen'}).waitFor();
    await page.getByRole('alert').filter({hasText:'Je rating ligt boven 8,00'}).waitFor();
    await page.getByLabel('Mijn voornaam voor deze avond vastleggen met een pincode').check();
    await page.getByText(/Vul je huidige naam en deze pincode in/).waitFor();
    assert.deepEqual(writes,[]);
    const signupBox=await manage.boundingBox();
    assert.ok(signupBox && signupBox.height>=44);
    await manage.tap();
    await page.getByRole('heading',{name:'Avonden beheren',exact:true}).waitFor();
    assert.equal(await page.title(),'Avonden beheren · Padel Planner');
    assert.equal(await page.locator('#phase').isVisible(),false);
    await page.locator('#language').tap();
    await page.getByRole('heading',{name:'Manage events',exact:true}).waitFor();
    assert.equal(await page.title(),'Manage events · Padel Planner');
    await page.locator('#language').tap();
    await page.getByLabel('Algemeen beheerwachtwoord',{exact:true}).waitFor();
    await protectedRoute('/api/polls/hub');
    await protectedRoute('/api/polls/hub/organizers');
    const hubAsset=await page.request.get(new URL('/organizer-hub.js',base).href);
    assert.ok(hubAsset.ok() && (await hubAsset.text()).includes('Organisatoren beheren'));
    const pollAsset=await page.request.get(new URL('/poll.js',base).href);
    assert.ok(pollAsset.ok());
    const pollScript=await pollAsset.text();
    assert.ok(pollScript.includes('Speler verwijderen'));
    assert.doesNotMatch(pollScript,/Alleen na akkoord|Needs approval|groepsoordeel bewaard|Future editions of this format also require my approval/i);
    await page.goto(base);
    await page.locator('.format-btn[data-format=toss]').tap();
    await page.locator('#continueTo2').tap();await page.locator('#generateBtn').tap();
    await page.getByRole('button',{name:'Schema delen'}).filter({visible:true}).tap();
    assert.equal(await page.getByLabel('Speeldatum',{exact:true}).inputValue(),'');
    await page.getByLabel('Jouw naam',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Inplannen en delen'}).waitFor();
    console.log('Cloudflare production serves Padel Planner 4.0, the mode illustrations and the protected organizer dashboard.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
