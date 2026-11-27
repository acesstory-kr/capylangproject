// 미리 만든 MP3(앱이 찾은 <lineId>.mp3) 경로 훅. 파일이 있으면 TTS 보다 먼저 재생한다.
// 파일은 나중에 생긴다: 지금은 빌드가 찾은 파일만 등록되고, 없으면 undefined 를 돌려줘 TTS 로 넘어간다.
export type AudioMap = Record<string, string>;

/** glob 결과(경로 -> URL)를 lineId -> URL 로 바꾼다 */
export function buildAudioMap(glob: Record<string, unknown>): AudioMap {
  const out: AudioMap = {};
  for (const [path, url] of Object.entries(glob)) {
    const m = /([^/]+)\.mp3$/i.exec(path);
    if (m && typeof url === 'string') out[m[1]!] = url;
  }
  return out;
}

let map: AudioMap = {};
export function setLineAudio(next: AudioMap): void {
  map = next;
}
export function lineAudioUrl(lineId: string | undefined): string | undefined {
  return lineId ? map[lineId] : undefined;
}
