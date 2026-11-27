import { PlayIcon, RepeatIcon, StopIcon } from './icons';
import { blurOnPointer } from './blurOnPointer';

/** [▶ 전체 듣기] / [■ 멈추기]: 장면 연습과 상황 바꿔 말하기가 같은 모양·동작으로 쓴다 */
export function ListenAllButton({
  playing,
  onToggle,
  label,
}: {
  playing: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className={`lab-lbtn lab-lbtn--play${playing ? ' is-playing' : ''}`}
      aria-pressed={playing}
      onClick={(e) => {
        blurOnPointer(e);
        onToggle();
      }}
    >
      {playing ? <StopIcon /> : <PlayIcon />}
      <span>{playing ? '멈추기' : label}</span>
    </button>
  );
}

/** 선택한 줄 오른쪽 끝 ⟲: 이 문장만 반복 듣기 */
export function LineRepeatButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`lab-lines__rep${on ? ' is-on' : ''}`}
      aria-label="이 문장 반복 듣기"
      title="이 문장 반복 듣기"
      aria-pressed={on}
      onClick={(e) => {
        blurOnPointer(e);
        onToggle();
      }}
    >
      <RepeatIcon />
    </button>
  );
}
