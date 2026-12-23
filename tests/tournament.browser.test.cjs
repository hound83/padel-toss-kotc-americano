const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { chromium, webkit } = require('playwright');

async function mobile(t, width = 390) {
  const { localSessionApp } = await import('../sessions/local.mjs');
  const app = await localSessionApp();
  const server = http.createServer(async (req, res) => {
    const headers = new Headers(req.headers);
    const body = ['GET', 'HEAD'].includes(req.method) ? null : req;
    const response = await app.fetch(
      new Request(origin + req.url, { method: req.method, headers, body, duplex: 'half' }),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  t.after(() => {
    server.closeAllConnections();
    server.close();
    app.close();
  });
  const browser = await (process.env.PADEL_WEBKIT ? webkit : chromium).launch();
  const errors = [];
  t.after(async () => {
    await browser.close();
    assert.deepEqual(errors, []);
  });
  async function open(url = origin) {
    const p = await browser.newPage({
      viewport: { width, height: 844 },
      hasTouch: true,
      isMobile: true,
      locale: 'nl-NL',
    });
    p.setDefaultTimeout(5500);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(url);
    return p;
  }
  return { open };
}
async function fits(p) {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal scrolling');
}
test('Mobile A/B draw, lock, tap swap, substitute, final, sharing and privacy', async (t) => {
  const { open } = await mobile(t);
  const p = await open();
  const tap = (s) => p.locator(s).first().tap();
  await tap('.format-btn[data-format=team]');
  await p.getByText('Namen plakken', { exact: true }).first().tap();
  const input = p.locator('dialog[open] textarea');
  await input.nth(0).fill('Mara\nBram\nJoyce\nPiet');
  await input.nth(1).fill('Lisa\nSara\nTim\nRon');
  await tap('dialog[open] .v-primary');
  await fits(p);
  await tap('#teamSetup .v-primary');
  await tap('.v-lock');
  const names = () => p.locator('.v-partner span').allTextContents();
  const locked = (await names()).slice(0, 2);
  await tap('#teamSetup .v-flex .v-button');
  assert.deepEqual((await names()).slice(0, 2), locked);
  const before = await names();
  await tap('.v-partner[data-slot="3"]');
  assert.ok(await p.locator('.v-partner[data-slot="4"]').isDisabled());
  await tap('.v-partner[data-slot="5"]');
  assert.equal((await names())[3], before[5]);
  await fits(p);
  await tap('.v-advanced summary');
  await tap('.v-advanced .v-choice');
  await tap('dialog[open] .v-option:last-child');
  await tap('#teamSetup .v-primary');
  await fits(p);
  assert.equal(await p.locator('#roundsCol .round-block').count(), 3);
  const scores = p.locator('#roundsCol input[data-key]');
  await scores.nth(0).fill('6');
  await tap('.v-board .v-button');
  const dialog = p.locator('dialog[open]');
  assert.equal(await dialog.locator('input[type=number]').inputValue(), '2');
  await dialog.locator('input[type=text]').fill('Noah');
  await tap('dialog[open] .v-primary');
  assert.ok((await p.locator('#scheduleRound1').innerText()).includes('Mara'));
  assert.ok((await p.locator('#scheduleRound2').innerText()).includes('Noah'));
  for (let i = 1; i < 12; i++) await scores.nth(i).fill(i % 2 ? '3' : '6');
  await tap('.v-board .v-primary');
  assert.equal(await scores.count(), 16);
  await p.waitForTimeout(380);
  await p.reload();
  await tap('#resumeContinue');
  await p.locator('#scheduleRound4').waitFor({ state: 'attached' });
  assert.equal(await scores.nth(0).inputValue(), '6');
  assert.equal(await scores.nth(11).inputValue(), '3');
  await p.getByRole('button', { name: 'Schema delen' }).last().tap();
  await p
    .getByLabel('Speeldatum', { exact: true })
    .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  await p.getByLabel('Jouw naam', { exact: true }).fill('Mara');
  await p.getByRole('button', { name: 'Inplannen en delen' }).tap();
  await p.locator('#shareQr').waitFor();
  const link = await p.locator('#shareUrl').inputValue();
  assert.equal(await p.locator('#ownerQr,#entryQr').count(), 0);
  await tap('#shareQr');
  assert.equal(await p.locator('.v-dialog .v-url').innerText(), link);
  await tap('.v-dialog header button');
  await p.locator('#entryMode').selectOption('group');
  await p.locator('#entryQr').waitFor();
  const guest = await open(await p.locator('#entryUrl').inputValue());
  await guest.locator('#player').selectOption({ label: 'Noah' });
  assert.match(await guest.locator('#myCourt').innerText(), /Mijn baan/);
  assert.match(await guest.locator('#myCourt').innerText(), /ronde 4/);
  await fits(guest);
  await guest.locator('.entry-action').first().tap();
  const entry = guest.locator('#entryForm input[type=number]');
  await entry.nth(0).fill('1');
  await entry.nth(1).fill('5');
  await guest.locator('#entrySend').tap();
  await guest
    .getByText(/Uitslag opgeslagen/)
    .first()
    .waitFor();
  await p.waitForFunction(
    () => [...document.querySelectorAll('#scheduleRound4 input')].some((i) => i.value === '5'),
    null,
    { timeout: 13000 },
  );
  await p.locator('#entryMode').selectOption('personal');
  await p.locator('#entryQr').waitFor({ state: 'detached' });
  await p.locator('#entryUrl:visible').waitFor();
  assert.equal(await p.locator('#entryQr').count(), 0);
});
test('An arrival protects a partly scored Americano and never extends a six-round Toss', async (t) => {
  const { open } = await mobile(t, 360);
  for (const mode of ['americano', 'toss']) {
    const p = await open(),
      tap = (s) => p.locator(s).first().tap();
    await tap('.format-btn[data-format=' + mode + ']');
    await tap('#courtsSelect [data-courts="2"]');
    await p.locator('#playerCountInput').fill('8');
    await tap('#continueTo2');
    await p.locator('#roundsInput').fill('6');
    await tap('#generateBtn');
    const scores = p.locator('#scheduleRound1 input[data-key]');
    if (mode === 'americano') {
      await scores.nth(0).fill('21');
      await scores.nth(1).fill('17');
    }
    const names = () => p.locator('#scheduleRound1 .players').allTextContents();
    const before = await names();
    await tap('#stepsNav [data-step="2"]');
    await tap('#editPlayersBtn');
    const count = p.locator('.es-rounds-input').first();
    if (mode === 'americano') {
      await tap('.es-rounds-minus');
      assert.equal(await count.inputValue(), '1');
    } else await count.fill('5');
    await tap('#editAddBtn');
    await p.locator('#editRosterList .is-new input').last().fill('Late player');
    await tap('#editApplyBtn');
    await p.locator('#panel3.visible').waitFor();
    assert.deepEqual(await names(), before);
    assert.equal(await p.locator('#roundsCol .round-block').count(), 6);
    if (mode === 'americano')
      assert.deepEqual(await scores.evaluateAll((nodes) => nodes.map((i) => i.value)), ['21', '17', '', '']);
    assert.match(await p.locator('#scheduleRound6').innerText(), /Late player/);
    await fits(p);
  }
});

test('Guided KOC substitution keeps the original scores and names in history', async (t) => {
  const { open } = await mobile(t);
  const p = await open();
  await p.locator('.format-btn[data-format=koc]').tap();
  await p.locator('#kocCourtButtons [data-courts="2"]').tap();
  await p.locator('#kocVariant-planner-title').tap();
  await p.locator('#kocRoll').tap();
  assert.match(await p.locator('#kocSub').innerText(),/Invaller vanaf volgende ronde/);
  await p.locator('#kocSub').tap();
  const original = await p.locator('.v-dialog option').first().textContent();
  await p.locator('.v-dialog input').fill('Nora');
  await p.locator('.v-dialog .v-primary').tap();
  const inputs = p.locator('#kocRoundCards [data-koc-round-score]');
  for (let i = 0; i < 4; i++) await inputs.nth(i).fill(i % 2 ? '7' : '9');
  await p.locator('#kocRoundNext').tap();
  assert.ok((await p.locator('#kocRoundCards').innerText()).includes('Nora'));
  assert.ok((await p.locator('#kocRoundHistory').textContent()).includes(original));
  await p.reload();
  await p.locator('#resumeContinue').tap();
  assert.ok((await p.locator('#kocRoundHistory').textContent()).includes(original));
  assert.ok((await p.locator('#kocRoundCards').innerText()).includes('Nora'));
});
test('Team draw on a narrow phone supports keyboard choices, rating input and timing validation', async (t) => {
  const { open } = await mobile(t, 320);
  const p = await open();
  await p.locator('.format-btn[data-format=team]').press('Enter');
  await p.locator('#teamSetup .v-choice').press('Enter');
  await p.getByRole('button', { name: 'Op rating', exact: true }).press('Enter');
  for (let i = 0; i < 4; i++) {
    const row = p.locator('.v-person').nth(i);
    await row
      .locator('input')
      .first()
      .fill('Test ' + (i + 1));
    await row
      .locator('input')
      .last()
      .fill(String(5 + i));
  }
  await p.locator('#teamSetup .v-primary').tap();
  assert.deepEqual(await p.locator('.v-partner span').allTextContents(), ['Test 1', 'Test 4', 'Test 2', 'Test 3']);
  await p.locator('.v-time input[type=time]').last().fill('20:00');
  assert.ok(await p.locator('#teamSetup .v-primary').isDisabled());
  await p.locator('[data-lang=en]').tap();
  await p.locator('.v-time input[type=time]').last().fill('22:00');
  assert.equal(await p.locator('#teamSetup .v-primary').innerText(), 'Create schedule');
  await fits(p);
});

test('Default names, typed edits, paste, duplicate locations and recovery on mobile', async (t) => {
  const { open } = await mobile(t, 320);
  const p = await open();
  await p.locator('.format-btn[data-format=team]').tap();
  const next = p.locator('#teamSetup .v-primary');
  const fields = p.locator('.v-person input:first-child');
  const values = () => fields.evaluateAll((els) => els.map(el => el.value));
  assert.deepEqual(await values(), ['Speler 1','Speler 2','Speler 3','Speler 4']);
  assert.ok(await next.isEnabled());
  const selection = async (field) => field.evaluate(el => new Promise(resolve =>
    requestAnimationFrame(() => resolve(el.selectionEnd - el.selectionStart))));
  await fields.first().tap();
  assert.equal(await selection(fields.first()), 8);
  await p.keyboard.type('Speler 1');
  await fields.nth(1).tap();
  await fields.first().tap();
  assert.equal(await selection(fields.first()), 0, 'a typed default-looking name remains editable');
  await fields.first().fill('Mara');
  await p.locator('.v-list > button').first().tap();
  assert.equal(await fields.nth(2).inputValue(), 'Speler 5');
  await fields.nth(2).tap();
  assert.equal(await selection(fields.nth(2)), 8);
  await p.keyboard.type('Tom');
  assert.equal(await fields.nth(2).inputValue(), 'Tom');
  await p.locator('.v-list > button').last().tap();
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('padel-toss-session-v31-preview'))?.state.team.players.length === 6);
  await p.reload();
  await p.locator('#resumeContinue').tap();
  await fields.last().tap();
  assert.equal(await selection(fields.last()), 8);
  await fields.first().tap();
  assert.equal(await selection(fields.first()), 0);
  await p.getByText('Namen plakken', {exact:true}).first().tap();
  const input = p.locator('dialog[open] textarea');
  await input.first().fill('test\ntest 2\ntest 3\nyup');
  await input.last().fill('Werner\nBas\nTEST\ntest  2\ntest\ntestspeler');
  await p.locator('dialog[open] .v-primary').tap();
  assert.equal(await fields.count(), 12);
  assert.equal(await p.locator('.v-person [aria-invalid=true]').count(), 5);
  const links = p.locator('#teamMessage .duplicate-link');
  assert.deepEqual(await links.allTextContents(), ['test · A3, B3, B5','test 2 · A4, B4']);
  assert.ok(await next.isDisabled());
  await links.first().tap();
  assert.ok(await fields.nth(2).evaluate(el => el === document.activeElement));
  await fields.nth(2).fill('Iris');
  await fields.nth(8).fill('Bert');
  await fields.nth(9).fill('Isa');
  assert.ok(await next.isEnabled());
  assert.equal(await p.locator('.v-person [aria-invalid=true]').count(), 0);
  await fits(p);
  await next.tap();
  assert.equal(await p.locator('.v-pair').count(), 6);
  await p.locator('#teamRoundSettingsEnabled').tap();
  assert.match(await p.locator('.team-clock-duration').innerText(),/min/);
  await next.tap();
  assert.ok(await p.locator('#panel3 [data-round-clock]').first().isVisible());
});

test('Shared clock controls, compact preferences and rules reflect the selected format', async (t) => {
  const { open } = await mobile(t, 390);
  for (const mode of ['toss','americano','koc','team']) {
    const p = await open();
    await p.locator('.format-btn[data-format='+mode+']').tap();
    const rules = p.locator('#playRules');
    await rules.locator('summary').tap();
    if (mode === 'team') {
      assert.match(await rules.innerText(),/3 punten/);
      await p.locator('#teamSetup .v-primary').tap();
    }
    const root = p.locator(mode === 'team' ? '#teamRoundSettings' : mode === 'koc' ? '#kocRoundSettings' : '#roundSettings');
    const card = root.locator('.clock-card');
    const toggle = card.getByRole('switch', {name:'Rondeklok'});
    assert.ok((await card.boundingBox()).height < 64);
    assert.ok((await card.boundingBox()).width >= (await root.boundingBox()).width - 2);
    assert.ok(await card.locator('.clock-fields').isHidden());
    // Chromium can suppress the synthetic keyboard click while a touch tap
    // is still active. Exercise keyboard first, then switch off by touch.
    await toggle.focus();
    await toggle.press('Space');
    assert.ok(await card.locator('.clock-fields').isVisible());
    await toggle.tap();
    await card.locator('.clock-fields').waitFor({state:'hidden'});
    assert.ok(await card.locator('.clock-fields').isHidden());
    if (mode === 'team') {
      await p.locator('#teamSetup .v-primary').tap();
      await p.locator('#panel3.visible').waitFor();
      assert.equal(await p.locator('#roundsCol .round-block').count(), 1);
      const schedule = await p.locator('#roundsCol').innerText();
      for (let i=1; i<=4; i++) assert.ok(schedule.includes('Speler '+i));
    }
    if (mode === 'toss' || mode === 'americano') {
      if (mode === 'toss') {
        assert.match(await rules.innerText(),/Standaard Toss/);
        assert.match(await rules.innerText(),/Americano \/ Toss met klassement/);
      } else {
        await p.locator('#roundSettingsScore').selectOption('games');
        assert.match(await rules.innerText(),/4–3/);
      }
      assert.match(await rules.innerText(),/Competitieve Toss/);
      await p.locator('#continueTo2').tap();
    }
    if (mode !== 'team') {
      const extras = p.locator(mode === 'koc' ? '#kocExtras' : '#tossStartOptions');
      await extras.locator('summary').tap();
      assert.ok((await extras.boundingBox()).height < 700);
      const search = extras.locator('input[type=search]');
      const courts = extras.locator('.toss-court-fields input');
      await courts.first().fill('2');
      assert.equal(await extras.locator('.toss-court-fields input[aria-invalid=true]').count(), 2);
      assert.ok(await p.locator(mode === 'koc' ? '#kocRoll' : '#generateBtn').isDisabled());
      await courts.first().fill('1');
      assert.ok(await p.locator(mode === 'koc' ? '#kocRoll' : '#generateBtn').isEnabled());
      await search.fill('Speler 6');
      const rows = extras.locator('[data-pref-name]:visible');
      assert.equal(await rows.count(), 1);
      await rows.locator('select').selectOption('1');
      await search.fill('no match');
      assert.ok(await extras.locator('.pref-empty').isVisible());
      await search.fill('');
      assert.equal(await rows.nth(5).locator('select').inputValue(), '1');
      await fits(p);
    }
    await p.close();
  }
  const p = await open();
  await p.locator('.format-btn[data-format=toss]').tap();
  await p.locator('#severalGroups').tap();
  await p.locator('#continueTo2').tap();
  const rules = p.locator('#playRules');
  await rules.locator('summary').tap();
  assert.doesNotMatch(await rules.innerText(), /21–17/);
  await p.locator('#beginnerResultsToggle').check();
  assert.match(await rules.innerText(), /Zilver · Competitieve Toss/);
  assert.match(await rules.innerText(), /Goud · Standaard Toss/);
  await p.locator('[data-lang=en]').tap();
  assert.match(await rules.innerText(), /Silver · Competitive Toss/);
  await fits(p);
});

test('The shortest schedule for 96 players on 12 courts fits on a narrow phone and includes every team', async (t) => {
  const { open } = await mobile(t, 320);
  const p = await open();
  await p.locator('.format-btn[data-format=team]').tap();
  await p.getByText('Namen plakken', {exact:true}).first().tap();
  const inputs = p.locator('dialog[open] textarea');
  for (const [i, prefix] of ['A','B'].entries()) {
    await inputs.nth(i).fill(Array.from({length:48}, (_, j) => prefix + (j+1)).join('\n'));
  }
  await p.locator('dialog[open] .v-primary').tap();
  assert.equal(await p.locator('.v-person').count(),96);
  const next = p.locator('#teamSetup .v-primary');
  await next.tap();
  assert.equal(await p.locator('.v-pair').count(),48);
  await p.locator('.v-time input[type=number]').fill('12');
  await p.locator('.v-advanced summary').tap();
  const count = p.locator('.v-settings input[type=number]').last();
  await count.fill('1');
  assert.match(await p.locator('#teamMessage').innerText(),/minstens 2 rondes/);
  assert.ok(await next.isDisabled());
  await count.fill('2');
  await fits(p);
  assert.ok(await next.isEnabled());
  await next.tap();
  await p.locator('#panel3.visible').waitFor();
  assert.equal(await p.locator('#roundsCol .round-block').count(),2);
  const save = await p.waitForFunction(() => {
    const state = JSON.parse(localStorage.getItem('padel-toss-session-v31-preview'))?.state;
    return state?.step === 3 && state.pools[0].rounds;
  });
  const rounds = await save.jsonValue();
  const ids = rounds.flatMap(rd => rd.courts.flatMap(court => court.ids));
  assert.equal(ids.length,48);
  assert.equal(new Set(ids).size,48);
});

test('Pair links and court settings stay compact across screen sizes, languages and filters', async (t) => {
  const { open } = await mobile(t, 1280);
  for (const mode of ['toss', 'americano', 'koc']) {
    const p = await open();
    const koc = mode === 'koc';
    await p.locator('.format-btn[data-format=' + mode + ']').tap();
    if (!koc) {
      await p.locator('#panel1 [data-courts="4"]').tap();
      await p.locator('#continueTo2').tap();
    }
    const roster = p.locator(koc ? '#kocRoster' : '#namesGrid');
    const slots = roster.locator('[data-slot]:visible');
    assert.ok(await slots.count() >= 16);
    assert.equal(await roster.locator('.duo-link:visible').count(), (await slots.count()) / 2);
    assert.equal(await slots.nth(1).locator('.duo-link').count(), 0);
    const panel = p.locator(koc ? '#kocExtras' : '#tossStartOptions');
    await panel.locator('summary').tap();
    const courts = panel.locator('.toss-court-fields input');
    assert.equal(await courts.count(), 4);
    await courts.first().fill('Centercourt Noord');
    const rows = panel.locator('[data-pref-name]:visible');
    const headings = panel.locator('.pref-head:visible');
    const search = panel.locator('input[type=search]');
    for (const lang of ['nl', 'en']) {
      if (lang === 'en') await p.locator('[data-lang=en]').tap();
      assert.equal(await courts.first().inputValue(), 'Centercourt Noord');
      const width = (await courts.first().boundingBox()).width;
      assert.ok(width >= 160);
      if (!koc) {
        for (const id of ['tossStartTime', 'tossRoundMinutes', 'bookingEnd'])
          assert.ok((await p.locator('#' + id).boundingBox()).width < width);
      }
      assert.equal(await headings.count(), 2);
      const positions = await rows.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
      assert.equal(new Set(positions).size, Math.ceil(positions.length / 2));
      await search.fill('1');
      assert.ok((await rows.nth(1).boundingBox()).x > (await rows.first().boundingBox()).x);
      await search.fill('');
    }
    await rows.nth(1).locator('select').selectOption('1');
    for (const width of [960, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      assert.equal(await headings.count(), width >= 960 ? 2 : 1);
      assert.equal(await rows.nth(1).locator('select').inputValue(), '1');
      assert.ok(await panel.locator('.toss-start-grid').evaluate((grid) => grid.scrollWidth <= grid.clientWidth));
      await fits(p);
    }
    await p.close();
  }
});

test('Fixed pairs retain separate court names through count changes and prevent duplicate names', async (t) => {
  const { open } = await mobile(t, 320);
  const p = await open();
  await p.locator('.format-btn[data-format=team]').tap();
  const next = p.locator('#teamSetup .v-primary');
  await next.tap();
  await p.locator('.v-advanced summary').tap();
  const count = p.locator('.v-time input[type=number]');
  const names = p.locator('.v-settings .toss-court-fields input');
  assert.equal(await names.count(), 4);
  await names.first().fill('Centercourt, Noord');
  await names.last().fill('Centercourt, Zuid');
  await count.fill('2');
  assert.equal(await names.count(), 2);
  await count.fill('12');
  assert.equal(await names.count(), 12);
  assert.equal(await names.nth(3).inputValue(), 'Centercourt, Zuid');
  await names.last().fill(' centercourt, noord ');
  assert.equal(await p.locator('.v-settings input[aria-invalid=true]').count(), 2);
  assert.ok(await next.isDisabled());
  await names.last().fill('');
  assert.ok(await next.isDisabled());
  await names.last().fill('12');
  await fits(p);
  await count.fill('2');
  await next.tap();
  assert.match(await p.locator('#roundsCol').innerText(), /Centercourt, Noord/);
});

test('Round clock on two phones shares actions but keeps sound and controls on the organizer', async (t) => {
  const { open } = await mobile(t,390);
  const host=await open();
  await host.locator('.format-btn[data-format=toss]').tap();
  await host.locator('#roundSettingsEnabled').check();
  await host.locator('#roundSettingsPlay').fill('16');
  await host.locator('#roundSettingsPlay').press('Tab');
  const settings=host.locator('#roundSettings .clock-card');
  await settings.locator('.cc-settings summary').tap();
  await settings.locator('[data-clock-pref=tone]').selectOption('low');
  await settings.locator('[data-clock-pref=sound]').check();
  await settings.locator('[data-clock-setting=gap]').selectOption('60');
  await settings.locator('[data-clock-setting=auto]').check();
  await host.locator('#continueTo2').tap();
  await host.locator('#tossStartOptions summary').tap();
  assert.equal(await host.locator('#tossRoundMinutes').inputValue(),'16');
  await host.locator('#tossRoundMinutes').fill('15');
  await host.locator('#generateBtn').tap();
  const clock=host.locator('#panel3 [data-round-clock]');
  assert.equal(await clock.locator('input').inputValue(),'14:00');
  await host.getByRole('button',{name:'Schema delen'}).last().tap();
  await host.getByLabel('Speeldatum',{exact:true}).fill(new Date(Date.now()+86400000).toISOString().slice(0,10));
  await host.getByLabel('Jouw naam',{exact:true}).fill('Mara');
  await host.getByRole('button',{name:'Inplannen en delen'}).tap();
  await host.locator('#shareUrl:visible').waitFor();
  const url=await host.locator('#shareUrl').inputValue();
  await host.keyboard.press('Escape');
  const guest=await open(url);
  const viewer=guest.locator('#viewerClock');
  await viewer.waitFor();
  assert.equal(await viewer.locator('[data-clock-action=start]').count(),0);
  assert.equal(await viewer.locator('[data-clock-pref=sound]').getAttribute('aria-pressed'),'false');
  assert.equal(await viewer.locator('output').innerText(),'14:00');
  const act=key=>clock.locator('[data-clock-action='+key+']').tap();
  await act('start');
  await guest.waitForSelector('#viewerClock[data-phase=play]');
  await act('plus');
  await guest.waitForFunction(()=>document.querySelector('#viewerClock output').textContent.startsWith('14:5'));
  await act('pause');
  await guest.waitForSelector('#viewerClock[data-phase=idle]');
  assert.equal(await viewer.locator('output').innerText(),await clock.locator('output').innerText());
  await guest.setViewportSize({width:320,height:620});
  await fits(guest);
  await viewer.locator('[data-clock-action=expand]').tap();
  await guest.locator('.cc-screen[open]').waitFor();
  assert.equal(await guest.locator('.cc-digits').innerText(),await clock.locator('output').innerText());
  assert.ok(await guest.locator('.cc-digits').evaluate(el=>document.elementFromPoint(innerWidth/2,innerHeight/2).closest('.cc-screen')!==null));
  await guest.locator('.cc-screen button').tap();
  await guest.reload();
  await viewer.waitFor();
  assert.equal(await viewer.locator('output').innerText(),await clock.locator('output').innerText());
  await fits(host);
});

test('Mobile clock shows warnings, plays the decoded signals and releases wake lock',async t=>{
  const {open}=await mobile(t,320);
  const p=await open();
  await p.evaluate(()=>{
    window.events=[];
    Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{async request(){
      events.push('awake');
      return {addEventListener(){},async release(){events.push('released');}};
    }}});
    const play=Howl.prototype.play;
    Howl.prototype.play=function(...args){
      this.once('play',()=>events.push('played'));
      return play.apply(this,args);
    };
  });
  await p.locator('.format-btn[data-format=americano]').tap();
  await p.locator('#roundSettingsEnabled').check();
  await p.locator('#roundSettings [data-clock-pref=sound]').check();
  await p.waitForFunction(()=>events.includes('played'));
  await p.locator('#continueTo2').tap();
  await p.locator('#generateBtn').tap();
  const c=p.locator('#panel3 [data-round-clock]');
  await c.locator('input').fill('01:02');
  await p.evaluate(()=>events.length=0);
  await c.locator('[data-clock-action=start]').tap();
  await p.waitForFunction(()=>events.includes('played'));
  assert.equal(await c.getAttribute('data-phase'),'warning');
  assert.ok(await p.evaluate(()=>events.includes('awake')));
  await c.locator('[data-clock-action=pause]').tap();
  await c.locator('[data-clock-action=reset]').tap();
  await c.locator('input').fill('00:02');
  await p.evaluate(()=>events.length=0);
  await c.locator('[data-clock-action=start]').tap();
  assert.equal(await c.getAttribute('data-phase'),'urgent');
  await p.waitForFunction(()=>events.includes('played'));
  assert.equal(await c.getAttribute('data-phase'),'ended');
  assert.ok(await p.evaluate(()=>events.includes('released')));
  await fits(p);
});

test('Clock, switch and next round agree with the split schedule after reload',async t=>{
  const {open}=await mobile(t,375);
  const p=await open();
  await p.locator('.format-btn[data-format=toss]').tap();
  await p.locator('#severalGroups').tap();
  await p.locator('#roundSettingsEnabled').check();
  await p.locator('#roundSettings .cc-settings summary').tap();
  await p.locator('#roundSettings [data-clock-setting=auto]').check();
  await p.locator('#roundSettings [data-clock-setting=gap]').selectOption('30');
  await p.locator('#continueTo2').tap();
  await p.locator('#generateBtn').tap();
  const clock=p.locator('#panel3 [data-round-clock]');
  assert.equal(await clock.locator('input').inputValue(),'19:30');
  await clock.locator('input').fill('00:02');
  await clock.locator('[data-clock-action=start]').tap();
  await clock.getByText('Wisselen 1',{exact:false}).waitFor();
  await p.evaluate(()=>{const original=Date.now;Date.now=()=>original()+31000;});
  await clock.getByText('Ronde 2',{exact:false}).waitFor();
  assert.equal(await p.locator('#scheduleRoundTools').getAttribute('data-round'),'2');
  await clock.locator('[data-clock-action=pause]').tap();
  const remaining=await clock.locator('output').innerText();
  await p.reload();
  await p.locator('#resumeContinue').tap();
  assert.equal(await clock.locator('output').innerText(),remaining);
  await p.locator('[data-lang=en]').tap();
  assert.match(await clock.locator('.round-clock-title').innerText(),/Round 2 of/);
  assert.equal(await clock.locator('.round-clock-expired').innerText(),'Paused');
  await fits(p);
});
