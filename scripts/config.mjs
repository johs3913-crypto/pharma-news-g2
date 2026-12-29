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
  { name: 'BioPharma Dive', url: 'https://www.biopharmadive.com/feeds/news/', global: true },
];

export const MAX_PER_CATEGORY = 12;

/** 주가 단신은 회사 뉴스를 뺀 모든 분야에서 제외합니다. */
export const STOCK_NOISE = /특징주|주가|株|브랜드\s?평판|급등|급락|상한가|하한가|장중|강세|약세|목표주가/;

/**
 * 위에서부터 먼저 기사를 가져가며, 같은 기사는 한 분야에만 나옵니다.
 * - days: 며칠 전 기사까지 볼지
 * - queries: 구글 뉴스 검색어
 * - match: 제목이 이 패턴에 맞아야 채택
 * - matchSummary: 요약문에만 나와도 채택
 * - exclude: 제목이 이 패턴에 맞으면 제외
 */
export const CATEGORIES = [
  {
    id: 'donggu',
    name: '동구바이오제약',
    days: 30,
    queries: ['동구바이오제약', '동구바이오제약 GMP'],
    match: /동구바이오/,
    matchSummary: true,
    allowStock: true,
    exclude: /채용/,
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
    days: 7,
    queries: ['스킨부스터', '리쥬란 OR 쥬베룩 OR 리투오', '스킨부스터 허가 OR 수출'],
    match: /스킨\s?부스터|리쥬란|쥬베룩|리투오|엑소좀|PDRN|PDLLA|ECM|세포외기질/i,
    exclude: /의원|원장|도움말|피부과.*(추천|주의)|이벤트/,
  },
  {
    id: 'device',
    name: '미용의료기기',
    days: 7,
    queries: ['미용의료기기', '클래시스 OR 파마리서치 OR 휴젤 OR 원텍', '보툴리눔 톡신', '필러 에스테틱 기업'],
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
    // 일반 검색은 주가·배당 기사가 많아 전문 매체로 한정
    queries: ['site:fiercepharma.com', 'site:endpoints.news', 'site:statnews.com pharma', 'site:reuters.com pharma', 'FDA warning letter drug manufacturing'],
    match: /pharma|\b(FDA|EMA|C?GMP|GLP-1|Lilly|Novo|Pfizer|Merck|Roche|Novartis|AstraZeneca|Sanofi|AbbVie|trials?)\b|drug|biotech|vaccine|therap|aesthetic|\bfillers?\b|botox|toxin|clinical|medicine/i,
    exclude: /archives$|channel feed|investigation notice|class action|addiction|quit smoking|market size|market report|CAGR|forecast 20\d\d|dividend|outperforms|underperforms|shares (rise|fall|jump|drop)/i,
  },
];
