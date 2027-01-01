(() => {
  const field = document.querySelector('#script-path');
  const code = document.querySelector('#json');
  const example = code.textContent;
  const copy = document.querySelector('.config button');
  const status = document.querySelector('.config [role=status]');
  const update = () => {
    const path = field.value.trim().replace(/^"(.*)"$/, '$1');
    code.textContent = example.replace(JSON.stringify(field.placeholder), () => JSON.stringify(path || field.placeholder));
    status.textContent = '';
  };
  field.addEventListener('input', update);
  window.addEventListener('pageshow', update);
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = field.value.trim() ? 'Copied.' : 'Example copied. Replace the script path.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Copy the selected configuration manually.';
    }
  });
})();
