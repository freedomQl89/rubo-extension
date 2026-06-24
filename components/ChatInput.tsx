import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { remoteMemeWordsStorage } from '../utils/remote-content';

interface Props {
  onSend: (content: string) => void;
  disabled?: boolean;
}

const DEFAULT_PLACEHOLDERS = [
  '输入消息…',
  '说点什么…',
  '有什么想法？',
];

export default function ChatInput({ onSend, disabled }: Props) {
  const [value, setValue] = useState('');
  const [gangCiOpen, setGangCiOpen] = useState(false);
  const [activeCat, setActiveCat] = useState(0);
  const [categories, setCategories] = useState<{ label: string; words: string[] }[]>([]);
  const [placeholders, setPlaceholders] = useState(DEFAULT_PLACEHOLDERS);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const capsuleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    remoteMemeWordsStorage.getValue().then((v) => {
      if (v.categories?.length) setCategories(v.categories);
      if (v.placeholders?.length) setPlaceholders(v.placeholders);
    });
    const unwatch = remoteMemeWordsStorage.watch((v) => {
      if (v.categories?.length) setCategories(v.categories);
      if (v.placeholders?.length) setPlaceholders(v.placeholders);
    });
    return () => unwatch();
  }, []);

  function submit() {
    const content = value.trim();
    if (!content || disabled) return;
    onSend(content);
    setValue('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  function autoResize() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 140) + 'px';
  }

  function insertWord(word: string) {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + word + value.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + word.length, start + word.length);
    });
  }

  const placeholder = useMemo(() => placeholders[Math.floor(Math.random() * placeholders.length)], []);
  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div className="shrink-0 relative" style={{ background: 'var(--bg)' }}>
      {/* Meme word tray — categorized tabs */}
      {gangCiOpen && (
        <div
          className="absolute left-3 right-3 popover-appear"
          style={{
            bottom: '100%',
            marginBottom: 4,
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 16,
            boxShadow: '0 -4px 20px rgba(0,0,0,0.2)',
            overflow: 'hidden',
          }}
        >
          {/* Category tabs */}
          <div
            style={{
              display: 'flex',
              gap: 0,
              borderBottom: '1px solid var(--border)',
              overflowX: 'auto',
              scrollbarWidth: 'none',
            }}
          >
            {categories.map((cat, i) => {
              const isActive = activeCat === i;
              return (
                <button
                  key={cat.label}
                  onClick={() => setActiveCat(i)}
                  style={{
                    flex: '0 0 auto',
                    padding: '7px 12px',
                    fontSize: 11,
                    fontWeight: isActive ? 600 : 400,
                    color: isActive ? 'var(--accent)' : 'var(--muted)',
                    background: isActive ? 'var(--accent-muted)' : 'transparent',
                    border: 'none',
                    borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.1s',
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Words grid */}
          <div
            style={{
              padding: '8px 10px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              maxHeight: 150,
              overflowY: 'auto',
            }}
          >
            {categories[activeCat].words.map((word) => (
              <button
                key={word}
                onClick={() => insertWord(word)}
                className="transition-all duration-100"
                style={{
                  padding: '4px 11px',
                  fontSize: 12,
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  borderRadius: 20,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--accent)';
                  e.currentTarget.style.color = 'var(--accent-fg)';
                  e.currentTarget.style.borderColor = 'var(--accent)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--bg)';
                  e.currentTarget.style.color = 'var(--text-secondary)';
                  e.currentTarget.style.borderColor = 'var(--border)';
                }}
              >
                {word}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Capsule input — ChatGPT/Gemini style */}
      <div className="px-3 pt-1.5 pb-3">
        <div
          ref={capsuleRef}
          className="input-capsule transition-all duration-150"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 24,
            overflow: 'hidden',
          }}
        >
          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onInput={autoResize}
            onFocus={() => {
              if (capsuleRef.current) {
                capsuleRef.current.style.borderColor = 'var(--accent)';
                capsuleRef.current.style.boxShadow = '0 0 0 2px var(--accent-muted)';
              }
            }}
            onBlur={() => {
              if (capsuleRef.current) {
                capsuleRef.current.style.borderColor = 'var(--border)';
                capsuleRef.current.style.boxShadow = 'none';
              }
            }}
            placeholder={placeholder}
            disabled={disabled}
            rows={1}
            className="w-full bg-transparent resize-none outline-none px-4 pt-3.5 pb-1"
            style={{
              fontSize: 14,
              lineHeight: 1.6,
              color: 'var(--text)',
              minHeight: 24,
            }}
          />

          {/* Bottom toolbar inside capsule */}
          <div className="flex items-center justify-between px-2.5 pb-2.5 pt-0.5">
            {/* Left tools */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => setGangCiOpen((v) => !v)}
                title="梗词快捷面板"
                className="transition-all duration-100"
                style={{
                  width: 32,
                  height: 32,
                  border: 'none',
                  background: gangCiOpen ? 'var(--accent-muted)' : 'transparent',
                  color: gangCiOpen ? 'var(--accent)' : 'var(--faint)',
                  borderRadius: 10,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 14,
                  fontWeight: 700,
                  fontFamily: 'inherit',
                }}
                onMouseEnter={(e) => {
                  if (!gangCiOpen) {
                    e.currentTarget.style.background = 'var(--hover)';
                    e.currentTarget.style.color = 'var(--text-secondary)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!gangCiOpen) {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.color = 'var(--faint)';
                  }
                }}
              >
                梗
              </button>
            </div>

            {/* Right: send */}
            <button
              onClick={submit}
              disabled={!canSend}
              aria-label="发送"
              className="shrink-0 flex items-center justify-center transition-all duration-150"
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: canSend ? 'var(--accent)' : 'var(--surface-raised)',
                color: canSend ? 'var(--accent-fg)' : 'var(--faint)',
                border: 'none',
                cursor: canSend ? 'pointer' : 'default',
              }}
            >
              {/* Arrow-up icon like ChatGPT */}
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M9 14V5M9 5L5 9M9 5L13 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
