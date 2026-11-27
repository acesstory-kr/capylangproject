// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { srs, type MeetupEpisode, type MeetupRoleplay, type MeetupSession } from '@capylang/core';
import { MeetupProvider } from '../data/context';
import { AppRoutes } from './AppRoutes';
import { reviewItemId, setMeetupSrs, toggleSaved } from '../review/meetupSrs';

afterEach(cleanup);

const S = (zh: string, ko = '뜻') => ({ zh, pinyin: 'pīnyīn', ko });

const rp = (id: string): MeetupRoleplay => ({
  id,
  title: `대본 ${id}`,
  situation: '상황 설명',
  roles: [
    { id: 'a', name: 'A', desc: '첫째' },
    { id: 'b', name: 'B', desc: '둘째' },
  ],
  patterns: ['벌써'],
  lines: [
    { role: 'a', ...S('都八点了。', '벌써 8시야.') },
    { role: 'b', ...S('我知道。', '알아.') },
  ],
});

function session(no: number): MeetupSession {
  return {
    no,
    title: `1화 · ${no}회차`,
    watch: { startSec: 100, endSec: 700 },
    netflix: { startSec: 98, endSec: 700 },
    vocab: [{ zh: '老师', pinyin: 'lǎoshī', pos: '명사', ko: '선생님' }],
    collocations: [{ ...S('听清楚'), pattern: 'p', level: 'HSK3', example: S('我没听清楚。') }],
    keyPatterns: [
      {
        patterns: [
          { id: 'P1', form: '都…了', name: '벌써', meaning: '이미 ~했다', explain: '설명 글' },
        ],
        examples: [S('都十点了。')],
      },
      {
        patterns: [
          { id: 'P2', form: '被', name: '피동', meaning: '~당하다', explain: '피동 설명' },
        ],
        examples: [S('我被骂了。')],
      },
    ],
    roleplaysA: [rp('A1'), rp('A2')],
    roleplayB: rp('B'),
    smalltalk: [{ id: 'T1', q: S('你好吗？', '잘 지내?'), answers: [S('我很好。', '잘 지내.')] }],
    tips: [{ ...S('初次见面。'), when: '처음 만날 때' }],
    corners: [],
  };
}

const EP: MeetupEpisode = {
  version: 1,
  episode: 1,
  videoId: 'VID12345678',
  sessions: [session(1), session(2), session(3)],
};
const load = () => Promise.resolve([EP]);

function Where() {
  const l = useLocation();
  return <output data-testid="loc">{l.pathname + l.search}</output>;
}
function at(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <MeetupProvider load={load}>
        <AppRoutes />
        <Where />
      </MeetupProvider>
    </MemoryRouter>,
  );
}

describe('홈', () => {
  it('회차 카드 목록과 환영 카드', async () => {
    at('/');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('카피바라 중국어 연구소');
    const links = await screen.findAllByRole('link', { name: /1화 · \d회차/ });
    expect(links).toHaveLength(3);
    expect(links[0]!.getAttribute('href')).toBe('/ep/1/1');
  });

  it('화면 어디에도 드라마 제목이 없다', async () => {
    const { container } = at('/');
    await screen.findAllByRole('link', { name: /회차/ });
    expect(container.textContent).not.toMatch(/偷偷藏不住|비밀|숨길 수 없는/);
  });

  it('정책 링크 자리가 있다', () => {
    at('/');
    expect(screen.getByRole('link', { name: '개인정보처리방침' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '이용약관' })).toBeTruthy();
    expect(screen.getByRole('link', { name: '문의' })).toBeTruthy();
  });
});

describe('회차 페이지', () => {
  it('제목, 3단계 탭(예습·롤플레잉·말문 열기), 블로그 글 자리', async () => {
    at('/ep/1/2');
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('1화 · 2회차');
    // 큰 화면 이름(폰 화면은 아이콘 + 짧은 이름이 아래 탭 막대에)
    expect(
      screen.getAllByRole('tab').map((t) => t.querySelector('.cap-tab__long')?.textContent),
    ).toEqual(['① 예습', '② 롤플레잉', '③ 말문 열기']);
    expect(screen.getByTestId('blog-slot').textContent).toContain('블로그 글 보기');
  });

  it('영상 탭: 넷플릭스 구간은 시각만, 링크 없음', async () => {
    at('/ep/1/1');
    const box = await screen.findByTestId('range-netflix');
    expect(box.textContent).toContain('1:38 ~ 11:40');
    expect(box.querySelector('a')).toBeNull();
  });

  it('탭을 바꾸면 URL 쿼리에 반영된다', async () => {
    at('/ep/1/1');
    fireEvent.click(await screen.findByRole('tab', { name: /② 롤플레잉/ }));
    expect(screen.getByTestId('loc').textContent).toBe('/ep/1/1?tab=roleplay');
  });

  it('예습은 단계별로 하나씩: 영상 → (핵심 문장) → 오늘의 표현 → 시험지·해설지, 예전 ?tab=learn 은 오늘의 표현', async () => {
    at('/ep/1/1');
    expect(
      (await screen.findByRole('heading', { level: 2, name: /영상 보기/ })).textContent,
    ).toContain('①');
    expect(screen.queryByTestId('prep-learn')).toBeNull();
    const steps = [
      ...screen.getByRole('radiogroup', { name: '예습 단계' }).querySelectorAll('[role=radio]'),
    ].map((r) => r.textContent);
    expect(steps[0]).toContain('영상 보기');
    expect(steps.at(-1)).toContain('시험지·해설지');
    fireEvent.click(screen.getByTestId('prep-next'));
    expect(screen.getByTestId('loc').textContent).toContain('step=');
    cleanup();
    at('/ep/1/1?tab=learn');
    expect(await screen.findByTestId('prep-learn')).toBeTruthy();
    expect(screen.getByRole('radio', { name: '단어 1' }).getAttribute('aria-checked')).toBe('true');
    cleanup();
    at('/ep/1/1?tab=prep&step=sheet');
    expect((await screen.findByTestId('sheet-quiz')).getAttribute('href')).toBe(
      '/ep/1/1/sheet/quiz',
    );
    expect(screen.queryByTestId('prep-next')).toBeNull();
  });

  it('오늘의 표현 > 패턴 문장: 카드는 한 번 탭하면 정답, 목록 보기도 된다', async () => {
    at('/ep/1/1?step=learn');
    fireEvent.click(await screen.findByRole('radio', { name: /패턴 문장/ }));
    expect(screen.getByTestId('deck-pos').textContent).toContain('1 / 2');
    expect(screen.queryByText('설명 글')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /뜻 카드/ }));
    expect(screen.getByText('설명 글')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '목록으로 훑기' }));
    expect(screen.getByText('설명 글')).toBeTruthy();
    expect(screen.getByText('피동 설명')).toBeTruthy();
  });

  it('단축키: → 는 정답 보기 후 다음, ← 는 이전 (입력 중에는 무시)', async () => {
    at('/ep/1/1?step=learn');
    fireEvent.click(await screen.findByRole('radio', { name: /패턴 문장/ }));
    fireEvent.keyDown(window, { code: 'ArrowRight' });
    expect(screen.getByText('설명 글')).toBeTruthy();
    fireEvent.keyDown(window, { code: 'ArrowRight' });
    expect(screen.getByTestId('deck-pos').textContent).toContain('2 / 2');
    fireEvent.keyDown(window, { code: 'ArrowLeft' });
    expect(screen.getByTestId('deck-pos').textContent).toContain('1 / 2');
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { code: 'ArrowRight' });
    expect(screen.getByTestId('deck-pos').textContent).toContain('1 / 2');
    input.remove();
  });

  it('롤플레잉: A 대본 고르기, 말풍선, 쪽집게 패널, B 전환', async () => {
    at('/ep/1/1?tab=roleplay');
    fireEvent.click(await screen.findByRole('button', { name: /대본 A1/ }));
    expect(screen.getByRole('button', { name: '전체 듣기' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /都八点了/ }).length).toBeGreaterThan(0);
    expect(screen.getByLabelText('쪽집게 패널')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /我知道/ }));
    expect(screen.getByLabelText('쪽집게 패널').textContent).toContain('2/2');
    // 소리 나는 노트: 대사마다 쪽집게 해설(형광펜 위엔 번호, 패턴 이름은 해설 줄)
    fireEvent.click(screen.getByRole('radio', { name: '소리 나는 노트' }));
    const note = screen.getByTestId('rp-note');
    expect(note.querySelectorAll('li.cap-rpnote__ln').length).toBe(2);
    expect(screen.queryByLabelText('쪽집게 패널')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '대화로 연습' }));
    fireEvent.click(screen.getByRole('radio', { name: 'B · 응용 롤플레잉' }));
    expect(screen.getByText('대본 B')).toBeTruthy();
  });

  it('말문 열기: 질문과 모범 답', async () => {
    at('/ep/1/1?tab=talk');
    expect(await screen.findByTestId('talk-question')).toBeTruthy();
    expect(screen.getByLabelText('모범 답').textContent).toContain('我很好。');
  });

  it('없는 회차는 안내', async () => {
    at('/ep/9/9');
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe(
      '찾을 수 없는 화면',
    );
  });
});

describe('소개·사용법 (/about)', () => {
  afterEach(() => localStorage.clear());
  it('처음엔 홈에 사용법 안내 줄, 소개를 한 번 보면 사라진다', async () => {
    at('/');
    expect((await screen.findByTestId('about-bar')).getAttribute('href')).toBe('/about');
    cleanup();
    at('/about');
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain(
      '드라마로 듣고',
    );
    expect(screen.getByRole('link', { name: '드라마로 시작하기' }).getAttribute('href')).toBe(
      '/drama',
    );
    cleanup();
    at('/');
    await screen.findAllByRole('heading', { level: 1 });
    expect(screen.queryByTestId('about-bar')).toBeNull();
  });
});

describe('정책·기타', () => {
  it.each([
    ['/privacy', '개인정보처리방침'],
    ['/terms', '이용약관'],
    ['/contact', '문의'],
    ['/nope/x', '찾을 수 없는 화면'],
  ])('%s', async (url, title) => {
    at(url);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title));
  });
});

describe('회차 복습 담기 (G-1)', () => {
  afterEach(() => {
    localStorage.clear();
    setMeetupSrs(null);
  });

  it('단어 [＋복습] -> 눌림 표시, 다시 누르면 빠짐. 오늘 복습에 담은 카드 수가 맞다', async () => {
    at('/ep/1/1?tab=learn');
    const btn = await screen.findByRole('button', { name: '老师 복습에 담기' });
    fireEvent.click(btn);
    const on = screen.getByRole('button', { name: '老师 복습에서 빼기' });
    expect(on.getAttribute('aria-pressed')).toBe('true');
    expect(on.textContent).toBe('✓ 복습');
    fireEvent.click(on);
    // 짝꿍 단어는 '짝꿍 단어' 칸에 있다
    fireEvent.click(screen.getByRole('radio', { name: /짝꿍 단어/ }));
    fireEvent.click(screen.getByRole('button', { name: '听清楚 복습에 담기' }));
    cleanup();
    at('/review');
    await waitFor(() =>
      expect(screen.getByTestId('review-saved').textContent).toContain('담은 카드 1개'),
    );
    // 처음 담은 카드는 5분 뒤라 지금 복습 0
    expect(screen.getByTestId('review-due').textContent).toBe('지금 복습 0개');
  });
});

describe('연속 복습 (G-3)', () => {
  afterEach(() => {
    localStorage.clear();
    setMeetupSrs(null);
  });

  it('이틀 연속 복습하면 홈에 2일째, 담은 카드 진도 막대', async () => {
    let t = new Date('2026-11-23T12:00:00Z');
    const store = srs.createSrsStore({
      storage: srs.createMemoryAdapter(),
      now: () => t,
      tz: () => 'Asia/Seoul',
    });
    setMeetupSrs(store);
    const id = reviewItemId(1, 'vocab', '老师');
    toggleSaved(store, id);
    t = new Date('2026-11-23T12:06:00Z');
    store.review(id, 'good');
    t = new Date('2026-11-24T12:00:00Z');
    store.review(id, 'good');
    at('/');
    await waitFor(() =>
      expect(screen.getByTestId('home-streak').textContent).toContain('2일째 연속 복습'),
    );
    expect(screen.getByTestId('home-streak').textContent).toContain('오늘 복습 완료');
    expect(screen.getByTestId('home-longterm').textContent).toBe('오래 기억(7일 이상 간격) 0/1');
  });

  it('복습 단계가 오른 카드는 한국어만 보고 말하기로 나온다', async () => {
    let t = new Date('2026-11-23T12:00:00Z');
    const store = srs.createSrsStore({
      storage: srs.createMemoryAdapter(),
      now: () => t,
      tz: () => 'Asia/Seoul',
    });
    setMeetupSrs(store);
    const id = reviewItemId(1, 'vocab', '老师');
    toggleSaved(store, id);
    for (const at of ['2026-11-23T12:06:00Z', '2026-11-24T12:00:00Z', '2026-11-27T12:00:00Z']) {
      t = new Date(at);
      store.review(id, 'good');
    }
    t = new Date('2026-12-05T12:00:00Z');
    at('/review');
    fireEvent.click(await screen.findByRole('button', { name: '복습 시작' }));
    const card = await screen.findByTestId('review-speaking');
    expect(card.textContent).toContain('한국어 보고 말하기');
    expect(card.textContent).not.toContain('老师');
    fireEvent.click(screen.getByRole('button', { name: /중국어로 말한 뒤/ }));
    expect(screen.getByTestId('review-speaking').textContent).toContain('老师');
  });

  it('기록이 없으면 연속 카드를 그리지 않는다', async () => {
    at('/');
    await screen.findAllByRole('link', { name: /1화 · \d회차/ });
    expect(screen.queryByTestId('home-streak')).toBeNull();
  });
});
