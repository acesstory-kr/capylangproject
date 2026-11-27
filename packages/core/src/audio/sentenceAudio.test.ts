import { describe, expect, it } from 'vitest';
import {
  addSentenceAudio,
  resolveAudio,
  setSentenceAudio,
  buildSentenceAudio,
} from './sentenceAudio';

const SHA = 'a'.repeat(40);

describe('나중에 불러온 음성 더하기', () => {
  it('기존 조회표를 지우지 않고 더하며, 공백 차이는 무시한다', () => {
    const old = 'b'.repeat(40);
    setSentenceAudio(
      buildSentenceAudio({ [old]: { text: '你好' } }, { [`x/${old}.m.mp3`]: '/old.mp3' }),
    );
    addSentenceAudio(
      [{ text: '难得 来一趟', sha: SHA, voices: ['m'] }],
      (s, v) => `/audio/${s}.${v}.mp3`,
    );
    expect(resolveAudio({ text: '难得来一趟' }, 'm')?.url).toBe(`/audio/${SHA}.m.mp3`);
    expect(resolveAudio({ text: '你好' }, 'm')?.url).toBe('/old.mp3');
  });
  it('형식이 틀린 sha 는 건너뛴다', () => {
    addSentenceAudio([{ text: '没有', sha: 'zz', voices: ['m'] }], () => '/x.mp3');
    expect(resolveAudio({ text: '没有' }, 'm')).toBeUndefined();
  });
});
