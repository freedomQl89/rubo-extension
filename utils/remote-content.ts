import { storage } from 'wxt/utils/storage';
import type { TemplateCategory } from './reply-templates';

const CONTENT_BASE_URL = 'https://raw.githubusercontent.com/freedomQl89/rubo-content/main';

// ── Cached remote content ──

export const remoteDayWordsStorage = storage.defineItem<string[]>(
  'local:remote_day_words',
  { defaultValue: [] },
);

export const remoteTemplatesStorage = storage.defineItem<TemplateCategory[]>(
  'local:remote_builtin_templates',
  { defaultValue: [] },
);

export interface MemeWordsData {
  categories: { label: string; words: string[] }[];
  placeholders: string[];
}

export const remoteMemeWordsStorage = storage.defineItem<MemeWordsData>(
  'local:remote_meme_words',
  { defaultValue: { categories: [], placeholders: [] } },
);

export interface ThemeLabelOverride {
  label: string;
  sub: string;
}

export interface UiTextsData {
  emptyHints: string[];
  thinkingTexts: string[];
  themeLabels?: Record<string, ThemeLabelOverride>;
  barButtons?: { roast?: string; reply?: string };
  sessionEmptyText?: string;
}

export const remoteUiTextsStorage = storage.defineItem<UiTextsData>(
  'local:remote_ui_texts',
  { defaultValue: { emptyHints: [], thinkingTexts: [] } },
);

// ── Fetch and cache ──

const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

const lastFetchStorage = storage.defineItem<number>(
  'local:remote_content_last_fetch',
  { defaultValue: 0 },
);

async function fetchJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${CONTENT_BASE_URL}/${path}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchRemoteContent(force = false): Promise<void> {
  if (!force) {
    const lastFetch = await lastFetchStorage.getValue();
    if (lastFetch && Date.now() - lastFetch < CACHE_TTL) return;
  }

  const results = await Promise.allSettled([
    fetchJson<string[]>('day-words.json'),
    fetchJson<TemplateCategory[]>('templates.json'),
    fetchJson<MemeWordsData>('meme-words.json'),
    fetchJson<UiTextsData>('ui-texts.json'),
  ]);

  const [dayWords, templates, memeWords, uiTexts] = results;

  if (dayWords.status === 'fulfilled' && Array.isArray(dayWords.value) && dayWords.value.length) {
    await remoteDayWordsStorage.setValue(dayWords.value);
  }
  if (templates.status === 'fulfilled' && Array.isArray(templates.value) && templates.value.length) {
    await remoteTemplatesStorage.setValue(templates.value);
  }
  if (memeWords.status === 'fulfilled' && memeWords.value?.categories?.length) {
    await remoteMemeWordsStorage.setValue(memeWords.value);
  }
  if (uiTexts.status === 'fulfilled' && uiTexts.value) {
    await remoteUiTextsStorage.setValue(uiTexts.value);
  }

  await lastFetchStorage.setValue(Date.now());
}
