// 목소리 ID 와 대화 목소리 규칙(2026-11-20 PO): 카피랑 화면과 내보내기 스크립트가 이 한 곳을 같이 쓴다.
// m = 남 A(Kokoro sid 58), f = 여 A(sid 7), m2 = 남 B(sid 68), f2 = 여 B(sid 28)
export type Gender = 'm' | 'f';
export type VoiceId = 'm' | 'f' | 'm2' | 'f2';
export const VOICE_IDS: readonly VoiceId[] = ['m', 'f', 'm2', 'f2'];
export const VOICE_LABEL: Record<VoiceId, string> = {
  m: '남자 1',
  m2: '남자 2',
  f: '여자 1',
  f2: '여자 2',
};

export const genderOf = (v: VoiceId): Gender => (v === 'm' || v === 'm2' ? 'm' : 'f');

/**
 * 대화 한 줄의 목소리. 역할 순서로 여/남 교대(첫 역할 = 여, 다음 = 남),
 * 대화 위치(dialogPos)가 짝수면 A 목소리(7 / 58), 홀수면 B 목소리(28 / 68).
 * 위치: 모임용 = 그 회차의 [...roleplaysA, roleplayB] 안 순번(0부터), HSK = dialogs 안 순번(0부터).
 */
export function dialogVoice(roleIndex: number, dialogPos: number): VoiceId {
  const female = roleIndex % 2 === 0;
  const b = dialogPos % 2 === 1;
  return female ? (b ? 'f2' : 'f') : b ? 'm2' : 'm';
}

/** 파일이 없을 때 찾아볼 순서: 고른 목소리 -> 같은 성별 A -> 다른 성별 A */
export function voiceFallbacks(want: VoiceId): VoiceId[] {
  const g = genderOf(want);
  const other: Gender = g === 'm' ? 'f' : 'm';
  return Array.from(new Set<VoiceId>([want, g, other]));
}
