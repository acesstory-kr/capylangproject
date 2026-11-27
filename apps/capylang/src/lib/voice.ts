import {
  createTts,
  dialogVoice,
  useSentenceVoice,
  type Gender,
  type VoiceId,
  type TtsEngine,
} from '@capylang/core';

import { setLastPlayed } from './voiceReports';

/** 카피랑 음성: 미리 만든 MP3(content/public/audio/meetup)가 있으면 그것, 없으면 브라우저 음성 */
let tts: TtsEngine | null = null;
const deps = {
  tts: (): TtsEngine => (tts ??= createTts()),
  // 문장 하나짜리는 남자 목소리(2026-11-20 PO). 내보내기 스크립트 DEFAULT_GENDER 와 같다
  defaultGender: (): Gender => 'm',
  voiceURI: (): string | undefined => undefined,
  // 마지막으로 들려준 문장과 실제 목소리를 기억해 두었다가 "음성이 이상해요" 표시에 쓴다
  onPlay: (p: { text: string; voice: VoiceId }) => setLastPlayed({ text: p.text, gender: p.voice }),
};

export function useVoice(resetKey: string) {
  return useSentenceVoice(resetKey, deps);
}

/** 대화 줄의 목소리(core dialogVoice): 역할 순서로 여/남 교대, 대화 순번이 홀수면 B 목소리. 내보내기 스크립트와 같은 규칙 */
export const roleVoice = (roleIndex: number, dialogPos: number): VoiceId =>
  dialogVoice(roleIndex, dialogPos);
