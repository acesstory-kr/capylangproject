// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { useSegmentPlayer } from './useSegmentPlayer';
import { createFakeYouTube } from './fakeYouTube';
import { loadYouTubeApi, resetYouTubeApiCache } from './loadYouTubeApi';
import type { YTNamespace } from './types';

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  resetYouTubeApiCache();
});

function Harness(props: { yt: YTNamespace; videoId: string; start: number }) {
  const { state, attachContainer, play } = useSegmentPlayer({
    videoId: props.videoId,
    segment: { id: `s${props.start}`, start: props.start, end: props.start + 4 },
    loadApi: () => Promise.resolve(props.yt),
  });
  return (
    <div>
      <div ref={attachContainer} data-testid="host" />
      <output data-testid="status">{state.status}</output>
      <output data-testid="err">{state.error?.kind ?? ''}</output>
      <button type="button" onClick={play}>
        재생
      </button>
    </div>
  );
}

describe('useSegmentPlayer', () => {
  it('마운트만으로는 재생하지 않고, 버튼을 누르면 구간 시작으로 이동해 재생한다', async () => {
    const { yt, players } = createFakeYouTube();
    render(<Harness yt={yt} videoId="abc" start={10} />);
    await waitFor(() => expect(players.length).toBe(1));
    act(() => players[0]!.ready());
    expect(screen.getByTestId('status').textContent).toBe('ready');
    expect(players[0]!.count('play')).toBe(0);
    act(() => screen.getByRole('button', { name: '재생' }).click());
    expect(players.length).toBe(1); // loadApi가 매 렌더 새 함수여도 플레이어는 하나
    expect(players[0]!.calls).toEqual(['seek:10', 'play']);
    expect(screen.getByTestId('status').textContent).toBe('playing');
  });

  it('오류 101을 상태로 노출하고 언마운트하면 플레이어를 파괴한다', async () => {
    const { yt, players } = createFakeYouTube();
    const { unmount } = render(<Harness yt={yt} videoId="abc" start={10} />);
    await waitFor(() => expect(players.length).toBe(1));
    act(() => players[0]!.events.onError!({ target: players[0]!, data: 101 }));
    expect(screen.getByTestId('err').textContent).toBe('embed-blocked');
    unmount();
    expect(players[0]!.destroyed).toBe(true);
  });

  it('API 로드 실패는 오류 상태가 된다', async () => {
    function Bad() {
      const { state, attachContainer } = useSegmentPlayer({
        videoId: 'abc',
        segment: null,
        loadApi: () => Promise.reject(new Error('x')),
      });
      return (
        <div>
          <div ref={attachContainer} />
          <output data-testid="s">{state.status}</output>
        </div>
      );
    }
    render(<Bad />);
    await waitFor(() => expect(screen.getByTestId('s').textContent).toBe('error'));
  });
});

describe('loadYouTubeApi', () => {
  it('스크립트를 한 번만 넣고 onYouTubeIframeAPIReady 후 resolve', async () => {
    const win = window as unknown as Window & {
      YT?: Partial<YTNamespace>;
      onYouTubeIframeAPIReady?: () => void;
    };
    const p1 = loadYouTubeApi({ win, doc: document });
    const p2 = loadYouTubeApi({ win, doc: document });
    expect(
      document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]').length,
    ).toBe(1);
    win.YT = { Player: function Player() {} as never };
    win.onYouTubeIframeAPIReady!();
    await expect(p1).resolves.toBeTruthy();
    void p2.catch(() => {});
    delete win.YT;
  });

  it('시간 초과는 reject', async () => {
    vi.useFakeTimers();
    const p = loadYouTubeApi({ win: window as never, doc: document, timeoutMs: 500 });
    const assertion = expect(p).rejects.toThrow('시간 초과');
    vi.advanceTimersByTime(600);
    await assertion;
    vi.useRealTimers();
  });
});
