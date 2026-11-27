import {
  ALGO_VERSION,
  LEARN_FIRST_DELAY_MIN,
  MAX_STAGE,
  RELEARN_DELAY_MIN,
  STEPS,
} from './constants';
import { addDays, addMinutesIso, maxDay } from './time';
import type { Card, EventOutcome, Rating, SrsEvent, StudyDay } from './types';

export function clampStage(n: number): number {
  return Math.max(0, Math.min(MAX_STAGE, n));
}

/** 5.2: 다시를 누르면 2단계 내리되 7일(stage 2)보다 길지 않게 */
export function relearnTarget(stage: number): number {
  return clampStage(Math.min(stage - 2, 2));
}

function step(stage: number): number {
  return STEPS[clampStage(stage)]!;
}

export interface ApplyResult {
  card: Card | undefined;
  /** 적용 대상이 아닌 이벤트(중복 create 등)는 null */
  outcome: EventOutcome | null;
}

function outcomeOf(
  ev: SrsEvent,
  before: Card | undefined,
  after: Card,
  studyDay: StudyDay,
  counted: boolean,
  countsAsNew = false,
): EventOutcome {
  return {
    eventId: ev.eventId,
    itemId: ev.itemId,
    type: ev.type,
    cardType: after.cardType,
    studyDay,
    countsAsNew,
    stateBefore: before?.state ?? null,
    stageBefore: before ? before.stage : null,
    stateAfter: after.state,
    stageAfter: after.stage,
    counted,
  };
}

/**
 * 이벤트 1건을 카드에 적용하는 순수 함수. 시계·난수·저장소를 읽지 않는다.
 * 학습일은 이벤트에 저장된 값을 쓰되, 카드의 직전 학습일보다 작으면 올린다(3.2-4 단조 보정).
 */
export function applyEvent(card: Card | undefined, ev: SrsEvent): ApplyResult {
  const day = card ? maxDay(ev.studyDay, card.lastStudyDay) : ev.studyDay;

  if (ev.type === 'create') {
    if (card) return { card, outcome: null }; // upsert: 있으면 그대로 (SR-T20)
    const base: Card = {
      itemId: ev.itemId,
      cardType: ev.cardType,
      source: ev.source,
      state: 'NEW_QUEUED',
      stateBeforeSuspend: null,
      suspendReason: null,
      stage: 0,
      dueDay: null,
      dueAt: null,
      lastReviewedAt: null,
      lastStudyDay: day,
      lastCountedDay: null,
      lastReviewRating: null,
      lapseCount: 0,
      reviewCount: 0,
      createdAt: ev.at,
      createdStudyDay: day,
      algoVersion: ev.algoVersion,
    };
    const next = enter(base, ev.initial === 'queued' ? 'queued' : ev.initial, ev.at, day);
    return {
      card: next,
      outcome: outcomeOf(ev, undefined, next, day, true, ev.countsAsNew && ev.initial !== 'queued'),
    };
  }

  if (!card) return { card, outcome: null };

  if (ev.type === 'introduce') {
    if (card.state !== 'NEW_QUEUED') return { card, outcome: null };
    const next = { ...enter(card, ev.initial, ev.at, day), lastStudyDay: day };
    return { card: next, outcome: outcomeOf(ev, card, next, day, true, true) };
  }

  if (ev.type === 'suspend') {
    if (card.state === 'SUSPENDED') return { card, outcome: null };
    const next: Card = {
      ...card,
      state: 'SUSPENDED',
      stateBeforeSuspend: card.state,
      suspendReason: ev.reason,
      lastStudyDay: day,
    };
    return { card: next, outcome: outcomeOf(ev, card, next, day, true) };
  }

  if (ev.type === 'resume') {
    if (card.state !== 'SUSPENDED' || !card.stateBeforeSuspend) return { card, outcome: null };
    const next: Card = {
      ...card,
      state: card.stateBeforeSuspend,
      stateBeforeSuspend: null,
      suspendReason: null,
      lastStudyDay: day,
    };
    return { card: next, outcome: outcomeOf(ev, card, next, day, true) };
  }

  // review
  if (card.state === 'NEW_QUEUED' || card.state === 'SUSPENDED') {
    return { card, outcome: null }; // 복습할 수 없는 상태의 평가는 무시
  }
  const next = review(card, ev.rating, ev.at, day);
  return { card: next.card, outcome: outcomeOf(ev, card, next.card, day, next.counted) };
}

function enter(
  card: Card,
  initial: 'queued' | 'learning' | 'review0' | 'review1',
  at: string,
  day: StudyDay,
): Card {
  switch (initial) {
    case 'queued':
      return { ...card, state: 'NEW_QUEUED', dueAt: null, dueDay: null };
    case 'learning':
      return {
        ...card,
        state: 'LEARNING',
        dueAt: addMinutesIso(at, LEARN_FIRST_DELAY_MIN),
        dueDay: null,
        lastStudyDay: day,
      };
    case 'review0':
      return {
        ...card,
        state: 'REVIEW',
        stage: 0,
        dueDay: addDays(day, step(0)),
        dueAt: null,
        lastStudyDay: day,
      };
    case 'review1':
      return {
        ...card,
        state: 'REVIEW',
        stage: 1,
        dueDay: addDays(day, step(1)),
        dueAt: null,
        lastStudyDay: day,
      };
  }
}

function review(
  card: Card,
  rating: Rating,
  at: string,
  today: StudyDay,
): { card: Card; counted: boolean } {
  const common = { lastReviewedAt: at, lastStudyDay: today };

  if (card.state === 'LEARNING') {
    if (rating === 'again') {
      return {
        card: {
          ...card,
          ...common,
          dueAt: addMinutesIso(at, RELEARN_DELAY_MIN),
          reviewCount: card.reviewCount + 1,
        },
        counted: true,
      };
    }
    const stage = rating === 'easy' ? 1 : 0;
    return {
      card: {
        ...card,
        ...common,
        state: 'REVIEW',
        stage,
        dueDay: addDays(today, step(stage)),
        dueAt: null,
        lastCountedDay: today,
        reviewCount: card.reviewCount + 1,
      },
      counted: true,
    };
  }

  if (card.state === 'RELEARNING') {
    const t = card.stage;
    if (rating === 'again') {
      return {
        card: {
          ...card,
          ...common,
          dueAt: addMinutesIso(at, RELEARN_DELAY_MIN),
          reviewCount: card.reviewCount + 1,
        },
        counted: true,
      };
    }
    const stage = rating === 'easy' ? clampStage(t + 1) : t;
    return {
      card: {
        ...card,
        ...common,
        state: 'REVIEW',
        stage,
        dueDay: addDays(today, step(stage)),
        dueAt: null,
        lastCountedDay: today,
        reviewCount: card.reviewCount + 1,
      },
      counted: true,
    };
  }

  // REVIEW
  if (rating !== 'again' && card.lastCountedDay === today) {
    // 5.4 같은 학습일 두 번째 평가: 상태·날짜 변경 없음 (잊었다는 증거인 "다시"만 항상 반영)
    return { card: { ...card, lastStudyDay: today }, counted: false };
  }
  if (rating === 'again') {
    return {
      card: {
        ...card,
        ...common,
        state: 'RELEARNING',
        stage: relearnTarget(card.stage),
        dueDay: null,
        dueAt: addMinutesIso(at, RELEARN_DELAY_MIN),
        lapseCount: card.lapseCount + 1,
        lastReviewRating: 'again',
        lastCountedDay: today,
        reviewCount: card.reviewCount + 1,
      },
      counted: true,
    };
  }
  const stage =
    rating === 'hard' ? card.stage : clampStage(card.stage + (rating === 'good' ? 1 : 2));
  return {
    card: {
      ...card,
      ...common,
      stage,
      dueDay: addDays(today, step(stage)),
      lastReviewRating: rating,
      lastCountedDay: today,
      reviewCount: card.reviewCount + 1,
    },
    counted: true,
  };
}

/** 평가 버튼을 누르면 다음에 언제 다시 나오는지(G-4). same = 오늘 이미 평가해 일정이 바뀌지 않음 */
export type NextDue =
  { kind: 'minutes'; n: number } | { kind: 'days'; n: number } | { kind: 'same' };

/** 화면 표시: 10분 뒤 / 내일 / 3일 뒤 / 2개월 뒤 */
export function nextDueLabel(d: NextDue): string {
  if (d.kind === 'same') return '오늘은 그대로';
  if (d.kind === 'minutes') return `${d.n}분 뒤`;
  if (d.n === 1) return '내일';
  if (d.n >= 30 && d.n % 30 === 0) return `${d.n / 30}개월 뒤`;
  return `${d.n}일 뒤`;
}

function daysBetween(a: StudyDay, b: StudyDay): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/**
 * 버튼 4개 각각의 결과를 실제 평가와 같은 함수(review)로 미리 계산한다. 저장하지 않는다.
 * 복습할 수 없는 상태(대기·정지)면 null.
 */
export function previewRatings(
  card: Card,
  at: string,
  studyDay: StudyDay,
): Record<Rating, NextDue> | null {
  if (card.state === 'NEW_QUEUED' || card.state === 'SUSPENDED') return null;
  const day = maxDay(studyDay, card.lastStudyDay);
  const one = (r: Rating): NextDue => {
    const { card: next, counted } = review(card, r, at, day);
    if (!counted) return { kind: 'same' };
    if (next.dueAt)
      return { kind: 'minutes', n: Math.round((Date.parse(next.dueAt) - Date.parse(at)) / 60000) };
    return { kind: 'days', n: daysBetween(day, next.dueDay!) };
  };
  return { again: one('again'), hard: one('hard'), good: one('good'), easy: one('easy') };
}

/** (at, eventId) 순 정렬. 병합 시에도 기기 순서와 무관하게 같은 결과 */
export function sortEvents(events: readonly SrsEvent[]): SrsEvent[] {
  return [...events].sort((a, b) =>
    a.at < b.at ? -1 : a.at > b.at ? 1 : a.eventId < b.eventId ? -1 : a.eventId > b.eventId ? 1 : 0,
  );
}

export interface Replay {
  cards: Map<string, Card>;
  outcomes: EventOutcome[];
}

/** 로그 전체를 처음부터 재생해 카드 상태를 만든다. 이벤트 ID 중복은 한 번만 적용. */
export function replay(events: readonly SrsEvent[]): Replay {
  const cards = new Map<string, Card>();
  const outcomes: EventOutcome[] = [];
  const seen = new Set<string>();
  for (const ev of sortEvents(events)) {
    if (seen.has(ev.eventId)) continue;
    seen.add(ev.eventId);
    const r = applyEvent(cards.get(ev.itemId), ev);
    if (r.card) cards.set(ev.itemId, r.card);
    if (r.outcome) outcomes.push(r.outcome);
  }
  return { cards, outcomes };
}

export function replayCards(events: readonly SrsEvent[]): Map<string, Card> {
  return replay(events).cards;
}

export { ALGO_VERSION };
