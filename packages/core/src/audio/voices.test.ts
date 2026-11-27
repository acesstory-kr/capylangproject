import { describe, expect, it } from 'vitest';
import { buildSentenceAudio, resolveAudio, setSentenceAudio } from './sentenceAudio';
import { dialogVoice, voiceFallbacks } from './voices';

const SHA = 'a'.repeat(40);

describe('dialogVoice', () => {
  it('짝수 대화는 A(여 f / 남 m), 홀수 대화는 B(여 f2 / 남 m2), 역할은 여/남 교대', () => {
    expect([0, 1, 2, 3].map((i) => dialogVoice(i, 0))).toEqual(['f', 'm', 'f', 'm']);
    expect([0, 1, 2, 3].map((i) => dialogVoice(i, 1))).toEqual(['f2', 'm2', 'f2', 'm2']);
    expect(dialogVoice(0, 2)).toBe('f');
    expect(dialogVoice(1, 3)).toBe('m2');
  });
  it('대체 순서: 고른 목소리 -> 같은 성별 A -> 다른 성별 A', () => {
    expect(voiceFallbacks('f2')).toEqual(['f2', 'f', 'm']);
    expect(voiceFallbacks('m2')).toEqual(['m2', 'm', 'f']);
    expect(voiceFallbacks('m')).toEqual(['m', 'f']);
  });
});

describe('resolveAudio 변형 목소리', () => {
  const files = (names: string[]) =>
    Object.fromEntries(names.map((n) => [`/x/${SHA}.${n}.mp3`, `/u/${n}.mp3`]));
  const set = (names: string[]) =>
    setSentenceAudio(buildSentenceAudio({ [SHA]: { text: '好' } }, files(names)));
  it('변형 파일이 있으면 그것을 쓴다', () => {
    set(['m', 'f', 'm2', 'f2']);
    expect(resolveAudio({ text: '好', gender: 'f2' }, 'm')).toMatchObject({
      url: '/u/f2.mp3',
      gender: 'f2',
    });
  });
  it('변형이 없으면 같은 성별 A, 그것도 없으면 다른 성별', () => {
    set(['m', 'f']);
    expect(resolveAudio({ text: '好', gender: 'm2' }, 'm')).toMatchObject({ gender: 'm' });
    set(['f']);
    expect(resolveAudio({ text: '好', gender: 'm2' }, 'm')).toMatchObject({ gender: 'f' });
  });
});
