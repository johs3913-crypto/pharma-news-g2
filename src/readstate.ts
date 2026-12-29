// 읽은 기사 기록. 휴대폰 화면과 안경이 같이 쓰고, 이 기기에만 저장됨
const KEY = 'pharma-news-read';
const LIMIT = 600; // 하루 85건 안팎 × 일주일

type Listener = () => void;

export class ReadState {
  private links: string[] = [];
  private set = new Set<string>();
  private listeners: Listener[] = [];
  /** 안경 앱 저장소(있으면). 웹뷰 저장소가 지워져도 남도록 같이 씀 */
  private remote: { get(): Promise<string>; set(v: string): Promise<unknown> } | null = null;

  constructor() {
    this.load(this.local());
  }

  private local(): string {
    try {
      return localStorage.getItem(KEY) ?? '';
    } catch {
      return '';
    }
  }

  private load(raw: string) {
    try {
      const list = JSON.parse(raw || '[]');
      if (Array.isArray(list)) for (const l of list) if (typeof l === 'string') this.add(l);
    } catch { /* 깨진 기록은 무시 */ }
  }

  private add(link: string): boolean {
    if (this.set.has(link)) return false;
    this.set.add(link);
    this.links.push(link);
    if (this.links.length > LIMIT) this.set.delete(this.links.shift()!);
    return true;
  }

  /** 안경 앱 저장소와 합침 */
  async attach(remote: { get(): Promise<string>; set(v: string): Promise<unknown> }) {
    this.remote = remote;
    const before = this.links.length;
    this.load(await remote.get().catch(() => ''));
    if (this.links.length !== before) this.notify();
    this.save();
  }

  onChange(fn: Listener) {
    this.listeners.push(fn);
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  private save() {
    const raw = JSON.stringify(this.links);
    try {
      localStorage.setItem(KEY, raw);
    } catch { /* 저장 공간이 없어도 동작함 */ }
    void this.remote?.set(raw).catch(() => {});
  }

  has(link: string): boolean {
    return this.set.has(link);
  }

  mark(...links: string[]) {
    if (links.map((l) => this.add(l)).some(Boolean)) {
      this.save();
      this.notify();
    }
  }
}

export const readState = new ReadState();
