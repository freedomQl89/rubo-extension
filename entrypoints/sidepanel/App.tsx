import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChatSession,
  ReplyMode,
  ThemeKey,
  addMessage,
  avatarStorage,
  chatHistoryStorage,
  createNewSession,
  pendingContextStorage,
  pendingModeStorage,
  themeStorage,
  updateSessionConversationId,
} from '../../utils/storage';
import { getDailyWord } from '../../utils/day-words';
import { AvatarType, AVATAR_LABELS, PRESET_AVATAR_KEYS, PRESET_IMAGES, getImageSrc } from '../../utils/avatars';
import { remoteUiTextsStorage } from '../../utils/remote-content';
import ChatInput from '../../components/ChatInput';
import ChatList from '../../components/ChatList';
import SessionHistory from '../../components/SessionHistory';
import TweetHistory from '../../components/TweetHistory';
import TemplateManager from '../../components/TemplateManager';
import Watchlist from '../../components/Watchlist';

const DEFAULT_THEMES: { key: ThemeKey; label: string; sub: string; dot: string }[] = [
  { key: 'imperial',  label: '墨金',   sub: '暗黑典雅',   dot: '#C89B3C' },
  { key: 'winnie',    label: '暖光',   sub: '蜂蜜暖黄',   dot: '#F0B020' },
  { key: 'blacklist', label: '暗红',   sub: '极暗深邃',   dot: '#C00000' },
  { key: 'baozi',     label: '暖棕',   sub: '复古怀旧',   dot: '#D07830' },
  { key: 'safe',      label: '极简',   sub: '中性低调',   dot: '#4466DD' },
];

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL
  ?? (import.meta.env.MODE === 'production'
    ? 'https://api.airubo.com'      // 默认值；可用 VITE_BACKEND_URL 覆盖
    : 'http://localhost:8888');

const RUBO_TOKEN = import.meta.env.MODE === 'production'
  ? (import.meta.env.VITE_RUBO_TOKEN ?? '')   // 打包时注入：VITE_RUBO_TOKEN=xxx npm run build
  : 'CHANGE_ME';

// ── Icons ────────────────────────────────────────────────────────────────────

function IconSidebar() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <rect x="2" y="3" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.4"/>
      <path d="M7 3V15" stroke="currentColor" strokeWidth="1.4"/>
    </svg>
  );
}

function IconCompose() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M9 3.5H4C3.44772 3.5 3 3.94772 3 4.5V14C3 14.5523 3.44772 15 4 15H13.5C14.0523 15 14.5 14.5523 14.5 14V9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      <path d="M12.5 2.5L15.5 5.5L9.5 11.5H6.5V8.5L12.5 2.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
    </svg>
  );
}

function IconQuote() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M4 7C4 5.89543 4.89543 5 6 5H8V8H6C6 9.10457 6.89543 10 8 10V12C5.23858 12 3 9.76142 3 7H4Z" fill="currentColor"/>
      <path d="M11 7C11 5.89543 11.8954 5 13 5H15V8H13C13 9.10457 13.8954 10 15 10V12C12.2386 12 10 9.76142 10 7H11Z" fill="currentColor"/>
    </svg>
  );
}

function IconClock() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.4"/>
      <path d="M9 5.5V9L11.5 11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function IconGear() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <circle cx="9" cy="9" r="2.8" stroke="currentColor" strokeWidth="1.4"/>
      <path d="M9 2V3.5M9 14.5V16M16 9H14.5M3.5 9H2M13.9 4.1L12.8 5.2M5.2 12.8L4.1 13.9M13.9 13.9L12.8 12.8M5.2 5.2L4.1 4.1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  );
}

function IconFlag() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
      <path d="M4.5 2.5V15.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
      <path d="M4.5 3C7 1.8 9 4.2 11.5 3C12.6 2.5 13.5 3 13.5 3V9.5C13.5 9.5 12.6 9 11.5 9.5C9 10.7 7 8.3 4.5 9.5V3Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/>
    </svg>
  );
}

// ── Header button ────────────────────────────────────────────────────────────

function HeaderBtn({
  onClick, active = false, title, children,
}: {
  onClick: () => void;
  active?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="transition-all duration-100"
      style={{
        width: 32,
        height: 32,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: 'none',
        borderRadius: 12,
        background: active ? 'var(--accent)' : 'transparent',
        color: active ? 'var(--accent-fg)' : 'var(--muted)',
        cursor: 'pointer',
        flexShrink: 0,
      }}
      onMouseEnter={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'var(--hover)';
          e.currentTarget.style.color = 'var(--text)';
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = active ? 'var(--accent)' : 'transparent';
        e.currentTarget.style.color = active ? 'var(--accent-fg)' : 'var(--muted)';
      }}
    >
      {children}
    </button>
  );
}

// ── SSE stream ───────────────────────────────────────────────────────────────

async function streamChat(
  query: string,
  conversationId: string,
  userId: string,
  onToken: (token: string) => void,
  onDone: (finalConversationId: string) => void,
  onError: (message: string) => void,
  mode?: string,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${BACKEND_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Rubo-Token': RUBO_TOKEN,
      },
      body: JSON.stringify({ query, conversationId, userId, mode }),
    });
  } catch {
    console.error('[Rubo] backend unreachable at', BACKEND_URL);
    onError('网络连接失败，请检查网络后重试');
    return;
  }

  if (!res.ok) {
    console.error('[Rubo] backend responded HTTP', res.status);
    onError('服务暂时不可用，请稍后重试');
    return;
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalConversationId = conversationId;
  let doneSignalled = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      try {
        const data = JSON.parse(line.slice(6));
        if (data.event === 'message') {
          if (data.answer) onToken(data.answer);
          if (data.conversation_id) finalConversationId = data.conversation_id;
        } else if (data.event === 'message_end') {
          doneSignalled = true;
          onDone(finalConversationId);
        } else if (data.event === 'error') {
          onError(data.message || '未知错误');
          return;
        }
      } catch { /* incomplete JSON chunk */ }
    }
  }
  if (!doneSignalled) onDone(finalConversationId);
}

// ── Settings Section ─────────────────────────────────────────────────────────

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 11 }}>
        <span
          style={{ width: 3, height: 12, borderRadius: 2, background: 'var(--accent)', flexShrink: 0 }}
        />
        <p
          className="font-display"
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--text-secondary)',
            letterSpacing: '0.08em',
            margin: 0,
          }}
        >
          {title}
        </p>
      </div>
      {children}
    </div>
  );
}

// ── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [view, setView] = useState<'chat' | 'history' | 'tweets' | 'watchlist' | 'settings'>('chat');
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [showDailyWord, setShowDailyWord] = useState(false);
  const [avatar, setAvatar] = useState<AvatarType>('hat1');
  const [theme, setThemeState] = useState<ThemeKey>('imperial');
  const [dailyWord, setDailyWord] = useState('');
  const [themes, setThemes] = useState(DEFAULT_THEMES);

  useEffect(() => {
    getDailyWord().then(setDailyWord);

    remoteUiTextsStorage.getValue().then(applyThemeLabels);
    const unwatchUi = remoteUiTextsStorage.watch(applyThemeLabels);

    return () => { unwatchUi(); };
  }, []);

  function applyThemeLabels(data: { themeLabels?: Record<string, { label: string; sub: string }> } | null) {
    if (!data?.themeLabels) return;
    const overrides = data.themeLabels;
    setThemes(DEFAULT_THEMES.map(t => {
      const o = overrides[t.key];
      return o ? { ...t, label: o.label, sub: o.sub } : t;
    }));
  }

  useEffect(() => {
    avatarStorage.getValue().then((v) => {
      if (v === 'baozi' || v === 'winnie' || v === 'crown') {
        setAvatar('hat1');
        avatarStorage.setValue('hat1');
      } else {
        setAvatar(v);
      }
    });
  }, []);

  useEffect(() => {
    themeStorage.getValue().then((v) => applyTheme(v));
  }, []);

  function applyTheme(key: ThemeKey) {
    setThemeState(key);
    document.documentElement.dataset.theme = key;
    themeStorage.setValue(key);
  }

  const sessionsRef = useRef<ChatSession[]>([]);
  sessionsRef.current = sessions;
  const popoverRef = useRef<HTMLDivElement>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  useEffect(() => {
    if (!showDailyWord) return;
    function onDown(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setShowDailyWord(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showDailyWord]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setShowDailyWord(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  async function callAI(sessionId: string, query: string, mode?: string) {
    setIsLoading(true);
    setStreamingContent('');
    const session = sessionsRef.current.find((s) => s.id === sessionId);
    const conversationId = session?.aiConversationId ?? '';
    let accumulated = '';
    await streamChat(
      query, conversationId, sessionId,
      (token) => { accumulated += token; setStreamingContent(accumulated); },
      async (finalConversationId) => {
        if (finalConversationId && finalConversationId !== conversationId) {
          await updateSessionConversationId(sessionId, finalConversationId);
        }
        await addMessage(sessionId, { role: 'assistant', content: accumulated, type: 'text' });
        setStreamingContent('');
        setIsLoading(false);
      },
      async (errorMessage) => {
        await addMessage(sessionId, { role: 'assistant', content: `错误：${errorMessage}`, type: 'text' });
        setStreamingContent('');
        setIsLoading(false);
      },
      mode,
    );
  }

  const handleNewTweetContext = useCallback(async (tweetText: string, mode?: ReplyMode) => {
    const title = tweetText.length > 50 ? tweetText.slice(0, 47) + '...' : tweetText;
    const session = await createNewSession(title, mode);
    await addMessage(session.id, { role: 'user', content: tweetText, type: 'context' });
    setActiveSessionId(session.id);
    setView('chat');
    await callAI(session.id, tweetText, mode);
  }, []);

  useEffect(() => {
    chatHistoryStorage.getValue().then((v: ChatSession[] | null) => setSessions(v ?? []));
    const unwatchSessions = chatHistoryStorage.watch((v: ChatSession[] | null) => setSessions(v ?? []));

    pendingContextStorage.getValue().then(async (ctx: string | null) => {
      if (ctx) {
        const mode = await pendingModeStorage.getValue();
        await Promise.all([pendingContextStorage.setValue(null), pendingModeStorage.setValue(null)]);
        handleNewTweetContext(ctx, mode ?? undefined);
      }
    });

    const unwatchContext = pendingContextStorage.watch(async (ctx: string | null) => {
      if (ctx) {
        const mode = await pendingModeStorage.getValue();
        await Promise.all([pendingContextStorage.setValue(null), pendingModeStorage.setValue(null)]);
        handleNewTweetContext(ctx, mode ?? undefined);
      }
    });

    return () => { unwatchSessions(); unwatchContext(); };
  }, [handleNewTweetContext]);

  async function handleSend(content: string) {
    if (isLoading) return;
    let sessionId = activeSessionId;
    // 已有会话：延续它创建时记下的 mode（追问保持口吻一致）
    let sessionMode = sessionsRef.current.find((s) => s.id === sessionId)?.mode;
    if (!sessionId) {
      const title = content.length > 50 ? content.slice(0, 47) + '...' : content;
      // 输入框裸打字开启的新会话：默认用包子帝（chat 变量，独立于 reply）
      const session = await createNewSession(title, 'chat');
      sessionId = session.id;
      sessionMode = session.mode;
      setActiveSessionId(sessionId);
    }
    await addMessage(sessionId, { role: 'user', content, type: 'text' });
    await callAI(sessionId, content, sessionMode);
  }

  function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      setAvatar(dataUrl);
      avatarStorage.setValue(dataUrl);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function clearHistory() {
    await chatHistoryStorage.setValue([]);
    setActiveSessionId(null);
    setView('chat');
  }

  return (
    <div
      className="flex flex-col h-full grain-overlay"
      style={{ background: 'var(--bg)', position: 'relative' }}
    >
      {/* ── Brand header — [history] ...... [logo · Rubo AI · status] ...... [actions] ── */}
      <header
        className="shrink-0 grid items-center px-2.5"
        style={{
          height: 52,
          background: 'var(--header-bg)',
          borderBottom: '1px solid var(--header-bdr)',
          boxShadow: '0 2px 10px -6px rgba(0,0,0,0.45)',
          gridTemplateColumns: 'auto 1fr auto',
        }}
      >
        {/* Left: history toggle */}
        <HeaderBtn
          onClick={() => setView(view === 'history' ? 'chat' : 'history')}
          active={view === 'history'}
          title="历史对话"
        >
          <IconSidebar />
        </HeaderBtn>

        {/* Center: brand lockup */}
        <div className="flex items-center justify-center gap-2">
          <div
            style={{
              width: 26,
              height: 26,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 8,
              background: 'var(--surface-raised)',
              border: '1px solid var(--border)',
              boxShadow: 'inset 0 1px 0 var(--accent-muted)',
            }}
          >
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
              <path
                d="M2 3.5C2 2.94772 2.44772 2.5 3 2.5H11C11.5523 2.5 12 2.94772 12 3.5V9C12 9.55228 11.5523 10 11 10H8.5L6 12.5V10H3C2.44772 10 2 9.55228 2 9V3.5Z"
                stroke="var(--accent)"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <p
            className="font-display"
            style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)', margin: 0, lineHeight: 1.1, whiteSpace: 'nowrap' }}
          >
            Rubo<span style={{ color: 'var(--accent)' }}> AI</span>
          </p>
          <span
            style={{
              display: 'inline-block',
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: 'var(--status)',
              flexShrink: 0,
              boxShadow: '0 0 6px var(--status)',
              animation: 'status-pulse 2.4s ease-in-out infinite',
            }}
          />
        </div>

        {/* Right: actions */}
        <div className="flex items-center gap-0.5">
          <HeaderBtn
            onClick={() => setView(view === 'tweets' ? 'chat' : 'tweets')}
            active={view === 'tweets'}
            title="推文浏览记录"
          >
            <IconClock />
          </HeaderBtn>
          <HeaderBtn
            onClick={() => setView(view === 'watchlist' ? 'chat' : 'watchlist')}
            active={view === 'watchlist'}
            title="外宣名单"
          >
            <IconFlag />
          </HeaderBtn>
          <HeaderBtn
            onClick={() => setShowDailyWord((v) => !v)}
            active={showDailyWord}
            title="今日一言"
          >
            <IconQuote />
          </HeaderBtn>
          <HeaderBtn
            onClick={() => { setActiveSessionId(null); setView('chat'); }}
            active={false}
            title="新对话"
          >
            <IconCompose />
          </HeaderBtn>
          <HeaderBtn
            onClick={() => setView(view === 'settings' ? 'chat' : 'settings')}
            active={view === 'settings'}
            title="设置"
          >
            <IconGear />
          </HeaderBtn>
        </div>
      </header>

      {/* ── Daily word popover ── */}
      {showDailyWord && (
        <div
          ref={popoverRef}
          className="popover-appear"
          style={{
            position: 'absolute',
            top: 56,
            left: 8,
            right: 8,
            background: 'var(--pop-bg)',
            borderRadius: 12,
            padding: '14px 16px',
            boxShadow: '0 12px 40px rgba(0,0,0,0.4)',
            zIndex: 50,
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <p
              className="font-display"
              style={{
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--pop-muted)',
                margin: 0,
                letterSpacing: '0.1em',
              }}
            >
              今日一言
            </p>
            <button
              onClick={() => setShowDailyWord(false)}
              className="transition-colors duration-100"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--pop-muted)',
                cursor: 'pointer',
                padding: '2px 4px',
                lineHeight: 1,
                fontSize: 16,
                borderRadius: 4,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--pop-fg)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--pop-muted)')}
            >
              ×
            </button>
          </div>
          <p style={{ fontSize: 14, lineHeight: 1.75, margin: 0, color: 'var(--pop-body)' }}>
            {dailyWord}
          </p>
        </div>
      )}

      {/* ── Main content ── */}
      <div className="flex-1 overflow-hidden">
        {view === 'history' && (
          <SessionHistory
            sessions={sessions}
            activeSessionId={activeSessionId}
            onSelect={(id) => { setActiveSessionId(id); setView('chat'); }}
          />
        )}
        {view === 'tweets' && (
          <TweetHistory
            onReply={(text) => {
              handleNewTweetContext(text, 'reply');
            }}
          />
        )}
        {view === 'watchlist' && <Watchlist />}
        {view === 'chat' && (
          <ChatList
            messages={activeSession?.messages ?? []}
            isLoading={isLoading}
            streamingContent={streamingContent}
            avatar={avatar}
          />
        )}
        {view === 'settings' && (
          <div className="h-full overflow-y-auto px-4 py-5 view-appear">

            {/* ── Page title ── */}
            <div style={{ marginBottom: 22 }}>
              <h1
                className="font-display"
                style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', margin: 0, letterSpacing: '0.01em', lineHeight: 1.1 }}
              >
                设置
              </h1>
              <p style={{ fontSize: 12, color: 'var(--muted)', margin: '5px 0 0' }}>
                个性化你的 Rubo AI
              </p>
              <div
                style={{
                  height: 1,
                  marginTop: 14,
                  background: 'linear-gradient(90deg, var(--accent), var(--border) 55%, transparent)',
                }}
              />
            </div>

            {/* ── Theme picker ── */}
            <SettingsSection title="界面主题">
              <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--surface)' }}>
                {themes.map(({ key, label, sub, dot }, idx) => {
                  const isActive = theme === key;
                  return (
                    <button
                      key={key}
                      onClick={() => applyTheme(key)}
                      className="transition-colors duration-100"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        width: '100%',
                        padding: '11px 14px',
                        border: 'none',
                        borderTop: idx === 0 ? 'none' : '1px solid var(--border)',
                        background: isActive ? 'var(--accent-glow)' : 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                      onMouseEnter={(e) => {
                        if (!isActive) e.currentTarget.style.background = 'var(--hover)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = isActive ? 'var(--accent-glow)' : 'transparent';
                      }}
                    >
                      <span
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: '50%',
                          background: dot,
                          flexShrink: 0,
                          boxShadow: isActive ? `0 0 8px ${dot}40` : 'none',
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: isActive ? 600 : 400,
                            color: isActive ? 'var(--text)' : 'var(--text-secondary)',
                            fontFamily: 'inherit',
                            display: 'block',
                          }}
                        >
                          {label}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            color: 'var(--faint)',
                            fontFamily: 'inherit',
                          }}
                        >
                          {sub}
                        </span>
                      </div>
                      {isActive && (
                        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0 }}>
                          <path d="M2.5 7L5.5 10L11.5 4" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            </SettingsSection>

            {/* 推特净化已移至弹窗（popup），方便直接体验 */}

            {/* ── Avatar picker ── */}
            <SettingsSection title="Rubo 头像">
              <div style={{ display: 'flex', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
                {PRESET_AVATAR_KEYS.map((key) => {
                  const isActive = avatar === key;
                  return (
                    <button
                      key={key}
                      onClick={() => { setAvatar(key); avatarStorage.setValue(key); }}
                      className="transition-all duration-100"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 8,
                        padding: '12px 16px',
                        border: isActive ? '1.5px solid var(--accent)' : '1.5px solid var(--border)',
                        borderRadius: 12,
                        background: isActive ? 'var(--accent-glow)' : 'var(--surface)',
                        cursor: 'pointer',
                      }}
                      onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background = 'var(--hover)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = isActive ? 'var(--accent-glow)' : 'var(--surface)'; }}
                    >
                      <img
                        src={PRESET_IMAGES[key]}
                        alt={key}
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: '50%',
                          objectFit: 'cover',
                          border: isActive ? '2px solid var(--accent)' : '2px solid var(--border)',
                        }}
                      />
                      <span
                        style={{
                          fontSize: 11,
                          color: isActive ? 'var(--text)' : 'var(--muted)',
                          fontFamily: 'inherit',
                          fontWeight: isActive ? 600 : 400,
                        }}
                      >
                        {AVATAR_LABELS[key] ?? key}
                      </span>
                    </button>
                  );
                })}
                {getImageSrc(avatar) && !PRESET_AVATAR_KEYS.includes(avatar as typeof PRESET_AVATAR_KEYS[number]) && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 8,
                      padding: '12px 16px',
                      border: '1.5px solid var(--accent)',
                      borderRadius: 12,
                      background: 'var(--accent-glow)',
                    }}
                  >
                    <img
                      src={avatar}
                      alt="custom"
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '2px solid var(--accent)',
                      }}
                    />
                    <span style={{ fontSize: 11, color: 'var(--text)', fontFamily: 'inherit', fontWeight: 600 }}>
                      自定义
                    </span>
                  </div>
                )}
              </div>
              <label
                className="transition-all duration-100"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  padding: '10px 14px',
                  border: '1.5px dashed var(--border)',
                  borderRadius: 12,
                  background: 'var(--surface)',
                  color: 'var(--muted)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--accent)';
                  e.currentTarget.style.color = 'var(--accent)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border)';
                  e.currentTarget.style.color = 'var(--muted)';
                }}
              >
                <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} />
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
                  <path d="M8 2V11M4 6L8 2L12 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M2 13H14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                </svg>
                <span style={{ fontSize: 12, fontFamily: 'inherit' }}>上传自定义头像…</span>
              </label>
            </SettingsSection>

            {/* ── Template management ── */}
            <SettingsSection title="回复模板管理">
              <TemplateManager />
            </SettingsSection>

            {/* ── Data management ── */}
            <SettingsSection title="数据管理">
              <button
                onClick={clearHistory}
                className="transition-all duration-100"
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  textAlign: 'left',
                  background: 'var(--danger-bg)',
                  border: '1px solid var(--danger-bdr)',
                  borderRadius: 12,
                  fontSize: 13,
                  color: 'var(--danger)',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  fontWeight: 500,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.85')}
                onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
              >
                清除所有对话记录
              </button>
            </SettingsSection>

            {/* ── About ── */}
            <SettingsSection title="关于">
              <div
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: '12px 14px',
                }}
              >
                <p
                  className="font-display"
                  style={{ fontSize: 14, color: 'var(--text)', margin: '0 0 4px', fontWeight: 700 }}
                >
                  Rubo AI
                </p>
                <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 8px' }}>
                  AI 智能回复助手
                </p>
                <div
                  style={{
                    height: 1,
                    background: 'var(--border)',
                    margin: '8px 0',
                  }}
                />
                <p style={{ fontSize: 11, color: 'var(--faint)', margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                  版本 v1.0.0
                </p>
              </div>
            </SettingsSection>
          </div>
        )}
      </div>

      {/* Input only in chat view */}
      {view === 'chat' && <ChatInput onSend={handleSend} disabled={isLoading} />}
    </div>
  );
}
