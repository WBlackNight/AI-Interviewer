  function heroDemo() {
    const tabs = selectAll('[data-hero-step]');
    const panels = tabs.map(tab => select('#' + tab.getAttribute('aria-controls')));
    let current = 0;

    function activate(index) {
      if (index === current) return;
      panels[current].hidden = true;
      panels[index].setAttribute('data-direction', index > current ? 'next' : 'previous');
      panels[index].hidden = false;
      tabs[current].setAttribute('aria-selected', 'false');
      tabs[current].tabIndex = -1;
      tabs[index].setAttribute('aria-selected', 'true');
      tabs[index].tabIndex = 0;
      current = index;
    }

    function syncFragment() {
      const index = tabs.findIndex(tab => '#' + tab.id === location.hash);
      if (index >= 0) activate(index);
    }

    function showTab(index) {
      activate(index);
      history.replaceState(history.state, '', '#' + tabs[index].id);
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => showTab(index));
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        showTab(next);
        tabs[next].focus();
      });
    });

    // Links in the benefits section open the relevant example without restarting the demo.
    selectAll('[data-show-step]').forEach(link => {
      link.addEventListener('click', event => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const index = Number(link.dataset.showStep);
        activate(index);
        requestAnimationFrame(() => tabs[index].focus({ preventScroll: true }));
      });
    });
    addEventListener('hashchange', syncFragment);
    syncFragment();
  }

  function exampleSource() {
    const api = document.body.dataset.api;
    if (!api) return;
    const status = select('#example-source-status');
    const button = select('#example-source-load');
    const question = select('#example-source-question');
    const source = new URL(select('#example-source a').href, location.origin).searchParams;
    const id = source.get('q');
    const query = new URLSearchParams({ position: source.get('position'), q: id });
    button.hidden = false;
    button.addEventListener('click', async () => {
      if (button.disabled) return;
      button.disabled = true;
      status.textContent = '正在读取题库原题…';
      question.hidden = true;
      try {
        const data = await requestJSON(api.replace(/\/$/, '') + '/catalog?' + query);
        const match = data.items?.find(item => item.id === id && typeof item.content === 'string');
        if (!match) throw new Error('题库中暂未找到这道题。');
        question.textContent = match.content;
        question.hidden = false;
        status.textContent = '已从当前题库读取 · ' + match.id;
        button.textContent = '重新读取';
      } catch (error) {
        status.textContent = error.message;
        button.textContent = '重试读取';
      } finally { button.disabled = false; }
    });
  }
