import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CATEGORIES, FEEDS, MAX_PER_CATEGORY } from './config.mjs';
import { buildCategories, parseRss } from './lib.mjs';

export const NEWS_FILE = fileURLToPath(new URL('../public/news.json', import.meta.url));

async function fetchRss(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (rss reader)' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  if (!/<rss|<feed/i.test(xml)) throw new Error('RSS 형식이 아님');
  return parseRss(xml);
}

function googleUrl(query, cat) {
  const q = encodeURIComponent(`${query} when:${cat.days}d`);
  return `https://news.google.com/rss/search?q=${q}&${cat.global ? 'hl=en-US&gl=US&ceid=US:en' : 'hl=ko&gl=KR&ceid=KR:ko'}`;
}

export async function collect() {
  const failed = [];
  const attempt = async (name, url) => {
    try {
      // 일시적인 오류에 대비해 한 번 더 시도
      return await fetchRss(url).catch(async () => {
        await new Promise((r) => setTimeout(r, 3000));
        return fetchRss(url);
      });
    } catch (e) {
      failed.push(name);
      console.warn(`[수집 실패] ${name}: ${e.message}`);
      return [];
    }
  };

  const feedArticles = (await Promise.all(FEEDS.map(async (f) =>
    (await attempt(f.name, f.url)).map((a) => ({ ...a, source: f.name, global: f.global })),
  ))).flat();

  const google = {};
  for (const cat of CATEGORIES) {
    google[cat.id] = (await Promise.all(cat.queries.map((q) => attempt(`구글: ${q}`, googleUrl(q, cat)))))
      .flat()
      .map((a) => ({
        ...a,
        // 구글은 제목 끝에 " - 매체명"을 붙이고, 요약문 자리에는 제목을 반복함
        title: a.source && a.title.endsWith(` - ${a.source}`) ? a.title.slice(0, -a.source.length - 3) : a.title,
        summary: '',
        global: cat.global,
      }));
  }

  const now = Date.now();
  const categories = buildCategories(CATEGORIES, feedArticles, google, now, MAX_PER_CATEGORY);
  if (!categories.some((c) => c.items.length)) throw new Error('수집된 기사가 없어 기존 뉴스를 유지합니다');

  const news = { generatedAt: new Date(now).toISOString(), failed, categories };
  await mkdir(dirname(NEWS_FILE), { recursive: true });
  await writeFile(`${NEWS_FILE}.tmp`, JSON.stringify(news, null, 1), 'utf8');
  await rename(`${NEWS_FILE}.tmp`, NEWS_FILE);
  console.log(`수집 완료: ${categories.map((c) => `${c.name} ${c.items.length}`).join(', ')}`);
  return news;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  collect().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
