import React, { useEffect, useRef, useState } from 'react';
import { Message, notice, safeLink } from './types';
import { AnswerText } from './AnswerText';
import { AnswerSkeleton } from './AssistantPatterns';

export function QingMark({ small = false }: { small?: boolean }) {
  return (
    <span className={'qing-mark' + (small ? ' qing-mark-small' : '')} aria-hidden="true">
      <svg viewBox="0 0 48 48" fill="none">
        <path
          d="M11 29C9 15 21 8 36 11c2 16-6 29-19 27"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M13 37 30 20m-9 9 1-9m-2 10 10-1"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

const Answer = React.memo(function Answer({
  message,
  waiting,
}: {
  message: Message;
  waiting: boolean;
}) {
  const [copied, setCopied] = useState('');
  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(''), 2000);
      return () => clearTimeout(timer);
    }
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(message.content);
      notice('回答已复制');
    } catch {
      notice('复制失败，可选择文字手动复制。', 'error');
    }
  }
  const sources = message.evidence?.sources || [];
  const actions = message.evidence?.actions || [];
  return (
    <>
      {message.content ? (
        <AnswerText text={message.content} />
      ) : waiting ? (
        <AnswerSkeleton />
      ) : (
        <p className="qing-answer-note">本次未收到完整回答。</p>
      )}
      {message.mode && <p className="qing-answer-note">{message.mode.label}</p>}
      {sources.length > 0 && (
        <details className="assistant-evidence">
          <summary>
            <span>参考资料</span>
            <small>{sources.length} 项</small>
          </summary>
          <ul>
            {sources.map((source) => (
              <li key={source.id}>
                {source.content ? (
                  <article className="assistant-source">
                    <h4>{source.title}</h4>
                    <small>学习指引 · {source.id}</small>
                    <p>{source.content}</p>
                  </article>
                ) : (
                  <a className="assistant-source" href={safeLink(source.href)}>
                    <strong>{source.title}</strong>
                    <small>
                      {source.theme ? source.theme + ' · ' : ''}
                      {source.id}
                    </small>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {message.content && !message.incomplete && (
        <div className="assistant-message-actions" role="group" aria-label="回答操作">
          <button type="button" onClick={() => void copy()}>
            {copied === message.content ? '已复制' : '复制回答'}
          </button>
          {actions.map((action) => (
            <a href={safeLink(action.href)} key={action.href}>
              {action.label}
            </a>
          ))}
        </div>
      )}
    </>
  );
});

export function ChatPanel({ messages, busy }: { messages: Message[]; busy: boolean }) {
  const scroll = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const lastMessage = messages[messages.length - 1];
  useEffect(() => {
    if (follow.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
  }, [messages, busy]);
  return (
    <div
      className="qing-chat-log"
      ref={scroll}
      role="region"
      aria-label="对话内容"
      tabIndex={0}
      onScroll={() => {
        const node = scroll.current;
        if (node) follow.current = node.scrollHeight - node.scrollTop - node.clientHeight < 100;
      }}
    >
      {messages.map((message, index) => (
        <article className={'qing-message qing-message-' + message.role} key={index}>
          <div className="qing-message-label">
            {message.role === 'assistant' ? (
              <>
                <QingMark small />
                <span>小青</span>
              </>
            ) : (
              <span>你</span>
            )}
          </div>
          <div className="qing-message-body">
            {message.role === 'assistant' ? (
              <Answer message={message} waiting={busy && index === messages.length - 1} />
            ) : (
              <p>{message.content}</p>
            )}
          </div>
        </article>
      ))}
      <span className="sr-only" role="status">
        {!busy &&
        lastMessage?.role === 'assistant' &&
        lastMessage.content &&
        !lastMessage.incomplete
          ? '回答已完成'
          : ''}
      </span>
    </div>
  );
}
