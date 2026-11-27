import { Link } from 'react-router';
import { useMeetup } from '../data/context';
import { useHsk } from '../data/hskContext';
import { getHskSrs, useDueCount } from '../hsk/srsBridge';
import { reviewIndex, useReviewCounts } from '../review/meetupSrs';
import { useStreak } from '../review/streak';
import { BrandMark, episodeLabel, type BrandMarkVariant, type MeetupEpisode } from '@capylang/core';
import { useMemo } from 'react';

/** 홈의 회차 복습 카드(G-1): 담은 카드가 있을 때만 */
function ReviewCard({ episodes }: { episodes: MeetupEpisode[] }) {
  const visible = useMemo(() => new Set(reviewIndex(episodes).keys()), [episodes]);
  const { due, saved, longTerm } = useReviewCounts(visible);
  if (saved === 0) return null;
  return (
    <Link to="/review" className="cap-card cap-card--btn" data-testid="home-review">
      <span className="cap-card__title">오늘 복습 {due}개</span>
      <span className="cap-msg">회차에서 담은 카드 {saved}개 · 1·3·7일 간격으로 다시 나와요</span>
      <span className="cap-msg" data-testid="home-longterm">
        오래 기억(7일 이상 간격) {longTerm}/{saved}
      </span>
      <progress className="hsk-bar" max={saved} value={longTerm} aria-label="오래 기억한 카드" />
    </Link>
  );
}

/** 연속 복습(G-3): 기록이 있을 때만. 순위표 없음, 이 기기에만 */
function StreakCard() {
  const s = useStreak();
  if (!s || s.best === 0) return null;
  return (
    <section className="cap-card cap-streak" aria-label="연속 복습" data-testid="home-streak">
      <span className="cap-streak__fire" aria-hidden="true">
        🔥
      </span>
      <div>
        <p className="cap-card__title">
          {s.current > 0 ? `${s.current}일째 연속 복습` : '오늘 복습으로 다시 시작해요'}
        </p>
        <p className="cap-msg">
          {s.doneToday
            ? '오늘 복습 완료! 내일 또 만나요'
            : s.current > 0
              ? `오늘 복습하면 ${s.current + 1}일째예요`
              : `최고 기록 ${s.best}일`}
        </p>
      </div>
    </section>
  );
}
import art from '../assets/welcome-reading.png';
import { EpisodeList } from '../components/EpisodeList';
import { useHydrated } from '../lib/hydrated';
import { readLastSession } from '../lib/lastSession';
import { aboutSeen } from '../lib/aboutSeen';

/** 홈의 HSK 4급 샘플 진도 카드: 'HSK 4급 샘플 20단어 · 오늘 복습 N개' */
function HskCard({ wordIds }: { wordIds: string[] }) {
  const due = useDueCount(getHskSrs(), wordIds);
  return (
    <Link to="/hsk" className="cap-card cap-card--btn" data-testid="home-hsk">
      <span className="cap-card__title">
        HSK 4급 샘플 {wordIds.length}단어 · 오늘 복습 {due}개
      </span>
      <span className="cap-msg">익히기 · 짝꿍 · 테스트 · 복습 · 실전 대화</span>
    </Link>
  );
}

function HskEntry() {
  const hsk = useHsk();
  if (hsk.status === 'ready') return <HskCard wordIds={hsk.data.words.map((w) => w.id)} />;
  if (hsk.status === 'missing')
    return (
      <Link to="/hsk" className="cap-card cap-card--btn" data-testid="home-hsk">
        <span className="cap-card__title">HSK 4급 샘플 (준비 중)</span>
      </Link>
    );
  return null;
}

/** 처음 온 사람에게만: 소개·사용법 안내 줄(소개 화면을 한 번 보면 사라진다) */
function AboutBar() {
  const hydrated = useHydrated();
  if (!hydrated || aboutSeen.get()) return null;
  return (
    <Link to="/about" className="cap-aboutbar" data-testid="about-bar">
      <span>처음이세요? 카피랑을 어떻게 쓰는지 1분 안에 알려 드릴게요.</span>
      <span className="cap-aboutbar__go">사용법 보기 ›</span>
    </Link>
  );
}

/** 큰 바로가기 4칸(연구실 첫 화면과 같은 모양) */
function Shortcut({
  to,
  mark,
  label,
  sub,
  tone,
  testId,
}: {
  to: string;
  mark: BrandMarkVariant;
  label: string;
  sub?: React.ReactNode;
  tone?: 'sage';
  testId?: string;
}) {
  return (
    <li>
      <Link
        to={to}
        className={`cap-shortcut${tone ? ` cap-shortcut--${tone}` : ''}`}
        data-testid={testId}
      >
        <BrandMark variant={mark} size={64} />
        <span className="cap-shortcut__label">{label}</span>
        {sub && <span className="cap-shortcut__sub">{sub}</span>}
      </Link>
    </li>
  );
}

/** 이어서 하기: 마지막으로 연 회차(이 브라우저 기록). 없으면 첫 회차 */
function ContinueCard({ episodes }: { episodes: readonly MeetupEpisode[] }) {
  const hydrated = useHydrated();
  const last = hydrated ? readLastSession() : null;
  const ep = last && episodes.find((e) => e.episode === last.ep);
  const s = ep?.sessions.find((x) => x.no === last?.no);
  const first = episodes[0];
  if (!first) return null;
  const to = ep && s ? `/ep/${ep.episode}/${s.no}` : `/ep/${first.episode}/1`;
  return (
    <section className="cap-continue" aria-label="이어서 하기">
      <div>
        <h2 className="cap-continue__h">이어서 하기</h2>
        <p>
          {ep && s
            ? `${episodeLabel(ep)} ${s.no}회차 · ${s.title}`
            : `처음이라면 ${episodeLabel(first)} 1회차부터 시작해 볼까요?`}
        </p>
      </div>
      <Link to={to} className="cl-button cl-button--primary" data-testid="continue-link">
        {ep && s ? '이어서 하기' : '처음부터 시작'}
      </Link>
    </section>
  );
}

/** 오늘 복습 칸의 숫자: 회차에서 담은 카드 중 오늘 볼 것 */
function ReviewSub({ episodes }: { episodes: MeetupEpisode[] }) {
  const visible = useMemo(() => new Set(reviewIndex(episodes).keys()), [episodes]);
  const { due } = useReviewCounts(visible);
  return <>오늘 {due}개</>;
}

export function HomePage() {
  const data = useMeetup();
  return (
    <div className="cap-stack">
      <section className="cap-welcome" aria-label="환영">
        <img src={art} alt="" width={435} height={295} className="cap-welcome__art" />
        {/* 오렌지(새 색 샘플에서만 보임). 정식 '오렌지 든 카피바라' 그림이 생기면 교체 */}
        <svg
          className="cap-welcome__orange"
          viewBox="0 0 64 64"
          width="64"
          height="64"
          aria-hidden="true"
        >
          <circle cx="32" cy="36" r="24" fill="#FF9F1C" />
          <circle cx="24" cy="28" r="6" fill="#FFC15E" opacity="0.8" />
          <path d="M32 12c2-6 8-8 14-7-2 6-7 9-14 7z" fill="#3BB273" />
          <path d="M32 13v-4" stroke="#7A4B12" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <div className="cap-welcome__text">
          <h1>카피바라 중국어 연구소</h1>
          <p>드라마 한 장면으로 말문을 열고, 시험 단어까지 함께 연습해요.</p>
        </div>
      </section>

      <AboutBar />
      {data.status === 'ready' && <ContinueCard episodes={data.episodes} />}

      <ul className="cap-shortcuts" aria-label="바로가기">
        <Shortcut
          to="/drama"
          mark="listening"
          label="드라마"
          sub="회차 고르기"
          tone="sage"
          testId="tile-drama"
        />
        <Shortcut to="/exam" mark="pattern" label="시험" sub="HSK 4·5급" testId="tile-exam" />
        <Shortcut
          to="/hsk5"
          mark="roleplay"
          label="HSK 5급 단어장"
          sub="예문·음성"
          testId="tile-hsk5"
        />
        <Shortcut
          to="/review"
          mark="review"
          label="오늘 복습"
          sub={data.status === 'ready' ? <ReviewSub episodes={data.episodes} /> : undefined}
          testId="tile-review"
        />
      </ul>

      <StreakCard />
      {data.status === 'ready' && <ReviewCard episodes={data.episodes} />}
      <HskEntry />

      <h2 className="cap-h2">드라마 회차</h2>
      {data.status === 'loading' && (
        <p className="cap-msg" role="status">
          회차 자료를 불러오는 중이에요
        </p>
      )}
      {data.status === 'error' && (
        <p className="cap-msg cap-msg--error" role="alert">
          {data.message}
        </p>
      )}
      {data.status === 'ready' && <EpisodeList episodes={data.episodes} />}
    </div>
  );
}
