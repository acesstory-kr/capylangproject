import type { ShowFlags } from '@capylang/core';

/** 한자·병음·뜻 세 줄(표시 설정대로). 숨긴 줄은 그리지 않는다 */
export function SentenceLines({
  zh,
  pinyin,
  ko,
  show,
  size = 'md',
}: {
  zh: string;
  pinyin: string;
  ko: string;
  show: ShowFlags;
  size?: 'md' | 'lg';
}) {
  return (
    <div className={`cap-sent cap-sent--${size}`}>
      {show.hanzi && (
        <span className="cap-sent__zh" lang="zh-CN">
          {zh}
        </span>
      )}
      {show.pinyin && <span className="cap-sent__py">{pinyin}</span>}
      {show.ko && <span className="cap-sent__ko">{ko}</span>}
    </div>
  );
}
