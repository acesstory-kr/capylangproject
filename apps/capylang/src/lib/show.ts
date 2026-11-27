import { useCallback, useMemo, useState } from 'react';
import type { ShowFlags } from '@capylang/core';
import { useHydrated } from './hydrated';

const KEY = 'cl-capy-show-v1';
const DEFAULT: ShowFlags = { hanzi: true, pinyin: true, ko: true };

function read(): ShowFlags {
  try {
    const j: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (j && typeof j === 'object') {
      const o = j as Record<string, unknown>;
      return {
        hanzi: o.hanzi !== false,
        pinyin: o.pinyin !== false,
        ko: o.ko !== false,
      };
    }
  } catch {
    /* 저장소를 못 읽으면 기본값 */
  }
  return DEFAULT;
}

/** 한자·병음·뜻 표시 켜고 끄기(이 기기에만 저장). 미리 그린 화면을 이어받는 동안은 기본값(모두 켜짐) */
export function useShow(): [ShowFlags, (k: keyof ShowFlags) => void] {
  const hydrated = useHydrated();
  const [chosen, setChosen] = useState<ShowFlags | null>(null);
  const stored = useMemo(() => (hydrated ? read() : DEFAULT), [hydrated]);
  const toggle = useCallback((k: keyof ShowFlags) => {
    setChosen((cur) => {
      const base = cur ?? read();
      const next = { ...base, [k]: !base[k] };
      // 한자를 모두 끄면 학습할 수 없으므로 최소 하나는 켜 둔다
      if (!next.hanzi && !next.pinyin && !next.ko) return base;
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* 저장 실패는 무시 */
      }
      return next;
    });
  }, []);
  return [chosen ?? stored, toggle];
}
