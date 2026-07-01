import { pendingContextStorage, pendingModeStorage, ReplyMode } from '../utils/storage';
import { fetchRemoteContent, fetchRemoteWatchlist } from '../utils/remote-content';

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    fetchRemoteContent(true);
    fetchRemoteWatchlist(true);
  });
  fetchRemoteContent();
  fetchRemoteWatchlist();
  chrome.contextMenus.create({
    id: 'rubo-reply',
    title: '用 Rubo AI 回复',
    contexts: ['selection'],
    documentUrlPatterns: ['*://twitter.com/*', '*://x.com/*'],   // 仅在推特/X 显示
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'rubo-reply' && info.selectionText && tab?.id) {
      chrome.sidePanel.open({ tabId: tab.id }).catch(console.error);
      pendingContextStorage.setValue(info.selectionText);
      // 右键"用 Rubo AI 回复" = 亲自回复 = 包子帝口吻。改 null 则为中立。
      pendingModeStorage.setValue('reply');
    }
  });

  browser.runtime.onMessage.addListener((message, sender) => {
    if (message.type === 'OPEN_SIDEPANEL' && sender.tab?.id) {
      const tabId = sender.tab.id;
      chrome.sidePanel.open({ tabId }).catch(console.error);
      pendingContextStorage.setValue(message.tweetText as string);
      pendingModeStorage.setValue((message.mode as ReplyMode) ?? null);
    }

    // OPEN_SIDEPANEL_FROM_POPUP 已移除：弹窗现在直接调用 chrome.sidePanel.open()，
    // 经后台消息再 open 会丢失用户手势上下文而失败。

    if (message.type === 'OPEN_SIDEPANEL_CLEAN' && sender.tab?.id) {
      chrome.sidePanel.open({ tabId: sender.tab.id }).catch(console.error);
    }
  });
});
