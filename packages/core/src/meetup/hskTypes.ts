// HSK 4급 샘플 데이터 모양(EXPANSION_PLAN_V3 5.3, D-066). content/public/hsk/hsk4_sample.json 이 이 모양이다.
// 자체 제작 예문만 담는다. 읽는 쪽(카피랑 로더)이 값을 검증하고, 모양이 틀린 항목은 건너뛴다.

export interface HskSentence {
  zh: string;
  pinyin: string;
  ko: string;
}

export interface HskCollocation extends HskSentence {
  /** 동목 / 형명 / 관용 등 */
  type: string;
}

/** 비슷한 말 한 쌍의 차이 */
export interface HskConfusable {
  word: string;
  pinyin: string;
  diff: string;
  examples: HskSentence[];
}

export interface HskMistake {
  wrong: string;
  right: string;
  why: string;
}

export interface HskCloze {
  /** 빈칸 자리는 ＿＿ 또는 ___ 로 표시 */
  zh_with_blank: string;
  answer: string;
  choices: string[];
  ko: string;
}

export interface HskComplete {
  ko: string;
  answer_zh: string;
  answer_pinyin: string;
  chunks: string[];
}

export interface HskWord {
  id: string;
  hanzi: string;
  pinyin: string;
  pos: string;
  ko: string;
  level: { hsk2: number; hsk3?: number };
  situation: string;
  examples: HskSentence[];
  collocations: HskCollocation[];
  confusables: HskConfusable[];
  mistakes: HskMistake[];
  quiz: { cloze: HskCloze[]; complete: HskComplete[] };
  rights?: { class?: string; review?: string };
}

export interface HskDialogRole {
  /** 대사의 role 값과 같은 글자(A, B 등) */
  id: string;
  name: string;
  /** 역할 설명(예: 신입 직원) */
  desc?: string;
}

export interface HskDialogLine extends HskSentence {
  role: string;
  /** 이 줄에 쓰인 단어 ID */
  wordIds: string[];
}

export interface HskDialog {
  id: string;
  title: string;
  situation: string;
  tag: string;
  roles: HskDialogRole[];
  lines: HskDialogLine[];
}

/** 검증을 통과한 HSK 데이터. warnings = 건너뛴 항목 설명 */
export interface HskData {
  words: HskWord[];
  dialogs: HskDialog[];
  warnings: string[];
}
