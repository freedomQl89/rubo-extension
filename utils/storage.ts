import { storage } from 'wxt/utils/storage';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  type: 'text' | 'context';
  timestamp: number;
}

export interface ChatSession {
  id: string;
  title: string;
  lastTimestamp: number;
  messages: ChatMessage[];
  aiConversationId?: string;
  /** 本会话的口吻；追问时一并带上以保持多轮一致。undefined = 中立 */
  mode?: ReplyMode;
}

export const chatHistoryStorage = storage.defineItem<ChatSession[]>(
  'local:chat_history',
  { defaultValue: [] },
);

export const pendingContextStorage = storage.defineItem<string | null>(
  'local:pending_tweet_context',
  { defaultValue: null },
);

export type ReplyMode = 'roast' | 'yinyang' | 'accelerate' | 'reply' | 'chat';

export const pendingModeStorage = storage.defineItem<ReplyMode | null>(
  'local:pending_mode',
  { defaultValue: null },
);

export const avatarStorage = storage.defineItem<string>(
  'local:avatar',
  { defaultValue: 'hat1' },
);

export type ThemeKey = 'imperial' | 'winnie' | 'blacklist' | 'baozi' | 'safe';

export const themeStorage = storage.defineItem<ThemeKey>(
  'local:theme',
  { defaultValue: 'imperial' },
);

export interface TweetHistoryItem {
  id: string;
  author: string;
  handle: string;
  content: string;
  url: string;
  timestamp: number;
}

export const tweetHistoryStorage = storage.defineItem<TweetHistoryItem[]>(
  'local:tweet_history',
  { defaultValue: [] },
);

export async function addTweetToHistory(item: Omit<TweetHistoryItem, 'id' | 'timestamp'>): Promise<void> {
  const history = await tweetHistoryStorage.getValue();
  const isDuplicate = history.some(
    (h) => h.content === item.content && h.handle === item.handle,
  );
  if (isDuplicate) return;
  const newItem: TweetHistoryItem = {
    ...item,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
  const updated = [newItem, ...history].slice(0, 500);
  await tweetHistoryStorage.setValue(updated);
}

export async function clearTweetHistory(): Promise<void> {
  await tweetHistoryStorage.setValue([]);
}

export async function deleteTweetHistoryItem(id: string): Promise<void> {
  const history = await tweetHistoryStorage.getValue();
  await tweetHistoryStorage.setValue(history.filter((h) => h.id !== id));
}

export interface AdBlockSettings {
  hideAds: boolean;
  hideRecommendations: boolean;
  hideSidebar: boolean;
  hideGrokButton: boolean;
  hideChatButton: boolean;
}

export const adBlockStorage = storage.defineItem<AdBlockSettings>(
  'local:adblock_settings',
  { defaultValue: { hideAds: true, hideRecommendations: true, hideSidebar: true, hideGrokButton: true, hideChatButton: true } },
);

export interface AdBlockStats {
  adsBlocked: number;
  recsBlocked: number;
  date: string;
}

export const adBlockStatsStorage = storage.defineItem<AdBlockStats>(
  'local:adblock_stats',
  { defaultValue: { adsBlocked: 0, recsBlocked: 0, date: '' } },
);

export async function incrementBlockStat(type: 'ad' | 'rec'): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const stats = await adBlockStatsStorage.getValue();
  if (stats.date !== today) {
    await adBlockStatsStorage.setValue({
      adsBlocked: type === 'ad' ? 1 : 0,
      recsBlocked: type === 'rec' ? 1 : 0,
      date: today,
    });
  } else {
    await adBlockStatsStorage.setValue({
      ...stats,
      adsBlocked: stats.adsBlocked + (type === 'ad' ? 1 : 0),
      recsBlocked: stats.recsBlocked + (type === 'rec' ? 1 : 0),
    });
  }
}

export interface UserTemplateCategory {
  id: string;
  label: string;
  icon: string;
  templates: { id: string; title: string; text: string }[];
}

export const customTemplatesStorage = storage.defineItem<UserTemplateCategory[]>(
  'local:custom_reply_templates',
  { defaultValue: [] },
);

// ── 外宣名单（中共官方 / 网评员账号）──────────────────────────────
// 目前纯本地存储，手动增删；数据结构与远程热更新兼容，后续可平滑迁移到
// GitHub（届时加一个 remoteWatchlistStorage，与本地合并即可）。
export type WatchCategory = 'official' | 'media' | 'troll' | 'other';

export interface WatchAccount {
  id: string;
  /** 归一化后的 @handle：无 @ 前缀、全小写 */
  handle: string;
  /** 可选备注名（如「孤烟暮蝉」） */
  name?: string;
  category?: WatchCategory;
  note?: string;
  /** 真实头像 URL（内容脚本在推特页遇到该账号时抓取并回填） */
  avatarUrl?: string;
  /** 来源：manual=手动添加(可删) / remote=GitHub 同步(只读)。合并时赋值 */
  source?: 'manual' | 'remote';
  addedAt: number;
}

/** 手动添加的名单（本地，可增删） */
export const watchlistStorage = storage.defineItem<WatchAccount[]>(
  'local:watchlist_accounts',
  { defaultValue: [] },
);

/** 从 GitHub 同步来的名单（缓存，见 remote-content.ts 的 fetchRemoteWatchlist） */
export const remoteWatchlistStorage = storage.defineItem<WatchAccount[]>(
  'local:remote_watchlist',
  { defaultValue: [] },
);

/** 合并远程 + 手动名单，按 handle 去重；手动条目覆盖同 handle 的远程条目 */
export function mergeWatchlists(remote: WatchAccount[], manual: WatchAccount[]): WatchAccount[] {
  const byHandle = new Map<string, WatchAccount>();
  for (const r of remote ?? []) byHandle.set(r.handle, { ...r, source: 'remote' });
  for (const m of manual ?? []) byHandle.set(m.handle, { ...m, source: 'manual' });
  return [...byHandle.values()];
}

export async function getMergedWatchlist(): Promise<WatchAccount[]> {
  const [remote, manual] = await Promise.all([
    remoteWatchlistStorage.getValue(),
    watchlistStorage.getValue(),
  ]);
  return mergeWatchlists(remote, manual);
}

// ── 账号注册地缓存 ─────────────────────────────────────────────
// 主世界钩子从 X 自己的响应里抓到「注册地(Based in)」后，按 handle 缓存到这里，
// 页面刷新后仍能立即显示徽章。key = 归一化 handle。
export interface AccountCountry {
  /** X 返回的国家/地区原文（英文），如 "China" */
  country?: string;
  /** ISO-3166 两字母代码（若有），如 "CN" */
  code?: string;
  ts: number;
}

export const accountCountryStorage = storage.defineItem<Record<string, AccountCountry>>(
  'local:account_country_cache',
  { defaultValue: {} },
);

/** 从 @handle / 个人主页链接 / 裸字符串里提取归一化 handle（无 @、小写） */
export function normalizeHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#\s]/)[0]
    .toLowerCase();
}

export const WATCH_CATEGORY_LABELS: Record<WatchCategory, string> = {
  official: '官员',
  media: '官媒',
  troll: '网评员',
  other: '外宣',
};

/** 加入名单；handle 已存在或为空时返回 false */
export async function addWatchAccount(input: {
  handle: string;
  name?: string;
  category?: WatchCategory;
  note?: string;
}): Promise<boolean> {
  const handle = normalizeHandle(input.handle);
  if (!handle) return false;
  const list = await watchlistStorage.getValue();
  if (list.some((a) => a.handle === handle)) return false;
  const item: WatchAccount = {
    id: crypto.randomUUID(),
    handle,
    name: input.name?.trim() || undefined,
    category: input.category ?? 'other',
    note: input.note?.trim() || undefined,
    addedAt: Date.now(),
  };
  await watchlistStorage.setValue([item, ...list]);
  return true;
}

export async function removeWatchAccount(id: string): Promise<void> {
  const list = await watchlistStorage.getValue();
  await watchlistStorage.setValue(list.filter((a) => a.id !== id));
}

/** 回填/更新某账号的真实头像 URL（仅在变化时写入，避免多余写盘与循环） */
export async function setWatchAvatar(handle: string, avatarUrl: string): Promise<void> {
  const list = await watchlistStorage.getValue();
  let changed = false;
  const updated = list.map((a) => {
    if (a.handle === handle && a.avatarUrl !== avatarUrl) {
      changed = true;
      return { ...a, avatarUrl };
    }
    return a;
  });
  if (changed) await watchlistStorage.setValue(updated);
}

export async function createNewSession(title: string, mode?: ReplyMode): Promise<ChatSession> {
  const session: ChatSession = {
    id: crypto.randomUUID(),
    title,
    lastTimestamp: Date.now(),
    messages: [],
    mode,
  };
  const sessions = await chatHistoryStorage.getValue();
  await chatHistoryStorage.setValue([session, ...sessions]);
  return session;
}

export async function updateSessionConversationId(
  sessionId: string,
  aiConversationId: string,
): Promise<void> {
  const sessions = await chatHistoryStorage.getValue();
  const updated = sessions.map((s: ChatSession) =>
    s.id === sessionId ? { ...s, aiConversationId } : s,
  );
  await chatHistoryStorage.setValue(updated);
}

export async function addMessage(
  sessionId: string,
  message: Omit<ChatMessage, 'id' | 'timestamp'>,
): Promise<ChatMessage> {
  const newMessage: ChatMessage = {
    ...message,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
  const sessions = await chatHistoryStorage.getValue();
  const updated = sessions.map((s: ChatSession) =>
    s.id === sessionId
      ? { ...s, messages: [...s.messages, newMessage], lastTimestamp: Date.now() }
      : s,
  );
  await chatHistoryStorage.setValue(updated);
  return newMessage;
}
