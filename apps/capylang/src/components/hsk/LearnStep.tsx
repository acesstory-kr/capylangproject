import { useRef, useState } from 'react';
import {
  Button,
  blurOnPointer,
  useShortcuts,
  type HskWord,
  type SentenceVoice,
  type ShowFlags,
} from '@capylang/core';
import { ListenButton } from '../ListenButton';
import { SentenceLines } from '../SentenceLines';
import { getProgressStore, useProgress } from '../../hsk/progress';
import { getHskSrs, touchWord } from '../../hsk/srsBridge';

/** ① 익히기: 단어 카드 한 장씩. 카드를 한 번 탭하면 예문 3개와 상황 설명이 나온다 */
export function LearnStep({
  words,
  voice,
  show,
}: {
  words: readonly HskWord[];
  voice: SentenceVoice;
  show: ShowFlags;
}) {
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(false);
  const cursor = useRef(0);
  const store = getProgressStore();
  const progress = useProgress(store);
  const w = words[idx];

  const reveal = (): boolean => {
    if (!w || shown) return false;
    setShown(true);
    touchWord(getHskSrs(), w.id);
    return true;
  };
  const move = (d: number) => {
    const i = cursor.current + d;
    if (i < 0 || i >= words.length) return;
    cursor.current = i;
    voice.stop();
    setIdx(i);
    setShown(false);
  };
  const playWord = () => {
    if (w)
      void voice.start(
        { text: w.hanzi, key: `w:${w.id}` },
        { repeat: voice.repeat, rate: voice.rate },
      );
  };

  useShortcuts((code) => {
    if (!w) return false;
    if (code === 'ArrowLeft') move(-1);
    else if (code === 'ArrowRight') {
      if (!reveal()) move(1);
    } else if (code === 'Space') {
      if (!reveal()) playWord();
    } else return false;
    return true;
  });

  if (!w) return null;
  const mark = progress.marks[w.id];
  return (
    <section className="cap-deck" aria-label="단어 익히기">
      <p className="cap-deck__pos" data-testid="hsk-learn-pos">
        {idx + 1} / {words.length}
      </p>
      <div className="hsk-wordcard">
        <button
          type="button"
          className="hsk-wordcard__face"
          aria-expanded={shown}
          aria-label={`${w.hanzi} 단어 카드 (눌러서 예문 ${shown ? '접기' : '보기'})`}
          onClick={(e) => {
            blurOnPointer(e);
            if (shown) setShown(false);
            else reveal();
          }}
        >
          {show.hanzi && (
            <span className="hsk-word__zh" lang="zh-CN">
              {w.hanzi}
            </span>
          )}
          {show.pinyin && <span className="hsk-word__py">{w.pinyin}</span>}
          {show.ko && (
            <span className="hsk-word__ko">
              <span className="cap-tag">{w.pos}</span> {w.ko}
            </span>
          )}
          <span className="cap-flip__hint">
            {shown ? '다시 누르면 접어요' : '눌러서 예문과 상황 보기 (Space)'}
          </span>
        </button>
        <span className="hsk-wordcard__listen">
          <ListenButton voice={voice} text={w.hanzi} name={`w:${w.id}`} label="단어 듣기" />
        </span>
      </div>

      {shown && (
        <div className="cap-card" data-testid="hsk-learn-answer">
          <p className="cap-msg">
            <strong>이럴 때 써요</strong> · {w.situation}
          </p>
          <ul className="cap-ex" aria-label="예문">
            {w.examples.map((x, i) => (
              <li key={i} className="cap-ex__row">
                <SentenceLines {...x} show={show} />
                <ListenButton
                  voice={voice}
                  text={x.zh}
                  name={`ex:${w.id}:${i}`}
                  label="예문 듣기"
                />
              </li>
            ))}
          </ul>
          <div className="cap-nav" role="group" aria-label="알아요 표시">
            <button
              type="button"
              className="cap-chip"
              aria-pressed={mark === 'known'}
              onClick={(e) => {
                blurOnPointer(e);
                store.mark(w.id, 'known');
              }}
            >
              알아요
            </button>
            <button
              type="button"
              className="cap-chip"
              aria-pressed={mark === 'unknown'}
              onClick={(e) => {
                blurOnPointer(e);
                store.mark(w.id, 'unknown');
              }}
            >
              아직 몰라요
            </button>
          </div>
        </div>
      )}

      <div className="cap-nav">
        <Button variant="secondary" onClick={() => move(-1)} disabled={idx <= 0}>
          이전
        </Button>
        <Button variant="secondary" onClick={() => move(1)} disabled={idx >= words.length - 1}>
          다음
        </Button>
      </div>
    </section>
  );
}
