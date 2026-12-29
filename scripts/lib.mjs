import { NOISE, STOCK_NOISE, TAGS } from './config.mjs';

const DAY = 86_400_000;
/** 펼쳐 읽는 기사 앞부분의 최대 길이. 언론사가 RSS로 제공하는 범위 안에서만 씀 */
export const BODY_MAX = 500;
const NAMED = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—',
};

export function decodeEntities(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e) => {
    if (e[0] !== '#') return NAMED[e.toLowerCase()] ?? all;
    const code = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/** CDATA, 이중 인코딩된 HTML, 태그를 걷어낸 순수 텍스트 */
export function cleanText(raw) {
  const text = decodeEntities(raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'));
  return decodeEntities(text.replace(/<\/?[a-z][^>]*>/gi, ' ')).replace(/\s+/g, ' ').trim();
}

/** 시간대 표기가 없는 국내 매체 날짜는 한국 시간으로 해석 */
export function parseDate(s) {
  const m = s.trim().match(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d(?::\d\d)?)$/);
  return Date.parse(m ? `${m[1]}T${m[2]}+09:00` : s);
}

/** 빙 뉴스의 경유 링크에서 원문 주소를 꺼냄 */
function unwrapBing(link) {
  try {
    const u = new URL(link);
    return (/(^|\.)bing\.com$/.test(u.hostname) && u.searchParams.get('url')) || link;
  } catch {
    return link;
  }
}

export function parseRss(xml) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)].map(([item]) => {
    const tag = (n) => item.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`))?.[1] ?? '';
    return {
      title: cleanText(tag('title')),
      link: unwrapBing(cleanText(tag('link'))),
      summary: cleanText(tag('description')),
      source: cleanText(tag('source') || tag('News:Source')).replace(/ on MSN$/i, '').replace(/ 뉴스$/, ''),
      time: parseDate(cleanText(tag('pubDate'))),
    };
  }).filter((a) => a.title && /^https?:\/\//.test(a.link) && Number.isFinite(a.time));
}

/** 기자 표기를 떼고, 안경 한 화면에 들어가도록 문장 단위로 자름 */
export function shorten(text, max = 140) {
  const s = text
    .replace(/^.{0,120}?기자\s*=\s*/, '') // "(서울=뉴스1) 홍길동 기자 = "
    .replace(/^\s*[[(【][^\])】]{0,40}[\])】]\s*/, '')
    .replace(/^\S{2,10} \S{2,4} 기자\]?\s*/, '')
    .replace(/^3줄 요약\s*ㆍ?/, '')
    .replace(/^[\s>◇■▲]+/, '');
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf('다.'), cut.lastIndexOf('. '));
  return end > 40 ? cut.slice(0, end + (cut[end] === '다' ? 2 : 1)) : `${cut.trimEnd()}…`;
}

function bigrams(title) {
  const s = title.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const set = new Set();
  for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
  return set;
}

/** 여러 매체가 같은 보도자료를 실은 경우를 걸러냄 */
export function isSameStory(a, b) {
  const x = bigrams(a), y = bigrams(b);
  if (!x.size || !y.size) return a === b;
  let common = 0;
  for (const g of x) if (y.has(g)) common++;
  return common / Math.min(x.size, y.size) >= 0.42;
}

/** 요약문이 비었거나 제목을 되풀이할 뿐이면 false */
export function hasSummary({ title, summary }) {
  return shorten(summary).length >= 30 && !summary.startsWith(title.slice(0, 40));
}

export function belongs(article, cat, now) {
  if (article.time < now - cat.days * DAY || article.time > now + DAY) return false;
  if (Boolean(article.global) !== Boolean(cat.global)) return false;
  if (!hasSummary(article) || NOISE.test(article.title)) return false;
  if (cat.exclude?.test(article.title)) return false;
  if (!cat.allowStock && STOCK_NOISE.test(article.title)) return false;
  return cat.match.test(article.title) || Boolean(cat.matchSummary && cat.match.test(article.summary));
}

/** 분야별로 기사를 고르고, 같은 기사는 앞선 분야에만 남김 */
export function buildCategories(categories, feedArticles, searchArticles, now, max) {
  const used = [];
  return categories.map((cat) => {
    const pool = [...feedArticles, ...(searchArticles[cat.id] ?? [])]
      .filter((a) => belongs(a, cat, now))
      .sort((a, b) => b.time - a.time);
    const items = [];
    for (const a of pool) {
      if (items.length >= max) break;
      if (used.some((t) => isSameStory(t, a.title))) continue;
      used.push(a.title);
      items.push({
        title: a.title,
        summary: shorten(a.summary),
        // 안경과 휴대폰에서 펼쳐 읽는 기사 앞부분. 전문은 원문 링크로 봄
        body: shorten(a.summary, BODY_MAX),
        source: a.source,
        link: a.link,
        time: new Date(a.time).toISOString(),
        isNew: now - a.time < DAY,
        tag: tagOf(a.title, a.summary),
      });
    }
    return { id: cat.id, name: cat.name, items };
  });
}

/** 기사 성격 꼬리표(허가, 임상, GMP 등). 제목을 먼저 보고, 없으면 요약문을 봄 */
export function tagOf(title, summary = '') {
  return (TAGS.find((t) => t.match.test(title)) ?? TAGS.find((t) => t.match.test(summary)))?.name ?? '';
}

const WEIGHT = Object.fromEntries(TAGS.map((t) => [t.name, t.weight]));

/**
 * 분야별로 고른 기사 중 '오늘의 핵심'을 뽑음.
 * 꼬리표 가중치 + 분야 가산점 순, 같으면 최신순. 기본은 24시간 안의 기사만.
 */
export function buildTop(categories, rules, now, count) {
  const pool = [];
  for (const cat of categories) {
    const rule = { bonus: 0, max: 2, days: 1, ...rules[cat.id] };
    cat.items
      .filter((a) => now - Date.parse(a.time) < rule.days * DAY)
      .map((a) => ({ ...a, category: cat.name, score: (WEIGHT[a.tag] ?? 0) + rule.bonus }))
      .sort((a, b) => b.score - a.score || Date.parse(b.time) - Date.parse(a.time))
      .slice(0, rule.max)
      .forEach((a) => pool.push(a));
  }
  return pool
    .sort((a, b) => b.score - a.score || Date.parse(b.time) - Date.parse(a.time))
    .slice(0, count)
    .map(({ score, ...a }) => a);
}

/** 가장 최근의 오전 11시(KST = 02:00 UTC) 이후로 수집한 적이 없으면 true */
export function isDue(generatedAt, now) {
  const slot = Math.floor((now - 2 * 3_600_000) / DAY) * DAY + 2 * 3_600_000;
  return !generatedAt || Date.parse(generatedAt) < slot;
}
