import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { srs, type HskWord } from '@capylang/core';
import { validateHsk, squash } from './validate';
import {
  generateQuiz,
  isCorrect,
  shuffle,
  QUIZ_KINDS,
  SRS_KIND_OF,
  type ChoiceQuestion,
} from './quiz';
import { createProgressStore, HSK_PROGRESS_KEY } from './progress';
import {
  cardId,
  dueCardIds,
  ensureLimits,
  parseCardId,
  rate,
  rateWord,
  touchWord,
  visibleCardIds,
} from './srsBridge';
import { highlightSegments } from './highlight';
import { buildPairs } from './pairs';

const raw: unknown = JSON.parse(
  readFileSync(
    new URL('../../../../tests/fixtures/hsk/hsk4_sample.fixture.json', import.meta.url),
    'utf8',
  ),
);
const data = validateHsk(raw)!;

/** 고정 난수(재현용) */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('로더 검증', () => {
  it('fixture 20단어·대화 3개가 모두 통과하고 경고가 없다', () => {
    expect(data.words).toHaveLength(20);
    expect(data.dialogs).toHaveLength(3);
    expect(data.warnings).toEqual([]);
  });

  it('모양이 틀린 단어는 건너뛰고 경고한다', () => {
    const r = JSON.parse(JSON.stringify(raw)) as { words: Record<string, unknown>[] };
    delete r.words[0]!.hanzi; // 필수 값 없음
    r.words[1]!.examples = []; // 예문 없음
    r.words[2] = 'x' as unknown as Record<string, unknown>;
    const v = validateHsk(r)!;
    expect(v.words).toHaveLength(17);
    expect(v.warnings.filter((w) => w.includes('건너뜀')).length).toBeGreaterThanOrEqual(3);
  });

  it('틀린 빈칸·문장 완성 문제는 그 문제만 버리고 단어는 남긴다', () => {
    const r = JSON.parse(JSON.stringify(raw)) as { words: HskWord[] };
    r.words[0]!.quiz.cloze[0]!.choices = ['가', '나', '다', '라']; // 정답이 보기에 없음
    r.words[0]!.quiz.complete[0]!.chunks = ['전혀', '다른']; // 정답과 글자가 다름
    const v = validateHsk(r)!;
    expect(v.words).toHaveLength(20);
    expect(v.words[0]!.quiz.cloze).toHaveLength(1);
    expect(v.words[0]!.quiz.complete).toHaveLength(0);
    expect(v.warnings).toHaveLength(2);
  });

  it('최상위 모양이 틀리면 null(준비 중)', () => {
    expect(validateHsk(null)).toBeNull();
    expect(validateHsk({ words: 'x' })).toBeNull();
    expect(validateHsk({ words: [] })!.words).toEqual([]);
  });

  it('대화 줄의 모르는 단어 ID는 경고만 한다', () => {
    const r = JSON.parse(JSON.stringify(raw)) as { dialogs: { lines: { wordIds: string[] }[] }[] };
    r.dialogs[0]!.lines[0]!.wordIds = ['HSK4-9999'];
    expect(validateHsk(r)!.warnings.some((w) => w.includes('HSK4-9999'))).toBe(true);
  });
});

describe('테스트 문제 만들기', () => {
  it('10문제·서로 다른 단어·5종이 2개씩 섞인다', () => {
    const qs = generateQuiz(data.words, { rng: seeded(1) });
    expect(qs).toHaveLength(10);
    expect(new Set(qs.map((q) => q.wordId)).size).toBe(10);
    for (const k of QUIZ_KINDS) expect(qs.filter((q) => q.kind === k)).toHaveLength(2);
  });

  it('선택형은 보기 4개·정답 포함·중복 없음, 정답은 단어 데이터와 같다', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const q of generateQuiz(data.words, { rng: seeded(seed) })) {
        if (q.kind === 'complete') continue;
        const w = data.words.find((x) => x.id === q.wordId)!;
        expect(q.choices).toHaveLength(4);
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices).toContain(q.answer);
        if (q.kind === 'zh2ko') expect(q.answer).toBe(w.ko);
        else expect(q.answer).toBe(w.hanzi);
      }
    }
  });

  it('문장 완성: 조각을 정답 순서로 이으면 맞고 다른 순서는 틀린다', () => {
    const q = generateQuiz(data.words, { rng: seeded(3), size: 20 }).find(
      (x) => x.kind === 'complete',
    )!;
    if (q.kind !== 'complete') throw new Error('문장 완성 없음');
    const w = data.words.find((x) => x.id === q.wordId)!;
    const right = w.quiz.complete[0]!.chunks;
    expect(isCorrect(q, right)).toBe(true);
    expect(isCorrect(q, [...right].reverse())).toBe(false);
    expect([...q.tiles].sort()).toEqual([...right].sort());
  });

  it('같은 난수면 같은 문제, 선택형 판정', () => {
    const a = generateQuiz(data.words, { rng: seeded(9) });
    expect(generateQuiz(data.words, { rng: seeded(9) })).toEqual(a);
    const c = a.find((q): q is ChoiceQuestion => q.kind !== 'complete')!;
    expect(isCorrect(c, c.answer)).toBe(true);
    expect(
      isCorrect(
        c,
        c.choices.find((x) => x !== c.answer)!,
      ),
    ).toBe(false);
  });

  it('오답만 다시: 지정한 단어로만 만든다', () => {
    const ids = ['HSK4-0003', 'HSK4-0007', 'HSK4-0012'];
    const qs = generateQuiz(data.words, { onlyWordIds: ids, rng: seeded(4) });
    expect(qs.map((q) => q.wordId).sort()).toEqual(ids);
    // 보기용 오답은 전체 단어에서 고르므로 보기 4개
    for (const q of qs) if (q.kind !== 'complete') expect(q.choices).toHaveLength(4);
  });

  it('빈칸·문장 완성이 없는 단어도 다른 종류로 낸다', () => {
    const plain = data.words.map((w) => ({ ...w, quiz: { cloze: [], complete: [] } }));
    const qs = generateQuiz(plain, { rng: seeded(5) });
    expect(qs).toHaveLength(10);
    expect(qs.every((q) => ['zh2ko', 'ko2zh', 'listen'].includes(q.kind))).toBe(true);
  });

  it('shuffle 은 원본을 바꾸지 않는다', () => {
    const src = [1, 2, 3, 4, 5];
    expect(shuffle(src, seeded(2)).sort()).toEqual(src);
    expect(src).toEqual([1, 2, 3, 4, 5]);
  });

  it('빈칸·문장 완성은 복습 카드의 한→중 방향으로 센다', () => {
    expect(SRS_KIND_OF.cloze).toBe('ko2zh');
    expect(SRS_KIND_OF.complete).toBe('ko2zh');
    expect(squash('我们，先 商量。')).toBe('我们先商量');
  });
});

describe('오답 수집·진도 저장', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return {
      m,
      kv: {
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => void m.set(k, v),
      },
    };
  };

  it('틀리면 모이고, 맞히면 빠지고, 새로 열어도 남아 있다', () => {
    const { m, kv } = mem();
    const p = createProgressStore(kv);
    p.recordAnswer('A', false);
    p.recordAnswer('B', false);
    p.recordAnswer('A', false); // 중복 없음
    expect(p.get().wrong).toEqual(['A', 'B']);
    p.recordAnswer('A', true);
    expect(p.get().wrong).toEqual(['B']);
    p.mark('B', 'unknown');
    p.recordTest(7, 10, new Date('2026-11-20T00:00:00Z'));
    expect(m.has(HSK_PROGRESS_KEY)).toBe(true);
    const again = createProgressStore(kv).get();
    expect(again.wrong).toEqual(['B']);
    expect(again.marks).toEqual({ B: 'unknown' });
    expect(again.lastTest).toEqual({ score: 7, total: 10, at: '2026-11-20T00:00:00.000Z' });
  });

  it('깨진 저장값은 빈 진도로 시작한다', () => {
    const { kv } = mem();
    kv.setItem(HSK_PROGRESS_KEY, '{망가짐');
    expect(createProgressStore(kv).get().wrong).toEqual([]);
    expect(createProgressStore(null).get().marks).toEqual({});
  });
});

describe('SRS 연결(core srs 엔진, 새벽 6시 기준)', () => {
  // 한국 시간 기준 시각을 만든다
  const kst = (s: string) => new Date(`${s}+09:00`);
  function setup(start: string) {
    let now = kst(start);
    let n = 0;
    const store = srs.createSrsStore({
      storage: srs.createMemoryAdapter(),
      now: () => now,
      tz: () => 'Asia/Seoul',
      newId: () => `e${++n}`,
    });
    ensureLimits(store);
    return { store, at: (s: string) => void (now = kst(s)) };
  }
  const ids = data.words.map((w) => w.id);

  it('단어를 만나면 3방향 카드가 생기고 학습 중이 된다', () => {
    const { store } = setup('2026-11-20T10:00:00');
    touchWord(store, 'HSK4-0001');
    touchWord(store, 'HSK4-0001'); // 두 번 불러도 한 번만
    const cards = [...store.getSnapshot().cards.keys()].sort();
    expect(cards).toEqual(
      ['zh2ko', 'ko2zh', 'listen'].map((k) => cardId('HSK4-0001', k as 'zh2ko')).sort(),
    );
    expect(parseCardId(cards[0]!)?.wordId).toBe('HSK4-0001');
    expect(parseCardId('깨진')).toBeNull();
  });

  it('하루 신규 한도를 넉넉히 둬서 20단어 x 3방향이 모두 바로 학습에 들어간다', () => {
    const { store } = setup('2026-11-20T10:00:00');
    for (const id of ids) touchWord(store, id);
    const states = [...store.getSnapshot().cards.values()].map((c) => c.state);
    expect(states).toHaveLength(60);
    expect(states.every((s) => s === 'LEARNING')).toBe(true);
  });

  it('맞히면 다음 날 새벽 6시부터, 틀리면 10분 뒤에 복습 목록에 나온다', () => {
    const { store, at } = setup('2026-11-20T10:00:00');
    const vis = visibleCardIds(ids);
    rate(store, 'HSK4-0001', 'zh2ko', true);
    rate(store, 'HSK4-0002', 'zh2ko', false);
    expect(dueCardIds(store, vis)).toEqual([]); // 방금: 아직 없음
    at('2026-11-20T10:11:00');
    expect(dueCardIds(store, vis)).toContain(cardId('HSK4-0002', 'zh2ko'));
    expect(dueCardIds(store, vis)).not.toContain(cardId('HSK4-0001', 'zh2ko'));
    at('2026-11-21T05:30:00'); // 아직 20일(새벽 6시 전)
    expect(dueCardIds(store, vis)).not.toContain(cardId('HSK4-0001', 'zh2ko'));
    at('2026-11-21T06:00:00');
    expect(dueCardIds(store, vis)).toContain(cardId('HSK4-0001', 'zh2ko'));
  });

  it('복습에서 알아요를 누르면 목록에서 빠지고, 단어 단위 평가는 3방향에 적용된다', () => {
    const { store, at } = setup('2026-11-20T10:00:00');
    const vis = visibleCardIds(ids);
    rateWord(store, 'HSK4-0005', true);
    at('2026-11-21T08:00:00');
    expect(dueCardIds(store, vis)).toHaveLength(3);
    rateWord(store, 'HSK4-0005', true);
    expect(dueCardIds(store, vis)).toHaveLength(0);
  });

  it('목록에 없는 카드(숨긴 단어)는 오늘 복습에 나오지 않는다', () => {
    const { store, at } = setup('2026-11-20T10:00:00');
    rateWord(store, 'HSK4-0001', true);
    at('2026-11-21T08:00:00');
    expect(dueCardIds(store, visibleCardIds(['HSK4-0002']))).toEqual([]);
  });
});

describe('실전 대화 단어 강조·비슷한 말 쌍', () => {
  it('역할은 { role, name, ko } 모양도 읽고 대사의 role 과 이어진다', () => {
    const r = JSON.parse(JSON.stringify(raw)) as { dialogs: { roles: unknown[] }[] };
    r.dialogs[0]!.roles = [
      { role: 'A', name: '小周', ko: '신입 직원' },
      { role: 'B', name: '陈姐', ko: '선배 동료' },
    ];
    const d = validateHsk(r)!.dialogs[0]!;
    expect(d.roles).toEqual([
      { id: 'A', name: '小周', desc: '신입 직원' },
      { id: 'B', name: '陈姐', desc: '선배 동료' },
    ]);
    expect(d.lines.every((l) => d.roles.some((x) => x.id === l.role))).toBe(true);
  });

  it('쓰인 단어를 겹치지 않게 표시하고 못 찾은 단어는 건너뛴다', () => {
    expect(highlightSegments('我应该准时到的，请原谅我。', ['准时', '原谅', '없는말'])).toEqual([
      { text: '我应该', hit: false },
      { text: '准时', hit: true },
      { text: '到的，请', hit: false },
      { text: '原谅', hit: true },
      { text: '我。', hit: false },
    ]);
    expect(highlightSegments('你好', [])).toEqual([{ text: '你好', hit: false }]);
  });

  it('fixture 대화는 모든 wordIds 의 한자가 줄 안에 있다(강조 가능)', () => {
    for (const d of data.dialogs)
      for (const l of d.lines)
        for (const id of l.wordIds)
          expect(l.zh).toContain(data.words.find((w) => w.id === id)!.hanzi);
  });

  it('양쪽에 적힌 비슷한 말(适合↔合适)은 한 쌍으로 합친다', () => {
    const pairs = buildPairs(data.words);
    expect(pairs).toHaveLength(3);
    expect(pairs.map((p) => p.key).sort()).toEqual(['合适|适合', '抱歉|道歉', '准时|按时'].sort());
  });
});
