// HSK 단어 <-> core 간격 반복(srs) 연결. 카드 한 장 = 단어 하나 x 방향(중→한 / 한→중 / 듣기).
// 하루 경계(새벽 6시)·복습 간격은 core srs 엔진이 정한다. HSK 는 연구실 복습과 저장 키를 따로 쓴다.
import { srs } from '@capylang/core';
import type { SrsKind } from './quiz';
import { useHydrated } from '../lib/hydrated';

export const HSK_SRS_KEY = 'cl-capy-hsk-srs-v1';
export const HSK_SRS_SOURCE = 'hsk4-sample';
export const SRS_KINDS: readonly SrsKind[] = ['zh2ko', 'ko2zh', 'listen'];
/** 샘플은 단어가 적어서(20개 x 3방향) 하루 신규 한도를 넉넉히 둔다 */
const HSK_LIMITS = { newPerDay: 60, reviewCap: 100 } as const;

export const cardId = (wordId: string, kind: SrsKind): string => `${wordId}|${kind}`;
export function parseCardId(id: string): { wordId: string; kind: SrsKind } | null {
  const [wordId, kind] = id.split('|');
  return wordId && (SRS_KINDS as readonly string[]).includes(kind ?? '')
    ? { wordId, kind: kind as SrsKind }
    : null;
}

let shared: srs.SrsStore | null = null;
export function getHskSrs(): srs.SrsStore {
  if (!shared) {
    shared = srs.createSrsStore({ storage: srs.createLocalStorageAdapter(HSK_SRS_KEY) });
    ensureLimits(shared);
  }
  return shared;
}

export function ensureLimits(store: srs.SrsStore): void {
  const s = store.getSnapshot().settings;
  if (s.newPerDay !== HSK_LIMITS.newPerDay || s.reviewCap !== HSK_LIMITS.reviewCap)
    store.setLimits(HSK_LIMITS);
}

/** 단어를 처음 만나면 3방향 카드를 만든다(이미 있으면 그대로) */
export function touchWord(store: srs.SrsStore, wordId: string): void {
  for (const k of SRS_KINDS)
    store.ensureCard({ itemId: cardId(wordId, k), cardType: 'WORD', source: HSK_SRS_SOURCE });
}

/** 한 방향 결과 반영: 맞히면 good, 틀리면 again */
export function rate(store: srs.SrsStore, wordId: string, kind: SrsKind, correct: boolean): void {
  touchWord(store, wordId);
  store.review(cardId(wordId, kind), correct ? 'good' : 'again', { displayMode: 'recognition' });
}

/** 단어 전체 결과(복습에서 아는/모르는): 3방향에 같은 평가 */
export function rateWord(store: srs.SrsStore, wordId: string, correct: boolean): void {
  for (const k of SRS_KINDS) rate(store, wordId, k, correct);
}

/** 오늘 복습할 카드 ID(지금 도래한 학습 중 카드 + 오늘 복습 카드). 대기 카드는 먼저 소개한다 */
export function dueCardIds(store: srs.SrsStore, visible: ReadonlySet<string>): string[] {
  const opts = { visibleItemIds: visible };
  if (store.plan(opts).toIntroduce.length > 0) store.introduceToday(opts);
  const p = store.plan(opts);
  return [...p.learning, ...p.review].map((c) => c.itemId);
}

export function visibleCardIds(wordIds: readonly string[]): Set<string> {
  return new Set(wordIds.flatMap((w) => SRS_KINDS.map((k) => cardId(w, k))));
}

export function useDueCount(store: srs.SrsStore, wordIds: readonly string[]): number {
  const hydrated = useHydrated();
  const snap = srs.useSrsSnapshot(store);
  void snap; // 구독만(변경 시 다시 계산)
  // 저장된 복습 일정은 브라우저에만 있다: 미리 그린 화면을 이어받는 동안은 0 으로 그린다
  if (!hydrated) return 0;
  const p = store.plan({ visibleItemIds: visibleCardIds(wordIds) });
  return p.learning.length + p.review.length;
}
