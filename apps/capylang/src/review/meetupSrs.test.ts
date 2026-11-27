import { describe, expect, it } from 'vitest';
import { srs, type MeetupEpisode, type MeetupSession } from '@capylang/core';
import { dueIds, reviewIndex, reviewItemId, toggleSaved } from './meetupSrs';

const S = (zh: string) => ({ zh, pinyin: 'py', ko: '뜻' });
const sess = (no: number, vocab: string[]): MeetupSession =>
  ({
    no,
    vocab: vocab.map((z) => ({ ...S(z), pos: '명사' })),
    collocations: [{ ...S('听清楚'), pattern: 'p', example: S('我没听清楚。') }],
    keyPatterns: [{ patterns: [{ form: '都…了' }], examples: [S('都十点了。')] }],
  }) as unknown as MeetupSession;
const EP = {
  episode: 2,
  sessions: [sess(1, ['老师', '学生']), sess(2, ['老师'])],
} as MeetupEpisode;

describe('회차 복습 항목', () => {
  it('단어·짝꿍·패턴 예문을 ID 로 모으고, 같은 화의 같은 글자는 하나', () => {
    const m = reviewIndex([EP]);
    expect([...m.keys()].sort()).toEqual(
      ['ep2:coll:听清楚', 'ep2:ex:都十点了。', 'ep2:vocab:学生', 'ep2:vocab:老师'].sort(),
    );
    expect(m.get('ep2:vocab:老师')!.where).toBe('2화 1회차 · 단어');
    expect(m.get('ep2:ex:都十点了。')!.note).toBe('都…了');
  });

  it('담기 -> 5분 뒤 복습 -> 알아요 -> 다음 날 다시', () => {
    let t = new Date('2026-11-24T12:00:00Z');
    const store = srs.createSrsStore({
      storage: srs.createMemoryAdapter(),
      now: () => t,
      tz: () => 'Asia/Seoul',
    });
    const id = reviewItemId(2, 'vocab', '老师');
    const vis = new Set([id]);
    toggleSaved(store, id);
    expect(dueIds(store, vis)).toEqual([]);
    t = new Date('2026-11-24T12:06:00Z');
    expect(dueIds(store, vis)).toEqual([id]);
    store.review(id, 'good');
    expect(dueIds(store, vis)).toEqual([]);
    t = new Date('2026-11-25T12:00:00Z');
    expect(dueIds(store, vis)).toEqual([id]);
    toggleSaved(store, id); // 빼기 = 멈춤
    expect(dueIds(store, vis)).toEqual([]);
  });
});
