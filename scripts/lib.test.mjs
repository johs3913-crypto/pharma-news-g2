import test from 'node:test';
import assert from 'node:assert/strict';
import { problem } from './health.mjs';
import { buildCategories, hasSummary, isDue, isSameStory, parseDate, parseRss, shorten } from './lib.mjs';

test('시간대 없는 날짜는 한국 시간', () => {
  assert.equal(new Date(parseDate('2026-12-29 18:15:08')).toISOString(), '2026-12-29T09:15:08.000Z');
});

test('RSS 파싱: CDATA와 엔티티', () => {
  const [a] = parseRss(`<item><title>A &quot;B&quot;</title><link>https://x.kr/a?b=1&amp;c=2</link>
    <description><![CDATA[<p>본문</p>]]></description><pubDate>2026-12-29 10:00:00</pubDate></item>`);
  assert.equal(a.title, 'A "B"');
  assert.equal(a.link, 'https://x.kr/a?b=1&c=2');
  assert.equal(a.summary, '본문');
});

test('http가 아닌 링크는 버림', () => {
  assert.equal(parseRss('<item><title>A</title><link>javascript:alert(1)</link><pubDate>2026-12-29 10:00:00</pubDate></item>').length, 0);
});

test('기자 표기 제거 후 문장 단위로 자름', () => {
  assert.equal(shorten('[히트뉴스=허승아 기자] 주가가 올랐다.'), '주가가 올랐다.');
  const s = shorten(`${'가'.repeat(60)}했다. ${'나'.repeat(200)}`);
  assert.ok(s.endsWith('했다.'));
});

test('같은 보도 판별', () => {
  assert.ok(isSameStory('동구바이오제약, 셀블룸 개편', "동구바이오제약, '셀블룸' 개편…사업 확대"));
  assert.ok(!isSameStory('동구바이오제약, 셀블룸 개편', '한미약품 비만 신약 임상 3상 성공'));
});

test('같은 기사는 앞선 분야에만 배정', () => {
  const now = Date.now();
  const a = { title: '가나 GMP 제약 이슈', summary: '요약문입니다. '.repeat(5), link: 'https://x', source: 's', time: now - 1000 };
  const cats = [{ id: 'a', name: 'a', days: 1, match: /GMP/ }, { id: 'b', name: 'b', days: 1, match: /제약/ }];
  assert.deepEqual(buildCategories(cats, [a], {}, now, 5).map((c) => c.items.length), [1, 0]);
});

test('오전 11시(KST) 기준 수집 시점', () => {
  const at = (s) => Date.parse(`${s}+09:00`);
  const iso = (s) => new Date(at(s)).toISOString();
  assert.equal(isDue(iso('2026-12-28T11:00:05'), at('2026-12-29T10:59:00')), false);
  assert.equal(isDue(iso('2026-12-28T11:00:05'), at('2026-12-29T11:00:00')), true);
  assert.equal(isDue(iso('2026-12-29T11:00:05'), at('2026-12-29T23:00:00')), false);
  assert.equal(isDue(undefined, Date.now()), true);
});

test('빙 뉴스: 원문 주소와 매체명', () => {
  const [a] = parseRss('<item><title>A</title><link>http://www.bing.com/news/apiclick.aspx?ref=x&amp;url=https%3a%2f%2fx.kr%2f1&amp;c=2</link><pubDate>Mon, 28 Dec 2026 06:48:00 GMT</pubDate><News:Source>뉴스1 on MSN</News:Source></item>');
  assert.equal(a.link, 'https://x.kr/1');
  assert.equal(a.source, '뉴스1');
});

test('통신사 기자 표기 제거', () => {
  assert.equal(shorten('(서울=뉴스1) 임여익 기자 = 첫 공급했다.'), '첫 공급했다.');
  assert.equal(shorten('[서울=뉴시스]송종호 기자 = 첫 공급했다.'), '첫 공급했다.');
});

test('제목만 있는 기사는 제외', () => {
  const title = 'Moderna drug hits the mark in rare disease';
  assert.equal(hasSummary({ title, summary: '' }), false);
  assert.equal(hasSummary({ title, summary: `${title} Phil.Taylor Mon, 28/12/2026` }), false);
  assert.equal(hasSummary({ title, summary: '실제 기사 내용을 담은 요약문입니다. '.repeat(2) }), true);
});

test('수집 결과가 부실할 때만 알림', () => {
  const news = (n, f) => ({ categories: [{ items: Array(n) }], failed: Array(f) });
  assert.equal(problem(news(85, 1)), '');
  assert.match(problem(news(12, 0)), /12건/);
  assert.match(problem(news(85, 20)), /20곳/);
});
