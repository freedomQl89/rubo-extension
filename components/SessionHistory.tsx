import { useState, useEffect } from 'react';
import { ChatSession } from '../utils/storage';
import { remoteUiTextsStorage } from '../utils/remote-content';

interface Props {
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelect: (id: string) => void;
}

function formatDate(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
}

function EmptyState() {
  const [text, setText] = useState('暂无历史对话');

  useEffect(() => {
    remoteUiTextsStorage.getValue().then(d => { if (d?.sessionEmptyText) setText(d.sessionEmptyText); });
    const unwatch = remoteUiTextsStorage.watch(d => { if (d?.sessionEmptyText) setText(d.sessionEmptyText); });
    return () => unwatch();
  }, []);

  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 select-none view-appear">
      <div
        className="flex items-center justify-center"
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
        }}
      >
        <svg width="24" height="24" viewBox="0 0 32 32" fill="none">
          <path
            d="M6 8C6 6.89543 6.89543 6 8 6H24C25.1046 6 26 6.89543 26 8V20C26 21.1046 25.1046 22 24 22H18L13 27V22H8C6.89543 22 6 21.1046 6 20V8Z"
            stroke="var(--faint)"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M11 13H21M11 17H17" stroke="var(--faint)" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>
      <span style={{ fontSize: 13, color: 'var(--muted)' }}>{text}</span>
    </div>
  );
}

export default function SessionHistory({ sessions, activeSessionId, onSelect }: Props) {
  if (sessions.length === 0) return <EmptyState />;

  return (
    <div className="h-full overflow-y-auto py-2 view-appear">
      {sessions.map((session, i) => {
        const isActive = session.id === activeSessionId;
        return (
          <button
            key={session.id}
            onClick={() => onSelect(session.id)}
            className="w-full text-left px-4 py-3.5 cursor-pointer transition-colors duration-100"
            style={{
              background: isActive ? 'var(--hover)' : 'transparent',
              borderBottom: '1px solid var(--border-subtle)',
              borderLeft: isActive ? '2px solid var(--accent)' : '2px solid transparent',
              display: 'block',
              animationDelay: `${Math.min(i * 0.04, 0.2)}s`,
            }}
            onMouseEnter={(e) => {
              if (!isActive) e.currentTarget.style.background = 'var(--surface)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = isActive ? 'var(--hover)' : 'transparent';
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p
                  className="truncate"
                  style={{
                    fontSize: 14,
                    fontWeight: isActive ? 600 : 400,
                    color: 'var(--text)',
                    marginBottom: 3,
                  }}
                >
                  {session.title}
                </p>
                <p style={{ fontSize: 12, color: 'var(--faint)', margin: 0 }}>
                  {session.messages.length} 条消息
                </p>
              </div>
              <span
                style={{
                  fontSize: 11,
                  color: 'var(--faint)',
                  flexShrink: 0,
                  marginTop: 1,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatDate(session.lastTimestamp)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
