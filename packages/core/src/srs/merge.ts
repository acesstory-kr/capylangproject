import { replay, replayCards, sortEvents } from './engine';
import type { Card, SrsEvent } from './types';

/** R1: 로그 합집합, event_id 중복 제거. (at, eventId) 순 */
export function mergeEvents(a: readonly SrsEvent[], b: readonly SrsEvent[]): SrsEvent[] {
  const byId = new Map<string, SrsEvent>();
  for (const ev of [...a, ...b]) if (!byId.has(ev.eventId)) byId.set(ev.eventId, ev);
  return sortEvents([...byId.values()]);
}

export interface MergeResult {
  events: SrsEvent[];
  cards: Map<string, Card>;
  /** 양쪽에 있고 algoVersion 이 달라 R4(최근 우선)로 처리한 항목 */
  r4Items: string[];
}

/**
 * 9.3 병합.
 * R2 한쪽에만 있는 카드는 그대로, R3 양쪽 + 같은 algoVersion 이면 합친 로그 재생,
 * R4 algoVersion 이 다르면 마지막 복습이 더 최근인 쪽(같으면 stage 낮은 쪽).
 */
export function mergeSrs(a: readonly SrsEvent[], b: readonly SrsEvent[]): MergeResult {
  const events = mergeEvents(a, b);
  const merged = replayCards(events);
  const ra = replayCards(a);
  const rb = replayCards(b);
  const versions = new Map<string, Set<number>>();
  for (const ev of events) {
    const s = versions.get(ev.itemId) ?? new Set<number>();
    s.add(ev.algoVersion);
    versions.set(ev.itemId, s);
  }
  const r4Items: string[] = [];
  const cards = new Map(merged);
  for (const [id, set] of versions) {
    const ca = ra.get(id);
    const cb = rb.get(id);
    if (ca && cb && set.size > 1) {
      r4Items.push(id);
      cards.set(id, pickR4(ca, cb));
    }
  }
  return { events, cards, r4Items: r4Items.sort() };
}

function pickR4(a: Card, b: Card): Card {
  const ta = a.lastReviewedAt ?? a.createdAt;
  const tb = b.lastReviewedAt ?? b.createdAt;
  if (ta !== tb) return ta > tb ? a : b;
  return a.stage <= b.stage ? a : b;
}

export { replay };
