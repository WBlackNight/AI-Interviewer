  function landingMotion() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver !== 'function') return;
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.add('landing-revealed');
        observer.unobserve(target);
      }
    }, { threshold: 0.12 });
    selectAll('[data-land-reveal]').forEach(element => observer.observe(element));
  }
