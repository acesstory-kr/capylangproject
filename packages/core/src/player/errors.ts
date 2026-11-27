import type { PlayerError } from './types';

export function youtubeWatchUrl(videoId: string, startSec?: number): string {
  const t = startSec !== undefined && startSec > 0 ? `&t=${Math.floor(startSec)}s` : '';
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}${t}`;
}

/**
 * onError 코드(공식: 2, 5, 100, 101, 150, 153) -> 안내. 사전 감지는 불가능하므로 런타임 안전망이다.
 * 101/150은 소유자가 임베드 재생을 막은 경우(동일 취급).
 */
export function mapYouTubeError(code: number, videoId: string, startSec?: number): PlayerError {
  const watchUrl = youtubeWatchUrl(videoId, startSec);
  switch (code) {
    case 101:
    case 150:
      return {
        code,
        kind: 'embed-blocked',
        message: '이 영상은 앱 안에서 재생할 수 없어요. YouTube에서 열어 보세요.',
        watchUrl,
      };
    case 100:
      return {
        code,
        kind: 'unavailable',
        message: '영상을 찾을 수 없거나 비공개 상태예요. YouTube에서 확인해 보세요.',
        watchUrl,
      };
    case 153:
      return {
        code,
        kind: 'referrer',
        message: '영상을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
        watchUrl,
      };
    case 2:
      return { code, kind: 'bad-request', message: '영상을 불러오지 못했어요.', watchUrl };
    case 5:
      return {
        code,
        kind: 'unknown',
        message:
          '이 기기에서 영상을 재생하지 못했어요. 브라우저를 바꾸거나 YouTube에서 열어 보세요.',
        watchUrl,
      };
    default:
      return { code, kind: 'unknown', message: '영상을 재생하지 못했어요.', watchUrl };
  }
}

export function loadTimeoutError(videoId: string, startSec?: number): PlayerError {
  return {
    code: 0,
    kind: 'load-timeout',
    message: '영상을 불러오지 못했어요. 네트워크를 확인하고 다시 시도해 주세요.',
    watchUrl: youtubeWatchUrl(videoId, startSec),
  };
}
