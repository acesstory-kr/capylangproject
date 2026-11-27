// G-3(D-071): 연속 복습 기록. 따로 저장하지 않고 복습 로그(review 이벤트의 학습일)에서 계산한다.
import { addDays } from './time';
import type { SrsEvent, StudyDay } from './types';

export interface Streak {
  /** 오늘(또는 어제)까지 끊기지 않고 이어진 날 수. 어제도 오늘도 안 했으면 0 */
  current: number;
  best: number;
  /** 오늘 이미 복습했는지(아니면 오늘 하면 current + 1) */
  doneToday: boolean;
}

/** 평가(review)를 한 번이라도 한 학습일 */
export function reviewDays(events: readonly SrsEvent[]): Set<StudyDay> {
  const s = new Set<StudyDay>();
  for (const e of events) if (e.type === 'review') s.add(e.studyDay);
  return s;
}

export function streakOf(days: ReadonlySet<StudyDay>, today: StudyDay): Streak {
  const doneToday = days.has(today);
  let current = 0;
  for (let d = doneToday ? today : addDays(today, -1); days.has(d); d = addDays(d, -1)) current++;
  let best = 0;
  for (const d of days) {
    if (days.has(addDays(d, -1))) continue; // 연속 구간의 첫날에서만 센다
    let n = 0;
    for (let x = d; days.has(x); x = addDays(x, 1)) n++;
    best = Math.max(best, n);
  }
  return { current, best, doneToday };
}

const MILESTONES = [3, 7, 14, 30, 50, 100] as const;

/** 복습을 마친 화면의 카피바라 한마디 */
export function streakCheer(s: Streak): string {
  if (s.current <= 1) return '오늘 복습 끝! 내일 또 만나요';
  if ((MILESTONES as readonly number[]).includes(s.current))
    return `🔥 ${s.current}일 연속! 대단해요, 귀가 확실히 열리고 있어요`;
  return `🔥 ${s.current}일째 연속 복습! 수고했어요`;
}
