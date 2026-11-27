// 문장 음성(D-045): PO 가 고른 Kokoro 2명(남 m / 여 f)의 미리 만든 MP3 를 문장 글자로 찾는다.
// 파일: <sha1(정규화 글)>.<m|f|m2|f2>.mp3, 목록: index.json = { sha1: { text, m, f, m2?, f2? } }
// sha1 은 빌드된 목록의 text 를 정규화해서 거꾸로 찾는다(글자 -> sha1, 동기). 브라우저에서 해시를 계산하지 않는다.
// 대사 ID 파일(audio/<lineId>.mp3, lineAudio.ts)이 있으면 그것이 먼저다.
import { lineAudioUrl } from './lineAudio';
import { voiceFallbacks, type Gender, type VoiceId } from './voices';

export const GENDER_LABEL: Record<Gender, string> = { m: '남자 목소리', f: '여자 목소리' };

/** 정규화: NFC, 공백 전부 제거(문장부호는 유지). LAB_SESSION_FORMAT "음성 파일" 절과 같은 규칙 */
export const normalizeText = (s: string): string => s.normalize('NFC').replace(/\s+/g, '');

export interface SentenceAudioData {
  /** 정규화한 글 -> sha1 */
  shaByText: Map<string, string>;
  /** `${sha1}.${voice}` -> URL */
  urls: Map<string, string>;
}
const EMPTY: SentenceAudioData = { shaByText: new Map(), urls: new Map() };
let data: SentenceAudioData = EMPTY;

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const FILE_RE = /([0-9a-f]{40})\.(m2?|f2?)\.mp3$/i;

/** index.json(모양이 틀려도 건너뜀)과 mp3 glob(경로 -> URL)으로 조회표를 만든다 */
export function buildSentenceAudio(
  index: unknown,
  files: Record<string, unknown>,
): SentenceAudioData {
  const shaByText = new Map<string, string>();
  const urls = new Map<string, string>();
  for (const [path, url] of Object.entries(files)) {
    const m = FILE_RE.exec(path);
    if (m && typeof url === 'string')
      urls.set(`${m[1]!.toLowerCase()}.${m[2]!.toLowerCase()}`, url);
  }
  if (isObj(index)) {
    for (const [sha, v] of Object.entries(index)) {
      if (isObj(v) && typeof v.text === 'string' && /^[0-9a-f]{40}$/i.test(sha))
        shaByText.set(normalizeText(v.text), sha.toLowerCase());
    }
  }
  return { shaByText, urls };
}

export function setSentenceAudio(next: SentenceAudioData): void {
  data = next;
}

/**
 * 나중에 불러온 자료의 음성을 조회표에 더한다(큰 단어장처럼 첫 화면 번들에 넣지 않는 것).
 * sha1 은 내보내기 스크립트가 미리 계산해 자료에 넣어 둔다. url 은 그 파일의 주소.
 */
export function addSentenceAudio(
  entries: readonly { text: string; sha: string; voices: readonly VoiceId[] }[],
  url: (sha: string, voice: VoiceId) => string,
): void {
  const shaByText = new Map(data.shaByText);
  const urls = new Map(data.urls);
  for (const e of entries) {
    if (!/^[0-9a-f]{40}$/i.test(e.sha)) continue;
    const sha = e.sha.toLowerCase();
    shaByText.set(normalizeText(e.text), sha);
    for (const v of e.voices) urls.set(`${sha}.${v}`, url(sha, v));
  }
  data = { shaByText, urls };
}

/** 이 글의 해당 목소리 파일 주소(없으면 undefined) */
export function sentenceFileUrl(text: string, gender: VoiceId): string | undefined {
  const sha = data.shaByText.get(normalizeText(text));
  return sha ? data.urls.get(`${sha}.${gender}`) : undefined;
}

export interface AudioTarget {
  text: string;
  /** 있으면 대사 ID 파일(audio/<lineId>.mp3)을 먼저 쓴다 */
  lineId?: string;
  /** 정하지 않으면 설정의 기본 목소리 */
  gender?: VoiceId;
}
export interface ResolvedAudio {
  url: string;
  source: 'line' | 'sentence';
  /** 실제로 재생할 목소리 */
  gender?: VoiceId;
}

/**
 * 재생할 파일을 정한다: 대사 ID 파일 -> 고른 목소리 -> 같은 성별 A -> 다른 성별 A -> 없음.
 * 없음이면 호출한 쪽이 브라우저 음성으로 대체하고 "연구실 음성 없음"을 보여 준다.
 */
export function resolveAudio(t: AudioTarget, fallbackGender: Gender): ResolvedAudio | undefined {
  const line = lineAudioUrl(t.lineId);
  if (line) return { url: line, source: 'line' };
  const want = t.gender ?? fallbackGender;
  for (const g of voiceFallbacks(want)) {
    const url = sentenceFileUrl(t.text, g);
    if (url) return { url, source: 'sentence', gender: g };
  }
  return undefined;
}
