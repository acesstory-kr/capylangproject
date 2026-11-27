// 마지막으로 연 회차(이 브라우저에만). 홈의 '이어서 하기'가 쓴다.
const KEY = 'cl-capy-last-session-v1';

export interface LastSession {
  ep: number;
  no: number;
}

export function saveLastSession(s: LastSession): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 저장이 막힌 브라우저: 이어서 하기만 빠진다 */
  }
}

export function readLastSession(): LastSession | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<LastSession> | null;
    return v && Number.isInteger(v.ep) && Number.isInteger(v.no) ? (v as LastSession) : null;
  } catch {
    return null;
  }
}
