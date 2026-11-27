// 쪽집게 표시(D-052, D-053 4): 끊어 읽기(/) + 패턴 형광펜 위치 계산. 순수 함수.
// 참고 구현: scripts/lab/make-study-pdf.mjs renderLine (문장부호를 건너뛰며 덩어리 경계를 센다)
// '/' 는 문법 덩어리가 아니라 읽기용 묶음(readGroups) 경계에만 그린다. PDF 생성기도 이 파일을 import 한다..
import type { GrammarKey, LineAnalysis } from './types';

export type PickPart = { kind: 'text'; text: string } | { kind: 'cut' };
export type PickNode = PickPart | { kind: 'hl'; no: number; name: string; parts: PickPart[] };

const isPunct = (ch: string): boolean => /[\p{P}\p{Z}\s…—～~]/u.test(ch);
export const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';
export const circledNo = (i: number): string => CIRCLED[i] ?? String(i + 1);

/** 덩어리 사이 경계 위치 집합("이 글자 앞에서 끊는다"). 덩어리 뒤따르는 문장부호는 앞 덩어리에 붙인다. */
export function cutPositions(zh: string, chunks: readonly { text: string }[]): Set<number> {
  const cuts = new Set<number>();
  let pos = 0;
  chunks.forEach((c, i) => {
    for (const ch of c.text) {
      while (pos < zh.length && isPunct(zh[pos]!) && zh[pos] !== ch) pos++;
      if (zh[pos] === ch) pos++;
    }
    while (pos < zh.length && isPunct(zh[pos]!)) pos++;
    if (i < chunks.length - 1 && pos < zh.length) cuts.add(pos);
  });
  return cuts;
}

// ---------- 읽기용 묶음(의미 단위) ----------
// 문법 덩어리(analysis.chunks)는 그대로 두고, '/' 와 직독직해는 읽기 편한 묶음 경계에만 그린다.
type Chunk = { text: string; label: GrammarKey; ko: string };

/** 문장 안에서 항상 끊는 문장부호 */
const HARD_PUNCT = new Set('，,。？！；：、…?!;:— \u3000'.split(''));
/** 문장부호 뒤에 붙는 닫는 표시(따옴표·괄호) */
const CLOSERS = new Set('”’）)」』》】'.split(''));
/** 서술부를 여는 덩어리 */
const PRED_START = new Set(['adverbial', 'modal', 'prep_phrase', 'predicate']);
/** 주어부 길이를 셀 때 빼는 덩어리(접속어·호칭은 짧아도 주어를 붙여 읽는다) */
const LEAD_ONLY = new Set(['connective', 'address']);
/** 새 절의 앞머리 수식(주어 앞에 붙는다) */
const CLAUSE_LEAD = new Set(['attributive', 'time', 'place', 'connective', 'address']);
const SUBJ_PART_MIN = 3;
const GROUP_MAX = 9;
const LONG_OBJECT = 4;

const hanLen = (s: string): number => [...s].filter((c) => !isPunct(c)).length;

/** 문장부호 뒤(닫는 표시까지) 위치. 문장 끝이면 끊지 않는다 */
export function hardCutPositions(zh: string): Set<number> {
  const cuts = new Set<number>();
  for (let k = 0; k < zh.length; k++) {
    if (!HARD_PUNCT.has(zh[k]!)) continue;
    let e = k + 1;
    while (e < zh.length && (HARD_PUNCT.has(zh[e]!) || CLOSERS.has(zh[e]!))) e++;
    if (e < zh.length) cuts.add(e);
    k = e - 1;
  }
  return cuts;
}

/** 덩어리마다 [글자 시작, 글자 끝(문장부호 전), 다음 덩어리 시작 전까지(문장부호 포함)] 위치 */
function chunkSpans(zh: string, chunks: readonly Chunk[]): { s: number; e: number; end: number }[] {
  const out: { s: number; e: number; end: number }[] = [];
  let pos = 0;
  for (const c of chunks) {
    let s = -1;
    for (const ch of c.text) {
      while (pos < zh.length && isPunct(zh[pos]!) && zh[pos] !== ch) pos++;
      if (zh[pos] === ch) {
        if (s < 0) s = pos;
        pos++;
      }
    }
    const e = pos;
    while (pos < zh.length && isPunct(zh[pos]!)) pos++;
    out.push({ s: s < 0 ? e : s, e, end: pos });
  }
  return out;
}

/** 한 절(문장부호로 나뉜 구간)의 덩어리 번호들을 읽기 묶음으로 나눈다 */
function groupClause(idx: number[], chunks: readonly Chunk[]): number[][] {
  const lab = (i: number) => chunks[i]!.label;
  const len = (i: number) => hanLen(chunks[i]!.text);
  const groups: number[][] = [];
  let cur: number[] = [];
  let inPred = false;
  const flush = () => {
    if (cur.length) groups.push(cur);
    cur = [];
  };
  for (const i of idx) {
    if (cur.length > 0) {
      const leftLen = cur.filter((j) => !LEAD_ONLY.has(lab(j))).reduce((a, j) => a + len(j), 0);
      if (inPred && (lab(i) === 'subject' || lab(i) === 'connective') && leftLen >= SUBJ_PART_MIN) {
        // (c) 서술부가 시작된 뒤 새 주어·접속어: 새 절(앞 묶음이 3자 미만이면 붙인다). 주어 바로 앞 수식(관형어·시간 등)은 같이 넘긴다
        let back = cur.length;
        while (back > 1 && CLAUSE_LEAD.has(lab(cur[back - 1]!))) back--;
        const tail = cur.slice(back);
        cur = cur.slice(0, back);
        flush();
        cur = tail;
        inPred = false;
      } else if (!inPred && PRED_START.has(lab(i))) {
        // (b) 주어부와 서술부 사이. 주어부가 짧으면(3자 미만) 붙인다
        const subjLen = cur.filter((j) => !LEAD_ONLY.has(lab(j))).reduce((a, j) => a + len(j), 0);
        if (subjLen >= SUBJ_PART_MIN) flush();
        inPred = true;
      }
    }
    if (PRED_START.has(lab(i))) inPred = true;
    cur.push(i);
  }
  flush();
  // (e) 한 묶음이 9자를 넘으면 전치사구·부사어·긴 목적어 앞에서 한 번 더 끊는다(가장 균형 잡히는 자리)
  return groups.flatMap((g) => {
    const total = g.reduce((a, j) => a + len(j), 0);
    if (total <= GROUP_MAX) return [g];
    let best = -1;
    let bestGap = Infinity;
    let left = len(g[0]!);
    for (let k = 1; k < g.length; k++) {
      const j = g[k]!;
      const ok =
        lab(j) === 'prep_phrase' ||
        lab(j) === 'adverbial' ||
        (lab(j) === 'object' && len(j) >= LONG_OBJECT);
      const gap = Math.abs(total - left - left);
      if (ok && gap < bestGap) {
        best = k;
        bestGap = gap;
      }
      left += len(j);
    }
    return best < 0 ? [g] : [g.slice(0, best), g.slice(best)];
  });
}

export interface ReadGroups {
  /** 묶음마다 덩어리 번호들(글자 순서) */
  groups: number[][];
  /** "이 글자 앞에서 끊는다" 위치 */
  cuts: Set<number>;
}

/**
 * 읽기용 묶음. 규칙:
 *  (a) 문장 안 문장부호(，。？！；：、…)에서는 항상 끊는다.
 *  (b) 주어부(앞쪽 시간·장소·호칭·접속어·관형어 포함)와 서술부(부사어·조동사·전치사구·서술어로 시작) 사이에서 끊는다.
 *      주어부가 3자 미만(접속어·호칭 제외)이면 붙인다.
 *  (c) 서술부가 시작된 뒤 새 주어·접속어가 오면 새 절로 보고 끊는다(앞 묶음이 3자 미만이면 붙인다).
 *  (d) 목적어·보어·어기조사·의문·이어지는 서술어는 앞 묶음에 붙인다.
 *  (e) 한 묶음이 9자를 넘으면 전치사구·부사어·긴 목적어(4자 이상) 앞에서 한 번 더 끊는다.
 *  (f) 한 글자짜리 묶음은 이웃에 붙인다(문장부호 경계는 넘지 않는다).
 */
export function readGroups(zh: string, chunks: readonly Chunk[]): ReadGroups {
  const hard = hardCutPositions(zh);
  const cuts = new Set(hard);
  if (chunks.length === 0) return { groups: [], cuts };
  const spans = chunkSpans(zh, chunks);
  // 절 나누기: 덩어리 사이에 강한 문장부호가 있거나, 덩어리 안에 있으면 그 덩어리 뒤부터 새 절
  const clauses: number[][] = [[]];
  chunks.forEach((_, i) => {
    if (i > 0) {
      const prev = spans[i - 1]!;
      const isHard = [...hard].some((p) => p > prev.e && p <= prev.end);
      if (isHard) clauses.push([]);
    }
    clauses[clauses.length - 1]!.push(i);
  });
  let groups = clauses.flatMap((c) => groupClause(c, chunks));
  // (f) 한 글자 묶음 합치기(같은 절 안에서만)
  const clauseOf = new Map<number, number>();
  clauses.forEach((c, ci) => c.forEach((i) => clauseOf.set(i, ci)));
  const size = (g: number[]) => g.reduce((a, j) => a + hanLen(chunks[j]!.text), 0);
  const merged: number[][] = [];
  for (const g of groups) {
    const prev = merged[merged.length - 1];
    if (prev && size(g) <= 1 && clauseOf.get(prev[0]!) === clauseOf.get(g[0]!)) prev.push(...g);
    else if (prev && size(prev) <= 1 && clauseOf.get(prev[0]!) === clauseOf.get(g[0]!))
      merged[merged.length - 1] = [...prev, ...g];
    else merged.push([...g]);
  }
  groups = merged;
  groups.forEach((_, gi) => {
    if (gi === 0) return;
    const before = spans[groups[gi - 1]![groups[gi - 1]!.length - 1]!]!;
    const hasHard = [...hard].some((p) => p > before.e && p <= before.end);
    if (!hasHard && before.end < zh.length && before.end > 0) cuts.add(before.end);
  });
  return { groups, cuts };
}

/** 겹치지 않는 패턴 구간(먼저 나온 것 우선, 번호는 patterns 순서 그대로) */
export function patternSpans(
  zh: string,
  patterns: readonly { name: string; span: string }[],
): { s: number; e: number; i: number; name: string }[] {
  const spans: { s: number; e: number; i: number; name: string }[] = [];
  patterns.forEach((p, i) => {
    if (!p.span) return;
    const s = zh.indexOf(p.span);
    if (s < 0) return;
    const e = s + p.span.length;
    if (spans.some((x) => s < x.e && e > x.s)) return;
    spans.push({ s, e, i, name: p.name });
  });
  return spans.sort((a, b) => a.s - b.s);
}

/** 문장 하나를 [글자 | / | 형광펜(번호·이름)] 순서로 나눈다. 분석이 없으면 글자 하나. */
const isAsciiWord = (ch: string | undefined): boolean => !!ch && /[A-Za-z0-9]/.test(ch);

/**
 * 자막식 띄어쓰기(빈칸 = 쉼)를 중국어 문장부호로 바꿔 보여 준다. 원문 글자 위치는 그대로 둔다.
 * 끊어 읽기 '/' 옆이거나, 앞이 문장부호거나, 문장 처음·끝이면 지우고, 영문·숫자 사이면 그대로 둔다.
 */
export function shownChar(zh: string, k: number, cuts: ReadonlySet<number>): string {
  const ch = zh[k]!;
  if (ch !== ' ') return ch;
  const prev = zh[k - 1];
  const next = zh[k + 1];
  if (prev === undefined || next === undefined || next === ' ') return '';
  if (cuts.has(k) || cuts.has(k + 1) || isPunct(prev)) return '';
  if (isAsciiWord(prev) && isAsciiWord(next)) return ' ';
  return '，';
}

/** 화면에 보일 원문(분석 없는 줄) */
export function shownZh(zh: string): string {
  const none = new Set<number>();
  return Array.from({ length: zh.length }, (_, k) => shownChar(zh, k, none)).join('');
}

export function buildPick(zh: string, analysis: LineAnalysis | undefined): PickNode[] {
  if (!analysis) return [{ kind: 'text', text: shownZh(zh) }];
  const cuts = readGroups(zh, analysis.chunks).cuts;
  const spans = patternSpans(zh, analysis.patterns);
  const out: PickNode[] = [];
  const push = (list: PickPart[], ch: string) => {
    if (!ch) return;
    const last = list[list.length - 1];
    if (last && last.kind === 'text') last.text += ch;
    else list.push({ kind: 'text', text: ch });
  };
  let k = 0;
  while (k < zh.length) {
    if (k > 0 && cuts.has(k)) out.push({ kind: 'cut' });
    const sp = spans.find((x) => x.s === k);
    if (sp) {
      const parts: PickPart[] = [];
      for (let j = sp.s; j < sp.e; j++) {
        if (j > sp.s && cuts.has(j)) parts.push({ kind: 'cut' });
        push(parts, shownChar(zh, j, cuts));
      }
      out.push({ kind: 'hl', no: sp.i, name: sp.name, parts });
      k = sp.e;
      continue;
    }
    push(out as PickPart[], shownChar(zh, k, cuts));
    k++;
  }
  return out;
}

/** 직독직해: 묶음 안 덩어리 뜻을 공백으로, 묶음 사이를 ' / '로 이은 글. 분석이 없으면 빈 글 */
export function glossOf(analysis: LineAnalysis | undefined, zh: string): string {
  if (!analysis || analysis.chunks.length === 0) return '';
  const { groups } = readGroups(zh, analysis.chunks);
  return groups.map((g) => g.map((i) => analysis.chunks[i]!.ko).join(' ')).join(' / ');
}
