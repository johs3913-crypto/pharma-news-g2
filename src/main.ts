import './style.css';
import { GlassesView } from './glasses';
import { cachedNews, fetchNews, formatTime, isStale, type News } from './news';

const status = document.querySelector<HTMLElement>('#status')!;
const fresh = document.querySelector<HTMLElement>('#fresh')!;
const tabs = document.querySelector<HTMLElement>('#tabs')!;
const articles = document.querySelector<HTMLElement>('#articles')!;

let news: News | null = cachedNews();
let selected = 0;
let glasses: GlassesView | null = null;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text: string) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function render() {
  if (!news) return;
  const stale = isStale(news);
  status.classList.toggle('stale', stale);
  status.textContent = `${formatTime(news.generatedAt)} 갱신 · ${stale ? '뉴스 갱신이 늦어지고 있습니다' : '매일 오전 11시 업데이트'}`
    + (news.failed.length ? ` · 출처 ${news.failed.length}곳 수집 실패` : '');

  fresh.textContent = `새 기사 ${news.categories.reduce((n, c) => n + c.items.filter((a) => a.isNew).length, 0)}건`;

  tabs.replaceChildren(...news.categories.map((c, i) => {
    const b = el('button', '', `${c.name} ${c.items.length}`);
    b.setAttribute('aria-pressed', String(i === selected));
    b.onclick = () => { selected = i; render(); };
    return b;
  }));

  const items = news.categories[selected]?.items ?? [];
  articles.replaceChildren(...(items.length ? items.map((a) => {
    const card = el('a', 'card', '');
    if (/^https?:\/\//.test(a.link)) card.href = a.link;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';
    const meta = el('div', 'meta', '');
    if (a.isNew) meta.append(el('span', 'new', '새 기사'));
    meta.append(el('span', '', `${a.source} · ${formatTime(a.time)}`));
    card.append(meta, el('h2', '', a.title), el('p', '', a.summary));
    return card;
  }) : [el('p', 'empty', '최근 기사가 없습니다.')]));
}

async function refresh() {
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
      status.textContent = '뉴스를 불러오지 못했습니다. 서버가 켜져 있는지 확인해 주세요.';
      glasses?.setMessage('뉴스를 불러오지 못했습니다.\n서버와 네트워크를 확인해 주세요.');
    }
  }
}

render();
void GlassesView.connect(refresh).then((view) => {
  glasses = view;
  if (news) view.setNews(news);
});
void refresh();
// 앱을 켜 둔 채 11시가 지나도 새 뉴스가 반영되도록 주기적으로 확인
setInterval(refresh, 5 * 60_000);
