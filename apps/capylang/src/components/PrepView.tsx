import { Segmented, type MeetupEpisode, type MeetupSession } from '@capylang/core';
import { SHOW_DRAMA_QUOTES } from '../config';
import { useQueryParams } from '../lib/hydrated';
import { useShow } from '../lib/show';
import { useVoice } from '../lib/voice';
import { ShowToggles, VoiceBar } from './ListenButton';
import { LearnView } from './LearnView';
import { QuotesView } from './QuotesView';
import { VideoView } from './VideoView';

type Step = 'video' | 'quotes' | 'learn' | 'sheet';
const NO = '①②③④';

/**
 * 예습(D-076, 2026-11-27 PO: 한 화면에 길게 늘어놓지 않고 단계별로 나눔).
 * 단계 막대로 ① 영상 보기 → ② 드라마 핵심 문장 → ③ 오늘의 표현 → ④ 시험지·해설지 중 하나만 보여 준다.
 * 지금 단계는 주소 ?step= 에 남는다(예전 ?tab=video|quotes|learn 도 그 단계로).
 */
export function PrepView({ episode, session }: { episode: MeetupEpisode; session: MeetupSession }) {
  const voice = useVoice(`prep:${episode.episode}-${session.no}`);
  const [show, toggle] = useShow();
  const [sp, setSp] = useQueryParams();
  const quotes = SHOW_DRAMA_QUOTES && (session.quotes?.length ?? 0) > 0;
  const sheet = `/ep/${episode.episode}/${session.no}/sheet`;
  const steps: { id: Step; label: string }[] = [
    { id: 'video', label: '영상 보기' },
    ...(quotes
      ? [{ id: 'quotes' as const, label: `드라마 핵심 문장 ${session.quotes!.length}` }]
      : []),
    { id: 'learn', label: '오늘의 표현' },
    { id: 'sheet', label: '시험지·해설지' },
  ];
  const wanted = sp.get('step') ?? sp.get('tab') ?? '';
  const k = Math.max(
    0,
    steps.findIndex((s) => s.id === wanted),
  );
  const step = steps[k]!;
  const next = steps[k + 1];
  const go = (id: Step) => {
    voice.stop();
    setSp(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('tab', 'prep');
        p.set('step', id);
        return p;
      },
      { replace: true },
    );
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  };
  return (
    <div className="cap-prep">
      <Segmented<Step>
        label="예습 단계"
        variant="tabs4"
        options={steps.map((s, i) => ({ value: s.id, label: `${NO[i]} ${s.label}` }))}
        value={step.id}
        onChange={go}
      />

      <section className="cap-prep__sec" aria-labelledby="h-prep" data-testid={`prep-${step.id}`}>
        <h2 id="h-prep" className="cap-prep__h">
          {NO[k]} {step.id === 'sheet' ? '시험지·해설지 내려받기' : step.label}
        </h2>

        {step.id === 'video' && (
          <VideoView videoId={episode.videoId} session={session} highlight={!!episode.highlight} />
        )}

        {/* 드라마 핵심 문장(D-065): 이 단계에는 광고를 넣지 않는다(AD_EXCLUDED_TABS 'quotes') */}
        {step.id === 'quotes' && <QuotesView videoId={episode.videoId} session={session} />}

        {step.id === 'learn' && (
          <>
            <div className="cap-tools">
              <ShowToggles show={show} onToggle={toggle} />
              <VoiceBar voice={voice} />
            </div>
            <LearnView session={session} voice={voice} show={show} />
          </>
        )}

        {step.id === 'sheet' && (
          <>
            <p className="cap-msg">
              A4로 맞춘 화면이 열려요. [PDF로 저장]을 누르고 인쇄 창에서 &lsquo;PDF로 저장&rsquo;을
              고르세요.
            </p>
            <div className="cap-prep__dl">
              <a
                href={`${sheet}/quiz`}
                target="_blank"
                rel="noopener"
                className="cl-button cl-button--primary"
                data-testid="sheet-quiz"
              >
                시험지 (1장)
              </a>
              <a
                href={`${sheet}/answers`}
                target="_blank"
                rel="noopener"
                className="cl-button cl-button--secondary"
                data-testid="sheet-answers"
              >
                해설지 (정답 + 쪽집게 해설)
              </a>
            </div>
          </>
        )}
      </section>

      {next && (
        <div className="cap-prep__next">
          <button
            type="button"
            className="cl-button cl-button--secondary"
            onClick={() => go(next.id)}
            data-testid="prep-next"
          >
            다음: {NO[k + 1]} {next.label} →
          </button>
        </div>
      )}
    </div>
  );
}
