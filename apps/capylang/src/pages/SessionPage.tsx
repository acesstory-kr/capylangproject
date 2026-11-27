import { useEffect, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { saveLastSession } from '../lib/lastSession';
import { useQueryParams } from '../lib/hydrated';
import { Tabs } from '@capylang/core';
import { BLOG_URLS } from '../config';
import { useMeetup } from '../data/context';
import { PrepView } from '../components/PrepView';
import { RoleplayView } from '../components/RoleplayView';
import { TalkView } from '../components/TalkView';
import { NotFound } from './NotFound';
import { ReviewScope } from '../review/meetupSrs';

// 단계(D-076): 예습(영상 → 드라마 핵심 문장 10 → 오늘의 표현 → 시험지) · 롤플레잉 · 말문 열기
const TAB_IDS = ['prep', 'roleplay', 'talk'] as const;
type TabId = (typeof TAB_IDS)[number];
/** 예전 주소(?tab=video|learn|quotes)는 예습으로 */
const OLD_TABS: Record<string, TabId> = { video: 'prep', learn: 'prep', quotes: 'prep' };

/** 탭 아이콘(폰 화면 아래 탭 막대용, 장식) */
const ICON: Record<TabId, ReactNode> = {
  prep: (
    <path d="M4 5.5C6.5 4.3 9.3 4.3 12 6c2.7-1.7 5.5-1.7 8-.5v13c-2.5-1.2-5.3-1.2-8 .5-2.7-1.7-5.5-1.7-8-.5zM12 6v13.5" />
  ),
  roleplay: <path d="M4 5h10v7H8l-4 3zM10 15v1h6l4 3v-9h-4" />,
  talk: (
    <path d="M12 3.5a3 3 0 0 1 3 3V12a3 3 0 0 1-6 0V6.5a3 3 0 0 1 3-3zM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5" />
  ),
};

/** 탭 이름: 큰 화면은 긴 이름, 폰 화면(아래 탭 막대)은 아이콘 + 짧은 이름 */
function TabLabel({ id, long, short }: { id: TabId; long: string; short: string }) {
  return (
    <>
      <svg
        className="cap-tab__ico"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {ICON[id]}
      </svg>
      <span className="cap-tab__long">{long}</span>
      <span className="cap-tab__short" aria-hidden="true">
        {short}
      </span>
    </>
  );
}

export function SessionPage() {
  const { ep, no } = useParams();
  const [sp, setSp] = useQueryParams();
  const data = useMeetup();
  // 홈의 '이어서 하기'용: 연 회차를 이 브라우저에 기억한다
  useEffect(() => {
    if (ep && no && /^\d+$/.test(ep) && /^\d+$/.test(no)) saveLastSession({ ep: +ep, no: +no });
  }, [ep, no]);
  if (data.status === 'loading')
    return (
      <p className="cap-msg" role="status">
        회차 자료를 불러오는 중이에요
      </p>
    );
  if (data.status === 'error')
    return (
      <p className="cap-msg cap-msg--error" role="alert">
        {data.message}
      </p>
    );
  const episode = data.episodes.find((e) => String(e.episode) === ep);
  const session = episode?.sessions.find((s) => String(s.no) === no);
  if (!episode || !session) return <NotFound />;

  const blog = BLOG_URLS[`${episode.episode}-${session.no}`];
  const items = [
    {
      id: 'prep',
      label: <TabLabel id="prep" long="① 예습" short="예습" />,
      panel: <PrepView episode={episode} session={session} />,
    },
    {
      id: 'roleplay',
      label: <TabLabel id="roleplay" long="② 롤플레잉" short="롤플레잉" />,
      panel: <RoleplayView session={session} />,
    },
    {
      id: 'talk',
      label: <TabLabel id="talk" long="③ 말문 열기" short="말문 열기" />,
      panel: <TalkView session={session} />,
    },
  ];
  const raw = sp.get('tab') ?? '';
  const wanted = OLD_TABS[raw] ?? raw;
  const tab: TabId = (TAB_IDS as readonly string[]).includes(wanted) ? (wanted as TabId) : 'prep';
  return (
    <ReviewScope.Provider value={episode.episode}>
      <div className="cap-stack cap-session">
        <p>
          <Link to="/drama">← 회차 목록</Link>
        </p>
        <h1 className="cap-h1">{session.title}</h1>
        <Tabs
          label="회차 학습 단계"
          items={items}
          value={tab}
          onChange={(id) => {
            // 폰 화면 아래 탭을 누르면 새 단계의 맨 위부터 보이게
            if (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 719px)').matches)
              window.scrollTo({ top: 0 });
            setSp(
              (prev) => {
                const next = new URLSearchParams(prev);
                next.set('tab', id);
                return next;
              },
              { replace: true },
            );
          }}
        />
        <section className="cap-card cap-blog" aria-label="블로그 글">
          {blog ? (
            <a href={blog} target="_blank" rel="noopener noreferrer">
              블로그 글 보기
            </a>
          ) : (
            <span className="cap-msg" data-testid="blog-slot">
              블로그 글 보기 (준비 중)
            </span>
          )}
        </section>
      </div>
    </ReviewScope.Provider>
  );
}
