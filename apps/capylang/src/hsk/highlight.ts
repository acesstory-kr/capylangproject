// 실전 대화: 줄마다 쓰인 단어를 강조하기 위해 글을 조각낸다.
export interface Seg {
  text: string;
  hit: boolean;
}

/** zh 안에서 words(한자)가 처음 나오는 자리를 겹치지 않게 표시한다. 못 찾은 단어는 건너뛴다 */
export function highlightSegments(zh: string, words: readonly string[]): Seg[] {
  const spans: [number, number][] = [];
  for (const w of words) {
    if (!w) continue;
    const i = zh.indexOf(w);
    if (i < 0) continue;
    const j = i + w.length;
    if (spans.some(([a, b]) => i < b && j > a)) continue;
    spans.push([i, j]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const out: Seg[] = [];
  let pos = 0;
  for (const [a, b] of spans) {
    if (a > pos) out.push({ text: zh.slice(pos, a), hit: false });
    out.push({ text: zh.slice(a, b), hit: true });
    pos = b;
  }
  if (pos < zh.length) out.push({ text: zh.slice(pos), hit: false });
  return out.length ? out : [{ text: zh, hit: false }];
}
