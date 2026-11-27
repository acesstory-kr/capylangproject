import capy from '../../assets/capy-hsk.png';

export type CapyMood = 'cheer' | 'oops' | 'idle';

/** 카피바라 반응: 기준 컷(capy-base-v1)을 작게 쓰고, 기분은 움직임으로만 나눈다(전용 포즈 이미지가 생기면 바꾼다) */
export function Capy({ mood, children }: { mood: CapyMood; children?: string }) {
  return (
    <div
      className={`hsk-capy hsk-capy--${mood}`}
      role={mood === 'idle' ? undefined : 'status'}
      data-testid={`capy-${mood}`}
    >
      <img src={capy} alt="" width={64} height={64} />
      {children && <p className="hsk-capy__say">{children}</p>}
    </div>
  );
}
