(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const inputs = ['property-tax', 'income-tax', 'spending', 'rate'].map(get);
  // Only the full proposal offers a separate, hypothetical federal comparison.
  const relief = get('federal-relief');
  const money = n => '$' + n.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2
  });
  const show = (id, value) => { get(id).textContent = value; };
  const scenario = new URLSearchParams(location.search).get('rate');
  if (scenario && /^\d{1,3}(\.\d{1,2})?$/.test(scenario) && Number(scenario) <= 100) {
    get('rate').value = scenario;
  }
  function read(field) {
    const isRate = field.id === 'rate';
    const value = field.value.trim().replace(isRate ? /%$/ : /^\$\s*/, '');
    const amount = Number(value.replaceAll(',', ''));
    const valid = /^(?:\d+|\d{1,3}(?:,\d{3})+)?(?:\.\d{0,2})?$/.test(value)
      && value !== '' && value !== '.' && amount <= (isRate ? 100 : 9999999999);
    field.setAttribute('aria-invalid', String(!valid));
    return valid ? amount : NaN;
  }
  function update() {
    const values = inputs.map(read);
    const invalid = values.some(Number.isNaN);
    const federal = relief ? read(relief) : 0;
    if (relief) {
      get('relief-error').hidden = !Number.isNaN(federal);
      show('relief-error', Number.isNaN(federal) ? 'Enter zero or a positive amount below $10 billion with up to two decimal places.' : '');
      get('combined-difference').hidden = invalid || Number.isNaN(federal);
    }
    get('input-error').hidden = !invalid;
    get('results').hidden = invalid;
    if (invalid) {
      show('input-error', 'Use zero or a positive amount below $10 billion, and a rate from 0 to 100%. Enter at most two decimal places.');
      return;
    }
    const [property, income, spending, rate] = values;
    const today = Math.round((property + income) * 100);
    const flux = Math.round(Math.round(spending * 100) * Math.round(rate * 100) / 10000);
    const delta = today - flux;
    if (relief) {
      show('taxable-total', money(spending));
      show('monthly', delta === 0 ? '' : 'About ' + money(Math.abs(delta) / 1200) +
        (delta > 0 ? ' saved' : ' extra') + ' a month.');
      if (Number.isFinite(federal)) {
        const combined = delta + Math.round(federal * 100);
        show('combined-difference', combined === 0 ? 'Both changes together would leave you even.'
          : 'You’d pay ' + money(Math.abs(combined) / 100) +
            (combined > 0 ? ' less' : ' more') + ' this year across both bills.');
        get('combined-difference').classList.toggle('due', combined < 0);
      }
    }
    show('today-property', money(property));
    show('today-income', money(income));
    show('today-total', money(today / 100));
    show('flux-total', money(flux / 100));
    show('paid', money(flux / 100));
    show('chosen-rate', rate.toFixed(2) + '%');
    show('difference', delta > 0 ? money(delta / 100) + ' stays with you this year.'
      : delta < 0 ? 'You’d pay ' + money(-delta / 100) + ' more this year.' : 'You’d pay the same amount this year.');
    get('difference').classList.toggle('due', delta < 0);
    const threshold = today / rate;
    show('threshold', rate === 0 ? 'At 0%, there’s no Flux Tax on any purchase.'
      : today === 0 ? 'With no current bill, any taxable spending adds to what you pay.'
      : 'You’d break even at about ' + money(Math.round(threshold)) +
        ' in taxable purchases this year, or ' + money(Math.round(threshold / 12)) + ' a month.');
  }
  inputs.forEach(input => input.addEventListener('input', update));
  if (relief) relief.addEventListener('input', update);
  get('restore').addEventListener('click', () => {
    inputs.forEach(input => { input.value = input.defaultValue; });
    if (relief) relief.value = relief.defaultValue;
    if (scenario !== null) {
      const url = new URL(location.href);
      url.searchParams.delete('rate');
      history.replaceState(null, '', url);
    }
    update();
  });
  window.addEventListener('pageshow', update);
  update();
})();
