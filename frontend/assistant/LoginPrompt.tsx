import React from 'react';

export function LoginPrompt({ returnTo, fullPage }: { returnTo: string; fullPage?: boolean }) {
  return (
    <section
      className="qing-auth-prompt assistant-empty-state"
      aria-labelledby="qing-login-heading"
    >
      {fullPage && (
        <header className="page-header page-header--embedded">
          <div className="page-header-copy">
            <h1>小青助手</h1>
          </div>
        </header>
      )}
      <h2 id="qing-login-heading">登录后向小青提问</h2>
      <p>可以按岗位找题，也能回看保存在账户里的对话。</p>
      <a
        className="notes-button notes-primary"
        href={'/account?next=' + encodeURIComponent(returnTo)}
      >
        前往登录
      </a>
    </section>
  );
}
