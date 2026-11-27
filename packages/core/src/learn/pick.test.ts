import { describe, expect, it } from 'vitest';
import { buildPick, cutPositions, glossOf, patternSpans, readGroups, type PickNode } from './pick';
import type { GrammarKey, LineAnalysis } from './types';

const flat = (nodes: PickNode[]): string =>
  nodes
    .map((n) =>
      n.kind === 'text'
        ? n.text
        : n.kind === 'cut'
          ? '/'
          : `[${n.no + 1}${n.name}:${n.parts.map((p) => (p.kind === 'cut' ? '/' : p.text)).join('')}]`,
    )
    .join('');

const A: LineAnalysis = {
  chunks: [
    { text: '你好', label: 'address', ko: '안녕' },
    { text: '我想要', label: 'modal', ko: '나는 원해요' },
    { text: '茶', label: 'object', ko: '차를' },
  ],
  patterns: [{ name: '想要', span: '想要', meaning: '요청', explain: '부드러운 요청' }],
};

describe('쪽집게 끊어 읽기·형광펜', () => {
  it('분석이 없으면 글자 하나', () => {
    expect(buildPick('好的。', undefined)).toEqual([{ kind: 'text', text: '好的。' }]);
    expect(glossOf(undefined, '好的。')).toBe('');
  });
  it('문장부호는 앞 덩어리에 붙고 경계는 그 뒤에서 끊는다', () => {
    // 문법 덩어리 경계(cutPositions)는 그대로, 화면의 '/' 는 읽기용 묶음 경계(buildPick)
    expect([...cutPositions('你好，我想要茶。', A.chunks)]).toEqual([3, 6]);
    expect(flat(buildPick('你好，我想要茶。', A))).toBe('你好，/我[1想要:想要]茶。');
  });
  it('형광펜 안쪽 경계도 끊고, 겹치는 패턴은 먼저 나온 것만', () => {
    const a: LineAnalysis = {
      chunks: [
        { text: '我想', label: 'subject', ko: 'a' },
        { text: '要茶', label: 'object', ko: 'b' },
      ],
      patterns: [
        { name: 'X', span: '想要', meaning: 'm', explain: 'e' },
        { name: 'Y', span: '要茶', meaning: 'm', explain: 'e' },
      ],
    };
    expect(flat(buildPick('我想要茶', a))).toBe('我[1X:想要]茶');
    expect(patternSpans('我想要茶', a.patterns).map((s) => s.name)).toEqual(['X']);
  });
  it('직독직해는 묶음 안 덩어리 뜻을 공백으로, 묶음 사이를 / 로 잇는다', () => {
    expect(glossOf(A, '你好，我想要茶。')).toBe('안녕 / 나는 원해요 차를');
    expect(glossOf(undefined, '好')).toBe('');
  });
  it('덩어리가 없고 패턴만 있으면 끊지 않고 형광펜만', () => {
    expect(flat(buildPick('我想要茶', { chunks: [], patterns: A.patterns }))).toBe(
      '我[1想要:想要]茶',
    );
  });
});

// 실제 데이터 형태(label:text 나열)로 읽기 묶음을 확인한다. '/' = 묶음 경계
const mk = (spec: string) =>
  spec.split(' ').map((p) => {
    const [label, text] = p.split(':') as [GrammarKey, string];
    return { text, label, ko: `{${text}}` };
  });
const show = (zh: string, spec: string): string => {
  const { cuts } = readGroups(zh, mk(spec));
  return [...zh].map((ch, k) => (k > 0 && cuts.has(k) ? `/${ch}` : ch)).join('');
};

describe('읽기용 묶음(readGroups)', () => {
  it.each([
    ['你去不去书店', 'subject:你 predicate:去不去 object:书店', '你去不去书店'],
    [
      '我今天心情不好',
      'subject:我 time:今天 subject:心情 adverbial:不 predicate:好',
      '我今天心情/不好',
    ],
    ['你要是不信', 'subject:你 connective:要是 adverbial:不 predicate:信', '你要是不信'],
    [
      '他不吃 我也不吃了',
      'subject:他 adverbial:不 predicate:吃 subject:我 adverbial:也 adverbial:不 predicate:吃了',
      '他不吃 /我也不吃了',
    ],
    [
      '你多久没回来了？',
      'subject:你 question:多久 adverbial:没 predicate:回来了',
      '你多久/没回来了？',
    ],
    [
      '你帮你哥把这鞋拿着吧',
      'subject:你 prep_phrase:帮你哥 prep_phrase:把这鞋 predicate:拿着 particle:吧',
      '你帮你哥/把这鞋拿着吧',
    ],
    [
      '但是你不能让别人帮你写啊',
      'connective:但是 subject:你 modal:不能 predicate:让 object:别人 prep_phrase:帮你 predicate:写 particle:啊',
      '但是你不能让别人/帮你写啊',
    ],
    ['这是我第二次', 'subject:这 predicate:是 subject:我 adverbial:第二次', '这是我第二次'],
    [
      '这么近距离地见到他',
      'adverbial:这么近距离地 predicate:见 complement_other:到 object:他',
      '这么近距离地见到他',
    ],
    [
      '原来时间真的有魔法',
      'adverbial:原来 subject:时间 adverbial:真的 predicate:有 object:魔法',
      '原来时间真的有魔法',
    ],
    [
      '这些数字跟去年的差不多，确实得换成新的',
      'subject:这些数字 prep_phrase:跟去年的 predicate:差不多 adverbial:确实 modal:得 predicate:换 complement_other:成 object:新的',
      '这些数字/跟去年的差不多，/确实得换成新的',
    ],
    [
      '大家好，欢迎收听我们的节目。今天的话题有点儿特别：心情不好的时候，你一般做什么？',
      'address:大家 predicate:好 predicate:欢迎 predicate:收听 attributive:我们的 object:节目 time:今天 attributive:的话题 adverbial:有点儿 predicate:特别 time:心情不好的时候 subject:你 adverbial:一般 predicate:做 question:什么',
      '大家好，/欢迎收听我们的节目。/今天的话题/有点儿特别：/心情不好的时候，/你一般做什么？',
    ],
  ])('%s', (zh, spec, want) => {
    expect(show(zh, spec)).toBe(want);
  });
  it('문장 끝 문장부호와 닫는 따옴표는 끊지 않고, 여는 따옴표는 뒤 묶음으로 넘어간다', () => {
    expect(show('好，“你来。”', 'predicate:好 subject:你 predicate:来')).toBe('好，/“你来。”');
  });
  it('직독직해 묶음 수는 / 경계 수와 같다', () => {
    const zh = '这些数字跟去年的差不多，确实得换成新的';
    const ch = mk(
      'subject:这些数字 prep_phrase:跟去年的 predicate:差不多 adverbial:确实 modal:得 predicate:换 complement_other:成 object:新的',
    );
    expect(glossOf({ chunks: ch, patterns: [] }, zh).split(' / ')).toEqual([
      '{这些数字}',
      '{跟去年的} {差不多}',
      '{确实} {得} {换} {成} {新的}',
    ]);
  });
  it('덩어리가 하나도 없으면 문장부호에서만 끊는다', () => {
    expect([...readGroups('你好，我来。', []).cuts]).toEqual([3]);
  });
});

describe('자막식 빈칸은 쉼표로 보인다', () => {
  it('분석 없는 줄: 빈칸 -> ，, 문장부호 뒤·영문 사이는 그대로 정리', () => {
    expect(flat(buildPick('对 就那天', undefined))).toBe('对，就那天');
    expect(flat(buildPick('那… 我给你道个歉', undefined))).toBe('那…我给你道个歉');
    expect(flat(buildPick('他说 OK 了', undefined))).toBe('他说，OK，了');
    expect(flat(buildPick('Wi Fi', undefined))).toBe('Wi Fi');
  });
  it('끊어 읽기 / 자리의 빈칸은 / 만 남는다', () => {
    const a: LineAnalysis = {
      chunks: [
        { text: '没事', label: 'predicate', ko: 'a' },
        { text: '我答应过你', label: 'predicate', ko: 'b' },
      ],
      patterns: [],
    };
    const shown = flat(buildPick('没事 我答应过你', a));
    expect(shown.replace('/', '')).toBe('没事我答应过你');
    expect(shown).toContain('/');
  });
  it('묶음 안쪽 빈칸은 쉼표', () => {
    const a: LineAnalysis = {
      chunks: [
        { text: '好了', label: 'predicate', ko: 'a' },
        { text: '吃', label: 'predicate', ko: 'b' },
      ],
      patterns: [{ name: 'P', span: '好了 吃', meaning: 'm', explain: 'e' }],
    };
    expect(flat(buildPick('好了 吃', a))).not.toContain(' ');
  });
});
