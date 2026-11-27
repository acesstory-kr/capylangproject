import { useRef, useState } from 'react';
import {
  Button,
  Segmented,
  blurOnPointer,
  useShortcuts,
  type MeetupKeyPattern,
  type SentenceVoice,
  type ShowFlags,
} from '@capylang/core';
import { ListenButton } from './ListenButton';
import { SentenceLines } from './SentenceLines';
import { AddReviewButton } from '../review/AddReviewButton';

type View = 'cards' | 'list';

/** 패턴 한 장의 정답 면: 형태 · 뜻 · 설명 + 자체 예문(듣기) */
function Answer({
  item,
  voice,
  show,
  keyBase,
}: {
  item: MeetupKeyPattern;
  voice: SentenceVoice;
  show: ShowFlags;
  keyBase: string;
}) {
  return (
    <div className="cap-answer">
      {item.patterns.map((p) => (
        <section key={p.id} className="cap-pat" aria-label={p.name}>
          <p className="cap-pat__form" lang="zh-CN">
            {p.form}
          </p>
          <p className="cap-pat__name">
            {p.name} · {p.meaning}
          </p>
          <p className="cap-pat__explain">{p.explain}</p>
        </section>
      ))}
      <ul className="cap-ex" aria-label="예문">
        {item.examples.map((x, i) => (
          <li key={i} className="cap-ex__row">
            <SentenceLines {...x} show={show} />
            <span className="cap-row__acts">
              <ListenButton voice={voice} text={x.zh} name={`${keyBase}:${i}`} label="예문 듣기" />
              <AddReviewButton kind="ex" zh={x.zh} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * 오늘의 패턴. 카드 = 한국어 뜻을 보고 떠올린 뒤 한 번 탭하면 정답(형태·설명·예문 + 소리).
 * 목록 = 한 번에 훑기. 단축키: ← 이전, → 정답 보기 후 다음, Space 정답 보기 후 다시 듣기.
 */
export function PatternDeck({
  items,
  voice,
  show,
  keysOn = true,
}: {
  items: readonly MeetupKeyPattern[];
  voice: SentenceVoice;
  show: ShowFlags;
  /** false 면 단축키를 받지 않는다(한 화면에 카드 묶음이 여럿일 때 마지막으로 만진 곳만) */
  keysOn?: boolean;
}) {
  const [view, setView] = useState<View>('cards');
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(false);
  const cursor = useRef(0);
  const item = items[idx];

  const reveal = (): boolean => {
    if (!item || shown) return false;
    setShown(true);
    const first = item.examples[0];
    if (first)
      void voice.start(
        { text: first.zh, key: `deck:${idx}:0` },
        { repeat: voice.repeat, rate: voice.rate },
      );
    return true;
  };
  const move = (d: number) => {
    const i = cursor.current + d;
    if (i < 0 || i >= items.length) return;
    cursor.current = i;
    voice.stop();
    setIdx(i);
    setShown(false);
  };

  useShortcuts((code) => {
    if (!keysOn || view !== 'cards' || !item) return false;
    if (code === 'ArrowLeft') move(-1);
    else if (code === 'ArrowRight') {
      if (!reveal()) move(1);
    } else if (code === 'Space') {
      if (!reveal()) {
        const first = item.examples[0];
        if (first)
          void voice.start(
            { text: first.zh, key: `deck:${idx}:0` },
            { repeat: voice.repeat, rate: voice.rate },
          );
      }
    } else return false;
    return true;
  });

  if (items.length === 0) return <p className="cap-msg">이 회차의 패턴 자료가 아직 없어요.</p>;

  return (
    <section className="cap-deck" aria-label="오늘의 패턴">
      <div className="cap-deck__head">
        <Segmented<View>
          label="패턴 보기 방식"
          options={[
            { value: 'cards', label: '카드로 익히기' },
            { value: 'list', label: '목록으로 훑기' },
          ]}
          value={view}
          onChange={(v) => {
            voice.stop();
            setView(v);
          }}
        />
      </div>
      {view === 'list' ? (
        <ol className="cap-list" aria-label="패턴 목록">
          {items.map((it, i) => (
            <li key={i} className="cap-card">
              <p className="cap-card__cue">{it.patterns.map((p) => p.name).join(' / ')}</p>
              <Answer item={it} voice={voice} show={show} keyBase={`list:${i}`} />
            </li>
          ))}
        </ol>
      ) : (
        item && (
          <>
            <p className="cap-deck__pos" data-testid="deck-pos">
              {idx + 1} / {items.length}
            </p>
            {!shown ? (
              <button
                type="button"
                className="cap-flip"
                aria-label="뜻 카드 (눌러서 정답 보기)"
                onClick={(e) => {
                  blurOnPointer(e);
                  reveal();
                }}
              >
                <span className="cap-flip__cue">
                  {item.patterns.map((p) => p.meaning).join(' / ')}
                </span>
                <span className="cap-flip__hint">중국어 틀을 떠올린 뒤 눌러서 확인 (Space)</span>
              </button>
            ) : (
              <div className="cap-card" data-testid="deck-answer">
                <Answer item={item} voice={voice} show={show} keyBase={`deck:${idx}`} />
              </div>
            )}
            <div className="cap-nav">
              <Button variant="secondary" onClick={() => move(-1)} disabled={idx <= 0}>
                이전
              </Button>
              <Button
                variant="secondary"
                onClick={() => move(1)}
                disabled={idx >= items.length - 1}
              >
                다음
              </Button>
            </div>
          </>
        )
      )}
    </section>
  );
}
