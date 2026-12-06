import React, { ReactNode, useLayoutEffect, useRef } from 'react';
import { Overview, Page, Row } from './api';
import {
  View,
  Route,
  Navigate,
  views,
  difficultyLabels,
  statusLabels,
  formatDate,
  reviewLabels,
  actionLabels,
} from './state';
import { Icon } from './Icon';

export function DataTable({
  view,
  page,
  roles,
  onInspect,
}: {
  view: View;
  page: Page;
  roles: Overview['roles'];
  onInspect: (row: Row, trigger: HTMLButtonElement) => void;
}) {
  const role = (id?: string) => roles.find((r) => r.id === id)?.name || id || '—';
  const labels =
    view === 'audit'
      ? ['操作时间', '操作者', '操作类型', '结果', '对象', '请求编号', '操作']
      : view === 'accounts'
        ? ['账户', '昵称', '注册时间', '邮箱', '练习数', '有效会话', '操作']
        : view === 'questions'
          ? ['题目与主题', '方向', '难度', '题型', '审校', '来源', '操作']
          : ['场次编号', '方向', '状态', '用户', '评分轮数', '开始时间', '操作'];

  function cells(row: Row): ReactNode[] {
    if (view === 'audit') {
      return [
        formatDate(row.created_at || null),
        row.actor,
        actionLabels[row.action || ''] || row.action,
        <span
          className={'admin-badge ' + (row.outcome === 'succeeded' ? 'admin-badge-finished' : '')}
        >
          {row.outcome === 'succeeded' ? '成功' : '已拒绝'}
        </span>,
        <code>{row.resource}</code>,
        <code title={row.request_id}>{row.request_id?.slice(0, 12)}</code>,
      ];
    }
    if (view === 'accounts') {
      return [
        <>
          <span className="admin-cell-title">{row.username}</span>
          {row.is_admin && <span className="admin-badge">管理员</span>}
        </>,
        row.nickname || '未设置',
        formatDate(row.created_at || null),
        <span className={'admin-badge ' + (row.email_bound ? 'admin-badge-finished' : '')}>
          {row.email_bound ? '已绑定' : '未绑定'}
        </span>,
        row.interviews,
        row.active_sessions,
      ];
    }
    if (view === 'questions') {
      const status = row.review_status || 'pending';
      return [
        <>
          <span className="admin-question-title">{row.content}</span>
          <small>
            {row.theme} · {row.id}
          </small>
        </>,
        role(row.position),
        difficultyLabels[row.difficulty || ''] || row.difficulty,
        row.is_coding ? '编程题' : '知识题',
        <>
          <span
            className={
              'admin-badge ' +
              (status === 'approved'
                ? 'admin-badge-finished'
                : status === 'needs_revision'
                  ? 'admin-badge-revision'
                  : '')
            }
          >
            {reviewLabels[status]}
          </span>
          {row.review_stale && <small className="admin-cell-sub">内容已更新</small>}
        </>,
        row.source || '未标注',
      ];
    }
    const status = row.status || '';
    return [
      <>
        <code>{row.id.slice(0, 8)}</code>
        <small className="admin-cell-sub">
          {difficultyLabels[row.difficulty || ''] || row.difficulty}
        </small>
      </>,
      role(row.position),
      <span
        className={
          'admin-badge admin-badge-' + (Object.hasOwn(statusLabels, status) ? status : 'other')
        }
      >
        {statusLabels[status] || '其他状态'}
      </span>,
      row.username,
      row.scored_answers,
      formatDate(row.started_at || null),
    ];
  }

  return (
    <div
      className="admin-table-scroll admin-record-list"
      tabIndex={0}
      role="region"
      aria-label={views[view] + '列表'}
    >
      <table className="admin-data-table" role="table">
        <caption className="sr-only">
          {views[view]}，共{page.total}条记录
        </caption>
        <thead role="rowgroup">
          <tr role="row">
            {labels.map((label) => (
              <th key={label} scope="col" role="columnheader">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {page.items.map((row) => {
            const [title, ...fields] = cells(row);
            const object =
              view === 'questions'
                ? '题目'
                : view === 'accounts'
                  ? '账户'
                  : view === 'audit'
                    ? '操作'
                    : '场次';
            return (
              <tr key={row.id} role="row">
                <th
                  scope="row"
                  role="rowheader"
                  className={view === 'questions' ? 'admin-question-cell' : undefined}
                >
                  {title}
                </th>
                {fields.map((value, index) => (
                  <td
                    key={labels[index + 1]}
                    role="cell"
                    data-label={labels[index + 1]}
                    className={
                      view === 'questions' && index === 4 ? 'admin-source-cell' : undefined
                    }
                  >
                    {value}
                  </td>
                ))}
                <td role="cell" className="admin-record-action">
                  <button
                    className="admin-text-button"
                    data-admin-row={row.id}
                    type="button"
                    aria-label={
                      '查看' +
                      object +
                      ' ' +
                      row.id +
                      (row.username ? '，用户 ' + row.username : '') +
                      '的概况'
                    }
                    onClick={(event) => onInspect(row, event.currentTarget)}
                  >
                    查看
                    <Icon name="arrow" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function Pagination({
  route,
  page,
  navigate,
}: {
  route: Route;
  page: Page;
  navigate: Navigate;
}) {
  const current = Math.floor(page.offset / page.limit) + 1,
    total = Math.max(1, Math.ceil(page.total / page.limit));
  return (
    <nav className="admin-pagination" aria-label="数据分页">
      <p aria-live="polite">
        共 <strong>{page.total}</strong> 条 · 第 {current} / {total} 页
      </p>
      <div>
        <label>
          每页
          <select
            aria-label="每页记录数"
            value={route.limit}
            onChange={(e) => navigate({ limit: Number(e.target.value), page: 1 })}
          >
            {[10, 20, 50].map((n) => (
              <option key={n} value={n}>
                {n} 条
              </option>
            ))}
          </select>
        </label>
        <button
          className="notes-button"
          type="button"
          disabled={current <= 1}
          onClick={() => navigate({ page: current - 1 })}
        >
          上一页
        </button>
        <button
          className="notes-button"
          type="button"
          disabled={current >= total}
          onClick={() => navigate({ page: current + 1 })}
        >
          下一页
        </button>
      </div>
    </nav>
  );
}

export function RecordFilters({ active, children }: { active: boolean; children: ReactNode }) {
  const panel = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    const compact = matchMedia('(max-width: 900px)');
    const sync = () => {
      if (panel.current) panel.current.open = !compact.matches;
    };
    sync();
    compact.addEventListener('change', sync);
    return () => compact.removeEventListener('change', sync);
  }, []);
  return (
    <details ref={panel} className="admin-record-filters" open>
      <summary>筛选记录{active && <span>已有筛选</span>}</summary>
      {children}
    </details>
  );
}
