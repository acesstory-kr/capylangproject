// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { MeetupProvider } from '../data/context';
import { HskProvider } from '../data/hskContext';
import { validateHsk } from '../hsk/validate';
import { AppRoutes } from './AppRoutes';

afterEach(cleanup);
beforeEach(() => localStorage.clear());

const fixture = validateHsk(
  JSON.parse(
    readFileSync(resolve(process.cwd(), 'tests/fixtures/hsk/hsk4_sample.fixture.json'), 'utf8'),
  ),
)!;
const meetup = () => Promise.resolve([]);

function at(url: string, hsk: typeof fixture | null) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <MeetupProvider load={meetup}>
        <HskProvider load={() => Promise.resolve(hsk)}>
          <AppRoutes />
        </HskProvider>
      </MeetupProvider>
    </MemoryRouter>,
  );
}

describe('HSK 4급 화면', () => {
  it('데이터 파일이 없으면 준비 중을 보여 준다(홈 카드도)', async () => {
    at('/hsk', null);
    expect(await screen.findByTestId('hsk-missing')).toBeTruthy();
    expect(screen.getByText('HSK 4급 샘플은 준비 중이에요')).toBeTruthy();
    cleanup();
    at('/', null);
    expect((await screen.findByTestId('home-hsk')).textContent).toContain('준비 중');
  });

  it('헤더에 드라마·시험 메뉴, 홈에 진도 카드', async () => {
    at('/', fixture);
    expect(screen.getByRole('link', { name: '드라마' }).getAttribute('href')).toBe('/drama');
    expect(screen.getByRole('link', { name: '시험' }).getAttribute('href')).toBe('/exam');
    expect((await screen.findByTestId('home-hsk')).textContent).toBe(
      'HSK 4급 샘플 20단어 · 오늘 복습 0개익히기 · 짝꿍 · 테스트 · 복습 · 실전 대화',
    );
  });

  it('익히기: 카드를 한 번 탭하면 예문 3개와 상황 설명', async () => {
    at('/hsk', fixture);
    expect((await screen.findByTestId('hsk-learn-pos')).textContent).toContain('1 / 20');
    expect(screen.queryByTestId('hsk-learn-answer')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /提醒 단어 카드/ }));
    const ans = screen.getByTestId('hsk-learn-answer');
    expect(ans.querySelectorAll('li.cap-ex__row')).toHaveLength(3);
    expect(ans.textContent).toContain('이럴 때 써요');
    fireEvent.keyDown(window, { code: 'ArrowRight' }); // 열려 있으면 다음 단어
    expect(screen.getByTestId('hsk-learn-pos').textContent).toContain('2 / 20');
  });

  it('테스트: 틀리면 오답에 모이고 카피바라가 "괜찮아, 다시!"', async () => {
    at('/hsk?step=test', fixture);
    fireEvent.click(await screen.findByRole('button', { name: '테스트 시작' }));
    const prompt = screen.getByTestId('hsk-prompt');
    expect(prompt).toBeTruthy();
    const kind = screen.getByTestId('hsk-kind').textContent;
    if (kind === '문장 완성') return; // 이 종류는 e2e 에서 확인
    const buttons = screen.getAllByRole('button').filter((b) => b.classList.contains('hsk-choice'));
    expect(buttons).toHaveLength(4);
    // 정답이 아닌 보기를 눌러 본다: 정답 칸은 이후 is-right 로 표시된다
    fireEvent.click(buttons[0]!);
    expect(buttons.some((b) => b.classList.contains('is-right'))).toBe(true);
    const wrong = buttons[0]!.classList.contains('is-wrong');
    expect(screen.getByTestId(wrong ? 'capy-oops' : 'capy-cheer')).toBeTruthy();
    if (wrong) expect(screen.getByText('괜찮아, 다시!')).toBeTruthy();
    expect(
      JSON.parse(localStorage.getItem('cl-capy-hsk-progress-v1') ?? '{}').wrong?.length ?? 0,
    ).toBe(wrong ? 1 : 0);
  });
});
