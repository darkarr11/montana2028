(() => {
  const button = document.getElementById('copy-assignment');
  const notice = document.getElementById('copy-notice');
  // Capture only the public text, before any discussion badges are attached.
  const message = document.getElementById('assignment').textContent.trim();
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message);
      notice.textContent = 'Copied. Paste it into your own message.';
    } catch {
      const manual = document.createElement('textarea');
      manual.value = message;
      manual.id = 'manual-message';
      manual.readOnly = true;
      manual.rows = 6;
      manual.setAttribute('aria-label', 'Message to copy');
      notice.replaceChildren('Select and copy the message below.', manual);
      manual.select();
    }
  });
})();
