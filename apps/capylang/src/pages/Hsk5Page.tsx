import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Toggle, type Hsk5Word } from '@capylang/core';
import { ListenButton } from '../components/ListenButton';
import { useHsk5 } from '../hsk5/loadHsk5';
import { useVoice } from '../lib/voice';
import { NotFound } from './NotFound';

const NOTE =
  '뜻과 예문은 AI가 새로 쓴 초안이에요(원어민 검수 전). 단어를 누르면 음성으로 들을 수 있어요.';

/** 단어 한 줄: 단어·병음·듣기 / 뜻(가리기 가능) / 예문·듣기 */
function WordRow({
  w,
  hide,
  voice,
}: {
  w: Hsk5Word;
  hide: boolean;
  voice: ReturnType<typeof useVoice>;
}) {
  const [peek, setPeek] = useState(false);
  const shown = !hide || peek;
  return (
    <li className="h5p-word" data-testid="hsk5-word">
      <div className="h5p-word__head">
        <span className="h5p-word__zh" lang="zh-CN">
          {w.zh}
        </span>
        <span className="h5p-word__py">{w.py}</span>
        <ListenButton voice={voice} text={w.zh} name={`w:${w.id}`} label={`${w.zh} 듣기`} />
      </div>
      <button
        type="button"
        className={`h5p-word__ko${shown ? '' : ' is-hidden'}`}
        onClick={() => setPeek((v) => !v)}
        aria-label={shown ? undefined : `${w.zh} 뜻 보기`}
      >
        {shown ? (
          <>
            <span className="h5p-word__pos">{w.pos}</span> {w.ko}
          </>
        ) : (
          '뜻 보기'
        )}
      </button>
      <div className="h5p-ex">
        <ListenButton voice={voice} text={w.ex.zh} name={`e:${w.id}`} label="예문 듣기" />
        <div>
          <p className="h5p-ex__zh" lang="zh-CN">
            {w.ex.zh}
          </p>
          {shown && (
            <>
              <p className="h5p-ex__py">{w.ex.py}</p>
              <p className="h5p-ex__ko">{w.ex.ko}</p>
            </>
          )}
        </div>
      </div>
    </li>
  );
}

function Loading({ state }: { state: ReturnType<typeof useHsk5> }) {
  if (state.status === 'error')
    return (
      <p className="cap-msg cap-msg--error" role="alert">
        {state.message}
      </p>
    );
  return (
    <p className="cap-msg" role="status">
      {state.status === 'missing' ? '단어장을 준비하고 있어요.' : '단어장을 불러오는 중이에요'}
    </p>
  );
}

/** /hsk5: 주제 목록 */
export function Hsk5Page() {
  const state = useHsk5();
  return (
    <div className="cap-stack">
      <p>
        <Link to="/exam">← 시험</Link>
      </p>
      <header>
        <h1 className="cap-h1">HSK 5급 단어장</h1>
        <p className="cap-msg">{NOTE}</p>
      </header>
      {state.status !== 'ready' ? (
        <Loading state={state} />
      ) : (
        <>
          <p className="cap-msg" data-testid="hsk5-total">
            전체 {state.data.topics.reduce((n, t) => n + t.words.length, 0)}개 · 주제{' '}
            {state.data.topics.length}개
          </p>
          <ul className="h5p-topics">
            {state.data.topics.map((t) => (
              <li key={t.id}>
                <Link to={`/hsk5/${t.id}`} className="cap-card cap-card--btn h5p-topic">
                  <span className="cap-card__title">{t.name}</span>
                  <span className="cap-msg">{t.words.length}개</span>
                  <span className="h5p-topic__peek" lang="zh-CN">
                    {t.words
                      .slice(0, 4)
                      .map((w) => w.zh)
                      .join(' · ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** /hsk5/:topic: 주제 안 단어 전부 */
export function Hsk5TopicPage() {
  const { topic } = useParams();
  const state = useHsk5();
  const [hide, setHide] = useState(false);
  const voice = useVoice(`hsk5:${topic}`);
  if (state.status !== 'ready')
    return (
      <div className="cap-stack">
        <p>
          <Link to="/hsk5">← HSK 5급 단어장</Link>
        </p>
        <Loading state={state} />
      </div>
    );
  const topics = state.data.topics;
  const k = topics.findIndex((t) => t.id === topic);
  const t = topics[k];
  if (!t) return <NotFound />;
  const prev = topics[k - 1];
  const next = topics[k + 1];
  return (
    <div className="cap-stack">
      <p>
        <Link to="/hsk5">← HSK 5급 단어장</Link>
      </p>
      <header className="h5p-head">
        <div>
          <h1 className="cap-h1">{t.name}</h1>
          <p className="cap-msg">
            {t.words.length}개 · {NOTE}
          </p>
        </div>
        <Toggle checked={hide} onChange={setHide} label="뜻 가리기" />
      </header>
      <ul className="h5p-words">
        {t.words.map((w) => (
          <WordRow key={w.id} w={w} hide={hide} voice={voice} />
        ))}
      </ul>
      <nav className="h5p-pager" aria-label="다른 주제">
        {prev ? <Link to={`/hsk5/${prev.id}`}>← {prev.name}</Link> : <span />}
        {next ? <Link to={`/hsk5/${next.id}`}>{next.name} →</Link> : <span />}
      </nav>
    </div>
  );
}
