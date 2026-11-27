import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { loadYouTubeApi } from './loadYouTubeApi';
import { createSegmentController, type SegmentController } from './segmentController';
import type { PlaySegment, RepeatCount, SegmentPlayerState, YTNamespace } from './types';

export interface UseSegmentPlayerOptions {
  videoId: string;
  segment: PlaySegment | null;
  /** 테스트/주입용. 기본은 실제 IFrame API 로더 */
  loadApi?: () => Promise<YTNamespace>;
  pollMs?: number;
  repeatGapMs?: number;
}

export interface UseSegmentPlayerResult {
  state: SegmentPlayerState;
  /** 플레이어가 들어갈 빈 div에 붙인다. YouTube가 이 div를 iframe으로 교체한다. */
  attachContainer: (el: HTMLElement | null) => void;
  play: () => void;
  /** 구간 처음부터 다시 재생(다시 듣기) */
  restart: () => void;
  pause: () => void;
  setRepeat: (n: RepeatCount) => void;
  setRate: (r: number) => void;
  getCurrentTime: () => number | null;
  /** Q-3 실측용 */
  getMetrics: () => ReturnType<SegmentController['getMetrics']>;
}

const SSR_STATE: SegmentPlayerState = {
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

/**
 * YouTube 구간 반복 훅. 화면 진입만으로는 재생하지 않는다(Q-6).
 * 반복 UI는 반드시 플레이어 아래 줄에 둔다(영상 위 오버레이 금지, frontend-v2 1.4).
 */
export function useSegmentPlayer(options: UseSegmentPlayerOptions): UseSegmentPlayerResult {
  const { videoId, segment, loadApi, pollMs, repeatGapMs } = options;
  const [host, setHost] = useState<HTMLElement | null>(null);
  const controller = useMemo(
    () => createSegmentController({ videoId, pollMs, repeatGapMs }),
    [videoId, pollMs, repeatGapMs],
  );

  const state = useSyncExternalStore(controller.subscribe, controller.getState, () => SSR_STATE);

  // loadApi가 매 렌더 새 함수여도 플레이어를 다시 만들지 않도록 ref로 보관
  const loadApiRef = useRef(loadApi);
  useEffect(() => {
    loadApiRef.current = loadApi;
  });

  useEffect(() => {
    if (!host) return;
    let cancelled = false;
    let instance: { destroy(): void } | null = null;
    const target = document.createElement('div');
    host.appendChild(target);
    controller.beginLoading();
    (loadApiRef.current ?? loadYouTubeApi)()
      .then((YT) => {
        if (cancelled) return;
        instance = new YT.Player(target, {
          videoId,
          width: '100%',
          height: '100%',
          // 기본 컨트롤·키보드는 건드리지 않는다(frontend-v2 1.4). autoplay 파라미터 없음(Q-6).
          playerVars: { playsinline: 1, origin: window.location.origin },
          events: controller.events,
        });
      })
      .catch(() => {
        if (cancelled) return;
        controller.fail(5);
      });
    return () => {
      cancelled = true;
      controller.destroy();
      try {
        instance?.destroy(); // onReady 전에 닫혀도 누수가 없도록
      } catch {
        /* 이미 파괴됨 */
      }
      target.remove();
    };
  }, [host, controller, videoId]);

  useEffect(() => {
    controller.setSegment(segment);
  }, [controller, segment?.id, segment?.start, segment?.end]); // eslint-disable-line react-hooks/exhaustive-deps

  const attachContainer = useCallback((el: HTMLElement | null) => setHost(el), []);

  return {
    state,
    attachContainer,
    play: controller.play,
    restart: controller.restart,
    pause: controller.pause,
    setRepeat: controller.setRepeat,
    setRate: controller.setRate,
    getCurrentTime: controller.getCurrentTime,
    getMetrics: controller.getMetrics,
  };
}
