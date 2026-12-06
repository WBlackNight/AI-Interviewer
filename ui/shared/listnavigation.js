// Keep viewport and focus on the browser history entry for the current list.
function listNavigation(root) {
  let pending = history.state?.listViewport;
  let returnKey = pending?.key;
  history.scrollRestoration = 'manual';

  function remember() {
    history.replaceState({ ...history.state, listViewport: { y: scrollY, key: returnKey } }, '');
  }

  function read() {
    pending = history.state?.listViewport;
    returnKey = pending?.key;
  }

  function restore() {
    const point = pending;
    pending = null;
    if (!point || !Number.isFinite(point.y)) return;
    requestAnimationFrame(() => {
      window.scrollTo({ top: point.y, behavior: 'instant' });
      if (point.key) {
        const target = Array.from(root.querySelectorAll('[data-list-return]'))
          .find(link => link.dataset.listReturn === point.key);
        target?.focus({ preventScroll: true });
      }
    });
  }

  root.addEventListener('click', event => {
    const link = event.target.closest('a[data-list-return]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    returnKey = link.dataset.listReturn;
    remember();
  });
  addEventListener('pagehide', remember);
  addEventListener('pageshow', event => {
    if (event.persisted) { read(); restore(); }
  });

  return {
    push(url) {
      if (url === location.pathname + location.search + location.hash) return;
      remember();
      pending = null; returnKey = undefined;
      history.pushState(null, '', url);
    },
    replace(url) { history.replaceState(history.state, '', url); },
    read,
    restore,
  };
}
