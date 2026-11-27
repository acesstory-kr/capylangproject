// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { shortcutCode, type KeyLike } from './shortcuts';

function key(target: Element | null, over: Partial<KeyLike> = {}): KeyLike {
  return {
    code: 'ArrowRight',
    target,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    isComposing: false,
    ...over,
  };
}
const make = (html: string): Element => {
  const d = document.createElement('div');
  d.innerHTML = html;
  document.body.append(d);
  return d.firstElementChild!;
};

describe('단축키 판정 (K1~K7)', () => {
  it('일반 위치에서는 event.code 를 돌려준다', () => {
    expect(shortcutCode(key(document.body, { code: 'KeyR' }))).toBe('KeyR');
  });
  it('K1: 입력창·textarea·select·contenteditable·textbox 역할에서는 무시', () => {
    for (const html of [
      '<input>',
      '<textarea></textarea>',
      '<select></select>',
      '<div contenteditable="true"></div>',
      '<div role="textbox"></div>',
    ]) {
      const el = make(html);
      // jsdom 은 isContentEditable 을 구현하지 않아 속성으로 흉내 낸다
      if (el.getAttribute('contenteditable'))
        Object.defineProperty(el, 'isContentEditable', { value: true });
      expect(shortcutCode(key(el, { code: 'KeyR' })), html).toBeNull();
    }
  });
  it('K2: IME 조합 중에는 무시', () => {
    expect(shortcutCode(key(document.body, { isComposing: true }))).toBeNull();
  });
  it('K3: 한글 입력 상태처럼 key 가 달라도 code 로 판정(code 만 본다)', () => {
    expect(shortcutCode(key(document.body, { code: 'KeyR' }))).toBe('KeyR');
  });
  it('K4: Ctrl/Meta/Alt/Shift 가 있으면 무시', () => {
    for (const m of ['ctrlKey', 'metaKey', 'altKey', 'shiftKey'] as const)
      expect(shortcutCode(key(document.body, { code: 'KeyR', [m]: true }))).toBeNull();
  });
  it('K5: 키 반복은 무시', () => {
    expect(shortcutCode(key(document.body, { repeat: true }))).toBeNull();
  });
  it('K6: 버튼·링크·summary 에서 Space/Enter 는 그 요소 몫', () => {
    for (const html of [
      '<button>x</button>',
      '<a href="#">x</a>',
      '<details><summary>x</summary></details>',
    ]) {
      const el = make(html);
      const t = el.tagName === 'DETAILS' ? el.firstElementChild! : el;
      expect(shortcutCode(key(t, { code: 'Space' })), html).toBeNull();
    }
    // 버튼에서도 방향키·R 은 동작
    const b = make('<button>x</button>');
    expect(shortcutCode(key(b, { code: 'ArrowLeft' }))).toBe('ArrowLeft');
    expect(shortcutCode(key(b, { code: 'KeyR' }))).toBe('KeyR');
  });
  it('K7: 탭 목록·라디오 그룹 안의 방향키는 무시', () => {
    const el = make('<div role="radiogroup"><button role="radio">a</button></div>');
    expect(shortcutCode(key(el.firstElementChild, { code: 'ArrowLeft' }))).toBeNull();
    const tab = make('<div role="tablist"><button role="tab">a</button></div>');
    expect(shortcutCode(key(tab.firstElementChild, { code: 'ArrowRight' }))).toBeNull();
    // 라디오 그룹 안에서도 R 은 동작
    expect(shortcutCode(key(el.firstElementChild, { code: 'KeyR' }))).toBe('KeyR');
  });
  it('K10: ↑/↓ 는 목록·서랍·라디오·입력 안에서는 무시, 그 밖에서는 통과', () => {
    for (const html of [
      '<ul><li><button>a</button></li></ul>',
      '<div role="dialog"><button>a</button></div>',
      '<div role="radiogroup"><button role="radio">a</button></div>',
      '<input>',
    ]) {
      const el = make(html);
      const t = el.querySelector('button, li') ?? el;
      for (const code of ['ArrowUp', 'ArrowDown'])
        expect(shortcutCode(key(t, { code })), `${html} ${code}`).toBeNull();
    }
    const b = make('<button>x</button>');
    expect(shortcutCode(key(b, { code: 'ArrowUp' }))).toBe('ArrowUp');
    expect(shortcutCode(key(document.body, { code: 'ArrowDown' }))).toBe('ArrowDown');
  });
});
