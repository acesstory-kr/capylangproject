// HSK 5급 단어장 자료(D-075): content/public/hsk5/words.json. 크기가 커서 첫 화면 번들에 넣지 않고 단어장 화면에서만 불러온다.
// 음성은 내보내기가 넣어 둔 sha1 로 /audio/<sha1>.m.mp3 를 찾는다(vite.config 의 hsk5Audio 가 빌드에 복사).
import { useEffect, useState } from 'react';
import { addSentenceAudio, type Hsk5Data } from '@capylang/core';

const files = import.meta.glob<Hsk5Data>('@public/hsk5/words.json', { import: 'default' });

export type Hsk5State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: Hsk5Data };

let pending: Promise<Hsk5Data | null> | null = null;

export function loadHsk5(): Promise<Hsk5Data | null> {
  pending ??= (async () => {
    const load = Object.values(files)[0];
    if (!load) return null;
    const data = await load();
    const entries = data.topics.flatMap((t) =>
      t.words.flatMap((w) => [
        ...(w.a ? [{ text: w.zh, sha: w.a, voices: ['m'] as const }] : []),
        ...(w.ea ? [{ text: w.ex.zh, sha: w.ea, voices: ['m'] as const }] : []),
      ]),
    );
    addSentenceAudio(entries, (sha, v) => `/audio/${sha}.${v}.mp3`);
    return data;
  })();
  return pending;
}

/** 미리 그리기에서는 '불러오는 중'으로 그리고, 브라우저에서 불러온다(하이드레이션 결과가 같게) */
export function useHsk5(): Hsk5State {
  const [state, setState] = useState<Hsk5State>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    loadHsk5()
      .then((d) => alive && setState(d ? { status: 'ready', data: d } : { status: 'missing' }))
      .catch(
        (e: unknown) =>
          alive &&
          setState({
            status: 'error',
            message: e instanceof Error ? e.message : '단어장을 불러오지 못했어요.',
          }),
      );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
