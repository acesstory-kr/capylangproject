import type { YTNamespace } from '@capylang/core';

/** 개발용: 테스트가 가짜 YouTube 플레이어를 넣는 자리(배포 빌드에서는 항상 비어 있다) */
declare global {
  interface Window {
    __clFakeYT?: YTNamespace;
  }
}

export const devLoadApi = (): (() => Promise<YTNamespace>) | undefined => {
  // 미리 그리기(서버)에는 window 가 없다. 테스트 환경(NODE_ENV=test)의 빌드는 DEV 로 돌 수 있다
  if (!import.meta.env.DEV || typeof window === 'undefined') return undefined;
  const fake = window.__clFakeYT;
  return fake ? () => Promise.resolve(fake) : undefined;
};
