import React, { useEffect, useRef, useState } from 'react';
import { AdminError, adminRequest, Page, Row } from './api';
import {
  formatDate,
  Navigate,
  reportLabel,
  reportReasons,
  reportStates,
  reportTargets,
  Route,
  routeSearch,
} from './state';

const endpoint = '/api/forum/moderation/reports/';

type Target = { body: string; content_status: string };

export function ModerationFilters({ route, navigate }: { route: Route; navigate: Navigate }) {
  return (
    <form
      key={routeSearch(route)}
      className="admin-filters"
      role="search"
      aria-label="举报筛选"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        navigate({
          q: String(fields.get('q') || '').trim(),
          reportState: String(fields.get('reportState')),
          reportReason: String(fields.get('reportReason')),
          reportTarget: String(fields.get('reportTarget')),
          page: 1,
        });
      }}
    >
      <label className="admin-search">
        关键词
        <input
          name="q"
          type="search"
          maxLength={80}
          defaultValue={route.q}
          placeholder="帖子标题、帖子编号或举报编号"
        />
      </label>
      <label>
        处理状态
        <select name="reportState" defaultValue={route.reportState}>
          {Object.entries(reportStates).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        举报类型
        <select name="reportReason" defaultValue={route.reportReason}>
          <option value="">全部类型</option>
          {Object.entries(reportReasons).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        举报对象
        <select name="reportTarget" defaultValue={route.reportTarget}>
          <option value="">全部对象</option>
          {Object.entries(reportTargets).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="admin-filter-actions">
        <button type="submit" className="notes-button notes-primary">
          应用筛选
        </button>
        <button
          type="button"
          className="notes-button"
          onClick={() => navigate({ view: 'moderation' }, true)}
        >
          清除筛选
        </button>
      </div>
    </form>
  );
}

export function ModerationTable({
  page,
  inspect,
}: {
  page: Page;
  inspect: (row: Row, trigger: HTMLButtonElement) => void;
}) {
  return (
    <div
      className="admin-table-scroll admin-record-list"
      role="region"
      aria-label="社区举报记录"
      tabIndex={0}
    >
      <table className="admin-data-table admin-report-table" role="table">
        <caption className="sr-only">社区举报记录，按提交时间从新到旧排列</caption>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">
              举报内容
            </th>
            <th scope="col" role="columnheader">
              状态
            </th>
            <th scope="col" role="columnheader">
              提交时间
            </th>
            <th scope="col" role="columnheader">
              操作
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {page.items.map((row) => (
            <tr key={row.id} role="row">
              <th scope="row" role="rowheader">
                <strong>{row.title}</strong>
                <small>
                  {reportLabel(reportTargets, row.target_kind)} ·{' '}
                  {reportLabel(reportReasons, row.reason)}
                </small>
              </th>
              <td role="cell" data-label="状态">
                <span className="admin-badge admin-report-status" data-status={row.status}>
                  {reportLabel(reportStates, row.status)}
                </span>
              </td>
              <td role="cell" data-label="提交时间">
                {formatDate(row.created_at || null)}
              </td>
              <td role="cell" className="admin-record-action">
                <button
                  type="button"
                  className="admin-text-button"
                  data-admin-row={row.id}
                  onClick={(event) => inspect(row, event.currentTarget)}
                  aria-label={`${row.status === 'pending' ? '处理' : '查看'}举报：${row.title}`}
                >
                  {row.status === 'pending' ? '处理' : '详情'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ModerationDetail({
  row,
  identity,
  close,
  saved,
  refresh,
}: {
  row: Row;
  identity: string;
  close: () => void;
  saved: (message: string) => void;
  refresh: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const [readError, setReadError] = useState<AdminError | null>(null);
  const [saveError, setSaveError] = useState<AdminError | null>(null);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState('dismiss');
  const [note, setNote] = useState('');

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => {
      controller.current?.abort();
      if (dialog.open) dialog.close();
    };
  }, []);
  useEffect(() => {
    const read = new AbortController();
    setReadError(null);
    adminRequest<Target>(endpoint + row.id, identity, read.signal)
      .then((result) => {
        if (!read.signal.aborted) setTarget(result);
      })
      .catch((error: AdminError) => {
        if (!read.signal.aborted) setReadError(error);
      });
    return () => read.abort();
  }, [row.id, identity, retry]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !target || row.status !== 'pending') return;
    if (!note.trim()) {
      setSaveError(new AdminError('请填写审核说明。'));
      return;
    }
    submitting.current = true;
    const write = new AbortController();
    controller.current = write;
    setBusy(true);
    setSaveError(null);
    try {
      const result = await adminRequest<{ status: string }>(
        endpoint + row.id,
        identity,
        write.signal,
        {
          method: 'PATCH',
          body: JSON.stringify({ decision, note: note.trim() }),
        }
      );
      if (!write.signal.aborted)
        saved(result.status === 'actioned' ? '举报已处理，内容已隐藏。' : '举报已驳回。');
    } catch (error) {
      if (!write.signal.aborted) setSaveError(error as AdminError);
    } finally {
      submitting.current = false;
      if (!write.signal.aborted) setBusy(false);
    }
  }
  const pending = row.status === 'pending';
  return (
    <dialog
      ref={ref}
      className="admin-detail admin-report-detail"
      aria-labelledby="admin-report-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting.current) close();
      }}
    >
      <header>
        <div>
          <p className="admin-eyebrow">{reportLabel(reportStates, row.status)}</p>
          <h2 id="admin-report-title">{row.title || '举报详情'}</h2>
        </div>
        <button type="button" disabled={busy} aria-label="关闭举报详情" onClick={close}>
          ×
        </button>
      </header>
      <dl>
        <div>
          <dt>举报对象</dt>
          <dd>{reportLabel(reportTargets, row.target_kind)}</dd>
        </div>
        <div>
          <dt>举报类型</dt>
          <dd>{reportLabel(reportReasons, row.reason)}</dd>
        </div>
        <div>
          <dt>提交时间</dt>
          <dd>{formatDate(row.created_at || null)}</dd>
        </div>
        <div>
          <dt>举报说明</dt>
          <dd>{row.note || '未补充说明'}</dd>
        </div>
        {!pending && (
          <>
            <div>
              <dt>处理时间</dt>
              <dd>{formatDate(row.reviewed_at || null)}</dd>
            </div>
            <div>
              <dt>审核说明</dt>
              <dd>{row.review_note || '未填写'}</dd>
            </div>
          </>
        )}
      </dl>
      <section className="admin-report-content" aria-labelledby="admin-report-content-title">
        <h3 id="admin-report-content-title">
          被举报内容{' '}
          {target?.content_status === 'hidden' && <span className="admin-badge">已隐藏</span>}
        </h3>
        {target ? (
          <p>{target.body}</p>
        ) : readError ? (
          <div className="admin-operation-error" role="alert">
            {readError.message}{' '}
            <button
              type="button"
              className="admin-text-button"
              onClick={() => setRetry((v) => v + 1)}
            >
              重新读取
            </button>
          </div>
        ) : (
          <p role="status">正在读取内容…</p>
        )}
      </section>
      {pending && (
        <form className="admin-review" onSubmit={submit}>
          <label>
            处理方式
            <select value={decision} onChange={(e) => setDecision(e.target.value)} disabled={busy}>
              <option value="dismiss">驳回举报</option>
              <option value="hide">隐藏内容</option>
            </select>
          </label>
          <p className="admin-help">
            {decision === 'hide'
              ? '提交后，社区访客将无法看到被举报的内容。'
              : '驳回只更新该条举报记录，内容可见性保持不变。'}
          </p>
          <label>
            审核说明
            <textarea
              required
              maxLength={300}
              value={note}
              disabled={busy}
              onChange={(e) => setNote(e.target.value)}
              placeholder="简要记录处理依据"
            />
          </label>
          {saveError && (
            <div className="admin-operation-error" role="alert">
              {saveError.message}
              {saveError.requestId && <small>请求编号：{saveError.requestId}</small>}
              {saveError.status === 409 && (
                <button type="button" className="admin-text-button" onClick={refresh}>
                  刷新举报队列
                </button>
              )}
            </div>
          )}
          <button
            type="submit"
            className="notes-button notes-primary"
            disabled={busy || !target || saveError?.status === 409}
          >
            {busy ? '正在保存…' : decision === 'hide' ? '确认隐藏内容' : '确认驳回举报'}
          </button>
        </form>
      )}
    </dialog>
  );
}
