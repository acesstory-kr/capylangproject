// HSK 4급 샘플 데이터 진입점: content/public/hsk/hsk4_sample.json. 파일이 없으면 null(= 준비 중).
import type { HskData } from '@capylang/core';
import { validateHsk } from '../hsk/validate';

const files = import.meta.glob<unknown>('@public/hsk/hsk4_sample.json', { import: 'default' });

declare global {
  interface Window {
    /** 개발 서버 전용 테스트 주입(e2e fixture). 배포 빌드에는 이 분기가 들어가지 않는다 */
    __CAPY_HSK_FIXTURE__?: unknown;
  }
}

export async function loadHsk(): Promise<HskData | null> {
  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    window.__CAPY_HSK_FIXTURE__ !== undefined
  )
    return validateHsk(window.__CAPY_HSK_FIXTURE__);
  const load = Object.values(files)[0];
  if (!load) return null;
  return validateHsk(await load());
}
