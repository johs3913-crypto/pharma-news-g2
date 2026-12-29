import test from 'node:test';
import assert from 'node:assert/strict';
import { problem } from './health.mjs';
import { TOP_RULES } from './config.mjs';
import { buildCategories, buildTop, hasSummary, isDue, isSameStory, parseDate, parseRss, shorten, tagOf } from './lib.mjs';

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

test('기사 꼬리표', () => {
  assert.equal(tagOf('동구바이오제약 GMP 적합판정 취소 소송 항소'), 'GMP');
  assert.equal(tagOf('식약처, 비만 신약 품목허가'), '허가');
  assert.equal(tagOf('FDA approves new drug for lupus'), '허가');
  assert.equal(tagOf('한미약품 비만 신약 임상 3상 성공'), '임상');
  assert.equal(tagOf('알테오젠, 1조 기술수출 계약'), '계약');
  assert.equal(tagOf('제목에 단서 없음', '3분기 매출이 늘었다'), '실적');
  assert.equal(tagOf('평범한 소식'), '');
});

test('오늘의 핵심: 동구바이오 소식이 맨 앞, 분야별 개수 제한, 하루 지난 기사 제외', () => {
  const now = Date.parse('2026-12-30T02:00:00Z');
  const item = (title, tag, hoursAgo) => ({ title, tag, summary: 's', source: 's', link: `https://x/${title}`,
    time: new Date(now - hoursAgo * 3_600_000).toISOString(), isNew: hoursAgo < 24 });
  const cats = [
    { id: 'donggu', name: '동구바이오제약', items: [item('동구 신제품', '', 40)] },
    { id: 'bio', name: '바이오', items: [item('a', '허가', 1), item('b', '임상', 2), item('c', 'M&A', 3), item('old', '허가', 30)] },
    { id: 'global', name: '글로벌', items: [item('g1', '허가', 1), item('g2', '허가', 2)] },
  ];
  const top = buildTop(cats, TOP_RULES, now, 8);
  assert.equal(top[0].title, '동구 신제품');
  assert.equal(top[0].category, '동구바이오제약');
  assert.deepEqual(top.map((a) => a.title), ['동구 신제품', 'a', 'c', 'g1']);
  assert.equal('score' in top[0], false);
});

test('펼쳐 읽는 기사 앞부분은 요약보다 길고 500자 이내', () => {
  const now = Date.now();
  const long = `${'가나다라마바사아자차 '.repeat(8)}했다. `.repeat(10);
  const a = { title: 'GMP 소식', summary: long, link: 'https://x', source: 's', time: now - 1000 };
  const [cat] = buildCategories([{ id: 'a', name: 'a', days: 1, match: /GMP/ }], [a], {}, now, 5);
  const item = cat.items[0];
  assert.ok(item.body.length > item.summary.length);
  assert.ok(item.body.length <= 500);
  assert.ok(item.body.endsWith('했다.'));
});
