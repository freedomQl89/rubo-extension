import { injectBarBefore } from '../utils/rubo-bar';
import { addTweetToHistory, customTemplatesStorage, adBlockStorage, AdBlockSettings, incrementBlockStat, watchlistStorage, remoteWatchlistStorage, getMergedWatchlist, WatchAccount, WATCH_CATEGORY_LABELS, normalizeHandle, setWatchAvatar } from '../utils/storage';
import { TemplateCategory } from '../utils/reply-templates';
import { remoteTemplatesStorage } from '../utils/remote-content';

function getTweetText(article: Element): string {
  return article.querySelector('[data-testid="tweetText"]')?.textContent?.trim() ?? '';
}

function getTweetAuthor(article: Element): { author: string; handle: string } {
  const userLinks = article.querySelectorAll('a[role="link"]');
  let author = '';
  let handle = '';
  for (const link of userLinks) {
    const href = (link as HTMLAnchorElement).href;
    if (href && /\/(x|twitter)\.com\/\w+$/.test(href)) {
      const spans = link.querySelectorAll('span');
      for (const span of spans) {
        const text = span.textContent?.trim() ?? '';
        if (text.startsWith('@')) {
          handle = text;
        } else if (text && !author && !text.includes('·') && !text.match(/^\d/)) {
          author = text;
        }
      }
      if (handle) break;
    }
  }
  return { author, handle };
}

function getTweetUrl(article: Element): string {
  const timeEl = article.querySelector('time');
  const link = timeEl?.closest('a');
  return link?.href ?? window.location.href;
}

function injectBar(article: Element) {
  injectBarBefore(
    article,
    getTweetText,
    (text) => browser.runtime.sendMessage({ type: 'OPEN_SIDEPANEL', tweetText: text, mode: 'reply' }),
    (text, mode) => browser.runtime.sendMessage({ type: 'OPEN_SIDEPANEL', tweetText: text, mode }),
  );
}

function scanTweets() {
  document
    .querySelectorAll('article[data-testid="tweet"]:not([data-rubo-processed])')
    .forEach(injectBar);
}

export default defineContentScript({
  matches: ['*://twitter.com/*', '*://x.com/*'],
  main(ctx) {
    let throttleTimer: ReturnType<typeof setTimeout> | null = null;

    function throttledScan() {
      if (throttleTimer) return;
      throttleTimer = setTimeout(() => {
        scanTweets();
        throttleTimer = null;
      }, 500);
    }

    scanTweets();

    const mutationObserver = new MutationObserver(throttledScan);
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    const viewedSet = new Set<string>();

    const viewObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const article = entry.target as Element;
          const content = getTweetText(article);
          if (!content || content.length < 5) continue;
          const { author, handle } = getTweetAuthor(article);
          const key = `${handle}:${content.slice(0, 80)}`;
          if (viewedSet.has(key)) continue;
          viewedSet.add(key);
          const url = getTweetUrl(article);
          addTweetToHistory({ author, handle, content, url });
        }
      },
      { threshold: 0.6 },
    );

    function observeArticles() {
      document.querySelectorAll('article[data-testid="tweet"]').forEach((article) => {
        if (!article.hasAttribute('data-rubo-viewed')) {
          article.setAttribute('data-rubo-viewed', '1');
          viewObserver.observe(article);
        }
      });
    }

    observeArticles();
    const viewScanObserver = new MutationObserver(() => observeArticles());
    viewScanObserver.observe(document.body, { childList: true, subtree: true });

    // ── 外宣名单标识：给名单里账号的帖子/主页自动标红 ──────────────────
    const WATCH_BADGE_CLASS = 'rubo-watch-badge';
    const WATCH_BANNER_ID = 'rubo-watch-profile-banner';
    let watchMap = new Map<string, WatchAccount>();

    function makeBadge(acc: WatchAccount): HTMLElement {
      const b = document.createElement('span');
      b.className = WATCH_BADGE_CLASS;
      b.textContent = '🚩 ' + WATCH_CATEGORY_LABELS[acc.category ?? 'other'];
      b.title = '外宣名单：' + (acc.name ? acc.name + ' · ' : '') + '@' + acc.handle
        + (acc.note ? '（' + acc.note + '）' : '');
      b.style.cssText =
        'display:inline-flex;align-items:center;margin-left:6px;padding:1px 7px;border-radius:999px;'
        + 'background:#c00000;color:#fff;font-size:11px;font-weight:700;line-height:1.5;'
        + 'vertical-align:middle;white-space:nowrap;cursor:default;';
      return b;
    }

    // 从「作者名/主页名」节点里抠出归一化 handle（找第一个 @xxx 的 span）
    function handleFromNode(node: Element | null): string {
      if (!node) return '';
      for (const span of node.querySelectorAll('span')) {
        const t = span.textContent?.trim() ?? '';
        if (t.startsWith('@')) return normalizeHandle(t);
      }
      return '';
    }

    // 已尝试回填头像的 handle，避免异步写盘间隙内重复写
    const avatarPending = new Set<string>();

    function captureAvatar(article: Element, acc: WatchAccount) {
      const raw = article.querySelector('img[src*="profile_images"]')?.getAttribute('src');
      if (!raw) return;
      // 用稍大一档的尺寸，列表更清晰
      const url = raw.replace(/_(normal|mini|x96)\./, '_bigger.');
      if (acc.avatarUrl === url || avatarPending.has(acc.handle)) return;
      avatarPending.add(acc.handle);
      setWatchAvatar(acc.handle, url).finally(() => avatarPending.delete(acc.handle));
    }

    function markPosts() {
      document.querySelectorAll('article[data-testid="tweet"]').forEach((article) => {
        const nameEl = article.querySelector('[data-testid="User-Name"]');
        if (!nameEl) return;
        const h = handleFromNode(nameEl);
        if (!h) return; // handle 尚未渲染，下次扫描再试
        const existing = nameEl.querySelector('.' + WATCH_BADGE_CLASS);
        const acc = watchMap.get(h);
        if (acc) {
          if (!existing) nameEl.appendChild(makeBadge(acc));
          captureAvatar(article, acc); // 顺手抓真实头像回填
        } else if (existing) {
          existing.remove(); // 已移出名单 → 去掉旧徽章
        }
      });
    }

    function markProfile() {
      const nameContainer = document.querySelector('[data-testid="UserName"]');
      const existing = document.getElementById(WATCH_BANNER_ID);
      const h = handleFromNode(nameContainer);
      const acc = h ? watchMap.get(h) : undefined;
      if (!acc || !nameContainer) { existing?.remove(); return; }
      if (existing && existing.getAttribute('data-handle') === h) return; // 已标同一账号
      existing?.remove();
      const banner = document.createElement('div');
      banner.id = WATCH_BANNER_ID;
      banner.setAttribute('data-handle', h);
      banner.textContent = '⚠️ 该账号已被标记为「' + WATCH_CATEGORY_LABELS[acc.category ?? 'other'] + '」'
        + (acc.name ? ' · ' + acc.name : '') + (acc.note ? ' · ' + acc.note : '');
      banner.style.cssText =
        'margin:8px 12px;padding:8px 12px;border-radius:10px;background:#c00000;color:#fff;'
        + 'font-size:13px;font-weight:700;line-height:1.5;';
      nameContainer.insertAdjacentElement('afterend', banner);
    }

    function scanWatchlist() {
      if (watchMap.size === 0) {
        document.querySelectorAll('.' + WATCH_BADGE_CLASS).forEach((n) => n.remove());
        document.getElementById(WATCH_BANNER_ID)?.remove();
        return;
      }
      markPosts();
      markProfile();
    }

    let watchTimer: ReturnType<typeof setTimeout> | null = null;
    function throttledWatchScan() {
      if (watchTimer) return;
      watchTimer = setTimeout(() => { scanWatchlist(); watchTimer = null; }, 400);
    }

    async function reloadWatchMap() {
      const merged = await getMergedWatchlist(); // 远程 + 手动合并
      watchMap = new Map(merged.map((a) => [a.handle, a]));
      scanWatchlist();
    }
    reloadWatchMap();
    const unwatchWatchlist = watchlistStorage.watch(() => reloadWatchMap());
    const unwatchRemoteWatchlist = remoteWatchlistStorage.watch(() => reloadWatchMap());

    const watchObserver = new MutationObserver(throttledWatchScan);
    watchObserver.observe(document.body, { childList: true, subtree: true });

    // ── Template injection into Twitter compose boxes ──────────────────────

    let builtinTemplates: TemplateCategory[] = [];
    let customCats: TemplateCategory[] = [];
    let allTemplates: TemplateCategory[] = [];

    function updateAllTemplates() {
      allTemplates = [...builtinTemplates, ...customCats];
    }

    remoteTemplatesStorage.getValue().then((remote) => {
      builtinTemplates = remote;
      updateAllTemplates();
    });
    const unwatchRemote = remoteTemplatesStorage.watch((remote) => {
      builtinTemplates = remote;
      updateAllTemplates();
    });

    customTemplatesStorage.getValue().then((custom) => {
      customCats = (custom ?? []).map((c) => ({ label: c.label, icon: c.icon, templates: c.templates }));
      updateAllTemplates();
    });
    const unwatchCustom = customTemplatesStorage.watch((custom) => {
      customCats = (custom ?? []).map((c) => ({ label: c.label, icon: c.icon, templates: c.templates }));
      updateAllTemplates();
    });

    let activeDropdown: HTMLElement | null = null;

    function closeDropdown() {
      if (activeDropdown) {
        activeDropdown.remove();
        activeDropdown = null;
      }
    }

    function insertIntoCompose(toolbar: Element, text: string) {
      const compose = toolbar.closest('[data-testid="tweetTextarea_0"]')?.parentElement?.parentElement
        ?? toolbar.parentElement;
      const textbox = compose?.querySelector<HTMLElement>('[role="textbox"][contenteditable="true"]')
        ?? document.querySelector<HTMLElement>('[role="textbox"][contenteditable="true"]');
      if (!textbox) return;
      textbox.focus();
      setTimeout(() => {
        document.execCommand('insertText', false, text);
      }, 50);
    }

    function showTemplateDropdown(anchor: HTMLElement, toolbar: Element) {
      closeDropdown();

      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;z-index:999999;';
      const rect = anchor.getBoundingClientRect();
      const panelW = 440;
      let left = rect.left - panelW + rect.width;
      if (left < 8) left = 8;
      if (left + panelW > window.innerWidth - 8) left = window.innerWidth - panelW - 8;
      host.style.left = `${left}px`;
      host.style.top = `${rect.bottom + 6}px`;
      document.body.appendChild(host);
      activeDropdown = host;

      const shadow = host.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = `
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .panel {
          display: flex; width: 440px; height: 360px; background: #1a1a2e; border: 1px solid #333;
          border-radius: 14px; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, sans-serif;
          box-shadow: 0 8px 32px rgba(0,0,0,0.5);
        }
        .sidebar {
          width: 110px; flex-shrink: 0; border-right: 1px solid #333;
          overflow-y: auto; scrollbar-width: thin; scrollbar-color: #444 transparent;
          padding: 6px 0;
        }
        .sidebar::-webkit-scrollbar { width: 3px; }
        .sidebar::-webkit-scrollbar-thumb { background: #444; border-radius: 2px; }
        .tab {
          display: flex; align-items: center; gap: 6; width: 100%;
          padding: 10px 12px; font-size: 12px; font-weight: 400;
          color: #888; background: transparent; border: none; border-left: 2px solid transparent;
          cursor: pointer; white-space: nowrap; font-family: inherit; transition: all 0.1s;
          text-align: left;
        }
        .tab:hover { color: #ccc; background: rgba(255,255,255,0.03); }
        .tab.active {
          color: #1d9bf0; font-weight: 600; background: rgba(29,155,240,0.08);
          border-left-color: #1d9bf0;
        }
        .tab-icon { font-size: 14px; flex-shrink: 0; }
        .content { flex: 1; overflow-y: auto; }
        .content::-webkit-scrollbar { width: 4px; }
        .content::-webkit-scrollbar-thumb { background: #444; border-radius: 2px; }
        .item {
          display: block; width: 100%; text-align: left; padding: 12px 16px;
          border: none; border-bottom: 1px solid #222; background: transparent;
          cursor: pointer; font-family: inherit;
        }
        .item:hover { background: rgba(29,155,240,0.06); }
        .item:last-child { border-bottom: none; }
        .item-title { font-size: 12px; font-weight: 600; color: #1d9bf0; margin-bottom: 4px; }
        .item-text {
          font-size: 12px; color: #aaa; line-height: 1.5;
          display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
        }
      `;
      shadow.appendChild(style);

      const panel = document.createElement('div');
      panel.className = 'panel';
      shadow.appendChild(panel);

      const sidebar = document.createElement('div');
      sidebar.className = 'sidebar';
      panel.appendChild(sidebar);

      const content = document.createElement('div');
      content.className = 'content';
      panel.appendChild(content);

      function renderCategory(catIdx: number) {
        sidebar.querySelectorAll('.tab').forEach((t, i) => {
          t.classList.toggle('active', i === catIdx);
        });
        content.innerHTML = '';
        const cat = allTemplates[catIdx];
        for (const tpl of cat.templates) {
          const item = document.createElement('button');
          item.className = 'item';
          const titleDiv = document.createElement('div');
          titleDiv.className = 'item-title';
          titleDiv.textContent = tpl.title;
          const textDiv = document.createElement('div');
          textDiv.className = 'item-text';
          textDiv.textContent = tpl.text;
          item.appendChild(titleDiv);
          item.appendChild(textDiv);
          item.addEventListener('click', () => {
            insertIntoCompose(toolbar, tpl.text);
            closeDropdown();
          });
          content.appendChild(item);
        }
      }

      allTemplates.forEach((cat, i) => {
        const tab = document.createElement('button');
        tab.className = 'tab';
        const icon = document.createElement('span');
        icon.className = 'tab-icon';
        icon.textContent = cat.icon;
        tab.appendChild(icon);
        tab.appendChild(document.createTextNode(cat.label));
        tab.addEventListener('click', () => renderCategory(i));
        sidebar.appendChild(tab);
      });

      renderCategory(0);

      setTimeout(() => {
        document.addEventListener('click', function handler(e: MouseEvent) {
          if (!host.contains(e.target as Node) && e.target !== anchor) {
            closeDropdown();
            document.removeEventListener('click', handler);
          }
        });
      }, 0);
    }

    function scanToolbars() {
      document.querySelectorAll('[data-testid="toolBar"]:not([data-rubo-tpl])').forEach((toolbar) => {
        toolbar.setAttribute('data-rubo-tpl', '1');

        const btn = document.createElement('div');
        btn.style.cssText = `
          display: inline-flex; align-items: center; justify-content: center;
          height: 34px; padding: 0 12px; margin-left: 4px;
          border-radius: 999px; cursor: pointer; user-select: none;
          font-size: 13px; font-weight: 600; font-family: -apple-system, BlinkMacSystemFont, sans-serif;
          color: #1d9bf0; background: transparent;
          border: 1px solid rgba(29,155,240,0.3);
          transition: background 0.15s, border-color 0.15s;
        `;
        btn.textContent = '模板';
        btn.title = 'Rubo 快捷回复模板';

        btn.addEventListener('mouseenter', () => {
          btn.style.background = 'rgba(29,155,240,0.1)';
          btn.style.borderColor = 'rgba(29,155,240,0.6)';
        });
        btn.addEventListener('mouseleave', () => {
          btn.style.background = 'transparent';
          btn.style.borderColor = 'rgba(29,155,240,0.3)';
        });
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (activeDropdown) {
            closeDropdown();
          } else {
            showTemplateDropdown(btn, toolbar);
          }
        });

        toolbar.appendChild(btn);
      });
    }

    const toolbarObserver = new MutationObserver(scanToolbars);
    toolbarObserver.observe(document.body, { childList: true, subtree: true });
    scanToolbars();

    // ── Ad & recommendation blocking (collapse with indicator) ────────────

    let currentAdBlock: AdBlockSettings = { hideAds: true, hideRecommendations: true, hideSidebar: true, hideGrokButton: true, hideChatButton: true };

    const GROK_CSS_ID = 'rubo-hide-grok';
    const GROK_STYLES = `
      [data-testid="GrokDrawerHeader"] { display: none !important; }
      [data-testid="GrokDrawerHeader"] ~ * { display: none !important; }
    `;

    const CHAT_CSS_ID = 'rubo-hide-chat';
    const CHAT_STYLES = `
      [data-testid="chat-drawer-main"] { display: none !important; }
      [data-testid="chat-drawer-main"] ~ * { display: none !important; }
    `;

    function applyGrokBlock(hide: boolean) {
      const existing = document.getElementById(GROK_CSS_ID);
      if (hide && !existing) {
        const el = document.createElement('style');
        el.id = GROK_CSS_ID;
        el.textContent = GROK_STYLES;
        document.head.appendChild(el);
      } else if (!hide && existing) {
        existing.remove();
      }
    }

    function applyChatBlock(hide: boolean) {
      const existing = document.getElementById(CHAT_CSS_ID);
      if (hide && !existing) {
        const el = document.createElement('style');
        el.id = CHAT_CSS_ID;
        el.textContent = CHAT_STYLES;
        document.head.appendChild(el);
      } else if (!hide && existing) {
        existing.remove();
      }
    }

    const SIDEBAR_CSS_ID = 'rubo-hide-sidebar';
    const SIDEBAR_STYLES = `
      /* Hide sidebar content but keep search box */
      [data-testid="sidebarColumn"] > div > div > div > div > div > div:not(:has([data-testid="SearchBox_Search_Input"])) {
        display: none !important;
      }
      /* Also hide via direct children after the search */
      [data-testid="sidebarColumn"] [data-testid="trend"] { display: none !important; }
      [data-testid="sidebarColumn"] [data-testid="UserCell"] { display: none !important; }
      [data-testid="sidebarColumn"] a[href="/i/verified-choose"] { display: none !important; }
      [data-testid="sidebarColumn"] a[href="/i/premium_sign_up"] { display: none !important; }
      /* Hide section headings and "Show more" links below search */
      [data-testid="sidebarColumn"] [role="heading"] { display: none !important; }
      [data-testid="sidebarColumn"] a[href*="/trends"],
      [data-testid="sidebarColumn"] a[href*="/who_to_follow"],
      [data-testid="sidebarColumn"] a[href*="/i/connect_people"] { display: none !important; }
      /* Hide the footer links */
      [data-testid="sidebarColumn"] nav[role="navigation"] { display: none !important; }
    `;

    function applySidebarBlock(hide: boolean) {
      const existing = document.getElementById(SIDEBAR_CSS_ID);
      if (hide && !existing) {
        const el = document.createElement('style');
        el.id = SIDEBAR_CSS_ID;
        el.textContent = SIDEBAR_STYLES;
        document.head.appendChild(el);
      } else if (!hide && existing) {
        existing.remove();
      }
    }

    function createIndicatorBar(type: 'ad' | 'rec', contentEl: HTMLElement): HTMLElement {
      const label = type === 'ad' ? '推广内容' : '推荐内容';
      const icon = type === 'ad' ? '🛡️' : '📌';
      const bar = document.createElement('div');
      bar.setAttribute('data-rubo-bar-type', type);
      bar.style.cssText = `
        display: flex; align-items: center; justify-content: space-between;
        padding: 8px 16px; margin: 2px 0;
        background: rgba(29,155,240,0.04); border: 1px solid rgba(29,155,240,0.12);
        border-radius: 8px; cursor: pointer; user-select: none;
        font-family: -apple-system, BlinkMacSystemFont, sans-serif;
        transition: background 0.15s;
      `;
      const left = document.createElement('span');
      left.style.cssText = 'font-size: 13px; color: #71767b;';
      left.textContent = `${icon} Rubo 已拦截 · ${label}`;
      const right = document.createElement('span');
      right.style.cssText = 'font-size: 12px; color: #1d9bf0; font-weight: 500;';
      right.textContent = '查看 ▸';

      bar.appendChild(left);
      bar.appendChild(right);

      let expanded = false;
      contentEl.style.display = 'none';

      bar.addEventListener('mouseenter', () => {
        bar.style.background = 'rgba(29,155,240,0.08)';
      });
      bar.addEventListener('mouseleave', () => {
        bar.style.background = 'rgba(29,155,240,0.04)';
      });
      bar.addEventListener('click', () => {
        expanded = !expanded;
        contentEl.style.display = expanded ? '' : 'none';
        right.textContent = expanded ? '收起 ▴' : '查看 ▸';
        bar.style.borderBottomLeftRadius = expanded ? '0' : '8px';
        bar.style.borderBottomRightRadius = expanded ? '0' : '8px';
        bar.style.marginBottom = expanded ? '0' : '2px';
        if (expanded) {
          contentEl.style.opacity = '0.55';
          contentEl.style.borderLeft = '2px solid rgba(29,155,240,0.3)';
        }
      });

      return bar;
    }

    function collapseCell(cell: HTMLElement, type: 'ad' | 'rec') {
      if (cell.hasAttribute('data-rubo-collapsed')) return;
      cell.setAttribute('data-rubo-collapsed', type);

      const content = cell.firstElementChild as HTMLElement;
      if (!content) return;

      const bar = createIndicatorBar(type, content);
      cell.insertBefore(bar, content);
      incrementBlockStat(type);
    }

    function uncollapseAll(type?: 'ad' | 'rec') {
      const selector = type
        ? `[data-rubo-collapsed="${type}"]`
        : '[data-rubo-collapsed]';
      document.querySelectorAll(selector).forEach((cell) => {
        const bar = cell.querySelector(`[data-rubo-bar-type${type ? `="${type}"` : ''}]`);
        if (bar) bar.remove();
        const content = cell.firstElementChild as HTMLElement;
        if (content) {
          content.style.display = '';
          content.style.opacity = '';
          content.style.borderLeft = '';
        }
        cell.removeAttribute('data-rubo-collapsed');
      });
    }

    function isPromotedTweet(article: Element): boolean {
      const spans = article.querySelectorAll('span');
      for (const span of spans) {
        const t = span.textContent?.trim() ?? '';
        if (t === 'Ad' || t === 'Promoted' || t === '推广' || t === '广告') return true;
      }
      return !!article.closest('[data-testid="placementTracking"]');
    }

    function isRecCell(cell: Element): boolean {
      if (cell.querySelector('[data-testid="UserCell"]')) return true;
      if (cell.querySelector('a[href*="/i/topics"]')) return true;
      if (cell.querySelector('a[href*="/i/communities"]')) return true;
      const heading = cell.querySelector('h2[role="heading"]');
      if (heading && !cell.querySelector('[data-testid="tweet"]')) return true;
      return false;
    }

    function isPremiumUpsell(cell: Element): boolean {
      return !!(
        cell.querySelector('a[href="/i/verified-choose"]') ||
        cell.querySelector('a[href="/i/premium_sign_up"]')
      );
    }

    function scanAndBlock() {
      // Promoted tweets
      if (currentAdBlock.hideAds) {
        document.querySelectorAll('article[data-testid="tweet"]:not([data-rubo-ad-checked])').forEach((article) => {
          article.setAttribute('data-rubo-ad-checked', '1');
          if (isPromotedTweet(article)) {
            const cell = article.closest('[data-testid="cellInnerDiv"]') as HTMLElement | null;
            if (cell) collapseCell(cell, 'ad');
          }
        });
        // Premium upsells
        document.querySelectorAll('[data-testid="cellInnerDiv"]:not([data-rubo-collapsed])').forEach((cell) => {
          if (isPremiumUpsell(cell)) {
            collapseCell(cell as HTMLElement, 'ad');
          }
        });
      }

      // Recommendations
      if (currentAdBlock.hideRecommendations) {
        document.querySelectorAll('[data-testid="cellInnerDiv"]:not([data-rubo-collapsed])').forEach((cell) => {
          if (cell.querySelector('[data-testid="tweet"]')) return;
          if (isRecCell(cell)) {
            collapseCell(cell as HTMLElement, 'rec');
          }
        });
        // Sidebar recommendations
        document.querySelectorAll('[data-testid="sidebarColumn"] [data-testid="UserCell"]').forEach((el) => {
          const cell = el.closest('[data-testid="cellInnerDiv"]') as HTMLElement | null;
          if (cell && !cell.hasAttribute('data-rubo-collapsed')) {
            collapseCell(cell, 'rec');
          }
        });
      }
    }

    adBlockStorage.getValue().then((settings) => {
      currentAdBlock = settings;
      applySidebarBlock(settings.hideSidebar);
      applyGrokBlock(settings.hideGrokButton ?? true);
      applyChatBlock(settings.hideChatButton ?? true);
      scanAndBlock();
    });

    const unwatchAdBlock = adBlockStorage.watch((settings) => {
      const prev = currentAdBlock;
      currentAdBlock = settings;
      applySidebarBlock(settings.hideSidebar);
      applyGrokBlock(settings.hideGrokButton ?? true);
      applyChatBlock(settings.hideChatButton ?? true);
      if (prev.hideAds && !settings.hideAds) uncollapseAll('ad');
      if (prev.hideRecommendations && !settings.hideRecommendations) uncollapseAll('rec');
      if (settings.hideAds || settings.hideRecommendations) scanAndBlock();
    });

    const adScanObserver = new MutationObserver(scanAndBlock);
    adScanObserver.observe(document.body, { childList: true, subtree: true });

    ctx.onInvalidated(() => {
      mutationObserver.disconnect();
      viewObserver.disconnect();
      viewScanObserver.disconnect();
      toolbarObserver.disconnect();
      adScanObserver.disconnect();
      watchObserver.disconnect();
      unwatchCustom();
      unwatchRemote();
      unwatchAdBlock();
      unwatchWatchlist();
      unwatchRemoteWatchlist();
      uncollapseAll();
      document.querySelectorAll('.' + WATCH_BADGE_CLASS).forEach((n) => n.remove());
      document.getElementById(WATCH_BANNER_ID)?.remove();
      document.getElementById(SIDEBAR_CSS_ID)?.remove();
      document.getElementById(GROK_CSS_ID)?.remove();
      document.getElementById(CHAT_CSS_ID)?.remove();
      closeDropdown();
      if (throttleTimer) clearTimeout(throttleTimer);
      if (watchTimer) clearTimeout(watchTimer);
    });
  },
});
