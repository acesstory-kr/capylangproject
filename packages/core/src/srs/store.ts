import { ALGO_VERSION, EXTRA_NEW, EXTRA_REVIEW, LEVEL_DEFAULTS, type Level } from './constants';
import { previewRatings, replay, type NextDue } from './engine';
import { defaultSettings, parseSrsJson, serializeSrs } from './exportImport';
import { mergeEvents, mergeSrs } from './merge';
import { planDay, type DayPlan } from './queue';
import { createLocalStorageAdapter, type SrsStorage } from './storage';
import { maxDay, resolveTimezone, studyDayOf } from './time';
import type {
  Card,
  CardType,
  EventOutcome,
  Rating,
  SrsData,
  SrsEvent,
  SrsSettings,
  StudyDay,
  SuspendReason,
} from './types';

export interface SrsStoreOptions {
  storage?: SrsStorage;
  now?: () => Date;
  tz?: (now: Date) => string;
  newId?: () => string;
  boundaryHour?: number;
}

export interface SrsSnapshot {
  settings: SrsSettings;
  events: readonly SrsEvent[];
  cards: ReadonlyMap<string, Card>;
  outcomes: readonly EventOutcome[];
  /** false 이면 저장소에 쓰지 못한 상태(이번 세션에만 유지). 내보내기를 권한다. */
  persistent: boolean;
  /** 저장된 데이터가 손상돼 원본을 따로 보관하고 새로 시작했으면 안내문 */
  loadWarning: string | null;
}

export type ImportResult =
  | { ok: true; added: number; totalEvents: number; r4Items: string[] }
  | { ok: false; error: string };

export interface PlanOptions {
  visibleItemIds?: ReadonlySet<string>;
  meetingItemIds?: ReadonlySet<string>;
}

export interface SrsStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): SrsSnapshot;
  /** 카드가 없을 때만 만든다(upsert). 한도 초과면 대기(NEW_QUEUED). 이미 있으면 null */
  ensureCard(input: {
    itemId: string;
    cardType: CardType;
    source: string;
    isMeetingItem?: boolean;
  }): Card | null;
  review(
    itemId: string,
    rating: Rating,
    extra?: { displayMode?: 'recognition' | 'speaking' | 'ordering'; elapsedMs?: number },
  ): EventOutcome | null;
  /** G-4: 버튼별 다음 복습까지 남은 시간. 카드가 없거나 복습할 수 없으면 null */
  preview(itemId: string): Record<Rating, NextDue> | null;
  suspend(itemId: string, reason: SuspendReason): void;
  resume(itemId: string): void;
  plan(opts?: PlanOptions): DayPlan;
  /** plan().toIntroduce 의 대기 카드를 소개(LEARNING)한다. 소개한 ID 목록 */
  introduceToday(opts?: PlanOptions): string[];
  setLevel(level: Level): void;
  setLimits(limits: { newPerDay?: number; reviewCap?: number }): void;
  /** "오늘 더 하기": 오늘만 복습 +20, 신규 +5 */
  addExtraToday(): void;
  exportJson(): string;
  importJson(json: string, mode?: 'merge' | 'replace'): ImportResult;
  /** 현재 학습일(경계 적용) */
  today(): StudyDay;
}

function defaultNewId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

export function createSrsStore(opts: SrsStoreOptions = {}): SrsStore {
  const storage = opts.storage ?? createLocalStorageAdapter();
  const now = opts.now ?? (() => new Date());
  const tzOf = opts.tz ?? ((d: Date) => resolveTimezone(d));
  const newId = opts.newId ?? defaultNewId;
  const boundary = opts.boundaryHour;

  let data: SrsData = { settings: defaultSettings(), events: [] };
  let persistent = true;
  let loadWarning: string | null = null;

  const raw = storage.read();
  if (raw !== null) {
    const parsed = parseSrsJson(raw);
    if (parsed.ok) data = parsed.data;
    else {
      storage.backup(raw); // 손상 데이터는 지우지 않고 보관
      loadWarning = `저장된 복습 기록을 읽지 못해 새로 시작했어요. 원본은 따로 보관돼 있어요. (${parsed.error})`;
    }
  }

  const listeners = new Set<() => void>();
  let snap: SrsSnapshot | null = null;

  function snapshot(): SrsSnapshot {
    if (!snap) {
      const r = replay(data.events);
      snap = {
        settings: data.settings,
        events: data.events,
        cards: r.cards,
        outcomes: r.outcomes,
        persistent,
        loadWarning,
      };
    }
    return snap;
  }

  function commit(next: SrsData): void {
    data = next;
    persistent = storage.write(serializeSrs(data));
    snap = null;
    listeners.forEach((l) => l());
  }

  function base(itemId: string, floorDay?: StudyDay) {
    const d = now();
    const tz = tzOf(d);
    let studyDay = studyDayOf(d, tz, boundary);
    if (floorDay) studyDay = maxDay(studyDay, floorDay); // 3.2-4 단조 보정
    // 같은 카드의 이전 이벤트보다 반드시 뒤(1ms 이상)에 둔다: 시계가 과거로 돌아가거나 같은 ms 에
    // 두 번 쓰면, 재생 정렬이 무작위 eventId 로 순서를 정해 앞 이벤트가 뒤로 갈 수 있다(재생 순서 보호)
    let atMs = d.getTime();
    for (const ev of data.events)
      if (ev.itemId === itemId) atMs = Math.max(atMs, Date.parse(ev.at) + 1);
    const at = new Date(atMs).toISOString();
    return { eventId: newId(), itemId, at, studyDay, tz, algoVersion: ALGO_VERSION };
  }

  function planNow(o?: PlanOptions): DayPlan {
    const s = snapshot();
    return planDay({
      cards: s.cards,
      outcomes: s.outcomes,
      settings: s.settings,
      now: now(),
      tz: tzOf(now()),
      boundaryHour: boundary,
      ...o,
    });
  }

  function append(ev: SrsEvent): void {
    commit({ ...data, events: [...data.events, ev] });
  }

  return {
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getSnapshot: snapshot,
    today: () => studyDayOf(now(), tzOf(now()), boundary),

    ensureCard({ itemId, cardType, source, isMeetingItem }) {
      if (snapshot().cards.has(itemId)) return null;
      const plan = planNow();
      const slots = plan.newStopped && !isMeetingItem ? 0 : plan.newSlotsLeft;
      let initial: 'learning' | 'queued' | 'review0' | 'review1';
      let countsAsNew = true;
      if (cardType === 'LSEG') {
        initial = 'review1'; // 2.3: LEARNING 건너뛰고 stage 1, +3일. 신규 한도 제외
        countsAsNew = false;
      } else if (slots > 0) initial = cardType === 'ST' ? 'review0' : 'learning';
      else initial = 'queued';
      append({ ...base(itemId), type: 'create', cardType, source, initial, countsAsNew });
      return snapshot().cards.get(itemId) ?? null;
    },

    review(itemId, rating, extra) {
      const card = snapshot().cards.get(itemId);
      if (!card) return null;
      const ev: SrsEvent = { ...base(itemId, card.lastStudyDay), type: 'review', rating, ...extra };
      append(ev);
      return snapshot().outcomes.find((o) => o.eventId === ev.eventId) ?? null;
    },

    preview(itemId) {
      const card = snapshot().cards.get(itemId);
      if (!card) return null;
      const d = now();
      return previewRatings(card, d.toISOString(), studyDayOf(d, tzOf(d), boundary));
    },

    suspend(itemId, reason) {
      const card = snapshot().cards.get(itemId);
      if (!card || card.state === 'SUSPENDED') return;
      append({ ...base(itemId, card.lastStudyDay), type: 'suspend', reason });
    },

    resume(itemId) {
      const card = snapshot().cards.get(itemId);
      if (!card || card.state !== 'SUSPENDED') return;
      append({ ...base(itemId, card.lastStudyDay), type: 'resume' });
    },

    plan: planNow,

    introduceToday(o) {
      const ids = planNow(o).toIntroduce;
      if (ids.length === 0) return [];
      const events: SrsEvent[] = ids.map((id) => {
        const card = snapshot().cards.get(id)!;
        return {
          ...base(id, card.lastStudyDay),
          type: 'introduce',
          initial: card.cardType === 'ST' ? 'review0' : 'learning',
        } as SrsEvent;
      });
      commit({ ...data, events: [...data.events, ...events] });
      return ids;
    },

    setLevel(level) {
      commit({
        ...data,
        settings: {
          ...data.settings,
          level,
          ...LEVEL_DEFAULTS[level],
          settingsUpdatedAt: now().toISOString(),
        },
      });
    },
    setLimits(limits) {
      commit({
        ...data,
        settings: { ...data.settings, ...limits, settingsUpdatedAt: now().toISOString() },
      });
    },
    addExtraToday() {
      const day = studyDayOf(now(), tzOf(now()), boundary);
      const cur =
        data.settings.extra?.day === day ? data.settings.extra : { day, review: 0, new: 0 };
      commit({
        ...data,
        settings: {
          ...data.settings,
          extra: { day, review: cur.review + EXTRA_REVIEW, new: cur.new + EXTRA_NEW },
        },
      });
    },

    exportJson: () => serializeSrs(data, now().toISOString()),

    importJson(json, mode = 'merge') {
      const parsed = parseSrsJson(json);
      if (!parsed.ok) return parsed;
      if (mode === 'replace') {
        commit(parsed.data);
        return {
          ok: true,
          added: parsed.data.events.length,
          totalEvents: parsed.data.events.length,
          r4Items: [],
        };
      }
      const before = data.events.length;
      const merged = mergeEvents(data.events, parsed.data.events);
      const r4 = mergeSrs(data.events, parsed.data.events).r4Items;
      commit({ ...data, events: merged });
      return { ok: true, added: merged.length - before, totalEvents: merged.length, r4Items: r4 };
    },
  };
}
