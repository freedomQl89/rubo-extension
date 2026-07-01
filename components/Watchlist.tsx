import { useEffect, useState } from 'react';
import {
  WatchAccount,
  WatchCategory,
  WATCH_CATEGORY_LABELS,
  watchlistStorage,
  remoteWatchlistStorage,
  mergeWatchlists,
  addWatchAccount,
  removeWatchAccount,
  normalizeHandle,
} from '../utils/storage';
import { fetchRemoteWatchlist } from '../utils/remote-content';

const CATEGORIES: { key: WatchCategory; label: string }[] = [
  { key: 'other', label: '外宣' },
  { key: 'media', label: '官媒' },
  { key: 'official', label: '官员' },
  { key: 'troll', label: '网评员' },
];

const CATEGORY_COLOR: Record<WatchCategory, string> = {
  official: '#C00000',
  media: '#B8860B',
  troll: '#8A2BE2',
  other: '#C00000',
};

// 头像：优先真实头像(内容脚本回填) → unavatar 按 handle 拉取 → 首字母兜底
function AccountAvatar({ acc, size = 40 }: { acc: WatchAccount; size?: number }) {
  const sources = [
    acc.avatarUrl,
    `https://unavatar.io/x/${acc.handle}?fallback=false`,
  ].filter(Boolean) as string[];
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [acc.avatarUrl]);
  const color = CATEGORY_COLOR[acc.category ?? 'other'];
  const base: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    flexShrink: 0,
    border: '1.5px solid ' + color,
    objectFit: 'cover',
  };
  if (idx < sources.length) {
    return (
      <img
        src={sources[idx]}
        alt=""
        style={base}
        referrerPolicy="no-referrer"
        onError={() => setIdx((i) => i + 1)}
      />
    );
  }
  return (
    <div
      style={{
        ...base,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: color,
        color: '#fff',
        fontWeight: 700,
        fontSize: size * 0.4,
      }}
    >
      {acc.handle.charAt(0).toUpperCase()}
    </div>
  );
}

export default function Watchlist() {
  const [manual, setManual] = useState<WatchAccount[]>([]);
  const [remote, setRemote] = useState<WatchAccount[]>([]);
  const [syncing, setSyncing] = useState(false);
  const list = mergeWatchlists(remote, manual);
  const [handle, setHandle] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<WatchCategory>('other');
  const [error, setError] = useState('');
  const [previewHandle, setPreviewHandle] = useState('');

  useEffect(() => {
    watchlistStorage.getValue().then((v) => setManual(v ?? []));
    remoteWatchlistStorage.getValue().then((v) => setRemote(v ?? []));
    const u1 = watchlistStorage.watch((v) => setManual(v ?? []));
    const u2 = remoteWatchlistStorage.watch((v) => setRemote(v ?? []));
    // 初始名单为空时自动从 GitHub 拉取（TTL 内不会重复请求）
    fetchRemoteWatchlist();
    return () => { u1(); u2(); };
  }, []);

  async function sync() {
    if (syncing) return;
    setSyncing(true);
    try {
      await fetchRemoteWatchlist(true);
    } finally {
      setSyncing(false);
    }
  }

  // 输入 handle 时防抖预览头像，避免每次按键都请求 unavatar
  useEffect(() => {
    const t = setTimeout(() => setPreviewHandle(normalizeHandle(handle)), 400);
    return () => clearTimeout(t);
  }, [handle]);

  async function handleAdd() {
    setError('');
    const norm = normalizeHandle(handle);
    if (!norm) {
      setError('请输入有效的 @用户名 或主页链接');
      return;
    }
    const ok = await addWatchAccount({ handle: norm, name, category });
    if (!ok) {
      setError(`@${norm} 已在名单里了`);
      return;
    }
    setHandle('');
    setName('');
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '8px 10px',
    borderRadius: 8,
    background: 'var(--surface-raised)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    fontSize: 13,
    outline: 'none',
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-5 view-appear">
      {/* Title */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <h1
            className="font-display"
            style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)', margin: 0, lineHeight: 1.1 }}
          >
            外宣名单
          </h1>
          <button
            onClick={sync}
            disabled={syncing}
            title="从 GitHub 同步名单"
            style={{
              flexShrink: 0,
              padding: '5px 12px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: 'var(--surface-raised)',
              color: 'var(--text)',
              fontSize: 12,
              fontWeight: 600,
              cursor: syncing ? 'default' : 'pointer',
              opacity: syncing ? 0.6 : 1,
            }}
          >
            {syncing ? '同步中…' : '⟳ 同步'}
          </button>
        </div>
        <p style={{ fontSize: 12, color: 'var(--muted)', margin: '5px 0 0' }}>
          中共官方 / 网评员账号。名单里的账号浏览推特时会在其帖子和主页自动标红。名单从 GitHub 同步，也可手动添加。
        </p>
        <div
          style={{
            height: 1,
            marginTop: 14,
            background: 'linear-gradient(90deg, var(--accent), var(--border) 55%, transparent)',
          }}
        />
      </div>

      {/* Add form */}
      <div
        style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          padding: 12,
          marginBottom: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {previewHandle ? (
            <AccountAvatar
              key={previewHandle}
              acc={{ id: 'preview', handle: previewHandle, category, addedAt: 0 }}
              size={40}
            />
          ) : (
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                flexShrink: 0,
                border: '1.5px dashed var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--muted)',
                fontSize: 18,
              }}
            >
              @
            </div>
          )}
          <input
            style={{ ...inputStyle, flex: 1 }}
            placeholder="@用户名 或主页链接（如 @GuYanMuChan）"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          />
        </div>
        <input
          style={inputStyle}
          placeholder="备注名（可选，如 孤烟暮蝉）"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
        />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              onClick={() => setCategory(c.key)}
              style={{
                padding: '4px 12px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                border: '1px solid ' + (category === c.key ? CATEGORY_COLOR[c.key] : 'var(--border)'),
                background: category === c.key ? CATEGORY_COLOR[c.key] : 'transparent',
                color: category === c.key ? '#fff' : 'var(--muted)',
                transition: 'all 0.1s',
              }}
            >
              {c.label}
            </button>
          ))}
        </div>
        {error && <p style={{ fontSize: 12, color: '#e05555', margin: 0 }}>{error}</p>}
        <button
          onClick={handleAdd}
          style={{
            padding: '8px 0',
            borderRadius: 8,
            background: 'var(--accent)',
            color: 'var(--on-accent, #fff)',
            border: 'none',
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          加入名单
        </button>
      </div>

      {/* List */}
      {list.length === 0 ? (
        <p style={{ fontSize: 13, color: 'var(--muted)', textAlign: 'center', marginTop: 24 }}>
          名单还是空的，添加第一个吧。
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ fontSize: 11, color: 'var(--muted)', margin: '0 0 2px', letterSpacing: '0.05em' }}>
            共 {list.length} 个账号（远程 {list.filter((a) => a.source === 'remote').length} · 手动 {list.filter((a) => a.source === 'manual').length}）
          </p>
          {list.map((a) => (
            <div
              key={a.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 10,
              }}
            >
              <AccountAvatar acc={a} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--text)',
                      margin: 0,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    @{a.handle}
                  </p>
                  <span
                    style={{
                      flexShrink: 0,
                      padding: '1px 7px',
                      borderRadius: 999,
                      fontSize: 10,
                      fontWeight: 700,
                      color: '#fff',
                      background: CATEGORY_COLOR[a.category ?? 'other'],
                    }}
                  >
                    {WATCH_CATEGORY_LABELS[a.category ?? 'other']}
                  </span>
                  {a.source === 'remote' && (
                    <span
                      style={{
                        flexShrink: 0,
                        padding: '1px 7px',
                        borderRadius: 999,
                        fontSize: 10,
                        fontWeight: 700,
                        color: 'var(--muted)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      远程
                    </span>
                  )}
                </div>
                {(a.name || a.note) && (
                  <p
                    style={{
                      fontSize: 12,
                      color: 'var(--muted)',
                      margin: '2px 0 0',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {[a.name, a.note].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              {a.source === 'remote' ? (
                <span
                  title="来自 GitHub 同步，不可在此删除"
                  style={{ flexShrink: 0, color: 'var(--muted)', fontSize: 13, padding: '2px 4px', opacity: 0.5 }}
                >
                  🔒
                </span>
              ) : (
                <button
                  onClick={() => removeWatchAccount(a.id)}
                  title="移出名单"
                  style={{
                    flexShrink: 0,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--muted)',
                    cursor: 'pointer',
                    fontSize: 18,
                    lineHeight: 1,
                    padding: '2px 4px',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = '#e05555')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--muted)')}
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
