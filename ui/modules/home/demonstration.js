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

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(index));
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        activate(next);
        tabs[next].focus();
      });
    });
  }
