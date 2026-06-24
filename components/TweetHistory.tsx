import { useEffect, useMemo, useState } from 'react';
import { TweetHistoryItem, tweetHistoryStorage, clearTweetHistory, deleteTweetHistoryItem } from '../utils/storage';

interface Props {
  onReply: (text: string) => void;
}

function formatTime(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin}分钟前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}小时前`;
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function EmptyState() {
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
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M12 8V12L15 15" stroke="var(--faint)" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="12" cy="12" r="9" stroke="var(--faint)" strokeWidth="1.4" />
        </svg>
      </div>
      <span style={{ fontSize: 13, color: 'var(--muted)' }}>暂无浏览记录，去推特逛一逛吧</span>
    </div>
  );
}

// ── Stats Panel ─────────────────────────────────────────────────────────────

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div
      style={{
        flex: 1,
        padding: '12px 10px',
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 10,
        textAlign: 'center',
      }}
    >
      <p style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent)', margin: '0 0 2px', lineHeight: 1.2 }}>
        {value}
      </p>
      <p style={{ fontSize: 11, color: 'var(--muted)', margin: 0 }}>{label}</p>
      {sub && <p style={{ fontSize: 10, color: 'var(--faint)', margin: '2px 0 0' }}>{sub}</p>}
    </div>
  );
}

function HourBar({ hour, count, max }: { hour: number; count: number; max: number }) {
  const pct = max > 0 ? (count / max) * 100 : 0;
  const isActive = count > 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, flex: 1 }}>
      <div
        style={{
          width: '100%',
          maxWidth: 14,
          height: 60,
          borderRadius: 4,
          background: 'var(--border)',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: `${pct}%`,
            background: isActive ? 'var(--accent)' : 'transparent',
            borderRadius: 4,
            transition: 'height 0.3s ease',
          }}
        />
      </div>
      <span style={{ fontSize: 9, color: 'var(--faint)', fontVariantNumeric: 'tabular-nums' }}>
        {hour}
      </span>
    </div>
  );
}

function StatsPanel({ items }: { items: TweetHistoryItem[] }) {
  const stats = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const weekAgo = now.getTime() - 7 * 86400000;

    const todayCount = items.filter((i) => new Date(i.timestamp).toDateString() === todayStr).length;
    const weekCount = items.filter((i) => i.timestamp >= weekAgo).length;

    const authorMap = new Map<string, { name: string; handle: string; count: number }>();
    for (const item of items) {
      const key = item.handle || item.author;
      if (!key) continue;
      const existing = authorMap.get(key);
      if (existing) {
        existing.count++;
      } else {
        authorMap.set(key, { name: item.author, handle: item.handle, count: 1 });
      }
    }
    const topAuthors = [...authorMap.values()].sort((a, b) => b.count - a.count).slice(0, 8);

    const hourCounts = new Array(24).fill(0);
    for (const item of items) {
      hourCounts[new Date(item.timestamp).getHours()]++;
    }
    const maxHour = Math.max(...hourCounts);

    const peakHour = hourCounts.indexOf(maxHour);

    const dayMap = new Map<string, number>();
    for (const item of items) {
      const dayKey = new Date(item.timestamp).toDateString();
      dayMap.set(dayKey, (dayMap.get(dayKey) ?? 0) + 1);
    }
    const avgPerDay = dayMap.size > 0 ? Math.round(items.length / dayMap.size) : 0;

    return { todayCount, weekCount, topAuthors, hourCounts, maxHour, peakHour, avgPerDay };
  }, [items]);

  return (
    <div className="h-full overflow-y-auto px-3 py-3 view-appear">
      {/* Summary cards */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <StatCard label="总浏览" value={items.length} />
        <StatCard label="今日" value={stats.todayCount} />
        <StatCard label="本周" value={stats.weekCount} />
        <StatCard label="日均" value={stats.avgPerDay} />
      </div>

      {/* Hourly distribution */}
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          padding: '14px 12px 10px',
          marginBottom: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)', margin: 0 }}>
            浏览时段分布
          </p>
          <span style={{ fontSize: 11, color: 'var(--faint)' }}>
            高峰 {stats.peakHour}:00
          </span>
        </div>
        <div style={{ display: 'flex', gap: 2 }}>
          {stats.hourCounts.map((count, hour) => (
            <HourBar key={hour} hour={hour} count={count} max={stats.maxHour} />
          ))}
        </div>
      </div>

      {/* Top authors */}
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          overflow: 'hidden',
        }}
      >
        <p
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--text)',
            margin: 0,
            padding: '12px 14px 8px',
          }}
        >
          常看作者 TOP {stats.topAuthors.length}
        </p>
        {stats.topAuthors.length === 0 && (
          <p style={{ fontSize: 12, color: 'var(--faint)', padding: '8px 14px 14px', margin: 0 }}>
            暂无数据
          </p>
        )}
        {stats.topAuthors.map((author, i) => {
          const barPct = stats.topAuthors[0].count > 0
            ? (author.count / stats.topAuthors[0].count) * 100
            : 0;
          return (
            <div
              key={author.handle || author.name}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 14px',
                borderTop: i > 0 ? '1px solid var(--border-subtle)' : 'none',
              }}
            >
              <span
                style={{
                  width: 18,
                  fontSize: 11,
                  fontWeight: 600,
                  color: i < 3 ? 'var(--accent)' : 'var(--faint)',
                  textAlign: 'center',
                  flexShrink: 0,
                }}
              >
                {i + 1}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span
                    className="truncate"
                    style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)', maxWidth: 100 }}
                  >
                    {author.name || author.handle}
                  </span>
                  {author.handle && author.name && (
                    <span className="truncate" style={{ fontSize: 11, color: 'var(--faint)', maxWidth: 80 }}>
                      {author.handle}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    height: 4,
                    borderRadius: 2,
                    background: 'var(--border)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${barPct}%`,
                      background: i < 3 ? 'var(--accent)' : 'var(--muted)',
                      borderRadius: 2,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  flexShrink: 0,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {author.count}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main Component ──────────────────────────────────────────────────────────

export default function TweetHistory({ onReply }: Props) {
  const [items, setItems] = useState<TweetHistoryItem[]>([]);
  const [tab, setTab] = useState<'list' | 'stats'>('list');
  const [search, setSearch] = useState('');
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  useEffect(() => {
    tweetHistoryStorage.getValue().then((v) => setItems(v ?? []));
    const unwatch = tweetHistoryStorage.watch((v) => setItems(v ?? []));
    return () => unwatch();
  }, []);

  const filtered = search.trim()
    ? items.filter(
        (item) =>
          item.content.toLowerCase().includes(search.toLowerCase()) ||
          item.author.toLowerCase().includes(search.toLowerCase()) ||
          item.handle.toLowerCase().includes(search.toLowerCase()),
      )
    : items;

  if (items.length === 0) return <EmptyState />;

  return (
    <div className="h-full flex flex-col view-appear">
      {/* Tab bar */}
      <div
        className="shrink-0 flex"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        {(['list', 'stats'] as const).map((t) => {
          const isActive = tab === t;
          const label = t === 'list' ? '浏览记录' : '统计面板';
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                flex: 1,
                padding: '10px 0',
                fontSize: 13,
                fontWeight: isActive ? 600 : 400,
                color: isActive ? 'var(--accent)' : 'var(--muted)',
                background: 'transparent',
                border: 'none',
                borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: 'all 0.15s',
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Stats tab */}
      {tab === 'stats' && <StatsPanel items={items} />}

      {/* List tab */}
      {tab === 'list' && (
        <>
          {/* Search + clear bar */}
          <div className="shrink-0 px-3 pt-3 pb-2 flex items-center gap-2">
            <div
              className="flex-1 flex items-center gap-2 px-3"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 20,
                height: 34,
              }}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ flexShrink: 0 }}>
                <circle cx="6" cy="6" r="4.5" stroke="var(--faint)" strokeWidth="1.2" />
                <path d="M9.5 9.5L12.5 12.5" stroke="var(--faint)" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索推文…"
                style={{
                  flex: 1,
                  border: 'none',
                  background: 'transparent',
                  outline: 'none',
                  fontSize: 13,
                  color: 'var(--text)',
                  fontFamily: 'inherit',
                }}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--faint)',
                    cursor: 'pointer',
                    fontSize: 14,
                    lineHeight: 1,
                    padding: 0,
                  }}
                >
                  ×
                </button>
              )}
            </div>
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => setShowConfirmClear(true)}
                title="清除浏览记录"
                style={{
                  width: 34,
                  height: 34,
                  border: 'none',
                  borderRadius: 10,
                  background: 'transparent',
                  color: 'var(--faint)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--danger-bg)';
                  e.currentTarget.style.color = 'var(--danger)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--faint)';
                }}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                  <path d="M2.5 4H11.5M5 4V3C5 2.44772 5.44772 2 6 2H8C8.55228 2 9 2.44772 9 3V4M3.5 4L4 11.5C4 12.0523 4.44772 12.5 5 12.5H9C9.55228 12.5 10 12.0523 10 11.5L10.5 4" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
                </svg>
              </button>
              {showConfirmClear && (
                <div
                  className="popover-appear"
                  style={{
                    position: 'absolute',
                    top: 38,
                    right: 0,
                    background: 'var(--pop-bg)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: '10px 12px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                    zIndex: 50,
                    width: 160,
                  }}
                >
                  <p style={{ fontSize: 12, color: 'var(--text)', margin: '0 0 8px' }}>
                    确认清除所有浏览记录？
                  </p>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => setShowConfirmClear(false)}
                      style={{
                        flex: 1,
                        padding: '5px 0',
                        fontSize: 12,
                        border: '1px solid var(--border)',
                        borderRadius: 6,
                        background: 'var(--surface)',
                        color: 'var(--text-secondary)',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      取消
                    </button>
                    <button
                      onClick={() => {
                        clearTweetHistory();
                        setShowConfirmClear(false);
                      }}
                      style={{
                        flex: 1,
                        padding: '5px 0',
                        fontSize: 12,
                        border: 'none',
                        borderRadius: 6,
                        background: 'var(--danger)',
                        color: '#fff',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontWeight: 600,
                      }}
                    >
                      清除
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Count */}
          <div className="shrink-0 px-4 pb-2">
            <span style={{ fontSize: 11, color: 'var(--faint)' }}>
              {search ? `找到 ${filtered.length} 条` : `共 ${items.length} 条浏览记录`}
            </span>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {filtered.length === 0 && (
              <div className="flex items-center justify-center py-12">
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>没有找到匹配的推文</span>
              </div>
            )}
            {filtered.map((item, i) => (
              <div
                key={item.id}
                className="px-4 py-3 transition-colors duration-100 msg-appear"
                style={{
                  borderBottom: '1px solid var(--border-subtle)',
                  animationDelay: `${Math.min(i * 0.03, 0.15)}s`,
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                {/* Author line */}
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="truncate"
                      style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', maxWidth: 120 }}
                    >
                      {item.author || '未知用户'}
                    </span>
                    {item.handle && (
                      <span
                        className="truncate"
                        style={{ fontSize: 12, color: 'var(--faint)', maxWidth: 100 }}
                      >
                        {item.handle}
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      color: 'var(--faint)',
                      flexShrink: 0,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatTime(item.timestamp)}
                  </span>
                </div>

                {/* Content */}
                <p
                  style={{
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    margin: '0 0 8px',
                    lineHeight: 1.6,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {item.content}
                </p>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onReply(item.content)}
                    style={{
                      padding: '3px 10px',
                      fontSize: 11,
                      fontWeight: 500,
                      border: '1px solid var(--accent)',
                      borderRadius: 14,
                      background: 'transparent',
                      color: 'var(--accent)',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--accent)';
                      e.currentTarget.style.color = 'var(--accent-fg)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--accent)';
                    }}
                  >
                    AI 回复
                  </button>
                  <button
                    onClick={() => {
                      try {
                        const u = new URL(item.url);
                        if (u.protocol === 'https:' || u.protocol === 'http:') window.open(item.url, '_blank');
                      } catch {}
                    }}
                    style={{
                      padding: '3px 10px',
                      fontSize: 11,
                      fontWeight: 500,
                      border: '1px solid var(--border)',
                      borderRadius: 14,
                      background: 'transparent',
                      color: 'var(--muted)',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--hover)';
                      e.currentTarget.style.color = 'var(--text-secondary)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--muted)';
                    }}
                  >
                    打开原推
                  </button>
                  <button
                    onClick={() => navigator.clipboard.writeText(item.content)}
                    title="复制内容"
                    style={{
                      width: 24,
                      height: 24,
                      border: 'none',
                      borderRadius: 6,
                      background: 'transparent',
                      color: 'var(--faint)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginLeft: 'auto',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--hover)';
                      e.currentTarget.style.color = 'var(--text-secondary)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--faint)';
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                      <rect x="4.5" y="4.5" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
                      <path d="M9.5 4.5V3C9.5 2.17157 8.82843 1.5 8 1.5H3C2.17157 1.5 1.5 2.17157 1.5 3V8C1.5 8.82843 2.17157 9.5 3 9.5H4.5" stroke="currentColor" strokeWidth="1.2" />
                    </svg>
                  </button>
                  <button
                    onClick={() => deleteTweetHistoryItem(item.id)}
                    title="删除记录"
                    style={{
                      width: 24,
                      height: 24,
                      border: 'none',
                      borderRadius: 6,
                      background: 'transparent',
                      color: 'var(--faint)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--danger-bg)';
                      e.currentTarget.style.color = 'var(--danger)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--faint)';
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
                      <path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
