(() => {
  'use strict';
  const link = document.querySelector('link[rel=canonical]').href;
  const status = document.getElementById('copy-status');
  document.getElementById('print-plan').addEventListener('click', () => window.print());
  document.getElementById('copy-plan').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = 'Link copied.';
    } catch {
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = link;
      field.setAttribute('aria-label', 'Summary link to copy');
      status.replaceChildren('Copy this link ', field);
      field.select();
    }
  });
  document.querySelector('.summary-tools').hidden = false;
})();
