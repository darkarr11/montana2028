(() => {
  'use strict';
  const page = document.querySelector('meta[property="og:url"]').content;
  const plan = 'montana2028.md';
  const key = 'montana2028.aiTipDismissed';
  const tip = document.createElement('aside');
  tip.id = 'ai-tip';
  tip.setAttribute('aria-label', 'Ask your AI');
  tip.innerHTML = `
    <div class="page-width">
      <p>Give your AI the full Montana 2028 plan.</p>
      <div class="ai-actions">
        <a href="montana2028.md">Full plan (.md)</a>
        <button type="button" id="ai-copy">Copy AI prompt</button>
      </div>
      <button type="button" id="ai-dismiss" aria-label="Dismiss AI tip">×</button>
      <p id="ai-status" role="status"></p>
      <textarea id="ai-prompt" rows="5" aria-label="Prompt to copy" readonly hidden></textarea>
    </div>`;
  try { tip.hidden = localStorage.getItem(key) === 'yes'; } catch {}
  document.querySelector('.mast').after(tip);

  const copy = tip.querySelector('#ai-copy');
  const status = tip.querySelector('#ai-status');
  const prompt = tip.querySelector('#ai-prompt');
  // Use public URLs only. A visitor's inputs, search and selection stay local.
  const pageFocus = new URL(page).pathname === '/' ? '' : ` Pay particular attention to ${page}.`;
  const planUrl = new URL(plan, page).href;
  prompt.value = `Read the full Montana 2028 plan at ${planUrl}. Tell me what works, what you would challenge, and why. Cite the original pages.${pageFocus}`;
  const download = document.createElement('a');
  download.href = plan;
  download.download = plan;
  download.textContent = 'Download the plan';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(prompt.value);
      prompt.hidden = true;
      status.textContent = 'Copied. Paste into your AI.';
    } catch {
      status.textContent = 'Copy the text below and paste it into your AI.';
      prompt.hidden = false;
      prompt.focus();
      prompt.select();
    }
    status.append(' Can’t open the link? ', download, ' and attach it to your AI chat.');
  });

  const reopen = document.createElement('button');
  reopen.id = 'ai-reopen';
  reopen.type = 'button';
  reopen.textContent = 'Ask your AI';
  const tools = document.createElement('a');
  tools.href = 'ai/';
  tools.textContent = 'AI tools & MCP';
  document.querySelector('.end p:last-child').append(' · ', reopen, ' · ', tools);
  reopen.addEventListener('click', () => {
    tip.hidden = false;
    tip.scrollIntoView({ block: 'start' });
    copy.focus({ preventScroll: true });
  });
  tip.querySelector('#ai-dismiss').addEventListener('click', () => {
    tip.hidden = true;
    status.textContent = '';
    prompt.hidden = true;
    try { localStorage.setItem(key, 'yes'); } catch {}
  });
})();
