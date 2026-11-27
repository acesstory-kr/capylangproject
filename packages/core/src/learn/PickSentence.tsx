import type { LineAnalysis } from './types';
import { buildPick, circledNo, glossOf, type PickPart } from './pick';
import { showsMixedText, type ShowFlags } from './types';

const Parts = ({ parts }: { parts: readonly PickPart[] }) => (
  <>
    {parts.map((p, i) =>
      p.kind === 'cut' ? (
        <span key={i} className="lab-pick__cut" aria-hidden="true">
          {' / '}
        </span>
      ) : (
        <span key={i}>{p.text}</span>
      ),
    )}
  </>
);

/**
 * 쪽집게 한 줄(D-052, D-053 4): 끊어 읽기 '/'(금색) + 패턴 형광펜(그 위 작은 빨간 패턴 이름 ①②).
 * 분석이 없으면 그냥 원문. 한자·한국어가 섞인 표시라 표시 설정이 하나라도 꺼져 있으면 꾸밈 없이 원문만(showsMixedText).
 */
export function PickLine({
  zh,
  analysis,
  show,
  labels = 'full',
}: {
  zh: string;
  analysis: LineAnalysis | undefined;
  show: ShowFlags;
  /** 'number': 형광펜 위에 번호만. 이름이 형광펜보다 넓어 문장 사이가 벌어지는 걸 막는다(이름은 아래 해설에) */
  labels?: 'full' | 'number';
}) {
  const nodes = buildPick(zh, showsMixedText(show) ? analysis : undefined);
  return (
    <span className="lab-pick__zh" lang="zh-CN" aria-label={zh}>
      {nodes.map((n, i) =>
        n.kind === 'text' ? (
          <span key={i} aria-hidden="true">
            {n.text}
          </span>
        ) : n.kind === 'cut' ? (
          <span key={i} className="lab-pick__cut" aria-hidden="true">
            {' / '}
          </span>
        ) : (
          <span key={i} className="lab-pick__hlw" aria-hidden="true">
            <span className="lab-pick__lab">
              {circledNo(n.no)}
              {labels === 'full' && ` ${n.name}`}
            </span>
            <mark className="lab-pick__mark">
              <Parts parts={n.parts} />
            </mark>
          </span>
        ),
      )}
    </span>
  );
}

/**
 * 쪽집게 문장: 끊어 읽기 줄 -> 병음 -> 초록 직독직해 -> 자연스러운 번역.
 * pinyin·ko 를 안 넘기면 그 줄은 생략한다(예습 퀴즈처럼 위에서 이미 보여 준 곳).
 * 단답형(analysis 없음)은 원문·병음·뜻만.
 */
export function PickSentence({
  zh,
  pinyin,
  ko,
  analysis,
  show,
  size = 'lg',
  labels,
}: {
  zh: string;
  pinyin?: string;
  ko?: string;
  analysis: LineAnalysis | undefined;
  show: ShowFlags;
  size?: 'md' | 'lg';
  labels?: 'full' | 'number';
}) {
  const gloss = showsMixedText(show) ? glossOf(analysis, zh) : '';
  return (
    <div className={`lab-pick lab-pick--${size}`} data-testid="pick-sentence">
      {show.hanzi && <PickLine zh={zh} analysis={analysis} show={show} labels={labels} />}
      {show.pinyin && pinyin && <p className="lab-pick__py">{pinyin}</p>}
      {gloss && (
        <p className="lab-pick__gloss" aria-label="직독직해">
          {gloss}
        </p>
      )}
      {show.ko && ko && <p className="lab-pick__ko">{ko}</p>}
    </div>
  );
}
