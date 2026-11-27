import type { KeyboardEvent } from 'react';

export interface SegOption<V extends string | number> {
  value: V;
  label: string;
}

/** 라디오 묶음(공통 .cl-seg 스타일). 방향키는 이 묶음 안에서만 쓰이고 전역 단축키로 새지 않는다(K7). */
export function Segmented<V extends string | number>({
  label,
  options,
  value,
  onChange,
  variant = 'pill',
}: {
  /** pill = 기본 알약 묶음 / tabs4 = 큰 칸 버튼(선택=갈색 채움, D-050 모임 탭) / line = 밑줄 탭 */
  variant?: 'pill' | 'tabs4' | 'line';
  label: string;
  options: readonly SegOption<V>[];
  value: V;
  onChange: (v: V) => void;
}) {
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = options.findIndex((o) => o.value === value);
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % options.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + options.length) % options.length;
    if (n < 0) return;
    e.preventDefault();
    e.stopPropagation();
    onChange(options[n]!.value);
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={variant === 'pill' ? 'cl-seg' : `cl-seg lab-seg lab-seg--${variant}`}
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className="cl-seg__item"
          onClick={(e) => {
            onChange(o.value);
            // 마우스·터치로 누르면 초점을 놓는다(안 그러면 Space 단축키가 이 버튼 몫이 된다, K6)
            if (e.detail > 0) e.currentTarget.blur();
          }}
          onKeyDown={onKeyDown}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
