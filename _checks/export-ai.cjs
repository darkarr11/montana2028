// Run node _checks/export-ai.cjs after editing proposals. --check never writes.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const site = 'https://montana2028.com/';
const sections = ['cost-of-living.html', 'law-and-order.html', 'paying-for-montana.html'];

// A detached document keeps the export independent of scripts, browser state and comments.
function extract({html, url}) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const policy = doc.querySelector('#policy');
  const title = policy.dataset.title;
  const description = doc.querySelector('meta[name="description"]').content;
  const issues = Array.from(doc.querySelectorAll('#issues li a'), a => a.getAttribute('href'));
  const clean = text => text.replace(/\s+/g, ' ').trim();
  const text = node => clean(node.textContent);
  const link = (label, href) => {
    const target = new URL(href, url);
    if (!['https:', 'http:'].includes(target.protocol)) throw Error('Unsupported link on ' + url);
    return '[' + label + '](' + target.href + ')';
  };

  // Keep each article’s closing policy question and the published discussion commitment.
  // General comments and form fields stay outside the exported text.
  const discussion = doc.querySelector('section#how .tag + p');
  if (discussion) policy.append(discussion.cloneNode(true));
  // A text reader gets every path and both sides of each switch, in context.
  for (const button of doc.querySelectorAll('#connections button[data-route]')) {
    const example = doc.getElementById(button.getAttribute('aria-controls'));
    example.querySelector('h3').prepend(text(button) + ' — ');
    example.querySelector('.assumption').prepend('Test this assumption — ');
    example.querySelector('.when-yes h4').prepend('If true — ');
    example.querySelector('.when-no h4').prepend('If false — ');
  }
  doc.querySelectorAll('nav, script, style, form, button, .bt-guide, .back-link, .actions, .jump, .print-address, #how, #policy-comments, a[href="#policy-comments"], #household noscript, a[href^="mailto:"]').forEach(el => el.remove());
  doc.querySelectorAll('br').forEach(el => el.replaceWith(' '));
  doc.querySelectorAll('a[href]').forEach(a => a.replaceWith(link(text(a), a.getAttribute('href'))));
  doc.querySelectorAll('strong, em').forEach(el => {
    const marker = el.tagName === 'STRONG' ? '**' : '*';
    el.replaceWith(marker + text(el) + marker);
  });

  // Keep the example amounts from the HTML defaults, never live or personal values.
  for (const label of doc.querySelectorAll('#household label')) {
    const input = label.querySelector('input');
    const amount = input.getAttribute('value');
    const value = input.id === 'rate' ? amount + '%' : '$' + Number(amount).toLocaleString('en-US');
    label.querySelector('.field').replaceWith(' — ' + value + '. ');
  }

  function table(el) {
    const rows = Array.from(el.rows, row => Array.from(row.cells, cell => text(cell).replaceAll('|', '\\|')));
    if (!el.tHead) rows.unshift(['Item', 'Amount']);
    rows.splice(1, 0, rows[0].map(() => '---'));
    const caption = el.caption ? text(el.caption) + '\n\n' : '';
    return caption + rows.map(row => '| ' + row.join(' | ') + ' |').join('\n');
  }
  function render(node) {
    if (node.nodeType === Node.TEXT_NODE) return text(node);
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    switch (node.tagName) {
      case 'H1': return text(node) === title ? '' : '## ' + text(node);
      case 'H2': return '## ' + text(node);
      case 'H3': case 'SUMMARY': return '### ' + text(node);
      case 'H4': if (node.closest('.connection-story')) return '#### ' + text(node); break;
      case 'DIV': if (node.classList.contains('ask')) return text(node); break;
      case 'P': case 'LABEL': case 'CITE': return text(node);
      case 'TABLE': return table(node);
      case 'DL': return Array.from(node.querySelectorAll('dt'), dt =>
        '- ' + text(dt) + ' — ' + text(dt.nextElementSibling)).join('\n');
      case 'OL': case 'UL':
        if (!node.classList.contains('moves')) return Array.from(node.children, (item, i) =>
          (node.tagName === 'OL' ? (i + 1) + '. ' : '- ') + text(item)).join('\n');
    }
    return Array.from(node.childNodes, render).filter(Boolean).join('\n\n');
  }
  const body = Array.from(doc.querySelectorAll('#policy, #calculator, .bill-links'), render).join('\n\n');
  return {title, description, issues, body};
}

async function main() {
  const browser = await chromium.launch({channel: 'chrome', args: ['--disable-background-networking']});
  const pages = [];
  try {
    const page = await browser.newPage({serviceWorkers: 'block'});
    await page.route('**/*', route => route.abort());
    async function read(slug, file) {
      const html = fs.readFileSync(path.join(root, file), 'utf8');
      const url = slug === 'overview' ? site : site + file;
      const data = await page.evaluate(extract, {html, url});
      assert(data.title && data.body && data.description, 'Missing content in ' + file);
      pages.push({slug, url, ...data});
      return data.issues;
    }
    const files = await read('overview', 'index.html');
    await read('summary', 'summary.html');
    assert(files.length && new Set(files).size === files.length, 'Check the #issues directory');
    for (const file of new Set([...files, ...sections])) {
      assert.match(file, /^[a-z0-9-]+\.html$/, 'Expected a public proposal filename');
      await read(file.slice(0, -5), file);
    }
  } finally { await browser.close(); }

  const full = pages.map(p => '<!-- proposal: ' + p.slug + ' -->\n# ' + p.title +
    '\nSource: ' + p.url + '\n\n' + p.body).join('\n\n') + '\n';
  const index = [
    '# Montana 2028', '',
    '> A public policy platform for Montana. The proposals describe possible changes. Calculator figures are examples and assumptions can change.', '',
    '## Platform', '',
    '- [Overview](' + site + ')',
    '- [Montana 2028 in 2 minutes](' + site + 'summary.html)',
    '- [Draft legislation](' + site + 'bills/)',
    '- [All proposals in one Markdown file](' + site + 'montana2028.md)', '',
    '## Proposals', '',
    ...pages.slice(2).map(p => '- [' + p.title + '](' + p.url + '): ' + p.description), '',
    '## Tools and sources', '',
    '- [Household calculator](' + site + '#numbers)',
    '- [Statewide calculator and assumptions](' + site + 'flux-tax.html#calculator)',
    '- [Revenue workbook and sources](' + site + 'Montana2028-Resource-Revenue.xlsx)',
    '- [AI and MCP setup](' + site + 'ai/)', ''
  ].join('\n');
  const excluded = /#policy-comments|blabbertree|<script|mailto:|[\w.+-]+@[\w.-]+\.\w+|https:\/\/montana2028\.com\/flux-tax\//i;
  // These exact links cite the public bill drafts and policy summary. Never fetch their comments.
  const draftLinks = /\]\(https:\/\/blabbertree\.com\/tree\.html\?doc=(?:montana-(?:works|transparency)-act|party-x-bills)\)/g;
  assert(!excluded.test((index + full).replace(draftLinks, ']()')), 'Check for comments, email addresses or unlisted material');
  for (const [name, content] of [['llms.txt', index], ['llms-full.txt', full], ['montana2028.md', full]]) {
    const file = path.join(root, name);
    if (process.argv.includes('--check')) {
      assert(fs.existsSync(file) && fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') === content,
        name + ' is stale. Run node _checks/export-ai.cjs');
    } else fs.writeFileSync(file, content);
    console.log(name, Buffer.byteLength(content), 'bytes,', pages.length, 'public pages');
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
