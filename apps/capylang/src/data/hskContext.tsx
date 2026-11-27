import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { HskData } from '@capylang/core';

export type HskLoader = () => Promise<HskData | null>;

type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: HskData };

const Ctx = createContext<State>({ status: 'loading' });

/** HSK 데이터를 한 번 불러와 나눠 준다. 파일이 없거나 단어가 하나도 없으면 missing(준비 중) */
const toState = (data: HskData | null): State =>
  data && data.words.length > 0 ? { status: 'ready', data } : { status: 'missing' };

export function HskProvider({
  load,
  initial,
  children,
}: {
  load: HskLoader;
  /** 미리 그리기(서버)·하이드레이션에서 이미 불러온 결과(없음 = null). undefined 면 직접 불러온다 */
  initial?: HskData | null;
  children: ReactNode;
}) {
  const [state, setState] = useState<State>(
    initial === undefined ? { status: 'loading' } : toState(initial),
  );
  useEffect(() => {
    if (initial !== undefined) return;
    let alive = true;
    load()
      .then((data) => {
        if (!alive) return;
        setState(toState(data));
        if (data && data.warnings.length > 0) console.warn('[HSK] 건너뛴 항목:', data.warnings);
      })
      .catch(
        (e: unknown) =>
          alive &&
          setState({
            status: 'error',
            message: e instanceof Error ? e.message : 'HSK 자료를 불러오지 못했어요.',
          }),
      );
    return () => {
      alive = false;
    };
  }, [load, initial]);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useHsk = (): State => useContext(Ctx);
