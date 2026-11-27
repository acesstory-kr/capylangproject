import { useSyncExternalStore } from 'react';
import type { SrsSnapshot, SrsStore } from './store';

/** 스토어 스냅샷 구독. 변경이 있을 때만 새 객체가 오므로 불필요한 리렌더가 없다. */
export function useSrsSnapshot(store: SrsStore): SrsSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
