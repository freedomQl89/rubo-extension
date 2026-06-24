import { useEffect, useMemo, useState } from 'react';
import hatImg from '../assets/hat.png';
import { remoteUiTextsStorage } from './remote-content';

export type AvatarType = string;

const PRESET_IMAGES: Record<string, string> = {
  hat1: hatImg,
};

export const PRESET_AVATAR_KEYS = ['hat1'] as const;

export const AVATAR_LABELS: Record<string, string> = {
  hat1: '御帽',
};

function getImageSrc(avatar: AvatarType): string | null {
  if (avatar in PRESET_IMAGES) return PRESET_IMAGES[avatar];
  if (avatar.startsWith('data:')) return avatar;
  return null;
}

// ── SVG 角色（保留作为降级） ───────────────────────────────────────────────────

export function BaoziSVG({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2.5 11Q2.5 3.5 10 3.5Q17.5 3.5 17.5 11Q17.5 18 10 18Q2.5 18 2.5 11Z"
        fill="#FFF3E0" stroke="#E0B67A" strokeWidth="1" />
      <path d="M10 3.5Q8.2 6 10 7.5" fill="#E0B67A" opacity="0.5" />
      <path d="M10 3.5Q7 5.5 8.5 7" stroke="#C9943A" strokeWidth="0.6" fill="none" />
      <path d="M10 3.5Q13 5.5 11.5 7" stroke="#C9943A" strokeWidth="0.6" fill="none" />
      <circle cx="7.5" cy="12" r="1.1" fill="#5D3A1A" />
      <circle cx="12.5" cy="12" r="1.1" fill="#5D3A1A" />
      <path d="M7.5 14.5Q10 16 12.5 14.5" stroke="#5D3A1A" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function WinnieSVG({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="4" cy="4.5" r="2.5" fill="#F5C542" />
      <circle cx="4" cy="4.5" r="1.3" fill="#E09020" />
      <circle cx="16" cy="4.5" r="2.5" fill="#F5C542" />
      <circle cx="16" cy="4.5" r="1.3" fill="#E09020" />
      <circle cx="10" cy="11.5" r="7.5" fill="#F5C542" />
      <ellipse cx="10" cy="14.5" rx="3" ry="2" fill="#E09020" />
      <circle cx="7" cy="10" r="1.1" fill="#3D2B1F" />
      <circle cx="13" cy="10" r="1.1" fill="#3D2B1F" />
      <ellipse cx="10" cy="13.5" rx="1" ry="0.8" fill="#3D2B1F" />
      <path d="M7.5 16Q10 17.5 12.5 16" stroke="#3D2B1F" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function CrownSVG({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="10" cy="13" r="6.5" fill="#F0F0F0" stroke="#DCDCDC" strokeWidth="0.8" />
      <path d="M5 10.5L7 7L10 9L13 7L15 10.5" stroke="#FFB800" strokeWidth="1.5" fill="none"
        strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="7.5" cy="13" r="1" fill="#444" />
      <circle cx="12.5" cy="13" r="1" fill="#444" />
      <path d="M7.5 16Q10 17.5 12.5 16" stroke="#444" strokeWidth="0.9" fill="none" strokeLinecap="round" />
    </svg>
  );
}

// ── 消息旁头像圆 ───────────────────────────────────────────────────────────────

export function AvatarCircle({ avatar, size = 36 }: { avatar: AvatarType; size?: number }) {
  const imgSrc = getImageSrc(avatar);
  if (imgSrc) {
    return (
      <div style={{
        width: size, height: size, borderRadius: '50%',
        overflow: 'hidden',
        border: '1.5px solid rgba(0,0,0,0.08)',
        flexShrink: 0,
      }}>
        <img src={imgSrc} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
    );
  }

  // Legacy SVG fallback
  const AVATAR_BG: Record<string, string> = {
    baozi: '#FFF3E0', winnie: '#FFF8E1', crown: '#F5F5F5',
  };
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: AVATAR_BG[avatar] ?? '#F9F9F9',
      border: '1.5px solid rgba(0,0,0,0.08)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0,
    }}>
      {avatar === 'baozi' && <BaoziSVG size={size * 0.7} />}
      {avatar === 'winnie' && <WinnieSVG size={size * 0.7} />}
      {avatar === 'crown' && <CrownSVG size={size * 0.7} />}
    </div>
  );
}

// ── 打字动画 ───────────────────────────────────────────────────────────────────

export const DEFAULT_THINKING_TEXTS = [
  '思考中…',
  '正在分析…',
  '生成回复中…',
  '请稍候…',
];

export function TypingAnimation({ avatar }: { avatar: AvatarType }) {
  const imgSrc = getImageSrc(avatar);
  const [texts, setTexts] = useState(DEFAULT_THINKING_TEXTS);

  useEffect(() => {
    remoteUiTextsStorage.getValue().then((v) => {
      if (v.thinkingTexts?.length) setTexts(v.thinkingTexts);
    });
  }, []);

  const thinkingText = useMemo(
    () => texts[Math.floor(Math.random() * texts.length)],
    [texts],
  );

  if (imgSrc) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ animation: 'rubo-bob 1s ease-in-out infinite', flexShrink: 0 }}>
          <img src={imgSrc} alt="avatar" style={{
            width: 28, height: 28, borderRadius: '50%', objectFit: 'cover',
            display: 'block', border: '1px solid rgba(0,0,0,0.08)',
          }} />
        </div>
        <span style={{ fontSize: 11, color: '#CCCCCC' }}>{thinkingText}</span>
      </div>
    );
  }

  if (avatar === 'baozi') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
        <div style={{ display: 'flex', gap: 5, height: 12 }}>
          {[0, 0.35, 0.7].map((delay) => (
            <span key={delay} style={{
              width: 4, height: 4, borderRadius: '50%', background: '#DDDDDD', display: 'inline-block',
              animation: `rubo-steam 1.6s ease-out infinite ${delay}s`,
            }} />
          ))}
        </div>
        <div style={{ animation: 'rubo-bob 1s ease-in-out infinite' }}>
          <BaoziSVG size={24} />
        </div>
      </div>
    );
  }

  if (avatar === 'winnie') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div style={{ animation: 'rubo-wobble 0.9s ease-in-out infinite' }}>
          <WinnieSVG size={22} />
        </div>
        <span style={{ fontSize: 11, color: '#CCCCCC' }}>{thinkingText}</span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <div style={{ display: 'flex', gap: 4 }}>
        {['-0.3s', '-0.15s', '0s'].map((delay) => (
          <span key={delay} style={{
            width: 6, height: 6, borderRadius: '50%', background: '#CCCCCC', display: 'inline-block',
            animation: `bounce 1s ease-in-out infinite ${delay}`,
          }} />
        ))}
      </div>
      <span style={{ fontSize: 11, color: '#CCCCCC' }}>{thinkingText}</span>
    </div>
  );
}

export { getImageSrc, PRESET_IMAGES };
