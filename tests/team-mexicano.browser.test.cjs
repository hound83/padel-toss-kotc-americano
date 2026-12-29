const test = require('node:test');
const assert = require('node:assert/strict');
const { mobile, fits } = require('./team-mobile.cjs');

async function drag(page, source, target) {
  const box = await source.boundingBox(), to = await target.boundingBox();
  const x = box.x + box.width/2, y = box.y + box.height/2;
  const endX = to.x + to.width/2, endY = to.y + to.height/2;
  if (process.env.PADEL_WEBKIT) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(endX, endY, {steps: 10});
    await page.mouse.up();
  } else {
    const client = await page.context().newCDPSession(page);
    const touch = (type, x, y) => client.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{x, y}],
    });
    await touch('touchStart', x, y);
    for(let i=1;i<=8;i++) {
      await touch('touchMove',x+(endX-x)*i/8,y+(endY-y)*i/8);
      await page.waitForTimeout(30);
    }
    await page.waitForTimeout(120);
    await touch('touchEnd');
    await client.detach();
  }
}

test('Drag A/B pairs, undo, resume, swap teams, guard locks and use a single list with the keyboard',async t=>{
  const {open}=await mobile(t,320);
  const p=await open();
  const tap=sel=>p.locator(sel).first().tap();
  await tap('[data-format=team]');
  await tap('.v-build-actions .v-button');
  const free=p.locator('.v-free');
  const grip=i=>free.nth(i).locator('.v-grip');
  await drag(p,grip(0),free.nth(1));
  assert.equal(await free.count(),4);
  await drag(p,grip(0),free.nth(3));
  assert.equal(await free.count(),2);
  assert.ok(await p.locator('#teamSetup .v-primary').isDisabled());
  await tap('.v-made .v-remove');
  assert.equal(await free.count(),4);
  await tap('.v-free');
  assert.ok(await free.nth(1).isDisabled());
  await free.last().tap();
  await p.waitForTimeout(380);
  await p.reload();
  await tap('#resumeContinue');
  assert.equal(await free.count(),2);
  await tap('.v-free');
  await free.last().tap();
  await fits(p);
  await tap('#teamSetup .v-primary');
  const names=()=>p.locator('.v-partner span').allTextContents();
  assert.deepEqual(await names(),['Speler 1','Speler 4','Speler 2','Speler 3']);
  const number=p.locator('.v-team-number');
  await drag(p,number.first(),number.last());
  assert.deepEqual(await names(),['Speler 2','Speler 3','Speler 1','Speler 4']);
  const slot=p.locator('.v-partner');
  await drag(p,slot.nth(0).locator('.v-grip'),slot.nth(2));
  assert.deepEqual(await names(),['Speler 1','Speler 3','Speler 2','Speler 4']);
  await tap('.v-lock');
  await drag(p,number.last(),number.first());
  assert.deepEqual(await names(),['Speler 1','Speler 3','Speler 2','Speler 4']);
  await fits(p);
  await tap('.v-back');
  await tap('#teamSetup .v-choice');
  await p.getByRole('button',{name:'Eén lijst'}).press('Enter');
  await tap('[data-lang=en]');
  await p.getByRole('button',{name:'Pick pairs'}).press('Enter');
  for(const name of ['Speler 1','Speler 3','Speler 2','Speler 4']) {
    await p.locator('.v-free').filter({hasText:name}).press('Enter');
  }
  await tap('#teamSetup .v-primary');
  assert.deepEqual(await names(),['Speler 1','Speler 3','Speler 2','Speler 4']);
  await fits(p);
});

test('Team Mexicano takes shared scores, releases one round at a time and restores the final standings',async t=>{
  const {open}=await mobile(t);
  const p=await open();
  const tap=sel=>p.locator(sel).first().tap();
  await tap('[data-format=team]');
  await p.getByText('Namen plakken',{exact:true}).first().tap();
  const boxes=p.locator('dialog[open] textarea');
  await boxes.first().fill('Mara\nBram\nJoyce\nPiet');
  await boxes.last().fill('Lisa\nSara\nTim\nRon');
  await tap('dialog[open] .v-primary');
  await tap('#teamSetup .v-primary');
  await tap('.v-format:last-child');
  await tap('#teamRoundSettingsEnabled');
  await tap('.v-advanced summary');
  await p.locator('.v-rounds input').last().fill('2');
  await tap('#teamSetup .v-primary');
  await fits(p);
  const scores=p.locator('#roundsCol input[data-key]');
  const next=p.locator('.v-board .v-primary');
  assert.equal(await scores.count(),4);
  assert.ok(await next.isDisabled());
  await p.getByRole('button',{name:'Schema delen'}).last().tap();
  await p.getByLabel('Speeldatum',{exact:true}).fill(new Date(Date.now()+86400000).toISOString().slice(0,10));
  await p.getByLabel('Jouw naam',{exact:true}).fill('Mara');
  await p.getByRole('button',{name:'Inplannen en delen'}).tap();
  await p.locator('#shareQr').waitFor();
  await p.locator('#entryMode').selectOption('group');
  await p.locator('#entryQr').waitFor();
  const guest=await open(await p.locator('#entryUrl').inputValue());
  await tap('#shareClose');
  await guest.locator('#player').selectOption({label:'Mara'});
  assert.match(await guest.locator('#myCourt').innerText(),/Na de uitslagen/);
  await guest.locator('.entry-action').first().tap();
  const input=guest.locator('#entryForm input[type=number]');
  await input.first().fill('21');
  await input.last().fill('11');
  await guest.locator('#entrySend').tap();
  await p.waitForFunction(()=>[...document.querySelectorAll('#scheduleRound1 input')].some(i=>i.value==='21'),null,{timeout:16000});
  for(let i=0;i<4;i++) if(!await scores.nth(i).inputValue())await scores.nth(i).fill(i%2?'14':'18');
  assert.ok(await next.isEnabled());
  assert.match(await p.locator('.v-board').innerText(),/Teamklassement/);
  await next.tap();
  assert.equal(await scores.count(),8);
  await guest.waitForFunction(()=>document.querySelector('#myCourt').innerText.includes('Nu · ronde 2'),null,{timeout:16000});
  await fits(guest);
  for(let i=4;i<8;i++) await scores.nth(i).fill(i%2?'12':'20');
  assert.equal(await next.count(),0);
  assert.match(await p.locator('.v-board').innerText(),/Eindstand/);
  await p.waitForTimeout(800);
  await p.reload();
  if(await p.locator('#resumeContinue').isVisible())await tap('#resumeContinue');
  await p.locator('#scheduleRound2').waitFor();
  assert.match(await p.locator('.v-board').innerText(),/Eindstand/);
});
