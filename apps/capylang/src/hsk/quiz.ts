// 테스트 문제 자동 만들기: 단어 데이터에서 5종을 섞어 만든다. 무작위는 rng 로 받아 테스트에서 고정할 수 있다.
import type { HskWord } from '@capylang/core';
import { squash } from './validate';

export type QuizKind = 'zh2ko' | 'ko2zh' | 'listen' | 'cloze' | 'complete';
/** 복습(간격 반복) 카드 방향: 중→한 / 한→중 / 듣기 */
export type SrsKind = 'zh2ko' | 'ko2zh' | 'listen';

export const QUIZ_KINDS: readonly QuizKind[] = ['zh2ko', 'ko2zh', 'listen', 'cloze', 'complete'];
export const KIND_LABEL: Record<QuizKind, string> = {
  zh2ko: '뜻 맞히기',
  ko2zh: '한→중 고르기',
  listen: '듣고 고르기',
  cloze: '빈칸 채우기',
  complete: '문장 완성',
};

/** 문제가 복습 카드의 어느 방향에 해당하는지(빈칸·문장 완성은 한→중 쪽 = 말하기 방향) */
export const SRS_KIND_OF: Record<QuizKind, SrsKind> = {
  zh2ko: 'zh2ko',
  ko2zh: 'ko2zh',
  listen: 'listen',
  cloze: 'ko2zh',
  complete: 'ko2zh',
};

export interface ChoiceQuestion {
  kind: 'zh2ko' | 'ko2zh' | 'listen' | 'cloze';
  wordId: string;
  /** 문제 글(듣고 고르기는 안내 글) */
  prompt: string;
  /** 병음 등 보조 줄(정답을 알려 주지 않는 것만) */
  sub?: string;
  /** 있으면 들려 줄 중국어 글 */
  audio?: string;
  choices: string[];
  answer: string;
  /** 틀렸을 때 보여 줄 풀이 */
  hint?: string;
}

export interface ArrangeQuestion {
  kind: 'complete';
  wordId: string;
  prompt: string;
  tiles: string[];
  answer: string;
  pinyin: string;
}

export type Question = ChoiceQuestion | ArrangeQuestion;

export type Rng = () => number;

export function shuffle<T>(list: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function supports(w: HskWord, k: QuizKind): boolean {
  if (k === 'cloze') return w.quiz.cloze.length > 0;
  if (k === 'complete') return w.quiz.complete.length > 0;
  return true;
}

/** 오답 보기 고르기: 같은 품사를 먼저, 뜻·글자가 같은 것은 뺀다 */
function distractors(
  w: HskWord,
  all: readonly HskWord[],
  field: 'ko' | 'hanzi',
  n: number,
  rng: Rng,
): string[] {
  const others = all.filter((o) => o.id !== w.id && o[field] !== w[field]);
  const samePos = shuffle(
    others.filter((o) => o.pos === w.pos),
    rng,
  );
  const rest = shuffle(
    others.filter((o) => o.pos !== w.pos),
    rng,
  );
  const out: string[] = [];
  for (const o of [...samePos, ...rest]) {
    if (!out.includes(o[field])) out.push(o[field]);
    if (out.length >= n) break;
  }
  return out;
}

export function buildQuestion(
  w: HskWord,
  kind: QuizKind,
  all: readonly HskWord[],
  rng: Rng = Math.random,
): Question {
  if (kind === 'zh2ko') {
    return {
      kind,
      wordId: w.id,
      prompt: w.hanzi,
      sub: w.pinyin,
      audio: w.hanzi,
      choices: shuffle([w.ko, ...distractors(w, all, 'ko', 3, rng)], rng),
      answer: w.ko,
    };
  }
  if (kind === 'ko2zh') {
    return {
      kind,
      wordId: w.id,
      prompt: w.ko,
      choices: shuffle([w.hanzi, ...distractors(w, all, 'hanzi', 3, rng)], rng),
      answer: w.hanzi,
      hint: `${w.hanzi} ${w.pinyin}`,
    };
  }
  if (kind === 'listen') {
    return {
      kind,
      wordId: w.id,
      prompt: '소리를 듣고 알맞은 단어를 골라요',
      audio: w.hanzi,
      choices: shuffle([w.hanzi, ...distractors(w, all, 'hanzi', 3, rng)], rng),
      answer: w.hanzi,
      hint: `${w.hanzi} ${w.pinyin} · ${w.ko}`,
    };
  }
  if (kind === 'cloze') {
    const c = w.quiz.cloze[Math.floor(rng() * w.quiz.cloze.length)]!;
    return {
      kind,
      wordId: w.id,
      prompt: c.zh_with_blank,
      sub: c.ko,
      choices: shuffle(c.choices, rng),
      answer: c.answer,
      hint: `${w.hanzi} ${w.pinyin} · ${w.ko}`,
    };
  }
  const c = w.quiz.complete[Math.floor(rng() * w.quiz.complete.length)]!;
  let tiles = shuffle(c.chunks, rng);
  // 처음부터 정답 순서면 한 번 더 섞는다(칸이 2개 이상이고 모두 같은 글이 아닐 때만 의미 있음)
  for (
    let t = 0;
    t < 5 &&
    squash(tiles.join('')) === squash(c.answer_zh) &&
    tiles.join('|') === c.chunks.join('|');
    t++
  )
    tiles = shuffle(c.chunks, rng);
  return {
    kind: 'complete',
    wordId: w.id,
    prompt: c.ko,
    tiles,
    answer: c.answer_zh,
    pinyin: c.answer_pinyin,
  };
}

export interface QuizOptions {
  size?: number;
  rng?: Rng;
  /** 있으면 이 단어들로만 문제를 만든다(오답만 다시). 보기용 오답은 전체 단어에서 고른다 */
  onlyWordIds?: readonly string[];
}

/** 한 세트: 서로 다른 단어 size 개, 종류는 골고루(안 되는 종류는 다음 종류로 넘김) */
export function generateQuiz(words: readonly HskWord[], opts: QuizOptions = {}): Question[] {
  const rng = opts.rng ?? Math.random;
  const size = opts.size ?? 10;
  const only = opts.onlyWordIds ? new Set(opts.onlyWordIds) : null;
  const pool = words.filter((w) => !only || only.has(w.id));
  const picked = shuffle(pool, rng).slice(0, size);
  // 종류 순서표: 5종을 돌려가며 쓰고, 한 바퀴마다 다시 섞는다
  let order: QuizKind[] = [];
  const nextKinds = () => {
    if (order.length === 0) order = shuffle(QUIZ_KINDS, rng);
    return order.shift()!;
  };
  const qs = picked.map((w) => {
    let kind = nextKinds();
    for (let t = 0; t < QUIZ_KINDS.length && !supports(w, kind); t++) kind = nextKinds();
    return buildQuestion(w, kind, words, rng);
  });
  return shuffle(qs, rng);
}

/** 정답 판정. 문장 완성은 고른 조각을 이은 글(문장부호·공백 제외)이 정답과 같으면 맞음 */
export function isCorrect(q: Question, given: string | readonly string[]): boolean {
  if (q.kind === 'complete') {
    const arranged = typeof given === 'string' ? given : given.join('');
    return squash(arranged) === squash(q.answer);
  }
  return given === q.answer;
}
