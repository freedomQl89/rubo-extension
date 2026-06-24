import { useEffect } from 'react';
import { themeStorage } from '../../utils/storage';
import AdBlockPanel from '../../components/AdBlockPanel';

const TONES = [
  { emoji: '🔥', label: '辱一下' },
  { emoji: '😏', label: '阴阳' },
  { emoji: '🚀', label: '加速' },
  { emoji: '🐻', label: '亲自' },
];

export default function App() {
  useEffect(() => {
    themeStorage.getValue().then((t) =>
      document.documentElement.setAttribute('data-theme', t),
    );
  }, []);

  async function openSidePanel() {
    // sidePanel.open() 必须在用户手势上下文里直接调用，不能绕后台消息（会丢手势 → 失败）
    try {
      const win = await chrome.windows.getCurrent();
      if (win.id != null) await chrome.sidePanel.open({ windowId: win.id });
      window.close();
    } catch (err) {
      console.error('[Rubo] open side panel failed', err);
    }
  }

  return (
    <div className="pop">
      <div className="grain" />
      <div className="glow" />

      <div className="content">
        {/* ── 印 + 字号 ── */}
        <header className="brand rise" style={{ animationDelay: '0s' }}>
          <div className="seal font-display" aria-hidden>包</div>
          <div>
            <p className="wordmark font-display">
              Rubo<span className="wordmark-ai"> AI</span>
            </p>
            <p className="tagline">你的赛博嘴替 · 一键开喷</p>
          </div>
        </header>

        <hr className="hairline" />

        {/* ── 四般语气 ── */}
        <section className="block rise" style={{ animationDelay: '0.06s' }}>
          <p className="eyebrow">四般语气</p>
          <div className="chip-row">
            {TONES.map((t) => (
              <div key={t.label} className="chip">
                <span className="chip-emoji">{t.emoji}</span>
                <span className="chip-label">{t.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ── 推特净化（实时生效） ── */}
        <section className="block rise" style={{ animationDelay: '0.12s' }}>
          <AdBlockPanel />
        </section>

        {/* ── 召唤 ── */}
        <div className="rise" style={{ marginTop: 18, animationDelay: '0.18s' }}>
          <button className="cta" onClick={openSidePanel}>
            召唤包子帝
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path d="M3 8h9M9 5l3 3-3 3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        {/* ── 状态 ── */}
        <div className="status rise" style={{ animationDelay: '0.24s' }}>
          <span className="status-dot" />
          听候差遣
        </div>
      </div>
    </div>
  );
}
