// 사이트 설정값. 주소는 정해지면 여기만 고친다.
/** 회차별 블로그 글 주소. 키 = "화-회차"(예 "1-1"). 없으면 "준비 중"으로 보인다 */
export const BLOG_URLS: Record<string, string> = {};
/** 정책 페이지 연락처(문의). 정해지면 채운다 */
export const CONTACT_EMAIL = '';
export const SITE_NAME = '카피랑';
/** 사이트 주소(끝 슬래시 없이). canonical·sitemap.xml·robots.txt 가 이 값 하나를 쓴다. 정식 도메인이 정해지면 여기만 고친다 */
export const SITE_URL = 'https://capylang.pages.dev';
/**
 * 드라마 핵심 문장 공개(D-064·D-065). false 면 화면에서 숨기고, 내보내기(export:public)도 quotes 와 허용 인용 목록을 만들지 않는다.
 * 바꾼 뒤에는 npm run export:public 을 다시 실행한다.
 */
export const SHOW_DRAMA_QUOTES = true;
/** 드라마 핵심 문장 탭의 출처 표시. 작품명은 여기(출처 표시)에만 쓴다 */
export const QUOTES_SOURCE = '출처: 偷偷藏不住(Hidden Love) 공식 YouTube(優酷台灣)';
/** 나중에 광고를 붙일 때 광고를 넣지 않는 회차 탭(D-064). 드라마 인용이 있는 화면에는 광고를 두지 않는다 */
export const AD_EXCLUDED_TABS: readonly string[] = ['quotes'];
