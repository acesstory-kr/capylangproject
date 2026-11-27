// HSK 5급 단어장 공개 자료 형식(D-075): content/public/hsk5/words.json. 내보내기 = scripts/public/export-hsk5.ts
// 단어·병음·자체 뜻·자체 예문만(교재 쪽수·형광펜·교재 순서 없음). 주제별 묶음.

/** 공개판 묶음 순서 = 이 목록 순서. id 는 주소(/hsk5/<id>)에 쓴다 */
export const HSK5_TOPICS = [
  ['feelings', '감정·성격'],
  ['daily', '일상·집안일'],
  ['work', '일·직장'],
  ['school', '학교·공부'],
  ['money', '쇼핑·돈'],
  ['food', '음식'],
  ['health', '건강·몸'],
  ['travel', '여행·교통'],
  ['nature', '자연·날씨·환경'],
  ['society', '사회·문화'],
  ['people', '관계·소통'],
  ['leisure', '여가·취미'],
  ['adverbs', '시간·빈도·정도'],
  ['grammar', '문법 표현'],
  ['etc', '기타'],
] as const;

export type Hsk5TopicId = (typeof HSK5_TOPICS)[number][0];

export const hsk5TopicName = (id: string): string | undefined =>
  HSK5_TOPICS.find(([t]) => t === id)?.[1];

export interface Hsk5Word {
  id: string;
  zh: string;
  py: string;
  pos: string;
  ko: string;
  ex: { zh: string; py: string; ko: string };
  /** 단어·예문 음성 sha1(빈 글 = 음성 없음) */
  a: string;
  ea: string;
}
export interface Hsk5Topic {
  id: string;
  name: string;
  words: Hsk5Word[];
}
export interface Hsk5Data {
  version: 1;
  note: string;
  topics: Hsk5Topic[];
}

/**
 * 표제어에서 소리 내어 읽을 부분: 괄호 메모 '(=不一定·未必)'·'(시간 범위…)'를 떼고,
 * 교재식 묶음 '说不定 / 没准儿 / 说不准'은 첫 형태만 쓴다. 한글이 남으면(문법 메모 항목) 빈 글 = 음성 없음.
 * scripts/tts/gen_texts.py 의 speakable 과 같은 규칙.
 */
export function speakableZh(zh: string): string {
  const t = zh
    .replace(/\s*[(（][^)）]*[)）]/g, '')
    .split(/\s*[/／]\s*/)[0]!
    .trim();
  return /\p{Script=Hangul}/u.test(t) ? '' : t;
}

/** 병음도 첫 형태만('shuōbudìng / méizhǔnr' -> 'shuōbudìng') */
export const firstPinyin = (py: string): string => py.split(/\s*\/\s*/)[0]!.trim();

/** 공개 단어장에 싣는 표제어인가: 읽을 부분이 있고, 시험 질문 유형(……是什么语气?)·문법 공식(不 vs 没, ~家)이 아님 */
export const isPublicHeadword = (zh: string): boolean => {
  const t = speakableZh(zh);
  // 일곱 글자가 넘는 속담·긴 구절은 교재 문장과 겹치기 쉬워 공개판에서 뺀다(연구실에는 남음)
  const han = [...t].filter((c) => /\p{Script=Han}/u.test(c)).length;
  return !!t && han <= 7 && !/[?？]$/.test(t) && !/\bvs\b|[+~＋～]/.test(t);
};
