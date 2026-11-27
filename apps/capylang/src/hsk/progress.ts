// HSK 진도(이 기기 브라우저에만 저장): 아는/모르는 표시, 틀린 단어 자동 수집, 마지막 테스트 결과.
// 간격 반복 일정은 core 의 srs 엔진이 따로 저장한다(srsBridge.ts).
import { useSyncExternalStore } from 'react';

export const HSK_PROGRESS_KEY = 'cl-capy-hsk-progress-v1';

export type Mark = 'known' | 'unknown';

export interface HskProgress {
  marks: Record<string, Mark>;
  /** 틀린 단어(맞히면 빠진다). 틀린 순서 */
  wrong: string[];
  lastTest: { score: number; total: number; at: string } | null;
}

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const EMPTY: HskProgress = { marks: {}, wrong: [], lastTest: null };

function parse(raw: string | null): HskProgress {
  if (!raw) return EMPTY;
  try {
    const j: unknown = JSON.parse(raw);
    if (typeof j !== 'object' || j === null) return EMPTY;
    const o = j as Record<string, unknown>;
    const marks: Record<string, Mark> = {};
    if (typeof o.marks === 'object' && o.marks !== null)
      for (const [k, v] of Object.entries(o.marks))
        if (v === 'known' || v === 'unknown') marks[k] = v;
    const wrong = Array.isArray(o.wrong)
      ? [...new Set(o.wrong.filter((x): x is string => typeof x === 'string'))]
      : [];
    const lt = o.lastTest as Record<string, unknown> | null | undefined;
    const lastTest =
      lt &&
      typeof lt.score === 'number' &&
      typeof lt.total === 'number' &&
      typeof lt.at === 'string'
        ? { score: lt.score, total: lt.total, at: lt.at }
        : null;
    return { marks, wrong, lastTest };
  } catch {
    return EMPTY;
  }
}

export interface ProgressStore {
  get(): HskProgress;
  subscribe(l: () => void): () => void;
  mark(wordId: string, m: Mark): void;
  clearMark(wordId: string): void;
  /** 문제 하나의 결과를 반영: 틀리면 오답 목록에 넣고, 맞히면 뺀다 */
  recordAnswer(wordId: string, correct: boolean): void;
  recordTest(score: number, total: number, now?: Date): void;
}

export function createProgressStore(kv: KV | null): ProgressStore {
  let cur = EMPTY;
  try {
    cur = parse(kv?.getItem(HSK_PROGRESS_KEY) ?? null);
  } catch {
    cur = EMPTY;
  }
  const ls = new Set<() => void>();
  const commit = (next: HskProgress) => {
    cur = next;
    try {
      kv?.setItem(HSK_PROGRESS_KEY, JSON.stringify(next));
    } catch {
      /* 저장이 막혀도 이번 화면에서는 계속 쓴다 */
    }
    ls.forEach((l) => l());
  };
  return {
    get: () => cur,
    subscribe(l) {
      ls.add(l);
      return () => ls.delete(l);
    },
    mark: (id, m) => commit({ ...cur, marks: { ...cur.marks, [id]: m } }),
    clearMark(id) {
      const marks = { ...cur.marks };
      delete marks[id];
      commit({ ...cur, marks });
    },
    recordAnswer(id, correct) {
      const has = cur.wrong.includes(id);
      if (!correct && !has) commit({ ...cur, wrong: [...cur.wrong, id] });
      else if (correct && has) commit({ ...cur, wrong: cur.wrong.filter((w) => w !== id) });
    },
    recordTest: (score, total, now = new Date()) =>
      commit({ ...cur, lastTest: { score, total, at: now.toISOString() } }),
  };
}

function browserKv(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

let shared: ProgressStore | null = null;
export const getProgressStore = (): ProgressStore => (shared ??= createProgressStore(browserKv()));

export function useProgress(store: ProgressStore = getProgressStore()): HskProgress {
  // 서버(미리 그리기)·하이드레이션 첫 렌더는 빈 진도로 그린다 -> 저장된 진도는 이어받은 직후 반영
  return useSyncExternalStore(store.subscribe, store.get, () => EMPTY);
}
