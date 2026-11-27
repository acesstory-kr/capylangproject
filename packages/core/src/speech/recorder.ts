/**
 * 따라 말하기 녹음(MediaRecorder). 녹음은 기기 안에서만 처리하며 어디로도 전송하지 않는다.
 * 드라마 음성을 녹음·추출하는 기능은 만들지 않는다(D-025): 마이크 입력(내 목소리)만 다룬다.
 */

export type RecorderErrorKind = 'unsupported' | 'permission-denied' | 'no-device' | 'failed';

export class RecorderError extends Error {
  constructor(
    public readonly kind: RecorderErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'RecorderError';
  }
}

export interface RecordingResult {
  blob: Blob;
  mimeType: string;
  durationMs: number;
  /** 최대 길이에 도달해 자동 종료됐는지 */
  autoStopped: boolean;
}

/** 브라우저마다 지원 형식이 다르다(크롬 webm/opus, 사파리 mp4). 지원되는 첫 형식을 쓴다. */
export const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/mp4',
  'audio/webm',
  'audio/ogg;codecs=opus',
] as const;

export interface RecorderLike {
  state: 'inactive' | 'recording' | 'paused';
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: ((e: unknown) => void) | null;
  start(): void;
  stop(): void;
}

export interface RecorderEnv {
  getUserMedia: (c: MediaStreamConstraints) => Promise<MediaStream>;
  createRecorder: (stream: MediaStream, mimeType: string | undefined) => RecorderLike;
  isTypeSupported: (m: string) => boolean;
  now?: () => number;
  /** 최대 녹음 길이(ms). 기본 60000 */
  maxMs?: number;
}

export const RECORDER_UNSUPPORTED_MESSAGE =
  '이 브라우저는 녹음을 지원하지 않아요. 크롬이나 사파리 최신 버전에서 열어 보세요.';

export function pickMimeType(isTypeSupported: (m: string) => boolean): string | undefined {
  return MIME_CANDIDATES.find((m) => isTypeSupported(m));
}

export function defaultRecorderEnv(): RecorderEnv | null {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined'
  ) {
    return null;
  }
  return {
    getUserMedia: (c) => navigator.mediaDevices.getUserMedia(c),
    createRecorder: (stream, mimeType) =>
      new MediaRecorder(stream, mimeType ? { mimeType } : undefined) as unknown as RecorderLike,
    isTypeSupported: (m) => MediaRecorder.isTypeSupported(m),
  };
}

export interface VoiceRecorder {
  isSupported(): boolean;
  isRecording(): boolean;
  start(): Promise<void>;
  stop(): Promise<RecordingResult>;
  /**
   * 최대 길이에 도달해 자동 종료됐을 때 알린다(반환값은 구독 해제).
   * 이때 결과는 버려지지 않고 보관되며, 이어서 stop() 을 부르면 그 결과를 돌려준다.
   */
  onAutoStop(listener: () => void): () => void;
  /** 결과를 버리고 마이크를 끈다 */
  cancel(): void;
}

export function createVoiceRecorder(env: RecorderEnv | null = defaultRecorderEnv()): VoiceRecorder {
  let rec: RecorderLike | null = null;
  let stream: MediaStream | null = null;
  let chunks: Blob[] = [];
  let startedAt = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let autoStopped = false;
  let finish: ((r: RecordingResult) => void) | null = null;
  let fail: ((e: Error) => void) | null = null;
  let discard = false;
  /** 자동 종료로 끝나 아직 아무도 받아 가지 않은 결과 */
  let pending: RecordingResult | null = null;
  const autoListeners = new Set<() => void>();

  const now = (): number => (env?.now ?? Date.now)();

  function release(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    stream?.getTracks().forEach((t) => t.stop()); // 마이크 표시등이 꺼지도록 반드시 정지
    stream = null;
  }

  return {
    isSupported: () => env !== null,
    isRecording: () => rec?.state === 'recording',

    onAutoStop(listener) {
      autoListeners.add(listener);
      return () => autoListeners.delete(listener);
    },

    async start() {
      if (!env) throw new RecorderError('unsupported', RECORDER_UNSUPPORTED_MESSAGE);
      if (rec) throw new RecorderError('failed', '이미 녹음 중이에요.');
      try {
        stream = await env.getUserMedia({ audio: true });
      } catch (e) {
        const name = (e as { name?: string })?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          throw new RecorderError(
            'permission-denied',
            '마이크 사용이 허용되지 않았어요. 브라우저 주소창 옆 설정에서 마이크를 허용해 주세요.',
          );
        }
        if (name === 'NotFoundError' || name === 'OverconstrainedError') {
          throw new RecorderError(
            'no-device',
            '마이크를 찾지 못했어요. 마이크가 연결돼 있는지 확인해 주세요.',
          );
        }
        throw new RecorderError('failed', '녹음을 시작하지 못했어요.');
      }
      try {
        const mime = pickMimeType(env.isTypeSupported);
        rec = env.createRecorder(stream, mime);
      } catch {
        release();
        throw new RecorderError('failed', '녹음을 시작하지 못했어요.');
      }
      chunks = [];
      pending = null;
      autoStopped = false;
      discard = false;
      const r = rec;
      r.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      r.onerror = () => {
        release();
        rec = null;
        fail?.(new RecorderError('failed', '녹음 중 문제가 생겼어요.'));
      };
      r.onstop = () => {
        const durationMs = Math.max(0, now() - startedAt);
        const mimeType = r.mimeType || pickMimeType(env.isTypeSupported) || 'audio/webm';
        const blob = new Blob(chunks, { type: mimeType });
        release();
        rec = null;
        if (discard) return;
        const result = { blob, mimeType, durationMs, autoStopped };
        if (finish) {
          finish(result);
        } else {
          // stop() 이 아직 불리지 않았다(= 자동 종료). 결과를 잃지 않게 보관하고 알린다.
          pending = result;
          autoListeners.forEach((l) => l());
        }
      };
      startedAt = now();
      r.start();
      timer = setTimeout(() => {
        autoStopped = true;
        if (r.state === 'recording') r.stop();
      }, env.maxMs ?? 60000);
    },

    stop() {
      return new Promise<RecordingResult>((resolve, reject) => {
        if (pending) {
          const r = pending;
          pending = null;
          resolve(r);
          return;
        }
        if (!rec || rec.state === 'inactive') {
          reject(new RecorderError('failed', '녹음 중이 아니에요.'));
          return;
        }
        finish = (r) => {
          finish = null;
          resolve(r);
        };
        fail = reject;
        rec.stop();
      });
    },

    cancel() {
      pending = null;
      discard = true;
      if (rec && rec.state !== 'inactive') rec.stop();
      else release();
      rec = null;
    },
  };
}
