(function () {
  'use strict';
/* @include readingnav */
  const outline = document.querySelector('.guide-outline');
  const summary = outline.querySelector('summary');
  const label = document.querySelector('#guide-current-section');
  const compact = matchMedia('(max-width: 800px)');
  const scheduleSync = bindReadingNavigation(outline, {
    beforeJump() { if (compact.matches) outline.open = false; },
    onChange(link) { label.textContent = link.textContent; },
    readingBar: () => compact.matches ? summary : null,
  });

  outline.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !compact.matches || !outline.open) return;
    outline.open = false;
    summary.focus();
  });
  function updateLayout() {
    outline.open = !compact.matches;
    scheduleSync();
  }
  compact.addEventListener('change', updateLayout);
  updateLayout();
}());
