// Run with node _checks/ai-tip.cjs. Route every request locally and fake the clipboard.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const origin = 'https://mt-site.test';

async function offline(route) {
  const request = route.request();
  const url = new URL(request.url());
  if (request.method() !== 'GET') return route.abort();
  if (url.origin === origin) {
    const file = path.resolve(root, url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (file.startsWith(root + path.sep) && fs.existsSync(file))
      return route.fulfill({ path: file, headers: { 'Content-Security-Policy': "connect-src 'none'; form-action 'none'" } });
  }
  if (url.hostname === 'www.gstatic.com' && url.pathname.endsWith('/firebase-app-compat.js'))
    return route.fulfill({ path: path.join(__dirname, 'preview-bt.js') });
  if (['www.gstatic.com', 'gc.zgo.at'].includes(url.hostname))
    return route.fulfill({ contentType: 'text/javascript', body: '' });
  return route.abort();
}

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(4500);
  await page.route('**/*', offline);
  await page.addInitScript(() => {
    window.writes = [];
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(text) {
        if (window.denyCopy) throw new DOMException('Denied', 'NotAllowedError');
        window.writes.push(text);
      }
    } });
    document.execCommand = () => false;
  });
  const tip = page.locator('#ai-tip');
  const copy = page.locator('#ai-copy');
  await page.goto(origin + '/?rate=43.21&ref=private-ref#numbers');
  assert(await tip.isVisible());
  await page.locator('#spending').fill('9123456789');
  assert.deepEqual(await page.evaluate(() => window.writes), []);
  await copy.click();
  const attachment = page.locator('#ai-status a[download="montana2028.md"]');
  assert.equal(await attachment.getAttribute('href'), 'montana2028.md');
  const [text] = await page.evaluate(() => window.writes);
  assert.match(text, /^Read the full Montana 2028 plan at https:\/\/montana2028\.com\/montana2028\.md\./);
  const markdownLink = tip.getByRole('link', { name: 'Full plan (.md)' });
  assert.equal(await markdownLink.getAttribute('href'), 'montana2028.md');
  const markdown = fs.readFileSync(path.join(root, 'montana2028.md'), 'utf8');
  assert.match(markdown, /^<!-- proposal: overview -->\r?\n# Montana 2028/);
  for (const section of ['summary', 'cost-of-living', 'law-and-order', 'paying-for-montana']) {
    assert(markdown.includes('<!-- proposal: ' + section + ' -->'));
  }
  assert.doesNotMatch(text, /mt-site\.test|private-ref|43\.21|#numbers|9,?123,?456,?789/);
  await page.locator('#ai-dismiss').click();
  assert(await tip.isHidden());
  await page.goto(origin + '/housing.html?ref=private-ref#new-construction');
  assert(await tip.isHidden(), 'Dismissal should persist across pages');
  await page.locator('footer #ai-reopen').click();
  assert(await tip.isVisible());
  await page.evaluate(() => { window.denyCopy = true; });
  await copy.click();
  const manual = page.locator('textarea#ai-prompt[readonly]');
  await manual.waitFor({ state: 'visible' });
  assert(await attachment.isVisible());
  const fallback = await manual.inputValue();
  assert(fallback.includes('https://montana2028.com/housing.html'));
  assert(fallback.includes('https://montana2028.com/montana2028.md'));
  assert.doesNotMatch(fallback, /mt-site\.test|private-ref|#new-construction/);
  assert.deepEqual(await page.evaluate(() => window.writes), []);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('footer a[href="ai/"]').click();
  await page.waitForURL(origin + '/ai/');
  assert(await page.locator('header a[href="../summary.html"]').isVisible());
  assert.equal(await page.getByRole('link', { name: 'Download Markdown' }).getAttribute('download'), '');
  for (const href of await page.locator('a[href]').evaluateAll(links => links.map(a => a.href))) {
    const url = new URL(href);
    if (url.origin !== origin) continue;
    assert(fs.existsSync(path.join(root, url.pathname)), 'Missing local link ' + href);
  }
  const configCopy = page.locator('.config button');
  for (const file of ['/my tools/montana2028.py', 'C:\\AI tools\\montana2028.py']) {
    await page.locator('#script-path').fill(file);
    await configCopy.click();
    const json = await page.evaluate(() => window.writes.at(-1));
    assert.deepEqual(JSON.parse(json).mcpServers.montana2028, {command:'uv', args:['run', file]});
  }
  await page.evaluate(() => { window.denyCopy = true; });
  await configCopy.click();
  assert.equal(await page.evaluate(() => getSelection().toString()), await page.locator('#json').textContent());
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  await page.close();
  console.log('PASS', width, 'AI tip, clean prompt, dismissal, footer reopen, MCP config and manual copy');
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'] });
  try {
    for (const width of [1280, 320]) await check(browser, width);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
