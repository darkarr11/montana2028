(() => {
  'use strict';
  const demo = document.getElementById('ad-demo');
  const spots = demo.querySelector('#ad-count');
  const price = demo.querySelector('#ad-price');
  const capacity = Number(spots.max);
  const expenses = demo.querySelector('#ad-cost');
  const extra = demo.querySelector('#ad-extra');
  const dollars = amount => '$' + amount.toLocaleString('en-US');

  function refresh() {
    const cost = Number(expenses.value) + extra.valueAsNumber;
    const count = spots.valueAsNumber;
    const rate = price.valueAsNumber;
    const revenue = count * rate;
    const net = revenue - cost;
    const minimum = Math.ceil(cost / rate);
    for (const [slider, text] of [[extra, dollars(extra.valueAsNumber)], [spots, count + ' of ' + capacity], [price, dollars(rate)]]) {
      demo.querySelector('output[for="' + slider.id + '"]').value = text;
      slider.setAttribute('aria-valuetext', text);
    }
    demo.querySelector('#gross-ads').textContent = 'Ad revenue ' + dollars(revenue);
    demo.querySelector('#season-cost').textContent = 'New costs ' + dollars(cost);
    demo.querySelector('#net-ads').textContent = net === 0 ? 'Season breaks even' :
      dollars(Math.abs(net)) + (net > 0 ? ' left before any split' : ' short');
    demo.querySelector('#break-even-ads').textContent = !cost ? 'No new costs to cover in this example.' : minimum > capacity
      ? 'Even a sold-out season falls ' + dollars(cost - capacity * rate) + ' short.'
      : 'Sell at least ' + minimum + (minimum === 1 ? ' spot' : ' spots') + ' to cover costs.';
  }
  demo.addEventListener('input', refresh);
  demo.addEventListener('reset', () => requestAnimationFrame(refresh));
  window.addEventListener('pageshow', refresh);
  refresh();
  demo.hidden = false;
})();
