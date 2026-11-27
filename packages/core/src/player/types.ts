/**
 * YouTube IFrame Player API 중 이 프로젝트가 쓰는 부분만 좁힌 타입.
 * 공식 문서(developers.google.com/youtube/iframe_api_reference)에 있는 메서드/이벤트만 사용한다.
 */

/** YT.PlayerState 값(공식 문서의 숫자). */
export const YT_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

export interface YTPlayerLike {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  getDuration(): number;
  setPlaybackRate(rate: number): void;
  getPlaybackRate(): number;
  getAvailablePlaybackRates(): number[];
  getVideoData?(): { video_id?: string };
  destroy(): void;
}

export interface YTEvent<T = unknown> {
  target: YTPlayerLike;
  data: T;
}

export interface YTEvents {
  onReady?: (e: YTEvent) => void;
  onStateChange?: (e: YTEvent<number>) => void;
  onError?: (e: YTEvent<number>) => void;
  onPlaybackRateChange?: (e: YTEvent<number>) => void;
  onAutoplayBlocked?: (e: YTEvent) => void;
}

export interface YTPlayerOptions {
  videoId: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number>;
  events?: YTEvents;
}

export interface YTNamespace {
  Player: new (element: HTMLElement | string, options: YTPlayerOptions) => YTPlayerLike;
}

/** 구간(초). 시각 값은 Original Reference 범위(공개 가능)만 쓴다. */
export interface PlaySegment {
  id: string;
  start: number;
  end: number;
}

export type RepeatCount = 1 | 3 | 5 | 'infinite';

export type PlayerErrorKind =
  'embed-blocked' | 'unavailable' | 'referrer' | 'bad-request' | 'load-timeout' | 'unknown';

export interface PlayerError {
  /** YouTube 오류 코드. 로드 시간 초과는 0. */
  code: number;
  kind: PlayerErrorKind;
  /** 학습자에게 보여줄 안내(한국어). */
  message: string;
  /** "YouTube에서 열기" 링크(rel=noopener, noreferrer 쓰지 않음 - frontend-v2 1.5). */
  watchUrl: string;
}

export type PlayerStatus =
  | 'loading' // API/플레이어 준비 중
  | 'ready' // 준비됨, 아직 재생 안 함(재생 버튼 표시)
  | 'playing'
  | 'paused'
  | 'ended' // 반복 횟수를 다 채움
  | 'blocked' // 브라우저가 자동 재개를 막음 -> "재생을 눌러 주세요"
  | 'error';

export type RepeatOffReason = 'left-segment' | 'ad-suspected';

export interface SegmentPlayerState {
  status: PlayerStatus;
  error: PlayerError | null;
  segmentId: string | null;
  repeatTotal: RepeatCount;
  /** 이번 구간에서 끝까지 재생한 횟수 */
  repeatsDone: number;
  /** 사용자가 진행바로 구간 밖으로 나가 반복이 꺼졌으면 이유, 아니면 null */
  repeatOff: RepeatOffReason | null;
  rate: number;
  availableRates: number[];
  /** 사용자가 직접 재생을 눌렀는지(Q-6). false이면 어떤 경우에도 재생을 시작하지 않는다. */
  userActivated: boolean;
}

/** Q-3 실측용: 마지막 구간 재생에서 잰 오차. */
export interface SegmentMetrics {
  /** 첫 샘플 시각 - start (초). 음수면 앞에서 시작. */
  startErrorSec: number | null;
  /** 끝 처리 직전 마지막 샘플 시각 - end (초). 양수면 넘침. */
  endOvershootSec: number | null;
  /** 도착 확인 실패로 seekTo를 다시 보낸 횟수 */
  seekRetries?: number;
}
