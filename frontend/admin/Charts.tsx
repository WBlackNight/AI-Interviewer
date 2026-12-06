import React, { useEffect, useRef, useState } from 'react';
import { Overview } from './api';
import { Navigate, statusLabels, trendPoints } from './state';
const number = new Intl.NumberFormat('zh-CN');
const compact = new Intl.NumberFormat('zh-CN', { notation: 'compact', maximumFractionDigits: 1 });

export function TrendChart({ rows }: { rows: Overview['trend'] }) {
  const plot = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(560);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    const svg = plot.current;
    if (!svg || typeof ResizeObserver === 'undefined') return;
    const observe = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(200, Math.floor(entry.contentRect.width)));
    });
    observe.observe(svg);
    return () => observe.disconnect();
  }, []);
  if (!rows.length) return <p className="admin-chart-empty">暂无趋势数据</p>;
  const hasData = rows.some((r) => r.started || r.completed);
  const totals = rows.reduce(
    (acc, row) => ({
      started: acc.started + row.started,
      completed: acc.completed + row.completed,
    }),
    { started: 0, completed: 0 }
  );
  const max = Math.max(
    3,
    Math.ceil(Math.max(...rows.map((r) => Math.max(r.started, r.completed))) / 3) * 3
  );
  const height = 148;
  const span = width - 64;
  const started = trendPoints(
    rows.map((r) => r.started),
    span,
    height,
    max
  );
  const completed = trendPoints(
    rows.map((r) => r.completed),
    span,
    height,
    max
  );
  const index = Math.min(picked ?? rows.length - 1, rows.length - 1);
  const selected = rows[index];
  const path = (points: readonly (readonly [number, number])[]) =>
    points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
  const ticks = Array.from(
    new Set(
      Array.from({ length: width < 340 ? 3 : 5 }, (_, i) =>
        Math.round((i * (rows.length - 1)) / (width < 340 ? 2 : 4))
      )
    )
  );
  return (
    <>
      <div className="admin-chart-totals" aria-label="时段合计">
        <span>
          启动 <strong>{number.format(totals.started)}</strong> 场
        </span>
        <span>
          完成 <strong>{number.format(totals.completed)}</strong> 场
        </span>
      </div>
      <div className="admin-chart-key">
        <span>启动练习</span>
        <span>完成练习</span>
      </div>
      <svg
        ref={plot}
        className="admin-trend"
        viewBox={`0 0 ${width} 200`}
        role="img"
        aria-labelledby="admin-trend-title admin-trend-description"
        onPointerUp={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - rect.left) * width) / rect.width;
          if (hasData)
            setPicked(
              Math.min(
                rows.length - 1,
                Math.max(0, Math.round(((x - 40) * (rows.length - 1)) / span))
              )
            );
        }}
      >
        <title id="admin-trend-title">练习活动趋势</title>
        <desc id="admin-trend-description">
          实线表示启动，虚线表示完成。可用下方日期控件查看每日数据。
        </desc>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <line x1="40" x2={width - 24} y1={20 + (i * height) / 3} y2={20 + (i * height) / 3} />
            <text x="34" y={24 + (i * height) / 3} textAnchor="end">
              {compact.format(Math.round(max * (1 - i / 3)))}
            </text>
          </g>
        ))}
        {hasData && (
          <>
            <path
              className="admin-trend-area"
              d={`${path(started)} L${width - 24} ${20 + height} L40 ${20 + height} Z`}
            />
            <path className="admin-trend-started" d={path(started)} />
            <path className="admin-trend-completed" d={path(completed)} />
            <line
              className="admin-trend-marker"
              x1={started[index][0]}
              x2={started[index][0]}
              y1="20"
              y2={20 + height}
            />
            <circle
              className="admin-trend-dot-started"
              cx={started[index][0]}
              cy={started[index][1]}
              r="5"
            />
            <circle
              className="admin-trend-dot-completed"
              cx={completed[index][0]}
              cy={completed[index][1]}
              r="3"
            />
          </>
        )}
        {ticks.map((i) => (
          <text key={rows[i].date} x={started[i][0]} y="192" textAnchor="middle">
            {rows[i].date.slice(5).replace('-', '/')}
          </text>
        ))}
      </svg>
      {hasData ? (
        <div className="admin-chart-inspect">
          <label>
            查看日期
            <input
              type="range"
              min={0}
              max={rows.length - 1}
              value={index}
              aria-valuetext={`${selected.date}，启动 ${selected.started} 场，完成 ${selected.completed} 场`}
              onChange={(event) => setPicked(Number(event.target.value))}
            />
          </label>
          <p>
            <time dateTime={selected.date}>{selected.date}</time>
            <span>
              启动 <strong>{number.format(selected.started)}</strong>
            </span>
            <span>
              完成 <strong>{number.format(selected.completed)}</strong>
            </span>
          </p>
        </div>
      ) : (
        <p className="admin-chart-empty">所选时段暂无启动或完成记录。</p>
      )}
      <details className="admin-chart-details">
        <summary>查看每日数据表</summary>
        <div
          className="admin-table-scroll"
          tabIndex={0}
          role="region"
          aria-label="每日启动与完成数据"
        >
          <table className="admin-data-table">
            <caption className="sr-only">每日启动与完成练习数量</caption>
            <thead>
              <tr>
                <th scope="col">日期</th>
                <th scope="col">启动（场）</th>
                <th scope="col">完成（场）</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.date}>
                  <th scope="row">{r.date}</th>
                  <td>{r.started}</td>
                  <td>{r.completed}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
export function StatusChart({
  rows,
  total,
  navigate,
}: {
  rows: Overview['statuses'];
  total: number;
  navigate: Navigate;
}) {
  const colors: Record<string, string> = {
    created: '#9ca9a0',
    running: '#477f92',
    finished: '#2d6b50',
    cancelled: '#a57647',
  };
  const counts = new Map(rows.map((row) => [row.key, row.count]));
  const displayed = Object.keys(statusLabels).map((key) => ({ key, count: counts.get(key) || 0 }));
  const remainder = total - displayed.reduce((sum, row) => sum + row.count, 0);
  if (remainder > 0) displayed.push({ key: 'other', count: remainder });
  let offset = 0;
  return (
    <div className="admin-status-chart">
      <svg viewBox="0 0 180 180" role="img" aria-label={'练习状态分布，共' + total + '场'}>
        <circle className="admin-donut-track" cx="90" cy="90" r="66" />
        {displayed
          .filter((row) => row.count > 0)
          .map((row) => {
            const part = total ? (row.count / total) * 100 : 0,
              start = offset;
            offset += part;
            return (
              <circle
                key={row.key}
                cx="90"
                cy="90"
                r="66"
                fill="none"
                stroke={colors[row.key] || '#8b9290'}
                strokeWidth="18"
                pathLength="100"
                strokeDasharray={`${part} ${100 - part}`}
                strokeDashoffset={-start}
                transform="rotate(-90 90 90)"
              >
                <title>
                  {statusLabels[row.key] || '其他'}：{row.count}场
                </title>
              </circle>
            );
          })}
        <text x="90" y="88" textAnchor="middle" className="admin-donut-total">
          {compact.format(total)}
        </text>
        <text x="90" y="110" textAnchor="middle">
          全部练习
        </text>
      </svg>
      <ul>
        {displayed.map((row) => {
          const status = statusLabels[row.key];
          const content = (
            <>
              <span>
                <i aria-hidden="true" style={{ background: colors[row.key] || '#8b9290' }} />
                {status || '其他状态'}
              </span>
              <strong>
                {number.format(row.count)}{' '}
                <small>{total ? `${((row.count * 100) / total).toFixed(1)}%` : '—'}</small>
              </strong>
            </>
          );
          return (
            <li key={row.key}>
              {status && row.count ? (
                <a
                  href={'/admin?view=interviews&status=' + row.key}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    navigate({ view: 'interviews', status: row.key }, true);
                  }}
                >
                  {content}
                </a>
              ) : (
                <span className="admin-status-static">{content}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
export function CoverageChart({
  rows,
  navigate,
}: {
  rows: Overview['coverage'];
  navigate: Navigate;
}) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="admin-coverage">
      {rows.length ? (
        [...rows]
          .sort((a, b) => b.count - a.count)
          .map((row) => (
            <a
              key={row.position}
              href={'/admin?view=questions&position=' + encodeURIComponent(row.position)}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                navigate({ view: 'questions', position: row.position }, true);
              }}
            >
              <div>
                <span>{row.name}</span>
                <strong>
                  {row.count}
                  <small>题</small>
                </strong>
              </div>
              <meter min="0" max={max} value={row.count} aria-label={row.name + '题库数量'}>
                {row.count}
              </meter>
            </a>
          ))
      ) : (
        <p className="admin-help">尚未加载运行题库。</p>
      )}
    </div>
  );
}
