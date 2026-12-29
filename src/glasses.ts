import {
  OsEventTypeList,
  waitForEvenAppBridge,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk';
import { formatTime, isStale, type News } from './news';

const W = 576;
const H = 288;
const LINE = 27; // 글자 한 줄 높이

/** 글자 폭 추정(px). 제목이 몇 줄인지, 오른쪽 정렬 위치를 어디로 할지 계산할 때 씀 */
function textWidth(s: string): number {
  let w = 0;
  for (const c of s) w += /[\u1100-\uffff]/.test(c) ? 19 : c === ' ' ? 6 : /[A-Z]/.test(c) ? 14 : 11;
  return w;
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
    const stale = isStale(news);
    if (this.news?.generatedAt === news.generatedAt && this.stale === stale) return;
    this.news = news;
    this.stale = stale;
    // 기사를 읽는 중이면 그대로 두고, 목록으로 돌아갈 때 반영
    if (this.category < 0) this.draw();
  }
  private reading: News | null = null;
  private stale = false;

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

  private homePage() {
    const title = text(1, 'title', { x: 0, y: 0, w: W, h: 36 },
      this.stale ? '[!] 뉴스 갱신 지연' : '제약·바이오 브리핑');
    const line = rule(2, 'line', 0, 38, W, 6);
    if (!this.news) {
      return {
        containerTotalNum: 3,
        textObject: [title, line, text(3, 'body', { x: 0, y: 50, w: W, h: H - 50 }, this.message, { isEventCapture: 1 })],
      };
    }
    const cats = this.news.categories;
    const fresh = (i: number) => cats[i].items.filter((a) => a.isNew).length;
    const total = cats.reduce((n, _, i) => n + fresh(i), 0);
    const [date, time] = formatTime(this.news.generatedAt).split(' ');
    const names = cats.map((c, i) => `${c.name}  ${c.items.length}${fresh(i) ? ` · 새 ${fresh(i)}` : ''}`);
    return {
      containerTotalNum: 5,
      textObject: [
        title,
        line,
        text(4, 'panel', { x: 384, y: 52, w: 188, h: 140 }, `오늘의 새 기사\n${total}건\n\n${date} ${time} 갱신`,
          { paddingLength: 10, borderWidth: 2, borderColor: 8, borderRadius: 10, textColor: 3 }),
        text(5, 'hint', { x: 384, y: 202, w: 188, h: 80 }, '탭: 열기\n두 번 탭: 종료', { paddingLength: 10, textColor: 1 }),
      ],
      listObject: [{
        containerID: 3, containerName: 'list',
        xPosition: 0, yPosition: 46, width: 372, height: H - 46, paddingLength: 2,
        itemContainer: { itemCount: names.length, itemWidth: 0, isItemSelectBorderEn: 1, itemName: names },
        isEventCapture: 1,
      }],
    };
  }

  private articlePage() {
    const cat = this.reading!.categories[this.category];
    const a = cat.items[this.index];
    const top = text(1, 'title', { x: 0, y: 0, w: 380, h: 36 }, cat.name, { textColor: 2 });
    if (!a) {
      return {
        containerTotalNum: 3,
        textObject: [top, rule(2, 'line', 0, 38, W, 6),
          text(3, 'body', { x: 0, y: 50, w: W, h: H - 50 }, '최근 기사가 없습니다.\n\n두 번 탭하면 목록으로 돌아갑니다.', { isEventCapture: 1 })],
      };
    }
    const count = `${this.index + 1} / ${cat.items.length}`;
    const countW = textWidth(count) + 12;
    const lines = Math.min(3, Math.ceil((textWidth(a.title) * 1.06) / (W - 12)));
    const bodyY = 50 + lines * LINE + 12;
    const footY = H - 36;
    return {
      containerTotalNum: 7,
      textObject: [
        top,
        text(2, 'count', { x: W - countW, y: 0, w: countW, h: 36 }, count, { textColor: 2 }),
        // 읽은 위치를 보여주는 진행 막대
        rule(3, 'track', 0, 38, W, 3),
        rule(4, 'bar', 0, 38, Math.max(8, Math.round((W * (this.index + 1)) / cat.items.length)), 15),
        text(5, 'headline', { x: 0, y: 48, w: W, h: lines * LINE + 8 }, a.title, { textColor: 4 }),
        text(6, 'body', { x: 0, y: bodyY, w: W, h: footY - bodyY }, a.summary, { textColor: 3, isEventCapture: 1 }),
        text(7, 'foot', { x: 0, y: footY, w: W, h: 36 },
          `${a.isNew ? '[새 기사]  ' : ''}${a.source.slice(0, 20)} · ${formatTime(a.time)}`, { textColor: 1 }),
      ],
    };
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
