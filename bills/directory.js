(() => {
  const search = document.querySelector('search');
  const input = search.querySelector('input');
  const count = search.querySelector('output');
  const normalize = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const entries = Array.from(document.querySelectorAll('#draft-list li'), row => ({
    row, number: Number(row.querySelector('.number').textContent),
    text: normalize(row.querySelector('h2').parentElement.textContent)
  }));
  function filter() {
    const terms = normalize(input.value).split(' ');
    let found = 0;
    for (const entry of entries) {
      const match = terms.every(term => /^\d+$/.test(term)
        ? entry.number === Number(term) : entry.text.includes(term));
      entry.row.hidden = !match;
      if (match) found++;
    }
    count.textContent = found ? found + ' of ' + entries.length + ' drafts' : 'No matches. Try another search.';
  }
  input.addEventListener('input', filter);
  window.addEventListener('pageshow', filter);
  filter();
  search.hidden = false;
})();
