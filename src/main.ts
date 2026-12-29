import './style.css';
import { GlassesView } from './glasses';
import {
  cachedNews, fetchNews, formatDay, formatTime, isStale, relativeTime, untilNextUpdate, type Article, type News,
} from './news';
import { readState } from './readstate';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const day = $('day');
const stats = $('stats');
const status = $('status');
const tabs = $('tabs');
const listHead = $('listHead');
const articles = $('articles');
const search = $<HTMLInputElement>('search');
const unreadOnly = $<HTMLInputElement>('unread');
const refreshBtn = $<HTMLButtonElement>('refresh');

const TAB_KEY = 'pharma-news-tab';
let news: News | null = cachedNews();
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* 없어도 동작함 */ } },
};
let selected = store.get(TAB_KEY) ?? 'top';
const open = new Set<string>(); // 펼친 기사
let glasses: GlassesView | null = null;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

interface Tab { id: string; name: string; items: Article[] }

function tabsOf(n: News): Tab[] {
  const top = n.top?.length ? [{ id: 'top', name: '핵심', items: n.top }] : [];
  return [...top, ...n.categories];
}

const unread = (items: Article[]) => items.filter((a) => !readState.has(a.link)).length;

/** 검색: 모든 분야에서 제목·요약·매체로 찾음(같은 기사는 한 번만) */
function searchAll(n: News, q: string): Article[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const seen = new Set<string>();
  const out: Article[] = [];
  for (const c of n.categories) {
    for (const a of c.items) {
      const hay = `${a.title} ${a.body ?? a.summary} ${a.source} ${a.tag ?? ''} ${c.name}`.toLowerCase();
      if (seen.has(a.link) || !words.every((w) => hay.includes(w))) continue;
      seen.add(a.link);
      out.push({ ...a, category: c.name });
    }
  }
  return out.sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
}

function renderHeader(n: News) {
  const stale = isStale(n);
  day.textContent = `${formatDay(n.generatedAt)} 브리핑`;
  const all = n.categories.flatMap((c) => c.items);
  const fresh = all.filter((a) => a.isNew).length;
  stats.replaceChildren(
    ...[['새 기사', fresh], ['안 읽음', unread(all)], ['전체', all.length]].map(([label, value]) => {
      const box = el('div', 'stat');
      box.append(el('strong', '', String(value)), el('span', '', String(label)));
      return box;
    }),
  );
  status.classList.toggle('stale', stale);
  status.textContent = stale
    ? `${formatTime(n.generatedAt)} 이후 갱신이 늦어지고 있습니다`
    : `${formatTime(n.generatedAt)} 갱신 · 다음 갱신 ${untilNextUpdate()} (매일 오전 11시)`
      + (n.failed.length ? ` · 출처 ${n.failed.length}곳 수집 실패` : '');
}

function renderTabs(list: Tab[]) {
  tabs.replaceChildren(...list.map((t) => {
    const b = el('button', 'tab');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(t.id === selected && !search.value.trim()));
    b.append(el('span', '', t.name), el('span', 'num', String(t.items.length)));
    if (unread(t.items)) b.append(el('span', 'dot'));
    b.onclick = () => {
      selected = t.id;
      store.set(TAB_KEY, selected);
      search.value = '';
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    return b;
  }));
}

function card(a: Article, showCategory: boolean) {
  const read = readState.has(a.link);
  const expanded = open.has(a.link);
  const item = el('article', `card${read ? ' read' : ''}${expanded ? ' open' : ''}`);

  const head = el('button', 'card-head');
  head.type = 'button';
  head.setAttribute('aria-expanded', String(expanded));
  const meta = el('div', 'meta');
  if (a.isNew && !read) meta.append(el('span', 'badge new', '새 기사'));
  if (a.tag) meta.append(el('span', `badge tag t-${a.tag.replace(/[^A-Za-z가-힣]/g, '')}`, a.tag));
  if (showCategory && a.category) meta.append(el('span', 'badge cat', a.category));
  meta.append(el('span', 'src', `${a.source} · ${relativeTime(a.time)}`));
  head.append(meta, el('h2', '', a.title), el('p', 'summary', expanded ? (a.body || a.summary) : a.summary));
  head.onclick = () => {
    if (open.has(a.link)) open.delete(a.link);
    else open.add(a.link);
    readState.mark(a.link); // 화면은 readState 변경 알림으로 다시 그림
    render();
  };
  item.append(head);

  if (expanded) {
    const actions = el('div', 'actions');
    if (/^https?:\/\//.test(a.link)) {
      const link = el('a', 'primary', '원문 전체 보기');
      link.href = a.link;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      actions.append(link);
    }
    actions.append(el('span', 'when', formatTime(a.time)));
    item.append(actions);
  }
  return item;
}

function render() {
  if (!news) return;
  renderHeader(news);
  const list = tabsOf(news);
  if (!list.some((t) => t.id === selected)) selected = list[0]?.id ?? '';
  renderTabs(list);

  const q = search.value.trim();
  const tab = list.find((t) => t.id === selected);
  let items = q ? searchAll(news, q) : tab?.items ?? [];
  if (unreadOnly.checked) items = items.filter((a) => !readState.has(a.link));

  listHead.replaceChildren();
  const title = el('span', 'list-title', q ? `'${q}' 검색 결과 ${items.length}건` : tab?.id === 'top' ? '오늘의 핵심' : tab?.name ?? '');
  listHead.append(title);
  const left = unread(items);
  if (left) {
    const all = el('button', 'ghost small', `모두 읽음 (${left})`);
    all.type = 'button';
    all.onclick = () => readState.mark(...items.map((a) => a.link));
    listHead.append(all);
  }

  articles.replaceChildren(...(items.length
    ? items.map((a) => card(a, Boolean(q) || tab?.id === 'top'))
    : [el('p', 'empty', q ? '검색 결과가 없습니다.' : unreadOnly.checked ? '안 읽은 기사가 없습니다.' : '최근 기사가 없습니다.')]));
}

async function refresh() {
  refreshBtn.disabled = true;
  try {
    news = await fetchNews();
    render();
    glasses?.setNews(news);
  } catch (e) {
    console.warn('뉴스 불러오기 실패', e);
    if (news) {
      // 저장해 둔 뉴스를 보여주는 동안에도 갱신 지연 여부는 다시 확인
      render();
      glasses?.setNews(news);
    } else {
      status.textContent = '뉴스를 불러오지 못했습니다. 네트워크를 확인해 주세요.';
      glasses?.setMessage('뉴스를 불러오지 못했습니다.\n네트워크를 확인해 주세요.');
    }
  } finally {
    refreshBtn.disabled = false;
  }
}

refreshBtn.onclick = () => void refresh();
let typing = 0;
search.oninput = () => {
  clearTimeout(typing);
  typing = window.setTimeout(render, 150);
};
unreadOnly.onchange = render;
readState.onChange(render);

render();
void GlassesView.connect(refresh).then((view) => {
  glasses = view;
  if (news) view.setNews(news);
});
void refresh();
// 앱을 켜 둔 채 11시가 지나도 새 뉴스가 반영되도록 주기적으로 확인
setInterval(refresh, 5 * 60_000);
