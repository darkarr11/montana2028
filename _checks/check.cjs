// Serve the checkout directly from files, use an in-memory Firebase fixture, and
// block network connections, form posts, service workers and background lookups.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const stub = fs.readFileSync(path.join(__dirname, 'preview-bt.js'), 'utf8');
const origin = 'https://mt-site.test';
const home = origin + '/';
const pages = fs.readdirSync(root).filter(f => f.endsWith('.html')).map(f => f.slice(0, -5));
const billIndex = 'bills/index';
const drafts = fs.readdirSync(path.join(root, 'bills')).filter(f => /^\d+-.*\.html$/.test(f)).map(f => 'bills/' + f.slice(0, -5));
const reading = ['crazies', 'ethicism'];
const topics = pages.filter(slug => !['index','summary',...reading,'cost-of-living','paying-for-montana','law-and-order'].includes(slug));
const hasComments = slug => slug === 'summary' || reading.includes(slug) || topics.includes(slug);
const acts = ['montana-works-act', 'montana-transparency-act'];
const addedIssues = ['gig-economy','public-safety','localalert','training-academy','montana-channel','public-shaming','lifecare'];
const story = ['bill', 'deal', 'numbers', 'pays', 'ask'];
const linkGraph = new Map();
const scripts = new Set(), errors = [];
const json = process.argv.includes('--json'), blabsOnly = process.argv.includes('--blabs-only');
const checks = [];
function log(...args) { if (!json) console.log(...args); }
const url = page => page === 'index' ? home : page === billIndex ? home + 'bills/' : home + page + '.html';
const localFile = pathname => decodeURIComponent(pathname.slice(1)) + (pathname.endsWith('/') ? 'index.html' : '');
function offline(route) {
  const req = route.request(), u = new URL(req.url());
  if (req.method() === 'GET') {
    if (u.origin === origin) {
      const file = path.resolve(root, localFile(u.pathname));
      if (u.pathname === '/favicon.ico' && !fs.existsSync(file)) return route.fulfill({status:204});
      if (file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        const headers = {'Content-Security-Policy':"connect-src 'none'; form-action 'none'; object-src 'none'"};
        return route.fulfill({path:file, headers});
      }
    }
    if (u.origin === 'https://www.gstatic.com' && /^\/firebasejs\/[^/]+\/firebase-(app|auth|firestore)-compat\.js$/.test(u.pathname)) {
      scripts.add(path.basename(u.pathname));
      return route.fulfill({contentType:'text/javascript', body:u.pathname.endsWith('firebase-app-compat.js') ? stub : ''});
    }
    if (u.origin === 'https://gc.zgo.at' && u.pathname === '/count.js')
      return route.fulfill({contentType:'text/javascript', body:''});
  }
  errors.push('Unexpected request blocked ' + req.method() + ' ' + u.href);
  return route.abort();
}

const legislationLink = (page, area) => page.locator(area).getByRole('link', {name: /draft legislation/i});
async function openMenu(page) {
  const toggle = page.locator('#toggle-nav[aria-expanded="false"]');
  if (await toggle.isVisible()) await toggle.click();
}

async function inspect(page, slug, width) {
  const draft = drafts.includes(slug);
  const prefix = slug.startsWith('bills/') ? '../' : '';
  await page.goto(url(slug));
  const info = await page.evaluate(async () => {
    await document.fonts.ready;
    const policy = document.querySelector('#policy');
    return {
      fixture: window.montanaPreview === true,
      flag: document.querySelector('header.mast .wordmark img[src$="banner.jpg"]')?.alt,
      mastHeight: document.querySelector('header.mast')?.offsetHeight,
      ids: [...document.querySelectorAll('[id]')].map(el => el.id),
      links: [...document.links].map(a => a.href),
      key: policy?.dataset.doc,
      guide: document.querySelector('.bt-guide a[href="https://blabbertree.com/"]')?.textContent.trim().toLowerCase() === 'powered by blabbertree',
      classified: [...document.querySelectorAll('.proposal-list a')].map(el => el.getAttribute('href')),
      directory: [...document.querySelectorAll('#issues li a')].map(el => el.getAttribute('href')),
      blab: document.querySelectorAll('.m28-blab-btn').length,
      comment: document.querySelector('#policy-comments .policy-comment-form')?.closest('[data-doc]')?.dataset.doc,
      overflow: document.documentElement.scrollWidth - innerWidth,
      images: [...document.images].filter(im => im.loading !== 'lazy' && !im.naturalWidth).map(im => im.src),
      tables: [...document.querySelectorAll('main table')].filter(t => t.getClientRects().length &&
        (t.getBoundingClientRect().left < -1 || t.getBoundingClientRect().right > innerWidth + 1)).map(t => t.outerHTML.slice(0,120)),
      h1: document.querySelector('h1')?.innerText.trim(),
      heading: document.title
    };
  });
  const where = slug + ' at ' + width + 'px';
  assert.equal(await page.locator('#ai-tip, #ai-copy, #ai-prompt, #ai-reopen, script[src*="ai-tip.js"]').count(), 0, where + ' AI prompt should be absent');
  assert.equal(info.flag, 'Montana 2028', where + ' needs the Montana flag header');
  assert(info.mastHeight > 0 && info.mastHeight <= 72, where + ' header overlaps anchor offset');
  assert(info.h1 && info.heading, where + ' needs a title and heading');
  assert(info.overflow <= 1, where + ' page overflows by ' + info.overflow + 'px');
  assert.deepEqual(info.images, [], where + ' broken images');
  assert.deepEqual(info.tables, [], where + ' table outside viewport');
  assert.equal(info.ids.length, new Set(info.ids).size, where + ' duplicate IDs ' + info.ids.filter((id,i) => info.ids.indexOf(id) !== i));
  assert(info.guide, where + ' missing Blabbertree credit');
  if (slug === billIndex) {
    assert(!info.fixture && !info.blab && !info.comment, where + ' discussion belongs on individual drafts');
    assert.equal(await page.locator('#policy-comments, script[src*="blab.js"]').count(), 0);
    const titles = await page.locator('#draft-list a[href$=".html"]:visible').evaluateAll(links =>
      links.filter(a => /^\d+-/.test(a.getAttribute('href')) && a.innerText.trim()).map(a => a.href));
    assert.deepEqual(titles.sort(), drafts.map(url).sort(), where + ' list every draft once by title');
  } else {
    assert(info.fixture, where + ' Firebase stub not installed');
    assert.equal(info.blab, 1, where + ' missing selection control');
    const key = draft ? 'draft_' + slug.slice(6, 8) : slug === 'index' ? 'home' : slug.replaceAll('-', '_');
    assert.equal(info.key, 'montana2028_' + key, where + ' discussion key');
    if (draft || hasComments(slug)) assert.equal(info.comment, info.key, where + ' comment form');
  }
  if (draft) {
    assert.match(await page.locator('.status').innerText(), /Working draft · Not filed/);
    assert.equal(await page.locator('.measure-text table').count(), 1);
    if (slug === 'bills/34-montana-lifecare-act') {
      assert.equal(await page.locator('.measure-text p[id^="section-"] strong:first-child').count(), 22);
      assert.equal(await page.locator('#open-questions-for-public-debate ~ ol > li').count(), 12);
      assert.equal(await page.locator('#crosswalk-to-live-page-headings + table tbody tr').count(), 8);
      assert.equal(await page.locator('#drafting-notes ~ p').count(), 8);
      assert.match(await page.locator('#section-7-2-e').innerText(), /paid directly/);
      assert.match(await page.locator('.measure-text').innerText(), /Sections 13 and 14 regarding advance publication/);
    } else {
      assert.equal(await page.locator('.measure-text #open-decisions-and-counsel-review').count(), 1);
      assert.equal(await page.locator('.measure-text #fiscal-and-implementation-checks').count(), 1);
    }
  } else if (topics.includes(slug)) {
    assert(await page.locator('.bill-links > p a[href^="bills/"]').isVisible(), where + ' missing draft');
    const more = page.locator('.bill-links details');
    if (await more.count()) {
      await more.locator('summary').click();
      assert(await more.locator('a').first().isVisible());
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
  }
  const quote = page.locator('header .crazy-link');
  assert(await quote.isVisible(), where + ' needs a visible link to the quote');
  assert.equal(await quote.innerText(), 'Are You Crazy?');
  if (slug === 'crazies') {
    assert.equal(await quote.getAttribute('aria-current'), 'page');
    assert(await page.locator('blockquote').innerText().then(t => t.includes('Here’s to the crazy ones.')));
    assert(await page.locator('#ethicism a[href="ethicism.html"][data-goatcounter-click="ethicism-from-crazies"]').isVisible());
  } else {
    assert.equal(await quote.getAttribute('href'), prefix + 'crazies.html');
    assert.equal(await quote.getAttribute('data-goatcounter-click'), 'are-you-crazy');
  }
  if (slug !== 'summary') {
    const summary = page.locator('header a[href="' + prefix + 'summary.html"]');
    assert(await summary.isVisible(), where + ' needs a visible summary link');
  }
  if (slug === 'index') {
    for (const name of reading) {
      const link = page.locator('#issues a[href="' + name + '.html"]');
      assert(await link.isVisible(), where + ' missing reading link for ' + name);
      assert.equal(await link.getAttribute('data-goatcounter-click'), name + '-from-proposals');
    }
  }
  await openMenu(page);
  for (const area of ['header #page-nav', 'footer.end']) {
    const link = legislationLink(page, area);
    assert(await link.isVisible(), where + ' missing Draft legislation in ' + area);
    assert.equal(await link.evaluate(a => a.href), url(billIndex), where + ' Draft legislation destination in ' + area);
    const box = await link.boundingBox();
    assert(box.x >= -1 && box.x + box.width <= width + 1, where + ' Draft legislation outside viewport in ' + area);
  }
  if (width === 1280) linkGraph.set(slug + '.html', {ids:new Set(info.ids), links:info.links,directory:info.directory,classified:info.classified});
}

function checkLinks() {
  const edges = new Map();
  let total = 0;
  for (const [from, info] of linkGraph) {
    edges.set(from, new Set());
    for (const link of info.links) {
      const u = new URL(link);
      if (![origin, 'https://montana2028.com', 'https://www.montana2028.com'].includes(u.origin)) continue;
      const file = localFile(u.pathname);
      assert(fs.existsSync(path.join(root, file)), from + ' missing local file ' + link);
      if (linkGraph.has(file)) {
        edges.get(from).add(file);
        if (u.hash) assert(linkGraph.get(file).ids.has(decodeURIComponent(u.hash.slice(1))), from + ' missing fragment ' + link);
      }
      total++;
    }
  }
  const directory = linkGraph.get('index.html').directory;
  assert.deepEqual(directory.slice().sort(), topics.map(t=>t+'.html').sort(), 'List each proposal once on the homepage');
  const sections = ['cost-of-living','paying-for-montana','law-and-order'].map(s => s + '.html');
  for (const group of sections) assert(edges.get('index.html').has(group), 'Link to ' + group);
  const classified = sections.flatMap(file => linkGraph.get(file).classified);
  assert.deepEqual(classified.sort(), directory.slice().sort(), 'Each topic belongs under one section graphic');
  const seen = new Set(['index.html']);
  for (const from of seen) for (const to of edges.get(from)) seen.add(to);
  const missing = topics.filter(t => !seen.has(t + '.html'));
  assert.deepEqual(missing, [], 'Orphaned proposals');
  assert(seen.has(billIndex + '.html'), 'Draft legislation not reachable from the homepage');
  const linked = new Set(topics.flatMap(t => [...edges.get(t + '.html')]).filter(link => link.startsWith('bills/') && link !== billIndex + '.html'));
  assert.deepEqual([...linked].sort(), drafts.map(d => d + '.html').sort(), 'Every draft must be linked from a proposal');
  log('PASS', total, 'internal links and all', topics.length, 'proposals reachable from the homepage.');
}

async function navigation(page) {
  await page.goto(home);
  const order = await page.evaluate(ids => [...document.querySelectorAll('[id]')].map(n => n.id).filter(id => ids.includes(id)), story);
  assert.deepEqual(order, story, 'Homepage reading order');
  for (const id of [...story, 'issues', 'how', 'questions']) {
    const selector = 'a[href$="#' + id + '"]';
    const menu = page.locator('header :is(button[aria-expanded=false],details:not([open]) > summary):visible').first();
    if (await page.locator('header ' + selector).count() || story.includes(id)) {
      const nav = page.locator('header ' + selector + ':visible, nav ' + selector + ':visible').first();
      if (!await nav.isVisible() && await menu.isVisible()) await menu.click();
      const anchor = await nav.isVisible() ? nav : page.locator(selector + ':visible').first();
      if (await anchor.isVisible()) await anchor.click();
      else {
        assert(!story.includes(id), 'Missing homepage link #' + id);
        await page.goto(home + '#' + id);
      }
    } else {
      // Some anchors are only linked from the articles.
      const anchor = page.locator(selector + ':visible').first();
      if (await anchor.isVisible()) await anchor.click();
      else await page.goto(home + '#' + id);
    }
    await page.waitForURL(u => u.hash === '#' + id && ['/', '/index.html'].includes(u.pathname));
    await page.waitForFunction(hash => {
      const target = document.getElementById(hash);
      if (!target) return false;
      const rect = target.getBoundingClientRect();
      return rect.top >= -2 && rect.top < innerHeight && rect.bottom >= 0;
    }, id);
    if (id === 'questions') {
      const answers = page.locator('#questions details');
      assert(await answers.count() > 0, 'Questions should include answers');
      for (const answer of await answers.all()) {
        await answer.locator('summary').click();
        assert(await answer.locator('p').first().isVisible(), 'Question should expand');
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Answer overflows');
      }
    }
    if (id === 'numbers') {
      const field = page.locator('input#property-tax');
      await page.waitForFunction(() => {
        const el = document.querySelector('input#property-tax');
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight && document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2) === el;
      });
      assert(await field.isEditable(), 'First household input is not editable');
    }
  }
}

async function connections(page) {
  await page.goto(home);
  const opening = page.locator('.opening');
  assert.equal(await opening.locator('h1').innerText(), 'Who runs Montana?');
  const copy = (await opening.innerText()).replace(/\s+/g, ' ');
  assert(copy.includes('Who runs your life?'));
  assert(copy.includes('The freedom to build the life you want in Montana and the ability to afford it.'));
  const chart = page.locator('#connections');
  const selected = chart.locator('button[data-route][aria-pressed="true"]');
  const panel = chart.locator('.connection-story[data-route]:visible');
  assert.equal(await selected.getAttribute('data-route'), 'tax');
  for (const route of ['tax', 'rent', 'work', 'learn', 'say']) {
    await chart.locator('button[data-route="' + route + '"]').click();
    assert.equal(await selected.getAttribute('data-route'), route);
    assert.equal(await panel.getAttribute('data-route'), route);
    assert(await panel.locator('a[href]:visible').count() >= 2, route + ' needs proposal links');
    const art = await panel.locator('svg use').evaluateAll(nodes => nodes.map(el => el.getBBox().width));
    assert(art.length === 2 && art.every(w => w > 75), route + ' diagrams failed to load');
    const toggle = panel.locator('input[type="checkbox"][role="switch"]');
    for (const on of [true, false]) {
      if (!on) await toggle.press('Space');
      assert.equal(await toggle.isChecked(), on, route + ' switch');
      assert.equal(await panel.locator('.when-yes').isVisible(), on, route + ' outcome');
      assert.equal(await panel.locator('.when-no').isVisible(), !on, route + ' alternate outcome');
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route + ' overflows');
    }
    await toggle.press('Space');
  }
  await chart.locator('button[data-route="tax"]').click();
  assert.equal(await panel.getAttribute('data-route'), 'tax');
  assert(await panel.locator('.when-yes').isVisible());

  // A link to a Blab on a hidden outcome should open both the story and that outcome.
  const app = '**/firebase-app-compat.js';
  const example = {
    docKey:'montana2028_home', sectionId:'policy', name:'Test', text:'Offline discussion',
    anchor:{exact:'Your rent could stay exactly the same', prefix:'', suffix:''}
  };
  const seed = route => route.fulfill({contentType:'text/javascript',
    body:stub + "\nfirebase.firestore().collection('blabs').doc('preview-rent').set(" + JSON.stringify(example) + ");"});
  await page.route(app, seed);
  try {
    await page.goto(home + 'index.html#blab=preview-rent');
    await page.locator('.m28-panel.open .m28-body').filter({hasText:example.text}).waitFor();
    assert.equal(await selected.getAttribute('data-route'), 'rent');
    assert(await panel.locator('.when-no mark.m28-hl').isVisible());
  } finally { await page.unroute(app, seed); }
}

async function billDirectoryNavigation(page) {
  await page.goto(home);
  await openMenu(page);
  await legislationLink(page, 'header #page-nav').click();
  await page.waitForURL(url(billIndex));
  const search = page.getByRole('searchbox');
  const results = page.locator('#draft-list li:visible');
  await search.fill('07');
  assert.equal(await results.count(), 1);
  assert.match(await results.locator('h2').innerText(), /Flux Tax/);
  await search.fill('Flux Tax');
  assert(await results.count() > 1, 'Find companion drafts by proposal');
  await search.fill('unknown title');
  assert.equal(await results.count(), 0);
  assert.match(await page.locator('search output').innerText(), /No matches/);
  await search.fill('');
  assert.equal(await results.count(), drafts.length);
  const first = page.locator('#draft-list a[href="' + path.basename(drafts[0]) + '.html"]');
  await first.click();
  await page.waitForURL(url(drafts[0]));
  await legislationLink(page, 'footer.end').click();
  await page.waitForURL(url(billIndex));
  await page.goto(home + '#issues');
  await legislationLink(page, '#issues').click();
  await page.waitForURL(url(billIndex));
}

async function actNavigation(page) {
  await page.goto(home + '#issues');
  for (const slug of acts) {
    await page.locator('#issues a[href="' + slug + '.html"]').click();
    await page.waitForURL(url(slug));
    const draft = page.locator('#policy a[href="https://blabbertree.com/tree.html?doc=' + slug + '"]').first();
    assert(await draft.isVisible(), slug + ' needs a link to its original bill');
    const menu = page.locator('#toggle-nav');
    if (await menu.isVisible()) await menu.click();
    await page.locator('header a[href="index.html#issues"]').click();
    await page.waitForURL(home + 'index.html#issues');
  }
}

async function assignment(page) {
  await page.goto(home);
  assert.match(await page.locator('.deadline').innerText(), /It’s a deadline/);
  await page.locator('.opening a[href="#ask"]').click();
  await page.waitForURL(home + '#ask');
  const copy = page.locator('#copy-assignment');
  const message = await page.locator('#assignment').textContent();
  assert(message.includes('by 2028'));
  assert(message.includes('What year will I get my last property tax bill?'));
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(text) {
        if (window.sentText) throw new Error('Clipboard denied');
        window.sentText = text;
      }
    } });
  });
  await copy.click();
  assert.equal(await page.evaluate(() => window.sentText), message);
  await copy.click();
  assert.equal(await page.locator('#manual-message[readonly]').inputValue(), message);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function summary(page) {
  await page.goto(home);
  await page.locator('header .plan-link').click();
  await page.waitForURL(url('summary'));
  const canonical = 'https://montana2028.com/summary.html';
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      async writeText(text) {
        if (window.copied) throw new Error('Clipboard denied');
        window.copied = text;
      }
    } });
    window.print = () => { window.printRequested = true; };
  });
  await page.locator('#copy-plan').click();
  assert.equal(await page.evaluate(() => window.copied), canonical);
  await page.locator('#copy-plan').click();
  assert.equal(await page.locator('#copy-status input').inputValue(), canonical);
  await page.locator('#print-plan').click();
  assert(await page.evaluate(() => window.printRequested), 'Print button');
  await page.emulateMedia({media:'print'});
  try {
    assert(await page.locator('.print-address').isVisible());
    for (const selector of ['.summary-tools', '#policy-comments', '.mast'])
      assert(await page.locator(selector).isHidden(), 'Print should exclude ' + selector);
  } finally { await page.emulateMedia({media:'screen'}); }
}

async function bookmarks(page) {
  for (const [hash, slug] of [
    ['property-tax','property-tax'],['flux-tax','flux-tax'],['budget','paying-down-debt'],
    ['cost-of-living','cost-of-living'],['law-and-order','law-and-order'],['judicial-overhaul','law-and-order'],
    ['paying-for-montana','paying-for-montana']
  ]) {
    await page.goto(home + '#' + hash, {waitUntil:'commit'});
    await page.waitForURL(url(slug));
  }
}

// Accept display rounding to whole dollars or cents. Check numbers rather than copy.
async function amounts(page, expected, label) {
  const text = (await page.locator('#results').innerText()).replace(/,/g,'');
  assert.doesNotMatch(text, /\b(?:NaN|Infinity|undefined)\b/, label);
  const displayed = [...text.matchAll(/\$\s*([\d]+(?:\.\d+)?)/g)].map(m => Number(m[1]));
  for (const value of expected)
    assert(displayed.some(n => Math.abs(n - value) <= 0.50), label + ' missing $' + value + ' on page');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), label + ' overflows viewport');
}
async function numbers(page) {
  await page.goto(home + '#numbers');
  const field = id => page.locator('input#' + id);
  for (const [id, amount] of Object.entries({'property-tax':3600, 'income-tax':2800, spending:6000})) {
    assert.equal(Number((await field(id).inputValue()).replace(/,/g,'')), amount, 'Example value for ' + id);
    assert(await field(id).evaluate(el => el.labels.length || el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')), 'Missing label ' + id);
  }
  await amounts(page, [6400, 1359, 5041, 6400/.2265], 'Household example');
  await field('spending').fill('40000');
  await amounts(page, [9060, 2660], 'Household pays more');
  await field('spending').fill('0');
  await field('property-tax').fill('0');
  await field('income-tax').fill('3125');
  await amounts(page, [3125, 3125/.2265], 'Renter, zero taxable purchases');
  await field('income-tax').fill('0');
  await amounts(page, [0], 'All zero');
  await field('spending').fill('1000');
  await field('rate').fill('11.25');
  await amounts(page, [112.5], 'Custom rate');
  await field('rate').fill('-1');
  assert(await page.locator('#input-error').isVisible(), 'Negative rate must be rejected');
  await page.locator('#restore').click();
  await amounts(page, [6400, 1359, 5041, 6400/.2265], 'Reset household');
  await page.goto(url('flux-tax') + '#calculator');
  const rate = page.locator('#needed-rate');
  assert.equal(await rate.textContent(), '22.65%', 'State base rate');
  assert.equal(await page.locator('#to-debt').textContent(), '$71.5 million');
  assert.equal(await page.locator('#other-savings').textContent(), '$0', 'No assumed additional savings');
  await page.locator('details:has(#debt) > summary').click();
  await page.locator('#prevention').selectOption('off');
  assert.equal(await page.locator('#ai-net').textContent(), '$0', 'Pilot excluded');
  await page.locator('#prevention').selectOption('10');
  assert.notEqual(await page.locator('#ai-net').textContent(), '$0', 'Separate pilot estimate');
  await page.locator('#debt').fill('0');
  assert.equal(await rate.textContent(), '22.33%', 'Export share used for services');
  assert.equal(await page.locator('#to-debt').textContent(), '$0');
  await page.locator('#debt').fill('100');
  for (const [id, value, expected] of [
    ['corporate-share','100','24.12%'],
    ['business-sales','1000','23.06%']
  ]) {
    await page.locator('#' + id).fill(value);
    assert.equal(await rate.textContent(), expected, 'State ' + id);
  }
  await page.locator('#budget-controls [type=reset]').click();
  await page.waitForFunction(() => document.querySelector('#needed-rate').textContent === '22.65%');
  await page.locator('#savings').fill('500');
  assert.equal(await rate.textContent(), '20.36%', 'State savings');
  const transfer = page.locator('a[href*="rate="][href$="#numbers"]').first();
  assert(await transfer.isVisible(), 'State to household scenario link');
  assert.equal(Number(new URL(await transfer.getAttribute('href'), page.url()).searchParams.get('rate')), 20.36);
  await transfer.click();
  await page.waitForURL(u => u.hash === '#numbers' && Number(u.searchParams.get('rate')) === 20.36);
  await amounts(page, [6000*.2036, 6400-6000*.2036, 6400/.2036], 'State rate applied to household');
  await page.goto(url('flux-tax') + '?plan=primary#calculator');
  assert(await page.locator('input[value=primary]').isChecked());
  assert.equal(await rate.textContent(), '2.72%', 'Primary residence comparison');
  assert(await page.locator('#apply-rate').isHidden() && await page.locator('#apply-case').isHidden() && await page.locator('#household-rate').isHidden(),
    'A property-only rate cannot replace both household taxes');
  await page.goto(url('housing') + '#rent');
  const cut = field('rent-cut');
  assert.equal(await cut.inputValue(), '150', 'Default rent reduction');
  for (const [amount, rent, gain] of [[150,'$1,650',150],[0,'$1,800',300],[100,'$1,700',200],[300,'$1,500',0]]) {
    if (amount !== 150) await cut.fill(String(amount));
    assert.deepEqual(await page.locator('#new-rent, #owner-rent, #tenant-gain, #owner-gain').allTextContents(),
      [rent, rent, '$' + amount, '$' + gain], 'Monthly rent cut of $' + amount);
    assert.equal(await cut.getAttribute('aria-valuetext'), '$' + amount + ' off the monthly rent');
  }
}

async function fluxHousehold(page) {
  await page.goto(url('flux-tax') + '#calculator');
  const relief = page.locator('#federal-relief');
  const combined = page.locator('#combined-difference');
  const state = page.locator('#difference');
  const needed = page.locator('#needed-rate');
  const checkCombined = async amount => {
    assert(await combined.isVisible(), 'Show a combined result for valid amounts');
    assert((await combined.innerText()).includes('$' + amount.toLocaleString('en-US')), 'Combined change of $' + amount);
  };
  await amounts(page, [6400, 1359, 5041, 6400/.2265], 'Flux page matches the homepage');
  const collapsed = page.locator('details:not([open]):has(#federal-relief) > summary');
  if (await collapsed.count()) await collapsed.click();
  assert.equal(await relief.inputValue(), '0', 'No federal relief assumed');
  await relief.fill('1000');
  await checkCombined(6041);
  assert.match(await state.innerText(), /\$5,041/);
  assert.equal(await needed.textContent(), '22.65%', 'Federal relief stays out of the state budget');
  await page.locator('#property-tax').fill('0');
  assert.match(await state.innerText(), /\$1,441/);
  await checkCombined(2441);
  await page.locator('#property-tax').fill('3600');
  await page.locator('#spending').fill('30000');
  assert.match(await state.innerText(), /\$395 more/);
  await checkCombined(605);
  await relief.fill('-1');
  assert(await combined.isHidden() && await state.isVisible(), 'Invalid federal amount affects only the combined result');
  await relief.fill('1000');
  await page.locator('#rate').fill('101');
  assert(await page.locator('#results').isHidden() && await combined.isHidden(), 'Invalid rate hides both results');
  await page.locator('#restore').click();
  assert.equal(await relief.inputValue(), '0', 'Reset also clears federal relief');
  await amounts(page, [6400, 1359, 5041], 'Reset Flux example');
  await page.locator('#spending').fill('10000');
  await relief.fill('1000');
  await page.locator('#savings').fill('500');
  await page.locator('#apply-rate').click();
  await page.waitForURL(url('flux-tax') + '#numbers');
  assert.equal(await page.locator('#rate').inputValue(), '20.36');
  assert.equal(await page.locator('#spending').inputValue(), '10000');
  assert.equal(await relief.inputValue(), '1000');
  await amounts(page, [6400, 2036, 4364], 'Apply the state rate to the current household');
  await checkCombined(5364);
  for (const [example, rate, debt] of [
    ['services','17.75%','$0'], ['debt','20.36%','$571.5 million'],
    ['drop','25.17%','$71.5 million'], ['cuts','20.36%','$71.5 million'], ['base','22.65%','$71.5 million']
  ]) {
    await page.locator('[data-case="' + example + '"]').click();
    assert.equal(await needed.innerText(), rate, example + ' statewide estimate');
    assert.equal(await page.locator('#to-debt').innerText(), debt, example + ' debt allocation');
    assert.equal(await page.locator('#rate').inputValue(), '20.36', 'Changing the state example leaves personal inputs intact');
  }
  await page.locator('#apply-case').click();
  await checkCombined(5135);
}

async function voluntaryFunding(page) {
  await page.goto(home + '#issues');
  await page.locator('#issues a[href="voluntary-funding.html"]').click();
  await page.waitForURL(url('voluntary-funding'));
  const demo = page.locator('#funding-demo');
  const cap = demo.locator('#funding-cap');
  const workshop = demo.locator('#pledge-workshop');
  const library = demo.locator('#pledge-library');
  const deadline = demo.locator('#funding-close');
  async function checkDeadline(due, offset) {
    await deadline.click();
    assert.equal(await page.locator('#funding-due').innerText(), due, 'Collect only fully funded pledges');
    assert.equal(await page.locator('#funding-offset').innerText(), offset, 'Only renewals replace existing tax spending');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Deadline results overflow');
    await deadline.click();
  }
  assert.equal(await cap.inputValue(), '500');
  await workshop.fill('50');
  await checkDeadline('$50', '$0');
  await workshop.fill('0');
  await library.fill('250');
  await checkDeadline('$250', '$20,000,000');
  await cap.selectOption('100');
  assert(Number(await library.inputValue()) <= 100, 'Lower cap must apply to existing pledges');
  await checkDeadline('$0', '$0');
}

async function channelAds(page) {
  await page.goto(url('montana-channel') + '#earnings');
  const demo = page.locator('#ad-demo');
  const net = demo.locator('#net-ads');
  const count = demo.locator('#ad-count');
  const price = demo.locator('#ad-price');
  assert(await demo.isVisible());
  const cost = demo.locator('#ad-cost');
  const extra = demo.locator('#ad-extra');
  assert.equal(await net.textContent(), '$60,000 left before any split');
  assert.match(await demo.locator('#break-even-ads').textContent(), /No new costs/);
  await cost.selectOption('2060');
  assert.equal(await net.textContent(), '$57,940 left before any split');
  assert.match(await demo.locator('#break-even-ads').textContent(), /at least 3 spots/);
  await count.fill('2');
  assert.equal(await net.textContent(), '$60 short');
  await count.fill('3');
  assert.equal(await net.textContent(), '$940 left before any split');
  await extra.fill('3000');
  assert.equal(await net.textContent(), '$2,060 short');
  await cost.selectOption('0');
  assert.equal(await net.textContent(), 'Season breaks even');
  await count.fill('60');
  await price.fill('250');
  await extra.fill('20000');
  assert.equal(await net.textContent(), '$5,000 short');
  assert.match(await demo.locator('#break-even-ads').textContent(), /sold-out season falls \$5,000 short/);
  await count.fill('0');
  assert.equal(await net.textContent(), '$20,000 short');
  await cost.selectOption('2060');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await demo.locator('button[type="reset"]').click();
  await page.waitForFunction(() => document.querySelector('#net-ads').textContent === '$60,000 left before any split');
  assert.equal(await cost.inputValue(), '0');
  assert.equal(await extra.inputValue(), '0');
  assert.equal(await count.inputValue(), '60');
  assert.equal(await price.inputValue(), '1000');
}

async function comment(page, slug) {
  const form = page.locator('.policy-comment-form');
  await form.locator('[name=state]').selectOption('Montana');
  const message = 'Offline ' + slug;
  await form.locator('[name=comment]').fill(message);
  await form.locator('[type=submit]').click();
  const result = await page.locator('.policy-comment').innerText();
  for (const word of [message, 'Montana', 'Anonymous']) assert(result.includes(word), slug + ' simulated general comment missing ' + word);
}
// Replay a fresh Firestore snapshot against the first passage. The second selection
// must stay intact even if existing highlights are updated during a mouse drag.
async function snapshot(page, label) {
  await page.evaluate(async label => {
    if (!window.montanaPreview || location.hostname !== 'mt-site.test') throw Error('Fixture only');
    const topic = document.querySelector('#policy').dataset.doc;
    const db = firebase.firestore().collection('blabs');
    const first = await new Promise(resolve => db.where('docKey','==',topic).onSnapshot(rows => resolve(rows[0].data())));
    const id = 'snapshot' + label;
    await db.doc(id).set({...first, id, text:label, timestamp:first.timestamp + 1});
  }, label);
}
async function mouseSelect(page, p, concurrent, overlapping = false) {
  // Use a DOM range only to measure glyph locations. Chromium creates the actual
  // selection with mouse input. Never force a click through a covered element.
  const pos = await p.evaluate(async (el, overlapping) => {
    el.scrollIntoView({block:'center', behavior:'instant'});
    await Promise.allSettled(document.getAnimations().filter(a => a.effect?.target?.matches('.m28-panel')).map(a => a.finished));
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const r = document.createRange();
    let node;
    while ((node = walk.nextNode())) {
      if (node.parentElement.closest('a,button') || (!overlapping && node.parentElement.closest('mark'))) continue;
      let start, stop;
      for (let i=0; i<node.length; i++) {
        r.setStart(node,i); r.setEnd(node,i+1);
        const rect = r.getBoundingClientRect();
        const y = rect.top + rect.height / 2, x = rect.left + rect.width / 2;
        if (!rect.width || !el.contains(document.elementFromPoint(x,y))) { start = null; continue; }
        if (!start || Math.abs(start.y - y) > 1) start = {x:rect.left + 0.5, y};
        stop = rect.right - 0.5;
        if (stop - start.x > (overlapping ? 100 : 135)) return {...start, stop};
      }
    }
    throw Error('No draggable text on screen: ' + el.innerText.slice(0,40));
  }, overlapping);
  const selected = () => page.evaluate(() => getSelection().toString().trim().replace(/\s+/g,' '));
  const mark = concurrent ? await page.locator('#policy mark.m28-hl').first().elementHandle() : null;
  await page.mouse.move(pos.x, pos.y);
  await page.mouse.down();
  try {
    if (concurrent) {
      assert.equal(await selected(), '', 'Mouse down already had a selection');
      await snapshot(page, 'Mouse down');
      // On the redesign the old DOM must not change while the pointer is down.
      assert(await mark.evaluate(el => el.isConnected), 'Highlight replaced on pointer down');
    }
    await page.mouse.move((pos.x + pos.stop)/2, pos.y, {steps:5});
    if (concurrent) {
      const during = await selected();
      assert(during.length > 2, 'Mouse did not begin selection');
      await snapshot(page, 'During drag');
      assert.equal(await selected(), during, 'Concurrent snapshot cleared selection mid-drag');
    }
    await page.mouse.move(pos.stop, pos.y, {steps:5});
  } finally { await page.mouse.up(); }
  const quote = await selected();
  assert(quote.length > 5, 'Mouse drag failed');
  if (concurrent) {
    await snapshot(page, 'After drag');
    assert.equal(await selected(), quote, 'Concurrent snapshot cleared selection after drag');
  }
  return quote;
}
async function overlappingDrag(page) {
  await page.goto(url('housing'));
  const p = page.locator('#policy p.headline').first();
  await p.evaluate(el => {
    const n = [...el.childNodes].find(child => child.nodeType===Node.TEXT_NODE && child.length > 32);
    el.scrollIntoView({block:'center',behavior:'instant'});
    window.getSelection().setBaseAndExtent(n,0,n,32);
  });
  const panel = page.locator('.m28-panel.open');
  await page.locator('.m28-blab-btn.show').click();
  await panel.locator('.m28-new textarea').fill('Initial');
  await panel.locator('.m28-new .m28-post').click();
  await panel.locator('.m28-body').filter({hasText:'Initial'}).waitFor();
  const oldMark = p.locator('mark.m28-hl').first();
  const selected = await mouseSelect(page, oldMark, true, true);
  await page.locator('.m28-blab-btn.show').click();
  assert.equal(await panel.locator('.m28-quote').textContent(), '“' + selected + '”');
  await panel.locator('.m28-new textarea').fill('Nested selection');
  await panel.locator('.m28-new .m28-post').click();
  await panel.locator('.m28-body').filter({hasText:'Nested selection'}).waitFor();
  await panel.locator('.m28-close').click();
  assert.equal(await p.locator('.m28-badge').count(),2);
}
async function blabs(page, slug, drag) {
  const paragraphs = page.locator('#policy p');
  const passages = await paragraphs.evaluateAll(nodes => nodes.flatMap((p, i) => {
    if (!p.getClientRects().length || p.closest('nav, form, button, .kicker, [data-no-blab], .bt-guide, #issues, .proposal-list, details, .policy-comment-form')) return [];
    // Leave room at the right for the open discussion panel in the desktop test.
    if (innerWidth >= 1000 && p.getBoundingClientRect().left + 160 >= innerWidth - 420) return [];
    const node = [...p.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.data.trim().length >= 27);
    return node ? [{i, quote:node.data.trim().slice(0, 27).trim()}] : [];
  }).slice(0,2));
  assert.equal(passages.length, 2, slug + ' needs two annotatable paragraphs');
  const panel = page.locator('.m28-panel.open');
  for (const [index, {i, quote}] of passages.entries()) {
    const p = paragraphs.nth(i);
    await p.scrollIntoViewIfNeeded();
    const expected = drag ? await mouseSelect(page,p,index === 1) : await p.evaluate((el, text) => {
      const node = [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.data.includes(text));
      const start = node.data.indexOf(text);
      window.getSelection().setBaseAndExtent(node, start, node, start + text.length);
      return text.replace(/\s+/g,' ');
    }, quote);
    await page.locator('.m28-blab-btn.show').click();
    assert.equal(await panel.locator('.m28-quote').textContent(), '“' + expected + '”');
    await panel.locator('.m28-new textarea').fill('Offline ' + i);
    await panel.locator('.m28-new .m28-post').click();
    await panel.locator('.m28-body').filter({hasText:'Offline ' + i}).waitFor();
    if (!drag && index === 0) {
      await panel.locator('.m28-next').click();
      await panel.waitFor({state:'hidden'});
    } else if (drag && index === 0 && page.viewportSize().width >= 1000)
      assert(await panel.isVisible(), 'Expected panel to stay open for the next selection');
    else await panel.locator('.m28-close').click();
  }
  for (const [index,{i}] of passages.entries()) {
    const expected = ['Offline ' + i];
    if (drag && index === 0) expected.push('Mouse down','During drag','After drag');
    const badge = paragraphs.nth(i).locator('.m28-badge[data-count="' + expected.length + '"]');
    await badge.evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
    await badge.click();
    assert.deepEqual((await panel.locator('.m28-body').allTextContents()).sort(), expected.sort());
    await panel.locator('.m28-close').click();
  }
}

async function run() {
  if (!blabsOnly) {
    require('node:child_process').execFileSync(process.execPath,
      [path.join(__dirname, 'export-ai.cjs'), '--check'], {stdio: ['ignore', 'ignore', 'pipe']});
  }
  const browser = await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    const context = await browser.newContext({serviceWorkers:'block', reducedMotion:'reduce'});
    await context.route('**/*', offline);
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    page.on('pageerror', e => errors.push(page.url() + ' ' + e.message));
    async function test(label, check) {
      try { await check(); checks.push({label,ok:true}); }
      catch (e) {
        const reason = e.message.slice(0,550);
        checks.push({label,ok:false,reason});
        errors.push(label + ' ' + reason);
      }
    }
    for (const width of blabsOnly ? [1280,390] : [1280, 768, 390, 320]) {
      const before = errors.length;
      await page.setViewportSize({width, height:844});
      if (!blabsOnly) {
        for (const slug of [...pages, billIndex, ...drafts]) await test(slug + ' ' + width, () => inspect(page, slug, width));
        if (width === 1280) {
          await test('Links', checkLinks);
          await test('Legacy bookmarks', () => bookmarks(page));
        }
        await test('Navigation ' + width, () => navigation(page));
        await test('Draft legislation directory ' + width, () => billDirectoryNavigation(page));
        await test('Proposal connections ' + width, () => connections(page));
        await test('Bill navigation ' + width, () => actNavigation(page));
        await test('Copy legislator message ' + width, () => assignment(page));
        await test('Summary ' + width, () => summary(page));
        await test('Numbers ' + width, () => numbers(page));
        await test('Flux household and federal relief ' + width, () => fluxHousehold(page));
        await test('Montana Channel ad revenue ' + width, () => channelAds(page));
        await test('Voluntary funding ' + width, () => voluntaryFunding(page));
      }
      if ([1280,390].includes(width)) {
        if (width === 1280) await test('Mouse down on previous Housing highlight, panel open + three snapshots', () => overlappingDrag(page));
        for (const slug of ['index','summary','property-tax','housing','flux-tax','paying-down-debt','bounty-hunters','voluntary-funding',...addedIssues,...acts,...reading]) {
          for (const drag of [false,true]) await test((drag ? 'Mouse + snapshots ' : 'Selection ') + slug + ' ' + width, async () => {
            await page.goto(url(slug));
            assert(await page.evaluate(() => window.montanaPreview === true));
            await blabs(page, slug, drag);
            if (!drag && hasComments(slug)) await comment(page, slug);
          });
        }
      }
      log(errors.length === before ? 'PASS' : 'FAIL', width + 'px' +
        (blabsOnly ? '' : ', ' + pages.length + ' pages, ' + drafts.length + ' drafts, anchor navigation, proposal connections, both tax calculators, rent slider, ad revenue and voluntary funding') +
        ([1280,390].includes(width) ? ', repeated Blabs, mouse drag with snapshots and general comments' : ''));
      if (!json && errors.length > before) console.error(errors.slice(before).join('\n'));
    }
    assert.equal(scripts.size, 3, 'Firebase scripts intercepted');
    assert.equal(errors.length, 0, 'Offline errors');
    log('PASS offline, no network or real posts.');
  } finally { await browser.close(); }
}
run().catch(e => {
  if (!json) console.error(e);
  if (!errors.length) errors.push(e.message);
  process.exitCode = 1;
}).finally(() => {
  if (json) console.log(JSON.stringify({ok:!errors.length,checks,errors}, null, 2));
});
