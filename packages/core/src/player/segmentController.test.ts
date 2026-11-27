import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSegmentController, type SegmentController } from './segmentController';
import { FakePlayer } from './fakeYouTube';
import { gradeTolerance } from './tolerance';
import { YT_STATE, type RepeatCount } from './types';

const SEG = { id: 's1', start: 10, end: 14 };

function setup(opts: { repeatGapMs?: number } = {}): { c: SegmentController; p: FakePlayer } {
  const c = createSegmentController({
    videoId: 'abc',
    pollMs: 100,
    repeatGapMs: opts.repeatGapMs ?? 1000,
  });
  const p = new FakePlayer({ videoId: 'abc', events: c.events });
  p.ready();
  return { c, p };
}

/** 가짜 시계를 50ms씩 흘리며 플레이어 시간도 같이 흘린다 */
function run(p: FakePlayer, ms: number): void {
  for (let t = 0; t < ms; t += 50) {
    p.advance(50);
    vi.advanceTimersByTime(50);
  }
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Q-6 사용자 조작 후에만 재생', () => {
  it('준비되고 구간을 지정해도 재생을 시작하지 않는다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    run(p, 3000);
    expect(p.count('play')).toBe(0);
    expect(c.getState().status).toBe('ready');
    expect(c.getState().userActivated).toBe(false);
  });

  it('play()를 누르면 start로 이동 후 재생한다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.play();
    expect(p.calls).toEqual(['seek:10', 'play']);
    expect(c.getState().userActivated).toBe(true);
  });

  it('재생 중 구간을 바꾸면 이어서 재생, 정지 상태에서 바꾸면 재생하지 않는다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.play();
    run(p, 500);
    c.setSegment({ id: 's2', start: 20, end: 23 });
    expect(p.calls.slice(-2)).toEqual(['seek:20', 'play']);

    c.pause();
    const before = p.calls.length;
    c.setSegment({ id: 's3', start: 30, end: 33 });
    expect(p.calls.length).toBe(before);
    expect(c.getState().status).toBe('ready');
  });
});

describe('Q-3 구간 반복', () => {
  it('3회 반복: 끝 넘침 0.5초 이내, 시작 오차 목표 이내, 3번째 후 종료', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.setRepeat(3);
    c.play();
    run(p, 30000);
    const st = c.getState();
    expect(st.status).toBe('ended');
    expect(st.repeatsDone).toBe(3);
    expect(p.count('seek')).toBe(3); // 처음 1 + 반복 2
    const g = gradeTolerance(c.getMetrics());
    expect(g.end).toBe('allowed');
    expect(c.getMetrics().endOvershootSec!).toBeLessThanOrEqual(0.5);
    expect(g.start).toBe('target');
  });

  it('반복 사이에 쉬는 시간(1초)을 둔다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.setRepeat(3);
    c.play();
    run(p, 4000); // 10 -> 14 재생
    expect(p.state).toBe(YT_STATE.PAUSED); // 쉬는 중
    expect(c.getState().status).toBe('playing'); // 쉬는 시간 동안 '일시정지'로 보이지 않는다
    const seeksBefore = p.count('seek');
    run(p, 500);
    expect(p.count('seek')).toBe(seeksBefore);
    run(p, 700);
    expect(p.count('seek')).toBe(seeksBefore + 1);
    expect(p.state).toBe(YT_STATE.PLAYING);
  });

  it('2배속에서도 끝 넘침 0.5초 이내', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.setRate(2);
    c.play();
    run(p, 3000);
    expect(c.getMetrics().endOvershootSec!).toBeLessThanOrEqual(0.5);
    expect(c.getState().status).toBe('ended');
  });

  it('무한 반복은 계속 돈다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.setRepeat('infinite');
    c.play();
    run(p, 60000);
    expect(c.getState().status).toBe('playing');
    expect(c.getState().repeatsDone).toBeGreaterThan(8);
  });

  it('seek가 1초 어긋나도 허용 범위(allowed)로 판정된다', () => {
    const { c, p } = setup();
    p.seekJitter = 0.8;
    c.setSegment(SEG);
    c.play();
    run(p, 200);
    expect(gradeTolerance(c.getMetrics()).start).toBe('allowed');
  });

  it('사용자가 진행바로 구간 밖(1.5초 초과)으로 이동하면 반복을 끈다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.setRepeat('infinite');
    c.play();
    run(p, 2000); // seek 직후 유예(1.5초) 지남
    p.userSeek(100);
    run(p, 300);
    expect(c.getState().repeatOff).toBe('left-segment');
    run(p, 20000);
    expect(p.count('seek')).toBe(1); // 더 이상 되감지 않음
  });

  it('seek 반영 전 옛 위치(구간 밖)는 유예 시간 동안 무시한다', () => {
    const { c, p } = setup();
    p.time = 500; // 구간 끝보다 한참 뒤에서 시작
    c.setSegment(SEG);
    c.play();
    // fake는 seekTo 즉시 반영하므로, 반영 지연을 흉내: 시간을 다시 옛 위치로
    p.userSeek(500);
    run(p, 300);
    expect(c.getState().repeatOff).toBeNull();
    expect(c.getState().repeatsDone).toBe(0);
  });

  it('광고 등으로 영상 ID가 달라 보이면 구간 로직을 쉰다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.play();
    p.currentVideoId = 'ad-xyz';
    p.time = 99;
    run(p, 1000);
    expect(c.getState().repeatOff).toBeNull();
    expect(p.count('seek')).toBe(1);
  });
});

describe('자동 재개 차단', () => {
  it('반복 재개가 차단되면 blocked, 다시 누르면 이어서 센다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.setRepeat(3);
    c.play();
    run(p, 4000); // 1회 끝
    p.blockPlay = true;
    run(p, 1200); // 재개 시도 -> onAutoplayBlocked
    expect(c.getState().status).toBe('blocked');
    p.blockPlay = false;
    c.play();
    expect(c.getState().status).toBe('playing');
    expect(c.getState().repeatsDone).toBe(1);
  });

  it('이벤트 없이 재생이 시작되지 않아도 일정 시간 뒤 blocked', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.setRepeat(3);
    c.play();
    run(p, 4000);
    p.playVideo = () => {
      p.calls.push('play');
    }; // 조용히 무시
    run(p, 1000 + 1600);
    expect(c.getState().status).toBe('blocked');
  });
});

describe('오류 처리', () => {
  it.each([101, 150])('오류 %i -> 임베드 불가 안내와 YouTube 링크', (code) => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.events.onError!({ target: p, data: code });
    const s = c.getState();
    expect(s.status).toBe('error');
    expect(s.error?.kind).toBe('embed-blocked');
    expect(s.error?.message).toContain('앱 안에서 재생할 수 없어요');
    expect(s.error?.watchUrl).toBe('https://www.youtube.com/watch?v=abc&t=10s');
    c.play();
    expect(p.count('play')).toBe(0); // 오류 상태에서는 재생 시도 안 함
  });

  it('오류 100/153/2/5는 종류가 구분된다', () => {
    const kinds = [100, 153, 2, 5].map((code) => {
      const { c, p } = setup();
      c.events.onError!({ target: p, data: code });
      return c.getState().error?.kind;
    });
    expect(kinds).toEqual(['unavailable', 'referrer', 'bad-request', 'unknown']);
  });

  it('로드가 10초 안에 끝나지 않으면 오류', () => {
    const c = createSegmentController({ videoId: 'abc' });
    c.beginLoading();
    vi.advanceTimersByTime(10001);
    expect(c.getState().error?.kind).toBe('load-timeout');
  });

  it('준비되면 로드 시간 초과 타이머가 꺼진다', () => {
    const c = createSegmentController({ videoId: 'abc' });
    c.beginLoading();
    new FakePlayer({ videoId: 'abc', events: c.events }).ready();
    vi.advanceTimersByTime(20000);
    expect(c.getState().status).toBe('ready');
  });
});

describe('재생 속도', () => {
  it('지원 속도 중 가장 가까운 값을 요청하고 실제 값을 상태에 반영한다', () => {
    const { c, p } = setup();
    c.setRate(1.3);
    expect(p.rate).toBe(1.25);
    expect(c.getState().rate).toBe(1.25);
    expect(c.getState().availableRates).toEqual(p.rates);
  });
  it('플레이어가 속도를 안 바꾸면 실제 값을 따른다', () => {
    const { c, p } = setup();
    p.setPlaybackRate = () => {};
    c.setRate(0.5);
    expect(c.getState().rate).toBe(1);
  });
});

describe('gradeTolerance', () => {
  it('Q-3 경계값', () => {
    expect(gradeTolerance({ startErrorSec: 0.5, endOvershootSec: 0.5 })).toEqual({
      start: 'target',
      end: 'allowed',
    });
    expect(gradeTolerance({ startErrorSec: -1.0, endOvershootSec: 0.51 })).toEqual({
      start: 'allowed',
      end: 'fail',
    });
    expect(gradeTolerance({ startErrorSec: 1.01, endOvershootSec: -0.3 })).toEqual({
      start: 'fail',
      end: 'allowed',
    });
    expect(gradeTolerance({ startErrorSec: null, endOvershootSec: null })).toEqual({
      start: 'unmeasured',
      end: 'unmeasured',
    });
  });
});

describe('seek 직후 옛 위치 반환(도착 확인 전 종료 판정 금지)', () => {
  /** 구간이 끝났다고 알린 순간 실제 재생 위치(p.time)를 기록한다 */
  function trackEnds(c: SegmentController, p: FakePlayer): number[] {
    const ends: number[] = [];
    let last = c.getState().repeatsDone;
    c.subscribe(() => {
      const d = c.getState().repeatsDone;
      if (d > last) ends.push(p.time);
      last = d;
    });
    return ends;
  }

  it('a. 같은 문장 10회 반복: 매 회 실제로 end까지 진행한다', () => {
    const { c, p } = setup({ repeatGapMs: 1000 });
    p.staleAfterSeek = 5;
    c.setSegment(SEG);
    c.setRepeat(10 as unknown as RepeatCount); // 테스트용 임의 횟수
    const ends = trackEnds(c, p);
    c.play();
    run(p, 120000);
    expect(c.getState().repeatsDone).toBe(10);
    expect(ends).toHaveLength(10);
    for (const t of ends) expect(t).toBeGreaterThanOrEqual(SEG.end - 0.2);
  });

  it('b. 재생 중 바로 앞 문장을 고르면 처음부터 끝까지 재생한다', () => {
    const { c, p } = setup();
    p.staleAfterSeek = 5;
    const A = { id: 'a', start: 10, end: 14 };
    const B = { id: 'b', start: 14, end: 18 };
    c.setSegment(B);
    c.play();
    run(p, 500); // B 안(약 14.5초)에서 재생 중
    c.setSegment(A);
    const ends = trackEnds(c, p);
    run(p, 8000);
    expect(ends).toHaveLength(1);
    expect(ends[0]).toBeGreaterThanOrEqual(A.end - 0.2);
    expect(c.getState().repeatOff).toBeNull();
  });

  it('c. A-B-A-B 빠른 전환 20회 뒤 마지막 문장이 처음부터 끝까지 재생된다', () => {
    const { c, p } = setup();
    p.staleAfterSeek = 5;
    const A = { id: 'a', start: 10, end: 14 };
    const B = { id: 'b', start: 14, end: 18 };
    c.setSegment(A);
    c.play();
    for (let i = 0; i < 20; i++) {
      run(p, 300);
      c.setSegment(i % 2 === 0 ? B : A);
    }
    // 마지막으로 고른 문장 = A (i=19)
    const ends = trackEnds(c, p);
    run(p, 8000);
    expect(ends).toHaveLength(1);
    expect(ends[0]).toBeGreaterThanOrEqual(A.end - 0.2);
  });

  it('seek가 끝내 도착하지 않으면 seekTo를 한 번 더 보내고 retry를 기록한다', () => {
    const { c, p } = setup();
    p.staleAfterSeek = 20; // 약 2초간 옛 위치
    c.setSegment(SEG);
    c.play();
    run(p, 3000);
    expect(p.count('seek')).toBe(2);
    expect(c.getMetrics().seekRetries).toBe(1);
  });
});

describe('다시 듣기(restart)', () => {
  it('구간 중간에서 일시정지한 뒤 restart하면 이어 재생하지 않고 처음부터 재생한다', () => {
    const { c, p } = setup();
    c.setSegment(SEG);
    c.play();
    run(p, 2000);
    c.pause();
    c.play(); // 일반 재생은 이어서
    expect(p.calls.at(-1)).toBe('play');
    expect(p.calls.at(-2)).not.toBe('seek:10');
    c.pause();
    c.restart();
    expect(p.calls.slice(-2)).toEqual(['seek:10', 'play']);
    expect(c.getState().status).toBe('playing');
    expect(c.getState().repeatsDone).toBe(0);
  });
});
