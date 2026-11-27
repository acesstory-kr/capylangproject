/** 복습 사다리(일). SPACED_REPETITION 4.1. 모든 값은 초기값이며 베타 데이터로 조정한다. */
export const STEPS = [1, 3, 7, 14, 30, 60, 120, 180] as const;
export const MAX_STAGE = STEPS.length - 1;

/** 값이 바뀌면 올린다. 이미 저장된 일정은 일괄 재계산하지 않는다(10절). */
export const ALGO_VERSION = 1;

/** D-022: 하루 경계 = 로컬 새벽 6시 (SPACED_REPETITION 원안 4시에서 PO가 변경) */
export const DAY_BOUNDARY_HOUR = 6;

export const LEARN_FIRST_DELAY_MIN = 5;
export const RELEARN_DELAY_MIN = 10;

export type Level = 'beginner' | 'intermediate';

export const LEVEL_DEFAULTS: Record<Level, { newPerDay: number; reviewCap: number }> = {
  beginner: { newPerDay: 10, reviewCap: 40 },
  intermediate: { newPerDay: 15, reviewCap: 60 },
};

/** 듣기 구간(LSEG) 하루 별도 상한 [제안] 2.3 */
export const LSEG_DAILY_CAP = 2;
/** 밀린 복습이 상한 x 이 값을 넘으면 신규 정지 (7.3) */
export const BACKLOG_STOP_FACTOR = 2;
/** "오늘 더 하기" 증가분 (7.1) */
export const EXTRA_REVIEW = 20;
export const EXTRA_NEW = 5;
/** "다시" 카드를 세션 안에서 다시 보여 줄 때 건너뛰는 카드 수 (4절) */
export const REINSERT_AFTER = 3;
