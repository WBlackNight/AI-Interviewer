import React from 'react';
import { Overview } from './api';
import { Navigate, View } from './state';
import { Icon } from './Icon';

export function Metrics({ data, navigate }: { data: Overview; navigate: Navigate }) {
  const m = data.metrics;
  const cards: [View, string, number, string, string?][] = [
    [
      'interviews',
      '累计练习',
      m.interviews,
      '近' + data.days + '日启动 ' + data.trend.reduce((sum, r) => sum + r.started, 0) + ' 场',
    ],
    [
      'interviews',
      '已完成练习',
      m.finished,
      m.interviews ? '累计完成率 ' + m.completion_rate + '%' : '暂无练习场次',
      'finished',
    ],
    ['accounts', '注册账户', m.accounts, '近' + data.days + '日新增 ' + m.new_accounts + ' 位'],
    ['questions', '运行题库', m.questions, '覆盖 ' + m.positions + ' 个练习方向'],
  ];
  return (
    <section className="admin-metrics" aria-label="核心指标">
      {cards.map(([view, label, value, note, status]) => (
        <a
          key={label}
          href={'/admin?view=' + view + (status ? '&status=' + status : '')}
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
              e.preventDefault();
              navigate({ view, ...(status ? { status } : {}) }, true);
            }
          }}
        >
          <div>
            <span>{label}</span>
            <span className="admin-metric-icon">
              <Icon name={view} />
            </span>
          </div>
          <strong>{value.toLocaleString('zh-CN')}</strong>
          <p>{note}</p>
        </a>
      ))}
    </section>
  );
}

export function WorkQueue({
  queue,
  navigate,
}: {
  queue: NonNullable<Overview['work_queue']>;
  navigate: Navigate;
}) {
  const tasks = [
    {
      key: 'reports',
      label: '待处理举报',
      href: '/admin?view=moderation',
      route: { view: 'moderation' },
    },
    {
      key: 'pending',
      label: '待审校题目',
      href: '/admin?view=questions&review=pending',
      route: { view: 'questions', review: 'pending' },
    },
    {
      key: 'needs_revision',
      label: '需修改题目',
      href: '/admin?view=questions&review=needs_revision',
      route: { view: 'questions', review: 'needs_revision' },
    },
  ] as const;
  return (
    <section className="admin-panel admin-work-queue" aria-labelledby="admin-work-title">
      <header>
        <h2 id="admin-work-title">管理待办</h2>
        <span className="admin-badge">已核对 {queue.approved.toLocaleString('zh-CN')} 道题</span>
      </header>
      <div className="admin-work-items">
        {tasks.map((task) => (
          <a
            key={task.key}
            href={task.href}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              navigate(task.route, true);
            }}
          >
            <span>{task.label}</span>
            <strong>{queue[task.key].toLocaleString('zh-CN')}</strong>
            <Icon name="arrow" />
          </a>
        ))}
      </div>
    </section>
  );
}
