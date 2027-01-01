// All program amounts are annual dollars. Labels and bars display rounded results only.
(function () {
  'use strict';
  const inputs = window.montanaBudget;
  const get = id => document.getElementById(id);
  const controls = get('budget-controls');
  if (!inputs || !controls) return;
  const write = (id, value) => { get(id).textContent = value; };
  const money = amount => {
    const n = Math.abs(amount);
    const formatted = n >= 1e9 ? '$' + (n / 1e9).toFixed(3) + ' billion'
      : n >= 1e6 ? '$' + (n / 1e6).toFixed(1) + ' million'
        : '$' + Math.round(n).toLocaleString('en-US');
    return amount < -0.5 ? '−' + formatted : formatted;
  };
  const percent = fraction => (fraction * 100).toFixed(2) + '%';
  const coveringRate = fraction => (Math.ceil(fraction * 10000) / 100).toFixed(2);
  const rateInput = get('flux-rate');
  const selectedPlan = () => controls.elements.plan.value;
  function refresh() {
    const full = selectedPlan() === 'full';
    const withResources = full && get('royalties').checked;
    const otherProfit = full ? Number(get('business').value) : 0;
    const target = full ? inputs.full : inputs.primary;
    const corporateShare = full ? Number(get('corporate-share').value) : 0;
    const corporateCost = inputs.corporateReceipts * corporateShare / 100;
    const garbage = full ? Number(get('garbage-cost').value) * 1e6 : 0;
    const businessSales = full ? Number(get('business-sales').value) * 1e6 : 0;
    const share = Number(get('debt').value) / 100;
    const profit = (withResources ? inputs.netResources : 0) + otherProfit;
    const forDebt = ((withResources ? inputs.linked : 0) + otherProfit) * share;
    const prevention = get('prevention').value;
    const saved = full && prevention !== 'off'
      ? inputs.exposure * Number(prevention) / 100 - inputs.pilotCost : 0;
    const savings = full ? Number(get('savings').value) * 1e6 : 0;
    const need = target + corporateCost + garbage - profit + forDebt - saved - savings;
    const spendingShare = 1 - Number(get('purchases').value) / 100;
    const taxableSales = (inputs.sales + businessSales) * spendingShare;
    const rate = Number(rateInput.value) / 100;
    const collected = rate * taxableSales;
    const difference = need - collected;
    const required = need / taxableSales;
    const covered = collected / need;
    get('full-controls').hidden = !full;
    get('full-controls').disabled = !full;
    get('primary-note').hidden = full;
    get('debt').disabled = !withResources && !otherProfit;
    write('flux-rate-label', percent(rate));
    write('purchase-label', get('purchases').value + '%');
    write('corporate-label', corporateShare + '%');
    get('corporate-share').setAttribute('aria-valuetext', corporateShare + '% of receipts, ' + money(corporateCost));
    write('garbage-label', garbage ? '$' + get('garbage-cost').value + 'M' : '$0');
    get('garbage-cost').setAttribute('aria-valuetext', money(garbage) + ' per year');
    write('business-label', businessSales ? '$' + Number(get('business-sales').value).toLocaleString('en-US') + 'M' : '$0');
    get('business-sales').setAttribute('aria-valuetext', money(businessSales) + ' per year');
    write('savings-label', savings ? '$' + get('savings').value + 'M' : '$0');
    get('savings').setAttribute('aria-valuetext', money(savings) + ' per year');
    get('try-required').value = coveringRate(required);
    write('try-required', 'Round up to ' + coveringRate(required) + '%');
    write('debt-label', get('debt').disabled ? '$0 available' : get('debt').value + '%');
    write('target-label', full ? 'Individual income and property taxes' : 'Primary home levy');
    write('tax-target', money(target));
    write('corporate-cost', money(corporateCost));
    write('garbage-total', money(garbage));
    write('sales-base', money(taxableSales));
    write('business-base', money(businessSales * spendingShare));
    write('net-resources', money(profit));
    write('to-debt', money(forDebt));
    write('ai-net', money(saved));
    write('other-savings', money(savings));
    write('one-point', money(taxableSales / 100));
    write('flux-need', money(need));
    write('sales-total', money(collected));
    write('visitor-tax', money(inputs.visitors * spendingShare * rate / inputs.limit));
    write('needed-rate', percent(required));
    const excluded = [];
    if (!corporateCost) excluded.push('corporate tax relief');
    if (!garbage) excluded.push('extra garbage funding');
    if (!businessSales) excluded.push('extra business sales');
    const omitted = excluded.length > 1 ? excluded.slice(0, -1).join(', ') + ' and ' + excluded[excluded.length - 1] : excluded[0];
    write('scenario-basis', !full ? 'Primary home levy only.'
      : omitted ? 'This estimate leaves out ' + omitted + '.'
        : 'Includes all three of your assumptions.');
    get('household-link').hidden = !full;
    get('household-rate').href = 'index.html?rate=' + (required * 100).toFixed(2) + '#numbers';
    write('household-rate', 'Try the ' + percent(required) + ' estimate on your household bill');
    write('purchase-example', 'At ' + percent(rate) + ', a new $100 table carries $' +
      (100 * rate).toFixed(2) + ' in Flux Tax. Buy it used and you pay $0 in Flux Tax.');
    write('balance-caption', difference > 0 ? 'Annual funding gap' : 'Annual surplus');
    write('tested-rate', 'at ' + percent(rate));
    write('balance-value', money(Math.abs(difference)));
    write('coverage', (covered * 100).toFixed(1) + '% of the required consumption tax covered');
    controls.querySelector('.budget-meter span').style.width = Math.min(100, covered * 100) + '%';
    write('rate-limit', required > inputs.limit
      ? 'The rate needed for this budget exceeds the 4% limit for a general statewide sales or use tax.'
      : rate > inputs.limit
        ? 'The rate you selected exceeds the 4% general statewide limit. This budget could be covered at a lower rate.'
        : 'This estimate fits under the 4% benchmark if the assumed purchases and collection rates hold.');
  }
  get('try-required').addEventListener('click', event => {
    rateInput.value = event.currentTarget.value;
    refresh();
  });
  get('try-limit').addEventListener('click', () => {
    rateInput.value = inputs.limit * 100;
    refresh();
  });
  if (new URLSearchParams(window.location.search).get('plan') === 'primary') {
    controls.querySelector('input[value=primary]').defaultChecked = true;
    controls.querySelector('input[value=full]').defaultChecked = false;
    rateInput.defaultValue = coveringRate(inputs.primary / inputs.sales);
    controls.reset();
  }
  controls.addEventListener('input', refresh);
  controls.addEventListener('change', refresh);
  controls.addEventListener('reset', () => requestAnimationFrame(refresh));
  window.addEventListener('pageshow', refresh);
  refresh();
  controls.hidden = false;
}());
