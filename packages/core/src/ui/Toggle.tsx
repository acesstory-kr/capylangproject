import type { ReactNode } from 'react';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** 눈에 보이는 라벨(예: "병음") */
  label: ReactNode;
  disabled?: boolean;
  id?: string;
}

/** 스위치. 켜짐/꺼짐을 색 + 위치 + 글자("표시"/"숨김" 대신 "켜짐"/"꺼짐")로 표현. */
export function Toggle({ checked, onChange, label, disabled, id }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      disabled={disabled}
      className="cl-toggle"
      onClick={() => onChange(!checked)}
    >
      <span className="cl-toggle__track" aria-hidden="true">
        <span className="cl-toggle__thumb" />
      </span>
      <span>{label}</span>
      <span className="cl-toggle__state">{checked ? '켜짐' : '꺼짐'}</span>
    </button>
  );
}
