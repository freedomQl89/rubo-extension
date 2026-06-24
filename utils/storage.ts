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
