  function navigation() {
    const header = select('#nav');
    let pending = false;
    function updateBorder() {
      pending = false;
      header.classList.toggle('is-stuck', scrollY > 80);
    }
    addEventListener('scroll', () => {
      if (!pending) { pending = true; requestAnimationFrame(updateBorder); }
    }, { passive: true });
    updateBorder();
  }

  function workspaceLinks() {
    const base = (document.body.dataset.workspaceBase || '').replace(/\/$/, '');
    selectAll('[data-workspace-path]').forEach(link => { link.href = base + link.dataset.workspacePath; });
  }

  function homeGuide() {
    const dialog = select('#home-guide');
    if (typeof dialog.showModal !== 'function') return;
    select('.landing-guide').addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      dialog.showModal();
    });
    select('#home-guide-configure').addEventListener('click', () => {
      dialog.close();
      const title = select('#cta-title');
      title.focus({ preventScroll: true });
      title.scrollIntoView({ block: 'start' });
    });
    const url = new URL(location.href);
    if (url.searchParams.get('tour') !== '1') return;
    url.searchParams.delete('tour');
    history.replaceState(history.state, '', url.href);
    dialog.showModal();
  }
