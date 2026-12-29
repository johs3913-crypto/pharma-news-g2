export interface Article {
  title: string;
  summary: string;
  source: string;
  link: string;
  time: string;
  isNew: boolean;
}
export interface Category {
  id: string;
  name: string;
  items: Article[];
}
export interface News {
  generatedAt: string;
  failed: string[];
  categories: Category[];
}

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

/** 매일 오전 갱신되므로 26시간이 넘으면 업데이트가 멈춘 것으로 봄 */
export function isStale(news: News): boolean {
  return Date.now() - Date.parse(news.generatedAt) > 26 * 3_600_000;
}

const formatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** "12/29 11:00" (한국 시간) */
export function formatTime(iso: string): string {
  const p = Object.fromEntries(formatter.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.month}/${p.day} ${p.hour}:${p.minute}`;
}
