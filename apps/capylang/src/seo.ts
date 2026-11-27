// 페이지별 제목·설명(검색 노출용, 한국어). 미리 그리기 스크립트와 브라우저 화면 이동이 같은 함수를 쓴다.
// 드라마 제목·인물 이름은 제목·설명에 쓰지 않는다(출처 표시는 본문에서만).
import { episodeLabel, hsk5TopicName, type MeetupEpisode } from '@capylang/core';
import { SITE_NAME, SITE_URL } from './config';

export interface PageMeta {
  title: string;
  description: string;
  /** true 면 검색 결과에서 제외(없는 주소) */
  noindex?: boolean;
}

export const HOME_TITLE = `${SITE_NAME} · 카피바라 중국어 연구소`;
const HOME_DESC =
  '영상 한 편을 3회차로 나눠 배우는 중국어 회화 학습. 오늘의 패턴과 단어, 롤플레잉, 말문 열기로 입을 열어 보세요.';

const NOT_FOUND: PageMeta = {
  title: `찾을 수 없는 화면 | ${SITE_NAME}`,
  description: '주소를 확인하거나 홈으로 돌아가 주세요.',
  noindex: true,
};

const FIXED: Record<string, PageMeta> = {
  '/': { title: HOME_TITLE, description: HOME_DESC },
  '/hsk': {
    title: `HSK 4급 단어 학습 샘플 | ${SITE_NAME}`,
    description:
      'HSK 4급 회화 단어 20개를 익히기, 짝꿍 표현, 테스트, 복습, 실전 대화 5단계로 연습해요. 오답은 자동으로 모아 복습해 줘요.',
  },
  '/about': {
    title: `카피랑 소개·사용법 · 드라마로 배우는 중국어 | ${SITE_NAME}`,
    description:
      '중국 드라마 한 장면으로 핵심 문장과 단어를 익히고 롤플레잉으로 말해 보는 중국어 학습 사이트. 예습부터 시험지, 복습, HSK 단어장까지 사용법을 안내해요.',
  },
  '/drama': {
    title: `드라마로 배우는 중국어 회화 | ${SITE_NAME}`,
    description:
      '드라마 한 화를 2~3회차로 나눠 영상을 보고, 단어·짝꿍 단어·롤플레잉·말문 열기로 중국어 말하기를 연습해요.',
  },
  '/exam': {
    title: `HSK 시험 대비 | ${SITE_NAME}`,
    description:
      'HSK 5급 주제별 단어장과 HSK 4급 샘플 20단어로 시험 단어를 예문·음성과 함께 익혀요.',
  },
  '/hsk5': {
    title: `HSK 5급 단어장 · 주제별 예문과 음성 | ${SITE_NAME}`,
    description:
      'HSK 5급 단어를 주제별로 묶었어요. 단어마다 뜻과 예문, 원어 음성이 있고 뜻을 가리고 외울 수 있어요.',
  },
  '/review': {
    title: `오늘 복습 | ${SITE_NAME}`,
    description:
      '회차에서 담은 단어와 문장을 1·3·7일 간격으로 다시 복습해요. 기록은 이 브라우저에만 저장돼요.',
    noindex: true,
  },
  '/privacy': {
    title: `개인정보처리방침 | ${SITE_NAME}`,
    description: `${SITE_NAME}가 어떤 정보를 어떻게 다루는지 안내해요. 학습 설정은 이용자의 브라우저에만 저장돼요.`,
  },
  '/terms': {
    title: `이용약관 | ${SITE_NAME}`,
    description: `${SITE_NAME} 학습 자료를 이용할 때 지켜 주실 내용을 안내해요.`,
  },
  '/contact': {
    title: `문의 | ${SITE_NAME}`,
    description: `${SITE_NAME}에 대한 문의와 의견을 보내는 방법을 안내해요.`,
  },
};

/** 끝 슬래시를 뗀 경로("/" 는 그대로) */
export function normalizePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
}

/** episodes 가 없으면(아직 불러오는 중) 회차 페이지도 일반 제목으로 */
export function pageMeta(pathname: string, episodes?: readonly MeetupEpisode[]): PageMeta {
  const path = normalizePath(pathname);
  const fixed = FIXED[path];
  if (fixed) return fixed;
  const sheet = /^\/ep\/(\d+)\/(\d+)\/sheet\/(quiz|answers)$/.exec(path);
  if (sheet)
    return {
      title: `${sheet[1]}화 ${sheet[2]}회차 예습 ${sheet[3] === 'quiz' ? '시험지' : '해설지'} | ${SITE_NAME}`,
      description: '예습 단어·짝꿍 단어·드라마 핵심 문장을 A4로 인쇄하거나 PDF로 저장해요.',
      noindex: true,
    };
  const topic = /^\/hsk5\/([a-z]+)$/.exec(path)?.[1];
  if (topic) {
    const name = hsk5TopicName(topic);
    return name
      ? {
          title: `HSK 5급 단어 · ${name} | ${SITE_NAME}`,
          description: `HSK 5급 ${name} 단어를 뜻·예문·음성과 함께 외워요. 뜻 가리기로 스스로 확인할 수 있어요.`,
        }
      : NOT_FOUND;
  }
  const m = /^\/ep\/(\d+)\/(\d+)$/.exec(path);
  if (!m) return NOT_FOUND;
  const [, ep, no] = m as unknown as [string, string, string];
  const base: PageMeta = {
    title: `${ep}화 ${no}회차 중국어 회화 학습 | ${SITE_NAME}`,
    description: `${ep}화 ${no}회차: 영상 보기, 오늘의 패턴과 단어, 롤플레잉, 말문 열기로 중국어 말하기를 연습해요.`,
  };
  if (!episodes) return base;
  const episode = episodes.find((e) => String(e.episode) === ep);
  const session = episode?.sessions.find((s) => String(s.no) === no);
  if (!episode || !session) return NOT_FOUND;
  const name = episodeLabel(episode);
  return {
    title: `${name} ${no}회차 중국어 회화 학습 | ${SITE_NAME}`,
    description: `${name} ${no}회차: 핵심 패턴 ${session.keyPatterns.length}개와 단어 ${session.vocab.length}개를 영상과 함께 익히고, 롤플레잉과 말문 열기로 중국어 말하기를 연습해요.`,
  };
}

/** 정식 주소: 폴더형 HTML(…/index.html) 로 배포되므로 끝 슬래시를 붙인다 */
export function canonicalUrl(pathname: string): string {
  const p = normalizePath(pathname);
  return p === '/' ? `${SITE_URL}/` : `${SITE_URL}${p}/`;
}
