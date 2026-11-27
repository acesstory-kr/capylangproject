import { useTheme } from '../theme/theme';
import type { ThemeMode } from '../theme/theme';

const OPTIONS: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: '시스템' },
  { mode: 'light', label: '라이트' },
  { mode: 'dark', label: '다크' },
];

/** 테마 선택: 시스템(기본) / 라이트 / 다크. 라디오 그룹 의미, 화살표 키로 이동. */
export function ThemeToggle() {
  const [mode, setMode] = useTheme();
  return (
    <div role="radiogroup" aria-label="화면 테마" className="cl-seg">
      {OPTIONS.map((o) => (
        <button
          key={o.mode}
          type="button"
          role="radio"
          aria-checked={mode === o.mode}
          tabIndex={mode === o.mode ? 0 : -1}
          className="cl-seg__item"
          onClick={() => setMode(o.mode)}
          onKeyDown={(e) => {
            const i = OPTIONS.findIndex((x) => x.mode === mode);
            let n = -1;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % OPTIONS.length;
            if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
              n = (i - 1 + OPTIONS.length) % OPTIONS.length;
            if (n < 0) return;
            e.preventDefault();
            e.stopPropagation();
            setMode(OPTIONS[n]!.mode);
            (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
