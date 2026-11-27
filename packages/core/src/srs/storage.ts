export const SRS_STORAGE_KEY = 'cl-srs-v1';

export interface SrsStorage {
  read(): string | null;
  /** 저장 성공 여부. 용량 초과·사생활 보호 모드 등은 false */
  write(value: string): boolean;
  /** 손상된 원본을 지우지 않고 따로 보관 */
  backup(value: string): void;
}

function localStorageOrNull(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function createLocalStorageAdapter(
  key: string = SRS_STORAGE_KEY,
  storage: Storage | null = localStorageOrNull(),
): SrsStorage {
  return {
    read() {
      try {
        return storage?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    write(value) {
      try {
        if (!storage) return false;
        storage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
    backup(value) {
      try {
        storage?.setItem(`${key}-corrupt-${Date.now()}`, value);
      } catch {
        /* 보관 실패는 무시 */
      }
    },
  };
}

/** 저장소가 없을 때/테스트용 */
export function createMemoryAdapter(
  initial: string | null = null,
): SrsStorage & { value: string | null; backups: string[] } {
  const a = {
    value: initial,
    backups: [] as string[],
    read: () => a.value,
    write(v: string) {
      a.value = v;
      return true;
    },
    backup(v: string) {
      a.backups.push(v);
    },
  };
  return a;
}
