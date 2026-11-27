// HSK 데이터 검증: 모양이 틀린 항목은 건너뛰고 경고만 남긴다(앱이 멈추지 않게).
import type {
  HskCloze,
  HskCollocation,
  HskComplete,
  HskConfusable,
  HskData,
  HskDialog,
  HskDialogLine,
  HskDialogRole,
  HskMistake,
  HskSentence,
  HskWord,
} from '@capylang/core';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): string | null => (typeof x === 'string' && x.trim() !== '' ? x : null);
const strOr = (x: unknown, d = ''): string => (typeof x === 'string' ? x : d);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

/** 문장부호·공백을 뺀 비교용 글(문장 완성 정답 비교) */
export const squash = (s: string): string =>
  s.normalize('NFC').replace(/[\s，。！？、；：,.!?;:"'“”‘’（）()…—-]/g, '');

function sentence(x: unknown): HskSentence | null {
  if (!isObj(x)) return null;
  const zh = str(x.zh);
  const ko = str(x.ko);
  if (!zh || !ko) return null;
  return { zh, pinyin: strOr(x.pinyin), ko };
}

/** 항목 목록에서 올바른 것만 남기고, 버린 개수를 경고로 남긴다 */
function keep<T>(
  list: unknown,
  parse: (x: unknown) => T | null,
  what: string,
  warn: (m: string) => void,
): T[] {
  const out: T[] = [];
  arr(list).forEach((x, i) => {
    const v = parse(x);
    if (v) out.push(v);
    else warn(`${what} ${i + 1}번째 모양이 맞지 않아 건너뜀`);
  });
  return out;
}

function parseCloze(x: unknown): HskCloze | null {
  if (!isObj(x)) return null;
  const blank = str(x.zh_with_blank);
  const answer = str(x.answer);
  const ko = str(x.ko);
  const choices = arr(x.choices).filter((c): c is string => typeof c === 'string' && c !== '');
  if (!blank || !answer || !ko || choices.length < 2 || !choices.includes(answer)) return null;
  if (new Set(choices).size !== choices.length) return null;
  return { zh_with_blank: blank, answer, ko, choices };
}

function parseComplete(x: unknown): HskComplete | null {
  if (!isObj(x)) return null;
  const ko = str(x.ko);
  const answer = str(x.answer_zh);
  const chunks = arr(x.chunks).filter((c): c is string => typeof c === 'string' && c !== '');
  if (!ko || !answer || chunks.length < 2) return null;
  if (squash(chunks.join('')) !== squash(answer)) return null;
  return { ko, answer_zh: answer, answer_pinyin: strOr(x.answer_pinyin), chunks };
}

function parseConfusable(x: unknown): HskConfusable | null {
  if (!isObj(x)) return null;
  const word = str(x.word);
  const diff = str(x.diff);
  if (!word || !diff) return null;
  const examples = arr(x.examples).flatMap((e): HskSentence[] => {
    if (typeof e === 'string') return [{ zh: e, pinyin: '', ko: '' }];
    const s = isObj(e) ? sentence({ ko: '-', ...e }) : null;
    return s ? [{ ...s, ko: s.ko === '-' ? '' : s.ko }] : [];
  });
  return { word, pinyin: strOr(x.pinyin), diff, examples };
}

function parseMistake(x: unknown): HskMistake | null {
  if (!isObj(x)) return null;
  const wrong = str(x.wrong);
  const right = str(x.right);
  const why = str(x.why);
  return wrong && right && why ? { wrong, right, why } : null;
}

function parseCollocation(x: unknown): HskCollocation | null {
  const s = sentence(x);
  return s ? { ...s, type: strOr((x as Obj).type) } : null;
}

export function parseWord(x: unknown, warn: (m: string) => void): HskWord | null {
  if (!isObj(x)) return null;
  const id = str(x.id);
  const hanzi = str(x.hanzi);
  const pinyin = str(x.pinyin);
  const ko = str(x.ko);
  if (!id || !hanzi || !pinyin || !ko) return null;
  const w = (m: string) => warn(`${id}(${hanzi}): ${m}`);
  const examples = keep(x.examples, sentence, '예문', w);
  if (examples.length === 0) return null;
  const quiz = isObj(x.quiz) ? x.quiz : {};
  const lv = isObj(x.level) ? x.level : {};
  const rights = isObj(x.rights) ? x.rights : undefined;
  return {
    id,
    hanzi,
    pinyin,
    pos: strOr(x.pos),
    ko,
    level: {
      hsk2: typeof lv.hsk2 === 'number' ? lv.hsk2 : 4,
      ...(typeof lv.hsk3 === 'number' ? { hsk3: lv.hsk3 } : {}),
    },
    situation: strOr(x.situation),
    examples,
    collocations: keep(x.collocations, parseCollocation, '짝꿍 표현', w),
    confusables: keep(x.confusables, parseConfusable, '비슷한 말', w),
    mistakes: keep(x.mistakes, parseMistake, '틀리기 쉬운 예', w),
    quiz: {
      cloze: keep(quiz.cloze, parseCloze, '빈칸 문제', w),
      complete: keep(quiz.complete, parseComplete, '문장 완성 문제', w),
    },
    ...(rights ? { rights: { class: strOr(rights.class), review: strOr(rights.review) } } : {}),
  };
}

function parseRoles(x: unknown): HskDialogRole[] {
  return arr(x).flatMap((r, i): HskDialogRole[] => {
    if (typeof r === 'string' && r !== '') return [{ id: r, name: r }];
    if (isObj(r)) {
      // 데이터는 { role: 'A', name, ko } 또는 { id, name } 모양을 쓴다
      const name = str(r.name) ?? str(r.id) ?? str(r.role);
      const desc = str(r.ko) ?? str(r.desc);
      if (name) return [{ id: str(r.id) ?? str(r.role) ?? name, name, ...(desc ? { desc } : {}) }];
    }
    void i;
    return [];
  });
}

export function parseDialog(
  x: unknown,
  knownIds: ReadonlySet<string>,
  warn: (m: string) => void,
): HskDialog | null {
  if (!isObj(x)) return null;
  const id = str(x.id);
  const title = str(x.title);
  if (!id || !title) return null;
  const lines = keep(
    x.lines,
    (l): HskDialogLine | null => {
      const s = isObj(l) ? sentence(l) : null;
      const role = isObj(l) ? str(l.role) : null;
      if (!s || !role) return null;
      const wordIds = arr((l as Obj).wordIds).filter((w): w is string => typeof w === 'string');
      return { ...s, role, wordIds };
    },
    '대화 줄',
    (m) => warn(`${id}: ${m}`),
  );
  if (lines.length === 0) return null;
  for (const l of lines)
    for (const wid of l.wordIds)
      if (!knownIds.has(wid)) warn(`${id}: 모르는 단어 ID ${wid}(강조 건너뜀)`);
  let roles = parseRoles(x.roles);
  if (roles.length === 0) {
    // 역할 목록이 없으면 줄에 나온 순서로 만든다
    roles = [...new Set(lines.map((l) => l.role))].map((r) => ({ id: r, name: r }));
  }
  return { id, title, situation: strOr(x.situation), tag: strOr(x.tag), roles, lines };
}

/** 파일 전체 검증. 모양이 아예 틀리면 null(= 준비 중으로 처리) */
export function validateHsk(raw: unknown): HskData | null {
  if (!isObj(raw) || !Array.isArray(raw.words)) return null;
  const warnings: string[] = [];
  const warn = (m: string) => warnings.push(m);
  const words: HskWord[] = [];
  const seen = new Set<string>();
  raw.words.forEach((x, i) => {
    const v = parseWord(x, warn);
    if (!v) warn(`단어 ${i + 1}번째 모양이 맞지 않아 건너뜀`);
    else if (seen.has(v.id)) warn(`단어 ID 중복 ${v.id} 건너뜀`);
    else {
      seen.add(v.id);
      words.push(v);
    }
  });
  const dialogs: HskDialog[] = [];
  arr(raw.dialogs).forEach((x, i) => {
    const v = parseDialog(x, seen, warn);
    if (v) dialogs.push(v);
    else warn(`대화 ${i + 1}번째 모양이 맞지 않아 건너뜀`);
  });
  return { words, dialogs, warnings };
}
