import {
  OsEventTypeList,
  waitForEvenAppBridge,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk';
import { isStale, type News } from './format';
import {
  MENU, articlePage, checkPage, endPage, firstUnread, homePage, nextSection, pagesOf, sectionsOf, type Section,
} from './pages';
import { readState } from './readstate';

type View =
  | { kind: 'home' }
  | { kind: 'article'; section: number; index: number; page: number }
  | { kind: 'end'; section: number };

const isRead = (link: string) => readState.has(link);

/** 안경 화면: 분야 목록 → 기사(여러 쪽) → 분야 끝 → 다음 분야 */
export class GlassesView {
  private news: News | null = null;
  private stale = false;
  /** 기사를 읽는 동안에는 새 뉴스가 와도 이 묶음을 그대로 씀 */
  private reading: Section[] = [];
  private message = '뉴스를 불러오는 중…';
  private view: View = { kind: 'home' };
  private started = false;
  private menuOk = true;
  private lastScroll = 0;
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(private bridge: EvenAppBridge, private onRefresh: () => void) {}

  static async connect(onRefresh: () => void): Promise<GlassesView> {
    const bridge = await waitForEvenAppBridge();
    const view = new GlassesView(bridge, onRefresh);
    bridge.onEvenHubEvent((e) => view.handle(e));
    // 읽은 기록을 안경 앱 저장소에도 남겨 휴대폰 웹 저장소가 지워져도 유지
    void readState.attach({
      get: () => bridge.getLocalStorage('pharma-news-read'),
      set: (v) => bridge.setLocalStorage('pharma-news-read', v),
    });
    // 휴대폰에서 읽음 표시가 바뀌면 목록 숫자도 맞춤
    readState.onChange(() => { if (view.view.kind === 'home') view.draw(); });
    view.draw();
    return view;
  }

  setNews(news: News) {
    const stale = isStale(news);
    if (this.news?.generatedAt === news.generatedAt && this.stale === stale) return;
    this.news = news;
    this.stale = stale;
    // 기사를 읽는 중이면 그대로 두고, 목록으로 돌아갈 때 반영
    if (this.view.kind === 'home') this.draw();
  }

  setMessage(message: string) {
    this.message = message;
    if (!this.news) this.draw();
  }

  /** 블루투스 전송이 겹치지 않도록 한 번에 하나씩 보냄 */
  private send(job: () => Promise<unknown>) {
    this.queue = this.queue.then(job).catch((e) => console.error('안경 전송 실패', e));
  }

  private page() {
    const now = Date.now();
    const v = this.view;
    if (v.kind === 'article') return articlePage(this.reading[v.section], v.index, v.page, isRead, now);
    if (v.kind === 'end') {
      const next = nextSection(this.reading, v.section, isRead);
      return endPage(this.reading[v.section], next >= 0 ? this.reading[next] : null, isRead);
    }
    return homePage({ news: this.news, stale: this.stale, message: this.message, isRead, now });
  }

  private draw() {
    const page = this.page();
    const problem = checkPage(page);
    if (problem) console.warn('안경 화면 점검:', problem);
    this.send(async () => {
      const payload: Record<string, unknown> = { ...page };
      if (!this.menuOk) delete payload.menuObject;
      if (await this.show(payload)) return;
      // 예전 안경 앱처럼 메뉴를 지원하지 않으면 메뉴 없이 다시 시도
      if (payload.menuObject) {
        delete payload.menuObject;
        if (await this.show(payload)) {
          this.menuOk = false;
          return;
        }
      }
      console.error('화면 표시 실패');
    });
  }

  private async show(page: object): Promise<boolean> {
    if (this.started) return this.bridge.rebuildPageContainer(page as never);
    const ok = (await this.bridge.createStartUpPageContainer(page as never)) === 0;
    if (ok) this.started = true;
    return ok;
  }

  private openArticle(section: number, index: number, page = 0) {
    const s = this.reading[section];
    if (!s) return;
    this.view = { kind: 'article', section, index, page };
    const a = s.items[index];
    // 화면이 바뀐 뒤 읽음으로 표시해 [새 기사] 표시가 첫 화면에는 보이게 함
    this.draw();
    if (a) readState.mark(a.link);
  }

  private openSection(i: number, sections = this.reading) {
    this.reading = sections;
    const s = sections[i];
    if (!s) return;
    this.openArticle(i, firstUnread(s, isRead));
  }

  /** 목록에서 고른 분야 열기. 이때 뉴스 묶음을 고정함 */
  private openFromHome(i: number) {
    if (!this.news) return;
    this.openSection(i, sectionsOf(this.news));
  }

  private goHome() {
    this.view = { kind: 'home' };
    this.reading = [];
    this.draw();
  }

  /** 다음 기사(page 0), 마지막이면 분야 끝 화면 */
  private step(dir: 1 | -1) {
    const v = this.view;
    if (v.kind === 'end') {
      if (dir < 0) {
        const n = this.reading[v.section].items.length;
        if (n) this.openArticle(v.section, n - 1);
      }
      return;
    }
    if (v.kind !== 'article') return;
    const next = v.index + dir;
    const count = this.reading[v.section].items.length;
    if (next < 0) return;
    if (next >= count) {
      this.view = { kind: 'end', section: v.section };
      this.draw();
      return;
    }
    this.openArticle(v.section, next);
  }

  private tap() {
    const v = this.view;
    if (v.kind === 'article') {
      const a = this.reading[v.section].items[v.index];
      if (a && v.page < pagesOf(a).length - 1) {
        this.view = { ...v, page: v.page + 1 };
        this.draw();
      } else {
        this.step(1);
      }
    } else if (v.kind === 'end') {
      const next = nextSection(this.reading, v.section, isRead);
      if (next >= 0) this.openSection(next);
    }
  }

  /** 지금 위치 뒤에서 처음 나오는 안 읽은 기사 */
  private nextUnread() {
    if (!this.reading.length) {
      if (!this.news) return;
      this.reading = sectionsOf(this.news);
    }
    const v = this.view;
    const from = v.kind === 'home' ? -1 : v.section;
    const after = v.kind === 'article' ? v.index + 1 : 0;
    const order = [...this.reading.keys()].map((k) => (Math.max(from, 0) + k) % this.reading.length);
    for (const [n, i] of order.entries()) {
      const start = n === 0 && from >= 0 ? (v.kind === 'end' ? Infinity : after) : 0;
      const j = this.reading[i].items.findIndex((a, k) => k >= start && !isRead(a.link));
      if (j >= 0) return this.openArticle(i, j);
    }
    this.view = { kind: 'end', section: Math.max(from, 0) };
    this.draw();
  }

  private menu(id: number | undefined) {
    const v = this.view;
    switch (id) {
      case MENU.top.itemID: {
        const sections = this.news ? sectionsOf(this.news) : this.reading;
        const i = sections.findIndex((s) => s.id === 'top');
        if (i >= 0) {
          this.reading = sections;
          this.openArticle(i, 0);
        }
        break;
      }
      case MENU.nextUnread.itemID:
        this.nextUnread();
        break;
      case MENU.markAll.itemID:
        if (v.kind !== 'home') {
          readState.mark(...this.reading[v.section].items.map((a) => a.link));
          this.view = { kind: 'end', section: v.section };
          this.draw();
        }
        break;
      case MENU.home.itemID:
        this.goHome();
        break;
      case MENU.refresh.itemID:
        this.onRefresh();
        break;
    }
  }

  private handle(e: EvenHubEvent) {
    if (e.menuItemClickEvent) return this.menu(e.menuItemClickEvent.itemID);
    if (e.audioEvent) return;
    const event = e.listEvent ?? e.textEvent ?? e.sysEvent;
    if (!event) return;
    // 값이 0인 필드는 전송 중 생략될 수 있어, 비어 있으면 탭(0)으로 봄
    const type = event.eventType ?? OsEventTypeList.CLICK_EVENT;

    switch (type) {
      case OsEventTypeList.FOREGROUND_ENTER_EVENT:
        this.onRefresh();
        break;
      case OsEventTypeList.DOUBLE_CLICK_EVENT:
        if (this.view.kind !== 'home') this.goHome();
        else this.send(() => this.bridge.shutDownPageContainer(1));
        break;
      case OsEventTypeList.CLICK_EVENT:
        if (this.view.kind === 'home') {
          if (e.listEvent) this.openFromHome(e.listEvent.currentSelectItemIndex ?? 0);
        } else {
          this.tap();
        }
        break;
      case OsEventTypeList.SCROLL_TOP_EVENT:
      case OsEventTypeList.SCROLL_BOTTOM_EVENT:
        if (this.view.kind === 'home' || Date.now() - this.lastScroll < 300) return;
        this.lastScroll = Date.now();
        this.step(type === OsEventTypeList.SCROLL_BOTTOM_EVENT ? 1 : -1);
        break;
    }
  }
}
