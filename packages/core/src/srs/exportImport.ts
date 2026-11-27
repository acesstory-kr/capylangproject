import { LEVEL_DEFAULTS } from './constants';
import type { SrsData, SrsEvent, SrsSettings } from './types';

export const EXPORT_FORMAT = 'capylang-srs';
export const EXPORT_VERSION = 1;

export function defaultSettings(): SrsSettings {
  return { level: 'beginner', ...LEVEL_DEFAULTS.beginner, extra: null, settingsUpdatedAt: null };
}

const RATINGS = ['again', 'hard', 'good', 'easy'];
const CARD_TYPES = ['EXPR', 'WORD', 'RP', 'ST', 'PAT', 'LSEG'];
const REASONS = [
  'user',
  'content_hidden',
  'content_retired',
  'video_unavailable',
  'rights_revoked',
];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
const isStr = (x: unknown): x is string => typeof x === 'string' && x.length > 0;

/** 이벤트 모양 검사. 문제 없으면 null, 있으면 사유. */
export function validateEvent(x: unknown): string | null {
  if (!isObj(x)) return '이벤트가 객체가 아닙니다';
  if (!isStr(x.eventId) || !isStr(x.itemId) || !isStr(x.tz)) return 'eventId/itemId/tz 누락';
  if (!isStr(x.at) || Number.isNaN(Date.parse(x.at))) return `at 형식 오류(${String(x.at)})`;
  if (!isStr(x.studyDay) || !DAY_RE.test(x.studyDay))
    return `studyDay 형식 오류(${String(x.studyDay)})`;
  if (typeof x.algoVersion !== 'number') return 'algoVersion 누락';
  switch (x.type) {
    case 'create':
      if (!CARD_TYPES.includes(String(x.cardType))) return 'cardType 오류';
      if (!['learning', 'queued', 'review0', 'review1'].includes(String(x.initial)))
        return 'initial 오류';
      if (typeof x.countsAsNew !== 'boolean' || typeof x.source !== 'string')
        return 'create 필드 오류';
      return null;
    case 'introduce':
      return ['learning', 'review0'].includes(String(x.initial)) ? null : 'initial 오류';
    case 'review':
      return RATINGS.includes(String(x.rating)) ? null : `rating 오류(${String(x.rating)})`;
    case 'suspend':
      return REASONS.includes(String(x.reason)) ? null : 'reason 오류';
    case 'resume':
      return null;
    default:
      return `알 수 없는 type(${String(x.type)})`;
  }
}

export function validateSettings(x: unknown): x is SrsSettings {
  return (
    isObj(x) &&
    (x.level === 'beginner' || x.level === 'intermediate') &&
    typeof x.newPerDay === 'number' &&
    typeof x.reviewCap === 'number'
  );
}

export type ParseResult = { ok: true; data: SrsData } | { ok: false; error: string };

/** 내보내기 JSON(또는 저장된 JSON)을 읽는다. 하나라도 이상하면 전체를 거부한다(부분 가져오기 없음). */
export function parseSrsJson(json: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'JSON 형식이 아닙니다' };
  }
  if (!isObj(raw) || raw.format !== EXPORT_FORMAT)
    return { ok: false, error: '캐피랑 복습 기록 파일이 아닙니다' };
  if (typeof raw.version !== 'number' || raw.version > EXPORT_VERSION) {
    return { ok: false, error: `지원하지 않는 파일 버전입니다(${String(raw.version)})` };
  }
  if (!Array.isArray(raw.events)) return { ok: false, error: 'events 가 없습니다' };
  for (let i = 0; i < raw.events.length; i++) {
    const err = validateEvent(raw.events[i]);
    if (err) return { ok: false, error: `${i + 1}번째 기록: ${err}` };
  }
  const settings = validateSettings(raw.settings)
    ? { ...defaultSettings(), ...(raw.settings as SrsSettings) }
    : defaultSettings();
  return { ok: true, data: { settings, events: raw.events as SrsEvent[] } };
}

export function serializeSrs(data: SrsData, exportedAt?: string): string {
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      ...(exportedAt ? { exportedAt } : {}),
      settings: data.settings,
      events: data.events,
    },
    null,
    2,
  );
}
