import { useState } from 'react';
import {
  PlayIcon,
  VOICE_LABEL,
  blurOnPointer,
  type VoiceId,
  type SentenceVoice,
} from '@capylang/core';
import { useHydrated } from '../lib/hydrated';
import {
  clearReports,
  formatReports,
  reportVoice,
  useLastPlayed,
  useVoiceReports,
} from '../lib/voiceReports';

/** 작은 듣기 버튼(터치 44px). 미리 만든 음성이 있으면 그것, 없으면 브라우저 음성 */
export function ListenButton({
  voice,
  text,
  gender,
  name,
  label = '듣기',
}: {
  voice: SentenceVoice;
  text: string;
  gender?: VoiceId;
  /** 재생 중 표시를 가리는 이름(같은 글이 여러 곳에 있을 때) */
  name: string;
  label?: string;
}) {
  const playing = voice.playing && voice.activeKey === name;
  return (
    <button
      type="button"
      className="cap-icon-btn"
      aria-label={playing ? `${label} 멈추기` : label}
      aria-pressed={playing}
      onClick={(e) => {
        blurOnPointer(e);
        if (playing) voice.stop();
        else void voice.start({ text, gender, key: name }, { repeat: 1, rate: voice.rate });
      }}
    >
      {playing ? <span aria-hidden="true">■</span> : <PlayIcon />}
    </button>
  );
}

const REPEAT_NAME = { 1: '꺼짐', 3: '3회', 5: '5회', infinite: '계속' } as const;

/** 반복·속도 조절. 설정은 화면 안에서 유지된다 */
export function VoiceBar({ voice }: { voice: SentenceVoice }) {
  const last = useLastPlayed();
  const [note, setNote] = useState('');
  return (
    <div className="cap-voicebar" role="group" aria-label="듣기 설정">
      <button
        type="button"
        className="cap-chip"
        aria-pressed={voice.repeat !== 1}
        onClick={(e) => {
          blurOnPointer(e);
          voice.cycleRepeat();
        }}
      >
        반복 {REPEAT_NAME[voice.repeat]}
      </button>
      <button
        type="button"
        className="cap-chip"
        aria-pressed={voice.rate !== 1}
        onClick={(e) => {
          blurOnPointer(e);
          voice.cycleRate();
        }}
      >
        속도 {voice.rate}배
      </button>
      <button
        type="button"
        className="cap-chip"
        disabled={!last}
        onClick={(e) => {
          blurOnPointer(e);
          if (!last) return;
          const added = reportVoice({
            text: last.text,
            gender: last.gender,
            path: window.location.pathname + window.location.search,
          });
          setNote(
            added
              ? '표시했어요 · 모아서 단체방에 알려 주세요'
              : '이미 표시한 문장이에요 · 모아서 단체방에 알려 주세요',
          );
        }}
      >
        음성이 이상해요
      </button>
      {note && (
        <span role="status" className="cap-msg">
          {note}
        </span>
      )}
      {voice.msg && (
        <span role="alert" className="cap-msg cap-msg--error">
          {voice.msg}
        </span>
      )}
    </div>
  );
}

/** 한자·병음·뜻 표시 켜고 끄기 */
export function ShowToggles({
  show,
  onToggle,
}: {
  show: { hanzi: boolean; pinyin: boolean; ko: boolean };
  onToggle: (k: 'hanzi' | 'pinyin' | 'ko') => void;
}) {
  const items: ['hanzi' | 'pinyin' | 'ko', string][] = [
    ['hanzi', '한자'],
    ['pinyin', '병음'],
    ['ko', '뜻'],
  ];
  return (
    <div className="cap-voicebar" role="group" aria-label="보기 설정">
      {items.map(([k, label]) => (
        <button
          key={k}
          type="button"
          className="cap-chip"
          aria-pressed={show[k]}
          onClick={(e) => {
            blurOnPointer(e);
            onToggle(k);
          }}
        >
          {label} {show[k] ? '보임' : '숨김'}
        </button>
      ))}
    </div>
  );
}

/** 표시해 둔 "음성이 이상해요" 목록. 복사해서 모임 단체방에 붙여 넣는다(저장은 이 기기에만) */
export function VoiceReportPanel() {
  const hydrated = useHydrated();
  const stored = useVoiceReports();
  const list = hydrated ? stored : [];
  const [note, setNote] = useState('');
  async function copy() {
    const text = formatReports(list);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // 클립보드 권한이 없거나 http 일 때: 임시 입력칸으로 복사
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      ta.remove();
      if (!ok) {
        setNote('복사하지 못했어요 · 아래 목록을 길게 눌러 직접 복사해 주세요');
        return;
      }
    }
    setNote('복사했어요 · 단체방에 붙여 넣어 주세요');
  }
  return (
    <section className="cap-stack" aria-label="음성이 이상해요 목록">
      <h2 className="cap-h2">음성이 이상해요 목록</h2>
      {list.length === 0 ? (
        <p className="cap-msg">
          표시한 문장이 아직 없어요. 듣기 화면의 "음성이 이상해요" 버튼으로 표시할 수 있어요.
        </p>
      ) : (
        <>
          <ul data-testid="voice-report-list">
            {list.map((r) => (
              <li key={`${r.gender}|${r.text}`}>
                {r.text} · {VOICE_LABEL[r.gender]} · {r.path}
              </li>
            ))}
          </ul>
          <div className="cap-voicebar" role="group" aria-label="목록 관리">
            <button type="button" className="cap-chip" onClick={() => void copy()}>
              신고 목록 복사
            </button>
            <button
              type="button"
              className="cap-chip"
              onClick={() => {
                clearReports();
                setNote('');
              }}
            >
              목록 비우기
            </button>
          </div>
        </>
      )}
      {note && (
        <p role="status" className="cap-msg">
          {note}
        </p>
      )}
    </section>
  );
}
