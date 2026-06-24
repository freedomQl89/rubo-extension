import { remoteDayWordsStorage } from './remote-content';

const DEFAULT_WORDS = [
  '保持独立思考',
  '真相不会因为无人关注而消失',
  '自由从不是免费的',
  '信息自由是一切自由的基础',
  '独立思考是最重要的能力',
];

function getDayOfYear(): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  return Math.floor((now.getTime() - start.getTime()) / 86400000);
}

export async function getDailyWord(): Promise<string> {
  const words = await remoteDayWordsStorage.getValue();
  const list = words.length > 0 ? words : DEFAULT_WORDS;
  return list[getDayOfYear() % list.length];
}
