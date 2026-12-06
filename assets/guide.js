/* Generated: tools/build_ui.py */
(function () {
	'use strict';
function bindReadingNavigation(navigation, { beforeJump, onChange, readingBar = () => navigation } = {}) {
	const entries = Array.from(navigation.querySelectorAll('a[href^="#"]'))
		.map(link => ({ link, target: document.getElementById(link.hash.slice(1)) }))
		.filter(entry => entry.target);
	if (!entries.length) return;
	const header = document.querySelector('body > .nav');
	const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
	const entryFromHash = () => entries.find(({ link }) => link.hash === location.hash);
	let pendingAnchor = entryFromHash();
	let current;
	let frame = 0;
	function scrollToEntry(entry, behavior = 'auto') {
		const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
		const bar = readingBar();
		const offset = headerBottom + (bar?.offsetHeight ?? 0) + (bar ? 18 : 14);
		window.scrollTo({ top: scrollY + entry.target.getBoundingClientRect().top - offset, behavior });
	}
	function highlight(entry) {
		if (current === entry) return;
		current?.link.removeAttribute('aria-current');
		entry.link.setAttribute('aria-current', 'location');
		onChange?.(entry.link);
		current = entry;
	}
	function sync() {
		frame = 0;
		if (!navigation.getClientRects().length) return;
		if (pendingAnchor && pendingAnchor === entryFromHash() && pendingAnchor.target.getClientRects().length) {
			const entry = pendingAnchor;
			pendingAnchor = null;
			scrollToEntry(entry);
		}
		const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
		const barBounds = readingBar()?.getBoundingClientRect();
		const barBottom = barBounds && barBounds.top <= headerBottom + 20 ? barBounds.bottom : headerBottom;
		const readingTop = barBottom + 36;
		const visible = entries.filter(({ target }) => target.getClientRects().length)
			.map(entry => ({ entry, top: entry.target.getBoundingClientRect().top }))
			.sort((left, right) => left.top - right.top);
		if (!visible.length) return;
		const reading = visible.filter(item => item.top <= readingTop).at(-1);
		if (scrollY + innerHeight >= document.documentElement.scrollHeight - 3) {
			const requested = visible.find(({ entry }) => entry === entryFromHash());
			const destination = requested && requested.top >= barBottom - 1 && requested.top < innerHeight
				? requested : visible.at(-1);
			highlight(destination.entry);
		} else {
			highlight((reading || visible[0]).entry);
		}
	}
	function scheduleSync() {
		if (!frame) frame = requestAnimationFrame(sync);
	}
	for (const entry of entries) {
		entry.link.addEventListener('click', event => {
			if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
			if (!entry.target.getClientRects().length) return;
			event.preventDefault();
			pendingAnchor = null;
			beforeJump?.();
			if (location.hash !== entry.link.hash) history.pushState(history.state, '', entry.link.hash);
			const titleID = entry.target.getAttribute('aria-labelledby');
			const title = (titleID && document.getElementById(titleID)) || entry.target;
			if (!title.hasAttribute('tabindex')) title.tabIndex = -1;
			title.focus({ preventScroll: true });
			scrollToEntry(entry, reducedMotion.matches ? 'auto' : 'smooth');
			highlight(entry);
			scheduleSync();
		});
	}
	if (typeof ResizeObserver === 'function') new ResizeObserver(scheduleSync).observe(navigation);
	addEventListener('scroll', scheduleSync, { passive: true });
	addEventListener('resize', scheduleSync);
	addEventListener('hashchange', scheduleSync);
	addEventListener('pageshow', scheduleSync);
	scheduleSync();
	return scheduleSync;
}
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
