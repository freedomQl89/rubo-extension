import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage } from '../utils/storage';
import { AvatarType, AvatarCircle, DEFAULT_THINKING_TEXTS } from '../utils/avatars';
import { getDailyWord } from '../utils/day-words';
import { remoteUiTextsStorage } from '../utils/remote-content';

interface Props {
  messages: ChatMessage[];
  isLoading: boolean;
  streamingContent?: string;
  avatar: AvatarType;
}

const DEFAULT_HINTS = [
  '有什么想聊的？',
  'AI 助手已就绪',
  '输入你的问题…',
];

function EmptyState() {
  const [word, setWord] = useState('');
  const [hints, setHints] = useState(DEFAULT_HINTS);

  useEffect(() => {
    getDailyWord().then(setWord);
    remoteUiTextsStorage.getValue().then((v) => {
      if (v.emptyHints?.length) setHints(v.emptyHints);
    });
  }, []);

  const hint = useMemo(() => hints[Math.floor(Math.random() * hints.length)], [hints]);
  return (
    <div className="flex flex-col items-center justify-center h-full px-5 select-none view-appear">
      {/* Ink circle decoration */}
      <div
        className="relative mb-5"
        style={{ width: 64, height: 64 }}
      >
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: 'var(--accent-muted)',
            border: '1px solid var(--border)',
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
            <path
              d="M6 8C6 6.89543 6.89543 6 8 6H24C25.1046 6 26 6.89543 26 8V20C26 21.1046 25.1046 22 24 22H18L13 27V22H8C6.89543 22 6 21.1046 6 20V8Z"
              stroke="var(--accent)"
              strokeWidth="1.2"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </div>
      </div>

      {/* Daily quote card */}
      <div
        className="w-full rounded-xl overflow-hidden mb-4"
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            height: 2,
            background: `linear-gradient(90deg, transparent, var(--accent), transparent)`,
          }}
        />
        <div className="px-4 py-3">
          <p
            className="font-display"
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--accent)',
              margin: '0 0 6px',
              letterSpacing: '0.12em',
            }}
          >
            今日一言
          </p>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text)',
              margin: 0,
              lineHeight: 1.7,
            }}
          >
            {word}
          </p>
        </div>
      </div>

      <span style={{ fontSize: 13, color: 'var(--faint)' }}>
        {hint}
      </span>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      onClick={handleCopy}
      title="复制"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 26,
        height: 26,
        border: 'none',
        borderRadius: 8,
        background: copied ? 'var(--accent-muted)' : 'transparent',
        color: copied ? 'var(--accent)' : 'var(--faint)',
        cursor: 'pointer',
        transition: 'all 0.15s',
        flexShrink: 0,
      }}
      onMouseEnter={(e) => {
        if (!copied) {
          e.currentTarget.style.background = 'var(--hover)';
          e.currentTarget.style.color = 'var(--text-secondary)';
        }
      }}
      onMouseLeave={(e) => {
        if (!copied) {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = 'var(--faint)';
        }
      }}
    >
      {copied ? (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M2.5 7L5.5 10L11.5 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <rect x="4.5" y="4.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M9.5 4.5V3C9.5 2.17157 8.82843 1.5 8 1.5H3C2.17157 1.5 1.5 2.17157 1.5 3V8C1.5 8.82843 2.17157 9.5 3 9.5H4.5" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      )}
    </button>
  );
}

function ThinkingDots() {
  const [texts, setTexts] = useState(DEFAULT_THINKING_TEXTS);

  useEffect(() => {
    remoteUiTextsStorage.getValue().then((v) => {
      if (v.thinkingTexts?.length) setTexts(v.thinkingTexts);
    });
  }, []);

  const text = useMemo(() => texts[Math.floor(Math.random() * texts.length)], [texts]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 8 }}>
        {[0, 0.16, 0.32].map((delay) => (
          <span
            key={delay}
            style={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: 'var(--accent)',
              display: 'inline-block',
              animation: `bounce 1s ease-in-out infinite ${delay}s`,
            }}
          />
        ))}
      </div>
      <span style={{ fontSize: 12, color: 'var(--faint)' }}>{text}</span>
    </div>
  );
}

function AssistantRow({ avatar, children }: { avatar: AvatarType; children: React.ReactNode }) {
  return (
    <div className="flex justify-start items-end gap-2.5 msg-appear">
      <AvatarCircle avatar={avatar} size={32} />
      {children}
    </div>
  );
}

export default function ChatList({ messages, isLoading, streamingContent, avatar }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading, streamingContent]);

  if (messages.length === 0 && !isLoading) return <EmptyState />;

  return (
    <div className="h-full overflow-y-auto px-3.5 py-3 space-y-2.5">
      {messages.map((msg, i) => {
        const delay = Math.min(i * 0.03, 0.15);

        if (msg.type === 'context') {
          return (
            <div
              key={msg.id}
              className="flex justify-end msg-appear"
              style={{ animationDelay: `${delay}s` }}
            >
              <div
                className="max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5"
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRight: '2px solid var(--accent)',
                  color: 'var(--text)',
                  fontSize: 14,
                  lineHeight: 1.65,
                }}
              >
                <p className="whitespace-pre-wrap break-words" style={{ margin: 0 }}>
                  {msg.content}
                </p>
              </div>
            </div>
          );
        }

        if (msg.role === 'user') {
          return (
            <div
              key={msg.id}
              className="flex justify-end msg-appear"
              style={{ animationDelay: `${delay}s` }}
            >
              <div
                className="max-w-[85%] rounded-2xl rounded-br-md px-3.5 py-2.5"
                style={{
                  background: 'var(--user-bg)',
                  color: 'var(--user-fg)',
                  fontSize: 14,
                  lineHeight: 1.65,
                }}
              >
                <p className="whitespace-pre-wrap break-words" style={{ margin: 0 }}>
                  {msg.content}
                </p>
              </div>
            </div>
          );
        }

        return (
          <AssistantRow key={msg.id} avatar={avatar}>
            <div className="max-w-[82%]">
              <div
                className="rounded-2xl rounded-bl-md px-3.5 py-2.5 md-body"
                style={{
                  background: 'var(--ai-bg)',
                  color: 'var(--ai-fg)',
                  border: '1px solid var(--ai-bdr)',
                  fontSize: 14,
                  lineHeight: 1.65,
                }}
              >
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 2 }}>
                <CopyButton text={msg.content} />
              </div>
            </div>
          </AssistantRow>
        );
      })}

      {/* Streaming bubble */}
      {isLoading && streamingContent && (
        <AssistantRow avatar={avatar}>
          <div
            className="max-w-[82%] rounded-2xl rounded-bl-md px-3.5 py-2.5 md-body"
            style={{
              background: 'var(--ai-bg)',
              color: 'var(--ai-fg)',
              border: '1px solid var(--ai-bdr)',
              fontSize: 14,
              lineHeight: 1.65,
            }}
          >
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingContent}</ReactMarkdown>
            <span
              className="inline-block align-middle ml-0.5"
              style={{
                width: 2,
                height: 16,
                background: 'var(--accent)',
                borderRadius: 1,
                animation: 'cursor-blink 0.8s step-end infinite',
              }}
            />
          </div>
        </AssistantRow>
      )}

      {/* Thinking indicator */}
      {isLoading && !streamingContent && (
        <AssistantRow avatar={avatar}>
          <div
            className="rounded-2xl rounded-bl-md px-3.5 py-3"
            style={{ background: 'var(--ai-bg)', border: '1px solid var(--ai-bdr)' }}
          >
            <ThinkingDots />
          </div>
        </AssistantRow>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
