// 비슷한 말 쌍 만들기
import type { HskConfusable, HskWord } from '@capylang/core';

export interface Pair {
  key: string;
  a: HskWord;
  b: HskConfusable;
  /** 반대쪽 단어(데이터에 있으면) */
  bWord?: HskWord;
}

/** 비슷한 말 쌍: 适合 -> 合适 와 合适 -> 适合 처럼 양쪽에 적혀 있어도 한 쌍으로 합친다 */
export function buildPairs(words: readonly HskWord[]): Pair[] {
  const out: Pair[] = [];
  const seen = new Set<string>();
  for (const a of words)
    for (const b of a.confusables) {
      const key = [a.hanzi, b.word].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, a, b, bWord: words.find((x) => x.hanzi === b.word) });
    }
  return out;
}
