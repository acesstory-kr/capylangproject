import { Route, Routes } from 'react-router';
import { Layout } from './Layout';
import { HskPage } from '../pages/HskPage';
import { HomePage } from '../pages/HomePage';
import { NotFound } from '../pages/NotFound';
import { ContactPage, PrivacyPage, TermsPage } from '../pages/PolicyPages';
import { SessionPage } from '../pages/SessionPage';
import { ReviewPage } from '../pages/ReviewPage';
import { DramaPage } from '../pages/DramaPage';
import { AboutPage } from '../pages/AboutPage';
import { SheetPage } from '../pages/SheetPage';
import { ExamPage } from '../pages/ExamPage';
import { Hsk5Page, Hsk5TopicPage } from '../pages/Hsk5Page';

/** 모임용 사이트 경로. 라우터 컨텍스트는 호출 쪽(BrowserRouter / MemoryRouter)이 제공한다. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="ep/:ep/:no" element={<SessionPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="drama" element={<DramaPage />} />
        <Route path="exam" element={<ExamPage />} />
        <Route path="hsk" element={<HskPage />} />
        <Route path="hsk5" element={<Hsk5Page />} />
        <Route path="hsk5/:topic" element={<Hsk5TopicPage />} />
        <Route path="review" element={<ReviewPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      {/* 예습 시험지·해설지: 인쇄·PDF 저장용이라 사이트 머리말·꼬리말 없이 */}
      <Route path="ep/:ep/:no/sheet/:kind" element={<SheetPage />} />
    </Routes>
  );
}
