import { useEffect, useRef, useState } from 'react';
import {
  Button,
  blurOnPointer,
  useShortcuts,
  type HskWord,
  type SentenceVoice,
} from '@capylang/core';
import { ListenButton } from '../ListenButton';
import { Capy } from './Capy';
import {
  KIND_LABEL,
  SRS_KIND_OF,
  generateQuiz,
  isCorrect,
  type ChoiceQuestion,
  type Question,
} from '../../hsk/quiz';
import { getProgressStore, useProgress } from '../../hsk/progress';
import { getHskSrs, rate } from '../../hsk/srsBridge';

type Result = { correct: boolean; given: string };

/** 정답·오답에 카피바라 반응 */
function Feedback({ result }: { result: Result }) {
  return result.correct ? (
    <Capy mood="cheer">잘했어요! 정답이에요</Capy>
  ) : (
    <Capy mood="oops">괜찮아, 다시!</Capy>
  );
}

function ChoiceView({
  q,
  voice,
  result,
  onPick,
  qKey,
}: {
  q: ChoiceQuestion;
  voice: SentenceVoice;
  result: Result | null;
  onPick: (c: string) => void;
  qKey: string;
}) {
  return (
    <div className="cap-stack">
      <div className="hsk-prompt">
        {q.kind === 'cloze' ? (
          <p className="hsk-prompt__zh" lang="zh-CN" data-testid="hsk-prompt">
            {q.prompt}
          </p>
        ) : q.kind === 'zh2ko' ? (
          <p className="hsk-prompt__zh" lang="zh-CN" data-testid="hsk-prompt">
            {q.prompt}
          </p>
        ) : (
          <p className={q.kind === 'ko2zh' ? 'hsk-prompt__ko' : 'cap-msg'} data-testid="hsk-prompt">
            {q.prompt}
          </p>
        )}
        {q.sub && <p className="cap-msg">{q.sub}</p>}
        {q.audio && (
          <ListenButton voice={voice} text={q.audio} name={`q:${qKey}`} label="문제 듣기" />
        )}
      </div>
      <ul className="hsk-choices" aria-label="보기">
        {q.choices.map((c, i) => {
          const state = !result
            ? ''
            : c === q.answer
              ? 'right'
              : c === result.given
                ? 'wrong'
                : 'dim';
          return (
            <li key={c}>
              <button
                type="button"
                className={`hsk-choice${state ? ` is-${state}` : ''}`}
                aria-disabled={result ? true : undefined}
                data-state={state || undefined}
                lang={q.kind === 'zh2ko' ? undefined : 'zh-CN'}
                onClick={(e) => {
                  blurOnPointer(e);
                  onPick(c);
                }}
              >
                <span className="hsk-choice__no" aria-hidden="true">
                  {i + 1}
                </span>
                <span>{c}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {result && !result.correct && q.hint && <p className="cap-msg">풀이: {q.hint}</p>}
    </div>
  );
}

function ArrangeView({
  q,
  chosen,
  setChosen,
  result,
  onSubmit,
}: {
  q: Extract<Question, { kind: 'complete' }>;
  chosen: number[];
  setChosen: (c: number[]) => void;
  result: Result | null;
  onSubmit: () => void;
}) {
  return (
    <div className="cap-stack">
      <p className="hsk-prompt__ko" data-testid="hsk-prompt">
        {q.prompt}
      </p>
      <p className="cap-msg">조각을 눌러 중국어 문장을 순서대로 만들어요.</p>
      <ol className="hsk-answerline" aria-label="내가 만든 문장" data-testid="hsk-arranged">
        {chosen.length === 0 && <li className="cap-msg">여기에 쌓여요</li>}
        {chosen.map((ti, k) => (
          <li key={k}>
            <button
              type="button"
              className="hsk-tile hsk-tile--on"
              lang="zh-CN"
              aria-disabled={result ? true : undefined}
              onClick={(e) => {
                blurOnPointer(e);
                if (!result) setChosen(chosen.filter((_, j) => j !== k));
              }}
            >
              {q.tiles[ti]}
            </button>
          </li>
        ))}
      </ol>
      <ul className="hsk-tiles" aria-label="조각">
        {q.tiles.map((t, ti) => (
          <li key={ti}>
            <button
              type="button"
              className="hsk-tile"
              lang="zh-CN"
              disabled={chosen.includes(ti) || !!result}
              onClick={(e) => {
                blurOnPointer(e);
                setChosen([...chosen, ti]);
              }}
            >
              {t}
            </button>
          </li>
        ))}
      </ul>
      {!result && (
        <div className="cap-nav">
          <Button variant="secondary" onClick={() => setChosen([])} disabled={chosen.length === 0}>
            다시 놓기
          </Button>
          <Button onClick={onSubmit} disabled={chosen.length !== q.tiles.length}>
            확인
          </Button>
        </div>
      )}
      {result && !result.correct && (
        <p className="cap-msg" lang="zh-CN">
          정답: {q.answer} ({q.pinyin})
        </p>
      )}
    </div>
  );
}

/** ③ 테스트: 10문제 세트(5종 섞음). 틀린 단어는 자동으로 모이고 복습 카드에 반영된다 */
export function TestStep({
  words,
  voice,
  startWrong,
}: {
  words: readonly HskWord[];
  voice: SentenceVoice;
  /** 복습 화면의 [오답만 다시]로 들어온 경우 */
  startWrong: boolean;
}) {
  const progressStore = getProgressStore();
  const progress = useProgress(progressStore);
  const wordOf = (id: string) => words.find((w) => w.id === id);

  const [qs, setQs] = useState<Question[] | null>(() =>
    startWrong && progress.wrong.length > 0
      ? generateQuiz(words, { onlyWordIds: progress.wrong, size: 10 })
      : null,
  );
  const [wrongRun, setWrongRun] = useState(startWrong);
  const [i, setI] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [chosen, setChosen] = useState<number[]>([]);
  const [score, setScore] = useState<{ right: string[]; wrong: string[] }>({
    right: [],
    wrong: [],
  });
  const [done, setDone] = useState(false);
  const nextRef = useRef<HTMLDivElement>(null);
  const q = qs?.[i];

  useEffect(() => {
    if (result) nextRef.current?.querySelector<HTMLElement>('button')?.focus();
  }, [result]);

  const start = (only?: readonly string[]) => {
    voice.stop();
    setQs(generateQuiz(words, only ? { onlyWordIds: only, size: 10 } : { size: 10 }));
    setWrongRun(!!only);
    setI(0);
    setResult(null);
    setChosen([]);
    setScore({ right: [], wrong: [] });
    setDone(false);
  };

  const answer = (given: string | string[]) => {
    if (!q || result) return;
    const correct = isCorrect(q, given);
    progressStore.recordAnswer(q.wordId, correct);
    rate(getHskSrs(), q.wordId, SRS_KIND_OF[q.kind], correct);
    setResult({ correct, given: typeof given === 'string' ? given : given.join('') });
    setScore((s) => ({
      right: correct ? [...s.right, q.wordId] : s.right,
      wrong: correct ? s.wrong : [...s.wrong, q.wordId],
    }));
  };
  const submitArrange = () => {
    if (q?.kind === 'complete') answer(chosen.map((ti) => q.tiles[ti]!));
  };
  const next = () => {
    if (!qs || !result) return;
    voice.stop();
    if (i + 1 < qs.length) {
      setI(i + 1);
      setResult(null);
      setChosen([]);
    } else {
      setDone(true);
      progressStore.recordTest(score.right.length, qs.length);
    }
  };

  useShortcuts((code) => {
    if (!q || done) return false;
    if (!result && q.kind !== 'complete') {
      const m = /^Digit([1-9])$/.exec(code);
      const c = m ? q.choices[Number(m[1]) - 1] : undefined;
      if (c !== undefined) {
        answer(c);
        return true;
      }
    }
    if (result && (code === 'Space' || code === 'ArrowRight' || code === 'Enter')) {
      next();
      return true;
    }
    return false;
  });

  if (!qs) {
    return (
      <section className="cap-stack" aria-label="테스트 시작">
        <div className="cap-card">
          <h2 className="cap-h2">10문제 테스트</h2>
          <p className="cap-msg">
            뜻 맞히기 · 한→중 · 듣고 고르기 · 빈칸 · 문장 완성을 섞어서 내요. 틀린 단어는 자동으로
            모여요.
          </p>
          {progress.lastTest && (
            <p className="cap-msg" data-testid="hsk-last-test">
              지난 결과: {progress.lastTest.score} / {progress.lastTest.total}
            </p>
          )}
          <div className="cap-nav">
            <Button onClick={() => start()}>테스트 시작</Button>
            <Button
              variant="secondary"
              onClick={() => start(progress.wrong)}
              disabled={progress.wrong.length === 0}
            >
              틀린 단어만 다시 ({progress.wrong.length})
            </Button>
          </div>
        </div>
      </section>
    );
  }

  if (done) {
    const total = qs.length;
    const right = score.right.length;
    const wrongIds = [...new Set(score.wrong)];
    return (
      <section className="cap-stack" aria-label="테스트 결과">
        <Capy mood={wrongIds.length === 0 ? 'cheer' : 'idle'}>
          {wrongIds.length === 0 ? '모두 맞혔어요!' : '수고했어요! 틀린 단어는 따로 모아 뒀어요'}
        </Capy>
        <h2 className="cap-h2" data-testid="hsk-score">
          {right} / {total} 맞혔어요{wrongRun ? ' (오답만 다시)' : ''}
        </h2>
        {wrongIds.length > 0 && (
          <div className="cap-card">
            <h3 className="cap-h3">다시 볼 단어</h3>
            <ul className="cap-list" aria-label="틀린 단어">
              {wrongIds.map((id) => {
                const w = wordOf(id);
                return (
                  w && (
                    <li key={id} className="cap-row">
                      <span className="cap-row__text">
                        <strong lang="zh-CN">{w.hanzi}</strong>
                        <span className="cap-msg">
                          {w.pinyin} · {w.ko}
                        </span>
                      </span>
                      <ListenButton
                        voice={voice}
                        text={w.hanzi}
                        name={`res:${id}`}
                        label="단어 듣기"
                      />
                    </li>
                  )
                );
              })}
            </ul>
          </div>
        )}
        <div className="cap-nav">
          <Button
            onClick={() => start(progress.wrong.length > 0 ? progress.wrong : undefined)}
            disabled={false}
          >
            {progress.wrong.length > 0
              ? `틀린 단어만 다시 (${progress.wrong.length})`
              : '새 세트 풀기'}
          </Button>
          <Button variant="secondary" onClick={() => start()}>
            새 10문제
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="cap-stack" aria-label="테스트">
      <div className="hsk-qhead">
        <span className="cap-tag" data-testid="hsk-kind">
          {KIND_LABEL[q!.kind]}
        </span>
        <span className="cap-deck__pos" data-testid="hsk-qpos">
          {i + 1} / {qs.length}
        </span>
      </div>
      <progress
        className="hsk-bar"
        max={qs.length}
        value={i + (result ? 1 : 0)}
        aria-label="진행"
      />
      <div className="cap-card cap-card--q">
        {q!.kind === 'complete' ? (
          <ArrangeView
            q={q!}
            chosen={chosen}
            setChosen={setChosen}
            result={result}
            onSubmit={submitArrange}
          />
        ) : (
          <ChoiceView q={q!} voice={voice} result={result} onPick={answer} qKey={`${i}`} />
        )}
      </div>
      {result && (
        <>
          <Feedback result={result} />
          <div className="cap-nav" ref={nextRef}>
            <Button
              onClick={next}
              data-testid="hsk-next"
              aria-label={i + 1 < qs.length ? '다음 문제' : '결과 보기'}
            >
              {i + 1 < qs.length ? '다음 문제' : '결과 보기'}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
