import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { MeetupEpisode } from '@capylang/core';

export type MeetupLoader = () => Promise<MeetupEpisode[]>;

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; episodes: MeetupEpisode[] };

const Ctx = createContext<State>({ status: 'loading' });

/** 회차 데이터를 한 번 불러와 아래 화면에 나눠 준다(테스트는 load 에 고정 데이터를 넘긴다) */
export function MeetupProvider({
  load,
  initial,
  children,
}: {
  load: MeetupLoader;
  /** 미리 그리기(서버)·하이드레이션에서 이미 불러온 데이터. 있으면 다시 불러오지 않는다 */
  initial?: MeetupEpisode[];
  children: ReactNode;
}) {
  const [state, setState] = useState<State>(
    initial ? { status: 'ready', episodes: initial } : { status: 'loading' },
  );
  useEffect(() => {
    if (initial) return;
    let alive = true;
    load()
      .then((episodes) => alive && setState({ status: 'ready', episodes }))
      .catch(
        (e: unknown) =>
          alive &&
          setState({
            status: 'error',
            message: e instanceof Error ? e.message : '회차 자료를 불러오지 못했어요.',
          }),
      );
    return () => {
      alive = false;
    };
  }, [load, initial]);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useMeetup = (): State => useContext(Ctx);
