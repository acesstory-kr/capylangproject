import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  PickSentence,
  Segmented,
  blurOnPointer,
  useSegmentPlayer,
  useShortcuts,
  type MeetupQuote,
  type MeetupSession,
  type SentenceVoice,
  type ShowFlags,
} from '@capylang/core';
import { QUOTES_SOURCE } from '../config';
import { devLoadApi } from '../lib/devYt';
import { useShow } from '../lib/show';
import { useVoice } from '../lib/voice';
import { ListenButton, ShowToggles, VoiceBar } from './ListenButton';
import { SentenceLines } from './SentenceLines';

type View = 'cards' | 'list';

/** 정답 면: 원문(끊어 읽기 / · 형광펜 · 패턴 이름) -> 병음 -> 우리 뜻 -> 패턴 설명 -> 자체 예문(듣기) */
function QuoteAnswer({
  q,
  voice,
  show,
  keyBase,
}: {
  q: MeetupQuote;
  voice: SentenceVoice;
  show: ShowFlags;
  keyBase: string;
}) {
  const notes = q.analysis?.patterns ?? [];
  return (
    <div className="cap-answer">
      <PickSentence zh={q.zh} pinyin={q.pinyin} ko={q.ko} analysis={q.analysis} show={show} />
      {notes.length > 0 && (
        <ol className="cap-notes" aria-label="이 문장 속 패턴">
          {notes.map((p, i) => (
            <li key={i}>
              <p className="cap-pat__name">
                {p.span && (
                  <span lang="zh-CN" className="cap-notes__zh">
                    {p.span}{' '}
                  </span>
                )}
                {p.name} · {p.meaning}
              </p>
              <p className="cap-pat__explain">{p.explain}</p>
            </li>
          ))}
        </ol>
      )}
      {q.patterns.map((p) => (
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
      {q.examples.length > 0 && (
        <ul className="cap-ex" aria-label="자체 예문">
          {q.examples.map((x, i) => (
            <li key={i} className="cap-ex__row">
              <SentenceLines {...x} show={show} />
              <ListenButton voice={voice} text={x.zh} name={`${keyBase}:${i}`} label="예문 듣기" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * 드라마 핵심 문장(D-064·D-065). 공식 YouTube 구간을 재생하고, 원문 한 줄 + 우리가 쓴 뜻·분석·예문을 보여 준다.
 * 이 화면에는 광고 자리를 두지 않는다(AD_EXCLUDED_TABS). 카드 = 장면을 듣고 한 번 탭하면 정답, 목록 = 한 번에 훑기.
 * 단축키: ← 이전, → 정답 보기 후 다음, Space 장면 다시 보기.
 */
export function QuotesView({
  videoId,
  session,
  keysOn = true,
}: {
  videoId: string;
  session: MeetupSession;
  /** false 면 단축키를 받지 않는다(예습 화면에서 다른 구역을 만지는 중) */
  keysOn?: boolean;
}) {
  const quotes = useMemo(() => session.quotes ?? [], [session.quotes]);
  const voice = useVoice(`quotes:${session.no}`);
  const [show, toggle] = useShow();
  const [view, setView] = useState<View>('cards');
  const [cur, setCur] = useState(0);
  const [shown, setShown] = useState(false);
  const cursor = useRef(0);
  const pending = useRef(false);
  const q = quotes[cur];

  const segment = useMemo(
    () =>
      q ? { id: `q-${session.no}-${q.no}`, start: q.clip.startSec, end: q.clip.endSec } : null,
    [q, session.no],
  );
  const player = useSegmentPlayer({ videoId, segment, loadApi: devLoadApi() });
  const { state, play, restart, attachContainer } = player;

  // 다른 문장을 고른 직후에는 구간이 바뀐 다음(훅의 효과 뒤)에 재생을 시작한다
  useEffect(() => {
    if (pending.current) {
      pending.current = false;
      play();
    }
  }, [cur, play]);

  const playScene = (i: number) => {
    voice.stop();
    if (i === cursor.current) restart();
    else {
      cursor.current = i;
      pending.current = true;
      setCur(i);
      setShown(false);
    }
  };
  const move = (d: number) => {
    const i = cursor.current + d;
    if (i < 0 || i >= quotes.length) return;
    cursor.current = i;
    voice.stop();
    setCur(i);
    setShown(false);
  };

  useShortcuts((code) => {
    if (!keysOn || view !== 'cards' || !q) return false;
    if (code === 'ArrowLeft') move(-1);
    else if (code === 'ArrowRight') {
      if (!shown) setShown(true);
      else move(1);
    } else if (code === 'Space') restart();
    else return false;
    return true;
  });

  if (quotes.length === 0)
    return <p className="cap-msg">이 회차의 드라마 핵심 문장이 아직 없어요.</p>;

  const sceneBtn = (i: number) => (
    <Button
      variant="primary"
      onClick={(e) => {
        blurOnPointer(e);
        playScene(i);
      }}
      disabled={state.status === 'error'}
    >
      ▶ 드라마 장면
    </Button>
  );

  return (
    <div className="cap-stack" data-no-ads="true" data-testid="quotes-view">
      <p className="cap-msg">
        드라마에서 뽑은 핵심 문장 {quotes.length}줄이에요. 공식 영상의 해당 장면만 재생하고, 뜻과
        분석은 카피랑이 직접 썼어요.
      </p>
      <div className="cap-quotes__player">
        <div className="cap-player" ref={attachContainer} />
        {state.error && (
          <div role="alert" className="cap-msg cap-msg--error">
            <p>{state.error.message}</p>
            <a href={state.error.watchUrl} target="_blank" rel="noopener noreferrer">
              YouTube에서 열기
            </a>
          </div>
        )}
      </div>
      <div className="cap-tools">
        <ShowToggles show={show} onToggle={toggle} />
        <VoiceBar voice={voice} />
      </div>
      <Segmented<View>
        label="핵심 문장 보기 방식"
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
      {view === 'list' ? (
        <ol className="cap-list" aria-label="드라마 핵심 문장 목록">
          {quotes.map((it, i) => (
            <li key={it.no} className="cap-card" aria-current={i === cur ? 'true' : undefined}>
              <div className="cap-nav">
                <span className="cap-deck__pos">{it.no}</span>
                {sceneBtn(i)}
              </div>
              <QuoteAnswer q={it} voice={voice} show={show} keyBase={`ql:${i}`} />
            </li>
          ))}
        </ol>
      ) : (
        q && (
          <>
            <p className="cap-deck__pos" data-testid="quote-pos">
              {cur + 1} / {quotes.length}
            </p>
            <div className="cap-nav">{sceneBtn(cur)}</div>
            {!shown ? (
              <button
                type="button"
                className="cap-flip"
                aria-label="뜻 카드 (눌러서 정답 보기)"
                onClick={(e) => {
                  blurOnPointer(e);
                  setShown(true);
                }}
              >
                <span className="cap-flip__cue">{q.ko}</span>
                <span className="cap-flip__hint">
                  장면을 듣고 중국어를 떠올린 뒤 눌러서 확인 (→)
                </span>
              </button>
            ) : (
              <div className="cap-card" data-testid="quote-answer">
                <QuoteAnswer q={q} voice={voice} show={show} keyBase={`qc:${cur}`} />
              </div>
            )}
            <div className="cap-nav">
              <Button variant="secondary" onClick={() => move(-1)} disabled={cur <= 0}>
                이전
              </Button>
              <Button
                variant="secondary"
                onClick={() => move(1)}
                disabled={cur >= quotes.length - 1}
              >
                다음
              </Button>
            </div>
          </>
        )
      )}
      <p className="cap-msg cap-source" data-testid="quotes-source">
        {QUOTES_SOURCE}
      </p>
    </div>
  );
}
