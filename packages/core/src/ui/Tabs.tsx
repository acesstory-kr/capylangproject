import { useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';

export interface TabItem {
  id: string;
  label: ReactNode;
  panel: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  /** 접근성 이름(필수) */
  label: string;
  /** 제어 모드: value 를 주면 부모가 상태(예: URL 쿼리)를 가진다 */
  value?: string;
  onChange?: (id: string) => void;
  defaultValue?: string;
}

/**
 * ARIA tablist. ←/→ 이동(양 끝에서 순환), Home/End. 선택은 포커스 이동과 동시에(자동 활성화).
 * 이 키는 전역 단축키보다 우선하므로 stopPropagation 한다(DESIGN_SYSTEM 8절).
 */
export function Tabs({ items, label, value, onChange, defaultValue }: TabsProps) {
  const base = useId();
  const [inner, setInner] = useState(defaultValue ?? items[0]?.id);
  const current = value ?? inner;
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const select = (id: string) => {
    if (value === undefined) setInner(id);
    onChange?.(id);
    refs.current[id]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = items.findIndex((t) => t.id === current);
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    if (next < 0) return;
    e.preventDefault();
    e.stopPropagation();
    select(items[next]!.id);
  };

  const active = items.find((t) => t.id === current) ?? items[0];

  return (
    <div className="cl-tabs">
      <div role="tablist" aria-label={label} className="cl-tabs__list" onKeyDown={onKeyDown}>
        {items.map((t) => {
          const selected = t.id === active?.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              className="cl-tabs__tab"
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              onClick={() => select(t.id)}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {active && (
        <div
          role="tabpanel"
          id={`${base}-panel-${active.id}`}
          aria-labelledby={`${base}-tab-${active.id}`}
          tabIndex={0}
          className="cl-tabs__panel"
        >
          {active.panel}
        </div>
      )}
    </div>
  );
}
