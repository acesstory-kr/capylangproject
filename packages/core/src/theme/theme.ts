import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

export type ThemeMode = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'cl-theme';
const MODES: readonly ThemeMode[] = ['system', 'light', 'dark'];

export function isThemeMode(v: unknown): v is ThemeMode {
  return typeof v === 'string' && (MODES as readonly string[]).includes(v);
}

/** 저장된 테마. 저장소 접근 실패(사생활 보호 모드 등)나 잘못된 값이면 "system". */
export function readStoredTheme(
  storage: Pick<Storage, 'getItem'> | undefined = safeStorage(),
): ThemeMode {
  try {
    const v = storage?.getItem(THEME_STORAGE_KEY);
    return isThemeMode(v) ? v : 'system';
  } catch {
    return 'system';
  }
}

/** <html data-theme> 에 적용하고 저장한다. 렌더 전에 한 번 호출해 깜빡임을 줄인다. */
export function applyTheme(mode: ThemeMode, root: HTMLElement = document.documentElement): void {
  root.setAttribute('data-theme', mode);
  try {
    safeStorage()?.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    /* 저장 실패는 무시: 이번 세션에만 적용 */
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

const noopSubscribe = (): (() => void) => () => {};

/**
 * 테마 선택 상태. 서버(미리 그리기)와 첫 하이드레이션 렌더는 "system"으로 그리고,
 * 브라우저가 이어받은 직후 저장된 값을 읽는다(저장값이 있는 방문자도 화면이 어긋나지 않게).
 */
export function useTheme(): [ThemeMode, (m: ThemeMode) => void] {
  const [chosen, setChosen] = useState<ThemeMode | null>(null);
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const mode: ThemeMode = chosen ?? (hydrated ? readStoredTheme() : 'system');
  useEffect(() => {
    if (hydrated) document.documentElement.setAttribute('data-theme', mode);
  }, [mode, hydrated]);
  const set = useCallback((m: ThemeMode) => {
    setChosen(m);
    applyTheme(m);
  }, []);
  return [mode, set];
}
