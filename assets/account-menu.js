(function () {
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

// Native disclosure menus keep their keyboard semantics, with one common dismissal policy.
(function () {
  const sections = Array.from(document.querySelectorAll?.('[data-section-links]') || []);
  const filterGroups = Array.from(document.querySelectorAll?.('[data-open-filters]') || []);

  function revealURLFilters() {
    const query = new URLSearchParams(location.search);
    for (const group of filterGroups) {
      if (group.dataset.openFilters.split(' ').some(name => query.get(name))) group.open = true;
    }
  }

  sections.forEach(section => bindReadingNavigation(section));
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

})();
// Only explicit operation results trigger notices. Background reads stay quiet.
(function () {
  if (!document.createElement || !document.body) return;
  const box = document.createElement('div'), text = document.createElement('span'), close = document.createElement('button');
  box.className = 'app-notice'; box.hidden = true; box.setAttribute('aria-atomic', 'true');
  close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', '关闭提示');
  box.append(text, close); document.body.append(box);
  let timer;
  function hide() { clearTimeout(timer); box.hidden = true; text.textContent = ''; }
  function show(detail) {
    if (!detail || typeof detail.message !== 'string' || !detail.message.trim()) return;
    hide();
    const error = detail.type === 'error';
    box.dataset.kind = error ? 'error' : 'success';
    box.setAttribute('role', error ? 'alert' : 'status');
    box.setAttribute('aria-live', error ? 'assertive' : 'polite');
    box.hidden = false; text.textContent = detail.message.slice(0, 240);
    timer = setTimeout(hide, 2000);
  }
  close.addEventListener('click', hide);
  addEventListener('app:notice', event => show(event.detail));
  addEventListener('account:changed', hide);
  addEventListener('pagehide', hide);
  function restored() {
    try {
      const pending = JSON.parse(sessionStorage.getItem('ui:notice'));
      sessionStorage.removeItem('ui:notice');
      if (pending?.expires > Date.now()) show(pending);
    } catch { /* Storage may be unavailable; it never blocks the operation. */ }
  }
  addEventListener('pageshow', restored);
})();

/* One cached account menu shared by every page. Credentials never enter URLs. */
(function(){
  'use strict';
function readSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem('account:session'));
    return value && /^[a-f0-9]{64}$/.test(value.access_token)
      && /^[a-f0-9]{32}$/.test(value.account?.id)
      && typeof value.account.username === 'string'
      && Date.parse(value.expires_at) > Date.now() ? value : null;
  } catch { return null; }
}

  const root=document.querySelector('.user-menu');
  if(!root)return;
  const menu = root.parentElement;
  const personalLinks = menu?.querySelectorAll('[data-account-only]') || [];
  const adminLinks = menu?.querySelectorAll('[data-admin-only]') || [];
  const accountEntry = menu?.querySelector('[data-account-entry]');
  function accountLinks(authenticated) {
    adminLinks.forEach(link => {link.hidden = true;});
    personalLinks.forEach(link => { link.hidden = !authenticated; });
    if (accountEntry) accountEntry.textContent = authenticated ? '账户中心' : '登录 / 注册';
  }
  const label=root.querySelector('[data-user-name]'),image=root.querySelector('img'),initial=root.querySelector('[data-user-initial]');
  let generation=0,url='';
  function revoke(){if(url)URL.revokeObjectURL(url);url='';image.removeAttribute('src');image.hidden=true;initial.hidden=false;}
  async function refresh(){
    const version=++generation,session=readSession();revoke();
    label.textContent='登录 / 注册';root.setAttribute('aria-label','账户与登录');accountLinks(!!session);
    if(!session)return;
    try{
      const response=await fetch('/api/auth/me',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store',signal:AbortSignal.timeout(8000)});
      const data=await response.json();
      if(version!==generation||readSession()?.access_token!==session.access_token)return;
      if(!response.ok){if(response.status===401){sessionStorage.removeItem('account:session');accountLinks(false);dispatchEvent(new Event('account:expired'));}return;}
      adminLinks.forEach(link => {link.hidden = data.is_admin !== true;});
      label.textContent=data.nickname||data.username;initial.textContent=Array.from(label.textContent)[0];
      root.setAttribute('aria-label',label.textContent+'，账户管理');
      if(!data.avatar_version)return;
      const avatar=await fetch('/api/account/avatar',{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store',signal:AbortSignal.timeout(8000)});
      const blob=await avatar.blob();
      if(version!==generation||readSession()?.access_token!==session.access_token||!avatar.ok||blob.type!=='image/png')return;
      url=URL.createObjectURL(blob);image.src=url;image.hidden=false;initial.hidden=true;
    }catch{if(version===generation&&readSession()?.access_token===session.access_token){label.textContent=session.account.nickname||session.account.username;initial.textContent=Array.from(label.textContent)[0];}}
  }
  addEventListener('account:changed',refresh);
  addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  addEventListener('pagehide',()=>{generation++;revoke();});
  refresh();
})();
