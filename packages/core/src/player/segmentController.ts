import { loadTimeoutError, mapYouTubeError } from './errors';
import {
  YT_STATE,
  type PlaySegment,
  type RepeatCount,
  type SegmentMetrics,
  type SegmentPlayerState,
  type YTEvent,
  type YTEvents,
  type YTPlayerLike,
} from './types';

export interface SegmentControllerOptions {
  videoId: string;
  /** getCurrentTime 폴링 주기(ms). frontend-v2: 100~250 */
  pollMs?: number;
  /** 반복 사이 쉬는 시간(ms). 기존 프로토타입 1초 */
  repeatGapMs?: number;
  /** 로드 제한 시간(ms) */
  loadTimeoutMs?: number;
  /** 자동 재개가 막혔는지 확인하기까지 기다리는 시간(ms) */
  resumeCheckMs?: number;
}

/** 끝에 이만큼(초) 못 미쳐도 끝으로 본다. 폴링 간격 때문에 넘치는 양을 줄이기 위함. */
const END_LEAD_SEC = 0.1;
/** 사용자가 진행바로 구간 밖으로 이만큼(초) 이상 나가면 반복 해제(frontend-v2 1.2) */
const LEAVE_MARGIN_SEC = 1.5;
/** 우리가 seek한 직후 위치가 안정될 때까지 구간 밖 판정을 미루는 시간(ms) */
const SEEK_GRACE_MS = 1500;
/** seek 도착 확인 범위: 샘플 t가 [start - 이 값, end - END_LEAD_SEC) 안 */
const ARRIVE_MARGIN_SEC = 0.5;

export interface SegmentController {
  readonly events: YTEvents;
  getState(): SegmentPlayerState;
  getMetrics(): SegmentMetrics;
  /** 현재 재생 위치(초). 상태에 넣지 않는다(틱마다 리렌더 방지). */
  getCurrentTime(): number | null;
  subscribe(listener: () => void): () => void;
  /** 로드 시간 초과 감시 시작 */
  beginLoading(): void;
  /** 구간 교체. 이전에 재생 중이었고 사용자가 재생을 누른 적이 있으면 이어서 재생(Q-6). */
  setSegment(seg: PlaySegment | null): void;
  /** 사용자 조작(클릭/탭) 안에서만 호출한다. */
  play(): void;
  /** 사용자 조작 안에서: 일시정지 위치와 상관없이 구간 처음부터 다시 재생한다(다시 듣기). */
  restart(): void;
  pause(): void;
  setRepeat(total: RepeatCount): void;
  setRate(rate: number): void;
  /** API 스크립트 로드 실패 등 플레이어 밖의 오류를 오류 상태로 바꾼다. */
  fail(code: number): void;
  destroy(): void;
}

export function createSegmentController(opts: SegmentControllerOptions): SegmentController {
  const pollMs = opts.pollMs ?? 100;
  const gapMs = opts.repeatGapMs ?? 1000;
  const loadTimeoutMs = opts.loadTimeoutMs ?? 10000;
  const resumeCheckMs = opts.resumeCheckMs ?? 1500;

  let player: YTPlayerLike | null = null;
  let segment: PlaySegment | null = null;
  let state: SegmentPlayerState = {
    status: 'loading',
    error: null,
    segmentId: null,
    repeatTotal: 1,
    repeatsDone: 0,
    repeatOff: null,
    rate: 1,
    availableRates: [1],
    userActivated: false,
  };
  let metrics: SegmentMetrics = { startErrorSec: null, endOvershootSec: null };
  const listeners = new Set<() => void>();

  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let gapTimer: ReturnType<typeof setTimeout> | null = null;
  let resumeTimer: ReturnType<typeof setTimeout> | null = null;
  let loadTimer: ReturnType<typeof setTimeout> | null = null;
  let graceUntil = 0;
  let awaitingArrival = false;
  let seekRetried = false;
  let lastSampleT: number | null = null;
  let destroyed = false;

  function set(patch: Partial<SegmentPlayerState>): void {
    const next = { ...state, ...patch };
    const changed = (Object.keys(next) as (keyof SegmentPlayerState)[]).some((k) => {
      const a = next[k];
      const b = state[k];
      return Array.isArray(a) && Array.isArray(b) ? a.join() !== b.join() : a !== b;
    });
    if (!changed) return;
    state = next;
    listeners.forEach((l) => l());
  }

  const clear = {
    poll() {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = null;
    },
    gap() {
      if (gapTimer) clearTimeout(gapTimer);
      gapTimer = null;
    },
    resume() {
      if (resumeTimer) clearTimeout(resumeTimer);
      resumeTimer = null;
    },
    load() {
      if (loadTimer) clearTimeout(loadTimer);
      loadTimer = null;
    },
  };

  function startPoll(): void {
    if (pollTimer || destroyed) return;
    pollTimer = setInterval(tick, pollMs);
  }

  function startFromSegmentStart(): void {
    if (!player || !segment) return;
    graceUntil = Date.now() + SEEK_GRACE_MS;
    awaitingArrival = true;
    seekRetried = false;
    player.seekTo(segment.start, true);
    player.playVideo();
    startPoll();
  }

  function onSegmentEnd(): void {
    if (!player) return;
    const done = state.repeatsDone + 1;
    const total = state.repeatTotal;
    if (total !== 'infinite' && done >= total) {
      set({ repeatsDone: done, status: 'ended' });
      clear.poll();
      player.pauseVideo();
      return;
    }
    set({ repeatsDone: done });
    // 반복 사이 쉬는 시간: 일시정지 후 타이머로 재개. 이 사이 PAUSED 이벤트는 무시한다.
    clear.gap();
    gapTimer = setTimeout(() => {
      gapTimer = null;
      if (!player || !segment || destroyed) return;
      startFromSegmentStart();
      // 사용자 조작 없는 재개이므로 브라우저가 막을 수 있다 -> 일정 시간 뒤 확인
      clear.resume();
      resumeTimer = setTimeout(() => {
        resumeTimer = null;
        if (!player || state.status !== 'playing') return;
        const s = player.getPlayerState();
        if (s !== YT_STATE.PLAYING && s !== YT_STATE.BUFFERING) markBlocked();
      }, resumeCheckMs);
    }, gapMs);
    player.pauseVideo(); // gapTimer를 먼저 걸어 둬야 이 PAUSED 이벤트가 무시된다
  }

  function markBlocked(): void {
    clear.poll();
    clear.resume();
    set({ status: 'blocked' });
  }

  function tick(): void {
    if (!player || !segment || state.status === 'error') return;
    if (gapTimer) return;
    if (player.getPlayerState() !== YT_STATE.PLAYING) return;
    // 광고 등으로 영상 ID가 바뀌면 구간 로직을 쉰다(광고는 가리거나 막지 않는다).
    const vid = player.getVideoData?.().video_id;
    if (vid && vid !== opts.videoId) return;

    const t = player.getCurrentTime();
    lastSampleT = t;
    if (awaitingArrival) {
      // 우리가 seek한 뒤에는 도착을 확인하기 전까지 종료·이탈 판정을 하지 않는다.
      // (seek 직후 getCurrentTime이 옛 위치를 돌려줄 수 있다)
      if (t >= segment.start - ARRIVE_MARGIN_SEC && t < segment.end - END_LEAD_SEC) {
        awaitingArrival = false;
        metrics = { ...metrics, startErrorSec: t - segment.start };
      } else if (Date.now() < graceUntil) {
        return;
      } else if (!seekRetried) {
        seekRetried = true;
        graceUntil = Date.now() + SEEK_GRACE_MS;
        metrics = { ...metrics, seekRetries: (metrics.seekRetries ?? 0) + 1 };
        player.seekTo(segment.start, true);
        return;
      } else {
        awaitingArrival = false; // 그래도 안 되면 기존 판정으로 처리
      }
    }
    const inRange = t >= segment.start - LEAVE_MARGIN_SEC && t <= segment.end + LEAVE_MARGIN_SEC;
    if (!inRange) {
      if (Date.now() < graceUntil) return; // 우리 seek가 아직 반영 중
      set({ repeatOff: 'left-segment' });
      clear.poll();
      return;
    }
    if (t >= segment.end - END_LEAD_SEC) {
      metrics = { ...metrics, endOvershootSec: t - segment.end };
      onSegmentEnd();
    }
  }

  function fail(code: number): void {
    clear.poll();
    clear.gap();
    clear.resume();
    clear.load();
    set({ status: 'error', error: mapYouTubeError(code, opts.videoId, segment?.start) });
  }

  const events: YTEvents = {
    onReady(e: YTEvent) {
      player = e.target;
      clear.load();
      const rates = safe(() => player!.getAvailablePlaybackRates(), [1]);
      set({
        status: state.status === 'error' ? 'error' : 'ready',
        availableRates: rates.length ? rates : [1],
        rate: safe(() => player!.getPlaybackRate(), 1),
      });
    },
    onStateChange(e: YTEvent<number>) {
      switch (e.data) {
        case YT_STATE.PLAYING:
          if (state.status === 'error') return;
          clear.resume();
          // YouTube 자체 재생 버튼도 사용자 조작이다.
          set({ status: 'playing', userActivated: true });
          if (segment && !state.repeatOff) startPoll();
          break;
        case YT_STATE.PAUSED:
          if (gapTimer || state.status === 'ended' || state.status === 'error') return;
          if (state.status === 'blocked') return;
          clear.poll();
          set({ status: 'paused' });
          break;
        case YT_STATE.ENDED:
          // 영상 자체가 구간 끝보다 먼저 끝난 경우도 구간 끝으로 처리
          if (segment && !state.repeatOff && state.status === 'playing') onSegmentEnd();
          else if (state.status !== 'error') {
            clear.poll();
            set({ status: 'ended' });
          }
          break;
        default:
          break;
      }
    },
    onError(e: YTEvent<number>) {
      fail(e.data);
    },
    onPlaybackRateChange(e: YTEvent<number>) {
      set({ rate: e.data });
    },
    onAutoplayBlocked() {
      markBlocked();
    },
  };

  return {
    events,
    getState: () => state,
    getMetrics: () => metrics,
    getCurrentTime: () => (player ? safe(() => player!.getCurrentTime(), lastSampleT) : null),
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    beginLoading() {
      clear.load();
      loadTimer = setTimeout(() => {
        loadTimer = null;
        if (state.status === 'loading') {
          set({ status: 'error', error: loadTimeoutError(opts.videoId, segment?.start) });
        }
      }, loadTimeoutMs);
    },
    setSegment(seg) {
      const wasPlaying = state.status === 'playing' && state.userActivated;
      const same =
        seg !== null &&
        segment !== null &&
        seg.id === segment.id &&
        seg.start === segment.start &&
        seg.end === segment.end;
      if (same) return;
      segment = seg;
      clear.gap();
      clear.resume();
      metrics = { startErrorSec: null, endOvershootSec: null };
      awaitingArrival = false;
      set({
        segmentId: seg?.id ?? null,
        repeatsDone: 0,
        repeatOff: null,
        status:
          state.status === 'error' || state.status === 'loading'
            ? state.status
            : wasPlaying
              ? 'playing'
              : 'ready',
      });
      if (!seg) {
        clear.poll();
        return;
      }
      // Q-6: 이전에 재생 중이었으면 이어서 재생. 아니면 재생 버튼을 보여 주고 아무것도 시작하지 않는다.
      if (wasPlaying && player) startFromSegmentStart();
      else clear.poll();
    },
    play() {
      if (!player || state.status === 'error' || state.status === 'loading') return;
      set({ userActivated: true, repeatOff: null });
      clear.gap();
      clear.resume();
      if (!segment) {
        player.playVideo();
        return;
      }
      const st = state.status;
      if (st === 'blocked') {
        // 반복 횟수는 이어서 센다
        set({ status: 'playing' });
        startFromSegmentStart();
        return;
      }
      if (st === 'paused') {
        const t = safe(() => player!.getCurrentTime(), null);
        if (t !== null && t >= segment.start - LEAVE_MARGIN_SEC && t < segment.end - END_LEAD_SEC) {
          player.playVideo();
          startPoll();
          return;
        }
      }
      set({ repeatsDone: 0, status: 'playing' });
      startFromSegmentStart();
    },
    restart() {
      if (!player || !segment || state.status === 'error' || state.status === 'loading') return;
      clear.gap();
      clear.resume();
      set({ userActivated: true, repeatOff: null, repeatsDone: 0, status: 'playing' });
      startFromSegmentStart();
    },
    pause() {
      if (!player) return;
      clear.gap();
      clear.resume();
      clear.poll();
      if (state.status === 'playing' || state.status === 'blocked') set({ status: 'paused' });
      player.pauseVideo();
    },
    setRepeat(total) {
      set({ repeatTotal: total, repeatOff: null });
      if (segment && state.status === 'playing') startPoll();
    },
    setRate(rate) {
      if (!player || !(rate > 0)) return;
      const rates = state.availableRates;
      // 지원 속도 중 가장 가까운 값만 요청한다(공식: 변경이 보장되지는 않음)
      const target = rates.reduce(
        (best, r) => (Math.abs(r - rate) < Math.abs(best - rate) ? r : best),
        rates[0] ?? 1,
      );
      player.setPlaybackRate(target);
      set({ rate: safe(() => player!.getPlaybackRate(), target) });
    },
    fail,
    destroy() {
      destroyed = true;
      clear.poll();
      clear.gap();
      clear.resume();
      clear.load();
      listeners.clear();
      safe(() => player?.destroy(), undefined);
      player = null;
    },
  };
}

function safe<T, F>(fn: () => T, fallback: F): T | F {
  try {
    return fn();
  } catch {
    return fallback;
  }
}
