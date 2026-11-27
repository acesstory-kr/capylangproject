import { useRef, useState } from 'react';
import {
  Button,
  Segmented,
  useShortcuts,
  type HskWord,
  type SentenceVoice,
  type ShowFlags,
} from '@capylang/core';
import { ListenButton } from '../ListenButton';
import { SentenceLines } from '../SentenceLines';
import { buildPairs } from '../../hsk/pairs';

type View = 'colloc' | 'confuse';

function Collocations({ w, voice, show }: { w: HskWord; voice: SentenceVoice; show: ShowFlags }) {
  return (
    <div className="cap-stack">
      <div className="hsk-head">
        <span className="hsk-word__zh hsk-word__zh--sm" lang="zh-CN">
          {w.hanzi}
        </span>
        <span className="cap-msg">
          {w.pinyin} · {w.ko}
        </span>
      </div>
      <ul className="cap-list" aria-label="짝꿍 표현">
        {w.collocations.map((c, i) => (
          <li key={i} className="cap-card hsk-colloc">
            <div className="cap-row">
              <div className="cap-row__text">
                <SentenceLines {...c} show={show} />
                {c.type && <span className="cap-tag">{c.type}</span>}
              </div>
              <ListenButton
                voice={voice}
                text={c.zh}
                name={`co:${w.id}:${i}`}
                label="짝꿍 표현 듣기"
              />
            </div>
          </li>
        ))}
        {w.collocations.length === 0 && <li className="cap-msg">짝꿍 표현이 아직 없어요.</li>}
      </ul>
      {w.mistakes.length > 0 && (
        <section aria-label="틀리기 쉬운 표현">
          <h3 className="cap-h3">틀리기 쉬워요</h3>
          <ul className="cap-list">
            {w.mistakes.map((m, i) => (
              <li key={i} className="cap-card">
                <p className="hsk-wrong">
                  <span aria-label="틀린 표현">✗</span> <span lang="zh-CN">{m.wrong}</span>
                </p>
                <p className="hsk-right">
                  <span aria-label="바른 표현">○</span> <span lang="zh-CN">{m.right}</span>
                </p>
                <p className="cap-msg">{m.why}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** ② 짝꿍: 짝꿍 표현 카드(단어별) + 비슷한 말 차이(쌍 연결) */
export function PairStep({
  words,
  voice,
  show,
}: {
  words: readonly HskWord[];
  voice: SentenceVoice;
  show: ShowFlags;
}) {
  const [view, setView] = useState<View>('colloc');
  const [idx, setIdx] = useState(0);
  const cursor = useRef(0);
  const pairs = buildPairs(words);
  const w = words[idx];

  const move = (d: number) => {
    const i = cursor.current + d;
    if (i < 0 || i >= words.length) return;
    cursor.current = i;
    voice.stop();
    setIdx(i);
  };
  useShortcuts((code) => {
    if (view !== 'colloc') return false;
    if (code === 'ArrowLeft') move(-1);
    else if (code === 'ArrowRight') move(1);
    else return false;
    return true;
  });

  return (
    <section className="cap-stack" aria-label="짝꿍">
      <Segmented<View>
        label="짝꿍 보기 방식"
        options={[
          { value: 'colloc', label: '짝꿍 표현' },
          { value: 'confuse', label: `비슷한 말 차이 (${pairs.length})` },
        ]}
        value={view}
        onChange={(v) => {
          voice.stop();
          setView(v);
        }}
      />
      {view === 'colloc' && w && (
        <>
          <p className="cap-deck__pos" data-testid="hsk-pair-pos">
            {idx + 1} / {words.length}
          </p>
          <Collocations w={w} voice={voice} show={show} />
          <div className="cap-nav">
            <Button variant="secondary" onClick={() => move(-1)} disabled={idx <= 0}>
              이전
            </Button>
            <Button variant="secondary" onClick={() => move(1)} disabled={idx >= words.length - 1}>
              다음
            </Button>
          </div>
        </>
      )}
      {view === 'confuse' &&
        (pairs.length === 0 ? (
          <p className="cap-msg">비슷한 말 자료가 아직 없어요.</p>
        ) : (
          <ul className="cap-list" aria-label="비슷한 말 차이">
            {pairs.map((p) => (
              <li key={p.key} className="cap-card" data-testid="hsk-pair">
                <div className="hsk-pairhead" aria-label={`${p.a.hanzi} 와 ${p.b.word}`}>
                  <span className="hsk-pairhead__w">
                    <span className="hsk-word__zh hsk-word__zh--sm" lang="zh-CN">
                      {p.a.hanzi}
                    </span>
                    <span className="cap-msg">{p.a.pinyin}</span>
                  </span>
                  <span className="hsk-pairhead__link" aria-hidden="true">
                    ↔
                  </span>
                  <span className="hsk-pairhead__w">
                    <span className="hsk-word__zh hsk-word__zh--sm" lang="zh-CN">
                      {p.b.word}
                    </span>
                    <span className="cap-msg">{p.b.pinyin || p.bWord?.pinyin}</span>
                  </span>
                </div>
                <p className="hsk-diff">{p.b.diff}</p>
                {p.b.examples.length > 0 && (
                  <ul className="cap-ex" aria-label="예문">
                    {p.b.examples.map((x, i) => (
                      <li key={i} className="cap-ex__row">
                        {x.ko || x.pinyin ? (
                          <SentenceLines {...x} show={show} />
                        ) : (
                          <span className="cap-sent__zh" lang="zh-CN">
                            {x.zh}
                          </span>
                        )}
                        <ListenButton
                          voice={voice}
                          text={x.zh}
                          name={`cf:${p.key}:${i}`}
                          label="예문 듣기"
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
