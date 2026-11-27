import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, blurOnPointer, useSegmentPlayer, type MeetupSession } from '@capylang/core';
import { devLoadApi } from '../lib/devYt';
import { approxMinutes, fmtTime } from '../lib/format';

function statusMessage(status: string, error: boolean): string {
  if (error) return '';
  switch (status) {
    case 'loading':
      return '영상을 불러오는 중이에요';
    case 'ready':
      return '재생 버튼을 눌러 시작해요';
    case 'blocked':
      return '브라우저가 자동 재생을 막았어요. 재생 버튼을 눌러 주세요.';
    case 'ended':
      return '구간 재생을 마쳤어요';
    default:
      return '';
  }
}

/** ① 영상 보기: 공식 YouTube 임베드로 이 회차 범위(첫 대사부터 끝)만 재생하고 끝에서 멈춘다 + 넷플릭스 구간 안내 */
export function VideoView({
  videoId,
  session,
  highlight = false,
}: {
  videoId: string;
  session: MeetupSession;
  /** 공식 하이라이트 영상(여러 화를 줄인 편집본, D-072) */
  highlight?: boolean;
}) {
  const { watch, netflix } = session;
  const segment = useMemo(
    () => ({ id: `range-${session.no}`, start: watch.startSec, end: watch.endSec }),
    [session.no, watch.startSec, watch.endSec],
  );
  const player = useSegmentPlayer({ videoId, segment, loadApi: devLoadApi() });
  const { state, play, pause, getCurrentTime, attachContainer } = player;
  const [now, setNow] = useState(watch.startSec);
  const started = useRef(false);
  useEffect(() => {
    if (state.status !== 'playing') return;
    started.current = true;
    const read = () => {
      const t = getCurrentTime();
      if (t !== null) setNow(t);
    };
    read();
    const h = window.setInterval(read, 500);
    return () => window.clearInterval(h);
  }, [state.status, getCurrentTime]);

  const total = watch.endSec - watch.startSec;
  const pos = state.status === 'ended' ? total : Math.min(total, Math.max(0, now - watch.startSec));
  const playing = state.status === 'playing' || state.status === 'blocked';
  const msg = statusMessage(state.status, !!state.error);
  return (
    <div className="cap-stack">
      <section aria-label="범위 영상">
        <h2 className="cap-h2">공식 영상으로 보기</h2>
        {highlight && (
          <p className="cap-msg" data-testid="highlight-note">
            <span className="cap-tag">공식 하이라이트 영상 기준</span> 두 화를 줄인 공식 편집본이라
            드라마 원래 장면 중 일부만 나와요.
          </p>
        )}
        <p className="cap-msg">
          첫 대사부터 이 회차 끝까지 {approxMinutes(total)} 분량이에요. 끝에서 저절로 멈춰요.
        </p>
        <div className="cap-player" ref={attachContainer} />
        {state.error && (
          <div role="alert" className="cap-msg cap-msg--error">
            <p>{state.error.message}</p>
            <a href={state.error.watchUrl} target="_blank" rel="noopener noreferrer">
              YouTube에서 열기
            </a>
          </div>
        )}
        <div className="cap-videobar">
          <Button
            variant="primary"
            disabled={state.status === 'loading' || state.status === 'error'}
            onClick={(e) => {
              blurOnPointer(e);
              if (playing) pause();
              else play();
            }}
          >
            {playing ? '일시정지' : state.status === 'ended' ? '처음부터 다시' : '재생'}
          </Button>
          <span className="cap-msg" role="timer" aria-live="off" data-testid="range-pos">
            현재 {fmtTime(pos)} / {fmtTime(total)} · 남은 시간 {fmtTime(total - pos)}
          </span>
        </div>
        <p className="cap-msg" role="status" data-testid="range-msg">
          {msg}
        </p>
      </section>

      {netflix && (
        <section className="cap-card" aria-label="넷플릭스 구간 안내" data-testid="range-netflix">
          <h2 className="cap-h2">넷플릭스로 볼 때</h2>
          <p>
            {fmtTime(netflix.startSec)} ~ {fmtTime(netflix.endSec)} (
            {approxMinutes(netflix.endSec - netflix.startSec)})
          </p>
          <p className="cap-msg">
            첫 대사부터 회차 끝까지예요. 넷플릭스는 끝에서 자동으로 멈추지 않으니 시각을 보고 직접
            멈춰 주세요.
          </p>
        </section>
      )}
    </div>
  );
}
