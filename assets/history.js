/* Generated: tools/build_ui.py */
/* 原生练习记录与账户筛选。 */
(function () {
	'use strict';
function notify(message, type = 'success', nextPage = false) {
	const detail = { message: String(message || '').slice(0, 240), type };
	if (!detail.message) return;
	if (nextPage) {
		try { sessionStorage.setItem('ui:notice', JSON.stringify({ ...detail, expires: Date.now() + 10000 })); } catch {}
	} else if (typeof CustomEvent === 'function') dispatchEvent(new CustomEvent('app:notice', { detail }));
}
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
	const find = (selector) => document.querySelector(selector);
	const navigation = listNavigation(find('#history-main'));
	const names = { all: '全部记录', created: '尚未开始', running: '进行中', finished: '已完成', cancelled: '已取消' };
	const levels = { easy: '轻松', mid: '标准', hard: '挑战' };
	let page = null;
	let account = null;
	let ownerToken = '';
	let busy = false;
	let anonymousCache = null;
	let claimOffset = 0;
	let confirmation = null;
	let pendingRead = false;
	const claimed = new Set();
	const defaults = () => ({ status: 'all', position: '', difficulty: '' });
	function address() {
		const params = new URLSearchParams(location.search);
		const position = params.get('position') || '';
		const status = params.get('status');
		const difficulty = params.get('difficulty');
		const index = Number(params.get('page') || 1);
		return {
			filters: { status: Object.hasOwn(names, status) ? status : 'all',
				position: /^[a-z][a-z0-9_]{0,63}$/.test(position) ? position : '',
				difficulty: Object.hasOwn(levels, difficulty) ? difficulty : '' },
			offset: Number.isInteger(index) && index >= 1 && index <= 125001 ? (index - 1) * 8 : 0,
		};
	}
	function resultAddress(filters, offset) {
		const query = new URLSearchParams();
		if (filters.position) query.set('position', filters.position);
		if (filters.status !== 'all') query.set('status', filters.status);
		if (filters.difficulty) query.set('difficulty', filters.difficulty);
		if (offset > 0) query.set('page', String(Math.floor(offset / 8) + 1));
		return '/history' + (query.size ? '?' + query : '');
	}
	function navigate(filters, offset = 0) {
		navigation.push(resultAddress(filters, offset));
		return load();
	}
	const session = readSession;
	function anonymousToken(id) { try { return sessionStorage.getItem('interview:' + id + ':token'); } catch { return null; } }
	function anonymousIds() {
		const ids = [];
		try {
			for (let index = sessionStorage.length - 1; index >= 0 && ids.length < 50; index--) {
				const match = sessionStorage.key(index)?.match(/^interview:([a-f0-9]{32}):token$/);
				if (match && /^[a-f0-9]{64}$/.test(anonymousToken(match[1]) || '') && !claimed.has(match[1])) ids.push(match[1]);
			}
		} catch { /* 无存储权限时显示空标签页，不枚举服务端记录。 */ }
		return ids;
	}
	async function request(path, options = {}, resourceToken, timeout = 15000) {
		const token = resourceToken === undefined ? session()?.access_token : resourceToken;
		if (!/^[a-f0-9]{64}$/.test(token || '')) throw Object.assign(new Error('凭据失效，请重新登录。'), { status: 401 });
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), timeout);
		try {
			const response = await guardedFetch('/api' + path, { ...options, cache: 'no-store', signal: controller.signal,
				headers: { 'Content-Type': 'application/json', [resourceToken === undefined ? 'Authorization' : 'X-Interview-Token']: resourceToken === undefined ? 'Bearer ' + token : token } });
			const data = await response.json().catch(() => null);
			if (!response.ok) throw Object.assign(new Error(typeof data?.detail === 'string' ? data.detail : '请求失败，请重试。'), { status: response.status });
			if (resourceToken === undefined && token !== session()?.access_token) throw new Error('账户已变化，请重新读取。');
			return data;
		} catch (error) {
			if (error.name === 'AbortError') throw new Error('请求超时，请刷新核实；写操作不会重试。');
			if (error instanceof TypeError) throw new Error('连接失败，请检查本机服务后重试。');
			throw error;
		} finally { clearTimeout(timer); }
	}
	const element = (tag, className, text) => createNode(tag, text, className);
	function onClick(selector, action) { find(selector).addEventListener('click', action); }
	function setBusy(value) {
		busy = value;
		document.querySelectorAll('#history-main button, #history-main select, #history-confirm button').forEach((node) => { node.disabled = value; });
		find('#history-previous').disabled = value || !page || page.offset === 0;
		find('#history-next').disabled = value || !page?.has_more;
		if (!value && pendingRead) { pendingRead = false; void load(); }
	}
	function selection() { return page ? { status: page.status || 'all', position: page.position || '', difficulty: page.difficulty || '' } : defaults(); }
	function showError(error) {
		find('#history-alert').textContent = error.message || '操作失败，请刷新重试。';
		if (error.status === 401 && account) find('#history-alert').textContent = '登录失效，请重新登录。';
	}
	async function readAnonymous() {
		const ids = anonymousIds();
		const result = new Array(ids.length);
		const deadline = Date.now() + 20000;
		let cursor = 0;
		async function worker() {
			while (cursor < ids.length) {
				const index = cursor++;
				const id = ids[index];
				try {
					if (Date.now() >= deadline) throw new Error('读取超时，请刷新。');
					const summary = await request('/interview/' + id, {}, anonymousToken(id), Math.min(10000, deadline - Date.now()));
					result[index] = { id, summary };
				} catch (error) { result[index] = { id, error: error.message }; }
			}
		}
		await Promise.all(Array.from({ length: Math.min(4, ids.length) }, worker));
		return result;
	}
	function anonymousPage(filters, offset) {
		const known = anonymousCache.filter((item) => item.summary);
		const positions = Array.from(new Map(known.map(({ summary }) => [summary.position, summary.position_display_name || summary.position])).entries()).sort().map(([id, display_name]) => ({ id, display_name }));
		const scope = anonymousCache.filter(({ summary }) => !summary ? !filters.position && !filters.difficulty : (!filters.position || summary.position === filters.position) && (!filters.difficulty || summary.difficulty === filters.difficulty));
		const counts = Object.fromEntries(Object.keys(names).filter((key) => key !== 'all').map((key) => [key, scope.filter(({ summary }) => summary?.status === key).length]));
		const rows = scope.filter(({ summary }) => filters.status === 'all' || summary?.status === filters.status);
		const validOffset = Math.min(offset, Math.max(0, Math.floor((rows.length - 1) / 8) * 8));
		return { items: rows.slice(validOffset, validOffset + 8), total: rows.length, offset: validOffset, limit: 8, has_more: validOffset + 8 < rows.length,
			...filters, status_counts: counts, status_total: scope.length, positions };
	}
	function renderClaims() {
		const ids = account ? anonymousIds() : [];
		find('#history-claims').hidden = ids.length === 0;
		if (claimOffset >= ids.length) claimOffset = 0;
		find('#history-claim-list').replaceChildren(...ids.slice(claimOffset, claimOffset + 5).map((id) => {
			const item = element('li');
			const button = element('button', 'notes-button', '认领到此账户'); button.type = 'button';
			button.addEventListener('click', () => void claim(id));
			item.append(element('span', '', '匿名面试 · ' + id.slice(0, 8)), button);
			return item;
		}));
		find('#history-claims-next').hidden = ids.length <= 5;
		find('#history-claims-next').textContent = '下一组 · 共 ' + ids.length + ' 场';
	}
	async function renderPage(filters, offset) {
		let result;
		if (account) {
			function path(nextOffset) {
				const query = new URLSearchParams({ offset: String(nextOffset), limit: '8' });
				if (filters.status !== 'all') query.set('status', filters.status);
				if (filters.position) query.set('position', filters.position);
				if (filters.difficulty) query.set('difficulty', filters.difficulty);
				return '/account/interviews?' + query;
			}
			result = await request(path(offset));
			if (!result.items.length && offset > 0 && result.total > 0) result = await request(path(Math.floor((result.total - 1) / result.limit) * result.limit));
			result.items = result.items.map((summary) => ({ id: summary.interview_id, summary }));
		} else {
			if (!anonymousCache) anonymousCache = await readAnonymous();
			result = anonymousPage(filters, offset);
		}
		if (pendingRead) return;
		if (!result.total) result.offset = 0;
		page = result;
		navigation.replace(resultAddress(selection(), result.offset));
		find('#history-list').replaceChildren(...result.items.map(card));
		find('#history-empty').hidden = result.total > 0;
		find('#history-pagination').hidden = !result.offset && !result.has_more;
		find('#history-page').textContent = '第 ' + (Math.floor(result.offset / 8) + 1) + ' 页 · 共 ' + result.total + ' 项';
		find('#history-position').replaceChildren(new Option('全部岗位', ''), ...result.positions.map((item) => new Option(item.display_name, item.id)));
		if (result.position && !result.positions.some(item => item.id === result.position))
			find('#history-position').append(new Option(result.position, result.position));
		find('#history-position').value = result.position || '';
		find('#history-difficulty').value = result.difficulty || '';
		find('#history-review').hidden = !account;
		find('#history-scope').textContent = account ? account.username + '的账户记录。' : '最多50条标签页匿名记录；关闭标签页后凭据失效。';
		find('#history-count').textContent = '共 ' + result.total + ' 项';
		document.querySelectorAll('[data-status]').forEach((button) => {
			const key = button.dataset.status;
			const count = key === 'all' ? result.status_total ?? Object.values(result.status_counts).reduce((sum, value) => sum + value, 0) : result.status_counts[key];
			button.textContent = names[key] + ' · ' + (count || 0);
			button.setAttribute('aria-pressed', String((result.status || 'all') === key));
		});
		renderClaims();
		navigation.restore();
	}
	async function load(refresh = false) {
		if (busy) return;
		const { filters, offset } = address();
		setBusy(true); find('#history-alert').textContent = ''; find('#history-loading').hidden = false;
		try {
			const current = session();
			if (ownerToken !== (current?.access_token || '')) { page = null; anonymousCache = null; find('#history-list').replaceChildren(); }
			ownerToken = current?.access_token || '';
			account = current?.account || null;
			if (refresh) anonymousCache = null;
			await renderPage(filters, offset);
		} catch (error) { if (!pendingRead) showError(error); }
		finally { find('#history-loading').hidden = true; setBusy(false); }
	}
	function timestamp(value) {
		if (!value) return '尚未开始';
		const time = new Date(/Z$|[+-]\d\d:\d\d$/.test(value) ? value : value + 'Z');
		return Number.isNaN(time.getTime()) ? '时间暂不可用' : time.toLocaleString('zh-CN');
	}
	function link(text, href, primary = false) {
		const node = element('a', primary ? 'notes-button notes-primary' : 'notes-button', text);
		node.href = href; node.dataset.listReturn = href; return node;
	}
	function card({ id, summary, error }) {
		const article = element('article', 'note-card history-card'); article.dataset.interviewId = id;
		if (!summary) {
			article.append(element('h3', '', '暂时无法读取这条练习'), element('p', 'notes-alert', error));
			return article;
		}
		const heading = element('div', 'note-card-heading');
		heading.append(element('h3', '', summary.position_display_name || summary.position), element('span', 'note-task-status', names[summary.status] || '状态待确认'));
		const meta = element('p', 'note-context', (levels[summary.difficulty] || summary.difficulty) + ' · ' + summary.theme_count + ' 个主题 · 已回答 ' + summary.answer_count + ' 轮');
		const activity = element('p', 'history-activity', '最近活动：' + timestamp(summary.last_activity_at));
		const actions = element('div', 'note-actions list-row-actions');
		if (['created', 'running'].includes(summary.status)) actions.append(link(summary.status === 'created' ? '进入面试' : '继续面试', '/interview/' + id, true));
		actions.append(link(summary.status === 'finished' ? '查看复盘报告' : summary.status === 'cancelled' ? '查看部分报告' : '查看当前报告', '/report/' + id, summary.status === 'finished'));
		const more = element('details', 'history-more');
		const moreActions = element('div', 'history-more-actions');
		more.append(element('summary', 'notes-button', '更多操作'), moreActions);
		function action(text, kind) {
			const button = element('button', 'notes-button' + (kind === 'delete' ? ' danger-button' : ''), text); button.type = 'button';
			button.addEventListener('click', () => openConfirmation(id, kind)); moreActions.append(button);
		}
		if (['created', 'running'].includes(summary.status)) action('取消面试', 'cancel');
		if (account && summary.status !== 'running') action('删除记录', 'delete');
		if (moreActions.childElementCount) actions.append(more);
		const info = element('div', 'history-row-info'); info.append(heading, meta, activity);
		article.append(info, actions);
		return article;
	}
	async function claim(id) {
		if (busy || !account) return;
		setBusy(true); find('#history-alert').textContent = '';
		try {
			await request('/account/interviews/' + id + '/claim', { method: 'POST', body: JSON.stringify({ access_token: anonymousToken(id) }) });
			claimed.add(id);
			try { sessionStorage.removeItem('interview:' + id + ':token'); } catch { /* 服务端认领已经生效。 */ }
			anonymousCache = null; find('#history-notice').textContent = '认领成功，原匿名凭据失效。'; notify('练习记录已保存到账户');
			await renderPage(selection(), 0);
		} catch (error) { showError(error); }
		finally { setBusy(false); }
	}
	const dialog = find('#history-confirm');
	function openConfirmation(id, kind) {
		confirmation = { id, kind };
		find('#history-confirm-title').textContent = kind === 'delete' ? '永久删除记录？' : '取消面试？';
		find('#history-confirm-copy').textContent = find('#history-confirm-copy').dataset[kind];
		find('#history-confirm-submit').textContent = kind === 'delete' ? '确认永久删除' : '确认取消面试';
		find('#history-confirm-error').textContent = ''; dialog.showModal();
	}
	onClick('#history-confirm-back', () => dialog.close());
	dialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault(); });
	dialog.addEventListener('close', () => { confirmation = null; });
	onClick('#history-confirm-submit', async () => {
		if (busy || !confirmation) return;
		const action = confirmation;
		setBusy(true);
		try {
			if (action.kind === 'delete') await request('/account/interviews/' + action.id, { method: 'DELETE' });
			else await request('/interview/' + action.id + '/cancel', { method: 'POST' }, account ? session()?.access_token || null : anonymousToken(action.id));
			dialog.close(); anonymousCache = null;
			find('#history-notice').textContent = action.kind === 'delete' ? '记录已永久删除。' : '面试已取消，可查看部分报告。';
			await renderPage(selection(), page.offset);
		} catch (error) { find('#history-confirm-error').textContent = error.message; showError(error); }
		finally { setBusy(false); }
	});
	const readForm = (status = selection().status) => ({ status, position: find('#history-position').value, difficulty: find('#history-difficulty').value });
	find('#history-filters').addEventListener('submit', (event) => { event.preventDefault(); void navigate(readForm()); });
	document.querySelectorAll('[data-status]').forEach((button) => button.addEventListener('click', () => void navigate(readForm(button.dataset.status))));
	onClick('#history-refresh', () => void load(true));
	onClick('#history-reset', () => void navigate(defaults()));
	onClick('#history-reset-empty', () => void navigate(defaults()));
	async function paginate(offset) {
		await navigate(selection(), offset);
		find('#history-results-title').focus();
	}
	onClick('#history-previous', () => void paginate(Math.max(0, page.offset - 8)));
	onClick('#history-next', () => void paginate(page.offset + 8));
	onClick('#history-claims-next', () => { claimOffset = claimOffset + 5 >= anonymousIds().length ? 0 : claimOffset + 5; renderClaims(); setBusy(false); });
	addEventListener('popstate', () => {
		navigation.read();
		if (!busy && dialog.open) dialog.close();
		if (busy) pendingRead = true;
		else void load();
	});
	function checkAccount() {
		if (ownerToken === (session()?.access_token || '')) return;
		if (busy) pendingRead = true;
		else { navigation.read(); void load(true); }
	}
	addEventListener('account:changed', checkAccount);
	addEventListener('account:expired', checkAccount);
	addEventListener('pageshow', event => { if (event.persisted) checkAccount(); });
	void load();
})();
