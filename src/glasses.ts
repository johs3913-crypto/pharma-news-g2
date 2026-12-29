import {
  OsEventTypeList,
  waitForEvenAppBridge,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk';
import { formatTime, type News } from './news';

const HEADER = { containerID: 1, containerName: 'header' };
const BODY = { containerID: 2, containerName: 'body' };
const LIST = { containerID: 3, containerName: 'list' };
const W = 576;
const H = 288;
const HEADER_H = 40;

/** 안경 화면: 분야 목록 → 기사 카드 */
export class GlassesView {
  private news: News | null = null;
  private message = '뉴스를 불러오는 중…';
  private category = -1; // -1이면 분야 목록
  private index = 0;
  private started = false;
  private lastScroll = 0;
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(private bridge: EvenAppBridge) {}

  static async connect(onForeground: () => void): Promise<GlassesView> {
    const view = new GlassesView(await waitForEvenAppBridge());
    view.bridge.onEvenHubEvent((e) => view.handle(e, onForeground));
    view.draw();
    return view;
  }

  setNews(news: News) {
    if (this.news?.generatedAt === news.generatedAt) return;
    this.news = news;
    // 기사를 읽는 중이면 그대로 두고, 목록으로 돌아갈 때 반영
    if (this.category < 0) this.draw();
  }
  private reading: News | null = null;

  setMessage(message: string) {
    this.message = message;
    if (!this.news) this.draw();
  }

  /** 블루투스 전송이 겹치지 않도록 한 번에 하나씩 보냄 */
  private send(job: () => Promise<unknown>) {
    this.queue = this.queue.then(job).catch((e) => console.error('안경 전송 실패', e));
  }

  private draw() {
    const page = this.category < 0 ? this.homePage() : this.articlePage();
    this.send(async () => {
      if (this.started) {
        if (!(await this.bridge.rebuildPageContainer(page as never))) console.error('화면 갱신 실패');
        return;
      }
      const result = await this.bridge.createStartUpPageContainer(page as never);
      if (result === 0) this.started = true;
      else console.error('화면 생성 실패', result);
    });
  }

  private header(content: string) {
    return {
      ...HEADER, xPosition: 0, yPosition: 0, width: W, height: HEADER_H,
      paddingLength: 4, content, textColor: 2, isEventCapture: 0,
    };
  }

  private body(content: string) {
    return {
      ...BODY, xPosition: 0, yPosition: HEADER_H, width: W, height: H - HEADER_H,
      paddingLength: 4, content, isEventCapture: 1,
    };
  }

  private homePage() {
    if (!this.news) {
      return { containerTotalNum: 2, textObject: [this.header('제약·바이오 브리핑'), this.body(this.message)] };
    }
    const names = this.news.categories.map((c) => {
      const fresh = c.items.filter((a) => a.isNew).length;
      return `${c.name}  ${c.items.length}건${fresh ? ` (새 ${fresh})` : ''}`;
    });
    return {
      containerTotalNum: 2,
      textObject: [this.header(`제약·바이오 브리핑   ${formatTime(this.news.generatedAt)} 갱신`)],
      listObject: [{
        ...LIST, xPosition: 0, yPosition: HEADER_H, width: W, height: H - HEADER_H, paddingLength: 4,
        itemContainer: { itemCount: names.length, itemWidth: 0, isItemSelectBorderEn: 1, itemName: names },
        isEventCapture: 1,
      }],
    };
  }

  private articleText() {
    const cat = this.reading!.categories[this.category];
    const a = cat.items[this.index];
    if (!a) return { header: cat.name, body: '최근 기사가 없습니다.\n\n두 번 탭하면 목록으로 돌아갑니다.' };
    return {
      header: `${cat.name}  ${this.index + 1}/${cat.items.length}   ${a.source.slice(0, 16)}  ${formatTime(a.time)}`,
      body: a.summary ? `${a.title}\n\n${a.summary}` : a.title,
    };
  }

  private articlePage() {
    const t = this.articleText();
    return { containerTotalNum: 2, textObject: [this.header(t.header), this.body(t.body)] };
  }

  private openCategory(i: number) {
    if (!this.news?.categories[i]) return;
    this.reading = this.news;
    this.category = i;
    this.index = 0;
    this.draw();
  }

  private goHome() {
    this.category = -1;
    this.reading = null;
    this.draw();
  }

  private move(step: number) {
    const count = this.reading!.categories[this.category].items.length;
    const next = this.index + step;
    if (next < 0 || next >= count) return;
    this.index = next;
    this.draw();
  }

  private handle(e: EvenHubEvent, onForeground: () => void) {
    if (e.audioEvent || e.menuItemClickEvent) return;
    const event = e.listEvent ?? e.textEvent ?? e.sysEvent;
    if (!event) return;
    // 값이 0인 필드는 전송 중 생략될 수 있어, 비어 있으면 탭(0)으로 봄
    const type = event.eventType ?? OsEventTypeList.CLICK_EVENT;

    switch (type) {
      case OsEventTypeList.FOREGROUND_ENTER_EVENT:
        onForeground();
        break;
      case OsEventTypeList.DOUBLE_CLICK_EVENT:
        if (this.category >= 0) this.goHome();
        else this.send(() => this.bridge.shutDownPageContainer(1));
        break;
      case OsEventTypeList.CLICK_EVENT:
        if (this.category >= 0) this.move(1);
        else if (e.listEvent) this.openCategory(e.listEvent.currentSelectItemIndex ?? 0);
        break;
      case OsEventTypeList.SCROLL_TOP_EVENT:
      case OsEventTypeList.SCROLL_BOTTOM_EVENT:
        if (this.category < 0 || Date.now() - this.lastScroll < 300) return;
        this.lastScroll = Date.now();
        this.move(type === OsEventTypeList.SCROLL_BOTTOM_EVENT ? 1 : -1);
        break;
    }
  }
}
