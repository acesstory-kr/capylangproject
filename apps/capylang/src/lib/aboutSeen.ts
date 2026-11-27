// 소개 화면(/about)을 본 적이 있는지(이 브라우저에만). 홈의 '처음이세요?' 줄을 숨기는 데 쓴다.
const KEY = 'cl-capy-about-seen-v1';

export const aboutSeen = {
  get(): boolean {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  },
  set(): void {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* 저장이 막힌 브라우저: 안내 줄이 계속 보일 뿐 */
    }
  },
};
