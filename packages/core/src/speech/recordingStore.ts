import type { RecordingResult } from './recorder';

/** 내 목소리 녹음. 기기의 IndexedDB 에만 저장하고 외부로 보내지 않는다. */
export interface Recording {
  id: string;
  /** 어떤 문장/구간에 대한 녹음인지(콘텐츠 항목 ID) */
  itemId: string;
  createdAt: string;
  mimeType: string;
  durationMs: number;
  blob: Blob;
}

export class RecordingStoreError extends Error {
  constructor(
    public readonly kind: 'unavailable' | 'quota' | 'failed',
    message: string,
  ) {
    super(message);
    this.name = 'RecordingStoreError';
  }
}

export interface RecordingStore {
  put(r: Recording): Promise<void>;
  get(id: string): Promise<Recording | undefined>;
  /** 최신순 */
  listByItem(itemId: string): Promise<Recording[]>;
  list(): Promise<Recording[]>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

const newest = (a: Recording, b: Recording): number =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;

export function createMemoryRecordingStore(): RecordingStore {
  const m = new Map<string, Recording>();
  return {
    async put(r) {
      m.set(r.id, r);
    },
    async get(id) {
      return m.get(id);
    },
    async listByItem(itemId) {
      return [...m.values()].filter((r) => r.itemId === itemId).sort(newest);
    },
    async list() {
      return [...m.values()].sort(newest);
    },
    async delete(id) {
      m.delete(id);
    },
    async clear() {
      m.clear();
    },
  };
}

export const RECORDING_DB_NAME = 'capylang-recordings';
const STORE = 'recordings';

function wrapError(e: unknown): RecordingStoreError {
  const name = (e as { name?: string } | null)?.name;
  if (name === 'QuotaExceededError')
    return new RecordingStoreError(
      'quota',
      '저장 공간이 부족해서 녹음을 저장하지 못했어요. 오래된 녹음을 지워 주세요.',
    );
  return new RecordingStoreError('failed', '녹음을 저장소에서 읽거나 쓰지 못했어요.');
}

export function createIndexedDbRecordingStore(
  idb: IDBFactory | undefined = typeof indexedDB === 'undefined' ? undefined : indexedDB,
  dbName: string = RECORDING_DB_NAME,
): RecordingStore {
  let dbPromise: Promise<IDBDatabase> | null = null;

  function open(): Promise<IDBDatabase> {
    if (!idb)
      return Promise.reject(
        new RecordingStoreError('unavailable', '이 브라우저에서는 녹음을 저장할 수 없어요.'),
      );
    dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
      let openReq: IDBOpenDBRequest;
      try {
        openReq = idb.open(dbName, 1);
      } catch {
        reject(
          new RecordingStoreError(
            'unavailable',
            '이 브라우저에서는 녹음을 저장할 수 없어요. (사생활 보호 모드일 수 있어요)',
          ),
        );
        return;
      }
      openReq.onupgradeneeded = () => {
        const db = openReq.result;
        const s = db.createObjectStore(STORE, { keyPath: 'id' });
        s.createIndex('itemId', 'itemId', { unique: false });
      };
      openReq.onsuccess = () => resolve(openReq.result);
      openReq.onerror = () =>
        reject(new RecordingStoreError('unavailable', '녹음 저장소를 열지 못했어요.'));
    });
    dbPromise.catch(() => {
      dbPromise = null; // 다음 호출에서 다시 시도
    });
    return dbPromise;
  }

  async function withStore<T>(
    mode: IDBTransactionMode,
    fn: (s: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      let result: T;
      const tx = db.transaction(STORE, mode);
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(wrapError(tx.error));
      tx.onerror = () => reject(wrapError(tx.error));
      const r = fn(tx.objectStore(STORE));
      r.onsuccess = () => {
        result = r.result;
      };
      r.onerror = () => reject(wrapError(r.error)); // 요청 오류를 바로 알린다(트랜잭션 오류와 중복돼도 무해)
    });
  }

  return {
    async put(r) {
      await withStore('readwrite', (s) => s.put(r));
    },
    async get(id) {
      return (await withStore('readonly', (s) => s.get(id))) as Recording | undefined;
    },
    async listByItem(itemId) {
      const rows = (await withStore('readonly', (s) =>
        s.index('itemId').getAll(itemId),
      )) as Recording[];
      return rows.sort(newest);
    },
    async list() {
      return ((await withStore('readonly', (s) => s.getAll())) as Recording[]).sort(newest);
    },
    async delete(id) {
      await withStore('readwrite', (s) => s.delete(id));
    },
    async clear() {
      await withStore('readwrite', (s) => s.clear());
    },
  };
}

/** 녹음 결과를 저장소에 넣는다 */
export async function saveRecording(
  store: RecordingStore,
  result: RecordingResult,
  itemId: string,
  deps: { now?: () => Date; newId?: () => string } = {},
): Promise<Recording> {
  const rec: Recording = {
    id: (
      deps.newId ??
      (() =>
        globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`)
    )(),
    itemId,
    createdAt: (deps.now ?? (() => new Date()))().toISOString(),
    mimeType: result.mimeType,
    durationMs: result.durationMs,
    blob: result.blob,
  };
  await store.put(rec);
  return rec;
}
