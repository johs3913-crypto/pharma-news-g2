// 날짜·시간 표시. 화면(휴대폰)과 안경이 함께 씀
export interface Article {
  title: string;
  summary: string;
  /** 펼쳐 읽는 기사 앞부분(최대 500자). 예전 news.json에는 없음 */
  body?: string;
  source: string;
  link: string;
  time: string;
  isNew: boolean;
  /** 허가, 임상, GMP 등. 예전 news.json에는 없음 */
  tag?: string;
  /** '오늘의 핵심'에서만: 원래 분야 이름 */
  category?: string;
}
export interface Category {
  id: string;
  name: string;
  items: Article[];
}
export interface News {
  generatedAt: string;
  failed: string[];
  /** 오늘의 핵심. 예전 news.json에는 없음 */
  top?: Article[];
  categories: Category[];
}

const HOUR = 3_600_000;

/** 매일 오전 갱신되므로 26시간이 넘으면 업데이트가 멈춘 것으로 봄 */
export function isStale(news: News, now = Date.now()): boolean {
  return now - Date.parse(news.generatedAt) > 26 * HOUR;
}

const formatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const dayFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short',
});

function parts(f: Intl.DateTimeFormat, iso: string) {
  return Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
}

/** "12/29 11:00" (한국 시간) */
export function formatTime(iso: string): string {
  const p = parts(formatter, iso);
  return `${p.month}/${p.day} ${p.hour}:${p.minute}`;
}

/** "12월 30일 (수)" (한국 시간) */
export function formatDay(iso: string): string {
  const p = parts(dayFormatter, iso);
  return `${p.month} ${p.day} (${p.weekday})`;
}

/** "방금", "25분 전", "3시간 전", "2일 전" */
export function relativeTime(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - Date.parse(iso));
  if (diff < 5 * 60_000) return '방금';
  if (diff < HOUR) return `${Math.floor(diff / 60_000)}분 전`;
  if (diff < 24 * HOUR) return `${Math.floor(diff / HOUR)}시간 전`;
  return `${Math.floor(diff / (24 * HOUR))}일 전`;
}

/** 다음 오전 11시(KST)까지 남은 시간. "4시간 20분 뒤" */
export function untilNextUpdate(now = Date.now()): string {
  const DAY = 24 * HOUR;
  const slot = Math.floor((now - 2 * HOUR) / DAY) * DAY + 2 * HOUR + DAY; // 02:00 UTC = 11:00 KST
  const min = Math.ceil((slot - now) / 60_000);
  const h = Math.floor(min / 60);
  return h ? `${h}시간 ${min % 60}분 뒤` : `${min}분 뒤`;
}
