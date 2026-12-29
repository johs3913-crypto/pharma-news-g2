import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CATEGORIES, FEEDS, MAX_PER_CATEGORY, TOP_COUNT, TOP_RULES } from './config.mjs';
import { buildCategories, buildTop, parseRss } from './lib.mjs';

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

function bingUrl(query, global) {
  return `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&${global ? 'setlang=en&cc=US' : 'setlang=ko&cc=KR'}`;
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

  const search = {};
  for (const cat of CATEGORIES) {
    search[cat.id] = (await Promise.all(cat.queries.map((q) => attempt(`빙: ${q}`, bingUrl(q, cat.global)))))
      .flat()
      .map((a) => ({ ...a, global: cat.global }));
  }

  const now = Date.now();
  const categories = buildCategories(CATEGORIES, feedArticles, search, now, MAX_PER_CATEGORY);
  if (!categories.some((c) => c.items.length)) throw new Error('수집된 기사가 없어 기존 뉴스를 유지합니다');

  const top = buildTop(categories, TOP_RULES, now, TOP_COUNT);
  const news = { generatedAt: new Date(now).toISOString(), failed, top, categories };
  await mkdir(dirname(NEWS_FILE), { recursive: true });
  await writeFile(`${NEWS_FILE}.tmp`, JSON.stringify(news, null, 1), 'utf8');
  await rename(`${NEWS_FILE}.tmp`, NEWS_FILE);
  console.log(`수집 완료: 핵심 ${top.length}, ${categories.map((c) => `${c.name} ${c.items.length}`).join(', ')}`);
  return news;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  collect().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
}
