import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Button, blurOnPointer, srs, useShortcuts, type SentenceVoice } from '@capylang/core';
import { useMeetup } from '../data/context';
import { ListenButton } from '../components/ListenButton';
import { Capy } from '../components/hsk/Capy';
import { useVoice } from '../lib/voice';
import {
  dueIds,
  getMeetupSrs,
  reviewIndex,
  useReviewCounts,
  type ReviewItem,
} from '../review/meetupSrs';
import { currentStreak } from '../review/streak';

/**
 * 카드 한 장. 처음엔 중국어(+듣기) -> 뜻 떠올리기. 복습 단계가 오르면(core displayModeFor)
 * 한국어만 보고 중국어로 말해 본 뒤 정답(중국어·병음·듣기)을 확인한다. -> 알아요/몰라요(다음 복습 시점 표시)
 */
function Flash({
  item,
  voice,
  next,
  mode,
  onRate,
}: {
  item: ReviewItem;
  voice: SentenceVoice;
  next: Record<srs.Rating, srs.NextDue> | null;
  mode: srs.DisplayMode;
  onRate: (known: boolean) => void;
}) {
  const speaking = mode === 'speaking';
  const [shown, setShown] = useState(false);
  useShortcuts((code) => {
    if (!shown && (code === 'Space' || code === 'ArrowRight')) {
      setShown(true);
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
  return (
    <div className="cap-stack">
      <p className="cap-msg">
        <span className="cap-tag">{item.where}</span>
      </p>
      {speaking ? (
        <div className="hsk-wordcard" data-testid="review-speaking">
          <button
            type="button"
            className="hsk-wordcard__face"
            aria-label={shown ? `${item.ko} 정답 면` : `${item.ko} (중국어로 말한 뒤 눌러서 확인)`}
            onClick={(e) => {
              blurOnPointer(e);
              setShown(true);
            }}
          >
            <span className="cap-tag">한국어 보고 말하기</span>
            <span className="hsk-word__ko">{item.ko}</span>
            {shown ? (
              <span className="hsk-word__zh" lang="zh-CN">
                {item.zh}
              </span>
            ) : (
              <span className="cap-flip__hint">중국어로 소리 내어 말한 뒤 눌러서 확인 (Space)</span>
            )}
          </button>
          {shown && (
            <span className="hsk-wordcard__listen">
              <ListenButton voice={voice} text={item.zh} name={`rv:${item.id}`} label="듣기" />
            </span>
          )}
        </div>
      ) : (
        <div className="hsk-wordcard">
          <button
            type="button"
            className="hsk-wordcard__face"
            aria-label={shown ? `${item.zh} 정답 면` : `${item.zh} (눌러서 뜻 보기)`}
            onClick={(e) => {
              blurOnPointer(e);
              setShown(true);
            }}
          >
            <span className="hsk-word__zh" lang="zh-CN">
              {item.zh}
            </span>
            {!shown && <span className="cap-flip__hint">뜻을 떠올린 뒤 눌러서 확인 (Space)</span>}
          </button>
          <span className="hsk-wordcard__listen">
            <ListenButton voice={voice} text={item.zh} name={`rv:${item.id}`} label="듣기" />
          </span>
        </div>
      )}
      {shown && (
        <div className="cap-card" data-testid="review-answer">
          <p className="cap-sent__py">{item.pinyin}</p>
          {!speaking && <p>{item.ko}</p>}
          {item.note && <p className="cap-msg">{item.note}</p>}
          <div className="cap-nav">
            <Button onClick={() => onRate(true)}>알아요 (O)</Button>
            <Button variant="secondary" onClick={() => onRate(false)}>
              몰라요 (X)
            </Button>
          </div>
          {next && (
            <p className="cap-msg" data-testid="review-next">
              다음 복습: 알아요 → {srs.nextDueLabel(next.good)} · 몰라요 →{' '}
              {srs.nextDueLabel(next.again)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** 오늘 복습(G-1): 회차 화면에서 [＋복습]으로 담은 카드를 1·3·7일… 간격으로 */
export function ReviewPage() {
  const data = useMeetup();
  const episodes = data.status === 'ready' ? data.episodes : [];
  const index = useMemo(() => reviewIndex(episodes), [episodes]);
  const visible = useMemo(() => new Set(index.keys()), [index]);
  const { due, saved } = useReviewCounts(visible);
  const voice = useVoice('review');
  const store = getMeetupSrs();
  // 복습 단계가 오른 카드는 '한국어 보고 말하기'로(core displayModeFor, 입문 기준)
  const modeOf = (id: string): srs.DisplayMode => {
    const snap = store.getSnapshot();
    const card = snap.cards.get(id);
    return card ? srs.displayModeFor(card, snap.settings.level) : 'recognition';
  };
  const [queue, setQueue] = useState<string[] | null>(null);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ right: 0, wrong: 0 });

  const begin = () => {
    voice.stop();
    const ids = dueIds(store, visible);
    setStats({ right: 0, wrong: 0 });
    setTotal(ids.length);
    setQueue(ids);
  };

  let body;
  if (queue === null) {
    body = (
      <div className="cap-card">
        <h2 className="cap-h2" data-testid="review-due">
          지금 복습 {due}개
        </h2>
        <p className="cap-msg" data-testid="review-saved">
          담은 카드 {saved}개 · 회차 화면의 단어·짝꿍 단어·패턴 예문 옆 [＋복습]을 누르면 여기로
          와요. 새벽 6시를 하루의 시작으로 보고 1·3·7·14일… 간격으로 다시 보여 줘요.
        </p>
        <Button onClick={begin} disabled={due === 0}>
          {due === 0 ? '지금은 복습할 카드가 없어요' : '복습 시작'}
        </Button>
        {saved > 0 && due === 0 && (
          <p className="cap-msg">처음 담은 카드는 5분쯤 뒤, 그다음은 정해진 날에 나와요.</p>
        )}
      </div>
    );
  } else if (!queue[0]) {
    body = (
      <div className="cap-stack">
        <Capy mood="cheer">{srs.streakCheer(currentStreak())}</Capy>
        <p className="cap-msg" data-testid="review-done">
          알아요 {stats.right} · 몰라요 {stats.wrong}
        </p>
        <Button variant="secondary" onClick={() => setQueue(null)}>
          처음으로
        </Button>
      </div>
    );
  } else {
    const cur = queue[0];
    const item = index.get(cur);
    const onRate = (known: boolean) => {
      voice.stop();
      store.review(cur, known ? 'good' : 'again', { displayMode: 'recognition' });
      setStats((s) => ({ right: s.right + (known ? 1 : 0), wrong: s.wrong + (known ? 0 : 1) }));
      setQueue((q) => {
        if (!q) return q;
        const rest = q.slice(1);
        if (known) return rest;
        const pos = srs.reinsertPosition(rest.length, 'EXPR');
        if (pos.kind === 'after')
          return [...rest.slice(0, pos.index), cur, ...rest.slice(pos.index)];
        return pos.kind === 'none' ? rest : [...rest, cur];
      });
    };
    body = item ? (
      <div className="cap-stack">
        <p className="cap-deck__pos" data-testid="review-pos">
          남은 카드 {queue.length}장 / 오늘 {total}장
        </p>
        <progress
          className="hsk-bar"
          max={total}
          value={Math.max(0, total - queue.length)}
          aria-label="복습 진행"
        />
        <Flash
          key={`${cur}:${queue.length}:${stats.wrong}`}
          item={item}
          voice={voice}
          next={store.preview(cur)}
          mode={modeOf(cur)}
          onRate={onRate}
        />
      </div>
    ) : (
      <p className="cap-msg">이 카드의 자료를 찾지 못했어요.</p>
    );
  }

  return (
    <div className="cap-stack">
      <p>
        <Link to="/">← 회차 목록</Link>
      </p>
      <h1 className="cap-h1">오늘 복습</h1>
      {body}
    </div>
  );
}
