import { useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  Button,
  Segmented,
  blurOnPointer,
  srs,
  useShortcuts,
  type HskWord,
  type SentenceVoice,
} from '@capylang/core';
import { ListenButton } from '../ListenButton';
import { Capy } from './Capy';
import { getProgressStore, useProgress } from '../../hsk/progress';
import {
  dueCardIds,
  getHskSrs,
  parseCardId,
  rate,
  touchWord,
  useDueCount,
  visibleCardIds,
} from '../../hsk/srsBridge';
import type { SrsKind } from '../../hsk/quiz';
import { currentStreak } from '../../review/streak';

type View = 'today' | 'wrong' | 'marks';

const KIND_NAME: Record<SrsKind, string> = { zh2ko: '중→한', ko2zh: '한→중', listen: '듣기' };

/** 복습 카드 한 장: 방향에 따라 앞면이 다르다. 탭하면 정답을 보여 주고 알아요/몰라요를 고른다 */
function ReviewCard({
  word,
  kind,
  voice,
  onRate,
  next,
}: {
  word: HskWord;
  kind: SrsKind;
  voice: SentenceVoice;
  onRate: (correct: boolean) => void;
  /** G-4: 버튼별 다음 복습 시점 */
  next: Record<srs.Rating, srs.NextDue> | null;
}) {
  const [shown, setShown] = useState(false);
  const play = () =>
    void voice.start({ text: word.hanzi, key: `rv:${word.id}` }, { repeat: 1, rate: voice.rate });
  const reveal = () => {
    setShown(true);
    if (kind === 'ko2zh' || kind === 'listen') play();
  };

  useShortcuts((code) => {
    if (code === 'Space' || code === 'ArrowRight') {
      if (!shown) reveal();
      else if (code === 'Space') play();
      return true;
    }
    if (shown && code === 'KeyO') {
      onRate(true);
      return true;
    }
    if (shown && code === 'KeyX') {
      onRate(false);
      return true;
    }
    return false;
  });

  const front =
    kind === 'zh2ko' ? (
      <>
        <span className="hsk-word__zh" lang="zh-CN">
          {word.hanzi}
        </span>
        <span className="hsk-word__py">{word.pinyin}</span>
      </>
    ) : kind === 'ko2zh' ? (
      <span className="hsk-word__ko hsk-word__ko--lg">{word.ko}</span>
    ) : (
      <span className="hsk-word__ko hsk-word__ko--lg">소리를 듣고 떠올려요</span>
    );
  return (
    <div className="cap-stack">
      <p className="cap-msg">
        <span className="cap-tag" data-testid="hsk-review-kind">
          {KIND_NAME[kind]}
        </span>
      </p>
      <div className="hsk-wordcard">
        <button
          type="button"
          className="hsk-wordcard__face"
          aria-label={shown ? `${word.hanzi} 정답 면` : '카드 (눌러서 정답 보기)'}
          onClick={(e) => {
            blurOnPointer(e);
            if (!shown) reveal();
          }}
        >
          {front}
          {!shown && <span className="cap-flip__hint">떠올린 뒤 눌러서 확인 (Space)</span>}
        </button>
        <span className="hsk-wordcard__listen">
          <ListenButton voice={voice} text={word.hanzi} name={`rv:${word.id}`} label="단어 듣기" />
        </span>
      </div>
      {shown && (
        <div className="cap-card" data-testid="hsk-review-answer">
          <p className="hsk-word__zh hsk-word__zh--sm" lang="zh-CN">
            {word.hanzi}
          </p>
          <p className="cap-msg">
            {word.pinyin} · {word.ko}
          </p>
          <div className="cap-nav">
            <Button onClick={() => onRate(true)}>알아요 (O)</Button>
            <Button variant="secondary" onClick={() => onRate(false)}>
              몰라요 (X)
            </Button>
          </div>
          {next && (
            <p className="cap-msg" data-testid="hsk-review-next">
              다음 복습: 알아요 → {srs.nextDueLabel(next.good)} · 몰라요 →{' '}
              {srs.nextDueLabel(next.again)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function TodaySession({ words, voice }: { words: readonly HskWord[]; voice: SentenceVoice }) {
  const store = getHskSrs();
  const progress = getProgressStore();
  const wordIds = words.map((w) => w.id);
  const due = useDueCount(store, wordIds);
  const [queue, setQueue] = useState<string[] | null>(null);
  const [total, setTotal] = useState(0);
  const rated = useRef(new Set<string>());
  /** 이번 세션에서 몰라요를 누른 단어: 같은 단어의 다른 방향을 맞혀도 '아는 단어'로 바꾸지 않는다 */
  const failed = useRef(new Set<string>());
  const [stats, setStats] = useState({ right: 0, wrong: 0 });

  const begin = () => {
    voice.stop();
    const ids = dueCardIds(store, visibleCardIds(wordIds)).filter((id) => {
      const p = parseCardId(id);
      return p && wordIds.includes(p.wordId);
    });
    rated.current = new Set();
    failed.current = new Set();
    setStats({ right: 0, wrong: 0 });
    setTotal(ids.length);
    setQueue(ids);
  };

  if (queue === null) {
    return (
      <div className="cap-card">
        <h2 className="cap-h2" data-testid="hsk-due">
          오늘 복습 {due}개
        </h2>
        <p className="cap-msg">
          새벽 6시를 하루의 시작으로 보고, 간격 반복(1·3·7일…) 일정에 맞춰 카드를 모아요.
          익히기·테스트에서 만난 단어가 여기로 들어와요.
        </p>
        <Button onClick={begin} disabled={due === 0}>
          {due === 0 ? '오늘은 복습할 카드가 없어요' : '복습 시작'}
        </Button>
      </div>
    );
  }
  const cur = queue[0];
  if (!cur) {
    return (
      <div className="cap-stack">
        <Capy mood="cheer">{srs.streakCheer(currentStreak())}</Capy>
        <p className="cap-msg" data-testid="hsk-review-done">
          알아요 {stats.right} · 몰라요 {stats.wrong}
        </p>
        <Button variant="secondary" onClick={() => setQueue(null)}>
          처음으로
        </Button>
      </div>
    );
  }
  const parsed = parseCardId(cur);
  const word = parsed && words.find((w) => w.id === parsed.wordId);
  if (!parsed || !word) return null;
  const onRate = (correct: boolean) => {
    voice.stop();
    if (!rated.current.has(cur)) {
      rated.current.add(cur);
      touchWord(store, word.id);
      rate(store, word.id, parsed.kind, correct);
      if (!correct) {
        failed.current.add(word.id);
        progress.recordAnswer(word.id, false); // 틀린 단어로 자동 수집(비우는 건 테스트의 오답만 다시)
        progress.mark(word.id, 'unknown');
      } else if (!failed.current.has(word.id)) progress.mark(word.id, 'known');
      setStats((s) => ({ right: s.right + (correct ? 1 : 0), wrong: s.wrong + (correct ? 0 : 1) }));
    }
    setQueue((q) => {
      if (!q) return q;
      const rest = q.slice(1);
      if (correct) return rest;
      // 몰라요: 세션 안에서 다시 보여 준다(core 의 규칙: 3장 뒤 / 끝 / 한 번 더)
      const pos = srs.reinsertPosition(rest.length, 'WORD');
      if (pos.kind === 'after') return [...rest.slice(0, pos.index), cur, ...rest.slice(pos.index)];
      return [...rest, cur];
    });
  };
  const left = queue.length;
  return (
    <div className="cap-stack">
      <p className="cap-deck__pos" data-testid="hsk-review-pos">
        남은 카드 {left}장 / 오늘 {total}장
      </p>
      <progress
        className="hsk-bar"
        max={total}
        value={Math.max(0, total - left)}
        aria-label="복습 진행"
      />
      <ReviewCard
        key={`${cur}:${left}:${stats.wrong}`}
        word={word}
        kind={parsed.kind}
        voice={voice}
        onRate={onRate}
        next={store.preview(cur)}
      />
    </div>
  );
}

function MarksList({ words }: { words: readonly HskWord[] }) {
  const store = getProgressStore();
  const progress = useProgress(store);
  return (
    <ul className="cap-list" aria-label="단어 표시">
      {words.map((w) => {
        const m = progress.marks[w.id];
        return (
          <li key={w.id} className="cap-row cap-row--mark" data-testid="hsk-markrow">
            <span className="cap-row__text">
              <strong lang="zh-CN">{w.hanzi}</strong>
              <span className="cap-msg">
                {w.pinyin} · {w.ko}
              </span>
            </span>
            <span className="hsk-marks">
              <button
                type="button"
                className="cap-chip"
                aria-pressed={m === 'known'}
                aria-label={`${w.hanzi} 알아요`}
                onClick={(e) => {
                  blurOnPointer(e);
                  store.mark(w.id, 'known');
                  touchWord(getHskSrs(), w.id);
                }}
              >
                알아요
              </button>
              <button
                type="button"
                className="cap-chip"
                aria-pressed={m === 'unknown'}
                aria-label={`${w.hanzi} 몰라요`}
                onClick={(e) => {
                  blurOnPointer(e);
                  store.mark(w.id, 'unknown');
                  touchWord(getHskSrs(), w.id);
                }}
              >
                몰라요
              </button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** ④ 복습: 오늘 복습(간격 반복) / 틀린 단어(오답만 다시) / 아는·모르는 단어 표시 */
export function ReviewStep({ words, voice }: { words: readonly HskWord[]; voice: SentenceVoice }) {
  const [view, setView] = useState<View>('today');
  const progress = useProgress();
  const wrongWords = progress.wrong.flatMap((id) => words.find((w) => w.id === id) ?? []);
  const known = words.filter((w) => progress.marks[w.id] === 'known').length;
  const unknown = words.filter((w) => progress.marks[w.id] === 'unknown').length;
  return (
    <section className="cap-stack" aria-label="복습">
      <p className="cap-msg" data-testid="hsk-summary">
        알아요 {known} · 몰라요 {unknown} · 틀린 단어 {wrongWords.length}
      </p>
      <Segmented<View>
        label="복습 종류"
        options={[
          { value: 'today', label: '오늘 복습' },
          { value: 'wrong', label: `틀린 단어 (${wrongWords.length})` },
          { value: 'marks', label: '아는·모르는 표시' },
        ]}
        value={view}
        onChange={(v) => {
          voice.stop();
          setView(v);
        }}
      />
      {view === 'today' && <TodaySession words={words} voice={voice} />}
      {view === 'wrong' &&
        (wrongWords.length === 0 ? (
          <p className="cap-msg" data-testid="hsk-wrong-empty">
            틀린 단어가 없어요. 테스트에서 틀린 단어는 여기로 자동으로 모여요.
          </p>
        ) : (
          <div className="cap-stack">
            <ul className="cap-list" aria-label="틀린 단어">
              {wrongWords.map((w) => (
                <li key={w.id} className="cap-row" data-testid="hsk-wrong-row">
                  <span className="cap-row__text">
                    <strong lang="zh-CN">{w.hanzi}</strong>
                    <span className="cap-msg">
                      {w.pinyin} · {w.ko}
                    </span>
                  </span>
                  <ListenButton
                    voice={voice}
                    text={w.hanzi}
                    name={`wr:${w.id}`}
                    label="단어 듣기"
                  />
                </li>
              ))}
            </ul>
            <Link className="cl-button cl-button--primary hsk-linkbtn" to="/hsk?step=test&wrong=1">
              오답만 다시 풀기
            </Link>
          </div>
        ))}
      {view === 'marks' && <MarksList words={words} />}
    </section>
  );
}
