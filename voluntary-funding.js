// Illustrative pledges only. All amounts are whole dollars and stay on the page.
(function () {
  'use strict';
  const get = id => document.getElementById(id);
  const form = get('funding-demo');
  if (!form) return;

  const cap = get('funding-cap');
  const deadline = get('funding-close');
  const items = form.querySelectorAll('.fund-item');
  const money = amount => '$' + amount.toLocaleString('en-US');
  let closed = false;

  function refresh() {
    const limit = Number(cap.value);
    let total = 0, due = 0, offset = 0, funded = 0;
    const outcomes = [];
    for (const item of items) {
      const {price, supporters, offer, extra, renewal} = item.dataset;
      const goal = Number(price);
      const others = supporters * Math.min(offer, limit) + Math.min(extra, limit);
      const pledge = item.querySelector('input');
      pledge.max = Math.min(limit, goal - others);
      const amount = pledge.valueAsNumber; // Range controls clamp when their maximum changes.
      const raised = others + amount;
      const met = raised === goal;
      total += amount;
      if (met) {
        funded++;
        due += amount;
        // Only the library replaces an existing expense in this illustration.
        if (renewal !== undefined) offset += goal;
      }

      pledge.disabled = closed;
      pledge.setAttribute('aria-valuetext', money(amount) + ' of ' + money(Number(pledge.max)));
      item.querySelector('output').value = money(amount);
      const progress = item.querySelector('progress');
      progress.max = goal;
      progress.value = raised;
      const caption = money(raised) + ' of ' + money(goal);
      progress.setAttribute('aria-valuetext', caption);
      item.querySelector('.fund-raised').textContent = caption;
      item.classList.toggle('fund-met', met);
      const shortfall = money(goal - raised);
      const result = met ? 'Fully funded' : shortfall + (closed ? ' short' : ' to go');
      item.querySelector('.fund-result').textContent = result;
      if (closed) {
        const missed = renewal === undefined ? 'bill dies' : 'renewal falls short';
        const outcome = met ? 'funded' : missed + ' by ' + shortfall;
        outcomes.push(item.querySelector('h4').textContent + ' — ' + outcome + '.');
      }
    }

    cap.disabled = closed;
    deadline.textContent = closed ? 'Change pledges' : 'Simulate the deadline';
    get('funding-status').textContent = (closed ? 'At the deadline' : 'If time ran out now') +
      ' · ' + funded + ' of ' + items.length + ' funded';
    get('funding-outcomes').textContent = outcomes.join('\n');
    get('funding-total').textContent = money(total);
    get('funding-due').textContent = money(due);
    get('funding-offset').textContent = money(offset);
    const sales = window.montanaBudget?.sales;
    get('funding-points').textContent = sales > 0
      ? (100 * offset / sales).toFixed(2) + ' percentage points'
      : 'Unavailable';
  }

  deadline.addEventListener('click', () => {
    closed = !closed;
    refresh();
  });
  form.addEventListener('input', refresh);
  form.addEventListener('reset', () => {
    closed = false;
    form.querySelectorAll('details').forEach(el => { el.open = false; });
    requestAnimationFrame(refresh);
  });
  window.addEventListener('pageshow', refresh);
  refresh();
  form.hidden = false;
}());
