import { useEffect, useRef, useState } from 'react';
import {
  Button,
  LineRepeatButton,
  ListenAllButton,
  type HskDialog,
  type HskWord,
  type ShowFlags,
  type SentenceVoice,
} from '@capylang/core';
import { ListenButton } from '../ListenButton';
import { roleVoice } from '../../lib/voice';
import { highlightSegments } from '../../hsk/highlight';

function Script({
  dialog,
  pos,
  words,
  voice,
  show,
  onBack,
}: {
  dialog: HskDialog;
  /** dialogs 안 순번(목소리 A/B 번갈아) */
  pos: number;
  words: readonly HskWord[];
  voice: SentenceVoice;
  show: ShowFlags;
  onBack: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [playingAll, setPlayingAll] = useState(false);
  const run = useRef(0);
  const lines = dialog.lines;
  const line = lines[idx];
  const roleIdx = (id: string) => {
    const i = dialog.roles.findIndex((r) => r.id === id || r.name === id);
    return i < 0 ? 0 : i;
  };
  const who = (id: string) => dialog.roles[roleIdx(id)]?.name ?? id;
  const target = (i: number) => {
    const l = lines[i]!;
    return { text: l.zh, gender: roleVoice(roleIdx(l.role), pos), key: `dl:${dialog.id}:${i}` };
  };
  const wordsOf = (ids: readonly string[]) =>
    ids.flatMap((id) => words.find((w) => w.id === id) ?? []);

  const stopAll = () => {
    run.current++;
    voice.stop();
    setPlayingAll(false);
  };
  const playAll = async () => {
    if (playingAll) return stopAll();
    const me = ++run.current;
    setPlayingAll(true);
    for (let i = 0; i < lines.length; i++) {
      if (run.current !== me) return;
      setIdx(i);
      await voice.start(target(i), { repeat: 1, rate: voice.rate });
    }
    if (run.current === me) setPlayingAll(false);
  };
  const repeatOne = (i: number) => {
    const t = target(i);
    if (voice.playing && voice.activeKey === t.key) return voice.stop();
    stopAll();
    void voice.start(t, { repeat: voice.repeat !== 1 ? voice.repeat : 3, rate: voice.rate });
  };
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );

  return (
    <div className="cap-stack">
      <div>
        <Button variant="secondary" onClick={onBack}>
          ← 대화 목록
        </Button>
      </div>
      <section aria-label="대화 정보">
        <div className="cap-scenehead">
          <h2 className="cap-h2">{dialog.title}</h2>
          <ListenAllButton playing={playingAll} onToggle={() => void playAll()} label="전체 듣기" />
        </div>
        <p className="cap-msg">{dialog.situation}</p>
        <ul className="cap-roles" aria-label="역할">
          {dialog.roles.map((r) => (
            <li key={r.id}>
              <strong>{r.name}</strong> {r.desc && <span className="cap-msg">{r.desc}</span>}
            </li>
          ))}
        </ul>
      </section>
      <ol className="cap-bubbles" aria-label="대화">
        {lines.map((l, i) => {
          const right = roleIdx(l.role) % 2 === 1;
          const hits = wordsOf(l.wordIds).map((w) => w.hanzi);
          return (
            <li key={i} className={right ? 'is-right' : 'is-left'}>
              <button
                type="button"
                className="cap-bubble"
                aria-current={i === idx ? 'true' : undefined}
                onClick={() => {
                  stopAll();
                  setIdx(i);
                }}
              >
                <span className="cap-bubble__who">{who(l.role)}</span>
                {show.hanzi && (
                  <span className="cap-bubble__zh" lang="zh-CN">
                    {highlightSegments(l.zh, hits).map((s, k) =>
                      s.hit ? (
                        <mark key={k} className="hsk-hl" data-testid="hsk-hl">
                          {s.text}
                        </mark>
                      ) : (
                        <span key={k}>{s.text}</span>
                      ),
                    )}
                  </span>
                )}
                {show.pinyin && <span className="cap-bubble__py">{l.pinyin}</span>}
                {show.ko && <span className="cap-bubble__ko">{l.ko}</span>}
              </button>
              {i === idx && (
                <LineRepeatButton
                  on={voice.playing && voice.activeKey === `dl:${dialog.id}:${i}`}
                  onToggle={() => repeatOne(i)}
                />
              )}
            </li>
          );
        })}
      </ol>
      {line && (
        <aside className="cap-panel" aria-label="이 줄의 단어">
          <h3 className="cap-h3">
            {idx + 1}/{lines.length} · 이 줄에 쓰인 단어
          </h3>
          <div className="cap-nav">
            <ListenButton
              voice={voice}
              text={line.zh}
              gender={roleVoice(roleIdx(line.role), pos)}
              name={`dl:${dialog.id}:${idx}`}
              label="이 문장 듣기"
            />
          </div>
          {wordsOf(line.wordIds).length === 0 ? (
            <p className="cap-msg">이 줄에는 표시된 HSK 단어가 없어요.</p>
          ) : (
            <ul className="cap-list">
              {wordsOf(line.wordIds).map((w) => (
                <li key={w.id} className="cap-row">
                  <span className="cap-row__text">
                    <strong lang="zh-CN">{w.hanzi}</strong>
                    <span className="cap-msg">
                      {w.pinyin} · {w.ko}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </aside>
      )}
    </div>
  );
}

/** ⑤ 실전: 20단어로 만든 짧은 대화. 말풍선·전체 듣기·한 줄 반복·쓰인 단어 강조 */
export function PracticeStep({
  dialogs,
  words,
  voice,
  show,
}: {
  dialogs: readonly HskDialog[];
  words: readonly HskWord[];
  voice: SentenceVoice;
  show: ShowFlags;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = dialogs.find((d) => d.id === openId);
  if (dialogs.length === 0) return <p className="cap-msg">실전 대화는 준비 중이에요.</p>;
  if (open)
    return (
      <Script
        key={open.id}
        dialog={open}
        pos={dialogs.indexOf(open)}
        words={words}
        voice={voice}
        show={show}
        onBack={() => {
          voice.stop();
          setOpenId(null);
        }}
      />
    );
  return (
    <ul className="cap-list" aria-label="대화 목록">
      {dialogs.map((d, i) => (
        <li key={d.id}>
          <button type="button" className="cap-card cap-card--btn" onClick={() => setOpenId(d.id)}>
            <span className="cap-card__title">
              대화 {i + 1} · {d.title}
            </span>
            <span className="cap-msg">{d.situation}</span>
            <span className="cap-msg">
              {d.tag && <span className="cap-tag">{d.tag}</span>} 대사 {d.lines.length}줄
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
