import type { News } from './format';

export * from './format';

const CACHE_KEY = 'pharma-news';
// 뉴스를 다른 서버(GitHub Pages 등)에 둘 때만 빌드 시 VITE_NEWS_URL 지정
const URL_ = import.meta.env.VITE_NEWS_URL || './news.json';

export async function fetchNews(): Promise<News> {
  const res = await fetch(`${URL_}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const news = (await res.json()) as News;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(news));
  } catch { /* 캐시는 없어도 동작함 */ }
  return news;
}

export function cachedNews(): News | null {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as News | null;
  } catch {
    return null;
  }
}
