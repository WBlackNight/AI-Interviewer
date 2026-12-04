// Native disclosure menus keep their keyboard semantics, with one common dismissal policy.
(function () {
  const sectionLinks = Array.from(document.querySelectorAll?.('[data-section-links] a[href^="#"]') || []);
  const filterGroups = Array.from(document.querySelectorAll?.('[data-open-filters]') || []);

  function markSection() {
    sectionLinks.forEach(link => {
      if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  function revealURLFilters() {
    const query = new URLSearchParams(location.search);
    for (const group of filterGroups) {
      if (group.dataset.openFilters.split(' ').some(name => query.get(name))) group.open = true;
    }
  }

  if (sectionLinks.length) {
    markSection();
    addEventListener('hashchange', markSection);
    for (const link of sectionLinks) {
      link.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const heading = document.getElementById(link.hash.slice(1));
        if (!heading) return;
        if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      });
    }
  }
  if (filterGroups.length) {
    revealURLFilters();
    addEventListener('popstate', revealURLFilters);
  }

  const menus = Array.from(document.querySelectorAll?.('[data-navigation-menu], .user-menu-group') || []);
  if (!menus.length) return;
  menus.forEach(menu => menu.addEventListener('toggle', () => {
    if (menu.open) menus.forEach(other => { if (other !== menu) other.open = false; });
  }));
  menus.forEach(menu => menu.addEventListener('click', event => {
    if (event.target.closest?.('a[href]')) {
      menu.open = false;
      if (event.target.closest('a[href]').hash) menu.querySelector('summary')?.focus({ preventScroll: true });
    }
  }));
  document.addEventListener('pointerdown', event => {
    menus.forEach(menu => { if (!menu.contains(event.target)) menu.open = false; });
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const current = menus.find(menu => menu.open);
    if (current) { current.open = false; current.querySelector('summary').focus(); }
  });
  document.addEventListener('focusin', event => {
    menus.forEach(menu => { if (!menu.contains(event.target)) menu.open = false; });
  });
})();
