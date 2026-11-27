import { BACKLOG_STOP_FACTOR, LSEG_DAILY_CAP, REINSERT_AFTER } from './constants';
import { studyDayOf } from './time';
import type {
  Card,
  CardType,
  DisplayMode,
  EventOutcome,
  Rating,
  SrsSettings,
  StudyDay,
} from './types';
import type { Level } from './constants';

export interface DayCounts {
  /** 오늘 LEARNING 으로 들어간 카드 수(LSEG 제외) */
  newToday: number;
  /** 오늘 REVIEW 상태에서 처음 평가된 서로 다른 카드 수(LSEG 제외). RELEARNING/LEARNING 재표시는 세지 않음 */
  reviewedToday: number;
  lsegToday: number;
}

/** 7.1: 카운터를 저장하지 않고 로그(결과 목록)에서 계산한다. */
export function countDay(outcomes: readonly EventOutcome[], today: StudyDay): DayCounts {
  let newToday = 0;
  const reviewed = new Set<string>();
  const lseg = new Set<string>();
  for (const o of outcomes) {
    if (o.studyDay !== today) continue;
    if (o.countsAsNew) newToday++;
    if (o.type === 'review' && o.stateBefore === 'REVIEW') {
      (o.cardType === 'LSEG' ? lseg : reviewed).add(o.itemId);
    }
  }
  return { newToday, reviewedToday: reviewed.size, lsegToday: lseg.size };
}

const RATING_GROUP: Record<Rating, number> = { again: 0, hard: 1, good: 2, easy: 2 };

/** 7.2-2 정렬: 오답 우선 -> 오래 밀린 순 -> 낮은 stage -> ID */
export function compareReview(a: Card, b: Card): number {
  const ga = a.lastReviewRating ? RATING_GROUP[a.lastReviewRating] : 2;
  const gb = b.lastReviewRating ? RATING_GROUP[b.lastReviewRating] : 2;
  if (ga !== gb) return ga - gb;
  const da = a.dueDay ?? '';
  const db = b.dueDay ?? '';
  if (da !== db) return da < db ? -1 : 1;
  if (a.stage !== b.stage) return a.stage - b.stage;
  return a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0;
}

export interface PlanInput {
  cards: ReadonlyMap<string, Card>;
  outcomes: readonly EventOutcome[];
  settings: SrsSettings;
  now: Date;
  tz: string;
  boundaryHour?: number;
  /** 콘텐츠 파일에 있는 ID. 주어지면 그 밖의 카드는 숨긴다(삭제 안 함, SR-T24) */
  visibleItemIds?: ReadonlySet<string>;
  /** 다음 모임 단원 카드: 신규 정지 중에도 허용 (7.3) */
  meetingItemIds?: ReadonlySet<string>;
}

export interface DayPlan {
  today: StudyDay;
  /** LEARNING/RELEARNING 중 지금 도래한 것 (dueAt 오름차순) */
  learning: Card[];
  /** 오늘 복습할 REVIEW 카드(상한 적용, 정렬됨) */
  review: Card[];
  /** 일반 복습이 끝난 뒤 별도 묶음으로 보여 줄 듣기 구간 카드(하루 2장) */
  lseg: Card[];
  /** 오늘 소개할 NEW_QUEUED 카드 ID(생성 순서). 실제 소개는 introduce 이벤트로 */
  toIntroduce: string[];
  /** 밀린 복습 수(상한과 무관, due_day <= 오늘인 REVIEW, LSEG 제외) */
  backlogCount: number;
  /** 밀림이 상한 x2 를 넘어 신규를 멈춤 */
  newStopped: boolean;
  /** 신규 한도 남은 칸(정지 여부와 무관한 값) */
  newSlotsLeft: number;
  reviewSlotsLeft: number;
  /** "밀린 카드 N장 · 하루 M장씩 약 K일" 안내용. 밀림이 상한 이하면 null */
  backlogNote: { count: number; perDay: number; days: number } | null;
  counts: DayCounts;
}

export function planDay(input: PlanInput): DayPlan {
  const { settings, now, tz } = input;
  const today = studyDayOf(now, tz, input.boundaryHour);
  const nowIso = now.toISOString();
  const extra =
    settings.extra && settings.extra.day === today ? settings.extra : { review: 0, new: 0 };
  const counts = countDay(input.outcomes, today);

  const all = [...input.cards.values()].filter(
    (c) => !input.visibleItemIds || input.visibleItemIds.has(c.itemId),
  );

  const learning = all
    .filter(
      (c) =>
        (c.state === 'LEARNING' || c.state === 'RELEARNING') &&
        c.dueAt !== null &&
        c.dueAt <= nowIso,
    )
    .sort((a, b) =>
      a.dueAt! < b.dueAt! ? -1 : a.dueAt! > b.dueAt! ? 1 : a.itemId < b.itemId ? -1 : 1,
    );

  const dueNormal = all.filter(
    (c) => c.state === 'REVIEW' && c.cardType !== 'LSEG' && c.dueDay! <= today,
  );
  const dueLseg = all.filter(
    (c) => c.state === 'REVIEW' && c.cardType === 'LSEG' && c.dueDay! <= today,
  );

  const reviewSlotsLeft = Math.max(0, settings.reviewCap + extra.review - counts.reviewedToday);
  const review = dueNormal.sort(compareReview).slice(0, reviewSlotsLeft);
  const lseg = dueLseg.sort(compareReview).slice(0, Math.max(0, LSEG_DAILY_CAP - counts.lsegToday));

  const backlogCount = dueNormal.length;
  const newStopped = backlogCount > settings.reviewCap * BACKLOG_STOP_FACTOR;
  const newSlotsLeft = Math.max(0, settings.newPerDay + extra.new - counts.newToday);

  const queued = all
    .filter((c) => c.state === 'NEW_QUEUED')
    .sort((a, b) =>
      a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.itemId < b.itemId ? -1 : 1,
    );
  const eligible = newStopped ? queued.filter((c) => input.meetingItemIds?.has(c.itemId)) : queued;
  const toIntroduce = eligible.slice(0, newSlotsLeft).map((c) => c.itemId);

  return {
    today,
    learning,
    review,
    lseg,
    toIntroduce,
    backlogCount,
    newStopped,
    newSlotsLeft,
    reviewSlotsLeft,
    backlogNote:
      backlogCount > settings.reviewCap
        ? {
            count: backlogCount,
            perDay: settings.reviewCap,
            days: Math.ceil(backlogCount / settings.reviewCap),
          }
        : null,
    counts,
  };
}

export type ReinsertResult =
  { kind: 'after'; index: number } | { kind: 'end' } | { kind: 'once-more' } | { kind: 'none' };

/**
 * 세션 안에서 "다시" 카드를 다시 보여 줄 위치 (4절, SR-T27). 저장되는 due_at 은 항상 +10분.
 * @param remaining 이 카드를 뺀 뒤 큐에 남은 카드 수
 * @param cardType LSEG 는 세션 안 재삽입을 하지 않는다(2.3)
 */
export function reinsertPosition(remaining: number, cardType: CardType): ReinsertResult {
  if (cardType === 'LSEG') return { kind: 'none' };
  if (remaining >= REINSERT_AFTER) return { kind: 'after', index: REINSERT_AFTER };
  if (remaining > 0) return { kind: 'end' };
  return { kind: 'once-more' };
}

/** 5.6: 단계에 따라 보여 주는 방식(스케줄에는 영향 없음) */
export function displayModeFor(
  card: Pick<Card, 'state' | 'stage' | 'cardType'>,
  level: Level,
): DisplayMode {
  if (card.cardType === 'ST') return 'speaking';
  if (card.state === 'LEARNING') return 'recognition';
  const recognitionMaxStage = level === 'beginner' ? 1 : 0;
  return card.stage <= recognitionMaxStage ? 'recognition' : 'speaking';
}
