// 문장 분석 공용 타입. 연구실과 카피랑이 함께 쓴다.
export type GrammarKey =
  | 'subject'
  | 'predicate'
  | 'object'
  | 'time'
  | 'place'
  | 'adverbial'
  | 'modal'
  | 'prep_phrase'
  | 'attributive'
  | 'complement_state'
  | 'complement_other'
  | 'question'
  | 'particle'
  | 'connective'
  | 'address';

export interface LineAnalysis {
  chunks: { text: string; label: GrammarKey; ko: string }[];
  patterns: { name: string; span: string; meaning: string; explain: string }[];
}

/** 한자·병음·뜻 표시 설정 */
export interface ShowFlags {
  hanzi: boolean;
  pinyin: boolean;
  ko: boolean;
}

/**
 * 한자·병음·뜻이 섞여 있는 글을 보여도 되는지 판정하는 유일한 곳.
 * 셋 중 하나라도 숨겼으면 섞인 글은 통째로 숨긴다.
 */
export const showsMixedText = (show: ShowFlags): boolean => show.hanzi && show.pinyin && show.ko;
