// 뉴스 분야, 검색어, 출처 설정. 관심사를 바꾸려면 이 파일만 고치면 됩니다.

/** 요약문까지 제공하는 전문지 RSS. 제목(또는 요약)이 분야의 match에 맞는 기사만 씁니다. */
export const FEEDS = [
  { name: '히트뉴스', url: 'https://www.hitnews.co.kr/rss/allArticle.xml' },
  { name: '메디파나', url: 'https://www.medipana.com/rss/allArticle.xml' },
  { name: '팜뉴스', url: 'https://www.pharmnews.com/rss/allArticle.xml' },
  { name: '의약뉴스', url: 'https://www.newsmp.com/rss/allArticle.xml' },
  { name: '약사공론', url: 'https://www.kpanews.co.kr/rss/allArticle.xml' },
  { name: '의협신문', url: 'https://www.doctorsnews.co.kr/rss/allArticle.xml' },
  { name: '청년의사', url: 'https://www.docdocdoc.co.kr/rss/allArticle.xml' },
  { name: '의학신문', url: 'https://www.bosa.co.kr/rss/allArticle.xml' },
  { name: '더바이오', url: 'https://www.thebionews.net/rss/allArticle.xml' },
  { name: '프레스나인', url: 'https://www.press9.kr/rss/allArticle.xml' },
  { name: '메디코파마', url: 'https://www.medicopharma.co.kr/rss/allArticle.xml' },
  { name: '팜스투데이', url: 'https://www.pharmstoday.com/rss/allArticle.xml' },
  { name: '메디소비자뉴스', url: 'https://www.medisobizanews.com/rss/allArticle.xml' },
  { name: '메디컬투데이', url: 'https://www.mdtoday.co.kr/rss/allArticle.xml' },
  { name: '라포르시안', url: 'https://www.rapportian.com/rss/allArticle.xml' },
  { name: '바이오타임즈', url: 'https://www.biotimes.co.kr/rss/allArticle.xml' },
  { name: '헬스코리아뉴스', url: 'https://www.hkn24.com/rss/allArticle.xml' },
  { name: '메디칼업저버', url: 'https://www.monews.co.kr/rss/allArticle.xml' },
  { name: '장업신문', url: 'https://www.jangup.com/rss/allArticle.xml' },
  { name: 'Pharmaceutical Technology', url: 'https://www.pharmaceutical-technology.com/feed/', global: true },
  { name: 'STAT', url: 'https://www.statnews.com/category/pharma/feed/', global: true },
  { name: 'MedTech Dive', url: 'https://www.medtechdive.com/feeds/news/', global: true },
  { name: 'FDA', url: 'https://www.fda.gov/about-fda/contact-fda/stay-informed/rss-feeds/press-releases/rss.xml', global: true },
  { name: 'BioPharma Dive', url: 'https://www.biopharmadive.com/feeds/news/', global: true },
];

export const MAX_PER_CATEGORY = 12;

/** 첫 화면 '오늘의 핵심'에 올릴 기사 수 */
export const TOP_COUNT = 8;

/**
 * 기사 성격 꼬리표. 위에서부터 먼저 맞는 하나만 붙습니다.
 * weight가 클수록 '오늘의 핵심'에 먼저 오릅니다.
 */
export const TAGS = [
  { name: 'GMP', weight: 5, match: /GMP|적합판정|행정처분|업무\s?정지|회수|불순물|warning letter|recall/i },
  { name: '허가', weight: 4, match: /허가|승인|급여\s?등재|approv|clearance|\bEUA\b/i },
  { name: 'M&A', weight: 4, match: /인수|합병|M&A|acqui|merger|buyout/i },
  { name: '계약', weight: 3, match: /기술\s?수출|기술\s?이전|라이선스|license|계약|수주|공급|partnership|\bdeal\b/i },
  { name: '임상', weight: 3, match: /임상|탑라인|topline|\bphase\b|trials?\b/i },
  { name: '실적', weight: 2, match: /실적|매출|영업이익|순이익|흑자|적자|earnings|revenue/i },
  { name: '수출', weight: 2, match: /수출|해외\s?진출|글로벌\s?진출/ },
  { name: '정책', weight: 2, match: /약가|정책|복지부|심평원|식약처|규제|법안|개정|guidance|\bFDA\b|\bEMA\b/i },
];

/**
 * '오늘의 핵심'에서 분야별 가산점과 최대 개수.
 * 업무상 동구바이오제약 소식은 늘 맨 앞에 오도록 크게 가산하고, 며칠 지난 기사도 올립니다.
 */
export const TOP_RULES = {
  donggu: { bonus: 10, max: 3, days: 3 },
  'donggu-gmp': { bonus: 10, max: 2, days: 7 },
  gmp: { bonus: 2, max: 2 },
  booster: { bonus: 2, max: 2 },
  device: { bonus: 2, max: 2 },
  bio: { bonus: 1, max: 2 },
  pharma: { bonus: 1, max: 2 },
  global: { bonus: 0, max: 1 },
};

/** 주가 단신은 회사 뉴스를 뺀 모든 분야에서 제외합니다. */
export const STOCK_NOISE = /특징주|주가|株|브랜드\s?평판|급등|급락|상한가|하한가|장중|강세|약세|목표주가/;

/** 모든 분야에서 제외: 채용, 칼럼, 사회공헌, 영상 등 */
export const NOISE = /채용|칼럼|기부|봉사|성금|마일리지|메디컬투데이 TV|선택 기준|원리와 특징|피할 일|임상병리사|학회.*수상/;

/**
 * 위에서부터 먼저 기사를 가져가며, 같은 기사는 한 분야에만 나옵니다.
 * - days: 며칠 전 기사까지 볼지
 * - queries: 빙 뉴스 검색어 (요약문이 함께 옴)
 * - match: 제목이 이 패턴에 맞아야 채택
 * - matchSummary: 요약문에만 나와도 채택
 * - exclude: 제목이 이 패턴에 맞으면 제외
 */
export const CATEGORIES = [
  {
    id: 'donggu',
    name: '동구바이오제약',
    days: 30,
    queries: ['동구바이오제약', '동구바이오제약 실적', '동구바이오제약 신제품', '동구바이오제약 큐리언트', '동구바이오제약 공시', '동구바이오제약 계약'],
    match: /동구바이오/,
    matchSummary: true,
    allowStock: true,
    exclude: /동구바이오.*(GMP|행정처분|업무정지)/i, // 아래 분야에서 다룸
  },
  {
    id: 'donggu-gmp',
    name: '동구바이오 GMP',
    days: 180, // 소송처럼 오래 이어지는 사안이라 길게 봄
    queries: ['동구바이오제약 GMP', '동구바이오제약 GMP 취소 소송', '동구바이오제약 GMP 항소', '동구바이오제약 식약처 행정처분'],
    match: /동구바이오.*(GMP|적합판정|행정처분|업무정지|식약처|회수)|(GMP|적합판정|행정처분|업무정지|식약처|회수).*동구바이오/i,
    allowStock: true,
  },
  {
    id: 'gmp',
    name: 'GMP·품질',
    days: 14,
    queries: ['GMP 제약', 'GMP 적합판정 취소', '의약품 회수 식약처', '의약품 제조업무정지'],
    match: /GMP|적합판정|제조업무\s?정지|제조\s?정지|품질\s?부적합|불순물|(의약품|제약|정|캡슐|주사제).*회수|데이터\s?완전성/i,
  },
  {
    id: 'booster',
    name: '스킨부스터',
    days: 14,
    queries: ['스킨부스터', '스킨부스터 수출', '스킨부스터 허가', '리쥬란', '쥬베룩', '리투오', 'ECM 스킨부스터', '엑소좀 스킨부스터'],
    match: /스킨\s?부스터|리쥬란|쥬베룩|리투오|엑소좀|PDRN|PDLLA|ECM|세포외기질/i,
    exclude: /의원|원장|도움말|피부과.*(추천|주의)|이벤트/,
  },
  {
    id: 'device',
    name: '미용의료기기',
    days: 7,
    queries: ['미용의료기기', '클래시스', '파마리서치', '휴젤', '원텍','보툴리눔 톡신', '필러 에스테틱 기업'],
    match: /미용\s?의료|미용\s?기기|에스테틱|톡신|보톡스|필러|클래시스|파마리서치|휴젤|원텍|제이시스|비올|대웅제약.*나보타|나보타|메디톡스|슈링크|울쎄라|써마지|리프팅|HIFU/i,
    exclude: /의원|원장|도움말|이벤트/,
  },
  {
    id: 'bio',
    name: '바이오',
    days: 3,
    queries: ['바이오 신약 임상', '바이오시밀러', '바이오 기술수출'],
    match: /바이오|임상|신약|기술수출|기술이전|항체|ADC|CDMO|세포치료|유전자|mRNA|FDA|라이선스/i,
  },
  {
    id: 'pharma',
    name: '제약업계 동향',
    days: 3,
    queries: ['제약업계', '제약사 실적', '약가 인하 제약', '식약처 의약품 허가'],
    match: /제약|약가|의약품|제네릭|식약처|심평원|급여|약품|CSO|유통|품목허가|복지부/,
  },
  {
    id: 'global',
    name: '글로벌',
    days: 7, // 해외 매체는 주말·연휴에 기사가 적음
    global: true,
    queries: ['FDA approval drug', 'pharmaceutical company', 'FDA warning letter drug manufacturing', 'botulinum toxin filler aesthetics', 'biotech acquisition'],
    match: /pharma|\b(FDA|EMA|C?GMP|GLP-1|Lilly|Novo|Pfizer|Merck|Roche|Novartis|AstraZeneca|Sanofi|AbbVie|trials?)\b|drug|biotech|vaccine|therap|aesthetic|\bfillers?\b|botox|toxin|clinical|medicine/i,
    exclude: /archives$|channel feed|investigation notice|class action|addiction|quit smoking|market size|market report|CAGR|forecast 20\d\d|dividend|outperforms|underperforms|shares (rise|fall|jump|drop)/i,
  },
];
