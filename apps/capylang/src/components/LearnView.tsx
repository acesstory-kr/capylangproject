import { useState } from 'react';
import { Link } from 'react-router';
import { Segmented, type MeetupSession, type SentenceVoice, type ShowFlags } from '@capylang/core';
import { ListenButton } from './ListenButton';
import { PatternDeck } from './PatternDeck';
import { AddReviewButton } from '../review/AddReviewButton';

type Part = 'vocab' | 'coll' | 'pat';

/** 단어: 작은 칸 여러 줄(큰 화면 3칸, 폰 1칸). 한자 · 병음 · 품사+뜻 · 듣기/복습 */
function VocabGrid({
  session,
  voice,
  show,
}: {
  session: MeetupSession;
  voice: SentenceVoice;
  show: ShowFlags;
}) {
  return (
    <ul className="cap-wgrid" aria-label="단어">
      {session.vocab.map((v, i) => (
        <li key={`${v.zh}-${i}`} className="cap-wcard">
          <div className="cap-wcard__text">
            {show.hanzi && (
              <span className="cap-wcard__zh" lang="zh-CN">
                {v.zh}
              </span>
            )}
            {show.pinyin && <span className="cap-wcard__py">{v.pinyin}</span>}
            {show.ko && (
              <span className="cap-wcard__ko">
                <span className="cap-tag">{v.pos}</span> {v.ko}
              </span>
            )}
          </div>
          <span className="cap-wcard__acts">
            <ListenButton voice={voice} text={v.zh} name={`v:${i}`} label={`${v.zh} 듣기`} />
            <AddReviewButton kind="vocab" zh={v.zh} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 짝꿍 단어: 한 줄에 짝꿍(한자·병음·뜻), 그 아래 작은 글씨 예문. 카드 테두리 없이 줄로만 나눈다 */
function CollList({
  session,
  voice,
  show,
}: {
  session: MeetupSession;
  voice: SentenceVoice;
  show: ShowFlags;
}) {
  return (
    <ul className="cap-clist" aria-label="짝꿍 단어">
      {session.collocations.map((c, i) => (
        <li key={`${c.zh}-${i}`} className="cap-citem">
          <div className="cap-citem__head">
            <div className="cap-citem__word">
              {show.hanzi && (
                <span className="cap-wcard__zh" lang="zh-CN">
                  {c.zh}
                </span>
              )}
              {show.pinyin && <span className="cap-wcard__py">{c.pinyin}</span>}
              {show.ko && (
                <span className="cap-wcard__ko">
                  {c.level && <span className="cap-tag cap-tag--level">{c.level}</span>} {c.ko}
                </span>
              )}
            </div>
            <span className="cap-wcard__acts">
              <ListenButton voice={voice} text={c.zh} name={`c:${i}`} label={`${c.zh} 듣기`} />
              <AddReviewButton kind="coll" zh={c.zh} />
            </span>
          </div>
          <div className="cap-citem__ex">
            <ListenButton voice={voice} text={c.example.zh} name={`ce:${i}`} label="예문 듣기" />
            <div>
              {show.hanzi && (
                <p className="cap-citem__exzh" lang="zh-CN">
                  {c.example.zh}
                </p>
              )}
              {show.pinyin && <p className="cap-citem__exsub">{c.example.pinyin}</p>}
              {show.ko && <p className="cap-citem__exsub">{c.example.ko}</p>}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * ③ 오늘의 표현(D-076): 단어 · 짝꿍 단어 · 패턴 문장을 한 번에 하나씩 보여 준다(긴 세로 목록 대신 칸 전환).
 * 보기 설정(한자·병음·뜻)과 음성은 예습 화면 위쪽 도구 줄이 함께 쓴다.
 */
export function LearnView({
  session,
  voice,
  show,
  keysOn = true,
}: {
  session: MeetupSession;
  voice: SentenceVoice;
  show: ShowFlags;
  keysOn?: boolean;
}) {
  const [part, setPart] = useState<Part>('vocab');
  return (
    <div className="cap-stack cap-learn">
      <Segmented<Part>
        label="오늘의 표현 고르기"
        variant="line"
        options={[
          { value: 'vocab', label: `단어 ${session.vocab.length}` },
          { value: 'coll', label: `짝꿍 단어 ${session.collocations.length}` },
          { value: 'pat', label: `패턴 문장 ${session.keyPatterns.length}` },
        ]}
        value={part}
        onChange={(v) => {
          voice.stop();
          setPart(v);
        }}
      />
      <p className="cap-msg" data-testid="review-hint">
        {part === 'coll'
          ? '자주 붙어 다니는 말이에요. 덩어리째 외우면 말이 빨라져요. '
          : part === 'pat'
            ? '드라마 속 패턴으로 만든 우리 문장이에요. '
            : ''}
        외우고 싶은 말은 [＋복습]을 눌러 두면 <Link to="/review">오늘 복습</Link>에 다시 나와요.
      </p>
      {part === 'vocab' && <VocabGrid session={session} voice={voice} show={show} />}
      {part === 'coll' && <CollList session={session} voice={voice} show={show} />}
      {part === 'pat' && (
        <PatternDeck items={session.keyPatterns} voice={voice} show={show} keysOn={keysOn} />
      )}
    </div>
  );
}
