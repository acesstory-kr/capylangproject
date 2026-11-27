import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { applyTheme, readStoredTheme } from '@capylang/core';
import '@capylang/core/styles.css';
import './cap.css';
import './data/audioGlob';
import { App } from './App';
import { loadMeetupEpisodes } from './data/loadMeetup';
import { loadHsk } from './data/loadHsk';

// 첫 렌더 전에 테마 적용(깜빡임 최소화)
applyTheme(readStoredTheme());

async function start() {
  const root = document.getElementById('root')!;
  if (root.hasChildNodes()) {
    // 빌드 때 미리 그려 둔 HTML: 같은 데이터를 먼저 불러온 뒤 그 위에 이어받는다(화면이 "불러오는 중"으로 되돌아가지 않게)
    const [episodes, hsk] = await Promise.all([loadMeetupEpisodes(), loadHsk()]);
    hydrateRoot(
      root,
      <StrictMode>
        <App initial={{ episodes, hsk }} />
      </StrictMode>,
    );
  } else {
    // 개발 서버, 404 화면: 빈 껍데기에서 처음부터 그린다
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  }
}
void start();
