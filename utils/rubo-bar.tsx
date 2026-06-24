import { createRoot } from 'react-dom/client';
import { useState, useEffect } from 'react';
import { remoteUiTextsStorage } from './remote-content';

export const BAR_CSS = `
  :host { display: block; width: 100%; }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 16px;
    height: 28px;
    box-sizing: border-box;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .count {
    font-size: 11px;
    color: #AAAAAA;
    user-select: none;
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 5px;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0 9px;
    height: 22px;
    border-radius: 11px;
    font-size: 11px;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
    white-space: nowrap;
    letter-spacing: -0.01em;
  }
  .btn-reply {
    border: 1px solid #1A1A1A;
    background: transparent;
    color: #1A1A1A;
  }
  .btn-reply:hover {
    background: #1A1A1A;
    color: #FFFFFF;
  }
  .btn-roast {
    border: 1px dashed #999;
    background: transparent;
    color: #666;
  }
  .btn-roast:hover {
    background: #444;
    color: #FFFFFF;
    border-color: #444;
    border-style: solid;
  }
  .btn-yinyang {
    border: 1px dashed #8B5CF6;
    background: transparent;
    color: #8B5CF6;
  }
  .btn-yinyang:hover {
    background: #8B5CF6;
    color: #FFFFFF;
    border-style: solid;
  }
  .btn-accelerate {
    border: 1px dashed #EF4444;
    background: transparent;
    color: #EF4444;
  }
  .btn-accelerate:hover {
    background: #EF4444;
    color: #FFFFFF;
    border-style: solid;
  }
`;

const ChatIcon = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg"
    style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0 }}>
    <path d="M1 2C1 1.44772 1.44772 1 2 1H8C8.55228 1 9 1.44772 9 2V6.5C9 7.05228 8.55228 7.5 8 7.5H6L4 9.5V7.5H2C1.44772 7.5 1 7.05228 1 6.5V2Z"
      stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
  </svg>
);

export type ReplyMode = 'roast' | 'yinyang' | 'accelerate';

export function RuboBar({
  charCount,
  onAiReply,
  onMode,
}: {
  charCount: number;
  onAiReply: () => void;
  onMode: (mode: ReplyMode) => void;
}) {
  const [roastLabel, setRoastLabel] = useState('🔥 犀利');
  const [replyLabel, setReplyLabel] = useState('AI 回复');

  useEffect(() => {
    remoteUiTextsStorage.getValue().then(applyLabels);
    const unwatch = remoteUiTextsStorage.watch(applyLabels);
    return () => unwatch();
  }, []);

  function applyLabels(data: { barButtons?: { roast?: string; reply?: string } } | null) {
    if (!data?.barButtons) return;
    if (data.barButtons.roast) setRoastLabel(data.barButtons.roast);
    if (data.barButtons.reply) setReplyLabel(data.barButtons.reply);
  }

  return (
    <div className="bar">
      <span className="count">{charCount} 字</span>
      <div className="actions">
        <button className="btn-accelerate" onClick={(e) => { e.stopPropagation(); onMode('accelerate'); }}>
          🚀 加速
        </button>
        <button className="btn-yinyang" onClick={(e) => { e.stopPropagation(); onMode('yinyang'); }}>
          😏 阴阳
        </button>
        <button className="btn-roast" onClick={(e) => { e.stopPropagation(); onMode('roast'); }}>
          {roastLabel}
        </button>
        <button className="btn-reply" onClick={(e) => { e.stopPropagation(); onAiReply(); }}>
          <ChatIcon />
          {replyLabel}
        </button>
      </div>
    </div>
  );
}

export function injectBarBefore(
  article: Element,
  getText: (el: Element) => string,
  onAiReply: (text: string) => void,
  onMode: (text: string, mode: ReplyMode) => void,
) {
  if (article.hasAttribute('data-rubo-processed')) return;
  if (!article.parentElement) return;

  article.setAttribute('data-rubo-processed', 'true');

  const host = document.createElement('div');
  host.setAttribute('data-rubo-bar', 'true');
  host.style.cssText = 'display:block;width:100%;';

  const shadow = host.attachShadow({ mode: 'open' });
  const styleEl = document.createElement('style');
  styleEl.textContent = BAR_CSS;
  const mountPoint = document.createElement('div');
  shadow.appendChild(styleEl);
  shadow.appendChild(mountPoint);

  article.parentElement.insertBefore(host, article);

  const text = getText(article);
  createRoot(mountPoint).render(
    <RuboBar
      charCount={text.length}
      onAiReply={() => onAiReply(text)}
      onMode={(mode) => onMode(text, mode)}
    />,
  );
}
