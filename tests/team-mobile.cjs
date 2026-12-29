const assert = require('node:assert/strict');
const http = require('node:http');
const { chromium, webkit } = require('playwright');

async function mobile(t, width = 390, password) {
  const { localSessionApp } = await import('../sessions/local.mjs');
  const app = await localSessionApp(':memory:', password);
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
  const tls = Boolean(password && process.env.PADEL_WEBKIT);
  const site = tls ? await require('./https-loopback.cjs')(t, origin) : origin;
  async function open(url = site) {
    const p = await browser.newPage({
      ignoreHTTPSErrors: tls,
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
module.exports = { mobile, fits };
