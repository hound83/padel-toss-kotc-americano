const test = require('node:test');
const assert = require('node:assert/strict');
const {randomBytes} = require('node:crypto');
const {mobile, fits} = require('./team-mobile.cjs');

test('Published Team Mexicano keeps its ID, score links, opening draw and fixed 6-round rest rotation',async t=>{
  const password=randomBytes(18).toString('hex');
  const {open}=await mobile(t,360,password);
  const creator=await open(), origin=new URL(creator.url()).origin;
  await creator.locator('[data-format=team]').tap();
  await creator.getByText('Namen plakken',{exact:true}).first().tap();
  const inputs=creator.locator('dialog[open] textarea');
  for(const [i,group] of ['A','B'].entries()){
    await inputs.nth(i).fill(Array.from({length:9},(_,j)=>group+(j+1)).join('\n'));
  }
  await creator.locator('dialog[open] .v-primary').tap();
  await creator.locator('#teamSetup .v-primary').tap();
  await creator.locator('.v-format').last().tap();
  await creator.locator('#teamRoundSettingsEnabled').check();
  await creator.locator('#teamSetup .v-primary').tap();
  await creator.getByRole('button',{name:'Schema delen'}).last().tap();
  await creator.locator('#shareDate').fill(new Date(Date.now()+86400000).toISOString().slice(0,10));
  await creator.getByLabel('Jouw naam',{exact:true}).fill('Mara');
  await creator.locator('#sharePublish').tap();
  await creator.locator('#shareQr').waitFor();
  await creator.locator('#entryMode').selectOption('group');
  await creator.locator('#entryQr').waitFor();
  const view=await creator.locator('#shareUrl').inputValue(), entry=await creator.locator('#entryUrl').inputValue();
  await creator.close();

  const p=await open(origin+'/beheer');
  await p.getByLabel('Beheerwachtwoord').fill(password);
  await p.getByRole('button',{name:'Inloggen'}).tap();
  await p.getByRole('link',{name:'Open planner'}).tap();
  const summary=p.locator('.v-rest summary');
  await summary.press('Enter');
  const url=p.url();
  assert.match(url,/\/beheer\/sessie\/[a-f0-9-]{36}$/);
  const endpoint=url.replace('/beheer/sessie/','/api/manage/');
  const read=()=>p.evaluate(async path=>(await fetch(path)).json(),endpoint);
  const before=await read();
  const rests=()=>p.locator('.v-rest li span').allTextContents();
  const rotation=await rests();
  assert.equal(rotation.length,6);
  assert.equal(new Set(rotation).size,6);
  assert.equal(rotation[0],before.state.pools[0].rounds[0].resting.join(' & '));
  assert.equal(before.state.roundTimer.play,20);
  await fits(p);
  const viewer=await open(view),guest=await open(entry);
  const name=rotation[1].split(' & ')[0];
  for(const participant of [viewer,guest]){
    await participant.waitForFunction(()=>document.querySelector('#player')?.tomselect);
    await participant.locator('#player').evaluate((select,name)=>select.tomselect.setValue(name),name);
    await participant.locator('#myCourt:visible').waitFor();
    assert.match(await participant.locator('#myCourt').innerText(),/Rust in ronde 2/);
    assert.equal(await participant.locator('#myCourt .my-card strong').last().innerText(),'Rust');
    await fits(participant);
  }
  assert.equal(await viewer.locator('.entry-action').count(),0);
  await guest.locator('.entry-action').first().tap();
  const score=guest.locator('#entryForm input[type=number]');
  await score.first().fill('21');
  await score.last().fill('11');
  await guest.locator('#entrySend').tap();
  await p.waitForFunction(()=>[...document.querySelectorAll('#scheduleRound1 input')].some(i=>i.value==='21'),null,{timeout:16000});
  const fields=p.locator('#scheduleRound1 input[data-key]');
  for(let i=0;i<8;i++)if(!await fields.nth(i).inputValue())await fields.nth(i).fill(i%2?'15':'17');
  const saved=p.waitForResponse(r=>r.url()===endpoint && r.request().method()==='POST' &&
    r.request().postDataJSON().document?.state.pools[0].rounds.length===2 && r.status()===200);
  await p.locator('.v-board .v-primary').tap();
  await saved;
  await p.reload();
  await summary.tap();
  assert.equal(p.url(),url);
  const after=await read();
  assert.deepEqual(after.links,before.links);
  assert.deepEqual(after.state.team,before.state.team);
  assert.deepEqual(after.state.tossPlan,before.state.tossPlan);
  assert.equal(after.state.roundTimer.play,20);
  assert.deepEqual(after.state.viewerIds,before.state.viewerIds);
  assert.deepEqual(await rests(),rotation);
  const [first,second]=after.state.pools[0].rounds;
  assert.deepEqual(first.courts.map(c=>c.ids),before.state.pools[0].rounds[0].courts.map(c=>c.ids));
  assert.equal(second.resting.join(' & '),rotation[1]);
  assert.ok(Object.values(after.state.scores).some(s=>s.t1===21 && s.t2===11));
  await p.locator('[data-lang=en]').tap();
  assert.match(await summary.innerText(),/Rest schedule/);
  assert.deepEqual(await rests(),rotation);
});
