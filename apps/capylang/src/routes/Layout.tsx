import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { BrandMark, ThemeToggle } from '@capylang/core';
import { SITE_NAME } from '../config';
import { useMeetup } from '../data/context';
import { pageMeta } from '../seo';
import { useQueryParams } from '../lib/hydrated';

/** 화면을 옮길 때 탭 제목과 설명을 페이지에 맞춘다(첫 화면은 미리 그린 HTML 에 이미 들어 있다) */
function useDocumentMeta() {
  const { pathname } = useLocation();
  const data = useMeetup();
  const episodes = data.status === 'ready' ? data.episodes : undefined;
  useEffect(() => {
    const meta = pageMeta(pathname, episodes);
    document.title = meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);
  }, [pathname, episodes]);
}

/** 시험 메뉴는 HSK 화면(/hsk, /hsk5…)에서도 켜진 것으로 보인다 */
function useExamClass() {
  const { pathname } = useLocation();
  return ({ isActive }: { isActive: boolean }) =>
    `cap-shell__navlink${isActive || /^\/hsk/.test(pathname) ? ' active' : ''}`;
}

export function Layout() {
  useDocumentMeta();
  const examClass = useExamClass();
  // 새 색 샘플(2026-11-27 PO 요청, 미확정): 주소에 ?look=sunny 를 붙였을 때만 밝은 오렌지 톤
  const [sp] = useQueryParams();
  const look = sp.get('look') === 'sunny' ? ' look-sunny' : '';
  return (
    <div className={`cap-shell${look}`}>
      <header className="cap-shell__bar">
        <Link to="/" className="cap-shell__brand" aria-label={`${SITE_NAME} 홈`}>
          <BrandMark variant="home" size={32} />
          <strong>{SITE_NAME}</strong>
        </Link>
        <nav aria-label="주 메뉴" className="cap-shell__nav">
          <NavLink to="/drama" className="cap-shell__navlink">
            드라마
          </NavLink>
          <NavLink to="/exam" className={examClass}>
            시험
          </NavLink>
          <NavLink to="/review" className="cap-shell__navlink">
            오늘 복습
          </NavLink>
        </nav>
        <ThemeToggle />
      </header>
      <main className="cap-main">
        <Outlet />
      </main>
      <footer className="cap-shell__foot">
        <nav aria-label="정책 안내" className="cap-shell__links">
          <Link to="/about">카피랑 소개·사용법</Link>
          <Link to="/privacy">개인정보처리방침</Link>
          <Link to="/terms">이용약관</Link>
          <Link to="/contact">문의</Link>
        </nav>
        <p className="cap-msg">카피바라 중국어 연구소 · 모임용 학습 자료</p>
      </footer>
    </div>
  );
}
