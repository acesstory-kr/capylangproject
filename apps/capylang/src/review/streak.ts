// G-3(D-071): 카피랑 연속 복습 기록 = 회차 복습 + HSK 복습 로그를 합쳐 계산(따로 저장하지 않음).
import { srs } from '@capylang/core';
import { useHydrated } from '../lib/hydrated';
import { getHskSrs } from '../hsk/srsBridge';
import { getMeetupSrs } from './meetupSrs';

export function currentStreak(): srs.Streak {
  const a = getMeetupSrs();
  const b = getHskSrs();
  const days = new Set([
    ...srs.reviewDays(a.getSnapshot().events),
    ...srs.reviewDays(b.getSnapshot().events),
  ]);
  return srs.streakOf(days, a.today());
}

/** 미리 그린 화면을 이어받는 동안은 null(브라우저 저장 기록에 따라 달라지므로) */
export function useStreak(): srs.Streak | null {
  const hydrated = useHydrated();
  srs.useSrsSnapshot(getMeetupSrs());
  srs.useSrsSnapshot(getHskSrs());
  return hydrated ? currentStreak() : null;
}
