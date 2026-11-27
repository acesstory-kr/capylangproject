import type { Level } from './constants';

export type Rating = 'again' | 'hard' | 'good' | 'easy';
export type CardState = 'NEW_QUEUED' | 'LEARNING' | 'REVIEW' | 'RELEARNING' | 'SUSPENDED';
export type CardType = 'EXPR' | 'WORD' | 'RP' | 'ST' | 'PAT' | 'LSEG';
export type SuspendReason =
  'user' | 'content_hidden' | 'content_retired' | 'video_unavailable' | 'rights_revoked';
export type DisplayMode = 'recognition' | 'speaking' | 'ordering';

/** 'YYYY-MM-DD' 학습일(하루 경계 적용). 문자열 비교로 순서가 맞다. */
export type StudyDay = string;

interface EventBase {
  /** 기기에서 만든 UUID. 병합 중복 제거 키 */
  eventId: string;
  itemId: string;
  /** UTC ISO 8601 */
  at: string;
  /** 그때 계산한 학습일(단조 보정 후). 재생에서 다시 계산하지 않는다. */
  studyDay: StudyDay;
  /** IANA 시간대 이름, 얻지 못하면 'UTC+09:00' 형태의 오프셋(SR-T39) */
  tz: string;
  algoVersion: number;
}

/** 카드 생성. initial = 생성 직후 상태 */
export interface CreateEvent extends EventBase {
  type: 'create';
  cardType: CardType;
  source: string;
  initial: 'learning' | 'queued' | 'review0' | 'review1';
  /** 하루 신규 한도에 포함되는지(LSEG는 false) */
  countsAsNew: boolean;
}

/** 대기(NEW_QUEUED) 카드를 소개 */
export interface IntroduceEvent extends EventBase {
  type: 'introduce';
  /** ST 카드는 바로 REVIEW stage 0 */
  initial: 'learning' | 'review0';
}

export interface ReviewEvent extends EventBase {
  type: 'review';
  rating: Rating;
  displayMode?: DisplayMode;
  elapsedMs?: number;
}

export interface SuspendEvent extends EventBase {
  type: 'suspend';
  reason: SuspendReason;
}

export interface ResumeEvent extends EventBase {
  type: 'resume';
}

export type SrsEvent = CreateEvent | IntroduceEvent | ReviewEvent | SuspendEvent | ResumeEvent;

/** 카드 = 이벤트 로그의 순수 함수(replayCards 결과). 저장하지 않는다. */
export interface Card {
  itemId: string;
  cardType: CardType;
  source: string;
  state: CardState;
  stateBeforeSuspend: CardState | null;
  suspendReason: SuspendReason | null;
  /** REVIEW: 현재 단계 / RELEARNING: 목표 단계 t */
  stage: number;
  /** REVIEW 다음 복습 학습일 */
  dueDay: StudyDay | null;
  /** LEARNING/RELEARNING 다음 복습 시각(UTC ISO) */
  dueAt: string | null;
  lastReviewedAt: string | null;
  /** 단조 보정과 하루 1회 승급 판단용: 이 카드의 마지막 이벤트 학습일 */
  lastStudyDay: StudyDay;
  /** 마지막으로 상태에 반영된(counted) 평가의 학습일 */
  lastCountedDay: StudyDay | null;
  /** REVIEW 상태에서 마지막으로 준 평가(오답 우선 정렬용) */
  lastReviewRating: Rating | null;
  lapseCount: number;
  reviewCount: number;
  createdAt: string;
  createdStudyDay: StudyDay;
  algoVersion: number;
}

/** 이벤트 1건을 적용한 결과 설명(로그 화면·테스트용) */
export interface EventOutcome {
  eventId: string;
  itemId: string;
  type: SrsEvent['type'];
  cardType: CardType;
  /** 단조 보정 후 실제 적용된 학습일 */
  studyDay: StudyDay;
  /** 오늘 신규 한도에 들어가는 이벤트인지 */
  countsAsNew: boolean;
  stateBefore: CardState | null;
  stageBefore: number | null;
  stateAfter: CardState;
  stageAfter: number;
  /** 5.4 규칙으로 무시되면 false */
  counted: boolean;
}

export interface SrsSettings {
  level: Level;
  newPerDay: number;
  reviewCap: number;
  /** "오늘 더 하기"(로컬만). day 가 오늘 학습일일 때만 유효 */
  extra: { day: StudyDay; review: number; new: number } | null;
  settingsUpdatedAt: string | null;
}

export interface SrsData {
  settings: SrsSettings;
  events: SrsEvent[];
}
