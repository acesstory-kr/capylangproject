/**
 * 브라우저 내장 음성 합성(Web Speech API, speechSynthesis). 외부 서버로 텍스트를 보내지 않는다(기기 음성 사용 -
 * 단, 일부 브라우저의 원격 음성은 브라우저가 처리 위치를 정한다: 확인 필요).
 * 음성 품질·보유 여부는 기기마다 다르다. 지원되지 않으면 안내문을 돌려준다.
 */

export const TTS_RATE_MIN = 0.5;
export const TTS_RATE_MAX = 1.5;
export const TTS_LANG = 'zh-CN';

export interface VoiceInfo {
  voiceURI: string;
  name: string;
  lang: string;
  localService: boolean;
}

export type TtsSupport =
  | { status: 'unsupported'; message: string }
  | { status: 'no-voice'; message: string }
  | { status: 'ready'; voice: VoiceInfo; voices: VoiceInfo[] };

export type TtsResult = 'done' | 'cancelled';

export class TtsError extends Error {
  constructor(
    public readonly kind: 'unsupported' | 'no-voice' | 'failed',
    message: string,
  ) {
    super(message);
    this.name = 'TtsError';
  }
}

/** 사용하는 부분만 좁힌 타입(테스트에서 가짜로 대체) */
export interface SynthLike {
  getVoices(): SpeechSynthesisVoice[] | VoiceInfo[];
  speak(u: UtteranceLike): void;
  cancel(): void;
  addEventListener?(type: 'voiceschanged', cb: () => void): void;
  removeEventListener?(type: 'voiceschanged', cb: () => void): void;
}

export interface UtteranceLike {
  text: string;
  lang: string;
  rate: number;
  voice: SpeechSynthesisVoice | VoiceInfo | null;
  onend: ((ev: unknown) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
}

export interface TtsEnv {
  synth: SynthLike;
  createUtterance: (text: string) => UtteranceLike;
  /** 음성 목록이 비어 있을 때 voiceschanged 를 기다리는 시간(ms) */
  voicesWaitMs?: number;
}

export const UNSUPPORTED_MESSAGE =
  '이 브라우저는 음성 읽기를 지원하지 않아요. 크롬이나 사파리 최신 버전에서 열어 보세요.';
export const NO_VOICE_MESSAGE =
  '이 기기에는 중국어 음성이 없어요. 기기 설정에서 중국어(중국, 보통화) 음성을 내려받으면 들을 수 있어요.';

function normLang(l: string): string {
  return l.replace(/_/g, '-').toLowerCase();
}

/** 낮을수록 먼저. null이면 후보 제외(광둥어 등 다른 발음) */
function rank(v: VoiceInfo): number | null {
  const l = normLang(v.lang);
  if (l === 'zh-cn' || l === 'cmn-hans-cn' || l === 'zh-hans-cn') return 0;
  if (l.startsWith('zh-hk') || l.startsWith('yue') || l.startsWith('zh-yue') || l === 'zh-hant-hk')
    return null;
  if (l === 'zh-tw' || l === 'cmn-hant-tw' || l === 'zh-hant-tw') return 2;
  if (l === 'zh' || l.startsWith('zh-') || l.startsWith('cmn')) return 1;
  return null;
}

function toInfo(v: SpeechSynthesisVoice | VoiceInfo): VoiceInfo {
  return { voiceURI: v.voiceURI, name: v.name, lang: v.lang, localService: v.localService };
}

/**
 * 이름으로 짐작하는 음성 품질. 브라우저는 품질 정보를 주지 않으므로 이름에 든 낱말로 판단한다 (추정).
 * macOS "Premium"/"Enhanced"/"Siri", Windows "Neural"/"Natural" 등. 틀릴 수 있어서 사용자가 직접 고를 수 있게 한다.
 */
const HIGH_QUALITY_NAME = /premium|enhanced|siri|neural|natural|高品质|增强|优化|고품질/i;
export type VoiceQuality = 'high' | 'standard';
export function voiceQuality(v: Pick<VoiceInfo, 'name' | 'voiceURI'>): VoiceQuality {
  return HIGH_QUALITY_NAME.test(v.name) || HIGH_QUALITY_NAME.test(v.voiceURI) ? 'high' : 'standard';
}

/** 중국어 음성 후보를 선호 순서로 정렬(zh-CN > 기타 중국어 > zh-TW, 같으면 고품질 이름 > 기기 내장 음성). 광둥어는 제외. */
export function chineseVoices(all: readonly (SpeechSynthesisVoice | VoiceInfo)[]): VoiceInfo[] {
  return all
    .map(toInfo)
    .map((v) => ({ v, r: rank(v) }))
    .filter((x): x is { v: VoiceInfo; r: number } => x.r !== null)
    .sort(
      (a, b) =>
        a.r - b.r ||
        Number(voiceQuality(b.v) === 'high') - Number(voiceQuality(a.v) === 'high') ||
        Number(b.v.localService) - Number(a.v.localService) ||
        (a.v.voiceURI < b.v.voiceURI ? -1 : a.v.voiceURI > b.v.voiceURI ? 1 : 0),
    )
    .map((x) => x.v);
}

export function pickChineseVoice(
  all: readonly (SpeechSynthesisVoice | VoiceInfo)[],
  preferredVoiceURI?: string,
): VoiceInfo | null {
  const list = chineseVoices(all);
  if (preferredVoiceURI) {
    const hit = list.find((v) => v.voiceURI === preferredVoiceURI);
    if (hit) return hit;
  }
  return list[0] ?? null;
}

export function clampRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  return Math.min(TTS_RATE_MAX, Math.max(TTS_RATE_MIN, rate));
}

export interface TtsEngine {
  support(): Promise<TtsSupport>;
  /** 사용자 조작(클릭/탭) 안에서 호출한다. 일부 브라우저는 그 밖의 음성 재생을 막는다. */
  speak(text: string, opts?: { rate?: number; voiceURI?: string }): Promise<TtsResult>;
  cancel(): void;
}

export function defaultTtsEnv(): TtsEnv | null {
  if (
    typeof window === 'undefined' ||
    !('speechSynthesis' in window) ||
    typeof SpeechSynthesisUtterance === 'undefined'
  ) {
    return null;
  }
  return {
    synth: window.speechSynthesis as unknown as SynthLike,
    createUtterance: (text) => new SpeechSynthesisUtterance(text) as unknown as UtteranceLike,
  };
}

export function createTts(env: TtsEnv | null = defaultTtsEnv()): TtsEngine {
  async function loadVoices(): Promise<(SpeechSynthesisVoice | VoiceInfo)[]> {
    if (!env) return [];
    const first = env.synth.getVoices();
    if (first.length > 0) return [...first];
    // Chrome 은 음성 목록을 비동기로 채운다. voiceschanged 를 잠깐 기다린다.
    return new Promise((resolve) => {
      const { synth } = env;
      const done = (): void => {
        clearTimeout(timer);
        synth.removeEventListener?.('voiceschanged', done);
        resolve([...synth.getVoices()]);
      };
      const timer = setTimeout(done, env.voicesWaitMs ?? 1500);
      synth.addEventListener?.('voiceschanged', done);
    });
  }

  async function support(): Promise<TtsSupport> {
    if (!env) return { status: 'unsupported', message: UNSUPPORTED_MESSAGE };
    const voices = chineseVoices(await loadVoices());
    const voice = voices[0];
    if (!voice) return { status: 'no-voice', message: NO_VOICE_MESSAGE };
    return { status: 'ready', voice, voices };
  }

  return {
    support,
    async speak(text, opts) {
      if (!env) throw new TtsError('unsupported', UNSUPPORTED_MESSAGE);
      const all = await loadVoices();
      const voice = pickChineseVoice(all, opts?.voiceURI);
      if (!voice) throw new TtsError('no-voice', NO_VOICE_MESSAGE);
      const raw = all.find((v) => v.voiceURI === voice.voiceURI) ?? null;
      env.synth.cancel(); // 이전 발화가 남아 큐에 쌓이는 것을 막는다
      const u = env.createUtterance(text);
      u.lang = TTS_LANG;
      u.rate = clampRate(opts?.rate ?? 1);
      u.voice = raw;
      return new Promise<TtsResult>((resolve, reject) => {
        u.onend = () => resolve('done');
        u.onerror = (ev) => {
          const e = ev?.error;
          if (e === 'canceled' || e === 'interrupted') resolve('cancelled');
          else reject(new TtsError('failed', `음성을 읽지 못했어요${e ? ` (${e})` : ''}`));
        };
        env.synth.speak(u);
      });
    },
    cancel() {
      env?.synth.cancel();
    },
  };
}
