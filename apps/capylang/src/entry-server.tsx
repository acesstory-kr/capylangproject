// 빌드 때만 쓰는 서버 진입점(브라우저 번들에 들어가지 않는다). scripts/prerender.ts 가 불러 쓴다.
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { AppBody, type InitialData } from './App';
import { loadMeetupEpisodes } from './data/loadMeetup';
import { loadHsk } from './data/loadHsk';
import { canonicalUrl, pageMeta, type PageMeta } from './seo';
import { loadHsk5 } from './hsk5/loadHsk5';

export interface RenderedPage extends PageMeta {
  /** 사이트 안 경로. 예: "/ep/1/2" */
  path: string;
  canonical: string;
  html: string;
}

/** 공개 경로 전체: 홈, 회차별 화면, HSK, 정책 3종 */
/** hsk5Topics = 단어가 있는 HSK 5급 주제 id(단어장 자료에서) */
export function routeList(data: InitialData, hsk5Topics: readonly string[] = []): string[] {
  return [
    '/',
    ...data.episodes.flatMap((e) => e.sessions.map((s) => `/ep/${e.episode}/${s.no}`)),
    ...data.episodes.flatMap((e) =>
      e.sessions.flatMap((s) =>
        ['quiz', 'answers'].map((k) => `/ep/${e.episode}/${s.no}/sheet/${k}`),
      ),
    ),
    '/about',
    '/drama',
    '/exam',
    '/hsk',
    '/hsk5',
    ...hsk5Topics.map((id) => `/hsk5/${id}`),
    '/review',
    '/privacy',
    '/terms',
    '/contact',
  ];
}

export async function prerender(): Promise<RenderedPage[]> {
  const data: InitialData = { episodes: await loadMeetupEpisodes(), hsk: await loadHsk() };
  const h5 = await loadHsk5();
  return routeList(data, h5?.topics.map((t) => t.id) ?? []).map((path) => ({
    path,
    ...pageMeta(path, data.episodes),
    canonical: canonicalUrl(path),
    html: renderToString(
      <StaticRouter location={path}>
        <AppBody initial={data} />
      </StaticRouter>,
    ),
  }));
}
