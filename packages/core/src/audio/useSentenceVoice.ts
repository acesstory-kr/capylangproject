import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cycleRate,
  cycleRepeat,
  playRepeated,
  repeatCount,
  toggleRepeat,
  toggleSlow,
  type ListenRate,
  type ListenRepeat,
} from './listen';
import { resolveAudio, type AudioTarget } from './sentenceAudio';
import type { Gender, VoiceId } from './voices';
import type { TtsEngine } from '../speech/tts';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** 앱마다 다른 것: 음성 읽기 엔진, 기본 목소리, 파일이 없을 때 쓸 브라우저 음성 */
export interface VoiceDeps {
  tts: () => TtsEngine;
  defaultGender: () => Gender;
  voiceURI: () => string | undefined;
  /** 재생을 시작할 때마다 실제로 고른 문장·목소리(파일이 없으면 원하던 목소리)를 알려 준다 */
  onPlay?: (p: { text: string; voice: VoiceId }) => void;
}

export interface VoiceTarget extends AudioTarget {
  /** 어느 카드가 재생 중인지 가리는 이름(같은 화면에 카드가 여럿일 때). 없으면 글자 */
  key?: string;
}

/**
 * 음성 반복·속도 상태와 재생. 화면(페이지)이 갖고 있어서 문장을 넘겨도 설정이 유지된다.
 * 파일이 있으면 그것(대사 ID -> 고른 목소리), 없으면 브라우저 내장 음성으로 대체한다.
 * resetKey 가 바뀌면(다른 문장으로 넘어가면) 듣던 것을 멈춘다.
 */
export function useSentenceVoice(resetKey: string, deps: VoiceDeps) {
  const depsRef = useRef(deps);
  useEffect(() => {
    depsRef.current = deps;
  });
  const [repeat, setRepeat] = useState<ListenRepeat>(1);
  const [rate, setRate] = useState<ListenRate>(1);
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const token = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const lastRepeat = useRef<ListenRepeat>(3);
  const latest = useRef(0);

  // 상태를 건드리지 않는 중단: 진행 중인 반복 루프는 isCurrent 가 false 가 되어 스스로 끝난다
  const halt = useCallback(() => {
    token.current++;
    depsRef.current.tts().cancel();
    audio.current?.pause();
    audio.current = null;
  }, []);
  const stop = useCallback(() => {
    halt();
    setPlaying(false);
    setRound(0);
    setActiveKey(null);
  }, [halt]);
  useEffect(() => halt, [halt, resetKey]);

  const start = useCallback(
    async (target: VoiceTarget, opts: { repeat: ListenRepeat; rate: ListenRate }) => {
      halt();
      const mine = token.current;
      const id = ++latest.current;
      setMsg('');
      setPlaying(true);
      setActiveKey(target.key ?? target.text);
      setLastKey(target.key ?? target.text);
      const found = resolveAudio(target, depsRef.current.defaultGender());
      depsRef.current.onPlay?.({
        text: target.text,
        voice: found?.gender ?? target.gender ?? depsRef.current.defaultGender(),
      });
      const playOnce = async (): Promise<boolean> => {
        try {
          if (found) {
            await new Promise<void>((resolve, reject) => {
              const a = new Audio(found.url);
              a.playbackRate = opts.rate;
              a.preservesPitch = true;
              audio.current = a;
              a.onended = () => resolve();
              a.onpause = () => resolve();
              a.onerror = () => reject(new Error('미리 만든 음성 파일을 재생하지 못했어요.'));
              void a.play().catch(reject);
            });
          } else {
            await depsRef.current.tts().speak(target.text, {
              rate: opts.rate,
              voiceURI: depsRef.current.voiceURI(),
            });
          }
          return true;
        } catch (e) {
          if (token.current === mine)
            setMsg(e instanceof Error ? e.message : '음성을 읽지 못했어요.');
          return false;
        }
      };
      await playRepeated({
        total: repeatCount(opts.repeat),
        isCurrent: () => token.current === mine,
        playOnce,
        wait,
        onRound: (n) => setRound(n),
      });
      if (latest.current === id) {
        setPlaying(false);
        setRound(0);
        setActiveKey(null);
      }
    },
    [halt],
  );

  const pickRepeat = (r: ListenRepeat) => {
    if (r !== 1) lastRepeat.current = r;
    setRepeat(r);
  };
  return {
    repeat,
    rate,
    round,
    playing,
    activeKey,
    /** 마지막으로 재생을 시작한 문장(오류 안내를 그 카드에 붙이는 데 쓴다) */
    lastKey,
    msg,
    stop,
    start,
    setRepeat: pickRepeat,
    setRate,
    /** 카드의 반복 아이콘 */
    cycleRepeat: () => pickRepeat(cycleRepeat(repeat)),
    /** 카드의 속도 아이콘 */
    cycleRate: () => setRate(cycleRate(rate)),
    /** 단축키 R */
    flipRepeat: () => pickRepeat(toggleRepeat(repeat, lastRepeat.current)),
    /** 단축키 S */
    flipSlow: () => setRate(toggleSlow(rate)),
  };
}
export type SentenceVoice = ReturnType<typeof useSentenceVoice>;
