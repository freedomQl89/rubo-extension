import { storage } from 'wxt/utils/storage';

const SIZE = 44;
const EDGE_GAP = 16;
const FAB_TOP_KEY = 'local:rubo_fab_top';

export default defineContentScript({
  matches: ['*://twitter.com/*', '*://x.com/*'],
  runAt: 'document_idle',
  async main(ctx) {
    const host = document.createElement('div');
    host.setAttribute('data-rubo-fab', 'true');
    host.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;';

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      .fab {
        position: fixed;
        pointer-events: auto;
        width: ${SIZE}px;
        height: ${SIZE}px;
        right: ${EDGE_GAP}px;
        border-radius: 50%;
        border: none;
        background: #1A1A1A;
        color: #FFFFFF;
        cursor: grab;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 16px rgba(0,0,0,0.25), 0 0 0 1px rgba(255,255,255,0.06);
        transition: transform 0.15s, box-shadow 0.15s, opacity 0.15s;
        user-select: none;
        -webkit-user-select: none;
        opacity: 0.55;
      }
      .fab:hover {
        opacity: 1;
        transform: scale(1.08);
        box-shadow: 0 6px 24px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.1);
      }
      .fab:active {
        cursor: grabbing;
      }
      .fab.dragging {
        cursor: grabbing;
        opacity: 1;
        transform: scale(1.12);
        transition: box-shadow 0.15s;
      }
      .fab-label {
        position: fixed;
        pointer-events: none;
        right: ${EDGE_GAP + SIZE + 8}px;
        height: 28px;
        padding: 0 10px;
        border-radius: 6px;
        background: #1A1A1A;
        color: #FFFFFF;
        font-size: 12px;
        font-weight: 500;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", sans-serif;
        -webkit-font-smoothing: antialiased;
        line-height: 28px;
        white-space: nowrap;
        opacity: 0;
        transform: translateX(4px);
        transition: opacity 0.15s, transform 0.15s;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
      }
      .fab:hover ~ .fab-label {
        opacity: 1;
        transform: translateX(0);
      }
      .fab.dragging ~ .fab-label {
        opacity: 0;
      }
    `;

    const savedTop = await storage.getItem<number>(FAB_TOP_KEY);
    const initialTop = savedTop != null ? Math.min(Math.max(savedTop, EDGE_GAP), window.innerHeight - SIZE - EDGE_GAP) : Math.round(window.innerHeight * 0.6);

    const btn = document.createElement('button');
    btn.className = 'fab';
    btn.style.top = initialTop + 'px';
    btn.innerHTML = `
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M3 5C3 3.89543 3.89543 3 5 3H17C18.1046 3 19 3.89543 19 5V14C19 15.1046 18.1046 16 17 16H13L9 20V16H5C3.89543 16 3 15.1046 3 14V5Z" stroke="white" stroke-width="1.4" stroke-linejoin="round" fill="none"/>
        <text x="11" y="12.5" text-anchor="middle" font-size="7" font-weight="700" fill="white" font-family="sans-serif">R</text>
      </svg>
    `;

    const label = document.createElement('div');
    label.className = 'fab-label';
    label.textContent = '打开 Rubo';
    label.style.top = (initialTop + (SIZE - 28) / 2) + 'px';

    shadow.appendChild(style);
    shadow.appendChild(btn);
    shadow.appendChild(label);
    document.body.appendChild(host);

    let isDragging = false;
    let didDrag = false;
    let startY = 0;
    let startTop = 0;

    btn.addEventListener('mousedown', (e: MouseEvent) => {
      isDragging = true;
      didDrag = false;
      startY = e.clientY;
      startTop = parseInt(btn.style.top, 10);
      btn.classList.add('dragging');
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e: MouseEvent) => {
      if (!isDragging) return;
      const dy = e.clientY - startY;
      if (Math.abs(dy) > 3) didDrag = true;
      const newTop = Math.min(Math.max(startTop + dy, EDGE_GAP), window.innerHeight - SIZE - EDGE_GAP);
      btn.style.top = newTop + 'px';
      label.style.top = (newTop + (SIZE - 28) / 2) + 'px';
    });

    document.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      btn.classList.remove('dragging');
      storage.setItem(FAB_TOP_KEY, parseInt(btn.style.top, 10));
    });

    btn.addEventListener('click', (e: MouseEvent) => {
      if (didDrag) {
        e.preventDefault();
        return;
      }
      browser.runtime.sendMessage({ type: 'OPEN_SIDEPANEL_CLEAN' });
    });

    ctx.onInvalidated(() => {
      host.remove();
    });
  },
});
