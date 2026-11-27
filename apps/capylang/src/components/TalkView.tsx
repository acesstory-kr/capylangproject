import { useState } from 'react';
import { Button, blurOnPointer, type MeetupSession } from '@capylang/core';
import { useShow } from '../lib/show';
import { useVoice } from '../lib/voice';
import { ListenButton, ShowToggles, VoiceBar } from './ListenButton';
import { SentenceLines } from './SentenceLines';

/** ④ 말문 열기: 질문과 모범 답 + 한마디·대화 코너 */
export function TalkView({ session }: { session: MeetupSession }) {
  const voice = useVoice(`talk:${session.no}`);
  const [show, toggle] = useShow();
  const [idx, setIdx] = useState(0);
  const topics = session.smalltalk;
  const i = Math.min(idx, Math.max(0, topics.length - 1));
  const t = topics[i];
  const move = (d: number) => {
    voice.stop();
    setIdx(Math.max(0, Math.min(topics.length - 1, i + d)));
  };
  return (
    <div className="cap-stack">
      <div className="cap-tools">
        <ShowToggles show={show} onToggle={toggle} />
        <VoiceBar voice={voice} />
      </div>
      <section aria-labelledby="h-talk">
        <h2 id="h-talk" className="cap-h2">
          오늘의 질문
        </h2>
        {!t ? (
          <p className="cap-msg">이 회차의 말문 열기 질문이 아직 없어요.</p>
        ) : (
          <>
            <p className="cap-deck__pos">
              {i + 1} / {topics.length}
            </p>
            <div className="cap-card cap-card--q" data-testid="talk-question">
              <div className="cap-row">
                <SentenceLines {...t.q} show={show} size="lg" />
                <ListenButton voice={voice} text={t.q.zh} name={`q:${t.id}`} label="질문 듣기" />
              </div>
            </div>
            <h3 className="cap-h3">모범 답</h3>
            <ul className="cap-list" aria-label="모범 답">
              {t.answers.map((a, k) => (
                <li key={k} className="cap-card">
                  <div className="cap-row">
                    <SentenceLines {...a} show={show} />
                    <ListenButton
                      voice={voice}
                      text={a.zh}
                      name={`a:${t.id}:${k}`}
                      label="모범 답 듣기"
                    />
                  </div>
                </li>
              ))}
            </ul>
            <div className="cap-nav">
              <Button
                variant="secondary"
                onClick={(e) => {
                  blurOnPointer(e);
                  move(-1);
                }}
                disabled={i <= 0}
              >
                이전 질문
              </Button>
              <Button
                variant="secondary"
                onClick={(e) => {
                  blurOnPointer(e);
                  move(1);
                }}
                disabled={i >= topics.length - 1}
              >
                다음 질문
              </Button>
            </div>
          </>
        )}
      </section>

      {session.tips.length > 0 && (
        <details className="cap-fold">
          <summary>처음 만난 사람에게 한마디 ({session.tips.length})</summary>
          <ul className="cap-list" aria-label="한마디">
            {session.tips.map((tip, k) => (
              <li key={k} className="cap-card">
                <p className="cap-msg">{tip.when}</p>
                <div className="cap-row">
                  <SentenceLines {...tip} show={show} />
                  <ListenButton voice={voice} text={tip.zh} name={`tip:${k}`} label="한마디 듣기" />
                </div>
                {tip.reply && (
                  <div className="cap-row cap-row--ex">
                    <SentenceLines {...tip.reply} show={show} />
                    <ListenButton
                      voice={voice}
                      text={tip.reply.zh}
                      name={`tipr:${k}`}
                      label="대답 듣기"
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {session.corners.length > 0 && (
        <details className="cap-fold">
          <summary>다른 상황 대화 코너 ({session.corners.length})</summary>
          <ul className="cap-list" aria-label="대화 코너">
            {session.corners.map((c, k) => (
              <li key={k} className="cap-card">
                <p className="cap-msg">
                  <span className="cap-tag">{c.label}</span> {c.when}
                </p>
                <div className="cap-row">
                  <SentenceLines {...c} show={show} />
                  <ListenButton voice={voice} text={c.zh} name={`cor:${k}`} label="코너 듣기" />
                </div>
                {c.reply && (
                  <div className="cap-row cap-row--ex">
                    <SentenceLines {...c.reply} show={show} />
                    <ListenButton
                      voice={voice}
                      text={c.reply.zh}
                      name={`corr:${k}`}
                      label="대답 듣기"
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
