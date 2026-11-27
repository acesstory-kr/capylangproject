import { Link } from 'react-router';
import { BrandMark } from '@capylang/core';

/** /exam: 시험 대비 고르기 */
export function ExamPage() {
  return (
    <div className="cap-stack">
      <header>
        <h1 className="cap-h1">시험 대비</h1>
        <p className="cap-msg">급수를 골라 단어를 익혀요.</p>
      </header>
      <ul className="cap-exams">
        <li>
          <Link to="/hsk5" className="cap-card cap-card--btn cap-exam" data-testid="exam-hsk5">
            <BrandMark variant="pattern" size={56} />
            <span>
              <span className="cap-card__title">HSK 5급 단어장</span>
              <span className="cap-msg">주제별 단어 · 단어마다 예문과 음성 · 뜻 가리고 외우기</span>
            </span>
          </Link>
        </li>
        <li>
          <Link to="/hsk" className="cap-card cap-card--btn cap-exam" data-testid="exam-hsk4">
            <BrandMark variant="review" size={56} />
            <span>
              <span className="cap-card__title">HSK 4급 샘플 20단어</span>
              <span className="cap-msg">익히기 · 짝꿍 · 테스트 · 복습 · 실전 대화</span>
            </span>
          </Link>
        </li>
      </ul>
    </div>
  );
}
