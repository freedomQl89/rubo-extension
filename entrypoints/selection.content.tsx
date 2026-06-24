const MIN_CHARS = 5;
const BUTTON_W = 96;
const BUTTON_H = 28;
const GAP = 8;

let host: HTMLElement | null = null;

function remove() {
  host?.remove();
  host = null;
}

function show(mouseX: number, mouseY: number, text: string) {
  remove();

  // Position: above-right of cursor, clamped to viewport
  let left = mouseX + GAP;
  let top = mouseY - BUTTON_H - GAP;
  if (left + BUTTON_W > window.innerWidth - GAP) left = mouseX - BUTTON_W - GAP;
  if (top < GAP) top = mouseY + GAP;

  const el = document.createElement('div');
  el.setAttribute('data-rubo-selection-host', 'true');
  el.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;';

  const shadow = el.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    .btn {
      position: fixed;
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: ${BUTTON_H}px;
      padding: 0 11px;
      background: #1A1A1A;
      color: #FFFFFF;
      border: none;
      border-radius: 14px;
      font-size: 12px;
      font-weight: 500;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", sans-serif;
      -webkit-font-smoothing: antialiased;
      cursor: pointer;
      white-space: nowrap;
      user-select: none;
      box-shadow: 0 2px 12px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.06);
      transition: background 0.12s, transform 0.1s;
      transform-origin: center;
      animation: pop-in 0.12s cubic-bezier(0.34, 1.56, 0.64, 1) both;
    }
    .btn:hover { background: #333333; }
    .btn:active { transform: scale(0.95); }
    @keyframes pop-in {
      from { opacity: 0; transform: scale(0.85); }
      to   { opacity: 1; transform: scale(1); }
    }
  `;

  const btn = document.createElement('button');
  btn.className = 'btn';
  btn.style.cssText = `top:${top}px;left:${left}px;`;
  btn.innerHTML = `
    <svg width="11" height="11" viewBox="0 0 11 11" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M1 2C1 1.44772 1.44772 1 2 1H9C9.55228 1 10 1.44772 10 2V7C10 7.55228 9.55228 8 9 8H6.5L4 10V8H2C1.44772 8 1 7.55228 1 7V2Z" stroke="white" stroke-width="1.1" stroke-linejoin="round"/>
    </svg>
    Rubo 回复
  `;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    browser.runtime.sendMessage({ type: 'OPEN_SIDEPANEL', tweetText: text, mode: 'reply' });
    remove();
  });

  shadow.appendChild(style);
  shadow.appendChild(btn);
  document.body.appendChild(el);
  host = el;
}

export default defineContentScript({
  matches: ['*://twitter.com/*', '*://x.com/*'],
  main(ctx) {
    function onMouseUp(e: MouseEvent) {
      // Skip if the click was on our own button
      if ((e.composedPath() as EventTarget[]).includes(host as EventTarget)) return;

      setTimeout(() => {
        const text = window.getSelection()?.toString().trim() ?? '';
        if (text.length < MIN_CHARS) {
          remove();
          return;
        }
        show(e.clientX, e.clientY, text);
      }, 10);
    }

    function onMouseDown(e: MouseEvent) {
      // Keep the button if the user is pressing it
      if (host && (e.composedPath() as EventTarget[]).includes(host)) return;
      remove();
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') remove();
    }

    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);

    ctx.onInvalidated(() => {
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
      remove();
    });
  },
});
