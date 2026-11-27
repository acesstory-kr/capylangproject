// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Badge, BrandMark, Button, PremiumBadge, Tabs, ThemeToggle, Toggle } from '../index';

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

describe('Button', () => {
  it('기본 type은 button이고 변형 클래스가 붙는다', () => {
    render(<Button variant="secondary">저장</Button>);
    const b = screen.getByRole('button', { name: '저장' });
    expect(b.getAttribute('type')).toBe('button');
    expect(b.className).toContain('cl-button--secondary');
  });
  it('비활성이면 클릭이 전달되지 않는다', () => {
    const fn = vi.fn();
    render(
      <Button disabled onClick={fn}>
        시작
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('Toggle', () => {
  it('role=switch, aria-checked, 상태 글자가 바뀐다', () => {
    function Host() {
      const [on, setOn] = useState(false);
      return <Toggle checked={on} onChange={setOn} label="병음" />;
    }
    render(<Host />);
    const sw = screen.getByRole('switch', { name: /병음/ });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    expect(sw.textContent).toContain('꺼짐');
    fireEvent.click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('true');
    expect(sw.textContent).toContain('켜짐');
  });
});

describe('Badge', () => {
  it('프리미엄 배지는 글자와 자물쇠 아이콘을 함께 가진다', () => {
    const { container } = render(<PremiumBadge />);
    expect(screen.getByText('프리미엄')).toBeTruthy();
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });
  it('일반 배지에는 아이콘이 없다', () => {
    const { container } = render(<Badge tone="success">완료</Badge>);
    expect(container.querySelector('svg')).toBeNull();
  });
});

describe('Tabs', () => {
  const items = [
    { id: 'a', label: '패턴 학습', panel: <p>A 패널</p> },
    { id: 'b', label: '창작 롤플레잉', panel: <p>B 패널</p> },
    { id: 'c', label: '듣기 테스트', panel: <p>C 패널</p> },
  ];

  it('tablist/tab/tabpanel 역할과 aria 연결, roving tabindex', () => {
    render(<Tabs items={items} label="학습 모드" />);
    expect(screen.getByRole('tablist', { name: '학습 모드' })).toBeTruthy();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(tabs.map((t) => t.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    const panel = screen.getByRole('tabpanel');
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs[0]!.id);
    expect(tabs[0]!.getAttribute('aria-controls')).toBe(panel.id);
    expect(screen.queryByText('B 패널')).toBeNull();
  });

  it('화살표 키로 이동·순환하고 Home/End를 지원하며 이벤트가 위로 번지지 않는다', () => {
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        <Tabs items={items} label="학습 모드" />
      </div>,
    );
    const list = screen.getByRole('tablist');
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('창작 롤플레잉');
    expect(document.activeElement).toBe(screen.getByRole('tab', { selected: true }));
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    fireEvent.keyDown(list, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('패턴 학습');
    fireEvent.keyDown(list, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('듣기 테스트');
    fireEvent.keyDown(list, { key: 'Home' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('패턴 학습');
    fireEvent.keyDown(list, { key: 'End' });
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('듣기 테스트');
    expect(outer).not.toHaveBeenCalled();
  });

  it('제어 모드: value가 바뀌어야 선택이 바뀐다', () => {
    const onChange = vi.fn();
    render(<Tabs items={items} label="x" value="a" onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: '듣기 테스트' }));
    expect(onChange).toHaveBeenCalledWith('c');
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('패턴 학습');
  });
});

describe('ThemeToggle', () => {
  it('선택이 html data-theme과 저장소에 반영된다', () => {
    render(<ThemeToggle />);
    expect(document.documentElement.getAttribute('data-theme')).toBe('system');
    fireEvent.click(screen.getByRole('radio', { name: '다크' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('cl-theme')).toBe('dark');
    expect(screen.getByRole('radio', { name: '다크' }).getAttribute('aria-checked')).toBe('true');
  });
  it('저장된 값을 복원하고, 잘못된 저장값은 system으로 처리한다', () => {
    localStorage.setItem('cl-theme', 'light');
    render(<ThemeToggle />);
    expect(screen.getByRole('radio', { name: '라이트' }).getAttribute('aria-checked')).toBe('true');
    cleanup();
    localStorage.setItem('cl-theme', 'bogus');
    render(<ThemeToggle />);
    expect(screen.getByRole('radio', { name: '시스템' }).getAttribute('aria-checked')).toBe('true');
  });
  it('방향키로 이동한다', () => {
    render(<ThemeToggle />);
    fireEvent.keyDown(screen.getByRole('radio', { name: '시스템' }), { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: '라이트' }).getAttribute('aria-checked')).toBe('true');
  });
});

describe('BrandMark', () => {
  it('variant를 data 속성으로 남기고 낭독기에서는 숨긴다', () => {
    const { container } = render(<BrandMark variant="listening" />);
    const el = container.firstElementChild!;
    expect(el.getAttribute('data-variant')).toBe('listening');
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });
});
