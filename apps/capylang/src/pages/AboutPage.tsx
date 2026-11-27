import { useEffect } from 'react';
import { Link } from 'react-router';
import { aboutSeen } from '../lib/aboutSeen';
import { BrandMark, type BrandMarkVariant } from '@capylang/core';
import art from '../assets/welcome-reading.png';
import { SITE_NAME } from '../config';

const FEATURES: { mark: BrandMarkVariant; title: string; body: string }[] = [
  {
    mark: 'listening',
    title: '드라마로 듣기',
    body: '공식 영상의 한 화를 2~3회차로 나눠, 자막 없이 들리는 말을 하나씩 늘려 가요.',
  },
  {
    mark: 'pattern',
    title: '쪽집게 문장 해설',
    body: '드라마 핵심 문장 10개를 끊어 읽기·형광펜 패턴·직독직해로 풀고, 같은 패턴으로 바로 쓸 수 있는 예문을 붙였어요.',
  },
  {
    mark: 'roleplay',
    title: '롤플레잉으로 말하기',
    body: '오늘 배운 패턴으로 만든 짧은 대본을 역할을 나눠 소리 내어 읽어요. 모든 문장에 원어 음성이 있어요.',
  },
  {
    mark: 'review',
    title: '잊기 전에 복습',
    body: '외우고 싶은 말에 [＋복습]을 눌러 두면 1·3·7일… 간격으로 다시 나와요. HSK 4·5급 단어장도 함께 써요.',
  },
];

const STEPS: { no: string; title: string; body: string }[] = [
  {
    no: '1',
    title: '예습: 영상 보기',
    body: '[드라마]에서 회차를 고르고 공식 영상의 오늘 구간을 봐요. 넷플릭스로 보는 분은 시작·끝 시각을 안내해요.',
  },
  {
    no: '2',
    title: '예습: 핵심 문장 10',
    body: '장면을 다시 듣고 뜻을 떠올린 뒤 한 번 눌러 정답과 쪽집게 해설을 봐요. ← → 키로 넘길 수 있어요.',
  },
  {
    no: '3',
    title: '예습: 오늘의 표현',
    body: '단어 · 짝꿍 단어 · 패턴 문장을 칸을 바꿔 가며 익혀요. 뜻 가리기로 스스로 확인해요.',
  },
  {
    no: '4',
    title: '시험지로 점검',
    body: '시험지(답 없음, A4 1장)를 PDF로 저장해 풀고, 해설지로 맞춰 봐요. 모임 전에 출력해 와도 좋아요.',
  },
  {
    no: '5',
    title: '롤플레잉 · 말문 열기',
    body: '모임에서는 롤플레잉으로 패턴을 입에 붙이고, 오늘의 질문에 한두 문장으로 답해 봐요.',
  },
  {
    no: '6',
    title: '오늘 복습',
    body: '담아 둔 말이 복습할 날이 되면 [오늘 복습]에 모여요. 이어서 복습한 날은 홈에 기록돼요.',
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: '무료인가요? 가입해야 하나요?',
    a: '지금은 가입 없이 무료로 쓸 수 있어요. 로그인 기능은 아직 없어요.',
  },
  {
    q: '학습 기록은 어디에 저장되나요?',
    a: '복습 기록과 설정은 지금 쓰는 브라우저에만 저장돼요. 다른 기기나 브라우저로 옮겨지지 않고, 브라우저 데이터를 지우면 사라져요.',
  },
  {
    q: '음성과 해설은 누가 만들었나요?',
    a: '음성은 AI 음성 합성(Kokoro)으로 만들었고, 뜻·해설·예문은 AI의 도움을 받아 작성했어요. 원어민 검수 전인 부분이 있어 틀린 곳이 보이면 문의로 알려 주세요.',
  },
  {
    q: '드라마 영상은 어디서 보나요?',
    a: '사이트에 넣은 영상은 공식 채널의 YouTube 영상이에요. 드라마 영상이나 음성을 저장해 두지 않아요.',
  },
  {
    q: '폰에서도 되나요?',
    a: '네. 폰에서는 회차 화면 아래 탭(예습 · 롤플레잉 · 말문 열기)으로 빠르게 옮겨 다닐 수 있어요.',
  },
];

/** /about: 서비스 소개·사용법(처음 온 사람, 블로그·SNS 링크용). 매일 쓰는 학습 화면은 홈(/) */
export function AboutPage() {
  useEffect(() => aboutSeen.set(), []);
  return (
    <div className="cap-stack cap-about">
      <section className="cap-welcome" aria-label="카피랑 소개">
        <img src={art} alt="" width={435} height={295} className="cap-welcome__art" />
        <div className="cap-welcome__text">
          <h1>드라마로 듣고, 패턴으로 말하는 중국어</h1>
          <p>
            {SITE_NAME}(카피바라 중국어 연구소)는 중국 드라마 한 장면에서 시작해 핵심 문장·단어를
            익히고, 롤플레잉으로 직접 말해 보는 중국어 학습 사이트예요.
          </p>
          <div className="cap-about__cta">
            <Link to="/drama" className="cl-button cl-button--primary">
              드라마로 시작하기
            </Link>
            <Link to="/exam" className="cl-button cl-button--secondary">
              HSK 단어장 보기
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="h-about-feat">
        <h2 id="h-about-feat" className="cap-h2">
          이런 걸 할 수 있어요
        </h2>
        <ul className="cap-about__feats">
          {FEATURES.map((f) => (
            <li key={f.title} className="cap-card cap-about__feat">
              <BrandMark variant={f.mark} size={56} />
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="h-about-how">
        <h2 id="h-about-how" className="cap-h2">
          사용법 — 한 회차는 이렇게 공부해요
        </h2>
        <ol className="cap-about__steps">
          {STEPS.map((s) => (
            <li key={s.no} className="cap-about__step">
              <span className="cap-about__no" aria-hidden="true">
                {s.no}
              </span>
              <div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="h-about-menu" className="cap-card cap-about__menu">
        <h2 id="h-about-menu" className="cap-h2">
          메뉴 안내
        </h2>
        <dl>
          <dt>
            <Link to="/drama">드라마</Link>
          </dt>
          <dd>회차를 골라 예습 · 롤플레잉 · 말문 열기</dd>
          <dt>
            <Link to="/exam">시험</Link>
          </dt>
          <dd>HSK 5급 주제별 단어장(예문·음성), HSK 4급 샘플 20단어</dd>
          <dt>
            <Link to="/review">오늘 복습</Link>
          </dt>
          <dd>[＋복습]으로 담은 단어·문장을 간격을 두고 다시 보기</dd>
          <dt>
            <Link to="/">홈</Link>
          </dt>
          <dd>이어서 하기 · 바로가기 · 회차 목록(매일 여기서 시작)</dd>
        </dl>
      </section>

      <section aria-labelledby="h-about-faq">
        <h2 id="h-about-faq" className="cap-h2">
          자주 묻는 질문
        </h2>
        <div className="cap-about__faq">
          {FAQ.map((f) => (
            <details key={f.q} className="cap-card">
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cap-continue" aria-label="시작하기">
        <div>
          <h2 className="cap-continue__h">지금 바로 1화 1회차부터</h2>
          <p>영상 한 구간과 문장 10개면 충분해요.</p>
        </div>
        <Link to="/ep/1/1" className="cl-button cl-button--primary">
          시작하기
        </Link>
      </section>
    </div>
  );
}
