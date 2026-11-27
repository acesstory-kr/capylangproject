import { useEffect, useRef, useState } from 'react';
import {
  Button,
  LineRepeatButton,
  ListenAllButton,
  PickSentence,
  Segmented,
  useShortcuts,
  type MeetupRoleplay,
  type MeetupSession,
  shownZh,
} from '@capylang/core';
import { useShow } from '../lib/show';
import { roleVoice, useVoice } from '../lib/voice';
import { ListenButton, ShowToggles, VoiceBar } from './ListenButton';

type Mode = 'A' | 'B';
/** 대화로 연습(말풍선 + 쪽집게 패널) / 소리 나는 노트(대사마다 쪽집게 해설을 한눈에, 눌러서 듣기) */
type View = 'talk' | 'note';
const CIRCLED = '①②③④⑤⑥⑦⑧⑨';

/** 소리 나는 노트: 연구실 노트와 같은 모양. 대사마다 끊어 읽기·형광펜(번호)·직독직해·번역 + 패턴 해설 */
function ScriptNote({
  rp,
  who,
  voiceOf,
  voice,
  show,
}: {
  rp: MeetupRoleplay;
  who: (id: string) => string;
  voiceOf: (i: number) => ReturnType<typeof roleVoice>;
  voice: ReturnType<typeof useVoice>;
  show: ReturnType<typeof useShow>[0];
}) {
  return (
    <ol className="cap-rpnote" aria-label="소리 나는 노트" data-testid="rp-note">
      {rp.lines.map((l, i) => (
        <li key={i} className="cap-rpnote__ln">
          <div className="cap-rpnote__who">
            <ListenButton
              voice={voice}
              text={l.zh}
              gender={voiceOf(i)}
              name={`rp:${i}`}
              label={`${who(l.role)} 대사 듣기`}
            />
            <span>
              {i + 1} · {who(l.role)}
            </span>
          </div>
          <div className="cap-rpnote__body">
            <PickSentence
              zh={l.zh}
              pinyin={l.pinyin}
              ko={l.ko}
              analysis={l.analysis}
              show={show}
              size="md"
              labels="number"
            />
            {l.analysis && l.analysis.patterns.length > 0 && (
              <ul className="cap-rpnote__pn" aria-label="패턴 해설">
                {l.analysis.patterns.map((p, k) => (
                  <li key={k}>
                    {CIRCLED[k]} <b className="cap-rpnote__pname">{p.name}</b> {p.meaning} —{' '}
                    {p.explain}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Script({
  rp,
  pos,
  onBack,
}: {
  rp: MeetupRoleplay;
  /** [...roleplaysA, roleplayB] 안 순번(목소리 A/B 번갈아) */
  pos: number;
  onBack?: () => void;
}) {
  const voice = useVoice(`rp:${rp.id}`);
  const [show, toggle] = useShow();
  const [idx, setIdx] = useState(0);
  const [playingAll, setPlayingAll] = useState(false);
  const [view, setView] = useState<View>('talk');
  const run = useRef(0);
  const cursor = useRef(0);
  const listRef = useRef<HTMLOListElement>(null);
  const lines = rp.lines;
  const line = lines[idx];
  const roleIdx = (id: string) =>
    Math.max(
      0,
      rp.roles.findIndex((r) => r.id === id),
    );
  const who = (id: string) => rp.roles[roleIdx(id)]?.name ?? id;
  const target = (i: number) => {
    const l = lines[i]!;
    return { text: l.zh, gender: roleVoice(roleIdx(l.role), pos), key: `rp:${i}` };
  };

  const pick = (i: number) => {
    if (i < 0 || i >= lines.length) return;
    cursor.current = i;
    setIdx(i);
  };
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
      pick(i);
      await voice.start(target(i), { repeat: 1, rate: voice.rate });
    }
    if (run.current === me) setPlayingAll(false);
  };
  const playOne = () => {
    if (!line) return;
    const t = target(idx);
    if (voice.playing && voice.activeKey === t.key) {
      voice.stop();
      return;
    }
    stopAll();
    void voice.start(t, { repeat: 1, rate: voice.rate });
  };
  const repeatOne = (i: number) => {
    const t = target(i);
    if (voice.playing && voice.activeKey === t.key) {
      voice.stop();
      return;
    }
    stopAll();
    void voice.start(t, { repeat: voice.repeat !== 1 ? voice.repeat : 3, rate: voice.rate });
  };
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  useEffect(() => {
    if (!playingAll) return;
    listRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [playingAll, idx]);

  useShortcuts((code) => {
    if (view === 'note') return false;
    if (code === 'ArrowLeft') {
      stopAll();
      pick(cursor.current - 1);
    } else if (code === 'ArrowRight') {
      stopAll();
      pick(cursor.current + 1);
    } else if (code === 'Space') playOne();
    else if (code === 'KeyR') voice.flipRepeat();
    else if (code === 'KeyS') voice.flipSlow();
    else return false;
    return true;
  });

  return (
    <div className="cap-stack">
      {onBack && (
        <div>
          <Button variant="secondary" onClick={onBack}>
            ← 대본 목록
          </Button>
        </div>
      )}
      <section aria-label="대본 정보">
        <div className="cap-scenehead">
          <h2 className="cap-h2">{rp.title}</h2>
          <ListenAllButton playing={playingAll} onToggle={() => void playAll()} label="전체 듣기" />
        </div>
        <p className="cap-msg">{rp.situation}</p>
        <ul className="cap-roles" aria-label="역할">
          {rp.roles.map((r) => (
            <li key={r.id}>
              <strong>{r.name}</strong> <span className="cap-msg">{r.desc}</span>
            </li>
          ))}
        </ul>
        {rp.patterns.length > 0 && (
          <p className="cap-msg" data-testid="rp-patterns">
            오늘의 패턴:{' '}
            {rp.patterns.map((p) => (
              <span key={p} className="cap-tag">
                {p}
              </span>
            ))}
          </p>
        )}
      </section>
      <div className="cap-tools">
        <ShowToggles show={show} onToggle={toggle} />
        <VoiceBar voice={voice} />
      </div>
      <Segmented<View>
        label="대본 보기 방식"
        variant="line"
        options={[
          { value: 'talk', label: '대화로 연습' },
          { value: 'note', label: '소리 나는 노트' },
        ]}
        value={view}
        onChange={(v) => {
          stopAll();
          setView(v);
        }}
      />

      {view === 'note' ? (
        <ScriptNote rp={rp} who={who} voiceOf={(i) => target(i).gender} voice={voice} show={show} />
      ) : (
        <div className="cap-split">
          <ol className="cap-bubbles" aria-label="대사" ref={listRef}>
            {lines.map((l, i) => {
              const right = roleIdx(l.role) % 2 === 1;
              return (
                <li key={i} className={right ? 'is-right' : 'is-left'}>
                  <button
                    type="button"
                    className="cap-bubble"
                    aria-current={i === idx ? 'true' : undefined}
                    onClick={() => {
                      stopAll();
                      pick(i);
                    }}
                  >
                    <span className="cap-bubble__who">{who(l.role)}</span>
                    {show.hanzi && (
                      <span className="cap-bubble__zh" lang="zh-CN">
                        {shownZh(l.zh)}
                      </span>
                    )}
                    {show.pinyin && <span className="cap-bubble__py">{l.pinyin}</span>}
                    {show.ko && <span className="cap-bubble__ko">{l.ko}</span>}
                  </button>
                  {i === idx && (
                    <LineRepeatButton
                      on={voice.playing && voice.activeKey === `rp:${i}`}
                      onToggle={() => repeatOne(i)}
                    />
                  )}
                </li>
              );
            })}
          </ol>

          {line && (
            <aside className="cap-panel" aria-label="쪽집게 패널">
              <h3 className="cap-h3">
                쪽집게 · {idx + 1}/{lines.length} · {who(line.role)}
              </h3>
              <PickSentence
                zh={line.zh}
                pinyin={line.pinyin}
                ko={line.ko}
                analysis={line.analysis}
                show={show}
                size="md"
              />
              <div className="cap-nav">
                <ListenButton
                  voice={voice}
                  text={line.zh}
                  gender={roleVoice(roleIdx(line.role), pos)}
                  name={`rp:${idx}`}
                  label="이 문장 듣기"
                />
                <Button
                  variant="secondary"
                  onClick={() => {
                    stopAll();
                    pick(idx - 1);
                  }}
                  disabled={idx <= 0}
                >
                  이전
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    stopAll();
                    pick(idx + 1);
                  }}
                  disabled={idx >= lines.length - 1}
                >
                  다음
                </Button>
              </div>
              {line.analysis && line.analysis.patterns.length > 0 && (
                <ol className="cap-notes" aria-label="핵심 패턴">
                  {line.analysis.patterns.map((p, i) => (
                    <li key={i}>
                      <p className="cap-pat__name">
                        {p.span && (
                          <span lang="zh-CN" className="cap-notes__zh">
                            {p.span}{' '}
                          </span>
                        )}
                        {p.name} · {p.meaning}
                      </p>
                      <p className="cap-pat__explain">{p.explain}</p>
                    </li>
                  ))}
                </ol>
              )}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

/** ③ 롤플레잉: A(패턴 롤플레잉, 대본 고르기) / B(응용 롤플레잉) */
export function RoleplayView({ session }: { session: MeetupSession }) {
  const [mode, setMode] = useState<Mode>('A');
  const [openId, setOpenId] = useState<string | null>(null);
  const open = session.roleplaysA.find((r) => r.id === openId);
  return (
    <div className="cap-stack">
      <Segmented<Mode>
        label="롤플레잉 종류"
        options={[
          { value: 'A', label: 'A · 패턴 롤플레잉' },
          { value: 'B', label: 'B · 응용 롤플레잉' },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setOpenId(null);
        }}
      />
      {mode === 'B' ? (
        <Script key={session.roleplayB.id} rp={session.roleplayB} pos={session.roleplaysA.length} />
      ) : open ? (
        <Script
          key={open.id}
          rp={open}
          pos={session.roleplaysA.indexOf(open)}
          onBack={() => setOpenId(null)}
        />
      ) : session.roleplaysA.length === 0 ? (
        <p className="cap-msg">이 회차의 패턴 롤플레잉은 준비 중이에요.</p>
      ) : (
        <ul className="cap-list" aria-label="대본 목록">
          {session.roleplaysA.map((r, i) => (
            <li key={r.id}>
              <button
                type="button"
                className="cap-card cap-card--btn"
                onClick={() => setOpenId(r.id)}
              >
                <span className="cap-card__title">
                  대본 {i + 1} · {r.title}
                </span>
                <span className="cap-msg">{r.situation}</span>
                <span className="cap-msg">
                  대사 {r.lines.length}줄 · 패턴 {r.patterns.length}개
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
