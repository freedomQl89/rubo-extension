import { useEffect, useState } from 'react';
import {
  AdBlockSettings,
  AdBlockStats,
  adBlockStorage,
  adBlockStatsStorage,
} from '../utils/storage';

const TOGGLES: { key: keyof AdBlockSettings; label: string }[] = [
  { key: 'hideAds', label: '去广告' },
  { key: 'hideRecommendations', label: '去推荐' },
  { key: 'hideSidebar', label: '隐藏右侧栏' },
  { key: 'hideGrokButton', label: '隐藏 Grok 按钮' },
  { key: 'hideChatButton', label: '隐藏聊天按钮' },
];

const DEFAULTS: AdBlockSettings = {
  hideAds: true,
  hideRecommendations: true,
  hideSidebar: true,
  hideGrokButton: true,
  hideChatButton: true,
};

/**
 * 推特净化面板 —— 开关实时写入 adBlockStorage，twitter.content.tsx 监听后立刻生效。
 * 用在 popup 里，让用户开箱即用地体验净化效果。样式走主题 token，跨主题自适配。
 */
export default function AdBlockPanel() {
  const [settings, setSettings] = useState<AdBlockSettings>(DEFAULTS);
  const [stats, setStats] = useState<AdBlockStats>({ adsBlocked: 0, recsBlocked: 0, date: '' });

  useEffect(() => {
    adBlockStorage.getValue().then(setSettings);
    adBlockStatsStorage.getValue().then(setStats);
    const unwatchSettings = adBlockStorage.watch((v) => v && setSettings(v));
    const unwatchStats = adBlockStatsStorage.watch((v) => v && setStats(v));
    return () => { unwatchSettings(); unwatchStats(); };
  }, []);

  function toggle(key: keyof AdBlockSettings) {
    const next = { ...settings, [key]: !settings[key] };
    setSettings(next);
    adBlockStorage.setValue(next);
  }

  const onCount = TOGGLES.filter((t) => settings[t.key]).length;
  const showStats = stats.adsBlocked > 0 || stats.recsBlocked > 0;

  return (
    <div>
      <div className="eyebrow eyebrow-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span>推特净化</span>
        <span style={{ fontSize: 9.5, color: 'var(--muted)', letterSpacing: '0.06em', fontWeight: 500 }}>
          {onCount}/{TOGGLES.length} 已开
        </span>
      </div>

      <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--surface)' }}>
        {TOGGLES.map(({ key, label }, idx) => (
          <div
            key={key}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '9px 13px',
              borderTop: idx === 0 ? 'none' : '1px solid var(--border)',
            }}
          >
            <span style={{ fontSize: 13, color: 'var(--text)' }}>{label}</span>
            <button
              onClick={() => toggle(key)}
              aria-pressed={settings[key]}
              aria-label={label}
              style={{
                width: 40,
                height: 22,
                borderRadius: 11,
                border: 'none',
                padding: 2,
                cursor: 'pointer',
                background: settings[key] ? 'var(--accent)' : 'var(--faint)',
                boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.18)',
                transition: 'background 0.2s',
                flexShrink: 0,
                position: 'relative',
              }}
            >
              <span
                style={{
                  display: 'block',
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: '#fff',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.35)',
                  transition: 'transform 0.24s cubic-bezier(0.34, 1.56, 0.64, 1)',
                  transform: settings[key] ? 'translateX(18px)' : 'translateX(0)',
                }}
              />
            </button>
          </div>
        ))}
      </div>

      {showStats && (
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          {([
            ['今日拦广告', stats.adsBlocked],
            ['今日拦推荐', stats.recsBlocked],
          ] as const).map(([label, n]) => (
            <div
              key={label}
              style={{
                flex: 1,
                padding: '7px 0',
                background: 'var(--accent-muted)',
                border: '1px solid var(--border)',
                borderRadius: 10,
                textAlign: 'center',
              }}
            >
              <span style={{ display: 'block', fontSize: 17, fontWeight: 700, color: 'var(--accent)', lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>
                {n}
              </span>
              <span style={{ fontSize: 10, color: 'var(--muted)' }}>{label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
