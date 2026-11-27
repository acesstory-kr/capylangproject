import { Link } from 'react-router';

export function NotFound() {
  return (
    <div className="cap-stack">
      <h1 className="cap-h1">찾을 수 없는 화면</h1>
      <p className="cap-msg">주소를 확인하거나 홈으로 돌아가 주세요.</p>
      <p>
        <Link to="/">홈으로</Link>
      </p>
    </div>
  );
}
