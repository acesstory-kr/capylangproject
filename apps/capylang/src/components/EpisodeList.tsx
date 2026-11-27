import { Link } from 'react-router';
import { episodeLabel, type MeetupEpisode } from '@capylang/core';
import { approxMinutes } from '../lib/format';

/** 드라마 회차 목록(연구실 첫 화면의 화 진행 표와 같은 모양): 화마다 카드, 회차마다 한 줄 */
export function EpisodeList({ episodes }: { episodes: readonly MeetupEpisode[] }) {
  return (
    <div className="cap-eps">
      {episodes.map((ep) => (
        <section
          key={ep.episode}
          className="cap-card cap-eps__card"
          aria-labelledby={`ep-${ep.episode}`}
        >
          <h3 id={`ep-${ep.episode}`} className="cap-eps__title">
            {episodeLabel(ep)}
          </h3>
          <ul className="cap-eps__rows">
            {ep.sessions.map((s) => (
              <li key={s.no}>
                <Link to={`/ep/${ep.episode}/${s.no}`} className="cap-eps__row cap-ep">
                  <span className="cap-eps__no">{s.no}회차</span>
                  <span className="cap-eps__body">
                    <span className="cap-eps__name">{s.title}</span>
                    <span className="cap-msg">
                      영상 {approxMinutes(s.watch.endSec - s.watch.startSec)} · 단어{' '}
                      {s.vocab.length} · 패턴 {s.keyPatterns.length} · 롤플레잉{' '}
                      {s.roleplaysA.length + 1}
                    </span>
                  </span>
                  <span className="cap-eps__go" aria-hidden="true">
                    시작 ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
