// G-1(D-071): 회차 화면의 단어·짝꿍 단어·패턴 예문을 [＋복습]으로 담아 간격 반복(1·3·7일…)으로 다시 보여 준다.
// 하루 경계·간격은 core srs 엔진. HSK 샘플(srsBridge)과 저장 키를 따로 쓴다.
// 카드 ID = 회차 + 종류 + 중국어 글자: 내보내기로 순서가 바뀌어도 같은 카드로 이어진다.
import { createContext, useContext } from 'react';
import { srs, type MeetupEpisode, type MeetupSentence } from '@capylang/core';
import { useHydrated } from '../lib/hydrated';

export const MEETUP_SRS_KEY = 'cl-capy-meetup-srs-v1';
const LIMITS = { newPerDay: 30, reviewCap: 100 } as const;

export type ReviewKind = 'vocab' | 'coll' | 'ex';
const KIND_NAME: Record<ReviewKind, string> = { vocab: '단어', coll: '짝꿍 단어', ex: '패턴 예문' };

export interface ReviewItem extends MeetupSentence {
  id: string;
  kind: ReviewKind;
  /** 화면 표시: "1화 2회차 · 단어" */
  where: string;
  /** 단어 품사 / 패턴 이름 */
  note?: string;
}

export const reviewItemId = (ep: number, kind: ReviewKind, zh: string): string =>
  `ep${ep}:${kind}:${zh}`;

/** 공개 회차 데이터 -> 담을 수 있는 항목 전체(같은 화 안 같은 글자는 처음 것 하나) */
export function reviewIndex(episodes: readonly MeetupEpisode[]): Map<string, ReviewItem> {
  const m = new Map<string, ReviewItem>();
  const put = (ep: number, no: number, kind: ReviewKind, s: MeetupSentence, note?: string) => {
    const id = reviewItemId(ep, kind, s.zh);
    if (!m.has(id))
      m.set(id, {
        id,
        kind,
        zh: s.zh,
        pinyin: s.pinyin,
        ko: s.ko,
        note,
        where: `${ep}화 ${no}회차 · ${KIND_NAME[kind]}`,
      });
  };
  for (const e of episodes)
    for (const s of e.sessions) {
      for (const v of s.vocab) put(e.episode, s.no, 'vocab', v, v.pos);
      for (const c of s.collocations) put(e.episode, s.no, 'coll', c);
      for (const k of s.keyPatterns)
        for (const x of k.examples)
          put(e.episode, s.no, 'ex', x, k.patterns.map((p) => p.form).join(' / '));
    }
  return m;
}

let shared: srs.SrsStore | null = null;
export function getMeetupSrs(): srs.SrsStore {
  if (!shared) {
    shared = srs.createSrsStore({ storage: srs.createLocalStorageAdapter(MEETUP_SRS_KEY) });
    const s = shared.getSnapshot().settings;
    if (s.newPerDay !== LIMITS.newPerDay || s.reviewCap !== LIMITS.reviewCap)
      shared.setLimits(LIMITS);
  }
  return shared;
}
/** 테스트용: 저장소를 바꿔 끼운다 */
export function setMeetupSrs(store: srs.SrsStore | null): void {
  shared = store;
}

export const isSaved = (c: srs.Card | undefined): boolean => !!c && c.state !== 'SUSPENDED';

/** 담기 ↔ 빼기. 빼면 지우지 않고 멈춘다(다시 담으면 이어서) */
export function toggleSaved(store: srs.SrsStore, id: string): void {
  const c = store.getSnapshot().cards.get(id);
  if (!c) store.ensureCard({ itemId: id, cardType: 'EXPR', source: 'meetup' });
  else if (c.state === 'SUSPENDED') store.resume(id);
  else store.suspend(id, 'user');
}

/** 지금 복습할 카드 ID. 대기 카드는 먼저 소개한다 */
export function dueIds(store: srs.SrsStore, visible: ReadonlySet<string>): string[] {
  const opts = { visibleItemIds: visible };
  if (store.plan(opts).toIntroduce.length > 0) store.introduceToday(opts);
  const p = store.plan(opts);
  return [...p.learning, ...p.review].map((c) => c.itemId);
}

/** 홈·복습 화면 숫자: 지금 복습할 카드 / 담은 카드. 미리 그린 화면을 이어받는 동안은 0 */
/** 오래 기억: 다음 간격이 7일 이상인 카드(진도 막대, G-3) */
export const isLongTerm = (c: srs.Card): boolean => c.state === 'REVIEW' && c.stage >= 2;

export function useReviewCounts(visible: ReadonlySet<string>): {
  due: number;
  saved: number;
  longTerm: number;
} {
  const hydrated = useHydrated();
  const store = getMeetupSrs();
  const snap = srs.useSrsSnapshot(store);
  if (!hydrated) return { due: 0, saved: 0, longTerm: 0 };
  const p = store.plan({ visibleItemIds: visible });
  let saved = 0;
  let longTerm = 0;
  for (const c of snap.cards.values())
    if (visible.has(c.itemId) && isSaved(c)) {
      saved++;
      if (isLongTerm(c)) longTerm++;
    }
  return { due: p.learning.length + p.review.length, saved, longTerm };
}

/** 회차 화면 안: 지금 몇 화인지(담기 버튼이 ID 를 만들 때 씀) */
export const ReviewScope = createContext<number | null>(null);
export const useReviewEpisode = (): number | null => useContext(ReviewScope);
