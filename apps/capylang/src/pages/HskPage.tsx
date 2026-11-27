import { useQueryParams } from '../lib/hydrated';
import { Segmented, type HskData } from '@capylang/core';
import { useHsk } from '../data/hskContext';
import { useShow } from '../lib/show';
import { useVoice } from '../lib/voice';
import { ShowToggles, VoiceBar } from '../components/ListenButton';
import { LearnStep } from '../components/hsk/LearnStep';
import { PairStep } from '../components/hsk/PairStep';
import { TestStep } from '../components/hsk/TestStep';
import { ReviewStep } from '../components/hsk/ReviewStep';
import { PracticeStep } from '../components/hsk/PracticeStep';
import { Capy } from '../components/hsk/Capy';

const STEPS = ['learn', 'pair', 'test', 'review', 'practice'] as const;
type Step = (typeof STEPS)[number];
const LABEL: Record<Step, string> = {
  learn: '① 익히기',
  pair: '② 짝꿍',
  test: '③ 테스트',
  review: '④ 복습',
  practice: '⑤ 실전',
};

function HskBody({ data }: { data: HskData }) {
  const [sp, setSp] = useQueryParams();
  const wanted = sp.get('step');
  const step: Step = (STEPS as readonly string[]).includes(wanted ?? '')
    ? (wanted as Step)
    : 'learn';
  const voice = useVoice(`hsk:${step}`);
  const [show, toggle] = useShow();
  const { words, dialogs } = data;
  const showToggles = step === 'learn' || step === 'pair' || step === 'practice';

  return (
    <div className="cap-stack">
      <header>
        <h1 className="cap-h1">HSK 4급 샘플 · {words.length}단어</h1>
        <p className="cap-msg">
          회화에서 자주 쓰는 단어를 익히고(①) 짝꿍 표현을 보고(②) 풀어 보고(③) 복습하고(④) 대화로 써
          봐요(⑤).
        </p>
      </header>
      <Segmented<Step>
        variant="tabs4"
        label="HSK 학습 단계"
        options={STEPS.map((s) => ({ value: s, label: LABEL[s] }))}
        value={step}
        onChange={(s) => {
          voice.stop();
          setSp(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.set('step', s);
              next.delete('wrong');
              return next;
            },
            { replace: true },
          );
        }}
      />
      <div className="cap-tools">
        {showToggles && <ShowToggles show={show} onToggle={toggle} />}
        <VoiceBar voice={voice} />
      </div>
      {step === 'learn' && <LearnStep words={words} voice={voice} show={show} />}
      {step === 'pair' && <PairStep words={words} voice={voice} show={show} />}
      {step === 'test' && (
        <TestStep
          key={sp.get('wrong') ?? 'x'}
          words={words}
          voice={voice}
          startWrong={sp.get('wrong') === '1'}
        />
      )}
      {step === 'review' && <ReviewStep words={words} voice={voice} />}
      {step === 'practice' && (
        <PracticeStep dialogs={dialogs} words={words} voice={voice} show={show} />
      )}
    </div>
  );
}

export function HskPage() {
  const hsk = useHsk();
  if (hsk.status === 'loading')
    return (
      <p className="cap-msg" role="status">
        HSK 자료를 불러오는 중이에요
      </p>
    );
  if (hsk.status === 'error')
    return (
      <p className="cap-msg cap-msg--error" role="alert">
        {hsk.message}
      </p>
    );
  if (hsk.status === 'missing')
    return (
      <div className="cap-stack">
        <h1 className="cap-h1">HSK 4급 샘플</h1>
        <div className="cap-card" data-testid="hsk-missing">
          <Capy mood="idle">HSK 4급 샘플은 준비 중이에요</Capy>
          <p className="cap-msg">
            자료가 준비되면 이곳에서 단어 익히기부터 실전 대화까지 연습할 수 있어요.
          </p>
        </div>
      </div>
    );
  return <HskBody data={hsk.data} />;
}
