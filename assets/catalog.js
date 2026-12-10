/* Generated: tools/build_ui.py */
/* 题库探索：预览题干，按主题创建专项，不把预览题目ID提交给面试接口。 */
(function () {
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
function createNode(tag, text, className) {
	const node = document.createElement(tag);
	if (text !== undefined) node.textContent = text;
	if (className) node.className = className;
	return node;
}
async function guardedFetch(url, options) {
	const identity = readSession()?.access_token || '';
	const response = await fetch(url, options);
	const read = response.json.bind(response);
	response.json = async () => {
		const data = await read();
		if ((readSession()?.access_token || '') !== identity) throw Object.assign(new Error('会话已变化，请重新读取。'), { status: 401 });
		return data;
	};
	return response;
}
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
	const find = (id) => document.querySelector('#catalog-' + id);
	const navigation = listNavigation(find('main'));
	const detail = find('detail');
	const content = find('content');
	const chosen = new Set();
	const names = { easy: '基础', mid: '进阶', hard: '挑战' };
	let filters = address();
	let data = null, reading = false, creating = false, reader = null;
	let requestVersion = 0, creationResult = null, creationIdentity = '';
	let detailTrigger = null;
	function address() {
		const query = new URLSearchParams(location.search);
		const short = (name, limit) => { const value = query.get(name) || ''; return Array.from(value).length <= limit ? value : ''; };
		const page = Number(query.get('page') || 1);
		return { position: short('position', 64), theme: short('theme', 64), query: short('q', 100),
			difficulty: ['easy', 'mid', 'hard'].includes(query.get('difficulty')) ? query.get('difficulty') : '',
			kind: ['knowledge', 'coding'].includes(query.get('kind')) ? query.get('kind') : 'all',
			offset: Number.isInteger(page) && page > 0 && page <= 166667 ? (page - 1) * 6 : 0 };
	}
	function resultAddress() {
		const query = new URLSearchParams();
		for (const [key, value] of Object.entries({ position: filters.position, theme: filters.theme, difficulty: filters.difficulty, q: filters.query })) if (value) query.set(key, value);
		if (filters.kind !== 'all') query.set('kind', filters.kind);
		if (filters.offset) query.set('page', String(filters.offset / 6 + 1));
		return '/catalog' + (query.size ? '?' + query : '') + location.hash;
	}
	function navigate() { navigation.push(resultAddress()); return load(); }
	const account = readSession;
	const element = createNode;
	function role() { return data?.positions.find((item) => item.id === data.position); }
	function options(select, values, selected, placeholder) {
		select.replaceChildren();
		if (placeholder) { const option = element('option', placeholder); option.value = ''; select.append(option); }
		values.forEach(([value, label]) => { const option = element('option', label); option.value = value; select.append(option); });
		if (selected && !values.some(([value]) => value === selected)) { const option = element('option', selected + '（当前范围）'); option.value = selected; select.append(option); }
		select.value = selected;
	}
	function updateSelection() {
		const limit = role()?.practice_theme_limit || 0;
		const locked = reading || creating || !!creationResult;
		document.querySelectorAll('#catalog-themes input').forEach((input) => {
			input.checked = chosen.has(input.value);
			input.disabled = locked || (!input.checked && chosen.size >= limit);
		});
		document.querySelectorAll('[data-add-theme]').forEach((button) => {
			const selected = chosen.has(button.dataset.addTheme);
			button.textContent = selected ? '移除主题' : '加入主题';
			button.setAttribute('aria-pressed', String(selected));
			button.disabled = locked || (!selected && chosen.size >= limit);
		});
		find('selected').textContent = chosen.size ? '已选 ' + chosen.size + ' / ' + limit + '：' + Array.from(chosen).join('、') : '还没有选择主题。';
		find('build-link').textContent = '查看已选主题（' + chosen.size + '）';
		const current = account();
		find('identity').textContent = current ? '将保存到 ' + (current.account.username || '当前账户') + '的练习记录。' : '将创建匿名练习，访问凭据只保留在当前标签页。';
		find('create').disabled = reading || creating || (!creationResult && (!chosen.size || chosen.size > limit));
		find('create').textContent = creating ? '正在准备练习…' : creationResult ? '继续这场已创建练习' : '开始主题专项';
	}
	function lock() {
		document.querySelectorAll('#catalog-main button, #catalog-main input, #catalog-main select').forEach((control) => { control.disabled = reading || creating || !!creationResult; });
		updateSelection();
		find('previous').disabled = reading || creating || !!creationResult || !data?.offset;
		find('next').disabled = reading || creating || !!creationResult || !data?.has_more;
	}
	function selectTheme(theme) {
		if (reading || creating || creationResult) return;
		if (chosen.has(theme)) chosen.delete(theme);
		else if (role()?.themes.some((item) => item.name === theme && item.can_practice) && chosen.size < role().practice_theme_limit) chosen.add(theme);
		updateSelection();
	}
	function render() {
		filters.position = data.position || ''; filters.offset = data.offset;
		navigation.replace(resultAddress());
		options(find('position'), data.positions.map((item) => [item.id, item.display_name]), data.position || '', data.positions.length ? null : '暂无可用岗位');
		options(find('theme'), (role()?.themes || []).map((item) => [item.name, item.name + ' · ' + item.question_count + '题']), filters.theme, '全部主题');
		find('level').value = filters.difficulty; find('query').value = filters.query;
		find('scope').textContent = (role()?.display_name || '题库') + ' · 岗位 ' + (role()?.total || 0) + ' 题，匹配 ' + data.total + ' 题。';
		const labels = { all: '全部题目', knowledge: '知识题', coding: '编程题' };
		document.querySelectorAll('[data-kind]').forEach((button) => {
			button.textContent = labels[button.dataset.kind] + ' · ' + data.counts[button.dataset.kind];
			button.setAttribute('aria-pressed', String(filters.kind === button.dataset.kind));
		});
		const allowed = new Set((role()?.themes || []).filter((item) => item.can_practice).map((item) => item.name));
		for (const theme of chosen) if (!allowed.has(theme)) { chosen.delete(theme); find('notice').textContent = '可练范围已更新，已移除失效主题。'; }
		find('role').textContent = (role()?.display_name || '当前岗位') + ' · 最多选择 ' + (role()?.practice_theme_limit || 0) + ' 个主题。';
		find('plan-note').textContent = data.note;
		find('themes').replaceChildren();
		(role()?.themes || []).filter((item) => item.can_practice).forEach((item, index) => {
			const label = element('label', undefined, 'catalog-topic');
			const input = element('input'); input.type = 'checkbox'; input.value = item.name; input.id = 'catalog-topic-' + index;
			const labelText = element('span', item.name + ' · ' + item.knowledge_count + '知识题');
			if (item.topics.length) labelText.append(element('small', item.topics.join(' / ')));
			label.htmlFor = input.id; label.append(input, labelText);
			input.addEventListener('change', () => selectTheme(item.name)); find('themes').append(label);
		});
		find('list').replaceChildren();
		data.items.forEach((item) => {
			const card = element('article', undefined, 'note-card catalog-card');
			card.append(element('p', item.theme + ' · ' + (names[item.difficulty] || item.difficulty) + (item.is_coding ? ' · 编程题' : ''), 'catalog-card-meta'), element('h3', item.content));
			const actions = element('div', undefined, 'note-actions list-row-actions');
			const inspect = element('button', '题目详情', 'notes-button'); inspect.type = 'button';
			inspect.setAttribute('aria-haspopup', 'dialog');
			inspect.addEventListener('click', () => inspectQuestion(item, inspect)); actions.append(inspect);
			if (item.can_practice) {
				const button = element('button', undefined, 'notes-button'); button.type = 'button'; button.dataset.addTheme = item.theme;
				button.addEventListener('click', () => selectTheme(item.theme)); actions.prepend(button);
			} else card.append(element('p', item.is_coding ? '编程环节由综合面试大纲与服务配置决定，不加入本页知识专项。' : '本主题当前不可创建知识专项。', 'notes-boundary'));
			const link = element('a', '查看或收藏', 'link-arrow');
			link.href = libraryLink(item);
			link.dataset.listReturn = item.id;
			actions.append(link); card.append(actions);
			find('list').append(card);
		});
		find('empty').hidden = data.items.length > 0;
		find('pagination').hidden = data.total <= data.limit;
		find('page').textContent = '第 ' + (Math.floor(data.offset / data.limit) + 1) + ' / ' + Math.max(1, Math.ceil(data.total / data.limit)) + ' 页';
		updateSelection();
	}
	function libraryLink(item) {
		return '/library?' + new URLSearchParams({ position: item.position, question: item.id }) + '#library-discover';
	}
	function inspectQuestion(item, button) {
		find('detail-title').textContent = item.theme + ' · ' + (item.is_coding ? '编程题' : '知识题');
		find('detail-question').textContent = item.content;
		find('detail-source').textContent = '题目编号：' + item.id + ' · 来源：' + (item.source || '未标注');
		find('detail-library').href = libraryLink(item);
		find('detail-library').dataset.listReturn = item.id;
		detailTrigger = button;
		detail.showModal();
	}
	detail.addEventListener('close', () => {
		detailTrigger?.focus({ preventScroll: true });
		detailTrigger = null;
	});
	async function load() {
		if (reading || creating || creationResult) return;
		reading = true; const version = ++requestVersion; lock();
		find('error').textContent = '';
		find('scope').textContent = content.hidden ? '正在读取题库…' : '正在更新题目…';
		content.inert = true;
		content.setAttribute('aria-busy', 'true');
		const controller = new AbortController(); reader = controller; const timer = setTimeout(() => controller.abort(), 15000);
		try {
			if (Array.from(filters.query).length > 100) throw new Error('关键词最多100个字符。');
			const query = new URLSearchParams({ offset: String(filters.offset), limit: '6', kind: filters.kind });
			for (const [key, value] of Object.entries({ position: filters.position, theme: filters.theme, difficulty: filters.difficulty, q: filters.query })) if (value) query.set(key, value);
			const response = await guardedFetch('/api/catalog?' + query, { cache: 'no-store', signal: controller.signal });
			const result = await response.json();
			if (version !== requestVersion) return;
			if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : '读取失败，请调整条件重试。');
			if (!result.items.length && filters.offset && result.total) {
				filters.offset = Math.floor((result.total - 1) / 6) * 6; reading = false; return load();
			}
			if (!result.total) result.offset = 0;
			data = result; render(); content.hidden = false; navigation.restore();
		} catch (error) {
			if (version !== requestVersion) return;
			content.hidden = true;
			find('scope').textContent = '';
			find('error').textContent = error.name === 'AbortError' ? '读取超时，请刷新题库重试。' : error instanceof TypeError ? '连接失败，请检查本机服务。' : error.message;
		} finally {
			clearTimeout(timer);
			if (version === requestVersion) {
				reading = false;
				content.inert = false;
				content.removeAttribute('aria-busy');
				lock();
			}
		}
	}
	function apply(kind = filters.kind) {
		filters = { position: find('position').value, theme: find('theme').value, difficulty: find('level').value, query: find('query').value.trim(), kind, offset: 0 }; navigate();
	}
	find('filters').addEventListener('submit', (event) => { event.preventDefault(); apply(); });
	find('position').addEventListener('change', () => {
		chosen.clear(); filters = { ...filters, position: find('position').value, theme: '', offset: 0 };
		find('notice').textContent = '已切换岗位，主题选择已清空。'; navigate();
	});
	document.querySelectorAll('[data-kind]').forEach((button) => button.addEventListener('click', () => apply(button.dataset.kind)));
	function reset() { filters = { position: data?.position || '', theme: '', difficulty: '', query: '', kind: 'all', offset: 0 }; navigate(); }
	find('reset').addEventListener('click', reset);
	find('reset-empty').addEventListener('click', reset);
	find('refresh').addEventListener('click', load);
	async function paginate(offset) {
		filters.offset = offset;
		await navigate();
		if (!content.hidden) find('results-title').focus();
	}
	find('previous').addEventListener('click', () => void paginate(Math.max(0, filters.offset - 6)));
	find('next').addEventListener('click', () => { if (data?.has_more) void paginate(filters.offset + 6); });
	function enterCreated() {
		if ((account()?.account.id || '') !== creationIdentity) throw new Error('账户已变化，请先到原账户的练习记录确认创建结果。');
		if (creationResult.account_owned) {
			if (!creationIdentity) throw new Error('账户会话已失效，请重新登录。');
		} else {
			if (!/^[a-f0-9]{64}$/.test(creationResult.access_token || '')) throw new Error('匿名访问凭据不完整，请检查服务响应。');
			sessionStorage.setItem('interview:' + creationResult.interview_id + ':token', creationResult.access_token);
		}
		creating = false;
		location.assign('/interview/' + creationResult.interview_id);
	}
	find('create').addEventListener('click', async () => {
		if (reading || creating || (!creationResult && (!role() || !chosen.size || chosen.size > role().practice_theme_limit))) return;
		creating = true; lock(); find('create-error').textContent = '';
		const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 30000);
		try {
			if (!creationResult) {
				sessionStorage.setItem('catalog-storage-check', '1'); sessionStorage.removeItem('catalog-storage-check');
				const current = account(); creationIdentity = current?.account.id || '';
				const response = await guardedFetch('/api/interview', { method: 'POST', cache: 'no-store', signal: controller.signal,
					headers: { 'Content-Type': 'application/json', ...(current ? { Authorization: 'Bearer ' + current.access_token } : {}) },
					body: JSON.stringify({ position: data.position, difficulty: find('intensity').value, themes: Array.from(chosen) }) });
				const result = await response.json();
				if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : '创建失败，请检查所选主题。');
				if (!/^[a-f0-9]{32}$/.test(result.interview_id)) throw new Error('结果不完整，先查练习记录。');
				if (!!current !== !!result.account_owned) throw new Error('创建结果的归属不一致，请先检查已有练习。');
				creationResult = result;
			}
			enterCreated();
		} catch (error) {
			find('create-error').textContent = error.name === 'AbortError' ? '请求超时，可能已创建。请先查看练习记录确认，不会自动重复提交。' : error instanceof TypeError ? '连接中断，请先查看练习记录确认创建结果。' : error.message;
		} finally { clearTimeout(timer); creating = false; lock(); }
	});
	addEventListener('beforeunload', (event) => { if (creating) { event.preventDefault(); event.returnValue = ''; } });
	addEventListener('pagehide', () => { detailTrigger = null; if (detail.open) detail.close(); });
	addEventListener('popstate', () => {
		if (creating || creationResult) return;
		navigation.read();
		if (!reading && resultAddress() === location.pathname + location.search + location.hash) { navigation.restore(); return; }
		detailTrigger = null; if (detail.open) detail.close();
		reader?.abort(); requestVersion++; reading = false;
		const next = address(); if (next.position !== filters.position) chosen.clear(); filters = next; load();
	});
	load();
}());
