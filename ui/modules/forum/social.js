  function updateInboxBadge(unread = 0) {
    const entry = document.querySelector('#forum-inbox');
    entry.textContent = unread ? '私信 · ' + unread : '私信';
    entry.setAttribute('aria-label', unread ? '私信，' + unread + ' 条未读' : '私信');
  }

  function profileActions(info, fanCount) {
    const thread = url({ view: 'messages', peer: info.id });
    if (!context.viewer) return append(el('div', '', 'forum-actions'),
      login('登录后关注', url({ user: info.id }), 'forum-button'), login('登录后发私信', thread));
    if (!context.viewer.identity) {
      return append(el('div', '', 'forum-actions'),
        link('选择身份后关注', url({ view: 'identity', user: info.id }), 'forum-button'),
        link('发私信', thread, 'forum-button forum-primary'));
    }
    const follow = button('');
    function update() {
      follow.textContent = info.followed ? '已关注' : '关注';
      follow.setAttribute('aria-pressed', String(info.followed));
      follow.setAttribute('aria-label', (info.followed ? '取消关注 ' : '关注 ') + info.nickname);
      fanCount.textContent = String(info.followers);
    }
    update();
    follow.addEventListener('click', async () => {
      follow.disabled = true;
      try {
        Object.assign(info, await api('/users/' + info.id + '/follow', info.followed ? 'DELETE' : 'PUT'));
        update();
        setStatus(info.followed ? '已关注 ' + info.nickname : '已取消关注');
      } catch (error) { notify(error.message, 'error'); }
      finally { follow.disabled = false; }
    });
    return append(el('div', '', 'forum-actions'), follow,
      link('发私信', thread, 'forum-button forum-primary'));
  }

  function profileBioEditor(info, intro) {
    const details = el('details', '', 'forum-bio-editor');
    const summary = el('summary', '编辑社区简介');
    const input = field('社区简介', 'textarea', 160, false);
    input.input.rows = 3;
    input.input.value = info.bio;
    input.input.setAttribute('aria-describedby', 'forum-bio-help');
    const help = el('p', '这段简介会显示在社区主页，最多 160 字。留空可清除。', 'forum-handle');
    help.id = 'forum-bio-help';
    const result = el('p', '', 'forum-inline-status');
    result.setAttribute('role', 'status');
    const form = append(el('form', '', 'forum-form'), input.field, help, submitButton('保存简介'));
    wireForm(form, async () => {
      const saved = await api('/users/me/bio', 'PUT', { bio: input.input.value });
      intro.textContent = saved.bio || '暂未填写社区简介。';
      result.textContent = '社区简介已保存';
      input.input.value = saved.bio;
      details.open = false;
      summary.focus({ preventScroll: true });
    });
    return append(el('div', '', 'forum-profile-edit'), append(details, summary, form), result);
  }

  async function followingView() {
    if (!context.viewer) return gate();
    const result = await api('/following?' + new URLSearchParams({ offset: offset('offset'), limit }));
    const output = append(el('section', '', 'forum-stack'), el('h2', '我的关注'),
      link('查看关注动态', url({ filter: 'following' }), 'forum-back'));
    for (const person of result.items) {
      output.append(append(el('div', '', 'forum-card'), profileLink(person)));
    }
    if (!result.items.length) output.append(empty('还没有关注的人', '在帖子作者主页可关注该作者。'));
    return append(output, pager(result.next_offset, 'offset', { view: 'following' }));
  }

  async function messagesView() {
    if (!context.viewer) return gate();
    if (!context.viewer.identity) return identityForm();
    const peer = params.get('peer');
    if (peer) return messageThread(encodeURIComponent(peer));
    const result = await api('/messages?' + new URLSearchParams({ offset: offset('offset'), limit }));
    const content = append(el('section', '', 'forum-stack'), el('h2', '私信'));
    for (const row of result.items) {
      const item = link('', url({ view: 'messages', peer: row.person.id }), 'forum-card forum-inbox-item');
      const text = append(el('div', '', 'forum-inbox-copy'), el('strong', row.person.nickname),
        el('p', row.preview, 'forum-inbox-preview'));
      const meta = append(el('div', '', 'forum-inbox-meta'), el('time', date(row.created_at)));
      if (row.unread) meta.append(el('span', row.unread + ' 条未读', 'forum-unread'));
      content.append(append(item, avatar(row.person), text, meta));
    }
    if (!result.items.length) content.append(empty('还没有私信', '打开社区成员的主页，选择「发私信」开始交流。',
      link('浏览社区', '/forum', 'forum-button')));
    return append(content, pager(result.next_offset, 'offset', { view: 'messages' }));
  }

  async function messageThread(peer) {
    const path = '/messages/' + peer;
    let latest = await api(path);
    let nonce;
    let attemptedBody;
    const timeline = el('ol', '', 'forum-message-list');
    timeline.setAttribute('aria-label', '私信记录');
    timeline.tabIndex = 0;
    const rendered = new Set();
    const emptyState = el('p', '发一条私信开始交流。', 'forum-message-empty');

    function messageItem(item) {
      const row = el('li', '', item.own ? 'forum-message forum-message-own' : 'forum-message');
      const metadata = el('span', (item.own ? '我' : latest.person.nickname) + ' · ' + date(item.created_at));
      return append(row, metadata, el('p', item.body, 'forum-message-body'));
    }
    function markRead() {
      const through = latest.items.at(-1)?.id;
      if (through) void api(path + '/read', 'POST', { through })
        .then(result => updateInboxBadge(result.unread))
        .catch(() => {});
    }
    function fill() {
      rendered.clear();
      timeline.replaceChildren(...latest.items.map(item => {
        rendered.add(item.id);
        return messageItem(item);
      }));
      emptyState.hidden = latest.items.length > 0;
      older.hidden = !latest.next_before;
      timeline.scrollTop = timeline.scrollHeight;
      markRead();
    }
    const older = button('加载更早消息', async () => {
      if (form.hasAttribute('aria-busy')) return;
      older.disabled = true;
      const height = timeline.scrollHeight;
      try {
        const result = await api(path + '?' + new URLSearchParams({ before: latest.next_before }));
        timeline.prepend(...result.items.filter(item => !rendered.has(item.id)).map(item => {
          rendered.add(item.id);
          return messageItem(item);
        }));
        timeline.scrollTop += timeline.scrollHeight - height;
        latest.next_before = result.next_before;
        if (!latest.next_before) timeline.focus();
        older.hidden = !latest.next_before;
      } catch (error) { notify(error.message, 'error'); }
      finally { older.disabled = false; }
    });
    const refresh = button('刷新消息', async () => {
      if (older.disabled || form.hasAttribute('aria-busy')) return;
      refresh.disabled = true;
      older.disabled = true;
      try { latest = await api(path); fill(); }
      catch (error) { notify(error.message, 'error'); }
      finally { refresh.disabled = false; older.disabled = false; }
    });
    const input = field('私信内容', 'textarea', 1200);
    input.input.rows = 2;
    const feedback = el('span', '', 'forum-inline-status');
    feedback.setAttribute('role', 'status');
    const form = append(el('form', '', 'forum-form forum-message-form'), input.field,
      append(el('div', '', 'forum-actions'), submitButton('发送'), feedback));
    wireForm(form, async () => {
      feedback.textContent = '';
      if (older.disabled) throw new Error('正在读取消息，请稍后再发送。');
      const body = input.input.value.trim();
      if (!body) throw new Error('请输入私信内容。');
      if (attemptedBody !== body || !nonce) {
        nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
        attemptedBody = body;
      }
      const sent = await api(path, 'POST', { body, nonce });
      nonce = undefined;
      if (input.input.value.trim() === body) input.input.value = '';
      if (!rendered.has(sent.id)) {
        rendered.add(sent.id);
        timeline.append(messageItem(sent));
      }
      emptyState.hidden = true;
      timeline.scrollTop = timeline.scrollHeight;
      if (matchMedia('(pointer: coarse)').matches) input.input.blur();
      feedback.textContent = '私信已发送';
    });
    const view = append(el('section', '', 'forum-card forum-stack forum-thread'),
      append(el('div', '', 'forum-thread-header'),
        append(el('h2'), link(latest.person.nickname, url({ user: latest.person.id }))), refresh),
      older, emptyState, timeline, form);
    requestAnimationFrame(() => {
      if (view.isConnected) fill();
    });
    return append(el('div', '', 'forum-stack'), link('返回私信', url({ view: 'messages' }), 'forum-back'), view);
  }
