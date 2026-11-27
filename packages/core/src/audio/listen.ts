// 넷플릭스 모드의 "우리 음성으로 반복·천천히 듣기". 배우 목소리가 아니라 연구실 음성(미리 만든 MP3, 없으면 기기 TTS).
export type ListenRepeat = 1 | 3 | 5 | 'infinite';
export type ListenRate = 0.6 | 0.75 | 1;
export const LISTEN_REPEATS: readonly ListenRepeat[] = [1, 3, 5, 'infinite'];
export const LISTEN_RATES: readonly ListenRate[] = [0.6, 0.75, 1];
export const REPEAT_GAP_MS = 450;

export const repeatCount = (r: ListenRepeat): number => (r === 'infinite' ? Infinity : r);

/** R: 반복 켜기/끄기(켤 때는 마지막으로 고른 횟수, 처음엔 3회) */
export const toggleRepeat = (cur: ListenRepeat, last: ListenRepeat): ListenRepeat =>
  cur === 1 ? (last === 1 ? 3 : last) : 1;
/** S: 느리게 전환(보통 <-> 0.75배). 이미 느리면 보통으로. */
export const toggleSlow = (cur: ListenRate): ListenRate => (cur === 1 ? 0.75 : 1);

/**
 * total 번 반복해서 들려 준다. isCurrent() 가 false 가 되면(멈춤·새 재생) 바로 끝낸다.
 * playOnce 가 false 를 돌려주면(오류·중단) 반복을 멈춘다. 끝낸 횟수를 돌려준다.
 */
export async function playRepeated(opts: {
  total: number;
  isCurrent: () => boolean;
  playOnce: () => Promise<boolean>;
  wait: (ms: number) => Promise<void>;
  onRound?: (n: number) => void;
  gapMs?: number;
}): Promise<number> {
  let done = 0;
  while (done < opts.total && opts.isCurrent()) {
    opts.onRound?.(done + 1);
    const ok = await opts.playOnce();
    if (!opts.isCurrent() || !ok) break;
    done++;
    if (done < opts.total) await opts.wait(opts.gapMs ?? REPEAT_GAP_MS);
  }
  return done;
}

/** 카드의 반복 아이콘: 꺼짐(1) -> 3회 -> 5회 -> 계속 -> 꺼짐 */
export const cycleRepeat = (cur: ListenRepeat): ListenRepeat =>
  cur === 1 ? 3 : cur === 3 ? 5 : cur === 5 ? 'infinite' : 1;
/** 카드의 속도 아이콘: 1배 -> 0.75배 -> 0.6배 -> 1배 */
export const cycleRate = (cur: ListenRate): ListenRate =>
  cur === 1 ? 0.75 : cur === 0.75 ? 0.6 : 1;
