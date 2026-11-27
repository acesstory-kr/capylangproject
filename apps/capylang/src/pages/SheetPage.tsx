import { Link, useParams } from 'react-router';
import { PickSentence, episodeLabel, type MeetupEpisode, type MeetupSession } from '@capylang/core';
import { SHOW_DRAMA_QUOTES, SITE_NAME, SITE_URL } from '../config';
import { useMeetup } from '../data/context';
import { NotFound } from './NotFound';

const ALL = { hanzi: true, pinyin: true, ko: true } as const;

/** 시험지(답 없음, A4 1장): 단어·짝꿍 단어는 뜻 보고 중국어 쓰기, 핵심 문장은 한국어 보고 중국어 쓰기 */
function QuizSheet({ session }: { session: MeetupSession }) {
  const quotes = SHOW_DRAMA_QUOTES ? (session.quotes ?? []) : [];
  return (
    <>
      <section className="sh-sec">
        <h2 className="sh-h">A. 단어 — 뜻을 보고 중국어로 쓰세요</h2>
        <ol className="sh-blanks sh-blanks--3">
          {session.vocab.map((v, i) => (
            <li key={i}>
              <span className="sh-ko">{v.ko}</span>
              <span className="sh-line" />
            </li>
          ))}
        </ol>
      </section>
      <section className="sh-sec">
        <h2 className="sh-h">B. 짝꿍 단어 — 뜻을 보고 중국어로 쓰세요</h2>
        <ol className="sh-blanks sh-blanks--2">
          {session.collocations.map((c, i) => (
            <li key={i}>
              <span className="sh-ko">{c.ko}</span>
              <span className="sh-line" />
            </li>
          ))}
        </ol>
      </section>
      {quotes.length > 0 && (
        <section className="sh-sec">
          <h2 className="sh-h">C. 드라마 핵심 문장 — 한국어를 보고 중국어로 말하고 써 보세요</h2>
          <ol className="sh-sents">
            {quotes.map((q) => (
              <li key={q.no}>
                <span className="sh-ko">{q.ko}</span>
                <span className="sh-hint">힌트: {q.patterns[0]?.form ?? ''}</span>
                <span className="sh-line sh-line--long" />
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

/** 해설지(최대 A4 2장): A·B 정답 + 핵심 문장 10 쪽집게 해설(끊어 읽기·형광펜·직독직해·패턴·활용 예문) */
function AnswerSheet({ session }: { session: MeetupSession }) {
  const quotes = SHOW_DRAMA_QUOTES ? (session.quotes ?? []) : [];
  return (
    <>
      <section className="sh-sec">
        <h2 className="sh-h">A. 단어 정답</h2>
        <ol className="sh-ans sh-ans--3">
          {session.vocab.map((v, i) => (
            <li key={i}>
              <b lang="zh-CN">{v.zh}</b> <span className="sh-py">{v.pinyin}</span>{' '}
              <span className="sh-ko">{v.ko}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className="sh-sec">
        <h2 className="sh-h">B. 짝꿍 단어 정답</h2>
        <ol className="sh-ans sh-ans--2">
          {session.collocations.map((c, i) => (
            <li key={i}>
              <b lang="zh-CN">{c.zh}</b> <span className="sh-py">{c.pinyin}</span>{' '}
              <span className="sh-ko">{c.ko}</span>
            </li>
          ))}
        </ol>
      </section>
      {quotes.length > 0 && (
        <section className="sh-sec">
          <h2 className="sh-h">C. 드라마 핵심 문장 쪽집게 해설</h2>
          <p className="sh-legend">
            읽는 법: / 끊어 읽기 · 형광펜 = 핵심 패턴 · 초록 줄 = 직독직해
          </p>
          <ol className="sh-quotes">
            {quotes.map((q) => (
              <li key={q.no} className="sh-quote">
                <PickSentence
                  zh={q.zh}
                  pinyin={q.pinyin}
                  ko={q.ko}
                  analysis={q.analysis}
                  show={ALL}
                  size="md"
                  labels="number"
                />
                {(q.analysis?.patterns.length ?? 0) > 0 && (
                  <ul className="sh-notes">
                    {q.analysis!.patterns.map((p, i) => (
                      <li key={i}>
                        <b>
                          {'①②③④⑤'[i]} {p.name}
                        </b>{' '}
                        {p.meaning} — {p.explain}
                      </li>
                    ))}
                  </ul>
                )}
                {q.examples[0] && (
                  <p className="sh-use">
                    <span className="sh-use__tag">이렇게도 써요</span>{' '}
                    <span lang="zh-CN">{q.examples[0].zh}</span>{' '}
                    <span className="sh-ko">{q.examples[0].ko}</span>
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function Sheet({
  kind,
  episode,
  session,
}: {
  kind: 'quiz' | 'answers';
  episode: MeetupEpisode;
  session: MeetupSession;
}) {
  const name = `${episodeLabel(episode)} ${session.no}회차`;
  return (
    <div className="sh-page" data-testid={`sheet-${kind}`}>
      <div className="sh-bar">
        <Link to={`/ep/${episode.episode}/${session.no}`}>← 회차로 돌아가기</Link>
        <button
          type="button"
          className="cl-button cl-button--primary"
          onClick={() => window.print()}
        >
          PDF로 저장 / 인쇄
        </button>
      </div>
      <article className={`sh-paper sh-paper--${kind}`}>
        <header className="sh-head">
          <div>
            <p className="sh-kicker">{SITE_NAME} · 카피바라 중국어 연구소</p>
            <h1 className="sh-title">
              {name} 예습 {kind === 'quiz' ? '시험지' : '해설지'}
            </h1>
          </div>
          {kind === 'quiz' ? (
            <p className="sh-who">
              이름 <span className="sh-line sh-line--name" /> 날짜{' '}
              <span className="sh-line sh-line--name" />
            </p>
          ) : (
            <p className="sh-who">AI 초안 · 원어민 검수 전</p>
          )}
        </header>
        {kind === 'quiz' ? <QuizSheet session={session} /> : <AnswerSheet session={session} />}
        <footer className="sh-foot">
          {SITE_URL.replace(/^https?:\/\//, '')}/ep/{episode.episode}/{session.no} · 드라마 문장은
          공식 영상 학습용 인용
        </footer>
      </article>
    </div>
  );
}

/** /ep/:ep/:no/sheet/:kind — 예습 시험지·해설지(A4 인쇄·PDF 저장용, 사이트 머리말 없음) */
export function SheetPage() {
  const { ep, no, kind } = useParams();
  const data = useMeetup();
  if (kind !== 'quiz' && kind !== 'answers') return <NotFound />;
  if (data.status !== 'ready')
    return (
      <p className="cap-msg" role="status">
        {data.status === 'error' ? data.message : '자료를 불러오는 중이에요'}
      </p>
    );
  const episode = data.episodes.find((e) => String(e.episode) === ep);
  const session = episode?.sessions.find((s) => String(s.no) === no);
  if (!episode || !session) return <NotFound />;
  return <Sheet kind={kind} episode={episode} session={session} />;
}
