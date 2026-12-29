// 수집 결과가 평소보다 크게 부실하면 이유를 출력함 (정상이면 아무것도 출력하지 않음)
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const MIN_ARTICLES = 40; // 평소 85건 안팎
const MAX_FAILED = 10; // 전체 출처와 검색어 50여 개 중

export function problem(news) {
  const total = news.categories.reduce((n, c) => n + c.items.length, 0);
  if (total < MIN_ARTICLES) return `기사가 ${total}건만 수집되었습니다. (평소 85건 안팎)`;
  if (news.failed.length > MAX_FAILED) return `출처 ${news.failed.length}곳에서 뉴스를 받지 못했습니다.`;
  return '';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reason = problem(JSON.parse(await readFile(new URL('../public/news.json', import.meta.url), 'utf8')));
  if (reason) console.log(reason);
}
