(() => {
  'use strict';
  const page = document.querySelector('meta[property="og:url"]').content;
  const key = 'montana2028.aiTipDismissed';
  const tip = document.createElement('aside');
  tip.id = 'ai-tip';
  tip.setAttribute('aria-label', 'Ask your AI');
  tip.innerHTML = `
    <div class="page-width">
      <p><strong>There’s a lot of information here.</strong> Try sharing this page with your AI.
        The site is built to help it answer your questions and point you to the sources.</p>
      <div class="ai-actions">
        <button type="button" id="ai-copy">Copy AI prompt</button>
        <a href="ai/">AI tools &amp; MCP</a>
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
  // Only share the public page URL. A visitor's inputs, search and selection stay local.
  prompt.value = `Read ${page} and use the Montana 2028 proposal index at https://montana2028.com/llms.txt for related topics. Explain the answer in plain English and link to the relevant passages. Distinguish proposals from current law and estimates from actual results. Flag open questions. If you can't open the page, ask me to paste it.\n\nMy question is `;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(prompt.value);
      prompt.hidden = true;
      status.textContent = 'Copied. Paste into your AI and add your question.';
    } catch {
      status.textContent = 'Copy the text below, paste it into your AI and add your question.';
      prompt.hidden = false;
      prompt.focus();
      prompt.select();
    }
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
