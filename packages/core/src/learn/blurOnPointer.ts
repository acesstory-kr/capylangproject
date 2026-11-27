import type { MouseEvent } from 'react';

/**
 * 마우스·터치로 누른 버튼은 초점을 놓는다. 안 놓으면 그 버튼이 초점을 가진 채로 남아 Space 단축키가
 * 버튼 동작이 되어 버린다(K6). 키보드로 누른 경우(detail 0)는 초점을 그대로 둔다.
 */
export function blurOnPointer(e: MouseEvent<HTMLElement>): void {
  if (e.detail > 0) e.currentTarget.blur();
}
