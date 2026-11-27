import { BrowserRouter } from 'react-router';
import type { HskData, MeetupEpisode } from '@capylang/core';
import { MeetupProvider } from './data/context';
import { loadMeetupEpisodes } from './data/loadMeetup';
import { HskProvider } from './data/hskContext';
import { loadHsk } from './data/loadHsk';
import { AppRoutes } from './routes/AppRoutes';

export interface InitialData {
  episodes: MeetupEpisode[];
  hsk: HskData | null;
}

/** 데이터 공급자 + 경로. 브라우저(BrowserRouter)와 미리 그리기(StaticRouter)가 같이 쓴다 */
export function AppBody({ initial }: { initial?: InitialData }) {
  return (
    <MeetupProvider load={loadMeetupEpisodes} initial={initial?.episodes}>
      <HskProvider load={loadHsk} initial={initial?.hsk}>
        <AppRoutes />
      </HskProvider>
    </MeetupProvider>
  );
}

export function App({ initial }: { initial?: InitialData }) {
  return (
    <BrowserRouter>
      <AppBody initial={initial} />
    </BrowserRouter>
  );
}
