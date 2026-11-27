import type { YTNamespace } from './types';

const API_SRC = 'https://www.youtube.com/iframe_api';

interface YTWindow {
  YT?: Partial<YTNamespace> & { loaded?: number };
  onYouTubeIframeAPIReady?: () => void;
}

export interface LoaderEnv {
  win: Window & YTWindow;
  doc: Document;
  /** 시간 초과(ms). 기본 10000(frontend-v2 1.5) */
  timeoutMs?: number;
}

let cached: Promise<YTNamespace> | null = null;

/**
 * IFrame API 스크립트를 한 번만 불러온다. 사용자가 이 함수를 부르는 시점(화면 진입)에 스크립트만 로드하고,
 * 재생은 시작하지 않는다. 실패하면 다음 호출에서 다시 시도할 수 있게 캐시를 비운다.
 */
export function loadYouTubeApi(env?: LoaderEnv): Promise<YTNamespace> {
  if (cached && !env) return cached;
  const e: LoaderEnv | undefined =
    env ?? (typeof window !== 'undefined' ? { win: window, doc: document } : undefined);
  if (!e) return Promise.reject(new Error('브라우저 환경이 아닙니다'));
  const { win, doc } = e;
  if (win.YT && typeof win.YT.Player === 'function') return Promise.resolve(win.YT as YTNamespace);

  const p = new Promise<YTNamespace>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('YouTube API 로드 시간 초과')),
      e.timeoutMs ?? 10000,
    );
    const prev = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer);
      prev?.();
      if (win.YT && typeof win.YT.Player === 'function') resolve(win.YT as YTNamespace);
      else reject(new Error('YouTube API 객체를 찾지 못했습니다'));
    };
    if (!doc.querySelector(`script[src="${API_SRC}"]`)) {
      const s = doc.createElement('script');
      s.src = API_SRC;
      s.async = true;
      s.onerror = () => {
        clearTimeout(timer);
        reject(new Error('YouTube API 스크립트를 불러오지 못했습니다'));
      };
      doc.head.appendChild(s);
    }
  });
  p.catch(() => {
    if (cached === p) cached = null;
  });
  if (!env) cached = p;
  return p;
}

/** 테스트용: 캐시 초기화 */
export function resetYouTubeApiCache(): void {
  cached = null;
}
