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
