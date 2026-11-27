/** 초 -> "m:ss" 또는 "h:mm:ss" */
export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** 길이(초) -> "약 14분" (1분 미만은 "약 1분") */
export const approxMinutes = (sec: number): string => `약 ${Math.max(1, Math.round(sec / 60))}분`;
