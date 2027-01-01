(() => {
  'use strict';
  const cut = document.getElementById('rent-cut');
  const dollars = value => '$' + value.toLocaleString('en-US');
  const update = () => {
    const savings = cut.valueAsNumber;
    const rent = dollars(1800 - savings);
    document.getElementById('new-rent').textContent = rent;
    document.getElementById('owner-rent').textContent = rent;
    document.getElementById('tenant-gain').textContent = dollars(savings);
    document.getElementById('owner-gain').textContent = dollars(Number(cut.max) - savings);
    cut.setAttribute('aria-valuetext', dollars(savings) + ' off the monthly rent');
  };
  cut.addEventListener('input', update);
  window.addEventListener('pageshow', update);
  update();
  cut.form.hidden = false;
})();
