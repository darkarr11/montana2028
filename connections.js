(() => {
  'use strict';
  const chart = document.getElementById('connections');
  const controls = chart.querySelector('.priorities');
  const buttons = controls.querySelectorAll('button[data-route]');
  const stories = chart.querySelectorAll('.connection-story');

  function show(route) {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.route === route));
    }
    for (const story of stories) story.hidden = story.dataset.route !== route;
  }

  for (const button of buttons) button.addEventListener('click', () => show(button.dataset.route));

  // Reveal the matching example before Blabbertree scrolls to a shared passage.
  chart.addEventListener('blab:reveal', event => {
    const story = event.target.closest('.connection-story');
    if (!story) return;
    show(story.dataset.route);
    const result = event.target.closest('.when-yes, .when-no');
    if (result) story.querySelector('input').checked = result.classList.contains('when-yes');
  });

  show('tax');
  controls.hidden = false;
})();
