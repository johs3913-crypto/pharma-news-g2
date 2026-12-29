// 안경 화면 구성. 블루투스로 보낼 화면 데이터만 만들고, 보내는 일은 glasses.ts가 함
import { formatDay, formatTime, relativeTime, type Article, type News } from './format';

export const W = 576;
export const H = 288;
const LINE = 27; // 글자 한 줄 높이

export interface Section {
  id: string;
  name: string;
  items: Article[];
}

/** 안경에서 보여 줄 묶음: 오늘의 핵심 + 기사가 있는 분야 */
export function sectionsOf(news: News): Section[] {
  const top = news.top?.length ? [{ id: 'top', name: '오늘의 핵심', items: news.top }] : [];
  return [...top, ...news.categories.filter((c) => c.items.length)];
}

export type IsRead = (link: string) => boolean;

export const unreadCount = (s: Section, isRead: IsRead) => s.items.filter((a) => !isRead(a.link)).length;

/** 분야를 열 때 시작할 기사: 처음 나오는 안 읽은 기사, 없으면 첫 기사 */
export function firstUnread(s: Section, isRead: IsRead): number {
  return Math.max(0, s.items.findIndex((a) => !isRead(a.link)));
}

/** 다 본 분야 다음에 이어 볼 분야: 뒤쪽에서 안 읽은 기사가 있는 첫 분야. 오늘의 핵심은 건너뜀 */
export function nextSection(sections: Section[], from: number, isRead: IsRead): number {
  for (let step = 1; step < sections.length; step++) {
    const i = (from + step) % sections.length;
    if (sections[i].id !== 'top' && unreadCount(sections[i], isRead)) return i;
  }
  return -1;
}

/** 글자 폭 추정(px). 제목이 몇 줄인지, 오른쪽 정렬 위치를 어디로 할지 계산할 때 씀 */
export function textWidth(s: string): number {
  let w = 0;
  for (const c of s) w += /[\u1100-\uffff]/.test(c) ? 19 : c === ' ' ? 6 : /[A-Z]/.test(c) ? 14 : 11;
  return w;
}

/** 폭에 맞게 자르고 말줄임 */
export function fit(s: string, width: number): string {
  if (textWidth(s) <= width) return s;
  let out = '';
  for (const c of s) {
    if (textWidth(`${out}${c}…`) > width) break;
    out += c;
  }
  return `${out.trimEnd()}…`;
}

interface Box { x: number; y: number; w: number; h: number }

function text(id: number, name: string, box: Box, content: string, extra: object = {}) {
  return {
    containerID: id, containerName: name,
    xPosition: box.x, yPosition: box.y, width: box.w, height: box.h,
    paddingLength: 4, content, isEventCapture: 0, ...extra,
  };
}

/** 얇은 상자로 그린 가로줄 */
function rule(id: number, name: string, x: number, y: number, w: number, color: number) {
  return text(id, name, { x, y, w, h: 4 }, ' ', { paddingLength: 0, borderWidth: 2, borderColor: color });
}

/** 길게 눌렀을 때 등 안경 OS가 띄우는 메뉴. 이름은 32바이트(한글 약 10자) 이내 */
export const MENU = {
  top: { itemID: 1, itemName: '오늘의 핵심' },
  nextUnread: { itemID: 2, itemName: '다음 안 읽은 기사' },
  markAll: { itemID: 3, itemName: '이 분야 모두 읽음' },
  home: { itemID: 4, itemName: '분야 목록' },
  refresh: { itemID: 5, itemName: '새로고침' },
} as const;

const menu = (...items: (typeof MENU)[keyof typeof MENU][]) => ({ menuItems: items });

function header(news: News | null, stale: boolean) {
  const date = news ? formatDay(news.generatedAt) : '';
  const dateW = textWidth(date) + 12;
  return [
    text(1, 'title', { x: 0, y: 0, w: W - dateW, h: 36 }, stale ? '[!] 뉴스 갱신 지연' : '제약·바이오 브리핑'),
    text(2, 'date', { x: W - dateW, y: 0, w: dateW, h: 36 }, date || ' ', { textColor: 2 }),
    rule(3, 'line', 0, 38, W, 6),
  ];
}

export interface HomeState { news: News | null; stale: boolean; message: string; isRead: IsRead; now: number }

export function homePage({ news, stale, message, isRead }: HomeState) {
  if (!news) {
    return {
      containerTotalNum: 4,
      textObject: [...header(null, stale), text(4, 'body', { x: 0, y: 50, w: W, h: H - 50 }, message, { isEventCapture: 1 })],
      menuObject: menu(MENU.refresh),
    };
  }
  const sections = sectionsOf(news);
  if (!sections.length) {
    return {
      containerTotalNum: 4,
      textObject: [...header(news, stale),
        text(4, 'body', { x: 0, y: 50, w: W, h: H - 50 }, '오늘은 모인 기사가 없습니다.\n\n두 번 탭: 종료', { isEventCapture: 1 })],
      menuObject: menu(MENU.refresh),
    };
  }
  const listW = 372;
  const names = sections.map((s) => {
    const unread = unreadCount(s, isRead);
    return fit(`${s.name} ${s.items.length}${unread ? ` · 안읽음 ${unread}` : ' · 다 읽음'}`, listW - 24);
  });
  const unreadNew = news.categories.reduce((n, c) => n + c.items.filter((a) => a.isNew && !isRead(a.link)).length, 0);
  return {
    containerTotalNum: 6,
    textObject: [
      ...header(news, stale),
      text(5, 'panel', { x: listW + 12, y: 52, w: W - listW - 16, h: 150 },
        `안 읽은 새 기사\n${unreadNew}건\n\n${formatTime(news.generatedAt)} 갱신`,
        { paddingLength: 10, borderWidth: 2, borderColor: 8, borderRadius: 10, textColor: 3 }),
      text(6, 'hint', { x: listW + 12, y: 210, w: W - listW - 16, h: 74 }, '탭: 열기\n두 번 탭: 종료', { paddingLength: 10, textColor: 1 }),
    ],
    listObject: [{
      containerID: 4, containerName: 'list',
      xPosition: 0, yPosition: 46, width: listW, height: H - 46, paddingLength: 2,
      itemContainer: { itemCount: names.length, itemWidth: 0, isItemSelectBorderEn: 1, itemName: names },
      isEventCapture: 1,
    }],
    menuObject: menu(MENU.top, MENU.nextUnread, MENU.refresh),
  };
}

/**
 * 글 상자 폭에 맞춰 줄을 나눈 위치(원문의 [시작, 끝) 위치). 글자 폭은 추정이라 여유를 둠.
 * 쪽을 나눌 때 원문을 그대로 잘라 쓰므로, 안경이 줄을 조금 다르게 바꿔도 글이 깨지지 않음
 */
export function wrap(s: string, width: number): [number, number][] {
  const lines: [number, number][] = [];
  const fits = (from: number, to: number) => textWidth(s.slice(from, to)) * 1.06 <= width;
  let start = 0;
  while (start < s.length) {
    let end = start;
    let lastSpace = -1;
    while (end < s.length && s[end] !== '\n' && fits(start, end + 1)) {
      if (s[end] === ' ') lastSpace = end;
      end++;
    }
    if (end < s.length && s[end] === '\n') {
      lines.push([start, end]);
      start = end + 1;
      continue;
    }
    if (end < s.length && lastSpace > start) end = lastSpace; // 단어 중간에서 자르지 않음
    if (end === start) end = start + 1;
    lines.push([start, end]);
    start = end;
    while (s[start] === ' ') start++;
  }
  return lines;
}

const BODY_W = W - 12;
const FOOT_Y = H - 36;

function headlineOf(a: Article) {
  return a.tag ? `[${a.tag}] ${a.title}` : a.title;
}

function layout(a: Article) {
  const headLines = Math.min(3, Math.max(1, wrap(headlineOf(a), BODY_W).length));
  const bodyY = 50 + headLines * LINE + 12;
  return { headLines, bodyY, firstLines: Math.max(1, Math.floor((FOOT_Y - bodyY - 8) / LINE)), restLines: Math.floor((FOOT_Y - 50 - 8) / LINE) };
}

/** 기사 앞부분을 안경 화면 쪽수로 나눔. 첫 쪽은 제목 아래, 다음 쪽부터는 화면 전체를 씀 */
export function pagesOf(a: Article): string[] {
  const { firstLines, restLines } = layout(a);
  const body = a.body || a.summary;
  const lines = wrap(body, BODY_W);
  if (!lines.length) return [''];
  const cut = (from: number, to: number) => body.slice(lines[from][0], lines[Math.min(to, lines.length) - 1][1]).trim();
  const pages = [cut(0, firstLines)];
  for (let i = firstLines; i < lines.length; i += restLines) pages.push(cut(i, i + restLines));
  return pages;
}

export function articlePage(section: Section, index: number, page: number, isRead: IsRead, now: number) {
  const a = section.items[index];
  const label = section.id === 'top' && a?.category ? `핵심 · ${a.category}` : section.name;
  if (!a) {
    return {
      containerTotalNum: 3,
      textObject: [text(1, 'title', { x: 0, y: 0, w: W, h: 36 }, fit(label, W - 12), { textColor: 2 }), rule(2, 'line', 0, 38, W, 6),
        text(3, 'body', { x: 0, y: 50, w: W, h: H - 50 }, '최근 기사가 없습니다.\n\n두 번 탭: 목록', { isEventCapture: 1 })],
      menuObject: menu(MENU.home, MENU.refresh),
    };
  }
  const pages = pagesOf(a);
  const p = Math.min(page, pages.length - 1);
  const more = p < pages.length - 1;
  const count = `${index + 1} / ${section.items.length}${pages.length > 1 ? `  ${p + 1}/${pages.length}쪽` : ''}`;
  const countW = textWidth(count) + 12;
  const { headLines, bodyY } = layout(a);
  const fresh = a.isNew && !isRead(a.link) ? '[새 기사]  ' : '';
  const foot = more ? '탭: 다음 쪽' : `${fresh}${a.source} · ${formatTime(a.time)} (${relativeTime(a.time, now)})`;
  const boxes = [
    text(1, 'title', { x: 0, y: 0, w: W - countW, h: 36 }, fit(label, W - countW - 12), { textColor: 2 }),
    text(2, 'count', { x: W - countW, y: 0, w: countW, h: 36 }, count, { textColor: 2 }),
    // 읽은 위치를 보여주는 진행 막대
    rule(3, 'track', 0, 38, W, 3),
    rule(4, 'bar', 0, 38, Math.max(8, Math.round((W * (index + 1)) / section.items.length)), 15),
  ];
  const footBox = text(7, 'foot', { x: 0, y: FOOT_Y, w: W, h: 36 }, fit(foot, W - 12), { textColor: 1 });
  if (p === 0) {
    return {
      containerTotalNum: 7,
      textObject: [
        ...boxes,
        text(5, 'headline', { x: 0, y: 48, w: W, h: headLines * LINE + 8 }, headlineOf(a), { textColor: 4 }),
        text(6, 'body', { x: 0, y: bodyY, w: W, h: FOOT_Y - bodyY }, pages[0], { textColor: 3, isEventCapture: 1 }),
        footBox,
      ],
      menuObject: menu(MENU.nextUnread, MENU.markAll, MENU.top, MENU.home),
    };
  }
  // 둘째 쪽부터는 제목 없이 본문만 크게
  return {
    containerTotalNum: 6,
    textObject: [
      ...boxes,
      text(6, 'body', { x: 0, y: 48, w: W, h: FOOT_Y - 48 }, pages[p], { textColor: 3, isEventCapture: 1 }),
      footBox,
    ],
    menuObject: menu(MENU.nextUnread, MENU.markAll, MENU.top, MENU.home),
  };
}

/** 분야의 마지막 기사 다음 화면: 다음 분야로 이어 보기 안내 */
export function endPage(section: Section, next: Section | null, isRead: IsRead) {
  const body = next
    ? `${section.name} 기사를 다 봤습니다.\n\n다음: ${next.name} (안읽음 ${unreadCount(next, isRead)})\n\n탭: 이어 보기\n위로 스크롤: 마지막 기사\n두 번 탭: 목록`
    : '안 읽은 기사를 모두 봤습니다.\n\n위로 스크롤: 마지막 기사\n두 번 탭: 목록';
  return {
    containerTotalNum: 3,
    textObject: [
      text(1, 'title', { x: 0, y: 0, w: W, h: 36 }, fit(`${section.name} 끝`, W - 12), { textColor: 2 }),
      rule(2, 'line', 0, 38, W, 6),
      text(3, 'body', { x: 0, y: 50, w: W, h: H - 50 }, body, { isEventCapture: 1, textColor: 3 }),
    ],
    menuObject: menu(MENU.top, MENU.home, MENU.refresh),
  };
}

const bytes = (s: string) => new TextEncoder().encode(s).length;

/** 안경 규격 위반을 미리 찾음(빈 문자열이면 정상). SDK 규칙: 상자 1~12개, 글 상자 8개 이하, 입력 받는 상자 1개, 밝기 0~4, 메뉴 10개·32바이트 이하 */
export function checkPage(page: {
  containerTotalNum: number;
  textObject?: { isEventCapture: number; textColor?: number; xPosition: number; yPosition: number; width: number; height: number }[];
  listObject?: { isEventCapture: number; xPosition: number; yPosition: number; width: number; height: number }[];
  menuObject?: { menuItems: readonly { itemID: number; itemName: string }[] };
}): string {
  const all = [...(page.textObject ?? []), ...(page.listObject ?? [])];
  if (all.length !== page.containerTotalNum) return `상자 수 불일치 ${all.length}/${page.containerTotalNum}`;
  if (all.length < 1 || all.length > 12) return `상자 수 ${all.length}`;
  if ((page.textObject?.length ?? 0) > 8) return '글 상자 8개 초과';
  if (all.filter((c) => c.isEventCapture === 1).length !== 1) return '입력 받는 상자가 1개가 아님';
  if (page.textObject?.some((t) => t.textColor !== undefined && !(t.textColor >= 0 && t.textColor <= 4))) return '밝기 범위 밖';
  if (all.some((c) => c.xPosition < 0 || c.yPosition < 0 || c.xPosition + c.width > W || c.yPosition + c.height > H)) return '화면 밖';
  const items = page.menuObject?.menuItems ?? [];
  if (items.length > 10) return '메뉴 10개 초과';
  if (new Set(items.map((m) => m.itemID)).size !== items.length || items.some((m) => !m.itemID)) return '메뉴 번호 오류';
  if (items.some((m) => bytes(m.itemName) > 32)) return '메뉴 이름 32바이트 초과';
  return '';
}
