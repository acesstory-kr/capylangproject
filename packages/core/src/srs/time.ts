import { DAY_BOUNDARY_HOUR } from './constants';
import type { StudyDay } from './types';

/**
 * 기기 시간대 이름. Intl 을 못 쓰거나 값이 없으면 UTC 오프셋 표기('UTC+09:00')로 대체한다(SR-T39).
 * 계산할 때마다 새로 읽는다(저장값을 쓰지 않음).
 */
export function resolveTimezone(now: Date = new Date()): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) return tz;
  } catch {
    /* 아래 대체 */
  }
  return offsetTimezoneName(now);
}

export function offsetTimezoneName(now: Date): string {
  const off = -now.getTimezoneOffset(); // 분, 동쪽이 +
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  return `UTC${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}

function parseOffset(tz: string): number | null {
  const m = /^UTC([+-])(\d{2}):(\d{2})$/.exec(tz);
  if (!m) return null;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function formatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

/** 시간대의 벽시계 날짜와 시(hour). */
export function wallClock(date: Date, tz: string): { day: StudyDay; hour: number } {
  const off = parseOffset(tz);
  if (off !== null) {
    const d = new Date(date.getTime() + off * 60000);
    return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
  }
  const parts = formatter(tz).formatToParts(date);
  const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? '';
  return { day: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) % 24 };
}

/**
 * 학습일: 벽시계 시(hour) < 경계이면 전날. UTC에서 시간을 빼는 방식이 아니라 벽시계 시를 비교하므로
 * 서머타임으로 하루가 23/25시간이어도 결과가 같다(3.2).
 */
export function studyDayOf(
  date: Date,
  tz: string,
  boundaryHour: number = DAY_BOUNDARY_HOUR,
): StudyDay {
  const { day, hour } = wallClock(date, tz);
  return hour < boundaryHour ? addDays(day, -1) : day;
}

/** 달력 날짜 더하기(서머타임·윤일 무관) */
export function addDays(day: StudyDay, n: number): StudyDay {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function maxDay(a: StudyDay, b: StudyDay): StudyDay {
  return a >= b ? a : b;
}

export function addMinutesIso(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60000).toISOString();
}
