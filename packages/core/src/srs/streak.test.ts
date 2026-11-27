import { describe, expect, it } from 'vitest';
import { reviewDays, streakCheer, streakOf } from './streak';
import type { SrsEvent } from './types';

const days = (...d: string[]) => new Set(d);

describe('연속 복습 (G-3)', () => {
  it('이틀 연속이면 2일째, 오늘 아직이면 어제까지 센다', () => {
    expect(streakOf(days('2026-11-23', '2026-11-24'), '2026-11-24')).toEqual({
      current: 2,
      best: 2,
      doneToday: true,
    });
    expect(streakOf(days('2026-11-23'), '2026-11-24')).toEqual({
      current: 1,
      best: 1,
      doneToday: false,
    });
  });
  it('하루 빠지면 0부터. 최고 기록은 남는다', () => {
    const d = days('2026-11-18', '2026-11-19', '2026-11-20', '2026-11-22');
    expect(streakOf(d, '2026-11-24')).toEqual({ current: 0, best: 3, doneToday: false });
  });
  it('review 이벤트의 학습일만 센다(카드 만들기는 아님)', () => {
    const ev = (type: string, studyDay: string) => ({ type, studyDay }) as unknown as SrsEvent;
    expect([...reviewDays([ev('create', 'a'), ev('review', 'b'), ev('review', 'b')])]).toEqual([
      'b',
    ]);
  });
  it('기념일 문구', () => {
    expect(streakCheer({ current: 7, best: 7, doneToday: true })).toContain('7일 연속');
    expect(streakCheer({ current: 1, best: 1, doneToday: true })).toBe(
      '오늘 복습 끝! 내일 또 만나요',
    );
  });
});
