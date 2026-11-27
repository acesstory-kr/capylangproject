import { useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router';

const noopSubscribe = (): (() => void) => () => {};

/**
 * 브라우저가 미리 그린 HTML 을 이어받는 중(또는 서버에서 그리는 중)이면 false.
 * 이 기기 저장소(localStorage)에 따라 달라지는 값은 false 인 동안 기본값으로 그려야 화면이 어긋나지 않는다.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

const NO_PARAMS = new URLSearchParams();

/**
 * useSearchParams 와 같지만, 미리 그린 화면을 이어받는 동안은 빈 값을 돌려준다.
 * 미리 그린 HTML 은 주소의 ?tab= ?step= 없이 그려졌으므로, 이어받은 직후에 반영해야 화면이 어긋나지 않는다.
 */
export function useQueryParams(): [URLSearchParams, ReturnType<typeof useSearchParams>[1]] {
  const [sp, setSp] = useSearchParams();
  const hydrated = useHydrated();
  return [hydrated ? sp : NO_PARAMS, setSp];
}
