// 정책 페이지(1차, 2026-11-19). 사이트가 실제로 하는 일만 적는다: 로그인·분석 도구 없음,
// 화면 설정과 음성 신고 메모만 브라우저에 저장, 공식 YouTube 임베드. 광고·로그인을 붙이면 이 내용을 먼저 고친다.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { VoiceReportPanel } from '../components/ListenButton';

function Policy({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="cap-stack">
      <h1 className="cap-h1">{title}</h1>
      {children}
      <p className="cap-msg">시행일: 2026년 11월 19일</p>
      <p>
        <Link to="/">홈으로</Link>
      </p>
    </div>
  );
}

export const PrivacyPage = () => (
  <Policy title="개인정보처리방침">
    <p>카피랑은 회원 가입이나 로그인이 없고, 이름·이메일·전화번호 같은 개인정보를 받지 않습니다.</p>
    <p>
      화면 설정(예: 병음 보기 여부)과 "음성이 이상해요"로 표시한 문장 메모는 여러분의 브라우저
      안(localStorage)에만 저장되며 저희에게 전송되지 않습니다. 메모는 모임 회원이 직접 복사해서
      단체방에 붙여 넣을 때만 전달됩니다. 브라우저의 사이트 데이터를 지우거나 메모의 "목록 비우기"를
      누르면 지워집니다.
    </p>
    <p>
      학습 영상은 YouTube 공식 플레이어로 보여 줍니다. 영상을 재생하면 YouTube(Google)가 자체 정책에
      따라 쿠키 등을 사용할 수 있습니다. 자세한 내용은 Google 개인정보처리방침을 확인해 주세요.
    </p>
    <p>
      사이트를 제공하는 호스팅 서비스가 보안과 운영을 위해 접속 기록(IP 주소 등)을 남길 수 있습니다.
      저희는 별도의 방문 분석 도구나 광고를 사용하지 않습니다. 이 내용이 바뀌면 이 페이지를 먼저
      고친 뒤 적용합니다.
    </p>
  </Policy>
);

export const TermsPage = () => (
  <Policy title="이용약관">
    <p>카피랑은 중국어 회화 모임을 위한 무료 학습 사이트입니다.</p>
    <p>
      해설, 예문, 롤플레잉 대본, 연구실 음성은 카피랑이 직접 만든 학습 자료입니다(AI 도움을 받은
      초안이며 원어민 검수 전). 개인 학습 목적으로 자유롭게 이용하실 수 있고, 다른 곳에 다시
      게시하거나 판매하는 것은 삼가 주세요.
    </p>
    <p>
      드라마 영상과 짧게 인용한 대사의 권리는 원작 권리자에게 있습니다. 영상은 공식 YouTube
      플레이어로만 연결하며, 인용은 학습 해설을 위한 것입니다. 권리자의 요청이 있으면 바로
      내리겠습니다.
    </p>
    <p>
      학습 자료에 오류가 있을 수 있습니다. 시험 대비 등 중요한 판단에는 다른 자료와 함께 확인해
      주세요.
    </p>
  </Policy>
);

export const ContactPage = () => (
  <Policy title="문의">
    <p>모임 회원은 모임 단체방으로 편하게 알려 주세요.</p>
    <p>오류 제보, 권리 관련 요청 등 그 밖의 문의 창구는 블로그가 열리면 이곳에 안내해 드릴게요.</p>
    <p>듣기 화면에서 "음성이 이상해요"로 표시한 문장은 아래에서 복사해 단체방에 알려 주세요.</p>
    <VoiceReportPanel />
  </Policy>
);
