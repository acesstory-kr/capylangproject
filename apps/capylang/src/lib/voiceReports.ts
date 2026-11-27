import { useSyncExternalStore } from 'react';
import { VOICE_IDS, VOICE_LABEL, type VoiceId } from '@capylang/core';

/** "음성이 이상해요" 메모. 이 기기 브라우저(localStorage)에만 저장하고 어디로도 보내지 않는다 */
export const REPORT_KEY = 'cl-capy-voice-reports-v1';
export const REPORT_MAX = 50;

export interface VoiceReport {
  text: string;
  gender: VoiceId;
  path: string;
}

const sameItem = (a: VoiceReport, b: VoiceReport) => a.text === b.text && a.gender === b.gender;

/** 새 항목을 맨 앞에 넣는다. 같은 문장·목소리는 다시 넣지 않고, 50개를 넘으면 오래된 것부터 버린다 */
export function addReport(
  list: readonly VoiceReport[],
  item: VoiceReport,
): { list: VoiceReport[]; added: boolean } {
  if (list.some((r) => sameItem(r, item))) return { list: [...list], added: false };
  return { list: [item, ...list].slice(0, REPORT_MAX), added: true };
}

/** 단체방에 붙여 넣는 글: 한 줄에 하나 "문장 · 남자 1/남자 2/여자 1/여자 2 · 페이지" */
export function formatReports(list: readonly VoiceReport[]): string {
  return list.map((r) => `${r.text} · ${VOICE_LABEL[r.gender]} · ${r.path}`).join('\n');
}

export function parseReports(raw: string | null): VoiceReport[] {
  try {
    const j: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(j)) return [];
    const out: VoiceReport[] = [];
    for (const o of j) {
      if (!o || typeof o !== 'object') continue;
      const { text, gender, path } = o as Record<string, unknown>;
      if (typeof text !== 'string' || typeof path !== 'string') continue;
      if (typeof gender !== 'string' || !VOICE_IDS.includes(gender as VoiceId)) continue;
      out.push({ text, gender: gender as VoiceId, path });
    }
    return out.slice(0, REPORT_MAX);
  } catch {
    return [];
  }
}

// ---- 브라우저 저장소 + 구독 (미리 그리기/이어받기 동안은 빈 목록) ----
const EMPTY: VoiceReport[] = [];
const listeners = new Set<() => void>();
let cacheRaw: string | null = null;
let cache: VoiceReport[] = EMPTY;

function readRaw(): string | null {
  try {
    return localStorage.getItem(REPORT_KEY);
  } catch {
    return null;
  }
}
export function getReports(): VoiceReport[] {
  const raw = readRaw();
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cache = raw ? parseReports(raw) : EMPTY;
  }
  return cache;
}
function write(list: VoiceReport[]): void {
  try {
    if (list.length) localStorage.setItem(REPORT_KEY, JSON.stringify(list));
    else localStorage.removeItem(REPORT_KEY);
  } catch {
    /* 저장 실패는 무시 */
  }
  listeners.forEach((l) => l());
}
/** 새로 표시했으면 true, 이미 표시한 문장이면 false */
export function reportVoice(item: VoiceReport): boolean {
  const r = addReport(getReports(), item);
  if (r.added) write(r.list);
  return r.added;
}
export function clearReports(): void {
  write([]);
}
function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  window.addEventListener('storage', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', cb);
  };
}
export function useVoiceReports(): VoiceReport[] {
  return useSyncExternalStore(subscribe, getReports, () => EMPTY);
}

// ---- 마지막으로 재생한 문장(화면 메모리에만, 저장하지 않음) ----
export interface Played {
  text: string;
  gender: VoiceId;
}
let lastPlayed: Played | null = null;
const playedListeners = new Set<() => void>();
export function setLastPlayed(p: Played): void {
  if (lastPlayed && lastPlayed.text === p.text && lastPlayed.gender === p.gender) return;
  lastPlayed = p;
  playedListeners.forEach((l) => l());
}
export function useLastPlayed(): Played | null {
  return useSyncExternalStore(
    (cb) => {
      playedListeners.add(cb);
      return () => playedListeners.delete(cb);
    },
    () => lastPlayed,
    () => null,
  );
}
