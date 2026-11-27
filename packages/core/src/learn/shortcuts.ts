// 단축키 판정 (UX_SPEC 16.1 K1~K7). 키는 event.code 로 본다(한글 입력 상태에서도 같은 물리 키).
// 조건에 걸리면 null, 아니면 event.code 를 돌려준다. 화면이 code 를 동작에 연결한다.
import { useEffect, useLayoutEffect, useRef } from 'react';

export interface KeyLike {
  code: string;
  target: EventTarget | null;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  isComposing: boolean;
  defaultPrevented?: boolean;
}

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
const TYPING_ROLES = new Set(['textbox', 'searchbox', 'combobox', 'spinbutton', 'slider']);

function el(t: EventTarget | null): Element | null {
  return t && typeof (t as Element).closest === 'function' ? (t as Element) : null;
}

/** K1: 글자를 입력하는 요소 */
export function isTypingTarget(t: EventTarget | null): boolean {
  const e = el(t);
  if (!e) return false;
  if (TYPING_TAGS.has(e.tagName)) return true;
  if ((e as HTMLElement).isContentEditable) return true;
  const role = e.closest('[role]')?.getAttribute('role');
  return role !== undefined && role !== null && TYPING_ROLES.has(role);
}

const PRESS_CODES = new Set(['Space', 'Enter', 'NumpadEnter']);
const ARROW_CODES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const VERTICAL_CODES = new Set(['ArrowUp', 'ArrowDown']);
/** ↑/↓ 가 그 요소 몫인 곳: 목록·서랍(대화상자)·메뉴·라디오·탭·슬라이더 안, 링크 목록(ul/ol) 안 */
const VERTICAL_OWNERS =
  '[role="listbox"], [role="menu"], [role="radiogroup"], [role="tablist"], [role="slider"], [role="dialog"], dialog, [role="list"], ul, ol, details[open]';

export function shortcutCode(e: KeyLike): string | null {
  if (e.defaultPrevented) return null;
  if (e.isComposing) return null; // K2
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null; // K4 (Shift 조합 단축키는 아직 없음)
  if (e.repeat) return null; // K5
  if (isTypingTarget(e.target)) return null; // K1
  const t = el(e.target);
  // K6: 버튼·링크·summary 에서 Space/Enter 는 그 요소의 동작
  if (PRESS_CODES.has(e.code) && t?.closest('button, a[href], summary, [role="button"]'))
    return null;
  // K7: 탭·라디오 그룹·슬라이더 안의 방향키는 그 요소 전용
  if (
    ARROW_CODES.has(e.code) &&
    t?.closest('[role="tablist"], [role="radiogroup"], [role="slider"]')
  )
    return null;
  // K10: ↑/↓ 는 스크롤·목록 이동에 쓰이므로 목록·서랍·라디오 안에서는 무시
  if (VERTICAL_CODES.has(e.code) && t?.closest(VERTICAL_OWNERS)) return null;
  return e.code;
}

/**
 * window keydown 에 단축키를 연결한다. handler 가 true 를 돌려주면 기본 동작(스크롤 등)을 막는다.
 * YouTube iframe 에 포커스가 있으면 이 이벤트는 오지 않는다(K9).
 */
export function useShortcuts(handler: (code: string) => boolean): void {
  const ref = useRef(handler);
  // 커밋 직후(입력 이벤트보다 먼저) 최신 핸들러로 바꾼다: 화면이 바뀌자마자 눌린 키가 이전 화면 기준으로 처리되지 않게
  useLayoutEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const code = shortcutCode(e);
      if (code && ref.current(code)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
