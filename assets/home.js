/* Generated: tools/build_ui.py */
/* 青栈首页：原生DOM，无依赖。 */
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
async function requestJSON(path, { auth = false, timeout = 10000, signal, ...options } = {}) {
	const identity = auth ? readSession()?.access_token : '';
	if (auth && !identity) throw Object.assign(new Error('请先登录后继续。'), { status: 401 });
	const controller = new AbortController();
	const cancel = () => controller.abort();
	if (signal?.aborted) cancel(); else signal?.addEventListener('abort', cancel, { once: true });
	const timer = setTimeout(cancel, timeout);
	const ensureIdentity = () => {
		if (auth && readSession()?.access_token !== identity) {
			throw Object.assign(new Error('账户已变化，请重新读取。'), { status: 401 });
		}
	};
	try {
		const response = await fetch(path, { ...options, cache: 'no-store', signal: controller.signal,
			headers: { ...(auth ? { Authorization: 'Bearer ' + identity } : {}), ...options.headers } });
		ensureIdentity();
		let data;
		try { data = await response.json(); }
		catch (error) { if (error.name === 'AbortError') throw error; throw new Error('返回内容暂时无法读取，请重试。'); }
		ensureIdentity();
		if (!response.ok) throw Object.assign(new Error(typeof data?.detail === 'string' ? data.detail :
			response.status === 401 ? '登录已过期，请重新登录。' : '操作暂未完成，请稍后重试。'), { status: response.status });
		return data;
	} catch (error) {
		if (error.name === 'AbortError' && !signal?.aborted) throw Object.assign(new Error('等待超时，请稍后重试。'), { code: 'TIMEOUT' });
		if (error instanceof TypeError) throw new Error('连接暂时中断，请检查网络后重试。');
		throw error;
	} finally {
		clearTimeout(timer);
		signal?.removeEventListener('abort', cancel);
	}
}
function readPracticeIntent(search, roles, limit = 3) {
	const query = new URLSearchParams(search);
	const position = Object.hasOwn(roles, query.get('position')) ? query.get('position') : Object.keys(roles)[0];
	const themes = [...new Set(query.getAll('theme'))].filter(theme => roles[position]?.themes.includes(theme)).slice(0, limit);
	return { position, difficulty: ['easy', 'mid', 'hard'].includes(query.get('difficulty')) ? query.get('difficulty') : 'mid',
		duration: ['5', '10', '15'].includes(query.get('duration')) ? query.get('duration') : '',
		mode: query.get('mode') === 'topic' || themes.length ? 'topic' : 'general', themes };
}
function practiceIntentQuery(intent) {
	const query = new URLSearchParams({ position: intent.position, difficulty: intent.difficulty, mode: intent.mode });
	if (intent.duration) query.set('duration', intent.duration);
	if (intent.mode === 'topic') intent.themes.forEach(theme => query.append('theme', theme));
	return query;
}
	function practicePreview() {
		if (!document.body.dataset.api) return;
		const form = select('#practice-form'), summary = select('#practice-preview');
		let controller, timer, generation = 0;
		async function update() {
			const version = ++generation;
			controller?.abort(); controller = new AbortController();
			const requestController = controller;
			const themes = selectAll('#theme-options input:checked').map(input => input.value);
			const topic = form.elements.mode.value === 'topic';
			if (topic && !themes.length) { summary.textContent = '选择主题后，在这里查看本场安排。'; summary.removeAttribute('aria-busy'); return; }
			const payload = { position: select('#position').value, difficulty: select('#difficulty').value };
			const minutes = select('#practice-duration').value;
			if (minutes) payload.duration_minutes = Number(minutes);
			if (topic) payload.themes = themes;
			summary.setAttribute('aria-busy', 'true');
			summary.textContent = '正在安排本场主题…';
			const deadline = setTimeout(() => requestController.abort(), 8000);
			try {
				const data = await requestJSON('/api/practice/preview', { method: 'POST', signal: requestController.signal,
					headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
				if (version !== generation) return;
				summary.textContent = data.themes.map(item => item.name + ' ' + item.question_count + '题').join(' · ') +
					'。共 ' + data.main_question_count + ' 道主问题' + (data.includes_coding ? '，另有编程环节' : '') + '。' + data.note;
			} catch {
				if (version === generation) summary.textContent = '暂时无法预览安排，可稍后重新选择配置。';
			} finally {
				clearTimeout(deadline);
				if (version === generation) summary.removeAttribute('aria-busy');
			}
		}
		form.addEventListener('change', () => {
			clearTimeout(timer); controller?.abort(); generation++;
			timer = setTimeout(update, 240);
		});
		addEventListener('popstate', () => { clearTimeout(timer); void update(); });
		addEventListener('pagehide', () => { clearTimeout(timer); generation++; controller?.abort(); });
		if (compactHome.matches && typeof IntersectionObserver === 'function') {
			const observer = new IntersectionObserver(([entry]) => {
				if (!entry.isIntersecting) return;
				observer.disconnect();
				void update();
			});
			observer.observe(form);
		} else void update();
	}
	const select = (selector) => document.querySelector(selector);
	const selectAll = (selector) => Array.from(document.querySelectorAll(selector));
	const compactHome = matchMedia('(max-width: 700px), (max-width: 950px) and (pointer: coarse)');
	const catalog = {"java_backend": {"name": "Java 后端", "group": "技术研发", "summary": "从语言基础到并发、数据存储与服务设计。", "focus": "原理、边界与工程取舍", "count": 20, "themes": ["Java基础", "MySQL", "并发编程", "JVM", "Spring", "Redis", "计算机网络"]}, "python_backend": {"name": "Python 后端", "group": "技术研发", "summary": "围绕 Python、异步编程与接口服务展开。", "focus": "实现思路与可靠性", "count": 20, "themes": ["Python基础", "Web与数据", "异步与并发"]}, "marketing": {"name": "市场营销", "group": "业务与管理", "summary": "练习用户定位、品牌传播与活动效果分析。", "focus": "目标、行动与效果", "count": 20, "themes": ["内容与渠道", "品牌与协作", "用户与定位", "活动与评估"]}, "operations": {"name": "运营管理", "group": "业务与管理", "summary": "梳理流程协作、用户服务与数据增长案例。", "focus": "问题分析与落地改进", "count": 20, "themes": ["数据与增长", "项目与风险", "流程与协作", "服务与改进"]}, "education": {"name": "教育教学", "group": "教育与语言", "summary": "通过教学设计、课堂场景与评价练习表达。", "focus": "情境判断与沟通", "count": 20, "themes": ["教学设计", "沟通与评价", "课堂管理", "教师成长"]}, "english_interview": {"name": "英语面试", "group": "教育与语言", "summary": "用英语讲述经历、职业动机与解决问题的过程。", "focus": "清晰表达与具体案例", "count": 20, "themes": ["Introduction", "Workplace communication", "Career motivation", "Problem solving"]}, "product_management": {"name": "产品经理", "group": "业务与管理", "summary": "练习需求澄清、方案取舍、数据评估与交付协作。", "focus": "用户证据与产品决策", "count": 20, "themes": ["用户与需求", "方案与取舍", "指标与验证", "交付与协作"]}, "data_analysis": {"name": "数据分析", "group": "业务与管理", "summary": "围绕指标定义、数据核验、实验分析与业务沟通展开。", "focus": "数据可信度与结论边界", "count": 20, "themes": ["指标与拆解", "数据清洗与核验", "实验与归因", "可视化与沟通"]}};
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
	function resumeInput() {
		const textArea = select('#resume-text');
		const done = select('#resume-done');
		const form = select('#practice-form');
		const status = select('#resume-completion');
		let composing = false;
		function finish() {
			const value = textArea.value.trim();
			textArea.blur();
			done.focus({ preventScroll: true });
			status.textContent = value ? '已填写简历文字，确认后上传。' : '可直接开始练习。';
		}
		textArea.addEventListener('compositionstart', () => { composing = true; });
		textArea.addEventListener('compositionend', () => { composing = false; });
		textArea.addEventListener('keydown', event => {
			if (event.key !== 'Enter' || event.isComposing || composing || event.keyCode === 229) return;
			if (!event.ctrlKey && !event.metaKey) return;
			event.preventDefault();
			finish();
		});
		textArea.addEventListener('input', () => { status.textContent = ''; });
		done.addEventListener('click', () => { if (!composing) finish(); });
		form.addEventListener('submit', () => {
			if (document.activeElement === textArea) textArea.blur();
		}, { capture: true });
	}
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
	function practiceForm() {
		const form = select('#practice-form');
		const position = select('#position');
		const difficulty = select('#difficulty');
		const duration = select('#practice-duration');
		const themes = select('#theme-options');
		const resumeText = select('#resume-text');
		const resumeFile = select('#resume-pdf');
		const error = select('#form-error');
		const dialog = select('#preview-dialog');
		const confirmStart = select('#preview-confirm');
		const submit = form.querySelector('[type="submit"]');
		let themeLimit = 3;
		let busy = false;
		let confirmed = false;
		let previewIdentity = '';
		let submissionIdentity = '';
		function invalidPdf(file) {
			return file && (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf') || !file.size);
		}
		function resumeControls() {
			const file = resumeFile.files[0];
			const invalid = invalidPdf(file);
			resumeFile.setAttribute('aria-invalid', invalid ? 'true' : 'false');
			resumeText.disabled = busy || !!file;
			select('#sample-resume').disabled = busy || !!file;
			select('#resume-done').disabled = busy || !!file;
			if (file) select('#resume-completion').textContent = '';
			select('#resume-remove').hidden = !file;
			select('#resume-pdf-status').textContent = invalid ? '文件无效。请选择非空 PDF，或移除该文件。' : file ? file.name + ' · ' + (file.size / 1024 / 1024).toFixed(2) + 'MB · 确认后上传' : '请选择带文本层的 PDF。';
		}
		resumeFile.addEventListener('change', resumeControls);
		select('#resume-remove').addEventListener('click', () => { resumeFile.value = ''; error.textContent = ''; resumeControls(); resumeFile.focus(); });
		const mode = () => form.elements.mode.value;
		const selectedThemes = () => selectAll('#theme-options input:checked').map((input) => input.value);
		const intent = () => ({ position: position.value, difficulty: difficulty.value,
			duration: duration.value, mode: mode(), themes: selectedThemes() });
		function saveIntent() {
			if (!busy) history.replaceState(null, '', location.pathname + '?' + practiceIntentQuery(intent()) + location.hash);
		}
		const summary = () => catalog[position.value].name + ' / ' + difficulty.selectedOptions[0].textContent + ' / ' + (mode() === 'topic' ? '主题专项' : '综合面试') + ' / ' + duration.selectedOptions[0].textContent;
		function updateSummary() {
			const topicMode = mode() === 'topic';
			const chosen = selectedThemes();
			select('#practice-difficulty-label').textContent = difficulty.selectedOptions[0].textContent;
			select('#theme-field').hidden = !topicMode;
			select('#resume-field').hidden = topicMode;
			selectAll('#theme-options input').forEach((input) => { input.disabled = busy || (!input.checked && chosen.length >= themeLimit); });
			error.textContent = '';
		}
		function renderThemes() {
			themes.replaceChildren();
			catalog[position.value].themes.forEach((theme) => {
				const label = document.createElement('label');
				const input = document.createElement('input');
				input.type = 'checkbox';
				input.name = 'themes';
				input.value = theme;
				label.append(input, document.createTextNode(theme));
				themes.append(label);
			});
			updateSummary();
		}
		position.addEventListener('change', renderThemes);
		form.addEventListener('change', () => { updateSummary(); saveIntent(); });
		resumeText.addEventListener('input', () => { select('#resume-count').textContent = resumeText.value.length.toLocaleString() + ' / 20,000 字'; });
		select('#sample-resume').addEventListener('click', () => {
			resumeText.value = position.value === 'java_backend'
				? '专业技能：Java、MySQL、Redis。\n项目经历：订单查询服务，负责索引优化、缓存与事务设计。'
				: position.value === 'python_backend' ? '专业技能：Python、asyncio、SQL、FastAPI。\n项目经历：异步接口服务，处理参数绑定、事务与幂等。'
				: '经历背景：参与团队项目，负责沟通需求、制定计划并跟进执行。\n希望展开：我采取的行动、遇到的困难与最终结果。';
			resumeText.dispatchEvent(new Event('input'));
		});
		selectAll('[data-example-practice]').forEach(link => link.addEventListener('click', event => {
			if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			if (busy) return;
			const url = event.currentTarget.href;
			if (url !== location.href) history.pushState(null, '', url);
			restoreIntent();
			form.dispatchEvent(new Event('change', { bubbles: true }));
			select('#cta-title').focus({ preventScroll: true });
			select('#start').scrollIntoView({ block: 'start' });
		}));
		select('#practice-copy').addEventListener('click', async () => {
			const status = select('#practice-copy-status');
			const url = location.origin + location.pathname + '?' + practiceIntentQuery(intent()) + '#start';
			try {
				await navigator.clipboard.writeText(url);
				status.textContent = '已复制配置链接，只包含岗位、主题、强度与用时。';
				notify('练习配置已复制');
			} catch { status.textContent = '暂时无法复制，可直接复制浏览器地址分享配置。'; notify('复制失败，请复制浏览器地址', 'error'); }
		});
		select('#close-preview').addEventListener('click', () => dialog.close());
		select('#preview-back').addEventListener('click', () => dialog.close());
		confirmStart.addEventListener('click', () => {
			dialog.close();
			if ((readAccount()?.access_token || '') !== previewIdentity) return showError('登录状态已变化，请重新确认练习配置。');
			confirmed = true;
			try { form.requestSubmit(); } finally { confirmed = false; }
		});
		function showError(message) {
			error.textContent = message;
			notify(message, 'error');
			error.tabIndex = -1;
			error.focus();
		}
		async function request(path, options, extraHeaders) {
			const current = readAccount()?.access_token || '';
			if (current !== submissionIdentity) throw new Error('登录状态已变化，请重新确认练习配置。');
			try {
				const data = await requestJSON(document.body.dataset.api.replace(/\/$/, '') + path, {
					...options, auth: !!current, timeout: 30000,
					headers: { ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...extraHeaders }
				});
				if ((readAccount()?.access_token || '') !== submissionIdentity) throw new Error('登录状态已变化，请重新确认练习配置。');
				return data;
			} catch (error) {
				if (error.code === 'TIMEOUT') throw new Error('请求超时，请到练习记录确认是否已创建，再决定是否重试。');
				throw error;
			}
		}
		const readAccount = readSession;
		function saveCredential(kind, resource) {
			if (!/^[a-f0-9]{32}$/.test(resource[kind + '_id'])) throw new Error('服务响应格式不正确，请检查接口。');
			if (resource.access_token) {
				if (!/^[a-f0-9]{64}$/.test(resource.access_token)) throw new Error('服务响应凭据格式不正确。');
				sessionStorage.setItem(kind + ':' + resource[kind + '_id'] + ':token', resource.access_token);
			} else if (!resource.account_owned || !readAccount()) throw new Error('服务未返回有效访问凭据。');
		}
		form.addEventListener('submit', async (event) => {
			event.preventDefault();
			if (busy) return;
			const chosen = selectedThemes();
			const topicMode = mode() === 'topic';
			if (topicMode && (!chosen.length || chosen.length > themeLimit)) {
				return showError('请选择1至' + themeLimit + '个知识主题。');
			}
			const file = topicMode ? null : resumeFile.files[0];
			const hasResume = !topicMode && (file || resumeText.value.trim());
			if (invalidPdf(file)) {
				select('#resume-field').open = true;
				return showError('文件无效。请选择非空 PDF，或移除该文件。');
			}
			const live = !!document.body.dataset.api;
			if (!live || (hasResume && !confirmed)) {
				previewIdentity = readAccount()?.access_token || '';
				select('#preview-selection').textContent = summary();
				select('#preview-detail').textContent = topicMode ? '选定主题：' + chosen.join('、') : file ? '简历文件：' + file.name : hasResume ? '简历：已填写文本' : '简历：未提供';
				select('#preview-note').textContent = live ? '确认后将上传所选简历，并以这些配置创建练习。' : '当前为配置预览，尚未上传简历或创建练习。';
				confirmStart.hidden = !live;
				select('#preview-workspace').hidden = live;
				dialog.showModal();
				return;
			}
			const destination = new URL(document.body.dataset.workspaceBase || '/', location.href);
			if (destination.origin !== location.origin) return showError('请先配置同源练习室。');
			try {
				sessionStorage.setItem('home-storage-check', '1');
				sessionStorage.removeItem('home-storage-check');
			} catch { return showError('无法保存凭据，请允许本站会话存储。'); }
			busy = true;
			submissionIdentity = readAccount()?.access_token || '';
			const controls = Array.from(form.querySelectorAll('input, select, textarea, button'));
			controls.forEach((control) => { control.disabled = true; });
			submit.textContent = '正在准备练习…';
			try {
				const available = await request('/positions');
				const role = available.positions.find((item) => item.id === position.value);
				if (!role) throw new Error('该岗位当前不可用，请刷新页面后重试。');
				themeLimit = role.practice_theme_limit;
				if (topicMode && (chosen.length > themeLimit || chosen.some((theme) => !role.practice_themes.includes(theme)))) throw new Error('主题已更新，请刷新后重选。');
				const payload = { position: position.value, difficulty: difficulty.value };
				if (duration.value) payload.duration_minutes = Number(duration.value);
				let resumeToken = '';
				if (topicMode) payload.themes = chosen;
				else if (resumeFile.files[0] || resumeText.value.trim()) {
					let body, path = '/resume';
					if (resumeFile.files[0]) {
						const limits = await request('/resume/limits');
						if (resumeFile.files[0].size > limits.pdf_max_bytes) throw new Error('PDF 超过服务上限（' + Math.round(limits.pdf_max_bytes / 1024 / 1024) + 'MB），请压缩后重试。');
						body = new FormData(); body.append('file', resumeFile.files[0]); body.append('name', '匿名用户'); path = '/resume/pdf';
						submit.textContent = '正在解析 PDF 简历…';
					} else body = JSON.stringify({ name: '匿名用户', resume_text: resumeText.value });
					const resume = await request(path, { method: 'POST', body });
					saveCredential('resume', resume);
					payload.resume_id = resume.resume_id;
					resumeToken = resume.access_token || readAccount()?.access_token || '';
				}
				const created = await request('/interview', { method: 'POST', body: JSON.stringify(payload) }, { 'X-Resume-Token': resumeToken });
				saveCredential('interview', created);
				notify('练习已准备好，可以开始作答', 'success', true);
				location.assign(destination.pathname.replace(/\/$/, '') + '/interview/' + created.interview_id);
			} catch (failure) { showError(failure.message || '创建失败，请稍后再试。'); }
			finally {
				busy = false;
				controls.forEach((control) => { control.disabled = false; });
				resumeControls();
				submit.textContent = '开始模拟面试';
				selectAll('#theme-options input').forEach((input) => { input.disabled = !input.checked && selectedThemes().length >= themeLimit; });
			}
		});
		if (document.body.dataset.api) {
			submit.textContent = '开始模拟面试';
		}
		function restoreIntent() {
			if (busy) return;
			const stored = readPracticeIntent(location.search, catalog, themeLimit);
			position.value = stored.position; difficulty.value = stored.difficulty;
			duration.value = location.search ? stored.duration : '5'; form.elements.mode.value = stored.mode;
			if (stored.difficulty !== 'mid') select('#practice-options').open = true;
			renderThemes();
			selectAll('#theme-options input').forEach(input => { input.checked = stored.themes.includes(input.value); });
			updateSummary();
		}
		addEventListener('popstate', restoreIntent);
		restoreIntent();
		resumeControls();
		submit.disabled = false;
	}
	[navigation, heroDemo, homeGuide, practiceForm, resumeInput, practicePreview, workspaceLinks, exampleSource, landingMotion].forEach((initialize) => {
		try { initialize(); }
		catch { document.documentElement.classList.add('partial-interaction'); }
	});
})();
