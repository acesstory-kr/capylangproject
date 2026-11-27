import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ALGO_VERSION,
  addDays,
  applyEvent,
  compareReview,
  createLocalStorageAdapter,
  createMemoryAdapter,
  createSrsStore,
  defaultSettings,
  displayModeFor,
  mapListeningResult,
  mapPatternResult,
  mergeSrs,
  nextDueLabel,
  parseSrsJson,
  planDay,
  reinsertPosition,
  relearnTarget,
  replay,
  replayCards,
  resolveTimezone,
  studyDayOf,
  type Card,
  type Rating,
  type SrsEvent,
  type SrsSettings,
} from './index';

afterEach(() => vi.restoreAllMocks());

// ---------- 도우미 ----------
/** 서울 현지 시각 'YYYY-MM-DD HH:mm' -> Date (UTC+9, 서머타임 없음) */
const seoul = (s: string): Date => new Date(Date.parse(`${s.replace(' ', 'T')}:00Z`) - 9 * 3600e3);
const utc = (s: string): Date => new Date(s);

let idSeq = 0;
const resetIds = (): void => {
  idSeq = 0;
};

function reviewEv(
  itemId: string,
  rating: Rating,
  at: Date,
  tz = 'Asia/Seoul',
  algoVersion = ALGO_VERSION,
): SrsEvent {
  return {
    type: 'review',
    eventId: `e${String(++idSeq).padStart(5, '0')}`,
    itemId,
    at: at.toISOString(),
    studyDay: studyDayOf(at, tz),
    tz,
    algoVersion,
    rating,
  };
}
function createEv(
  itemId: string,
  at: Date,
  initial: 'learning' | 'queued' | 'review0' | 'review1' = 'learning',
  tz = 'Asia/Seoul',
): SrsEvent {
  return {
    type: 'create',
    eventId: `e${String(++idSeq).padStart(5, '0')}`,
    itemId,
    at: at.toISOString(),
    studyDay: studyDayOf(at, tz),
    tz,
    algoVersion: ALGO_VERSION,
    cardType: 'EXPR',
    source: 'unit:U01',
    initial,
    countsAsNew: initial !== 'queued',
  };
}
function card(itemId: string, p: Partial<Card> = {}): Card {
  return {
    itemId,
    cardType: 'EXPR',
    source: 'unit:U01',
    state: 'REVIEW',
    stateBeforeSuspend: null,
    suspendReason: null,
    stage: 0,
    dueDay: '2026-11-18',
    dueAt: null,
    lastReviewedAt: null,
    lastStudyDay: '2026-11-01',
    lastCountedDay: null,
    lastReviewRating: null,
    lapseCount: 0,
    reviewCount: 0,
    createdAt: '2026-11-01T00:00:00.000Z',
    createdStudyDay: '2026-11-01',
    algoVersion: ALGO_VERSION,
    ...p,
  };
}
/** 카드 하나에 평가 하나를 적용 */
function rate(c: Card, rating: Rating, at: Date, tz = 'Asia/Seoul'): Card {
  const r = applyEvent(c, reviewEv(c.itemId, rating, at, tz));
  return r.card!;
}
function cardsMap(...cs: Card[]): Map<string, Card> {
  return new Map(cs.map((c) => [c.itemId, c]));
}
function plan(cs: Card[], now: Date, settings: Partial<SrsSettings> = {}, tz = 'Asia/Seoul') {
  return planDay({
    cards: cardsMap(...cs),
    outcomes: [],
    settings: { ...defaultSettings(), ...settings },
    now,
    tz,
  });
}

// ---------- 학습일 (하루 경계 = 6시, D-022) ----------
describe('학습일 계산 (SR-T02~T06, T39, T40)', () => {
  it('SR-T02/T03 서울 05:59는 전날, 06:00는 당일, 00:00은 전날', () => {
    expect(studyDayOf(seoul('2026-11-19 05:59'), 'Asia/Seoul')).toBe('2026-11-18');
    expect(studyDayOf(seoul('2026-11-19 06:00'), 'Asia/Seoul')).toBe('2026-11-19');
    expect(studyDayOf(seoul('2026-11-19 00:00'), 'Asia/Seoul')).toBe('2026-11-18');
    // 옛 4시 기준이었다면 04:00부터 당일 -> 6시 기준에서는 아직 전날
    expect(studyDayOf(seoul('2026-11-19 04:00'), 'Asia/Seoul')).toBe('2026-11-18');
  });

  it('SR-T04 America/New_York 2027 서머타임 시작(3/14 02:00->03:00): 경계 6시', () => {
    const tz = 'America/New_York';
    // 01:59 EST = 06:59Z, 03:00 EDT = 07:00Z, 03:59 EDT = 07:59Z, 04:00 EDT = 08:00Z, 05:59 EDT = 09:59Z, 06:00 EDT = 10:00Z
    expect(studyDayOf(utc('2027-03-14T06:59:00Z'), tz)).toBe('2027-03-13');
    expect(studyDayOf(utc('2027-03-14T07:00:00Z'), tz)).toBe('2027-03-13');
    expect(studyDayOf(utc('2027-03-14T07:59:00Z'), tz)).toBe('2027-03-13');
    expect(studyDayOf(utc('2027-03-14T08:00:00Z'), tz)).toBe('2027-03-13');
    expect(studyDayOf(utc('2027-03-14T09:59:00Z'), tz)).toBe('2027-03-13');
    expect(studyDayOf(utc('2027-03-14T10:00:00Z'), tz)).toBe('2027-03-14');
  });

  it('SR-T05 2027 서머타임 종료(11/7)에 01:30이 두 번(EDT, EST): 둘 다 11/6', () => {
    const tz = 'America/New_York';
    const edt = utc('2027-11-07T05:30:00Z'); // 01:30 EDT
    const est = utc('2027-11-07T06:30:00Z'); // 01:30 EST
    const hour = (d: Date) =>
      Number(
        new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          hourCycle: 'h23',
          hour: '2-digit',
        }).format(d),
      );
    expect([hour(edt), hour(est)]).toEqual([1, 1]); // 가정 확인: 정말 같은 벽시계 시각이 두 번
    expect(studyDayOf(edt, tz)).toBe('2027-11-06');
    expect(studyDayOf(est, tz)).toBe('2027-11-06');
  });

  it('SR-T06 서머타임 종료일에도 학습 단계 +10분은 실제 10분', () => {
    const c = card('A', { state: 'LEARNING', dueAt: '2027-11-07T05:30:00.000Z', dueDay: null });
    const out = applyEvent(
      c,
      reviewEv('A', 'again', utc('2027-11-07T05:55:00Z'), 'America/New_York'),
    ).card!;
    expect(out.dueAt).toBe('2027-11-07T06:05:00.000Z');
  });

  it('SR-T39 시간대 이름을 못 얻으면 UTC 오프셋 표기로 계산', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('no intl');
    });
    const tz = resolveTimezone(new Date());
    expect(tz).toMatch(/^UTC[+-]\d{2}:\d{2}$/);
    vi.restoreAllMocks();
    expect(studyDayOf(utc('2026-11-18T20:30:00Z'), 'UTC+09:00')).toBe('2026-11-18'); // 서울 05:30
    expect(studyDayOf(utc('2026-11-18T21:00:00Z'), 'UTC+09:00')).toBe('2026-11-19'); // 서울 06:00
  });

  it('SR-T40 윤일 날짜 더하기', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-11-18', 180)).toBe('2027-05-17');
  });
});

// ---------- 전이 규칙 E1~E15 ----------
describe('SR-T01 계산 예시 E1~E15 (경계 6시)', () => {
  it('E1~E5 한 카드의 연속 흐름', () => {
    let c = applyEvent(undefined, createEv('A', seoul('2026-11-18 21:00'))).card!;
    expect(c.state).toBe('LEARNING');
    expect(c.dueAt).toBe(seoul('2026-11-18 21:05').toISOString());

    c = rate(c, 'good', seoul('2026-11-18 21:06')); // E1
    expect([c.state, c.stage, c.dueDay]).toEqual(['REVIEW', 0, '2026-11-19']);

    c = rate(c, 'good', seoul('2026-11-19 08:00')); // E2
    expect([c.stage, c.dueDay]).toEqual([1, '2026-11-22']);

    c = rate(c, 'easy', seoul('2026-11-22 20:00')); // E3
    expect([c.stage, c.dueDay]).toEqual([3, '2026-12-06']);

    c = rate(c, 'hard', seoul('2026-12-06 09:00')); // E4
    expect([c.stage, c.dueDay]).toEqual([3, '2026-12-20']);

    c = rate(c, 'again', seoul('2026-12-20 09:00')); // E5 전반
    expect([c.state, c.stage, c.lapseCount]).toEqual(['RELEARNING', 1, 1]);
    expect(c.dueAt).toBe(seoul('2026-12-20 09:10').toISOString());
    c = rate(c, 'good', seoul('2026-12-20 09:12')); // E5 후반
    expect([c.state, c.stage, c.dueDay, c.lapseCount]).toEqual(['REVIEW', 1, '2026-12-23', 1]);
  });

  it('E6 새벽 01:30 복습의 학습일은 전날(11-18)', () => {
    const c = card('B', { stage: 0, dueDay: '2026-11-18' });
    const out = rate(c, 'good', seoul('2026-11-19 01:30'));
    expect([out.stage, out.dueDay]).toEqual([1, '2026-11-21']);
  });

  it('E7 8일 밀린 카드는 실제 평가일부터 센다', () => {
    const out = rate(
      card('C', { stage: 2, dueDay: '2026-11-10' }),
      'good',
      seoul('2026-11-18 10:00'),
    );
    expect([out.stage, out.dueDay]).toEqual([3, '2026-12-02']);
  });

  it('E8/SR-T10 stage 7은 기억함·쉬움에도 7 유지 +180일', () => {
    for (const r of ['good', 'easy'] as const) {
      const out = rate(card('D', { stage: 7 }), r, seoul('2026-11-18 10:00'));
      expect([out.stage, out.dueDay]).toEqual([7, '2027-05-17']);
    }
  });

  it('E9 30일 카드가 다시 -> 어려움: 목표 stage 2 (+7일)', () => {
    let c = rate(card('E', { stage: 4 }), 'again', seoul('2026-11-18 10:00'));
    expect([c.state, c.stage]).toEqual(['RELEARNING', 2]);
    c = rate(c, 'hard', seoul('2026-11-18 10:12'));
    expect([c.state, c.stage, c.dueDay]).toEqual(['REVIEW', 2, '2026-11-25']);
  });

  it('E13 뉴욕 서머타임 시작일 01:55 EST 학습 단계 다시: due 07:05Z, 학습일 두 시각 모두 03-13', () => {
    const tz = 'America/New_York';
    const at = utc('2027-03-14T06:55:00Z');
    const c = card('G', { state: 'LEARNING', dueAt: '2027-03-14T06:00:00.000Z', dueDay: null });
    const out = applyEvent(c, reviewEv('G', 'again', at, tz)).card!;
    expect(out.dueAt).toBe('2027-03-14T07:05:00.000Z');
    expect(studyDayOf(at, tz)).toBe('2027-03-13');
    expect(studyDayOf(new Date(out.dueAt!), tz)).toBe('2027-03-13');
  });

  it('E14 학습 단계 쉬움 -> stage 1 +3일', () => {
    const c = card('H', {
      state: 'LEARNING',
      dueAt: seoul('2026-11-18 21:35').toISOString(),
      dueDay: null,
    });
    const out = rate(c, 'easy', seoul('2026-11-18 21:30'));
    expect([out.state, out.stage, out.dueDay]).toEqual(['REVIEW', 1, '2026-11-21']);
  });

  it('E15 stage 1 다시 -> 쉬움: t = 0 -> stage 1 (+3일)', () => {
    let c = rate(card('I', { stage: 1 }), 'again', seoul('2026-11-18 10:00'));
    expect(c.stage).toBe(0);
    c = rate(c, 'easy', seoul('2026-11-18 10:11'));
    expect([c.state, c.stage, c.dueDay]).toEqual(['REVIEW', 1, '2026-11-21']);
  });

  it('SR-T11 다시의 목표 stage: 0/1/3/6 -> 0/0/1/2', () => {
    expect([0, 1, 3, 6, 7].map(relearnTarget)).toEqual([0, 0, 1, 2, 2]);
  });

  it('SR-T12 재학습에서 다시 3번: 목표 유지, 망각 횟수는 처음 1회만', () => {
    let c = rate(card('J', { stage: 3 }), 'again', seoul('2026-11-18 10:00'));
    for (let i = 1; i <= 3; i++) c = rate(c, 'again', seoul(`2026-11-18 10:${10 + i}`));
    expect([c.state, c.stage, c.lapseCount]).toEqual(['RELEARNING', 1, 1]);
  });
});

describe('5.4 하루 1회 승급 (SR-T13, T14)', () => {
  const base = card('K', { stage: 3, dueDay: '2026-11-18' });
  it('E11/SR-T13 같은 학습일 두 번째 기억함은 변화 없음, counted=false', () => {
    const first = applyEvent(base, reviewEv('K', 'good', seoul('2026-11-18 09:00'))).card!;
    expect([first.stage, first.dueDay]).toEqual([4, '2026-12-18']);
    const r = applyEvent(first, reviewEv('K', 'good', seoul('2026-11-18 20:00')));
    expect(r.outcome!.counted).toBe(false);
    expect([r.card!.stage, r.card!.dueDay, r.card!.reviewCount]).toEqual([4, '2026-12-18', 1]);
  });
  it('E12/SR-T14 같은 학습일의 다시는 항상 반영', () => {
    const first = applyEvent(base, reviewEv('K', 'good', seoul('2026-11-18 09:00'))).card!;
    const r = applyEvent(first, reviewEv('K', 'again', seoul('2026-11-18 20:00')));
    expect(r.outcome!.counted).toBe(true);
    expect(r.card!.state).toBe('RELEARNING');
  });
});

// ---------- 큐 ----------
describe('오늘의 큐 (SR-T07, T08, T15~T19, T25, T43)', () => {
  const now = seoul('2026-11-18 10:00');

  it('SR-T07 E10: 서울에서 평가한 11-21 카드는 LA 학습일 11-20에 없고, LA 11-21 06:00 이후 나타난다', () => {
    const f = rate(card('F', { stage: 0 }), 'good', seoul('2026-11-18 10:00'));
    expect(f.dueDay).toBe('2026-11-21');
    const la = 'America/Los_Angeles';
    const beforeDay = utc('2026-11-21T01:00:00Z'); // LA 11-20 17:00
    expect(studyDayOf(beforeDay, la)).toBe('2026-11-20');
    expect(plan([f], beforeDay, {}, la).review).toHaveLength(0);
    const afterDay = utc('2026-11-21T14:00:00Z'); // LA 11-21 06:00
    expect(studyDayOf(afterDay, la)).toBe('2026-11-21');
    expect(plan([f], afterDay, {}, la).review.map((c) => c.itemId)).toEqual(['F']);
  });

  it('SR-T08 학습일을 건너뛰어도 건너뛴 날 카드가 모두 나온다', () => {
    const cs = [
      card('a', { dueDay: '2026-11-16' }),
      card('b', { dueDay: '2026-11-17' }),
      card('c', { dueDay: '2026-11-18' }),
    ];
    expect(plan(cs, now).review.map((c) => c.itemId)).toEqual(['a', 'b', 'c']);
  });

  it('SR-T15 밀린 120장, 상한 40: 오늘 40장, 날짜는 그대로', () => {
    const cs = Array.from({ length: 120 }, (_, i) =>
      card(`c${String(i).padStart(3, '0')}`, { dueDay: '2026-11-10' }),
    );
    const p = plan(cs, now, { reviewCap: 40 });
    expect(p.review).toHaveLength(40);
    expect(p.backlogCount).toBe(120);
    expect(p.backlogNote).toEqual({ count: 120, perDay: 40, days: 3 });
    expect(cs.every((c) => c.dueDay === '2026-11-10')).toBe(true);
  });

  it('SR-T16/T17 밀림 81장은 신규 정지, 80장은 정상(예외: 다음 모임 단원 카드)', () => {
    const mk = (n: number) => [
      ...Array.from({ length: n }, (_, i) => card(`r${i}`, { dueDay: '2026-11-17' })),
      card('n1', { state: 'NEW_QUEUED', dueDay: null, createdAt: '2026-11-17T00:00:00.000Z' }),
      card('n2', { state: 'NEW_QUEUED', dueDay: null, createdAt: '2026-11-17T00:00:01.000Z' }),
    ];
    const p81 = plan(mk(81), now, { reviewCap: 40 });
    expect(p81.newStopped).toBe(true);
    expect(p81.toIntroduce).toEqual([]);
    const p80 = plan(mk(80), now, { reviewCap: 40 });
    expect(p80.newStopped).toBe(false);
    expect(p80.toIntroduce).toEqual(['n1', 'n2']);
    const pMeet = planDay({
      cards: cardsMap(...mk(81)),
      outcomes: [],
      settings: { ...defaultSettings(), reviewCap: 40 },
      now,
      tz: 'Asia/Seoul',
      meetingItemIds: new Set(['n2']),
    });
    expect(pMeet.toIntroduce).toEqual(['n2']);
  });

  it('SR-T18 오답 우선 정렬: again > hard > 나머지, 그다음 due_day, stage, ID', () => {
    const cs = [
      card('z-good-old', { lastReviewRating: 'good', dueDay: '2026-11-01' }),
      card('b-again-new', { lastReviewRating: 'again', dueDay: '2026-11-17' }),
      card('c-hard', { lastReviewRating: 'hard', dueDay: '2026-11-05' }),
      card('a-again-old-s3', { lastReviewRating: 'again', dueDay: '2026-11-10', stage: 3 }),
      card('d-again-old-s1-b', { lastReviewRating: 'again', dueDay: '2026-11-10', stage: 1 }),
      card('d-again-old-s1-a', { lastReviewRating: 'again', dueDay: '2026-11-10', stage: 1 }),
      card('y-easy', { lastReviewRating: 'easy', dueDay: '2026-11-01' }),
    ];
    const sorted = [...cs].sort(compareReview).map((c) => c.itemId);
    expect(sorted).toEqual([
      'd-again-old-s1-a',
      'd-again-old-s1-b',
      'a-again-old-s3',
      'b-again-new',
      'c-hard',
      'y-easy',
      'z-good-old',
    ]);
    // 같은 입력을 섞어도 결과 동일(결정적)
    expect(
      [...cs]
        .reverse()
        .sort(compareReview)
        .map((c) => c.itemId),
    ).toEqual(sorted);
  });

  it('SR-T25 하루 복습 수: 재학습 재표시는 세지 않고, 같은 카드는 한 번만', () => {
    resetIds();
    const a = card('A', { stage: 2, dueDay: '2026-11-18', lastStudyDay: '2026-11-10' });
    const events: SrsEvent[] = [
      createEv('A', seoul('2026-11-01 10:00'), 'review0'),
      reviewEv('A', 'again', seoul('2026-11-18 10:00')),
      reviewEv('A', 'again', seoul('2026-11-18 10:11')),
      reviewEv('A', 'again', seoul('2026-11-18 10:22')),
      reviewEv('A', 'good', seoul('2026-11-18 10:33')),
    ];
    void a;
    const r = replay(events);
    const p = planDay({
      cards: r.cards,
      outcomes: r.outcomes,
      settings: defaultSettings(),
      now: seoul('2026-11-18 11:00'),
      tz: 'Asia/Seoul',
    });
    expect(p.counts.reviewedToday).toBe(1);
  });

  it('SR-T42/T43 듣기 구간(LSEG): 신규 한도 제외, 하루 2장, 일반 상한 그대로', () => {
    resetIds();
    const lsegEvent = {
      ...(createEv('L1', seoul('2026-11-18 10:00'), 'review1') as Extract<
        SrsEvent,
        { type: 'create' }
      >),
      cardType: 'LSEG' as const,
      countsAsNew: false,
    };
    const r = replay([lsegEvent]);
    const l1 = r.cards.get('L1')!;
    expect([l1.state, l1.stage, l1.dueDay]).toEqual(['REVIEW', 1, '2026-11-21']);
    expect(
      planDay({
        cards: r.cards,
        outcomes: r.outcomes,
        settings: defaultSettings(),
        now: seoul('2026-11-18 11:00'),
        tz: 'Asia/Seoul',
      }).counts.newToday,
    ).toBe(0);

    const three = ['L1', 'L2', 'L3'].map((id) =>
      card(id, { cardType: 'LSEG', dueDay: '2026-11-21', stage: 1 }),
    );
    const p = plan(three, seoul('2026-11-21 10:00'));
    expect(p.lseg.map((c) => c.itemId)).toEqual(['L1', 'L2']);
    expect(p.reviewSlotsLeft).toBe(40);
    expect(p.review).toHaveLength(0);
    expect(three[2]!.dueDay).toBe('2026-11-21');
  });

  it('SR-T27 세션 안 재삽입: 5장 -> 3장 뒤 / 2장 -> 맨 끝 / 0장 -> 한 번 더 보기 / LSEG는 안 함', () => {
    expect(reinsertPosition(5, 'EXPR')).toEqual({ kind: 'after', index: 3 });
    expect(reinsertPosition(2, 'EXPR')).toEqual({ kind: 'end' });
    expect(reinsertPosition(0, 'EXPR')).toEqual({ kind: 'once-more' });
    expect(reinsertPosition(5, 'LSEG')).toEqual({ kind: 'none' });
  });

  it('5.6 보여주는 방식: 초급은 stage 0~1 인식, 중급은 stage 0만 인식, ST는 항상 말하기', () => {
    const m = (
      stage: number,
      level: 'beginner' | 'intermediate',
      state: Card['state'] = 'REVIEW',
      cardType: Card['cardType'] = 'EXPR',
    ) => displayModeFor({ stage, state, cardType }, level);
    expect([
      m(1, 'beginner'),
      m(2, 'beginner'),
      m(0, 'intermediate'),
      m(1, 'intermediate'),
    ]).toEqual(['recognition', 'speaking', 'recognition', 'speaking']);
    expect(m(0, 'beginner', 'LEARNING')).toBe('recognition');
    expect(m(0, 'beginner', 'REVIEW', 'ST')).toBe('speaking');
  });
});

// ---------- 평가 매핑 ----------
describe('평가 매핑 (SR-T44, T45)', () => {
  it('SR-T44 PAT: 오류 태그 / 힌트 후 정답 / 자신 없다', () => {
    expect(mapPatternResult({ kind: 'error-tagged' })).toBe('again');
    expect(mapPatternResult({ kind: 'hinted-correct' })).toBe('hard');
    expect(mapPatternResult({ kind: 'self', level: 'unsure' })).toBe('hard');
    expect(mapPatternResult({ kind: 'correct', userChoice: 'easy' })).toBe('easy');
    expect(mapPatternResult({ kind: 'pattern-not-used' })).toBe('hard');
  });
  it('SR-T45 LSEG: 2문항 중 1개 틀림 + 자기 평가 3 = 어려움, 1문항 1개 틀림 = 다시', () => {
    expect(mapListeningResult({ questions: 2, wrong: 1, selfRating: 3 })).toBe('hard');
    expect(mapListeningResult({ questions: 1, wrong: 1, selfRating: 3 })).toBe('again');
    expect(mapListeningResult({ questions: 2, wrong: 0, selfRating: 3, userChoice: 'easy' })).toBe(
      'easy',
    );
    expect(mapListeningResult({ questions: 0, wrong: 0, selfRating: 3 })).toBe('good');
    expect(mapListeningResult({ questions: 0, wrong: 0, selfRating: 2 })).toBe('hard');
    expect(mapListeningResult({ questions: 2, wrong: 0, selfRating: 1 })).toBe('again');
  });
});

// ---------- 스토어 ----------
function mkStore(startLocal = '2026-11-18 21:00', adapter = createMemoryAdapter()) {
  let cur = seoul(startLocal);
  resetIds();
  const store = createSrsStore({
    storage: adapter,
    now: () => cur,
    tz: () => 'Asia/Seoul',
    newId: () => `s${String(++idSeq).padStart(5, '0')}`,
  });
  return {
    store,
    adapter,
    at(local: string) {
      cur = seoul(local);
    },
  };
}

describe('스토어: 생성·한도·정지 (SR-T19, T20, T21, T23, T24, T41, T46)', () => {
  it('SR-T20/T41 같은 항목을 여러 번 만들려 해도 카드 1장, 이벤트 1건', () => {
    const { store } = mkStore();
    store.ensureCard({ itemId: 'PT001-X01', cardType: 'PAT', source: 'pattern:PT001' });
    expect(
      store.ensureCard({ itemId: 'PT001-X01', cardType: 'PAT', source: 'favorite' }),
    ).toBeNull();
    expect(store.getSnapshot().cards.size).toBe(1);
    expect(store.getSnapshot().events).toHaveLength(1);
  });

  it('SR-T19 신규 한도 10에서 14장 생성: LEARNING 10 + 대기 4, 다음 학습일에 생성 순서대로 소개', () => {
    const { store, at } = mkStore();
    for (let i = 1; i <= 14; i++) {
      store.ensureCard({
        itemId: `U01-E${String(i).padStart(2, '0')}`,
        cardType: 'EXPR',
        source: 'unit:U01',
      });
      at(`2026-11-18 21:${String(i).padStart(2, '0')}`);
    }
    const states = [...store.getSnapshot().cards.values()].map((c) => c.state);
    expect(states.filter((s) => s === 'LEARNING')).toHaveLength(10);
    expect(states.filter((s) => s === 'NEW_QUEUED')).toHaveLength(4);
    expect(store.introduceToday()).toEqual([]); // 같은 날에는 더 소개하지 않음
    at('2026-11-19 10:00');
    expect(store.introduceToday()).toEqual(['U01-E11', 'U01-E12', 'U01-E13', 'U01-E14']);
    expect(store.getSnapshot().cards.get('U01-E11')!.state).toBe('LEARNING');
    expect(store.introduceToday()).toEqual([]);
  });

  it('ST 카드는 LEARNING을 건너뛰고 REVIEW stage 0, 다음 날', () => {
    const { store } = mkStore();
    const c = store.ensureCard({ itemId: 'ST-TRV-01', cardType: 'ST', source: 'smalltalk' })!;
    expect([c.state, c.stage, c.dueDay]).toEqual(['REVIEW', 0, '2026-11-19']);
  });

  it('SR-T42 LSEG는 REVIEW stage 1 +3일이며 신규 한도를 쓰지 않는다', () => {
    const { store } = mkStore();
    const c = store.ensureCard({ itemId: 'SG001', cardType: 'LSEG', source: 'segment:SG001' })!;
    expect([c.state, c.stage, c.dueDay]).toEqual(['REVIEW', 1, '2026-11-21']);
    expect(store.plan().counts.newToday).toBe(0);
  });

  it('SR-T23/T46 비공개/영상 불가 -> 복구하면 원래 stage·due_day로 돌아온다', () => {
    const { store, at } = mkStore();
    store.ensureCard({ itemId: 'A', cardType: 'EXPR', source: 'u' });
    at('2026-11-18 21:06');
    store.review('A', 'good');
    const before = store.getSnapshot().cards.get('A')!;
    for (const reason of ['content_hidden', 'video_unavailable'] as const) {
      store.suspend('A', reason);
      const s = store.getSnapshot().cards.get('A')!;
      expect([s.state, s.suspendReason]).toEqual(['SUSPENDED', reason]);
      expect(store.plan().review).toHaveLength(0);
      store.resume('A');
      const r = store.getSnapshot().cards.get('A')!;
      expect([r.state, r.stage, r.dueDay]).toEqual([before.state, before.stage, before.dueDay]);
    }
  });

  it('SR-T24 콘텐츠에 없는 ID의 카드는 큐에서 빠지지만 삭제되지 않는다', () => {
    const { store } = mkStore('2026-11-18 21:00');
    store.ensureCard({ itemId: 'GONE', cardType: 'ST', source: 's' });
    store.ensureCard({ itemId: 'KEEP', cardType: 'ST', source: 's' });
    const p = store.plan({ visibleItemIds: new Set(['KEEP']) });
    expect(p.backlogCount).toBe(0);
    expect(store.getSnapshot().cards.has('GONE')).toBe(true);
  });

  it('SR-T26 오늘 더 하기는 다음 학습일에 원래 값으로', () => {
    const { store, at } = mkStore();
    expect(store.plan().reviewSlotsLeft).toBe(40);
    store.addExtraToday();
    expect(store.plan().reviewSlotsLeft).toBe(60);
    expect(store.plan().newSlotsLeft).toBe(15);
    at('2026-11-19 10:00');
    expect(store.plan().reviewSlotsLeft).toBe(40);
    expect(store.plan().newSlotsLeft).toBe(10);
  });

  it('SR-T09 기기 시계를 과거로 돌려도 학습일이 거꾸로 가지 않는다', () => {
    const { store, at } = mkStore('2026-11-18 21:00');
    store.ensureCard({ itemId: 'A', cardType: 'ST', source: 's' }); // REVIEW s0 due 11-19
    at('2026-11-19 10:00');
    store.review('A', 'good'); // 11-19 -> s1 due 11-22
    at('2026-11-17 10:00'); // 이틀 과거
    const out = store.review('A', 'again')!;
    expect(out.studyDay >= '2026-11-19').toBe(true);
    const c = store.getSnapshot().cards.get('A')!;
    expect(c.lastStudyDay >= '2026-11-19').toBe(true);
    expect(c.state).toBe('RELEARNING');
  });

  it('SR-T38 레벨 변경은 카드 일정을 바꾸지 않고 상한·보여주기만 바꾼다', () => {
    const { store } = mkStore();
    store.ensureCard({ itemId: 'A', cardType: 'ST', source: 's' });
    const before = JSON.stringify([...store.getSnapshot().cards.values()]);
    store.setLevel('intermediate');
    expect(JSON.stringify([...store.getSnapshot().cards.values()])).toBe(before);
    expect(store.getSnapshot().settings).toMatchObject({
      level: 'intermediate',
      newPerDay: 15,
      reviewCap: 60,
    });
  });

  it('구독자에게 변경을 알리고 스냅샷은 변경 전까지 같은 객체', () => {
    const { store } = mkStore();
    const fn = vi.fn();
    store.subscribe(fn);
    const s1 = store.getSnapshot();
    expect(store.getSnapshot()).toBe(s1);
    store.ensureCard({ itemId: 'A', cardType: 'EXPR', source: 'u' });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot()).not.toBe(s1);
  });
});

describe('저장·복원·내보내기', () => {
  it('저장 후 새 스토어로 읽으면 같은 카드 상태', () => {
    const a = mkStore();
    a.store.ensureCard({ itemId: 'A', cardType: 'EXPR', source: 'u' });
    a.at('2026-11-18 21:06');
    a.store.review('A', 'good');
    const b = createSrsStore({
      storage: a.adapter,
      now: () => seoul('2026-11-19 09:00'),
      tz: () => 'Asia/Seoul',
    });
    expect(b.getSnapshot().cards.get('A')).toEqual(a.store.getSnapshot().cards.get('A'));
  });

  it('내보내기 JSON을 다른 기기에서 가져오면(merge) 같은 상태가 되고, 두 번 가져와도 중복 없음', () => {
    const a = mkStore();
    a.store.ensureCard({ itemId: 'A', cardType: 'EXPR', source: 'u' });
    a.at('2026-11-18 21:06');
    a.store.review('A', 'good');
    const json = a.store.exportJson();
    const b = mkStore('2026-11-20 09:00');
    const r1 = b.store.importJson(json);
    expect(r1).toMatchObject({ ok: true, added: 2 });
    expect(b.store.getSnapshot().cards.get('A')).toEqual(a.store.getSnapshot().cards.get('A'));
    const r2 = b.store.importJson(json);
    expect(r2).toMatchObject({ ok: true, added: 0, totalEvents: 2 });
  });

  it('이상한 파일은 통째로 거부하고 기존 기록을 건드리지 않는다', () => {
    const { store } = mkStore();
    store.ensureCard({ itemId: 'A', cardType: 'EXPR', source: 'u' });
    const bad = JSON.stringify({
      format: 'capylang-srs',
      version: 1,
      settings: {},
      events: [{ type: 'review', eventId: 'x' }],
    });
    expect(store.importJson(bad)).toMatchObject({ ok: false });
    expect(store.importJson('not json')).toMatchObject({ ok: false });
    expect(store.importJson(JSON.stringify({ format: 'other' }))).toMatchObject({ ok: false });
    expect(
      store.importJson(JSON.stringify({ format: 'capylang-srs', version: 99, events: [] })),
    ).toMatchObject({ ok: false });
    expect(store.getSnapshot().events).toHaveLength(1);
  });

  it('replace 모드는 가져온 파일로 통째로 교체', () => {
    const a = mkStore();
    a.store.ensureCard({ itemId: 'A', cardType: 'EXPR', source: 'u' });
    const b = mkStore();
    b.store.ensureCard({ itemId: 'B', cardType: 'EXPR', source: 'u' });
    b.store.importJson(a.store.exportJson(), 'replace');
    expect([...b.store.getSnapshot().cards.keys()]).toEqual(['A']);
  });

  it('손상된 저장 데이터는 지우지 않고 보관한 뒤 새로 시작하며 안내문을 낸다', () => {
    const adapter = createMemoryAdapter('{broken');
    const store = createSrsStore({ storage: adapter });
    expect(adapter.backups).toEqual(['{broken']);
    expect(store.getSnapshot().loadWarning).toContain('원본은 따로 보관');
    expect(store.getSnapshot().events).toHaveLength(0);
  });

  it('저장소 쓰기가 실패하면 persistent=false 로 알린다(데이터는 이번 세션 유지)', () => {
    const fake = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    } as unknown as Storage;
    const store = createSrsStore({ storage: createLocalStorageAdapter('k', fake) });
    store.ensureCard({ itemId: 'A', cardType: 'EXPR', source: 'u' });
    expect(store.getSnapshot().persistent).toBe(false);
    expect(store.getSnapshot().cards.size).toBe(1);
  });

  it('localStorage 어댑터는 실제 Storage 객체로 읽고 쓴다', () => {
    const mem = new Map<string, string>();
    const fake = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    } as unknown as Storage;
    const ad = createLocalStorageAdapter('x', fake);
    expect(ad.write('hello')).toBe(true);
    expect(ad.read()).toBe('hello');
  });
});

// ---------- 병합 ----------
describe('병합 (SR-T28~T34)', () => {
  /** 두 기기가 공유하는 접두: 카드 X가 11-12 도래 stage 2 */
  function shared(): SrsEvent[] {
    resetIds();
    const x = createEv('X', seoul('2026-11-01 12:00'));
    const e1 = reviewEv('X', 'good', seoul('2026-11-01 12:06')); // s0 due 11-02
    const e2 = reviewEv('X', 'good', seoul('2026-11-02 12:00')); // s1 due 11-05
    const e3 = reviewEv('X', 'good', seoul('2026-11-05 12:00')); // s2 due 11-12
    return [x, e1, e2, e3];
  }

  it('가정 확인: 공유 접두 끝에서 stage 2, due 11-12', () => {
    const c = replayCards(shared()).get('X')!;
    expect([c.stage, c.dueDay]).toEqual([2, '2026-11-12']);
  });

  it('SR-T29 9.2 반례: 노트북의 11-10 "다시"가 묻히지 않고 stage 1, due 11-15', () => {
    const base = shared();
    const phone = [...base, reviewEv('X', 'good', seoul('2026-11-12 12:00'))];
    // 노트북: 11-10 다시 -> 재학습 기억함
    const laptop = [
      ...base,
      reviewEv('X', 'again', seoul('2026-11-10 12:00')),
      reviewEv('X', 'good', seoul('2026-11-10 12:11')),
    ];
    // 최근 우선만 쓰면 phone 상태(stage 3, 11-26)
    const phoneOnly = replayCards(phone).get('X')!;
    expect([phoneOnly.stage, phoneOnly.dueDay]).toEqual([3, '2026-11-26']);
    const merged = mergeSrs(phone, laptop);
    const c = merged.cards.get('X')!;
    expect([c.stage, c.dueDay, c.lapseCount]).toEqual([1, '2026-11-15', 1]);
    // 순서를 바꿔 합쳐도 같은 결과
    expect(mergeSrs(laptop, phone).cards.get('X')).toEqual(c);
  });

  it('SR-T28 카드가 한쪽에만 있으면 그대로, 중복 없음', () => {
    const a = shared();
    const m = mergeSrs(a, []);
    expect(m.cards.get('X')).toEqual(replayCards(a).get('X'));
    expect(m.events).toHaveLength(a.length);
    const m2 = mergeSrs(a, a);
    expect(m2.events).toHaveLength(a.length); // SR-T31 같은 event_id 양쪽에 있어도 1건
    expect(m2.cards.get('X')).toEqual(replayCards(a).get('X'));
  });

  it('SR-T32 algoVersion이 다르면 R4: 최근 복습 쪽, 같으면 낮은 stage', () => {
    resetIds();
    const a = [
      createEv('Y', seoul('2026-11-01 12:00')),
      reviewEv('Y', 'good', seoul('2026-11-01 12:06')),
    ];
    const bCreate = createEv('Y', seoul('2026-11-01 12:00'));
    const b = [
      { ...bCreate, algoVersion: 2 } as SrsEvent,
      reviewEv('Y', 'easy', seoul('2026-11-03 12:00'), 'Asia/Seoul', 2),
    ];
    const m = mergeSrs(a, b);
    expect(m.r4Items).toEqual(['Y']);
    expect(m.cards.get('Y')).toEqual(replayCards(b).get('Y')); // b가 더 최근 복습
  });

  it('SR-T34 병합 후 오늘 복습 수는 합친 로그에서 다시 계산(이중 계산 없음)', () => {
    resetIds();
    const mk = (id: string) => [createEv(id, seoul('2026-11-01 12:00'), 'review0')];
    const devA = [...mk('P'), ...mk('Q'), reviewEv('P', 'good', seoul('2026-11-18 09:00'))];
    const devB = [
      ...devA.slice(0, 2), // 같은 create 이벤트(공유)
      reviewEv('P', 'good', seoul('2026-11-18 20:00')), // 다른 기기에서 같은 카드
      reviewEv('Q', 'good', seoul('2026-11-18 20:05')),
    ];
    const m = mergeSrs(devA, devB);
    const r = replay(m.events);
    const p = planDay({
      cards: r.cards,
      outcomes: r.outcomes,
      settings: defaultSettings(),
      now: seoul('2026-11-18 21:00'),
      tz: 'Asia/Seoul',
    });
    expect(p.counts.reviewedToday).toBe(2); // P, Q 각각 1
    expect(r.cards.get('P')!.reviewCount).toBe(1); // 하루 1회 승급
  });
});

describe('파일 검증', () => {
  it('설정이 없어도 기본값으로 읽는다', () => {
    const r = parseSrsJson(JSON.stringify({ format: 'capylang-srs', version: 1, events: [] }));
    expect(r.ok && r.data.settings.reviewCap).toBe(40);
  });
});

describe('G-4 버튼별 다음 복습 미리 보기', () => {
  it('미리 보기 값이 실제로 누른 뒤의 일정과 같다', () => {
    const { store, at } = mkStore('2026-11-18 21:00');
    store.ensureCard({ itemId: 'P1', cardType: 'WORD', source: 't' });
    // LEARNING: 다시=10분, 어려움·기억함=1일, 쉬움=3일
    expect(store.preview('P1')).toEqual({
      again: { kind: 'minutes', n: 10 },
      hard: { kind: 'days', n: 1 },
      good: { kind: 'days', n: 1 },
      easy: { kind: 'days', n: 3 },
    });
    store.review('P1', 'good');
    expect(store.getSnapshot().cards.get('P1')!.dueDay).toBe('2026-11-19');
    // 다음 날 REVIEW stage 0: 어려움 1일, 기억함 3일, 쉬움 7일
    at('2026-11-19 21:00');
    const p = store.preview('P1')!;
    expect(p).toEqual({
      again: { kind: 'minutes', n: 10 },
      hard: { kind: 'days', n: 1 },
      good: { kind: 'days', n: 3 },
      easy: { kind: 'days', n: 7 },
    });
    store.review('P1', 'good');
    expect(store.getSnapshot().cards.get('P1')!.dueDay).toBe(addDays('2026-11-19', 3));
    // 같은 학습일 두 번째 평가는 일정이 바뀌지 않음(다시만 반영)
    expect(store.preview('P1')!.good).toEqual({ kind: 'same' });
    expect(store.preview('P1')!.again).toEqual({ kind: 'minutes', n: 10 });
  });

  it('표시 문구', () => {
    expect(nextDueLabel({ kind: 'minutes', n: 10 })).toBe('10분 뒤');
    expect(nextDueLabel({ kind: 'days', n: 1 })).toBe('내일');
    expect(nextDueLabel({ kind: 'days', n: 14 })).toBe('14일 뒤');
    expect(nextDueLabel({ kind: 'days', n: 60 })).toBe('2개월 뒤');
    expect(nextDueLabel({ kind: 'same' })).toBe('오늘은 그대로');
  });

  it('대기 카드와 없는 카드는 null', () => {
    const { store } = mkStore();
    expect(store.preview('none')).toBeNull();
    store.ensureCard({ itemId: 'Q', cardType: 'WORD', source: 't' });
    store.suspend('Q', 'user');
    expect(store.preview('Q')).toBeNull();
  });
});

describe('같은 ms 이벤트 순서', () => {
  it('시계가 멈춰 있고 eventId 가 거꾸로여도 쓴 순서대로 적용된다', () => {
    const ids = ['z', 'y', 'x'];
    const t = seoul('2026-11-24 21:00');
    const store = createSrsStore({
      storage: createMemoryAdapter(),
      now: () => t,
      tz: () => 'Asia/Seoul',
      newId: () => ids.shift()!,
    });
    store.ensureCard({ itemId: 'C', cardType: 'WORD', source: 't' });
    store.suspend('C', 'user');
    store.resume('C');
    expect(store.getSnapshot().cards.get('C')!.state).toBe('LEARNING');
    const ats = store.getSnapshot().events.map((e) => e.at);
    expect(new Set(ats).size).toBe(3);
  });
});
